import {
  RAID_ORDER,
  getGatesForRaid,
  getRaidModeDisplayLabel,
  getRaidRequirementMap,
  normalizeModeKey,
} from './raidCatalog.js';

const WEEKLY_MS = 7 * 24 * 60 * 60 * 1000;
const RAID_REQUIREMENT_MAP = getRaidRequirementMap();

function normalizeName(value) {
  return String(value || '').trim().toLowerCase();
}

function getGateKeys(assignedRaid) {
  return Object.keys(assignedRaid || {})
    .filter((key) => /^G\d+$/i.test(key))
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

function getGoldOverride(source) {
  if (source?.goldOverride === 'include' || source?.goldOverride === 'exclude') {
    return source.goldOverride;
  }
  if (source?.goldForced === true) return 'include';
  if (source?.goldDisabled === true) return 'exclude';
  return null;
}

/**
 * Start of the current weekly-reset window in UTC ms (Wednesday 10:00 UTC / 17:00 VN).
 */
export function weeklyResetStartMs(now = new Date()) {
  const date = now instanceof Date ? now : new Date(now);
  const cursor = new Date(date.getTime());
  for (let i = 0; i < 8; i += 1) {
    const day = cursor.getUTCDay();
    if (day === 3 && cursor.getUTCHours() >= 10) {
      return Date.UTC(
        cursor.getUTCFullYear(),
        cursor.getUTCMonth(),
        cursor.getUTCDate(),
        10,
        0,
        0,
        0,
      );
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    cursor.setUTCHours(23, 59, 59, 999);
  }
  return date.getTime() - WEEKLY_MS;
}

export function nextWeeklyResetAtMs(now = new Date()) {
  return weeklyResetStartMs(now) + WEEKLY_MS;
}

export function getWeekKey(date = new Date()) {
  const utcDate = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNumber = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayNumber);

  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  const weekNumber = Math.ceil(((utcDate - yearStart) / 86400000 + 1) / 7);
  return `${utcDate.getUTCFullYear()}-W${String(weekNumber).padStart(2, '0')}`;
}

export function getTargetResetKey(now = new Date()) {
  return getWeekKey(new Date(weeklyResetStartMs(now)));
}

function shouldPreserveCurrentWeekCompletion(timestamp, preserveSinceMs) {
  if (!(Number(preserveSinceMs) > 0)) return false;
  return Number(timestamp) >= preserveSinceMs;
}

function applyPendingModeAfterGateClear(character, assignedRaids, raidKey) {
  const raid = assignedRaids?.[raidKey];
  if (!raid?.pendingModeKey) return;

  const pendingModeKey = normalizeModeKey(raid.pendingModeKey);
  const requirement = pendingModeKey ? RAID_REQUIREMENT_MAP[`${raidKey}_${pendingModeKey}`] || null : null;
  const plain = { ...raid };
  const itemLevel = Number(character?.itemLevel) || 0;
  const hasPreservedClear = getGateKeys(plain).some((gate) => Number(plain[gate]?.completedDate) > 0);

  if (!requirement || itemLevel < requirement.minItemLevel || hasPreservedClear) {
    delete plain.pendingModeKey;
    delete plain.pendingModeAuto;
    assignedRaids[raidKey] = plain;
    return;
  }

  plain.modeKey = pendingModeKey;
  delete plain.pendingModeKey;
  delete plain.pendingModeAuto;
  const label = getRaidModeDisplayLabel(raidKey, pendingModeKey);
  for (const gate of getGatesForRaid(raidKey)) {
    plain[gate] = { difficulty: label, completedDate: null };
  }
  assignedRaids[raidKey] = plain;
}

function clearCharacterProgress(character, { preserveSinceMs = null } = {}) {
  const assignedRaids = character.assignedRaids || {};
  for (const raidKey of RAID_ORDER) {
    if (!assignedRaids[raidKey]) continue;
    const raid = { ...assignedRaids[raidKey] };
    const goldOverride = getGoldOverride(raid);
    delete raid.goldDisabled;
    delete raid.goldForced;
    if (goldOverride) raid.goldOverride = goldOverride;
    else delete raid.goldOverride;

    for (const gate of getGateKeys(raid)) {
      if (!raid[gate]) continue;
      if (shouldPreserveCurrentWeekCompletion(raid[gate].completedDate, preserveSinceMs)) {
        continue;
      }
      raid[gate] = { ...raid[gate], completedDate: null };
    }
    assignedRaids[raidKey] = raid;
    applyPendingModeAfterGateClear(character, assignedRaids, raidKey);
  }
  character.assignedRaids = assignedRaids;
}

/**
 * Normalize a cloned User document in memory to the current target weekly reset key.
 */
export function ensureFreshWeekInMemory(userDoc, now = new Date()) {
  if (!userDoc) return false;
  const targetKey = getTargetResetKey(now);
  if (userDoc.weeklyResetKey === targetKey) return false;
  const resetStartMs = weeklyResetStartMs(now);

  for (const account of userDoc.accounts || []) {
    for (const character of account.characters || []) {
      clearCharacterProgress(character, { preserveSinceMs: resetStartMs });
    }
  }
  userDoc.weeklyResetKey = targetKey;
  return true;
}

export { normalizeName };
