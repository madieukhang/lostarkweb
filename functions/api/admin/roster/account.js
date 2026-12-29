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
  applyAdminRemoveAccount,
  mutateUserWithOptimisticLock,
} from '../../../lib/raidCheck/userMutations.js';

export async function onRequestDelete({ request, env, waitUntil }) {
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
        mutateFn: (userDoc) =>
          applyAdminRemoveAccount(userDoc, {
            accountKey: body?.accountKey,
            accountName: body?.accountName,
          }),
      }),
    );

    if (!outcome.ok) {
      return adminError(outcome.code, outcome.message, outcome.status || 400, outcome.details || undefined);
    }

    const remainingAccounts = outcome.actionResult?.remainingAccounts || 0;
    let rosterDetail = null;

    if (remainingAccounts > 0) {
      const guildResult = await fetchGuildMembersCached(env, waitUntil).catch(() => null);
      const guildMemberMap = guildResult
        ? await enrichMissingDiscordUsers(env, waitUntil, [discordId], guildResult).catch(() => null)
        : null;
      rosterDetail = buildMemberRosterDetail(outcome.userDoc, {
        guildMemberMap,
        managerIds: parseManagerIds(env),
        now,
      });
    }

    return adminOk({
      rosterDetail,
      actionResult: outcome.actionResult,
      saved: outcome.saved,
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
    console.error('[admin/roster/account] failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể xóa roster lúc này. Vui lòng thử lại.',
      503,
      { reason: mongoErr.code },
    );
  }
}
