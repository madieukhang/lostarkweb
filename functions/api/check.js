import { checkCharacters } from '../lib/characterLookup.js';
import { serializeMongoError, withDatabase } from '../lib/mongodb.js';

const MAX_CHECK_NAMES = 16;

function parseNamesInput(raw) {
  if (Array.isArray(raw)) {
    return raw
      .flatMap((entry) => String(entry || '').split(/[\r\n,;\t\s]+/))
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, MAX_CHECK_NAMES);
  }
  return String(raw || '')
    .split(/[\r\n,;\t\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, MAX_CHECK_NAMES);
}

async function handleCheck(names, env, waitUntil) {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  if (names.length === 0) {
    return new Response(
      JSON.stringify({
        results: [],
        counts: { black: 0, watch: 0, white: 0, trusted: 0, clean: 0 },
        elapsedMs: 0,
      }),
      { headers },
    );
  }

  const startedAt = Date.now();
  try {
    const { results, counts } = await withDatabase(env, waitUntil, (db) => checkCharacters(db, names));
    const elapsedMs = Date.now() - startedAt;
    return new Response(JSON.stringify({ results, counts, elapsedMs }), { headers });
  } catch (error) {
    const details = serializeMongoError(error, env);
    console.error('MongoDB batch check failed', details);
    return new Response(
      JSON.stringify({ error: 'Không thể kiểm tra danh sách nhân vật.', code: details.code }),
      { status: 500, headers },
    );
  }
}

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  const rawNames = url.searchParams.get('names') || url.searchParams.get('q') || '';
  const names = parseNamesInput(rawNames);
  return handleCheck(names, env, waitUntil);
}

export async function onRequestPost({ request, env, waitUntil }) {
  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const names = parseNamesInput(body?.names ?? body?.text ?? '');
  return handleCheck(names, env, waitUntil);
}
