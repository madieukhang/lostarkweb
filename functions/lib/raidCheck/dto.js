import {
  ROSTER_NOTE_WINDOW_MS,
  getStatusRaidsForCharacter,
  isRaidCheckVisibleCharacter,
  isRaidCheckVisibleRaid,
  parseCombatScore,
  resolveClassInfo,
} from './characterViewModel.js';
import { compareRaidModeOrderDesc, getRaidLabel, isSelectableMode } from './raidCatalog.js';
import { ensureFreshWeekInMemory, getTargetResetKey, nextWeeklyResetAtMs } from './weeklyReset.js';

export const RAID_CHECK_USER_PROJECTION = {
  _id: 0,
  discordId: 1,
  weeklyResetKey: 1,
  autoManageEnabled: 1,
  localSyncEnabled: 1,
  lastAutoManageSyncAt: 1,
  lastAutoManageAttemptAt: 1,
  discordUsername: 1,
  discordGlobalName: 1,
  discordDisplayName: 1,
  'accounts.accountName': 1,
  'accounts.lastRefreshedAt': 1,
  'accounts.lastRefreshAttemptAt': 1,
  'accounts.characters.id': 1,
  'accounts.characters.name': 1,
  'accounts.characters.charName': 1,
  'accounts.characters.class': 1,
  'accounts.characters.className': 1,
  'accounts.characters.itemLevel': 1,
  'accounts.characters.combatScore': 1,
  'accounts.characters.isGoldEarner': 1,
  'accounts.characters.raids': 1,
  'accounts.characters.assignedRaids': 1,
  'accounts.characters.publicLogDisabled': 1,
  'accounts.characters.renamedFrom': 1,
  'accounts.characters.renamedAt': 1,
};

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeName(value) {
  return cleanStr(value).toLowerCase();
}

export function buildAccountKey(account, fallbackIndex = 0) {
  const normalizedName = normalizeName(account?.accountName);
  if (normalizedName) return `name:${normalizedName}`;
  const charIds = (Array.isArray(account?.characters) ? account.characters : [])
    .map((c) => cleanStr(c?.id))
    .filter(Boolean)
    .sort();
  if (charIds.length > 0) return `chars:${charIds.join(',')}`;
  return `idx:${fallbackIndex}`;
}

function buildRaidStatus(raid) {
  if (raid.isCompleted) return 'done';
  if (Array.isArray(raid.completedGateKeys) && raid.completedGateKeys.length > 0) {
    return 'partial';
  }
  return 'pending';
}

function compareCharactersByCp(a, b) {
  const cpDiff = (Number(b?.combatPower) || 0) - (Number(a?.combatPower) || 0);
  if (cpDiff !== 0) return cpDiff;
  const ilvlDiff = (Number(b?.itemLevel) || 0) - (Number(a?.itemLevel) || 0);
  if (ilvlDiff !== 0) return ilvlDiff;
  return String(a?.name || '').localeCompare(String(b?.name || ''), 'vi', {
    sensitivity: 'base',
  });
}

function countAccountPending(account) {
  let pending = 0;
  for (const char of account?.characters || []) {
    for (const raid of char?.raids || []) {
      if (raid.status !== 'done') pending += 1;
    }
  }
  return pending;
}

function getAccountMaxStrength(account) {
  let maxCp = 0;
  let maxIlvl = 0;
  for (const char of account?.characters || []) {
    const cp = Number(char?.combatPower) || 0;
    const ilvl = Number(char?.itemLevel) || 0;
    if (cp > maxCp) maxCp = cp;
    if (ilvl > maxIlvl) maxIlvl = ilvl;
  }
  return { maxCp, maxIlvl };
}

function toCharacterDTO(character, nowMs) {
  if (!isRaidCheckVisibleCharacter(character)) return null;
  const visibleRaids = getStatusRaidsForCharacter(character).filter(isRaidCheckVisibleRaid);
  if (visibleRaids.length === 0) return null;

  const charName = cleanStr(character?.name || character?.charName);
  if (!charName) return null;

  const { classId, className, role } = resolveClassInfo(character?.class || character?.className);
  const combatScore = cleanStr(character?.combatScore);
  const combatPower = parseCombatScore(combatScore);
  const renamedFromRaw = cleanStr(character?.renamedFrom);
  const renamedAt = Number(character?.renamedAt) || 0;
  const showRenameNote =
    Boolean(renamedFromRaw && renamedAt > 0 && nowMs - renamedAt <= ROSTER_NOTE_WINDOW_MS);

  return {
    id: cleanStr(character?.id) || charName.toLowerCase(),
    name: charName,
    renamedFrom: showRenameNote ? renamedFromRaw : null,
    classId,
    className,
    role,
    itemLevel: Number(character?.itemLevel) || 0,
    combatScore,
    combatPower,
    publicLogDisabled: character?.publicLogDisabled === true,
    raids: visibleRaids
      .map((raid) => ({
        raidKey: raid.raidKey,
        modeKey: raid.modeKey,
        raidId: `${raid.raidKey}:${raid.modeKey}`,
        label: `${getRaidLabel(raid.raidKey)} ${raid.modeLabel}`.trim(),
        raidLabel: getRaidLabel(raid.raidKey),
        modeLabel: raid.modeLabel,
        retired: !isSelectableMode(raid.raidKey, raid.modeKey),
        status: buildRaidStatus(raid),
        gates: raid.gates,
      }))
      .sort(compareRaidModeOrderDesc),
  };
}

/**
 * Strict allowlist DTO mapper. Guarantees private fields like sideTasks,
 * sharedTasks, lastLocalSyncToken, or raw assignedRaids never leak to clients.
 */
export function toRaidCheckMemberDTO(
  userDoc,
  { guildMemberMap = null, managerIds = new Set(), now = Date.now() } = {},
) {
  const discordId = cleanStr(userDoc?.discordId);
  if (!discordId) return null;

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

  const rawAccounts = Array.isArray(userDoc?.accounts) ? userDoc.accounts : [];
  const seenAccountKeys = new Map();
  const accounts = [];

  for (let idx = 0; idx < rawAccounts.length; idx += 1) {
    const account = rawAccounts[idx];
    const characters = (Array.isArray(account?.characters) ? account.characters : [])
      .map((char) => toCharacterDTO(char, now))
      .filter(Boolean)
      .sort(compareCharactersByCp);
    if (characters.length === 0) continue;

    const baseKey = buildAccountKey(account, idx);
    const seenCount = seenAccountKeys.get(baseKey) || 0;
    seenAccountKeys.set(baseKey, seenCount + 1);
    const accountKey = seenCount === 0 ? baseKey : `${baseKey}#${seenCount}`;

    accounts.push({
      accountKey,
      accountName: cleanStr(account?.accountName) || 'Main Roster',
      isManagerRoster,
      lastRefreshedAt: Number(account?.lastRefreshedAt) || null,
      lastRefreshAttemptAt: Number(account?.lastRefreshAttemptAt) || null,
      characters,
    });
  }

  if (accounts.length === 0) return null;

  accounts.sort((a, b) => {
    const pendingDiff = countAccountPending(b) - countAccountPending(a);
    if (pendingDiff !== 0) return pendingDiff;
    const aStr = getAccountMaxStrength(a);
    const bStr = getAccountMaxStrength(b);
    const cpDiff = bStr.maxCp - aStr.maxCp;
    if (cpDiff !== 0) return cpDiff;
    const ilvlDiff = bStr.maxIlvl - aStr.maxIlvl;
    if (ilvlDiff !== 0) return ilvlDiff;
    return String(a.accountName || '').localeCompare(String(b.accountName || ''), 'vi', {
      sensitivity: 'base',
    });
  });

  return {
    discordId,
    displayName,
    username,
    avatarUrl,
    inGuild,
    isManagerRoster,
    syncMode,
    lastAutoManageSyncAt: Number(userDoc?.lastAutoManageSyncAt) || null,
    lastAutoManageAttemptAt: Number(userDoc?.lastAutoManageAttemptAt) || null,
    accounts,
  };
}

function countMemberPending(member) {
  let pending = 0;
  for (const acc of member.accounts) {
    for (const char of acc.characters) {
      for (const raid of char.raids) {
        if (raid.status !== 'done') pending += 1;
      }
    }
  }
  return pending;
}

export function buildRaidCheckOverview(
  rawUserDocs,
  { guildMemberMap = null, managerIds = new Set(), now = new Date() } = {},
) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const members = [];
  const raidOptionMap = new Map();

  let totalAccounts = 0;
  let totalCharacters = 0;
  let totalRaids = 0;
  let doneRaids = 0;
  let partialRaids = 0;
  let pendingRaids = 0;
  let pendingSupport = 0;
  let pendingDps = 0;

  for (const rawDoc of Array.isArray(rawUserDocs) ? rawUserDocs : []) {
    const cloned =
      typeof structuredClone === 'function' ? structuredClone(rawDoc) : JSON.parse(JSON.stringify(rawDoc));
    ensureFreshWeekInMemory(cloned, nowDate);
    const member = toRaidCheckMemberDTO(cloned, { guildMemberMap, managerIds, now: nowMs });
    if (!member) continue;

    members.push(member);
    totalAccounts += member.accounts.length;

    for (const account of member.accounts) {
      totalCharacters += account.characters.length;
      for (const character of account.characters) {
        for (const raid of character.raids) {
          totalRaids += 1;
          if (raid.status === 'done') {
            doneRaids += 1;
          } else {
            if (raid.status === 'partial') partialRaids += 1;
            else pendingRaids += 1;
            if (character.role === 'support') pendingSupport += 1;
            else pendingDps += 1;
          }

          if (!raidOptionMap.has(raid.raidId)) {
            raidOptionMap.set(raid.raidId, {
              raidId: raid.raidId,
              raidKey: raid.raidKey,
              modeKey: raid.modeKey,
              label: raid.label,
              raidLabel: raid.raidLabel,
              modeLabel: raid.modeLabel,
              retired: raid.retired,
            });
          }
        }
      }
    }
  }

  members.sort((a, b) => {
    const managerDiff = (b.isManagerRoster ? 1 : 0) - (a.isManagerRoster ? 1 : 0);
    if (managerDiff !== 0) return managerDiff;
    const pendingDiff = countMemberPending(b) - countMemberPending(a);
    if (pendingDiff !== 0) return pendingDiff;
    return a.displayName.localeCompare(b.displayName, 'vi', { sensitivity: 'base' });
  });

  const raidOptions = [...raidOptionMap.values()].sort(compareRaidModeOrderDesc);

  return {
    data: {
      members,
      raidOptions,
      summary: {
        totalMembers: members.length,
        totalAccounts,
        totalCharacters,
        totalRaids,
        doneRaids,
        partialRaids,
        pendingRaids: pendingRaids + partialRaids,
        pendingSupport,
        pendingDps,
      },
    },
    meta: {
      generatedAt: nowMs,
      resetKey: getTargetResetKey(nowDate),
      nextResetAt: nextWeeklyResetAtMs(nowDate),
      guildEnriched: Boolean(guildMemberMap),
    },
  };
}
