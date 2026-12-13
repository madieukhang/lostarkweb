import { PUBLIC_BLACKLIST_SCOPE } from '../lib/characterLookup.js';
import { serializeMongoError, withDatabase } from '../lib/mongodb.js';

const SHA256_RE = /^[a-f0-9]{64}$/;
const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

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

async function isPubliclyReferenced(db, sha256, archiveMessageIds) {
  const cleanMsgIds = Array.isArray(archiveMessageIds)
    ? archiveMessageIds.map((id) => String(id || '').trim()).filter(Boolean)
    : [];

  const refBranches = [{ imageSha256: sha256 }];
  if (cleanMsgIds.length > 0) {
    refBranches.push({ imageMessageId: { $in: cleanMsgIds } });
  }
  const refFilter = refBranches.length === 1 ? refBranches[0] : { $or: refBranches };

  const checks = [
    { collection: 'blacklist', filter: { $and: [PUBLIC_BLACKLIST_SCOPE, refFilter] } },
    { collection: 'watchlist', filter: refFilter },
    { collection: 'whitelist', filter: refFilter },
  ];

  const results = await Promise.all(
    checks.map(({ collection, filter }) =>
      db
        .collection(collection)
        .find(filter, { projection: { _id: 1 } })
        .limit(1)
        .toArray(),
    ),
  );

  return results.some((hits) => hits.length > 0);
}

export async function onRequestGet({ request, env, waitUntil }) {
  const id = (new URL(request.url).searchParams.get('id') || '').trim().toLowerCase();
  const errorHeaders = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  };

  if (!SHA256_RE.test(id)) {
    return new Response(JSON.stringify({ error: 'Invalid evidence id.' }), {
      status: 400,
      headers: errorHeaders,
    });
  }

  try {
    const image = await withDatabase(env, waitUntil, async (db) => {
      const docs = await db
        .collection('evidence_images')
        .find(
          { _id: id, pending: { $ne: true } },
          { projection: { _id: 1, data: 1, contentType: 1, filename: 1, archiveMessageIds: 1 } },
        )
        .limit(1)
        .toArray();

      const doc = docs[0];
      if (!doc) return null;

      const allowed = await isPubliclyReferenced(db, id, doc.archiveMessageIds);
      if (!allowed) return null;

      const bytes = extractBinaryBytes(doc.data);
      if (!bytes || bytes.byteLength === 0) return null;

      return {
        bytes,
        contentType: resolveSafeImageContentType(doc.contentType, doc.filename),
      };
    });

    if (!image) {
      return new Response(JSON.stringify({ error: 'Evidence image not found.' }), {
        status: 404,
        headers: errorHeaders,
      });
    }

    return new Response(image.bytes, {
      status: 200,
      headers: {
        'Content-Type': image.contentType,
        'Cache-Control': 'public, max-age=86400, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Disposition': 'inline',
      },
    });
  } catch (error) {
    const details = serializeMongoError(error, env);
    console.error('MongoDB evidence fetch failed', details);
    return new Response(
      JSON.stringify({ error: 'Không thể tải ảnh bằng chứng.', code: details.code }),
      { status: 500, headers: errorHeaders },
    );
  }
}
