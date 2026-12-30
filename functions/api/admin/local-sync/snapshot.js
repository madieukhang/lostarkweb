import {
  adminError,
  adminOk,
  parseManagerIds,
} from '../../../lib/adminAuth.js';
import {
  LOCAL_SYNC_USER_PROJECTION,
  buildLocalSyncSnapshot,
} from '../../../lib/localSync/snapshotDto.js';
import { serializeMongoError, withRaidDatabase } from '../../../lib/mongodb.js';
import {
  enrichMissingDiscordUsers,
  fetchGuildMembersCached,
} from '../../../lib/raidCheck/discordGuildCache.js';

export async function onRequestGet({ env, waitUntil }) {
  if (!String(env.RAID_MONGODB_URI || '').trim()) {
    return adminError(
      'CONFIG_ERROR',
      'Chưa cấu hình biến môi trường RAID_MONGODB_URI trên Cloudflare Pages.',
      503,
    );
  }

  const collectionName = String(env.RAID_MONGODB_COLLECTION || 'users').trim() || 'users';

  try {
    const [docs, guildResult] = await Promise.all([
      withRaidDatabase(env, waitUntil, (db) =>
        db
          .collection(collectionName)
          .find(
            { 'accounts.0': { $exists: true } },
            {
              projection: LOCAL_SYNC_USER_PROJECTION,
              batchSize: 500,
              drainCursor: true,
            },
          )
          .toArray(),
      ),
      fetchGuildMembersCached(env, waitUntil),
    ]);

    const discordIds = docs.map((d) => String(d?.discordId || '').trim()).filter(Boolean);
    const guildMemberMap = await enrichMissingDiscordUsers(
      env,
      waitUntil,
      discordIds,
      guildResult,
    );

    const snapshot = buildLocalSyncSnapshot(docs, {
      guildMemberMap,
      managerIds: parseManagerIds(env),
      now: new Date(),
    });

    return adminOk(snapshot.data, snapshot.meta);
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.RAID_MONGODB_URI,
      MONGODB_DB: env.RAID_MONGODB_DB || 'manage',
      MONGODB_COLLECTION: collectionName,
    });
    console.error('[admin/local-sync/snapshot] failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể tải danh sách roster từ MongoDB lúc này. Vui lòng thử lại sau.',
      503,
      { reason: mongoErr.code },
    );
  }
}
