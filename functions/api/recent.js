import { getRecentEntries } from '../lib/characterLookup.js';
import { serializeMongoError, withDatabase } from '../lib/mongodb.js';

const VALID_TYPES = new Set(['all', 'black', 'watch', 'white']);

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  const rawType = (url.searchParams.get('type') || 'all').trim().toLowerCase();
  const type = VALID_TYPES.has(rawType) ? rawType : 'all';
  const rawLimit = Number(url.searchParams.get('limit') || 6);
  const limit = Number.isFinite(rawLimit)
    ? Math.max(1, Math.min(20, Math.floor(rawLimit)))
    : 6;

  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' };
  const errorHeaders = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };

  const startedAt = Date.now();
  try {
    const results = await withDatabase(env, waitUntil, (db) => getRecentEntries(db, { type, limit }));
    const elapsedMs = Date.now() - startedAt;
    return new Response(JSON.stringify({ results, type, elapsedMs }), { headers });
  } catch (error) {
    const details = serializeMongoError(error, env);
    console.error('MongoDB recent feed query failed', details);
    return new Response(
      JSON.stringify({ error: 'Không thể tải danh sách mới cập nhật.', code: details.code }),
      { status: 500, headers: errorHeaders },
    );
  }
}
