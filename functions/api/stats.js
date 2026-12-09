import { CI_COLLATION, PUBLIC_BLACKLIST_SCOPE } from '../lib/characterLookup.js';
import { serializeMongoError, withDatabase } from '../lib/mongodb.js';

const LIST_DEFS = [
  { key: 'black', collection: 'blacklist', scoped: true },
  { key: 'watch', collection: 'watchlist', scoped: false },
  { key: 'white', collection: 'whitelist', scoped: false },
];

const SUPPORT_CLASS_IDS = ['bard', 'holyknight', 'yinyangshi', 'holyknight_female'];
const CLASS_ALIASES = {
  force_master: 'soulmaster',
  hawk_eye: 'hawkeye',
};

function safeTrimStringExpr(expr) {
  return {
    $trim: {
      input: {
        $cond: [{ $eq: [{ $type: expr }, 'string'] }, expr, ''],
      },
    },
  };
}

function nonEmptyFieldExpr(fieldPath) {
  return { $ne: [safeTrimStringExpr(fieldPath), ''] };
}

function buildSixMonthWindow(now) {
  const startYear = now.getUTCFullYear();
  const startMonth = now.getUTCMonth() - 5;
  const startDate = new Date(Date.UTC(startYear, startMonth, 1, 0, 0, 0, 0));

  const months = [];
  for (let offset = 0; offset < 6; offset += 1) {
    const d = new Date(Date.UTC(startYear, startMonth + offset, 1));
    const year = d.getUTCFullYear();
    const monthNum = String(d.getUTCMonth() + 1).padStart(2, '0');
    months.push({
      month: `${year}-${monthNum}`,
      label: `${monthNum}/${year}`,
      black: 0,
      watch: 0,
      white: 0,
      total: 0,
    });
  }

  return { startDate, months };
}

function buildListFacetPipeline({ scoped, sevenDaysAgo, thirtyDaysAgo, sixMonthsStart }) {
  const matchFilter = scoped ? PUBLIC_BLACKLIST_SCOPE : {};

  return [
    { $match: matchFilter },
    {
      $lookup: {
        from: 'roster_snapshots',
        localField: 'name',
        foreignField: 'name',
        as: '_snap',
      },
    },
    {
      $addFields: {
        _notesArr: { $cond: [{ $isArray: '$notes' }, '$notes', []] },
        _directRaid: safeTrimStringExpr('$raid'),
        _classIdRaw: safeTrimStringExpr({ $arrayElemAt: ['$_snap.classId', 0] }),
        _world: safeTrimStringExpr({ $arrayElemAt: ['$_snap.world', 0] }),
        _itemLevel: {
          $cond: [
            { $isNumber: { $arrayElemAt: ['$_snap.itemLevel', 0] } },
            { $arrayElemAt: ['$_snap.itemLevel', 0] },
            0,
          ],
        },
        _hasEvidence: {
          $or: [
            nonEmptyFieldExpr('$imageSha256'),
            nonEmptyFieldExpr('$imageMessageId'),
            nonEmptyFieldExpr('$imageUrl'),
            nonEmptyFieldExpr('$logsUrl'),
          ],
        },
      },
    },
    {
      $addFields: {
        _noteCount: { $max: [{ $size: '$_notesArr' }, 1] },
        _lastActivityAt: { $max: ['$addedAt', { $max: '$_notesArr.at' }] },
        _latestNoteRaid: safeTrimStringExpr({ $arrayElemAt: ['$_notesArr.raid', -1] }),
        _classId: { $toLower: '$_classIdRaw' },
      },
    },
    {
      $addFields: {
        _effectiveRaid: {
          $cond: [{ $ne: ['$_directRaid', ''] }, '$_directRaid', '$_latestNoteRaid'],
        },
      },
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              totalNotes: { $sum: '$_noteCount' },
              repeatCount: { $sum: { $cond: [{ $gte: ['$_noteCount', 2] }, 1, 0] } },
              withEvidence: { $sum: { $cond: ['$_hasEvidence', 1, 0] } },
              added7d: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: [{ $type: '$addedAt' }, 'date'] },
                        { $gte: ['$addedAt', sevenDaysAgo] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              added30d: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: [{ $type: '$addedAt' }, 'date'] },
                        { $gte: ['$addedAt', thirtyDaysAgo] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              active7d: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: [{ $type: '$_lastActivityAt' }, 'date'] },
                        { $gte: ['$_lastActivityAt', sevenDaysAgo] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              active30d: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: [{ $type: '$_lastActivityAt' }, 'date'] },
                        { $gte: ['$_lastActivityAt', thirtyDaysAgo] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              supportCount: {
                $sum: { $cond: [{ $in: ['$_classId', SUPPORT_CLASS_IDS] }, 1, 0] },
              },
            },
          },
        ],
        raids: [
          { $match: { _effectiveRaid: { $ne: '' } } },
          { $group: { _id: '$_effectiveRaid', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $limit: 12 },
        ],
        monthly: [
          { $match: { addedAt: { $type: 'date', $gte: sixMonthsStart } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m', date: '$addedAt' } },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ],
        topRepeats: [
          { $match: { _noteCount: { $gte: 2 } } },
          { $sort: { _noteCount: -1, _lastActivityAt: -1 } },
          { $limit: 10 },
          {
            $project: {
              _id: 1,
              name: 1,
              raid: '$_effectiveRaid',
              noteCount: '$_noteCount',
              classId: '$_classId',
              itemLevel: '$_itemLevel',
              addedAt: 1,
              updatedAt: '$_lastActivityAt',
            },
          },
        ],
        classes: [
          { $match: { _classId: { $ne: '' } } },
          { $group: { _id: '$_classId', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $limit: 40 },
        ],
        worlds: [
          { $match: { _world: { $ne: '' } } },
          { $group: { _id: '$_world', count: { $sum: 1 } } },
          { $sort: { count: -1, _id: 1 } },
          { $limit: 20 },
        ],
      },
    },
  ];
}

function emptySummary() {
  return {
    total: 0,
    totalNotes: 0,
    repeatCount: 0,
    withEvidence: 0,
    added7d: 0,
    added30d: 0,
    active7d: 0,
    active30d: 0,
    supportCount: 0,
  };
}

function toSummary(rawDoc) {
  if (!rawDoc) return emptySummary();
  return {
    total: Number(rawDoc.total) || 0,
    totalNotes: Number(rawDoc.totalNotes) || 0,
    repeatCount: Number(rawDoc.repeatCount) || 0,
    withEvidence: Number(rawDoc.withEvidence) || 0,
    added7d: Number(rawDoc.added7d) || 0,
    added30d: Number(rawDoc.added30d) || 0,
    active7d: Number(rawDoc.active7d) || 0,
    active30d: Number(rawDoc.active30d) || 0,
    supportCount: Number(rawDoc.supportCount) || 0,
  };
}

function toIsoString(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function normalizeClassId(raw) {
  const lower = String(raw || '').trim().toLowerCase();
  return CLASS_ALIASES[lower] || lower;
}

function normalizeClassBuckets(rows) {
  const map = new Map();
  for (const row of rows || []) {
    const classId = normalizeClassId(row?._id);
    if (!classId) continue;
    map.set(classId, (map.get(classId) || 0) + (Number(row?.count) || 0));
  }
  return Array.from(map.entries())
    .map(([classId, count]) => ({ classId, count }))
    .sort((a, b) => b.count - a.count || a.classId.localeCompare(b.classId));
}

function normalizeRaidBuckets(rows) {
  const map = new Map();
  for (const row of rows || []) {
    const raid = String(row?._id || '').trim();
    if (!raid) continue;
    const key = raid.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.count += Number(row?.count) || 0;
    } else {
      map.set(key, { raid, count: Number(row?.count) || 0 });
    }
  }
  return Array.from(map.values())
    .sort((a, b) => b.count - a.count || a.raid.localeCompare(b.raid));
}

export async function onRequestGet({ env, waitUntil }) {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=120' };
  const errorHeaders = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
  const startedAt = Date.now();

  try {
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const { startDate: sixMonthsStart, months } = buildSixMonthWindow(now);

    const facetResults = await withDatabase(env, waitUntil, async (db) => {
      const entries = await Promise.all(
        LIST_DEFS.map(async ({ key, collection, scoped }) => {
          const pipeline = buildListFacetPipeline({
            scoped,
            sevenDaysAgo,
            thirtyDaysAgo,
            sixMonthsStart,
          });
          const docs = await db
            .collection(collection)
            .aggregate(pipeline, { collation: CI_COLLATION, batchSize: 5 })
            .toArray();
          return [key, docs[0] || {}];
        }),
      );
      return Object.fromEntries(entries);
    });

    const overview = {
      black: toSummary(facetResults.black?.summary?.[0]),
      watch: toSummary(facetResults.watch?.summary?.[0]),
      white: toSummary(facetResults.white?.summary?.[0]),
    };
    const combinedTotal = overview.black.total + overview.watch.total + overview.white.total;
    const combinedWithEvidence =
      overview.black.withEvidence + overview.watch.withEvidence + overview.white.withEvidence;
    overview.combined = {
      total: combinedTotal,
      totalNotes: overview.black.totalNotes + overview.watch.totalNotes + overview.white.totalNotes,
      repeatCount: overview.black.repeatCount + overview.watch.repeatCount + overview.white.repeatCount,
      withEvidence: combinedWithEvidence,
      evidenceRate: combinedTotal > 0 ? Math.round((combinedWithEvidence / combinedTotal) * 100) : 0,
      added7d: overview.black.added7d + overview.watch.added7d + overview.white.added7d,
      added30d: overview.black.added30d + overview.watch.added30d + overview.white.added30d,
    };

    const monthByKey = new Map(months.map((m) => [m.month, m]));
    for (const key of ['black', 'watch', 'white']) {
      for (const row of facetResults[key]?.monthly || []) {
        const bucket = monthByKey.get(String(row?._id || ''));
        if (bucket) {
          const count = Number(row?.count) || 0;
          bucket[key] += count;
          bucket.total += count;
        }
      }
    }

    const raidsByList = {
      black: normalizeRaidBuckets(facetResults.black?.raids).slice(0, 8),
      watch: normalizeRaidBuckets(facetResults.watch?.raids).slice(0, 8),
      white: normalizeRaidBuckets(facetResults.white?.raids).slice(0, 8),
    };
    const combinedRaidRows = [
      ...(facetResults.black?.raids || []),
      ...(facetResults.watch?.raids || []),
      ...(facetResults.white?.raids || []),
    ];
    raidsByList.all = normalizeRaidBuckets(combinedRaidRows).slice(0, 8);

    const classesByList = {
      black: normalizeClassBuckets(facetResults.black?.classes).slice(0, 10),
      watch: normalizeClassBuckets(facetResults.watch?.classes).slice(0, 10),
      white: normalizeClassBuckets(facetResults.white?.classes).slice(0, 10),
    };
    const combinedClassRows = [
      ...(facetResults.black?.classes || []),
      ...(facetResults.watch?.classes || []),
      ...(facetResults.white?.classes || []),
    ];
    classesByList.all = normalizeClassBuckets(combinedClassRows).slice(0, 10);

    const worldMap = new Map();
    for (const key of ['black', 'watch', 'white']) {
      for (const row of facetResults[key]?.worlds || []) {
        const worldName = String(row?._id || '').trim();
        if (!worldName) continue;
        const mapKey = worldName.toLowerCase();
        if (!worldMap.has(mapKey)) {
          worldMap.set(mapKey, { world: worldName, black: 0, watch: 0, white: 0, total: 0 });
        }
        const bucket = worldMap.get(mapKey);
        const count = Number(row?.count) || 0;
        bucket[key] += count;
        bucket.total += count;
      }
    }
    const worlds = Array.from(worldMap.values())
      .sort((a, b) => b.total - a.total || a.world.localeCompare(b.world))
      .slice(0, 8);

    const repeatCandidates = [];
    for (const key of ['black', 'watch']) {
      for (const doc of facetResults[key]?.topRepeats || []) {
        const name = String(doc?.name || '').trim();
        if (!name) continue;
        repeatCandidates.push({
          id: String(doc._id),
          status: key,
          name,
          raid: String(doc.raid || '').trim(),
          noteCount: Number(doc.noteCount) || 2,
          classId: normalizeClassId(doc.classId),
          itemLevel: Number(doc.itemLevel) || 0,
          addedAt: toIsoString(doc.addedAt),
          updatedAt: toIsoString(doc.updatedAt) || toIsoString(doc.addedAt),
        });
      }
    }
    repeatCandidates.sort((a, b) => {
      if (b.noteCount !== a.noteCount) return b.noteCount - a.noteCount;
      const aTime = a.updatedAt ? Date.parse(a.updatedAt) || 0 : 0;
      const bTime = b.updatedAt ? Date.parse(b.updatedAt) || 0 : 0;
      return bTime - aTime;
    });

    return new Response(
      JSON.stringify({
        overview,
        monthly: months,
        raids: raidsByList,
        topRepeats: repeatCandidates.slice(0, 8),
        classes: classesByList,
        worlds,
        elapsedMs: Date.now() - startedAt,
      }),
      { headers },
    );
  } catch (error) {
    const details = serializeMongoError(error, env);
    console.error('MongoDB stats aggregation failed', details);
    return new Response(
      JSON.stringify({ error: 'Không thể tải dữ liệu thống kê lúc này.', code: details.code }),
      { status: 500, headers: errorHeaders },
    );
  }
}
