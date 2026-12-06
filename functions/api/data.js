import { escapeRegex, serializeMongoError, withCollection } from '../lib/mongodb.js';

const SEARCH_FIELDS = ['name', 'allCharacters'];
const DISPLAY_FIELDS = ['name', 'reason', 'imageUrl', 'allCharacters', 'addedByTag', 'addedAt'];

export async function onRequestGet({ request, env, waitUntil }) {
  const query = (new URL(request.url).searchParams.get('q') || '').trim();
  const headers = {
    'Cache-Control': 'public, max-age=60',
    'Content-Type': 'application/json',
  };
  const errorHeaders = {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json',
  };

  if (!query) {
    return new Response(JSON.stringify({ results: [] }), { headers });
  }

  try {
    const regex = { $regex: `^${escapeRegex(query)}`, $options: 'i' };
    const projection = Object.fromEntries(DISPLAY_FIELDS.map((field) => [field, 1]));
    const documents = await withCollection(env, waitUntil, (collection) =>
      collection
        .find({ $or: SEARCH_FIELDS.map((field) => ({ [field]: regex })) }, { projection })
        .limit(10)
        .toArray(),
    );

    const results = documents.map((document) => {
      const result = { id: String(document._id) };
      DISPLAY_FIELDS.forEach((field) => {
        if (document[field] !== undefined) result[field] = document[field];
      });
      return result;
    });

    return new Response(JSON.stringify({ results }), { headers });
  } catch (error) {
    const details = serializeMongoError(error, env);
    console.error('MongoDB data query failed', details);
    return new Response(JSON.stringify({ error: 'Không thể kết nối dữ liệu MongoDB.', code: details.code }), {
      status: 500,
      headers: errorHeaders,
    });
  }
}
