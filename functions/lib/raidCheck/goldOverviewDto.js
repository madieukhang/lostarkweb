import {
  GOLD_EARNER_CAP_PER_ACCOUNT,
  GOLD_RAID_CAP_PER_CHARACTER,
  getCountedGoldEarners,
  getStatusRaidsForCharacter,
  parseCombatScore,
  resolveClassInfo,
} from './characterViewModel.js';
import { buildAccountKey } from './dto.js';
import {
  compareRaidModeOrderDesc,
  getRaidLabel,
} from './raidCatalog.js';
import {
  ensureFreshWeekInMemory,
  getTargetResetKey,
  nextWeeklyResetAtMs,
} from './weeklyReset.js';

export { GOLD_EARNER_CAP_PER_ACCOUNT };
export const MIN_GOLD_RAID_ITEM_LEVEL = 1700;

/**
 * Strict projection allowlist for Gold & Economy Overview.
 * Excludes sideTasks, sharedTasks, lastLocalSyncToken, lease tokens, etc.
 */
export const GOLD_OVERVIEW_USER_PROJECTION = {
  _id: 0,
  discordId: 1,
  weeklyResetKey: 1,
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

function makeEmptyGoldTotals() {
  return {
    earnedTotal: 0,
    potentialTotal: 0,
    remainingTotal: 0,
    earnedUnbound: 0,
    potentialUnbound: 0,
    remainingUnbound: 0,
    earnedBound: 0,
    potentialBound: 0,
    remainingBound: 0,
  };
}

function addGoldTotals(target, src) {
  target.earnedTotal += Number(src.earnedTotal) || 0;
  target.potentialTotal += Number(src.potentialTotal) || 0;
  target.remainingTotal += Number(src.remainingTotal) || 0;
  target.earnedUnbound += Number(src.earnedUnbound) || 0;
  target.potentialUnbound += Number(src.potentialUnbound) || 0;
  target.remainingUnbound += Number(src.remainingUnbound) || 0;
  target.earnedBound += Number(src.earnedBound) || 0;
  target.potentialBound += Number(src.potentialBound) || 0;
  target.remainingBound += Number(src.remainingBound) || 0;
}

function compareGoldCharacters(a, b) {
  const earnerDiff = Number(Boolean(b?.isGoldEarner)) - Number(Boolean(a?.isGoldEarner));
  if (earnerDiff !== 0) return earnerDiff;
  const cpDiff = (Number(b?.combatPower) || 0) - (Number(a?.combatPower) || 0);
  if (cpDiff !== 0) return cpDiff;
  const ilvlDiff = (Number(b?.itemLevel) || 0) - (Number(a?.itemLevel) || 0);
  if (ilvlDiff !== 0) return ilvlDiff;
  return String(a?.name || '').localeCompare(String(b?.name || ''), 'vi', {
    sensitivity: 'base',
  });
}

function buildAnomaly(code, severity, label, count = 1, detail = '') {
  return { code, severity, label, count, detail };
}

/**
 * Build guild-wide Gold & Economy overview DTO from `manage.users` documents.
 *
 * Gold math note: `raid.totalGold` already equals (unbound + bound), and
 * `raid.totalBoundGold` is the bound portion inside it. Never sum them together.
 */
export function buildGoldOverview(
  userDocs,
  { guildMemberMap = null, managerIds = new Set(), now = new Date() } = {},
) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const targetResetKey = getTargetResetKey(nowDate);
  const members = [];

  const summaryTotals = makeEmptyGoldTotals();
  let totalAccounts = 0;
  let totalGoldEarners = 0;
  let anomalyMemberCount = 0;
  let underEarnerCapAccounts = 0;
  let overEarnerCapAccounts = 0;
  let manualOverrideChars = 0;
  let underThreeGoldRaidChars = 0;

  for (const rawDoc of Array.isArray(userDocs) ? userDocs : []) {
    const discordId = cleanStr(rawDoc?.discordId);
    if (!discordId) continue;

    const rawAccountsInput = Array.isArray(rawDoc?.accounts) ? rawDoc.accounts : [];
    if (rawAccountsInput.length === 0) continue;

    const cloned =
      typeof structuredClone === 'function'
        ? structuredClone(rawDoc)
        : JSON.parse(JSON.stringify(rawDoc));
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

    const memberGold = makeEmptyGoldTotals();
    const seenKeys = new Map();
    const accounts = [];
    const memberAnomaliesMap = new Map();

    const pushMemberAnomaly = (code, severity, label, detail = '') => {
      const existing = memberAnomaliesMap.get(code);
      if (existing) {
        existing.count += 1;
      } else {
        memberAnomaliesMap.set(code, buildAnomaly(code, severity, label, 1, detail));
      }
    };

    let memberGoldEarnerCount = 0;
    let memberEligibleNonEarners = 0;

    // Preserve exact MongoDB registration order (earliest registered roster first)
    const rawAccounts = Array.isArray(cloned?.accounts) ? cloned.accounts : [];
    for (let idx = 0; idx < rawAccounts.length; idx += 1) {
      const account = rawAccounts[idx] || {};
      const baseKey = buildAccountKey(account, idx);
      const seenCount = seenKeys.get(baseKey) || 0;
      seenKeys.set(baseKey, seenCount + 1);
      const accountKey = seenCount === 0 ? baseKey : `${baseKey}#${seenCount}`;

      const accountGold = makeEmptyGoldTotals();
      const accountAnomalies = [];
      const characters = [];
      const rawChars = Array.isArray(account?.characters) ? account.characters : [];
      const countedEarners = getCountedGoldEarners(rawChars);
      let flaggedGoldEarnerCount = 0;
      let eligibleNonEarnerCount = 0;

      for (const char of rawChars) {
        const charName = cleanStr(char?.name || char?.charName);
        if (!charName) continue;
        const itemLevel = Number(char?.itemLevel) || 0;
        const isGoldEarner = char?.isGoldEarner !== false;
        const earnsGold = countedEarners.has(char);
        const { classId, className, role } = resolveClassInfo(char?.class || char?.className);
        const combatScore = cleanStr(char?.combatScore);
        const combatPower = parseCombatScore(combatScore);

        if (isGoldEarner) {
          flaggedGoldEarnerCount += 1;
        } else if (itemLevel >= MIN_GOLD_RAID_ITEM_LEVEL) {
          eligibleNonEarnerCount += 1;
        }

        const statusRaids = getStatusRaidsForCharacter(char).sort(compareRaidModeOrderDesc);
        const charGold = makeEmptyGoldTotals();
        const goldRaids = [];
        let hasManualOverride = false;
        let boundOnlyAvailableCount = 0;
        let goldReceivingCount = 0;

        for (const raid of statusRaids) {
          const isOverride =
            raid.goldOverride === 'include' || raid.goldOverride === 'exclude';
          if (isOverride) hasManualOverride = true;
          if (raid.goldBound && !raid.goldReceives) boundOnlyAvailableCount += 1;

          const totalGold = Number(raid.totalGold) || 0;
          const earnedGold = Number(raid.earnedGold) || 0;
          const totalBound = Number(raid.totalBoundGold) || 0;
          const earnedBound = Number(raid.earnedBoundGold) || 0;
          const totalUnbound = Math.max(0, totalGold - totalBound);
          const earnedUnbound = Math.max(0, earnedGold - earnedBound);

          if (raid.goldReceives) {
            goldReceivingCount += 1;
            goldRaids.push({
              raidKey: raid.raidKey,
              modeKey: raid.modeKey,
              raidId: `${raid.raidKey}:${raid.modeKey}`,
              raidLabel: getRaidLabel(raid.raidKey),
              modeLabel: raid.modeLabel,
              label: `${getRaidLabel(raid.raidKey)} ${raid.modeLabel}`.trim(),
              status: raid.isCompleted
                ? 'done'
                : raid.completedGateKeys?.length > 0
                  ? 'partial'
                  : 'pending',
              goldBound: raid.goldBound === true,
              goldOverride: raid.goldOverride || null,
              earnedTotal: earnedGold,
              potentialTotal: totalGold,
              earnedUnbound,
              potentialUnbound: totalUnbound,
              earnedBound,
              potentialBound: totalBound,
            });

            if (earnsGold) {
              charGold.earnedTotal += earnedGold;
              charGold.potentialTotal += totalGold;
              charGold.earnedUnbound += earnedUnbound;
              charGold.potentialUnbound += totalUnbound;
              charGold.earnedBound += earnedBound;
              charGold.potentialBound += totalBound;
            }
          }
        }

        charGold.remainingTotal = Math.max(0, charGold.potentialTotal - charGold.earnedTotal);
        charGold.remainingUnbound = Math.max(0, charGold.potentialUnbound - charGold.earnedUnbound);
        charGold.remainingBound = Math.max(0, charGold.potentialBound - charGold.earnedBound);

        const charAnomalies = [];
        if (earnsGold) {
          if (hasManualOverride) {
            charAnomalies.push('manual_gold_override');
            manualOverrideChars += 1;
            pushMemberAnomaly(
              'manual_gold_override',
              'info',
              'Ghim/bỏ gold thủ công',
              'Có nhân vật đang dùng goldOverride thủ công',
            );
          }
          if (
            goldReceivingCount < GOLD_RAID_CAP_PER_CHARACTER &&
            statusRaids.length > goldReceivingCount
          ) {
            charAnomalies.push('under_three_gold_raids');
            underThreeGoldRaidChars += 1;
            pushMemberAnomaly(
              'under_three_gold_raids',
              'warning',
              'Chưa đủ 3 raid nhận gold',
              boundOnlyAvailableCount > 0
                ? 'Có raid 100% bound (ví dụ Horizon) chưa tick slot gold'
                : 'Có nhân vật chưa nhận đủ 3 slot gold dù còn raid khả dụng',
            );
          }
        }

        addGoldTotals(accountGold, charGold);
        characters.push({
          id: cleanStr(char?.id) || charName.toLowerCase(),
          name: charName,
          classId,
          className,
          role,
          itemLevel,
          combatScore,
          combatPower,
          isGoldEarner,
          earnsGold,
          eligibleRaidCount: statusRaids.length,
          goldReceivingCount,
          hasManualOverride,
          anomalies: charAnomalies,
          gold: charGold,
          goldRaids,
        });
      }

      characters.sort(compareGoldCharacters);

      const goldEarnerCount = countedEarners.size;
      if (flaggedGoldEarnerCount > GOLD_EARNER_CAP_PER_ACCOUNT) {
        accountAnomalies.push(
          buildAnomaly(
            'over_earner_cap',
            'warning',
            `Vượt giới hạn 6 Gold Earner (${flaggedGoldEarnerCount}/6)`,
            1,
            'Bot chỉ tính 6 char iLvl cao nhất; hãy mở Quản lý Roster để chốt lại 6 earner.',
          ),
        );
        overEarnerCapAccounts += 1;
        pushMemberAnomaly(
          'over_earner_cap',
          'warning',
          'Vượt giới hạn 6 Gold Earner',
          'Bot chỉ tính 6 char iLvl cao nhất; hãy mở Quản lý Roster để chốt lại 6 earner.',
        );
      } else if (flaggedGoldEarnerCount < GOLD_EARNER_CAP_PER_ACCOUNT && eligibleNonEarnerCount > 0) {
        accountAnomalies.push(
          buildAnomaly(
            'under_earner_cap',
            'warning',
            `Chưa đủ ${GOLD_EARNER_CAP_PER_ACCOUNT} Gold Earner (${flaggedGoldEarnerCount}/6)`,
            1,
            `Còn ${eligibleNonEarnerCount} char ≥ ${MIN_GOLD_RAID_ITEM_LEVEL} chưa bật nhận gold`,
          ),
        );
        underEarnerCapAccounts += 1;
        pushMemberAnomaly(
          'under_earner_cap',
          'warning',
          'Chưa đủ 6 Gold Earner',
          `Có roster chưa bật đủ 6 char nhận gold dù còn char ≥ ${MIN_GOLD_RAID_ITEM_LEVEL}`,
        );
      }

      addGoldTotals(memberGold, accountGold);
      memberGoldEarnerCount += goldEarnerCount;
      memberEligibleNonEarners += eligibleNonEarnerCount;
      totalAccounts += 1;

      accounts.push({
        accountKey,
        accountName: cleanStr(account?.accountName) || 'Main Roster',
        goldEarnerCount,
        flaggedGoldEarnerCount,
        eligibleNonEarnerCount,
        anomalies: accountAnomalies,
        gold: accountGold,
        characters,
      });
    }

    const anomalies = [...memberAnomaliesMap.values()];
    if (anomalies.length > 0) anomalyMemberCount += 1;

    addGoldTotals(summaryTotals, memberGold);
    totalGoldEarners += memberGoldEarnerCount;

    members.push({
      discordId,
      displayName,
      username,
      avatarUrl,
      isManagerRoster,
      goldEarnerCount: memberGoldEarnerCount,
      eligibleNonEarnerCount: memberEligibleNonEarners,
      anomalies,
      gold: memberGold,
      accounts,
    });
  }

  // Leaders always pinned first, then remainingTotal desc, potentialTotal desc, name A->Z
  members.sort((a, b) => {
    const leaderDiff = Number(Boolean(b?.isManagerRoster)) - Number(Boolean(a?.isManagerRoster));
    if (leaderDiff !== 0) return leaderDiff;
    const remDiff = (Number(b?.gold?.remainingTotal) || 0) - (Number(a?.gold?.remainingTotal) || 0);
    if (remDiff !== 0) return remDiff;
    const potDiff = (Number(b?.gold?.potentialTotal) || 0) - (Number(a?.gold?.potentialTotal) || 0);
    if (potDiff !== 0) return potDiff;
    return String(a?.displayName || '').localeCompare(String(b?.displayName || ''), 'vi', {
      sensitivity: 'base',
    });
  });

  return {
    data: {
      members,
      summary: {
        ...summaryTotals,
        memberCount: members.length,
        accountCount: totalAccounts,
        goldEarnerCount: totalGoldEarners,
        anomalyMemberCount,
        underEarnerCapAccounts,
        overEarnerCapAccounts,
        manualOverrideChars,
        underThreeGoldRaidChars,
      },
    },
    meta: {
      resetKey: targetResetKey,
      nextResetAt: nextWeeklyResetAtMs(nowDate),
      generatedAt: nowDate.getTime(),
      memberCount: members.length,
      accountCount: totalAccounts,
      goldEarnerCount: totalGoldEarners,
    },
  };
}
