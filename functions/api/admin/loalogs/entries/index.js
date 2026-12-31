import crypto from 'node:crypto';
import { Binary } from 'bson';
import { adminError, adminOk } from '../../../../lib/adminAuth.js';
import {
  CI_COLLATION,
  PUBLIC_BLACKLIST_SCOPE,
  normalizeNameKey,
} from '../../../../lib/characterLookup.js';
import {
  LIST_COLLECTIONS,
  MAX_EVIDENCE_IMAGE_BYTES,
  VALID_LIST_TYPES,
  detectImageType,
  sanitizeAlts,
  sanitizeEvidenceFilename,
  serializeAdminEntry,
  validateEntryPayload,
} from '../../../../lib/loalogs/listManager.js';
import { escapeRegex, serializeMongoError, withLoaDatabase } from '../../../../lib/mongodb.js';
import { fetchGuildMetaCached } from '../../../../lib/raidCheck/discordGuildCache.js';

const ENTRY_PROJECTION = {
  name: 1,
  nameKey: 1,
  reason: 1,
  raid: 1,
  logsUrl: 1,
  scope: 1,
  guildId: 1,
  allCharacters: 1,
  enrichmentSource: 1,
  enrichedAt: 1,
  addedByUserId: 1,
  addedByTag: 1,
  addedByName: 1,
  addedByDisplayName: 1,
  addedAt: 1,
  notes: 1,
  imageUrl: 1,
  imageSha256: 1,
  imageMessageId: 1,
};

function buildSearchFilter(query) {
  const trimmed = String(query || '').trim();
  if (!trimmed) return null;
  const rx = { $regex: escapeRegex(trimmed), $options: 'i' };
  return {
    $or: [{ name: rx }, { allCharacters: rx }, { reason: rx }, { raid: rx }],
  };
}

function buildEvidenceFilter(evidence) {
  if (evidence === 'has') {
    return {
      $or: [
        { imageSha256: { $exists: true, $nin: ['', null] } },
        { imageMessageId: { $exists: true, $nin: ['', null] } },
        { imageUrl: { $exists: true, $nin: ['', null] } },
      ],
    };
  }
  if (evidence === 'archived') {
    return {
      $or: [
        { imageSha256: { $exists: true, $nin: ['', null] } },
        { imageMessageId: { $exists: true, $nin: ['', null] } },
      ],
    };
  }
  if (evidence === 'legacy') {
    return {
      $and: [
        { $or: [{ imageSha256: { $exists: false } }, { imageSha256: '' }, { imageSha256: null }] },
        {
          $or: [
            { imageMessageId: { $exists: false } },
            { imageMessageId: '' },
            { imageMessageId: null },
          ],
        },
        { imageUrl: { $exists: true, $nin: ['', null] } },
      ],
    };
  }
  if (evidence === 'none') {
    return {
      $and: [
        { $or: [{ imageSha256: { $exists: false } }, { imageSha256: '' }, { imageSha256: null }] },
        {
          $or: [
            { imageMessageId: { $exists: false } },
            { imageMessageId: '' },
            { imageMessageId: null },
          ],
        },
        { $or: [{ imageUrl: { $exists: false } }, { imageUrl: '' }, { imageUrl: null }] },
      ],
    };
  }
  return null;
}

function buildListFilter(listMeta, { q, scope, raid, evidence }) {
  const parts = [];
  const searchFilter = buildSearchFilter(q);
  if (searchFilter) parts.push(searchFilter);

  if (listMeta.scoped) {
    if (scope === 'global') parts.push(PUBLIC_BLACKLIST_SCOPE);
    else if (scope === 'server') parts.push({ scope: 'server' });
  }

  if (listMeta.type !== 'trusted') {
    if (raid) parts.push({ raid });
    const evidenceFilter = buildEvidenceFilter(evidence);
    if (evidenceFilter) parts.push(evidenceFilter);
  }

  if (parts.length === 0) return {};
  if (parts.length === 1) return parts[0];
  return { $and: parts };
}

function compareByAddedDesc(a, b) {
  const ta = a.addedAt ? new Date(a.addedAt).getTime() : 0;
  const tb = b.addedAt ? new Date(b.addedAt).getTime() : 0;
  if (tb !== ta) return tb - ta;
  return String(b._id || '').localeCompare(String(a._id || ''));
}

export async function onRequestGet({ request, env, waitUntil }) {
  const url = new URL(request.url);
  const rawType = (url.searchParams.get('type') || 'all').trim();
  const type = rawType === 'all' || LIST_COLLECTIONS[rawType] ? rawType : 'all';
  const q = (url.searchParams.get('q') || '').trim().slice(0, 64);
  const rawScope = (url.searchParams.get('scope') || 'all').trim();
  const scope = ['all', 'global', 'server'].includes(rawScope) ? rawScope : 'all';
  const raid = (url.searchParams.get('raid') || '').trim().slice(0, 80);
  const rawEvidence = (url.searchParams.get('evidence') || 'all').trim();
  const evidence = ['all', 'has', 'archived', 'legacy', 'none'].includes(rawEvidence)
    ? rawEvidence
    : 'all';
  const page = Math.max(1, Math.min(500, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1));
  const pageSize = Math.max(
    1,
    Math.min(100, Number.parseInt(url.searchParams.get('pageSize') || '25', 10) || 25),
  );
  const skip = (page - 1) * pageSize;

  try {
    const { items, total, counts, guildIds } = await withLoaDatabase(env, waitUntil, async (db) => {
      const [blackCount, blackServerCount, watchCount, whiteCount, trustedCount] = await Promise.all([
        db.collection('blacklist').countDocuments({}),
        db.collection('blacklist').countDocuments({ scope: 'server' }),
        db.collection('watchlist').countDocuments({}),
        db.collection('whitelist').countDocuments({}),
        db.collection('trustedusers').countDocuments({}),
      ]);

      const countSummary = {
        all: blackCount + watchCount + whiteCount + trustedCount,
        black: blackCount,
        blackGlobal: Math.max(0, blackCount - blackServerCount),
        blackServer: blackServerCount,
        watch: watchCount,
        white: whiteCount,
        trusted: trustedCount,
      };

      const targetMetas =
        type === 'all'
          ? VALID_LIST_TYPES.filter((t) => {
              // Exclude trusted when filtering by raid, scope, or evidence
              if (t === 'trusted' && (raid || scope !== 'all' || evidence !== 'all')) return false;
              if (t !== 'black' && scope !== 'all') return false;
              return true;
            }).map((t) => LIST_COLLECTIONS[t])
          : [LIST_COLLECTIONS[type]];

      let rawItems = [];
      let filteredTotal = 0;

      if (targetMetas.length === 1) {
        const meta = targetMetas[0];
        const filter = buildListFilter(meta, { q, scope, raid, evidence });
        const [colTotal, docs] = await Promise.all([
          db.collection(meta.collection).countDocuments(filter),
          db
            .collection(meta.collection)
            .find(filter, {
              projection: ENTRY_PROJECTION,
              sort: { addedAt: -1, _id: -1 },
              skip,
              batchSize: pageSize,
              drainCursor: false,
            })
            .limit(pageSize)
            .toArray(),
        ]);
        filteredTotal = colTotal;
        rawItems = docs.map((doc) => ({ doc, listType: meta.type }));
      } else {
        const perColLimit = skip + pageSize;
        const results = await Promise.all(
          targetMetas.map(async (meta) => {
            const filter = buildListFilter(meta, { q, scope, raid, evidence });
            const [colTotal, docs] = await Promise.all([
              db.collection(meta.collection).countDocuments(filter),
              db
                .collection(meta.collection)
                .find(filter, {
                  projection: ENTRY_PROJECTION,
                  sort: { addedAt: -1, _id: -1 },
                  batchSize: Math.min(perColLimit, 200),
                  drainCursor: perColLimit > 100,
                })
                .limit(perColLimit)
                .toArray(),
            ]);
            return { listType: meta.type, colTotal, docs };
          }),
        );

        const merged = [];
        for (const r of results) {
          filteredTotal += r.colTotal;
          for (const doc of r.docs) {
            merged.push({ doc, listType: r.listType });
          }
        }
        merged.sort((a, b) => compareByAddedDesc(a.doc, b.doc));
        rawItems = merged.slice(skip, skip + pageSize);
      }

      // Resolve evidence sha256 for message-id-only archived images
      const msgIdsToResolve = [
        ...new Set(
          rawItems
            .map(({ doc }) => (!doc.imageSha256 && doc.imageMessageId ? String(doc.imageMessageId).trim() : ''))
            .filter(Boolean),
        ),
      ];
      const evidenceIdMap = new Map();
      if (msgIdsToResolve.length > 0) {
        const evidenceDocs = await db
          .collection('evidence_images')
          .find(
            { archiveMessageIds: { $in: msgIdsToResolve } },
            { projection: { _id: 1, archiveMessageIds: 1 } },
          )
          .limit(msgIdsToResolve.length * 2)
          .toArray();
        for (const ev of evidenceDocs) {
          const sha = String(ev._id || '').trim().toLowerCase();
          if (!sha || !Array.isArray(ev.archiveMessageIds)) continue;
          for (const mId of ev.archiveMessageIds) {
            const clean = String(mId || '').trim();
            if (clean && !evidenceIdMap.has(clean)) evidenceIdMap.set(clean, sha);
          }
        }
      }

      const uniqueGuildIds = [
        ...new Set(
          rawItems
            .map(({ doc, listType }) =>
              listType === 'black' && doc.scope === 'server' ? String(doc.guildId || '').trim() : '',
            )
            .filter(Boolean),
        ),
      ];

      return {
        items: rawItems.map(({ doc, listType }) => serializeAdminEntry(doc, listType, { evidenceIdMap })),
        total: filteredTotal,
        counts: countSummary,
        guildIds: uniqueGuildIds,
      };
    });

    // Optional guild name resolution outside DB connection
    if (guildIds.length > 0) {
      const guildMetaMap = await fetchGuildMetaCached(env, waitUntil, guildIds).catch(
        () => new Map(),
      );
      for (const item of items) {
        if (item.guildId) {
          const meta = guildMetaMap.get(item.guildId);
          if (meta?.name) item.guildName = meta.name;
        }
      }
    }

    return adminOk(
      { items, counts, total, page, pageSize },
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
    console.error('[admin/loalogs/entries] GET failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể tải danh sách LoaLogs từ MongoDB.',
      503,
      { reason: mongoErr.code },
    );
  }
}

export async function onRequestPost({ request, env, waitUntil, data }) {
  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  let body;
  let imageFile = null;

  if (contentType.includes('multipart/form-data')) {
    let form;
    try {
      form = await request.formData();
    } catch {
      return adminError('INVALID_MULTIPART', 'Dữ liệu form tải lên không hợp lệ.', 400);
    }
    const readText = (key) => {
      const value = form.get(key);
      return typeof value === 'string' ? value : undefined;
    };
    body = {
      type: readText('type'),
      name: readText('name'),
      reason: readText('reason'),
      raid: readText('raid'),
      logsUrl: readText('logsUrl'),
      scope: readText('scope'),
      guildId: readText('guildId'),
      allCharacters: readText('allCharacters'),
    };
    const fileEntry = form.get('image');
    if (
      fileEntry &&
      typeof fileEntry === 'object' &&
      typeof fileEntry.arrayBuffer === 'function' &&
      fileEntry.size > 0
    ) {
      imageFile = fileEntry;
    }
  } else {
    try {
      body = await request.json();
    } catch {
      return adminError('INVALID_JSON', 'Body JSON không hợp lệ.', 400);
    }
  }

  const validated = validateEntryPayload(body, { mode: 'create' });
  if (!validated.ok) {
    return adminError(validated.code, validated.message, 400);
  }

  const { listType, name, reason, raid, logsUrl, scope, guildId, rawAlts } = validated.data;

  let imagePayload = null;
  if (imageFile && listType !== 'trusted') {
    if (imageFile.size > MAX_EVIDENCE_IMAGE_BYTES) {
      return adminError('IMAGE_TOO_LARGE', 'Ảnh bằng chứng vượt quá giới hạn 4 MB.', 400);
    }
    const bytes = new Uint8Array(await imageFile.arrayBuffer());
    const detected = detectImageType(bytes);
    if (!detected) {
      return adminError(
        'INVALID_IMAGE_TYPE',
        'Định dạng ảnh không hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP, GIF).',
        400,
      );
    }
    const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
    imagePayload = {
      sha256,
      bytes,
      contentType: detected.mime,
      filename: sanitizeEvidenceFilename(imageFile.name, detected.ext),
    };
  }

  const meta = LIST_COLLECTIONS[listType];
  const allCharacters = sanitizeAlts(rawAlts, name);
  const now = new Date();
  const session = data?.adminSession || {};
  const addedByUserId = String(session.discordId || '').trim();
  const addedByTag = String(session.username || '').trim();
  const addedByDisplayName = String(session.displayName || session.username || 'Admin').trim();

  try {
    const created = await withLoaDatabase(env, waitUntil, async (db) => {
      // Protect Trusted Users from being added to black/watch/white
      if (listType !== 'trusted') {
        const trustedHit = await db
          .collection('trustedusers')
          .findOne(
            {
              $or: [
                { name: { $in: allCharacters } },
                { allCharacters: { $in: allCharacters } },
              ],
            },
            { collation: CI_COLLATION, projection: { _id: 1, name: 1 } },
          );
        if (trustedHit) {
          const err = new Error(
            `"${trustedHit.name}" nằm trong Trusted Users nên không thể thêm vào danh sách này.`,
          );
          err.code = 'TRUSTED_PROTECTED';
          throw err;
        }
      }

      const col = db.collection(meta.collection);
      const queryFilter = meta.scoped
        ? { name, scope: scope || 'global', guildId: scope === 'server' ? guildId : '' }
        : { name };

      // Pre-check duplicate entry before writing evidence_images so 409 never leaves orphan blobs.
      const existingDup = await col.findOne(queryFilter, {
        collation: CI_COLLATION,
        projection: { _id: 1 },
      });
      if (existingDup) {
        const dupErr = new Error(`Nhân vật "${name}" đã tồn tại trong danh sách này.`);
        dupErr.code = 11000;
        throw dupErr;
      }

      if (imagePayload) {
        await db.collection('evidence_images').updateOne(
          { _id: imagePayload.sha256 },
          {
            $setOnInsert: {
              data: new Binary(imagePayload.bytes),
              contentType: imagePayload.contentType,
              size: imagePayload.bytes.byteLength,
              filename: imagePayload.filename,
              createdAt: now,
            },
            $set: { lastStoredAt: now },
            $unset: { pending: '' },
          },
          { upsert: true },
        );
      }

      const doc =
        listType === 'trusted'
          ? {
              name,
              reason: reason || '',
              allCharacters,
              enrichmentSource: 'manual',
              enrichedAt: allCharacters.length > 1 ? now : null,
              addedByUserId,
              addedByTag,
              addedAt: now,
            }
          : {
              name,
              nameKey: normalizeNameKey(name),
              reason,
              raid: raid || '',
              logsUrl: logsUrl || '',
              notes: [
                {
                  at: now,
                  reason,
                  raid: raid || '',
                  byUserId: addedByUserId,
                  byName: addedByDisplayName,
                },
              ],
              imageUrl: '',
              imageMessageId: '',
              imageChannelId: '',
              imageSha256: imagePayload ? imagePayload.sha256 : '',
              allCharacters,
              enrichmentSource: 'manual',
              enrichedAt: allCharacters.length > 1 ? now : null,
              addedByUserId,
              addedByTag,
              addedByName: addedByTag,
              addedByDisplayName,
              addedAt: now,
              ...(meta.scoped ? { scope: scope || 'global', guildId: scope === 'server' ? guildId : '' } : {}),
            };

      await col.insertOne(doc);

      const saved = await col.findOne(queryFilter, { collation: CI_COLLATION });
      return saved ? serializeAdminEntry(saved, listType) : null;
    });

    return adminOk({ entry: created }, { createdAt: now.getTime() }, 201);
  } catch (err) {
    if (err?.code === 'TRUSTED_PROTECTED') {
      return adminError('TRUSTED_PROTECTED', err.message, 409);
    }
    if (err?.code === 11000) {
      return adminError(
        'DUPLICATE_ENTRY',
        `Nhân vật "${name}" đã tồn tại trong danh sách này.`,
        409,
      );
    }
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.MONGODB_URI,
      MONGODB_DB: env.MONGODB_DB,
      MONGODB_COLLECTION: meta.collection,
    });
    console.error('[admin/loalogs/entries] POST failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể tạo mục mới trong MongoDB lúc này.',
      503,
      { reason: mongoErr.code },
    );
  }
}
