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
import { toRaidCheckMemberDTO } from '../../../lib/raidCheck/dto.js';
import {
  applyAdminRaidSet,
  mutateUserWithOptimisticLock,
} from '../../../lib/raidCheck/userMutations.js';
import { getTargetResetKey } from '../../../lib/raidCheck/weeklyReset.js';

export async function onRequestPost({ request, env, waitUntil }) {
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

  const discordId = String(body?.discordId || '').trim();
  if (!discordId) {
    return adminError('INVALID_INPUT', 'Thiếu discordId của member.', 400);
  }

  const collectionName = String(env.RAID_MONGODB_COLLECTION || 'users').trim() || 'users';
  const now = new Date();

  try {
    const outcome = await withRaidDatabase(env, waitUntil, (db) =>
      mutateUserWithOptimisticLock({
        collection: db.collection(collectionName),
        discordId,
        now,
        mutateFn: (userDoc, { nowDate }) =>
          applyAdminRaidSet(userDoc, {
            accountKey: body?.accountKey,
            accountName: body?.accountName,
            characterId: body?.characterId,
            characterName: body?.characterName,
            raidKey: body?.raidKey,
            modeKey: body?.modeKey,
            action: body?.action,
            gate: body?.gate,
            expectedResetKey: body?.expectedResetKey,
            now: nowDate,
          }),
      }),
    );

    if (!outcome.ok) {
      return adminError(outcome.code, outcome.message, outcome.status || 400, outcome.details || undefined);
    }

    const guildResult = await fetchGuildMembersCached(env, waitUntil).catch(() => null);
    const guildMemberMap = guildResult
      ? await enrichMissingDiscordUsers(env, waitUntil, [discordId], guildResult).catch(() => null)
      : null;

    const member = toRaidCheckMemberDTO(outcome.userDoc, {
      guildMemberMap,
      managerIds: parseManagerIds(env),
      now: now.getTime(),
    });

    return adminOk(
      {
        member,
        actionResult: outcome.actionResult,
        saved: outcome.saved,
      },
      {
        resetKey: getTargetResetKey(now),
      },
    );
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.RAID_MONGODB_URI,
      MONGODB_DB: env.RAID_MONGODB_DB || 'manage',
      MONGODB_COLLECTION: collectionName,
    });
    console.error('[admin/raid-check/raid-set] failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể cập nhật tiến độ raid vào MongoDB lúc này. Vui lòng thử lại.',
      503,
      { reason: mongoErr.code },
    );
  }
}
