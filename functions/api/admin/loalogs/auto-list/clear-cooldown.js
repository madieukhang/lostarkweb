import { adminError, adminOk } from '../../../../lib/adminAuth.js';
import {
  BLACKLIST_STATE_COLLECTION,
  WHITELIST_STATE_COLLECTION,
  serializeAutoState,
  validateClearCooldownBody,
} from '../../../../lib/loalogs/autoList.js';
import { serializeMongoError, withLoaDatabase } from '../../../../lib/mongodb.js';

export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return adminError('INVALID_JSON', 'Body JSON không hợp lệ.', 400);
  }

  const validated = validateClearCooldownBody(body);
  if (!validated.ok) {
    return adminError(validated.code, validated.message, 400);
  }

  const collectionName =
    validated.listKind === 'whitelist' ? WHITELIST_STATE_COLLECTION : BLACKLIST_STATE_COLLECTION;

  const now = new Date();
  const $set = { updatedAt: now };
  const $unset = {};

  if (validated.scope === 'rejected' || validated.scope === 'all') {
    $set.rejectedUntil = null;
  }
  if (
    validated.listKind === 'whitelist' &&
    (validated.scope === 'nearMiss' || validated.scope === 'all')
  ) {
    $set.nearMissRejectedUntil = null;
  }
  if (validated.scope === 'unanswered' || validated.scope === 'all') {
    $unset.unanswered = '';
    $set.proposalInFlightUntil = null;
  }

  const update = Object.keys($unset).length > 0 ? { $set, $unset } : { $set };

  try {
    const result = await withLoaDatabase(env, waitUntil, async (db) => {
      const col = db.collection(collectionName);
      const existing = await col.findOne({ nameKey: validated.nameKey });
      if (!existing) return null;

      await col.updateOne({ nameKey: validated.nameKey }, update);
      const updated = await col.findOne({ nameKey: validated.nameKey });
      return serializeAutoState(updated, validated.listKind, now.getTime());
    });

    if (!result) {
      return adminError('NOT_FOUND', 'Không tìm thấy trạng thái support tương ứng.', 404);
    }

    return adminOk({ cleared: true, scope: validated.scope, state: result });
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.MONGODB_URI,
      MONGODB_DB: env.MONGODB_DB,
      MONGODB_COLLECTION: collectionName,
    });
    console.error('[admin/loalogs/auto-list/clear-cooldown] POST failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể cập nhật trạng thái trong MongoDB lúc này.',
      503,
      { reason: mongoErr.code },
    );
  }
}
