import {
  adminError,
  adminOk,
  parseManagerIds,
} from '../../../lib/adminAuth.js';
import { serializeMongoError, withRaidDatabase } from '../../../lib/mongodb.js';
import {
  LOCAL_SYNC_PREVIEW_PROJECTION,
  buildSyncDiagnosticsDTO,
  getVnDayKey,
  getVnMonthKey,
} from '../../../lib/raidCheck/diagnosticsDto.js';
import {
  enrichMissingDiscordUsers,
  fetchGuildMembersCached,
} from '../../../lib/raidCheck/discordGuildCache.js';
import {
  SYNC_HEALTH_USER_PROJECTION,
  buildSyncHealthOverview,
} from '../../../lib/raidCheck/syncHealthDto.js';
import { getTargetResetKey } from '../../../lib/raidCheck/weeklyReset.js';

export async function onRequestGet({ env, waitUntil }) {
  if (!String(env.RAID_MONGODB_URI || '').trim()) {
    return adminError(
      'CONFIG_ERROR',
      'Chưa cấu hình biến môi trường RAID_MONGODB_URI trên Cloudflare Pages.',
      503,
    );
  }

  const collectionName = String(env.RAID_MONGODB_COLLECTION || 'users').trim() || 'users';
  const now = new Date();
  const dayKey = getVnDayKey(now);
  const monthKey = getVnMonthKey(now);
  const targetResetKey = getTargetResetKey(now);

  try {
    const [dbPayload, guildResult] = await Promise.all([
      withRaidDatabase(env, waitUntil, async (db) => {
        const [docs, previews, dailyBudgetDoc, monthlyBudgetDoc, lookbackCursors, seenCountRes] =
          await Promise.all([
            db
              .collection(collectionName)
              .find(
                { 'accounts.0': { $exists: true } },
                {
                  projection: SYNC_HEALTH_USER_PROJECTION,
                  batchSize: 500,
                  drainCursor: true,
                },
              )
              .toArray(),
            db
              .collection('localsyncpreviews')
              .find({}, { projection: LOCAL_SYNC_PREVIEW_PROJECTION, sort: { createdAt: -1 } })
              .limit(30)
              .toArray()
              .catch(() => []),
            db
              .collection('publicsupportdailybudgets')
              .findOne({ dayKey })
              .catch(() => null),
            db
              .collection('publicsupportmonthlylookbackbudgets')
              .findOne({ monthKey })
              .catch(() => null),
            db
              .collection('publicsupportlookbackcursors')
              .find({}, { projection: { _id: 0, discordId: 1, lastPublicLookbackWeekKey: 1 } })
              .limit(500)
              .toArray()
              .catch(() => []),
            db
              .collection('publicsupportseenencounters')
              .aggregate([{ $count: 'n' }])
              .toArray()
              .catch((err) => {
                console.warn('[admin/sync-health/overview] seenEncounters count failed:', err?.message || err);
                return [];
              }),
          ]);

        return {
          docs,
          previews,
          dailyBudgetDoc,
          monthlyBudgetDoc,
          lookbackCursors,
          seenEncounterCount: Number(seenCountRes?.[0]?.n) || 0,
        };
      }),
      fetchGuildMembersCached(env, waitUntil),
    ]);

    const { docs, previews, dailyBudgetDoc, monthlyBudgetDoc, lookbackCursors, seenEncounterCount } =
      dbPayload;

    const userDisplayMap = new Map();
    const discordIdSet = new Set();
    for (const d of docs) {
      const id = String(d?.discordId || '').trim();
      if (!id) continue;
      discordIdSet.add(id);
      userDisplayMap.set(id, {
        displayName: String(d?.discordDisplayName || d?.discordGlobalName || d?.discordUsername || '').trim(),
        username: String(d?.discordUsername || '').trim(),
      });
    }
    for (const job of previews) {
      const id = String(job?.discordId || '').trim();
      if (id) discordIdSet.add(id);
    }

    const guildMemberMap = await enrichMissingDiscordUsers(
      env,
      waitUntil,
      [...discordIdSet],
      guildResult,
    );

    const overview = buildSyncHealthOverview(docs, {
      guildMemberMap,
      managerIds: parseManagerIds(env),
      now,
    });

    const diagnostics = buildSyncDiagnosticsDTO({
      previews,
      dailyBudgetDoc,
      monthlyBudgetDoc,
      lookbackCursors,
      seenEncounterCount,
      guildMemberMap,
      userDisplayMap,
      targetResetKey,
      now,
    });

    return adminOk(
      {
        ...overview.data,
        diagnostics,
      },
      overview.meta,
    );
  } catch (err) {
    if (err?.code === 'CONFIG_ERROR') {
      return adminError('CONFIG_ERROR', err.message, 503);
    }
    const mongoErr = serializeMongoError(err, {
      MONGODB_URI: env.RAID_MONGODB_URI,
      MONGODB_DB: env.RAID_MONGODB_DB || 'manage',
      MONGODB_COLLECTION: collectionName,
    });
    console.error('[admin/sync-health/overview] failed:', mongoErr);
    return adminError(
      'UPSTREAM_UNAVAILABLE',
      'Không thể tải dữ liệu Sync Health từ MongoDB lúc này. Vui lòng thử lại sau.',
      503,
      { reason: mongoErr.code },
    );
  }
}
