import {
  ensureAssignedRaids,
  parseCombatScore,
  resolveClassInfo,
} from '../raidCheck/characterViewModel.js';
import { buildAccountKey } from '../raidCheck/dto.js';
import {
  RAID_ORDER,
  getGatesForRaid,
  normalizeModeKey,
} from '../raidCheck/raidCatalog.js';
import {
  ensureFreshWeekInMemory,
  getTargetResetKey,
  nextWeeklyResetAtMs,
  weeklyResetStartMs,
} from '../raidCheck/weeklyReset.js';
import { buildLocalSyncCatalog } from './catalog.js';

/**
 * Strict allowlist projection for `/api/admin/local-sync/snapshot`.
 * Never reads or leaks private fields (sideTasks, sharedTasks, tasks,
 * lastLocalSyncToken, lastLocalSyncTokenExpAt, autoManageDailyLeaseToken, etc.).
 */
export const LOCAL_SYNC_USER_PROJECTION = {
  _id: 0,
  discordId: 1,
  weeklyResetKey: 1,
  autoManageEnabled: 1,
  localSyncEnabled: 1,
  discordUsername: 1,
  discordGlobalName: 1,
  discordDisplayName: 1,
  'accounts.accountName': 1,
  'accounts.characters.id': 1,
  'accounts.characters.name': 1,
  'accounts.characters.charName': 1,
  'accounts.characters.class': 1,
  'accounts.characters.className': 1,
  'accounts.characters.itemLevel': 1,
  'accounts.characters.combatScore': 1,
  'accounts.characters.isGoldEarner': 1,
  'accounts.characters.assignedRaids': 1,
};

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function clonePlain(value) {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}

function sanitizeAssignedRaids(character) {
  const normalized = ensureAssignedRaids(character);
  const out = {};

  for (const raidKey of RAID_ORDER) {
    const raw = normalized?.[raidKey];
    if (!raw || typeof raw !== 'object') continue;

    const gates = {};
    for (const gate of getGatesForRaid(raidKey)) {
      const entry = raw[gate];
      const completedDate = Number(entry?.completedDate);
      gates[gate] = {
        difficulty: cleanStr(entry?.difficulty),
        completedDate: Number.isFinite(completedDate) && completedDate > 0 ? completedDate : null,
      };
    }

    const pendingModeKey = normalizeModeKey(raw.pendingModeKey) || null;
    out[raidKey] = {
      modeKey: normalizeModeKey(raw.modeKey) || null,
      pendingModeKey,
      pendingModeAuto: Boolean(pendingModeKey && raw.pendingModeAuto === true),
      hidden: raw.hidden === true,
      gates,
    };
  }

  return out;
}

function toSnapshotCharacter(character) {
  const name = cleanStr(character?.name || character?.charName);
  if (!name) return null;

  const { classId, className, role } = resolveClassInfo(character?.class || character?.className);
  const combatScore = cleanStr(character?.combatScore);

  return {
    id: cleanStr(character?.id) || name.toLowerCase(),
    name,
    classId,
    className,
    role,
    itemLevel: Number(character?.itemLevel) || 0,
    combatScore,
    combatPower: parseCombatScore(combatScore),
    isGoldEarner: character?.isGoldEarner !== false,
    assignedRaids: sanitizeAssignedRaids(character),
  };
}

/**
 * Build the complete allowlisted roster snapshot used by Admin Local Sync.
 * Intentionally includes ALL characters (including <1720, non-gold-earners,
 * hidden/non-gold raids, and Solo) so party clears match every registered char.
 */
export function buildLocalSyncSnapshot(
  docs,
  { guildMemberMap = null, managerIds = new Set(), now = new Date() } = {},
) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const weekStartMs = weeklyResetStartMs(nowDate);
  const resetKey = getTargetResetKey(nowDate);
  const nextResetAt = nextWeeklyResetAtMs(nowDate);
  const members = [];
  let characterCount = 0;

  for (const rawDoc of Array.isArray(docs) ? docs : []) {
    const discordId = cleanStr(rawDoc?.discordId);
    if (!discordId) continue;

    const doc = clonePlain(rawDoc);
    ensureFreshWeekInMemory(doc, nowDate);

    const isManager = managerIds instanceof Set ? managerIds.has(discordId) : false;
    const guildMember = guildMemberMap ? guildMemberMap.get(discordId) || null : null;

    const displayName =
      cleanStr(guildMember?.displayName) ||
      cleanStr(doc?.discordDisplayName) ||
      cleanStr(doc?.discordGlobalName) ||
      cleanStr(doc?.discordUsername) ||
      discordId;
    const username = cleanStr(guildMember?.username) || cleanStr(doc?.discordUsername);
    const avatarUrl = cleanStr(guildMember?.avatarUrl) || null;

    const rawAccounts = Array.isArray(doc?.accounts) ? doc.accounts : [];
    const seenAccountKeys = new Map();
    const accounts = [];

    for (let idx = 0; idx < rawAccounts.length; idx += 1) {
      const account = rawAccounts[idx];
      // Compute accountKey BEFORE skipping empty accounts so indices stay 100%
      // aligned with resolveAccountIndex in batchApply.js and userMutations.js.
      const baseKey = buildAccountKey(account, idx);
      const seenCount = seenAccountKeys.get(baseKey) || 0;
      seenAccountKeys.set(baseKey, seenCount + 1);
      const accountKey = seenCount === 0 ? baseKey : `${baseKey}#${seenCount}`;

      const characters = (Array.isArray(account?.characters) ? account.characters : [])
        .map((c) => toSnapshotCharacter(c))
        .filter(Boolean);
      if (characters.length === 0) continue;

      characterCount += characters.length;
      accounts.push({
        accountKey,
        accountName: cleanStr(account?.accountName) || 'Main Roster',
        characters,
      });
    }

    if (accounts.length === 0) continue;

    members.push({
      discordId,
      displayName,
      username,
      avatarUrl,
      isManager,
      syncMode: doc?.localSyncEnabled ? 'local' : doc?.autoManageEnabled ? 'auto' : 'off',
      accounts,
    });
  }

  // Leader-first ordering, then alphabetical display name.
  members.sort((a, b) => {
    if (Boolean(b.isManager) !== Boolean(a.isManager)) {
      return b.isManager ? 1 : -1;
    }
    return String(a.displayName || '').localeCompare(String(b.displayName || ''), 'vi', {
      sensitivity: 'base',
    });
  });

  return {
    data: {
      catalog: buildLocalSyncCatalog(),
      members,
    },
    meta: {
      resetKey,
      weekStartMs,
      nextResetAt,
      generatedAt: nowDate.toISOString(),
      memberCount: members.length,
      characterCount,
    },
  };
}
