import { adminError, adminOk } from '../../../../lib/adminAuth.js';
import { serializeMongoError, withLoaDatabase } from '../../../../lib/mongodb.js';

export async function onRequestPost({ request, env, waitUntil }) {
  let body = {};
  const rawText = await request.text();
  if (rawText.trim()) {
    try {
      body = JSON.parse(rawText);
    } catch {
      return adminError('INVALID_JSON', 'Body JSON không hợp lệ.', 400);
    }
  }

  if (
    body?.serverName !== undefined &&
    body?.serverName !== null &&
    typeof body.serverName !== 'string'
  ) {
    return adminError('INVALID_SERVER_NAME', 'serverName phải là chuỗi ký tự.', 400);
  }

  const serverName =
    typeof body?.serverName === 'string' ? body.serverName.trim().slice(0, 64) : '';
  const filter = serverName ? { serverName } : {};

  try {
    const result = await withLoaDatabase(env, waitUntil, (db) =>
      db.collection('server_monitor_states').deleteMany(filter),
    );
    return adminOk({
      reset: true,
      serverName: serverName || 'all',
      deletedCount: Number(result?.deletedCount) || 0,
    });
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.MONGODB_URI,
      MONGODB_DB: env.MONGODB_DB,
      MONGODB_COLLECTION: 'server_monitor_states',
    });
    console.error('[admin/loalogs/health/reset-monitor] POST failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể reset trạng thái monitor trong MongoDB.',
      503,
      { reason: mongoErr.code },
    );
  }
}
