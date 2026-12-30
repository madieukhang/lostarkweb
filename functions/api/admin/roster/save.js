import {
  adminError,
  adminOk,
  parseManagerIds,
} from '../../../lib/adminAuth.js';
import { serializeMongoError, withRaidDatabase } from '../../../lib/mongodb.js';
import {
  enrichMissingDiscordUsers,
  fetchGuildMembersCached,
} from '../../../lib/raidCheck/discordGuildCache.js';
import { buildMemberRosterDetail } from '../../../lib/raidCheck/rosterDetailDto.js';
import {
  applyAdminAddOrEditRoster,
  mutateUserWithOptimisticLock,
  upsertUserAndSaveRoster,
} from '../../../lib/raidCheck/userMutations.js';

const SNOWFLAKE_RE = /^\d{17,20}$/;

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

export async function onRequestPost({ request, env, waitUntil, data }) {
  if (!String(env.RAID_MONGODB_URI || '').trim()) {
    return adminError(
      'CONFIG_ERROR',
      'Chưa cấu hình biến môi trường RAID_MONGODB_URI trên Cloudflare Pages.',
      503,
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return adminError('INVALID_JSON', 'Dữ liệu gửi lên không hợp lệ.', 400);
  }

  const mode = cleanStr(body?.mode || 'add').toLowerCase();
  const discordId = cleanStr(body?.discordId);
  if (mode !== 'add' && mode !== 'edit') {
    return adminError('INVALID_MODE', 'Chế độ lưu không hợp lệ (add hoặc edit).', 400);
  }
  if (!SNOWFLAKE_RE.test(discordId)) {
    return adminError('INVALID_INPUT', 'Discord ID không hợp lệ (cần 17–20 chữ số).', 400);
  }

  const managerDiscordId =
    cleanStr(data?.adminSession?.discordId || data?.adminSession?.sub) || null;
  const collectionName = String(env.RAID_MONGODB_COLLECTION || 'users').trim() || 'users';
  const now = new Date();

  try {
    const guildResult = await fetchGuildMembersCached(env, waitUntil).catch(() => ({
      memberMap: new Map(),
      guildChecked: false,
    }));
    const guildMember = guildResult.memberMap?.get(discordId) || null;

    const mutateFn = (userDoc, { nowDate }) =>
      applyAdminAddOrEditRoster(userDoc, {
        mode,
        accountKey: body?.accountKey,
        accountName: body?.accountName,
        seedCharacterName: body?.seedCharacterName,
        selectedCharacters: body?.selectedCharacters,
        fetchedCids: body?.fetchedCids,
        managerDiscordId,
        now: nowDate,
      });

    const outcome = await withRaidDatabase(env, waitUntil, (db) => {
      const collection = db.collection(collectionName);
      if (mode === 'add') {
        return upsertUserAndSaveRoster({
          collection,
          discordId,
          guildMember,
          mutateFn,
          now,
        });
      }
      return mutateUserWithOptimisticLock({
        collection,
        discordId,
        mutateFn,
        now,
      });
    });

    if (!outcome.ok) {
      return adminError(
        outcome.code,
        outcome.message,
        outcome.status || 400,
        outcome.details || undefined,
      );
    }

    const guildMemberMap = await enrichMissingDiscordUsers(
      env,
      waitUntil,
      [discordId],
      guildResult,
    ).catch(() => null);

    const rosterDetail = buildMemberRosterDetail(outcome.userDoc, {
      guildMemberMap,
      managerIds: parseManagerIds(env),
      now,
    });

    return adminOk({
      rosterDetail,
      actionResult: outcome.actionResult,
      saved: outcome.saved,
      createdUser: Boolean(outcome.createdUser),
    });
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.RAID_MONGODB_URI,
      MONGODB_DB: env.RAID_MONGODB_DB || 'manage',
      MONGODB_COLLECTION: collectionName,
    });
    console.error('[admin/roster/save] failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể lưu roster vào MongoDB lúc này. Vui lòng thử lại.',
      503,
      { reason: mongoErr.code },
    );
  }
}
