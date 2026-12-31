export const WORKER_STALE_MS = 30_000;

function toIsoString(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function toMs(value) {
  if (!value) return null;
  const ms = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

export function evaluateWorkerHealth(docs, nowMs = Date.now(), maxStaleMs = WORKER_STALE_MS) {
  const list = Array.isArray(docs) ? docs : [];
  if (list.length === 0) {
    return {
      online: false,
      status: 'missing',
      maxStaleMs,
      workers: [],
      primaryWorker: null,
    };
  }

  const workers = list
    .map((doc) => {
      const lastSeenMs = toMs(doc?.lastSeenAt);
      const startedMs = toMs(doc?.startedAt);
      const ageMs = lastSeenMs !== null ? Math.max(0, nowMs - lastSeenMs) : null;
      const online = ageMs !== null && ageMs <= maxStaleMs;
      const uptimeMs = online && startedMs !== null ? Math.max(0, nowMs - startedMs) : null;
      return {
        workerId: String(doc?.workerId || 'default'),
        online,
        reason: lastSeenMs === null ? 'no-heartbeat-record' : online ? 'fresh' : 'stale-heartbeat',
        ageMs,
        uptimeMs,
        lastSeenAt: toIsoString(doc?.lastSeenAt),
        startedAt: toIsoString(doc?.startedAt),
        pid: typeof doc?.pid === 'number' ? doc.pid : null,
      };
    })
    .sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      if (a.workerId === 'default') return -1;
      if (b.workerId === 'default') return 1;
      return (a.ageMs ?? Infinity) - (b.ageMs ?? Infinity);
    });

  const primaryWorker = workers[0] || null;
  const anyOnline = workers.some((w) => w.online);
  return {
    online: anyOnline,
    status: anyOnline ? 'online' : 'stale',
    maxStaleMs,
    workers,
    primaryWorker,
  };
}

function extractTargetPath(rawUrl) {
  const text = String(rawUrl || '').trim();
  if (!text) return '';
  try {
    const parsed = new URL(text);
    return `${parsed.pathname}${parsed.search}`.slice(0, 120);
  } catch {
    return text.slice(0, 120);
  }
}

function isCfBlocked(httpStatus, errorText) {
  if (httpStatus === 403 || httpStatus === 503) return true;
  const lower = String(errorText || '').toLowerCase();
  return (
    lower.includes('403') ||
    lower.includes('503') ||
    lower.includes('cloudflare') ||
    lower.includes('challenge')
  );
}

export function summarizeScrapeJobs(jobs, nowMs = Date.now()) {
  const list = Array.isArray(jobs) ? jobs : [];
  const counts = {
    pending: 0,
    in_progress: 0,
    done: 0,
    failed: 0,
    cancelled: 0,
  };
  let cfBlockedCount = 0;
  let durationSum = 0;
  let durationCount = 0;

  const sanitized = list.map((job) => {
    const status = String(job?.status || 'pending');
    if (status in counts) counts[status] += 1;

    const httpStatus = typeof job?.result?.status === 'number' ? job.result.status : null;
    const errorText = String(job?.error || '').trim().slice(0, 240);
    const cfBlocked = isCfBlocked(httpStatus, errorText);
    if (cfBlocked) cfBlockedCount += 1;

    const startedMs = toMs(job?.startedAt);
    const completedMs = toMs(job?.completedAt);
    const durationMs =
      startedMs !== null && completedMs !== null && completedMs >= startedMs
        ? completedMs - startedMs
        : null;
    if (durationMs !== null && (status === 'done' || status === 'failed')) {
      durationSum += durationMs;
      durationCount += 1;
    }

    const deadlineMs = toMs(job?.deadlineAt);
    const expired = status === 'pending' && deadlineMs !== null && deadlineMs <= nowMs;

    return {
      id: String(job?._id || ''),
      url: String(job?.url || '').slice(0, 260),
      targetPath: extractTargetPath(job?.url),
      status,
      httpStatus,
      cfBlocked,
      expired,
      durationMs,
      error: errorText,
      createdAt: toIsoString(job?.createdAt),
      startedAt: toIsoString(job?.startedAt),
      completedAt: toIsoString(job?.completedAt),
      deadlineAt: toIsoString(job?.deadlineAt),
    };
  });

  const finishedCount = counts.done + counts.failed;
  const successRatePct =
    finishedCount > 0 ? Math.round((counts.done / finishedCount) * 1000) / 10 : null;
  const avgDurationMs = durationCount > 0 ? Math.round(durationSum / durationCount) : null;

  return {
    total: list.length,
    counts,
    successRatePct,
    cfBlockedCount,
    avgDurationMs,
    recentJobs: sanitized.slice(0, 30),
  };
}

export function serializeServerMonitorStates(docs, nowMs = Date.now()) {
  const list = Array.isArray(docs) ? docs : [];
  return list
    .map((doc) => {
      const alertUntilMs = toMs(doc?.alertClaimUntil);
      const outageUntilMs = toMs(doc?.outageClaimUntil);
      const lastCheckMs = toMs(doc?.lastCheckTime);
      return {
        serverName: String(doc?.serverName || ''),
        lastStatus: doc?.lastStatus ? String(doc.lastStatus) : null,
        lastCheckTime: toIsoString(doc?.lastCheckTime),
        lastCheckAgeMs: lastCheckMs !== null ? Math.max(0, nowMs - lastCheckMs) : null,
        lastAlertTime: toIsoString(doc?.lastAlertTime),
        recoveryPending: doc?.recoveryPending === true,
        outageNotice: doc?.outageNotice ? String(doc.outageNotice) : null,
        alertClaimActive: Boolean(alertUntilMs !== null && alertUntilMs > nowMs),
        outageClaimActive: Boolean(outageUntilMs !== null && outageUntilMs > nowMs),
        updatedAt: toIsoString(doc?.updatedAt),
      };
    })
    .sort((a, b) => a.serverName.localeCompare(b.serverName));
}

export function summarizeEvidenceHealth({
  listStats = [],
  imageSummary = null,
  legacySamples = [],
} = {}) {
  let totalEntries = 0;
  let permanentCount = 0;
  let legacyUrlOnlyCount = 0;
  let noEvidenceCount = 0;

  const byList = listStats.map((row) => {
    const total = Number(row?.total) || 0;
    const permanent = Number(row?.permanent) || 0;
    const legacyOnly = Number(row?.legacyOnly) || 0;
    const none = Math.max(0, total - permanent - legacyOnly);
    totalEntries += total;
    permanentCount += permanent;
    legacyUrlOnlyCount += legacyOnly;
    noEvidenceCount += none;
    return {
      listType: String(row?.listType || ''),
      total,
      permanent,
      legacyOnly,
      none,
    };
  });

  const withAnyEvidence = permanentCount + legacyUrlOnlyCount;
  const permanentPct =
    withAnyEvidence > 0 ? Math.round((permanentCount / withAnyEvidence) * 1000) / 10 : 100;

  return {
    totalEntries,
    permanentCount,
    legacyUrlOnlyCount,
    noEvidenceCount,
    permanentPct,
    storedImagesCount: Number(imageSummary?.count) || 0,
    storedImagesBytes: Number(imageSummary?.totalBytes) || 0,
    pendingImagesCount: Number(imageSummary?.pendingCount) || 0,
    byList,
    legacySamples: Array.isArray(legacySamples)
      ? legacySamples.slice(0, 15).map((item) => ({
          id: String(item?._id || item?.id || ''),
          listType: String(item?.listType || ''),
          name: String(item?.name || ''),
          raid: String(item?.raid || ''),
          addedAt: toIsoString(item?.addedAt),
        }))
      : [],
  };
}
