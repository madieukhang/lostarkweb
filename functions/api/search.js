import { DISPLAY_FIELDS, SEARCH_FIELDS } from '../config/schema.js';
import { escapeRegex, serializeMongoError, withCollection } from '../lib/mongodb.js';

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  const query = (url.searchParams.get('q') || '').trim();
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=60' };
  const errorHeaders = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  if (query.length < 1) return new Response(JSON.stringify({ results: [] }), { headers });
  try {
    const fields = Object.fromEntries(DISPLAY_FIELDS.map((field) => [field, 1]));
    const regex = { $regex: `^${escapeRegex(query)}`, $options: 'i' };
    const documents = await withCollection(env, waitUntil, (collection) =>
      collection.find({ $or: SEARCH_FIELDS.map((field) => ({ [field]: regex })) }, { projection: fields }).limit(10).toArray(),
    );
    const results = documents.map((document) => {
      const result = { id: String(document._id) };
      DISPLAY_FIELDS.forEach((field) => { if (document[field] !== undefined) result[field] = document[field]; });
      return result;
    });
    return new Response(JSON.stringify({ results }), { headers });
  } catch (error) {
    const details = serializeMongoError(error, env);
    console.error('MongoDB search query failed', details);
    return new Response(
      JSON.stringify({ error: 'Không thể kết nối dữ liệu tìm kiếm.', code: details.code }),
      { status: 500, headers: errorHeaders },
    );
  }
}
