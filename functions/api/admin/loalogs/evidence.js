import { adminError } from '../../../lib/adminAuth.js';
import { serializeMongoError, withLoaDatabase } from '../../../lib/mongodb.js';

const SHA256_RE = /^[a-f0-9]{64}$/;
const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

function resolveSafeImageContentType(rawType, filename = '') {
  let normalized = String(rawType || '').split(';')[0].trim().toLowerCase();
  if (normalized === 'image/jpg') normalized = 'image/jpeg';
  if (ALLOWED_MIME_TYPES.has(normalized)) return normalized;

  const lowerName = String(filename || '').trim().toLowerCase();
  if (lowerName.endsWith('.jpg') || lowerName.endsWith('.jpeg')) return 'image/jpeg';
  if (lowerName.endsWith('.webp')) return 'image/webp';
  if (lowerName.endsWith('.gif')) return 'image/gif';
  return 'image/png';
}

function extractBinaryBytes(data) {
  if (!data) return null;
  if (data.buffer instanceof Uint8Array) {
    const end = typeof data.position === 'number' ? data.position : data.buffer.byteLength;
    return data.buffer.subarray(0, end);
  }
  if (data instanceof Uint8Array) {
    return data;
  }
  return null;
}

export async function onRequestGet({ request, env, waitUntil }) {
  const id = (new URL(request.url).searchParams.get('id') || '').trim().toLowerCase();
  if (!SHA256_RE.test(id)) {
    return adminError('INVALID_EVIDENCE_ID', 'Evidence id không hợp lệ.', 400);
  }

  try {
    const image = await withLoaDatabase(env, waitUntil, async (db) => {
      const doc = await db
        .collection('evidence_images')
        .findOne(
          { _id: id },
          { projection: { _id: 1, data: 1, contentType: 1, filename: 1 } },
        );
      if (!doc) return null;
      const bytes = extractBinaryBytes(doc.data);
      if (!bytes || bytes.byteLength === 0) return null;
      return {
        bytes,
        contentType: resolveSafeImageContentType(doc.contentType, doc.filename),
      };
    });

    if (!image) {
      return adminError('NOT_FOUND', 'Không tìm thấy ảnh bằng chứng.', 404);
    }

    return new Response(image.bytes, {
      status: 200,
      headers: {
        'Content-Type': image.contentType,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.MONGODB_URI,
      MONGODB_DB: env.MONGODB_DB,
      MONGODB_COLLECTION: 'evidence_images',
    });
    console.error('[admin/loalogs/evidence] GET failed:', mongoErr);
    return adminError('UPSTREAM_UNAVAILABLE', 'Không thể tải ảnh bằng chứng lúc này.', 503, {
      reason: mongoErr.code,
    });
  }
}
