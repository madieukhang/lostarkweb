import { adminError, adminOk } from '../../../lib/adminAuth.js';
import { serializeMongoError, withRaidDatabase } from '../../../lib/mongodb.js';
import { updateAdminMemberSyncMode } from '../../../lib/raidCheck/userMutations.js';

export async function onRequestPatch({ request, env, waitUntil }) {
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
  const syncMode = String(body?.syncMode || '').trim();
  if (!discordId) {
    return adminError('INVALID_INPUT', 'Thiếu discordId của member.', 400);
  }
  if (!syncMode) {
    return adminError('INVALID_SYNC_MODE', 'Thiếu chế độ đồng bộ cần chuyển.', 400);
  }

  const collectionName = String(env.RAID_MONGODB_COLLECTION || 'users').trim() || 'users';
  const now = new Date();

  try {
    const outcome = await withRaidDatabase(env, waitUntil, (db) =>
      updateAdminMemberSyncMode({
        collection: db.collection(collectionName),
        discordId,
        syncMode,
        now,
      }),
    );

    if (!outcome.ok) {
      return adminError(
        outcome.code,
        outcome.message,
        outcome.status || 400,
        outcome.details || undefined,
      );
    }

    return adminOk(
      {
        discordId: outcome.discordId,
        previousMode: outcome.previousMode,
        syncMode: outcome.syncMode,
        changed: outcome.changed,
        saved: outcome.saved,
        localSyncLinkedAt: outcome.localSyncLinkedAt,
        lastAutoManageAttemptAt: outcome.lastAutoManageAttemptAt,
      },
      { generatedAt: now.getTime() },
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
    console.error('[admin/sync-health/sync-mode] failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể cập nhật chế độ đồng bộ lúc này. Vui lòng thử lại.',
      503,
      { reason: mongoErr.code },
    );
  }
}
