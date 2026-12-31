import { adminError, adminOk } from '../../../../lib/adminAuth.js';
import {
  AUTO_CONFIG_COLLECTION,
  BLACKLIST_BUDGET_COLLECTION,
  BLACKLIST_CONFIG_KEY,
  BLACKLIST_STATE_COLLECTION,
  CONFIG_SINGLETON_KEY,
  DEFAULT_BLACKLIST_DAILY_CAP,
  DEFAULT_NEAR_MISS_DAILY_CAP,
  WHITELIST_BUDGET_COLLECTION,
  WHITELIST_STATE_COLLECTION,
  buildConfigUpsertUpdate,
  formatVnDayKey,
  normalizeBlacklistConfig,
  normalizeWhitelistConfig,
  serializeAutoState,
  validateAutoConfigPatch,
} from '../../../../lib/loalogs/autoList.js';
import { serializeMongoError, withLoaDatabase } from '../../../../lib/mongodb.js';

function handleDbError(err, env, collection, label) {
  if (err?.code === 'CONFIG_ERROR') {
    return adminError('CONFIG_ERROR', err.message, 503);
  }
  const mongoErr = serializeMongoError(err, {
    MONGODB_URI: env.MONGODB_URI,
    MONGODB_DB: env.MONGODB_DB,
    MONGODB_COLLECTION: collection,
  });
  console.error(`[admin/loalogs/auto-list] ${label} failed:`, mongoErr);
  return adminError(
    'UPSTREAM_UNAVAILABLE',
    'Không thể kết nối MongoDB LoaLogs lúc này. Vui lòng thử lại sau.',
    503,
    { reason: mongoErr.code },
  );
}

export async function onRequestGet({ env, waitUntil }) {
  try {
    const now = new Date();
    const nowMs = now.getTime();
    const todayKey = formatVnDayKey(now);

    const payload = await withLoaDatabase(env, waitUntil, async (db) => {
      const [
        configDocs,
        whitelistStateDocs,
        blacklistStateDocs,
        whitelistBudgetDocs,
        blacklistBudgetDocs,
      ] = await Promise.all([
        db
          .collection(AUTO_CONFIG_COLLECTION)
          .find({ key: { $in: [CONFIG_SINGLETON_KEY, BLACKLIST_CONFIG_KEY] } })
          .toArray(),
        db
          .collection(WHITELIST_STATE_COLLECTION)
          .find({}, { sort: { updatedAt: -1 } })
          .limit(100)
          .toArray(),
        db
          .collection(BLACKLIST_STATE_COLLECTION)
          .find({}, { sort: { updatedAt: -1 } })
          .limit(100)
          .toArray(),
        db
          .collection(WHITELIST_BUDGET_COLLECTION)
          .find({}, { sort: { dayKey: -1 }, projection: { dayKey: 1, count: 1 } })
          .limit(7)
          .toArray(),
        db
          .collection(BLACKLIST_BUDGET_COLLECTION)
          .find({}, { sort: { dayKey: -1 }, projection: { dayKey: 1, count: 1 } })
          .limit(7)
          .toArray(),
      ]);

      const whiteDoc = configDocs.find((d) => d.key === CONFIG_SINGLETON_KEY) || null;
      const blackDoc = configDocs.find((d) => d.key === BLACKLIST_CONFIG_KEY) || null;

      const whitelistStates = whitelistStateDocs
        .map((d) => serializeAutoState(d, 'whitelist', nowMs))
        .filter(Boolean);
      const blacklistStates = blacklistStateDocs
        .map((d) => serializeAutoState(d, 'blacklist', nowMs))
        .filter(Boolean);

      const whiteTodayDoc = whitelistBudgetDocs.find((d) => d.dayKey === todayKey);
      const blackTodayDoc = blacklistBudgetDocs.find((d) => d.dayKey === todayKey);

      const allStates = [...whitelistStates, ...blacklistStates];
      const summary = {
        totalStates: allStates.length,
        whitelistStates: whitelistStates.length,
        blacklistStates: blacklistStates.length,
        activeCooldowns: allStates.filter((s) => s.rejectedActive || s.nearMissRejectedActive)
          .length,
        unansweredCount: allStates.filter((s) => Boolean(s.unanswered)).length,
        withGateProgress: allStates.filter((s) => s.gateProgress.length > 0).length,
      };

      return {
        whitelistConfig: normalizeWhitelistConfig(whiteDoc),
        blacklistConfig: normalizeBlacklistConfig(blackDoc),
        todayKey,
        budgets: {
          whitelistNearMiss: {
            todayUsed: Number(whiteTodayDoc?.count) || 0,
            dailyCap: DEFAULT_NEAR_MISS_DAILY_CAP,
            history: whitelistBudgetDocs.map((d) => ({
              dayKey: String(d.dayKey || ''),
              count: Number(d.count) || 0,
            })),
          },
          blacklist: {
            todayUsed: Number(blackTodayDoc?.count) || 0,
            dailyCap: DEFAULT_BLACKLIST_DAILY_CAP,
            history: blacklistBudgetDocs.map((d) => ({
              dayKey: String(d.dayKey || ''),
              count: Number(d.count) || 0,
            })),
          },
        },
        states: {
          whitelist: whitelistStates,
          blacklist: blacklistStates,
        },
        summary,
      };
    });

    return adminOk(payload, { generatedAt: nowMs });
  } catch (err) {
    return handleDbError(err, env, AUTO_CONFIG_COLLECTION, 'GET');
  }
}

export async function onRequestPatch({ request, env, waitUntil, data }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return adminError('INVALID_JSON', 'Body JSON không hợp lệ.', 400);
  }

  const validated = validateAutoConfigPatch(body);
  if (!validated.ok) {
    return adminError(validated.code, validated.message, 400);
  }

  const targetKey = validated.target === 'whitelist' ? CONFIG_SINGLETON_KEY : BLACKLIST_CONFIG_KEY;

  try {
    const updated = await withLoaDatabase(env, waitUntil, async (db) => {
      const col = db.collection(AUTO_CONFIG_COLLECTION);
      const existing = await col.findOne({ key: targetKey });
      const { filter, update } = buildConfigUpsertUpdate(
        existing,
        validated,
        data?.adminSession || {},
        new Date(),
      );
      await col.updateOne(filter, update, { upsert: true });
      const saved = await col.findOne({ key: targetKey });
      return validated.target === 'whitelist'
        ? normalizeWhitelistConfig(saved)
        : normalizeBlacklistConfig(saved);
    });

    return adminOk({ target: validated.target, config: updated }, { updatedAt: Date.now() });
  } catch (err) {
    return handleDbError(err, env, AUTO_CONFIG_COLLECTION, 'PATCH');
  }
}
