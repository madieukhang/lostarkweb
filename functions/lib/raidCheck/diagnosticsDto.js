export const SUPPORT_DAILY_PASS_CAP = 24;
export const SUPPORT_MONTHLY_LOOKBACK_CAP = 2;

/**
 * Strict projection allowlist for `localsyncpreviews`.
 * Never includes `tokenFingerprint` or `projection`.
 */
export const LOCAL_SYNC_PREVIEW_PROJECTION = {
  _id: 0,
  jobId: 1,
  discordId: 1,
  scope: 1,
  status: 1,
  failureReason: 1,
  deltas: 1,
  partyDeltas: 1,
  createdAt: 1,
  applyingAt: 1,
  appliedAt: 1,
  cancelledAt: 1,
  expiresAt: 1,
};

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

function toVnDate(now = new Date()) {
  const ms = now instanceof Date ? now.getTime() : Number(now) || Date.now();
  return new Date(ms + VN_OFFSET_MS);
}

export function getVnDayKey(now = new Date()) {
  const vn = toVnDate(now);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const d = String(vn.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getVnMonthKey(now = new Date()) {
  const vn = toVnDate(now);
  const y = vn.getUTCFullYear();
  const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toTimestampMs(value) {
  if (!value) return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  }
  const num = Number(value);
  if (Number.isFinite(num) && num > 0) return num;
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Build diagnostics DTO for Local Sync preview jobs and Support Auto-Whitelist/Blacklist
 * bridge quotas. Strict allowlist: never forwards tokenFingerprint or projection.
 */
export function buildSyncDiagnosticsDTO({
  previews = [],
  dailyBudgetDoc = null,
  monthlyBudgetDoc = null,
  lookbackCursors = [],
  seenEncounterCount = 0,
  guildMemberMap = null,
  userDisplayMap = null,
  targetResetKey = '',
  now = new Date(),
} = {}) {
  const dayKey = getVnDayKey(now);
  const monthKey = getVnMonthKey(now);

  const safePreviews = Array.isArray(previews) ? previews : [];
  let pendingCount = 0;
  let failedCount = 0;
  let applyingCount = 0;
  let appliedRecentCount = 0;

  const jobs = [];
  for (const job of safePreviews) {
    const status = cleanStr(job?.status) || 'unknown';
    if (status === 'pending') pendingCount += 1;
    else if (status === 'failed') failedCount += 1;
    else if (status === 'applying') applyingCount += 1;
    else if (status === 'applied') appliedRecentCount += 1;

    if (jobs.length >= 20) continue;

    const discordId = cleanStr(job?.discordId);
    const guildEntry = guildMemberMap && discordId ? guildMemberMap.get(discordId) : null;
    const userEntry = userDisplayMap && discordId ? userDisplayMap.get(discordId) : null;
    const displayName =
      cleanStr(guildEntry?.displayName) ||
      cleanStr(userEntry?.displayName) ||
      cleanStr(userEntry?.username) ||
      discordId ||
      'Unknown';

    jobs.push({
      jobId: cleanStr(job?.jobId),
      discordId,
      displayName,
      scope: cleanStr(job?.scope) === 'solo' ? 'solo' : 'full',
      status,
      deltaCount: Array.isArray(job?.deltas) ? job.deltas.length : 0,
      partyDeltaCount: Array.isArray(job?.partyDeltas) ? job.partyDeltas.length : 0,
      failureReason: cleanStr(job?.failureReason),
      createdAt: toTimestampMs(job?.createdAt),
      applyingAt: toTimestampMs(job?.applyingAt),
      appliedAt: toTimestampMs(job?.appliedAt),
      cancelledAt: toTimestampMs(job?.cancelledAt),
      expiresAt: toTimestampMs(job?.expiresAt),
    });
  }

  const safeCursors = Array.isArray(lookbackCursors) ? lookbackCursors : [];
  let currentWeekLookbackMembers = 0;
  if (targetResetKey) {
    for (const cursor of safeCursors) {
      if (cleanStr(cursor?.lastPublicLookbackWeekKey) === targetResetKey) {
        currentWeekLookbackMembers += 1;
      }
    }
  }

  return {
    localSync: {
      pendingCount,
      failedCount,
      applyingCount,
      appliedRecentCount,
      totalRecentCount: safePreviews.length,
      jobs,
    },
    supportBridge: {
      dayKey,
      dailyProposed: Math.max(0, Number(dailyBudgetDoc?.proposedCount) || 0),
      dailyCap: SUPPORT_DAILY_PASS_CAP,
      monthKey,
      monthlyLookbackProposed: Math.max(0, Number(monthlyBudgetDoc?.proposedCount) || 0),
      monthlyLookbackCap: SUPPORT_MONTHLY_LOOKBACK_CAP,
      currentWeekLookbackMembers,
      totalLookbackCursors: safeCursors.length,
      seenEncounterCount: Math.max(0, Number(seenEncounterCount) || 0),
    },
  };
}
