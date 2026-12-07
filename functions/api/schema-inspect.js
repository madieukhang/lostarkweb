import { serializeMongoError, withDatabase } from '../lib/mongodb.js';

const SENSITIVE_KEY_PATTERN = /pass|secret|token|key|uri/i;
const MAX_STRING_LEN = 120;
const MAX_ARRAY_ITEMS = 6;
const MAX_COLLECTIONS = 20;

function sanitizeValue(value, depth = 0) {
  if (value == null) return value;
  if (typeof value === 'string') {
    return value.length > MAX_STRING_LEN ? `${value.slice(0, MAX_STRING_LEN)}...(${value.length} chars)` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'bigint') return String(value);

  if (Array.isArray(value)) {
    const sliced = value.slice(0, MAX_ARRAY_ITEMS).map((item) => sanitizeValue(item, depth + 1));
    if (value.length > MAX_ARRAY_ITEMS) {
      sliced.push(`...(+${value.length - MAX_ARRAY_ITEMS})`);
    }
    return sliced;
  }

  if (typeof value === 'object') {
    if (value._bsontype === 'ObjectId' || typeof value.toHexString === 'function') {
      return String(value);
    }
    if (value._bsontype === 'Binary' || value instanceof Uint8Array) {
      return `[Binary ${value.byteLength ?? value.position ?? 0} bytes]`;
    }
    if (typeof value.toString === 'function' && value.constructor && value.constructor !== Object) {
      if (value._bsontype) {
        return String(value);
      }
    }
    if (depth >= 4) return '[Object]';

    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeValue(v, depth + 1);
      }
    }
    return out;
  }

  return String(value);
}

async function inspectDatabaseCollections(db, targetDbName) {
  const listResp = await db.command(
    { listCollections: 1, nameOnly: true, $readPreference: { mode: 'primaryPreferred' } },
    targetDbName,
  );
  if (listResp.ok !== 1) {
    return {
      targetDbName,
      error: listResp.errmsg || 'listCollections failed',
      collections: [],
    };
  }

  const colNames = (listResp.cursor?.firstBatch || [])
    .map((entry) => entry.name)
    .filter(Boolean)
    .slice(0, MAX_COLLECTIONS);

  const collections = [];
  for (const colName of colNames) {
    try {
      const findResp = await db.command(
        {
          find: colName,
          filter: {},
          limit: 2,
          $readPreference: { mode: 'primaryPreferred' },
        },
        targetDbName,
      );

      if (findResp.ok !== 1) {
        collections.push({
          name: colName,
          error: findResp.errmsg || 'find failed',
          sampleCount: 0,
          topLevelKeys: [],
          samples: [],
        });
        continue;
      }

      const docs = findResp.cursor?.firstBatch || [];
      const topLevelKeys = Array.from(
        new Set(docs.flatMap((doc) => (doc && typeof doc === 'object' ? Object.keys(doc) : []))),
      );
      const samples = docs.map((doc) => sanitizeValue(doc, 0));

      collections.push({
        name: colName,
        sampleCount: docs.length,
        topLevelKeys,
        samples,
      });
    } catch (error) {
      collections.push({
        name: colName,
        error: error instanceof Error ? error.message : String(error),
        sampleCount: 0,
        topLevelKeys: [],
        samples: [],
      });
    }
  }

  return { targetDbName, collections };
}

export async function onRequestGet({ env, waitUntil }) {
  const headers = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  };

  try {
    const payload = await withDatabase(env, waitUntil, async (db) => {
      const primary = await inspectDatabaseCollections(db, db.name);
      const result = {
        dbName: db.name,
        configuredCollection: env.MONGODB_COLLECTION || null,
        collections: primary.collections,
      };
      if (primary.error) {
        result.error = primary.error;
      }
      if (db.name !== 'la_blacklist') {
        result.la_blacklist = await inspectDatabaseCollections(db, 'la_blacklist');
      }
      return result;
    });

    return new Response(JSON.stringify(payload, null, 2), { headers });
  } catch (error) {
    const details = serializeMongoError(error, env);
    console.error('MongoDB schema inspection failed', details);
    return new Response(JSON.stringify({ error: details.message, code: details.code }), {
      status: 500,
      headers,
    });
  }
}
