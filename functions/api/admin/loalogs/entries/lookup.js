import { adminError, adminOk } from '../../../../lib/adminAuth.js';
import { CI_COLLATION, normalizeNameKey } from '../../../../lib/characterLookup.js';
import { normalizeLookupNames } from '../../../../lib/loalogs/listManager.js';
import { serializeMongoError, withLoaDatabase } from '../../../../lib/mongodb.js';

const LOOKUP_COLLECTIONS = Object.freeze([
  { type: 'black', collection: 'blacklist' },
  { type: 'watch', collection: 'watchlist' },
  { type: 'white', collection: 'whitelist' },
  { type: 'trusted', collection: 'trustedusers' },
]);

const STATUS_PRIORITY = Object.freeze({
  black: 0,
  watch: 1,
  white: 2,
  trusted: 3,
});

const LOOKUP_PROJECTION = Object.freeze({
  name: 1,
  allCharacters: 1,
  reason: 1,
  raid: 1,
  scope: 1,
  addedAt: 1,
});

function toIsoString(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export async function onRequestPost({ request, env, waitUntil }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return adminError('INVALID_JSON', 'Body JSON không hợp lệ.', 400);
  }

  if (!body || typeof body !== 'object' || Array.isArray(body) || !Array.isArray(body.names)) {
    return adminError('INVALID_NAMES', 'Trường names phải là một mảng chuỗi.', 400);
  }

  const normalized = normalizeLookupNames(body.names);
  if (normalized.length === 0) {
    return adminOk({ byName: {}, checkedCount: 0 }, { generatedAt: Date.now() });
  }

  const uniqueNames = normalized.map((item) => item.name);
  const requestedKeys = new Set(normalized.map((item) => item.key));

  try {
    const byName = await withLoaDatabase(env, waitUntil, async (db) => {
      const filter = {
        $or: [
          { name: { $in: uniqueNames } },
          { allCharacters: { $in: uniqueNames } },
        ],
      };

      // Include both global and server-scoped blacklist entries so admins see full status.
      const results = await Promise.all(
        LOOKUP_COLLECTIONS.map(async ({ type, collection }) => {
          const docs = await db
            .collection(collection)
            .find(filter, {
              projection: LOOKUP_PROJECTION,
              collation: CI_COLLATION,
              batchSize: Math.min(uniqueNames.length * 2, 200),
              drainCursor: true,
            })
            .limit(Math.max(uniqueNames.length * 2, 100))
            .toArray();
          return { type, docs };
        }),
      );

      const matchesByKey = new Map();

      const recordMatch = (key, type, doc) => {
        if (!requestedKeys.has(key)) return;
        let bucket = matchesByKey.get(key);
        if (!bucket) {
          bucket = { listTypes: new Set(), primary: null, isTrusted: false };
          matchesByKey.set(key, bucket);
        }
        bucket.listTypes.add(type);
        if (type === 'trusted') bucket.isTrusted = true;

        const currentPriority = bucket.primary ? STATUS_PRIORITY[bucket.primary.type] : 99;
        const candidatePriority = STATUS_PRIORITY[type] ?? 99;
        if (candidatePriority < currentPriority) {
          bucket.primary = { type, doc };
        }
      };

      for (const { type, docs } of results) {
        for (const doc of docs) {
          const directKey = normalizeNameKey(doc?.name);
          if (directKey) recordMatch(directKey, type, doc);
          if (Array.isArray(doc?.allCharacters)) {
            for (const alt of doc.allCharacters) {
              const altKey = normalizeNameKey(alt);
              if (altKey) recordMatch(altKey, type, doc);
            }
          }
        }
      }

      const out = {};
      for (const [key, bucket] of matchesByKey.entries()) {
        if (!bucket.primary) continue;
        const primaryType = bucket.primary.type;
        const primaryDoc = bucket.primary.doc;
        const matchedEntryName = String(primaryDoc?.name || '').trim();
        const orderedTypes = [...bucket.listTypes].sort(
          (a, b) => (STATUS_PRIORITY[a] ?? 99) - (STATUS_PRIORITY[b] ?? 99),
        );
        out[key] = {
          status: primaryType,
          isTrusted: bucket.isTrusted,
          listTypes: orderedTypes,
          matchedEntryName,
          matchedByAlt: normalizeNameKey(matchedEntryName) !== key,
          reason: String(primaryDoc?.reason || '').trim(),
          raid: String(primaryDoc?.raid || '').trim(),
          scope: primaryType === 'black' ? (primaryDoc?.scope === 'server' ? 'server' : 'global') : null,
          addedAt: toIsoString(primaryDoc?.addedAt),
        };
      }
      return out;
    });

    return adminOk(
      { byName, checkedCount: uniqueNames.length },
      { generatedAt: Date.now() },
    );
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.MONGODB_URI,
      MONGODB_DB: env.MONGODB_DB,
      MONGODB_COLLECTION: 'blacklist',
    });
    console.error('[admin/loalogs/entries/lookup] POST failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể kiểm tra danh sách LoaLogs từ MongoDB.',
      503,
      { reason: mongoErr.code },
    );
  }
}
