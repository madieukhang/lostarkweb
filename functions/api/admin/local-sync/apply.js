import { adminError, adminOk } from '../../../lib/adminAuth.js';
import {
  MAX_LOCAL_SYNC_BATCH_ITEMS,
  applyAdminLocalSyncBatch,
} from '../../../lib/localSync/batchApply.js';
import { serializeMongoError, withRaidDatabase } from '../../../lib/mongodb.js';
import { mutateUserWithOptimisticLock } from '../../../lib/raidCheck/userMutations.js';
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

  const rawItems = Array.isArray(body?.items) ? body.items : [];
  if (rawItems.length === 0) {
    return adminError('INVALID_INPUT', 'Chưa có clear nào được chọn để ghi.', 400);
  }
  if (rawItems.length > MAX_LOCAL_SYNC_BATCH_ITEMS) {
    return adminError(
      'BATCH_TOO_LARGE',
      `Tối đa ${MAX_LOCAL_SYNC_BATCH_ITEMS} mục mỗi lần ghi (nhận ${rawItems.length}).`,
      400,
    );
  }

  const expectedResetKey = String(body?.expectedResetKey || '').trim();
  const now = new Date();
  const currentResetKey = getTargetResetKey(now);
  if (expectedResetKey && expectedResetKey !== currentResetKey) {
    return adminError(
      'WEEK_ROLLED_OVER',
      `Đã sang tuần reset mới (${currentResetKey}). Vui lòng tải lại dữ liệu trước khi ghi.`,
      409,
      { expectedResetKey, currentResetKey },
    );
  }

  // Group items by member discordId so each user document is locked/saved once.
  const grouped = new Map();
  const orphanFailed = [];
  for (const item of rawItems) {
    const discordId = String(item?.discordId || '').trim();
    if (!discordId) {
      orphanFailed.push({
        clientKeys: item?.clientKey ? [String(item.clientKey)] : [],
        discordId: '',
        characterName: String(item?.characterName || ''),
        reason: 'INVALID_INPUT',
        message: 'Thiếu discordId của member.',
      });
      continue;
    }
    const list = grouped.get(discordId) || [];
    list.push(item);
    grouped.set(discordId, list);
  }

  const collectionName = String(env.RAID_MONGODB_COLLECTION || 'users').trim() || 'users';

  try {
    const applied = [];
    const skipped = [];
    const failed = [...orphanFailed];
    const touchedMemberIds = new Set();

    await withRaidDatabase(env, waitUntil, async (db) => {
      const collection = db.collection(collectionName);
      for (const [discordId, items] of grouped.entries()) {
        const outcome = await mutateUserWithOptimisticLock({
          collection,
          discordId,
          now,
          mutateFn: (userDoc, { nowDate }) =>
            applyAdminLocalSyncBatch(userDoc, items, {
              expectedResetKey,
              now: nowDate,
            }),
        });

        if (!outcome.ok) {
          for (const item of items) {
            failed.push({
              clientKeys: item?.clientKey ? [String(item.clientKey)] : [],
              discordId,
              characterName: String(item?.characterName || ''),
              raidKey: String(item?.raidKey || ''),
              modeKey: String(item?.modeKey || ''),
              reason: outcome.code || 'WRITE_ERROR',
              message: outcome.message || 'Không thể ghi dữ liệu cho member này.',
            });
          }
          continue;
        }

        if (outcome.result) {
          if (outcome.result.applied.length > 0) touchedMemberIds.add(discordId);
          applied.push(...outcome.result.applied);
          skipped.push(...outcome.result.skipped);
          failed.push(...outcome.result.failed);
        }
      }
    });

    return adminOk(
      {
        applied,
        skipped,
        failed,
        summary: {
          appliedCount: applied.length,
          overwrittenCount: applied.filter((item) => item.overwroteMode).length,
          skippedCount: skipped.length,
          conflictSkippedCount: skipped.filter((item) => item.reason === 'mode_conflict').length,
          failedCount: failed.length,
          memberCount: touchedMemberIds.size,
        },
      },
      { resetKey: currentResetKey },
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
    console.error('[admin/local-sync/apply] failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể ghi tiến độ raid vào MongoDB lúc này. Vui lòng thử lại.',
      503,
      { reason: mongoErr.code },
    );
  }
}
