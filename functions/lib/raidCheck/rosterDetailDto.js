import {
  RAID_CHECK_MIN_ITEM_LEVEL,
  getCountedGoldEarners,
  getStatusRaidsForCharacter,
  parseCombatScore,
  resolveClassInfo,
} from './characterViewModel.js';
import { buildAccountKey } from './dto.js';
import {
  RAID_REQUIREMENTS,
  compareRaidModeOrderDesc,
  getRaidLabel,
  getRaidModeDisplayLabel,
  isRetiredRaid,
  isSelectableMode,
  normalizeModeKey,
} from './raidCatalog.js';
import { ensureFreshWeekInMemory, getTargetResetKey } from './weeklyReset.js';

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function getAvailableModes(raidKey, itemLevel, currentModeKey, pendingModeKey) {
  const raidDef = RAID_REQUIREMENTS[raidKey];
  if (!raidDef?.modes || isRetiredRaid(raidKey)) return [];

  const out = [];
  for (const [modeKey, modeDef] of Object.entries(raidDef.modes)) {
    const minItemLevel = Number(modeDef?.minItemLevel) || 0;
    const isCurrentOrPending = modeKey === currentModeKey || modeKey === pendingModeKey;
    const eligible = itemLevel >= minItemLevel;
    const selectable = isSelectableMode(raidKey, modeKey);

    if (!eligible && !isCurrentOrPending) continue;
    if (!selectable && !isCurrentOrPending) continue;

    out.push({
      modeKey,
      label: modeDef.label || getRaidModeDisplayLabel(raidKey, modeKey),
      minItemLevel,
      eligible,
      manualOnly: modeDef.manualOnly === true,
      retired: !selectable,
    });
  }
  return out;
}

function buildRaidStatus(raid) {
  if (raid.isCompleted) return 'done';
  if (Array.isArray(raid.completedGateKeys) && raid.completedGateKeys.length > 0) {
    return 'partial';
  }
  return 'pending';
}

/**
 * Full member roster detail DTO for Phase 2 `#8A` management drawer.
 * Includes ALL accounts, ALL characters (even < 1720 iLvl), and ALL raids
 * (including hidden and Solo modes). Strictly excludes private user fields
 * such as sideTasks, sharedTasks, lastLocalSyncToken, and lease tokens.
 */
export function buildMemberRosterDetail(
  rawUserDoc,
  { guildMemberMap = null, managerIds = new Set(), now = new Date() } = {},
) {
  if (!rawUserDoc) return null;
  const discordId = cleanStr(rawUserDoc?.discordId);
  if (!discordId) return null;

  const nowDate = now instanceof Date ? now : new Date(now);
  const cloned =
    typeof structuredClone === 'function'
      ? structuredClone(rawUserDoc)
      : JSON.parse(JSON.stringify(rawUserDoc));
  ensureFreshWeekInMemory(cloned, nowDate);

  const isManagerRoster = managerIds instanceof Set ? managerIds.has(discordId) : false;
  const guildMember = guildMemberMap ? guildMemberMap.get(discordId) || null : null;
  const displayName =
    cleanStr(guildMember?.displayName) ||
    cleanStr(cloned?.discordDisplayName) ||
    cleanStr(cloned?.discordGlobalName) ||
    cleanStr(cloned?.discordUsername) ||
    discordId;
  const username = cleanStr(guildMember?.username) || cleanStr(cloned?.discordUsername);
  const avatarUrl = cleanStr(guildMember?.avatarUrl) || null;

  const rawAccounts = Array.isArray(cloned?.accounts) ? cloned.accounts : [];
  const seenKeys = new Map();
  const accounts = [];

  for (let idx = 0; idx < rawAccounts.length; idx += 1) {
    const account = rawAccounts[idx] || {};
    const baseKey = buildAccountKey(account, idx);
    const seenCount = seenKeys.get(baseKey) || 0;
    seenKeys.set(baseKey, seenCount + 1);
    const accountKey = seenCount === 0 ? baseKey : `${baseKey}#${seenCount}`;

    const rawChars = Array.isArray(account?.characters) ? account.characters : [];
    const countedEarners = getCountedGoldEarners(rawChars);
    const characters = [];
    let goldEarnerCount = 0;
    let accEarnedGold = 0;
    let accTotalGold = 0;
    let accEarnedBoundGold = 0;
    let accTotalBoundGold = 0;

    for (const char of rawChars) {
      const charName = cleanStr(char?.name || char?.charName);
      if (!charName) continue;
      const itemLevel = Number(char?.itemLevel) || 0;
      const isGoldEarner = char?.isGoldEarner !== false;
      const earnsGold = countedEarners.has(char);
      if (isGoldEarner) goldEarnerCount += 1;

      const { classId, className, role } = resolveClassInfo(char?.class || char?.className);
      const rawAssigned = char?.assignedRaids || {};
      const statusRaids = getStatusRaidsForCharacter(char);

      let charEarnedGold = 0;
      let charTotalGold = 0;
      let charEarnedBoundGold = 0;
      let charTotalBoundGold = 0;

      const raids = statusRaids.map((raid) => {
        const pendingModeKey = normalizeModeKey(rawAssigned[raid.raidKey]?.pendingModeKey) || null;
        const pendingModeAuto = pendingModeKey ? rawAssigned[raid.raidKey]?.pendingModeAuto === true : false;
        const pendingModeLabel = pendingModeKey
          ? getRaidModeDisplayLabel(raid.raidKey, pendingModeKey)
          : null;

        if (earnsGold) {
          charEarnedGold += Number(raid.earnedGold) || 0;
          charTotalGold += Number(raid.totalGold) || 0;
          charEarnedBoundGold += Number(raid.earnedBoundGold) || 0;
          charTotalBoundGold += Number(raid.totalBoundGold) || 0;
        }

        return {
          raidKey: raid.raidKey,
          modeKey: raid.modeKey,
          raidId: `${raid.raidKey}:${raid.modeKey}`,
          raidLabel: getRaidLabel(raid.raidKey),
          modeLabel: raid.modeLabel,
          label: `${getRaidLabel(raid.raidKey)} ${raid.modeLabel}`.trim(),
          status: buildRaidStatus(raid),
          gates: raid.gates,
          hidden: raid.hidden === true,
          goldOverride: raid.goldOverride || null,
          goldReceives: raid.goldReceives === true,
          goldBound: raid.goldBound === true,
          earnedGold: Number(raid.earnedGold) || 0,
          totalGold: Number(raid.totalGold) || 0,
          earnedBoundGold: Number(raid.earnedBoundGold) || 0,
          totalBoundGold: Number(raid.totalBoundGold) || 0,
          pendingModeKey,
          pendingModeAuto,
          pendingModeLabel,
          retired: !isSelectableMode(raid.raidKey, raid.modeKey),
          availableModes: getAvailableModes(raid.raidKey, itemLevel, raid.modeKey, pendingModeKey),
        };
      }).sort(compareRaidModeOrderDesc);

      accEarnedGold += charEarnedGold;
      accTotalGold += charTotalGold;
      accEarnedBoundGold += charEarnedBoundGold;
      accTotalBoundGold += charTotalBoundGold;

      const combatScore = cleanStr(char?.combatScore);
      const combatPower = parseCombatScore(combatScore);

      characters.push({
        id: cleanStr(char?.id) || charName.toLowerCase(),
        name: charName,
        classId,
        className,
        role,
        itemLevel,
        combatScore,
        combatPower,
        raidCheckEligible: itemLevel >= RAID_CHECK_MIN_ITEM_LEVEL,
        isGoldEarner,
        earnsGold,
        publicLogDisabled: char?.publicLogDisabled === true,
        gold: {
          earned: charEarnedGold,
          total: charTotalGold,
          earnedBound: charEarnedBoundGold,
          totalBound: charTotalBoundGold,
        },
        raids,
      });
    }

    characters.sort((a, b) => {
      const cpDiff = (Number(b?.combatPower) || 0) - (Number(a?.combatPower) || 0);
      if (cpDiff !== 0) return cpDiff;
      const ilvlDiff = (Number(b?.itemLevel) || 0) - (Number(a?.itemLevel) || 0);
      if (ilvlDiff !== 0) return ilvlDiff;
      return String(a?.name || '').localeCompare(String(b?.name || ''), 'vi', {
        sensitivity: 'base',
      });
    });

    accounts.push({
      accountKey,
      accountName: cleanStr(account?.accountName) || 'Main Roster',
      lastRefreshedAt: Number(account?.lastRefreshedAt) || null,
      goldEarnerCount,
      gold: {
        earned: accEarnedGold,
        total: accTotalGold,
        earnedBound: accEarnedBoundGold,
        totalBound: accTotalBoundGold,
      },
      characters,
    });
  }

  return {
    discordId,
    displayName,
    username,
    avatarUrl,
    isManagerRoster,
    resetKey: getTargetResetKey(nowDate),
    accounts,
  };
}
