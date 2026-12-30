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

export async function onRequestGet({ request, env, waitUntil }) {
  if (!String(env.RAID_MONGODB_URI || '').trim()) {
    return adminError(
      'CONFIG_ERROR',
      'Chưa cấu hình biến môi trường RAID_MONGODB_URI trên Cloudflare Pages.',
      503,
    );
  }

  const url = new URL(request.url);
  const discordId = String(url.searchParams.get('discordId') || '').trim();
  if (!discordId) {
    return adminError('INVALID_INPUT', 'Thiếu tham số discordId.', 400);
  }

  const collectionName = String(env.RAID_MONGODB_COLLECTION || 'users').trim() || 'users';
  const now = new Date();

  try {
    const [doc, guildResult] = await Promise.all([
      withRaidDatabase(env, waitUntil, (db) =>
        db.collection(collectionName).findOne(
          { discordId },
          {
            projection: {
              _id: 0,
              discordId: 1,
              weeklyResetKey: 1,
              discordUsername: 1,
              discordGlobalName: 1,
              discordDisplayName: 1,
              'accounts.accountName': 1,
              'accounts.lastRefreshedAt': 1,
              'accounts.characters.id': 1,
              'accounts.characters.name': 1,
              'accounts.characters.charName': 1,
              'accounts.characters.class': 1,
              'accounts.characters.className': 1,
              'accounts.characters.itemLevel': 1,
              'accounts.characters.combatScore': 1,
              'accounts.characters.isGoldEarner': 1,
              'accounts.characters.publicLogDisabled': 1,
              'accounts.characters.raids': 1,
              'accounts.characters.assignedRaids': 1,
            },
          },
        ),
      ),
      fetchGuildMembersCached(env, waitUntil),
    ]);

    if (!doc) {
      return adminError('NOT_FOUND', 'Không tìm thấy member trong cơ sở dữ liệu.', 404);
    }

    const guildMemberMap = await enrichMissingDiscordUsers(
      env,
      waitUntil,
      [discordId],
      guildResult,
    );

    const detail = buildMemberRosterDetail(doc, {
      guildMemberMap,
      managerIds: parseManagerIds(env),
      now,
    });

    return adminOk(detail, {
      generatedAt: now.getTime(),
      resetKey: detail?.resetKey,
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
    console.error('[admin/roster/member] failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể tải chi tiết roster từ MongoDB lúc này.',
      503,
      { reason: mongoErr.code },
    );
  }
}
