import { searchCharacters } from '../lib/characterLookup.js';
import { serializeMongoError, withDatabase } from '../lib/mongodb.js';

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  const query = (url.searchParams.get('q') || '').trim();
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' };
  const errorHeaders = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };

  if (query.length < 1) {
    return new Response(JSON.stringify({ results: [], elapsedMs: 0 }), { headers });
  }

  const startedAt = Date.now();
  try {
    const results = await withDatabase(env, waitUntil, (db) => searchCharacters(db, query));
    const elapsedMs = Date.now() - startedAt;
    return new Response(JSON.stringify({ results, elapsedMs }), { headers });
  } catch (error) {
    const details = serializeMongoError(error, env);
    console.error('MongoDB search query failed', details);
    return new Response(
      JSON.stringify({ error: 'Không thể kết nối dữ liệu tìm kiếm.', code: details.code }),
      { status: 500, headers: errorHeaders },
    );
  }
}
