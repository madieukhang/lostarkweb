import { adminError, adminOk } from '../../../../lib/adminAuth.js';
import {
  evaluateWorkerHealth,
  serializeServerMonitorStates,
  summarizeEvidenceHealth,
  summarizeScrapeJobs,
} from '../../../../lib/loalogs/systemHealth.js';
import { serializeMongoError, withLoaDatabase } from '../../../../lib/mongodb.js';

const EVIDENCE_LISTS = [
  { listType: 'black', collection: 'blacklist' },
  { listType: 'watch', collection: 'watchlist' },
  { listType: 'white', collection: 'whitelist' },
];

const PERMANENT_COND = {
  $or: [
    { $gt: [{ $strLenCP: { $ifNull: ['$imageSha256', ''] } }, 0] },
    { $gt: [{ $strLenCP: { $ifNull: ['$imageMessageId', ''] } }, 0] },
  ],
};

const LEGACY_ONLY_COND = {
  $and: [
    { $eq: [{ $strLenCP: { $ifNull: ['$imageSha256', ''] } }, 0] },
    { $eq: [{ $strLenCP: { $ifNull: ['$imageMessageId', ''] } }, 0] },
    { $gt: [{ $strLenCP: { $ifNull: ['$imageUrl', ''] } }, 0] },
  ],
};

const LEGACY_FILTER = {
  $and: [
    { $or: [{ imageSha256: { $exists: false } }, { imageSha256: '' }, { imageSha256: null }] },
    { $or: [{ imageMessageId: { $exists: false } }, { imageMessageId: '' }, { imageMessageId: null }] },
    { imageUrl: { $exists: true, $nin: ['', null] } },
  ],
};

export async function onRequestGet({ env, waitUntil }) {
  try {
    const nowMs = Date.now();

    const data = await withLoaDatabase(env, waitUntil, async (db) => {
      const [
        heartbeatDocs,
        scrapeJobDocs,
        monitorDocs,
        pendingGroups,
        imageAgg,
        ...evidenceResults
      ] = await Promise.all([
        db.collection('worker_heartbeats').find({}).limit(20).toArray(),
        db
          .collection('scrape_jobs')
          .find(
            {},
            {
              sort: { createdAt: -1 },
              // Never project result.body or result.headers
              projection: {
                url: 1,
                status: 1,
                'result.status': 1,
                error: 1,
                createdAt: 1,
                startedAt: 1,
                completedAt: 1,
                deadlineAt: 1,
              },
            },
          )
          .limit(100)
          .toArray(),
        db.collection('server_monitor_states').find({}).limit(50).toArray(),
        db
          .collection('pending_approvals')
          .aggregate([
            {
              $group: {
                _id: { $ifNull: ['$source', 'manual'] },
                count: { $sum: 1 },
              },
            },
          ])
          .toArray(),
        db
          .collection('evidence_images')
          .aggregate([
            {
              // Never project binary `data`
              $group: {
                _id: null,
                count: { $sum: 1 },
                totalBytes: { $sum: { $ifNull: ['$size', 0] } },
                pendingCount: {
                  $sum: { $cond: [{ $eq: ['$pending', true] }, 1, 0] },
                },
              },
            },
          ])
          .toArray(),
        ...EVIDENCE_LISTS.flatMap(({ collection }) => [
          db
            .collection(collection)
            .aggregate([
              {
                $group: {
                  _id: null,
                  total: { $sum: 1 },
                  permanent: { $sum: { $cond: [PERMANENT_COND, 1, 0] } },
                  legacyOnly: { $sum: { $cond: [LEGACY_ONLY_COND, 1, 0] } },
                },
              },
            ])
            .toArray(),
          db
            .collection(collection)
            .find(LEGACY_FILTER, {
              sort: { addedAt: -1 },
              projection: { name: 1, raid: 1, addedAt: 1 },
            })
            .limit(8)
            .toArray(),
        ]),
      ]);

      const listStats = [];
      const legacySamples = [];
      for (let i = 0; i < EVIDENCE_LISTS.length; i += 1) {
        const meta = EVIDENCE_LISTS[i];
        const statRow = evidenceResults[i * 2]?.[0] || {};
        const sampleRows = evidenceResults[i * 2 + 1] || [];
        listStats.push({
          listType: meta.listType,
          total: statRow.total || 0,
          permanent: statRow.permanent || 0,
          legacyOnly: statRow.legacyOnly || 0,
        });
        for (const row of sampleRows) {
          legacySamples.push({ ...row, listType: meta.listType });
        }
      }
      legacySamples.sort((a, b) => {
        const ta = a.addedAt ? new Date(a.addedAt).getTime() : 0;
        const tb = b.addedAt ? new Date(b.addedAt).getTime() : 0;
        return tb - ta;
      });

      const pendingBySource = {};
      let pendingTotal = 0;
      for (const row of pendingGroups) {
        const key = String(row?._id || 'manual') || 'manual';
        const count = Number(row?.count) || 0;
        pendingBySource[key] = count;
        pendingTotal += count;
      }

      return {
        worker: evaluateWorkerHealth(heartbeatDocs, nowMs),
        scrapeQueue: summarizeScrapeJobs(scrapeJobDocs, nowMs),
        serverMonitors: serializeServerMonitorStates(monitorDocs, nowMs),
        evidence: summarizeEvidenceHealth({
          listStats,
          imageSummary: imageAgg[0] || null,
          legacySamples,
        }),
        pendingApprovals: {
          total: pendingTotal,
          bySource: pendingBySource,
        },
      };
    });

    return adminOk(data, { generatedAt: nowMs });
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.MONGODB_URI,
      MONGODB_DB: env.MONGODB_DB,
      MONGODB_COLLECTION: 'worker_heartbeats',
    });
    console.error('[admin/loalogs/health] GET failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể tải trạng thái hệ thống LoaLogs từ MongoDB.',
      503,
      { reason: mongoErr.code },
    );
  }
}
