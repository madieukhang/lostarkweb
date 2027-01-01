import {
  RAID_CHECK_MIN_ITEM_LEVEL,
  ROSTER_NOTE_WINDOW_MS,
  resolveClassInfo,
} from './characterViewModel.js';
import { buildAccountKey } from './dto.js';
import { getTargetResetKey, nextWeeklyResetAtMs } from './weeklyReset.js';

export const AUTO_SYNC_STALE_THRESHOLD_MS = 24 * 60 * 60 * 1000;
export const LOCAL_SYNC_STALE_THRESHOLD_MS = 72 * 60 * 60 * 1000;
export const ROSTER_REFRESH_STALE_THRESHOLD_MS = 48 * 60 * 60 * 1000;

/**
 * Strict projection allowlist for Sync & Roster Health Monitor.
 * Never includes sideTasks, sharedTasks, lastLocalSyncToken,
 * lastLocalSyncTokenExpAt, autoManageDailyLeaseToken, or assignedRaids.
 */
export const SYNC_HEALTH_USER_PROJECTION = {
  _id: 0,
  discordId: 1,
  weeklyResetKey: 1,
  autoManageEnabled: 1,
  localSyncEnabled: 1,
  lastAutoManageSyncAt: 1,
  lastAutoManageAttemptAt: 1,
  lastLocalSyncAt: 1,
  localSyncLinkedAt: 1,
  lastDailyRosterAttemptAt: 1,
  lastAutoManageDailyFinishedDayKey: 1,
  lastAutoManageDailyFinishedAt: 1,
  lastAutoManageDailyOutcome: 1,
  autoManageDailyAttemptCount: 1,
  autoManageDailyNextAttemptAt: 1,
  discordUsername: 1,
  discordGlobalName: 1,
  discordDisplayName: 1,
  'accounts.accountName': 1,
  'accounts.lastRefreshedAt': 1,
  'accounts.lastRefreshAttemptAt': 1,
  'accounts.registeredBy': 1,
  'accounts.newRosterChars': 1,
  'accounts.characters.id': 1,
  'accounts.characters.name': 1,
  'accounts.characters.charName': 1,
  'accounts.characters.class': 1,
  'accounts.characters.className': 1,
  'accounts.characters.itemLevel': 1,
  'accounts.characters.publicLogDisabled': 1,
  'accounts.characters.publicLogDisabledAt': 1,
  'accounts.characters.renamedFrom': 1,
  'accounts.characters.renamedAt': 1,
};

const DAILY_OUTCOME_MAP = {
  'in-flight': { label: 'Đang chạy', severity: 'neutral' },
  success: { label: 'Thành công', severity: 'ok' },
  'all-private': { label: 'Tất cả log đang tắt', severity: 'error' },
  'no-actionable': { label: 'Không có char cần sync', severity: 'neutral' },
  'retry-scheduled': { label: 'Chờ thử lại', severity: 'warning' },
  'retry-exhausted': { label: 'Hết lượt thử lại', severity: 'error' },
  'rate-limited': { label: 'Bị giới hạn tốc độ (429)', severity: 'warning' },
  disabled: { label: 'Đã tắt Auto-sync', severity: 'neutral' },
  'no-roster': { label: 'Không có roster', severity: 'neutral' },
};

const HEALTH_STATUS_RANK = {
  critical: 0,
  warning: 1,
  healthy: 2,
};

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function toTimestampMs(value) {
  if (value === null || value === undefined || value === '') return null;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string') {
    const parsed = Number(value);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
    const dateMs = Date.parse(value);
    return Number.isFinite(dateMs) && dateMs > 0 ? dateMs : null;
  }
  return null;
}

function mapDailyOutcome(rawOutcome) {
  const key = cleanStr(rawOutcome);
  if (!key) {
    return { key: '', label: 'Chưa ghi nhận', severity: 'neutral' };
  }
  const entry = DAILY_OUTCOME_MAP[key];
  if (entry) {
    return { key, label: entry.label, severity: entry.severity };
  }
  return { key, label: key, severity: 'neutral' };
}

/**
 * Strict allowlist DTO mapper for Sync & Roster Health Monitor.
 * Keeps all accounts and characters (including < 1720 iLvl) so managers can
 * diagnose private logs, stale refreshes, renames, and newly discovered alts.
 */
export function toSyncHealthMemberDTO(
  userDoc,
  { guildMemberMap = null, managerIds = new Set(), now = Date.now(), targetResetKey = '' } = {},
) {
  const discordId = cleanStr(userDoc?.discordId);
  if (!discordId) return null;

  const rawAccounts = Array.isArray(userDoc?.accounts) ? userDoc.accounts : [];
  if (rawAccounts.length === 0) return null;

  const nowMs = now instanceof Date ? now.getTime() : Number(now) || Date.now();
  const isManagerRoster = managerIds instanceof Set ? managerIds.has(discordId) : false;
  const guildMember = guildMemberMap ? guildMemberMap.get(discordId) || null : null;
  const inGuild =
    guildMember && 'inGuild' in guildMember
      ? guildMember.inGuild
      : guildMemberMap
        ? Boolean(guildMember)
        : null;

  const displayName =
    cleanStr(guildMember?.displayName) ||
    cleanStr(userDoc?.discordDisplayName) ||
    cleanStr(userDoc?.discordGlobalName) ||
    cleanStr(userDoc?.discordUsername) ||
    discordId;
  const username = cleanStr(guildMember?.username) || cleanStr(userDoc?.discordUsername);
  const avatarUrl = cleanStr(guildMember?.avatarUrl) || null;

  const syncMode = userDoc?.localSyncEnabled
    ? 'local'
    : userDoc?.autoManageEnabled
      ? 'auto'
      : 'off';

  const weeklyResetKey = cleanStr(userDoc?.weeklyResetKey);
  const resetLagging = Boolean(weeklyResetKey && targetResetKey && weeklyResetKey !== targetResetKey);

  const lastAutoManageSyncAt = toTimestampMs(userDoc?.lastAutoManageSyncAt);
  const lastAutoManageAttemptAt = toTimestampMs(userDoc?.lastAutoManageAttemptAt);
  const lastLocalSyncAt = toTimestampMs(userDoc?.lastLocalSyncAt);
  const localSyncLinkedAt = toTimestampMs(userDoc?.localSyncLinkedAt);
  const lastDailyRosterAttemptAt = toTimestampMs(userDoc?.lastDailyRosterAttemptAt);
  const lastAutoManageDailyFinishedDayKey = cleanStr(userDoc?.lastAutoManageDailyFinishedDayKey);
  const lastAutoManageDailyFinishedAt = toTimestampMs(userDoc?.lastAutoManageDailyFinishedAt);
  const autoManageDailyAttemptCount = Number(userDoc?.autoManageDailyAttemptCount) || 0;
  const autoManageDailyNextAttemptAt = toTimestampMs(userDoc?.autoManageDailyNextAttemptAt);
  const outcomeInfo = mapDailyOutcome(userDoc?.lastAutoManageDailyOutcome);

  const seenAccountKeys = new Map();
  const accounts = [];

  let totalCharacters = 0;
  let eligibleCharacters = 0;
  let privateLogCount = 0;
  let relevantPrivateLogCount = 0;
  let renamedCount = 0;
  let newRosterCount = 0;
  let staleRosterCount = 0;
  let refreshFailedCount = 0;

  for (let idx = 0; idx < rawAccounts.length; idx += 1) {
    const account = rawAccounts[idx] || {};
    const baseKey = buildAccountKey(account, idx);
    const seenCount = seenAccountKeys.get(baseKey) || 0;
    seenAccountKeys.set(baseKey, seenCount + 1);
    const accountKey = seenCount === 0 ? baseKey : `${baseKey}#${seenCount}`;

    const lastRefreshedAt = toTimestampMs(account?.lastRefreshedAt);
    const lastRefreshAttemptAt = toTimestampMs(account?.lastRefreshAttemptAt);
    const refreshStale =
      !lastRefreshedAt || nowMs - lastRefreshedAt > ROSTER_REFRESH_STALE_THRESHOLD_MS;
    const refreshFailedRecent = Boolean(
      lastRefreshAttemptAt && (!lastRefreshedAt || lastRefreshAttemptAt > lastRefreshedAt),
    );
    if (refreshStale) staleRosterCount += 1;
    if (refreshFailedRecent) refreshFailedCount += 1;

    const rawChars = Array.isArray(account?.characters) ? account.characters : [];
    const privateLogChars = [];
    const renamedChars = [];
    let accountEligible = 0;

    for (const char of rawChars) {
      const charName = cleanStr(char?.name || char?.charName);
      if (!charName) continue;
      const itemLevel = Number(char?.itemLevel) || 0;
      const raidCheckRelevant = itemLevel >= RAID_CHECK_MIN_ITEM_LEVEL;
      if (raidCheckRelevant) accountEligible += 1;

      const { classId, className, role } = resolveClassInfo(char?.class || char?.className);
      const id = cleanStr(char?.id) || charName.toLowerCase();

      if (char?.publicLogDisabled === true) {
        privateLogChars.push({
          id,
          name: charName,
          classId,
          className,
          role,
          itemLevel,
          raidCheckRelevant,
          publicLogDisabledAt: toTimestampMs(char?.publicLogDisabledAt),
        });
        if (raidCheckRelevant) relevantPrivateLogCount += 1;
      }

      const renamedFrom = cleanStr(char?.renamedFrom);
      const renamedAt = toTimestampMs(char?.renamedAt);
      if (renamedFrom && renamedAt && nowMs - renamedAt <= ROSTER_NOTE_WINDOW_MS) {
        renamedChars.push({
          id,
          name: charName,
          renamedFrom,
          renamedAt,
          classId,
          className,
          itemLevel,
        });
      }
    }

    const rawNewChars = Array.isArray(account?.newRosterChars) ? account.newRosterChars : [];
    const newRosterChars = [];
    for (const entry of rawNewChars) {
      const name = cleanStr(entry?.name);
      const seenAt = toTimestampMs(entry?.seenAt);
      if (!name || !seenAt || nowMs - seenAt > ROSTER_NOTE_WINDOW_MS) continue;
      newRosterChars.push({ name, seenAt });
    }

    totalCharacters += rawChars.length;
    eligibleCharacters += accountEligible;
    privateLogCount += privateLogChars.length;
    renamedCount += renamedChars.length;
    newRosterCount += newRosterChars.length;

    accounts.push({
      accountKey,
      accountName: cleanStr(account?.accountName) || 'Main Roster',
      registeredBy: cleanStr(account?.registeredBy) || null,
      lastRefreshedAt,
      lastRefreshAttemptAt,
      refreshStale,
      refreshFailedRecent,
      totalCharacters: rawChars.length,
      eligibleCharacters: accountEligible,
      privateLogChars,
      renamedChars,
      newRosterChars,
    });
  }

  const issues = [];

  if (privateLogCount > 0) {
    const severity = relevantPrivateLogCount > 0 || syncMode === 'auto' ? 'critical' : 'warning';
    issues.push({
      code: 'public_log_disabled',
      severity,
      label:
        relevantPrivateLogCount > 0
          ? `${privateLogCount} char tắt Public Log (${relevantPrivateLogCount} 1720+)`
          : `${privateLogCount} char tắt Public Log`,
    });
  }

  if (
    outcomeInfo.key === 'all-private' ||
    outcomeInfo.key === 'retry-exhausted'
  ) {
    issues.push({
      code: 'daily_sync_error',
      severity: 'critical',
      label:
        outcomeInfo.key === 'all-private'
          ? 'Daily sync: tất cả log đều tắt'
          : 'Daily sync: hết lượt thử lại',
    });
  }

  if (syncMode === 'auto') {
    if (!lastAutoManageSyncAt) {
      const hasAttemptedOrFailed = Boolean(
        lastAutoManageAttemptAt ||
          outcomeInfo.key === 'all-private' ||
          outcomeInfo.key === 'retry-exhausted' ||
          outcomeInfo.key === 'retry-scheduled' ||
          outcomeInfo.key === 'rate-limited',
      );
      if (hasAttemptedOrFailed) {
        issues.push({
          code: 'sync_never_succeeded',
          severity: 'critical',
          label: 'Chưa từng sync thành công',
        });
      } else {
        issues.push({
          code: 'sync_pending_first',
          severity: 'warning',
          label: 'Chờ bot đồng bộ lần đầu (~5p)',
        });
      }
    } else if (
      lastAutoManageAttemptAt &&
      lastAutoManageAttemptAt > lastAutoManageSyncAt
    ) {
      issues.push({
        code: 'sync_attempt_failed',
        severity: 'critical',
        label: 'Lần sync gần nhất thất bại',
      });
    }
  }

  if (
    outcomeInfo.key === 'retry-scheduled' ||
    outcomeInfo.key === 'rate-limited'
  ) {
    issues.push({
      code: 'daily_sync_deferred',
      severity: 'warning',
      label:
        outcomeInfo.key === 'rate-limited'
          ? 'Daily sync đang tạm hoãn (429)'
          : 'Daily sync đang chờ thử lại',
    });
  }

  if (
    (syncMode === 'auto' &&
      lastAutoManageSyncAt &&
      nowMs - lastAutoManageSyncAt > AUTO_SYNC_STALE_THRESHOLD_MS) ||
    (syncMode === 'local' &&
      (!lastLocalSyncAt || nowMs - lastLocalSyncAt > LOCAL_SYNC_STALE_THRESHOLD_MS))
  ) {
    issues.push({
      code: 'sync_stale',
      severity: 'warning',
      label: syncMode === 'local' ? 'Local Sync đã lâu chưa cập nhật' : 'Auto-sync cũ (> 24h)',
    });
  }

  if (staleRosterCount > 0 || refreshFailedCount > 0) {
    issues.push({
      code: 'roster_refresh_stale',
      severity: 'warning',
      label:
        refreshFailedCount > 0
          ? `${refreshFailedCount} roster refresh lỗi gần đây`
          : `${staleRosterCount} roster refresh cũ (> 48h)`,
    });
  }

  if (syncMode === 'off') {
    issues.push({
      code: 'sync_off',
      severity: 'warning',
      label: 'Chưa bật Auto/Local Sync',
    });
  }

  if (renamedCount > 0) {
    issues.push({
      code: 'renamed_chars',
      severity: 'warning',
      label: `${renamedCount} char vừa đổi tên`,
    });
  }

  if (newRosterCount > 0) {
    issues.push({
      code: 'new_roster_chars',
      severity: 'warning',
      label: `${newRosterCount} char mới trên roster`,
    });
  }

  const hasCritical = issues.some((issue) => issue.severity === 'critical');
  const hasWarning = issues.some((issue) => issue.severity === 'warning');
  const healthStatus = hasCritical ? 'critical' : hasWarning ? 'warning' : 'healthy';

  return {
    discordId,
    displayName,
    username,
    avatarUrl,
    inGuild,
    isManagerRoster,
    syncMode,
    healthStatus,
    issues,
    weeklyResetKey,
    resetLagging,
    lastAutoManageSyncAt,
    lastAutoManageAttemptAt,
    lastLocalSyncAt,
    localSyncLinkedAt,
    lastDailyRosterAttemptAt,
    lastAutoManageDailyFinishedDayKey,
    lastAutoManageDailyFinishedAt,
    lastAutoManageDailyOutcome: outcomeInfo.key,
    dailyOutcomeLabel: outcomeInfo.label,
    dailyOutcomeSeverity: outcomeInfo.severity,
    autoManageDailyAttemptCount,
    autoManageDailyNextAttemptAt,
    counts: {
      accounts: accounts.length,
      characters: totalCharacters,
      eligibleCharacters,
      privateLogChars: privateLogCount,
      relevantPrivateLogChars: relevantPrivateLogCount,
      renamedChars: renamedCount,
      newRosterChars: newRosterCount,
      staleRosters: staleRosterCount,
    },
    accounts,
  };
}

export function buildSyncHealthOverview(
  rawUserDocs,
  { guildMemberMap = null, managerIds = new Set(), now = new Date() } = {},
) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const targetResetKey = getTargetResetKey(nowDate);
  const members = [];

  for (const rawDoc of Array.isArray(rawUserDocs) ? rawUserDocs : []) {
    const member = toSyncHealthMemberDTO(rawDoc, {
      guildMemberMap,
      managerIds,
      now: nowMs,
      targetResetKey,
    });
    if (!member) continue;
    members.push(member);
  }

  members.sort((a, b) => {
    const rankDiff =
      (HEALTH_STATUS_RANK[a.healthStatus] ?? 9) - (HEALTH_STATUS_RANK[b.healthStatus] ?? 9);
    if (rankDiff !== 0) return rankDiff;
    const privDiff = (b.counts?.privateLogChars || 0) - (a.counts?.privateLogChars || 0);
    if (privDiff !== 0) return privDiff;
    const issueDiff = (b.issues?.length || 0) - (a.issues?.length || 0);
    if (issueDiff !== 0) return issueDiff;
    return a.displayName.localeCompare(b.displayName, 'vi', { sensitivity: 'base' });
  });

  const SYNC_ISSUE_CODES = new Set([
    'daily_sync_error',
    'sync_attempt_failed',
    'sync_never_succeeded',
    'daily_sync_deferred',
    'sync_stale',
    'roster_refresh_stale',
  ]);

  let healthyMembers = 0;
  let warningMembers = 0;
  let criticalMembers = 0;
  let autoSyncMembers = 0;
  let localSyncMembers = 0;
  let offSyncMembers = 0;
  let totalAccounts = 0;
  let totalCharacters = 0;
  let privateLogChars = 0;
  let privateLogMembers = 0;
  let syncIssueMembers = 0;
  let staleRosters = 0;
  let renamedChars = 0;
  let newRosterChars = 0;
  let rosterChangeMembers = 0;

  for (const member of members) {
    if (member.healthStatus === 'critical') criticalMembers += 1;
    else if (member.healthStatus === 'warning') warningMembers += 1;
    else healthyMembers += 1;

    if (member.syncMode === 'auto') autoSyncMembers += 1;
    else if (member.syncMode === 'local') localSyncMembers += 1;
    else offSyncMembers += 1;

    totalAccounts += member.counts.accounts;
    totalCharacters += member.counts.characters;
    privateLogChars += member.counts.privateLogChars;
    if (member.counts.privateLogChars > 0) privateLogMembers += 1;

    staleRosters += member.counts.staleRosters;
    renamedChars += member.counts.renamedChars;
    newRosterChars += member.counts.newRosterChars;
    if (member.counts.renamedChars > 0 || member.counts.newRosterChars > 0) {
      rosterChangeMembers += 1;
    }

    if (member.issues.some((issue) => SYNC_ISSUE_CODES.has(issue.code))) {
      syncIssueMembers += 1;
    }
  }

  return {
    data: {
      members,
      summary: {
        totalMembers: members.length,
        totalAccounts,
        totalCharacters,
        healthyMembers,
        warningMembers,
        criticalMembers,
        autoSyncMembers,
        localSyncMembers,
        offSyncMembers,
        privateLogChars,
        privateLogMembers,
        syncIssueMembers,
        staleRosters,
        renamedChars,
        newRosterChars,
        rosterChangeMembers,
      },
    },
    meta: {
      generatedAt: nowMs,
      resetKey: targetResetKey,
      nextResetAt: nextWeeklyResetAtMs(nowDate),
      guildEnriched: Boolean(guildMemberMap),
    },
  };
}
