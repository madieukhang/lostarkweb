export const GOLD_FILTER_OPTIONS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'remaining', label: 'Còn gold' },
  { id: 'done', label: 'Đã xong' },
  { id: 'anomalies', label: 'Cảnh báo' },
];

export const GOLD_SORT_OPTIONS = [
  { id: 'remaining_desc', label: 'Còn nhiều nhất' },
  { id: 'total_desc', label: 'Tổng tuần cao' },
  { id: 'earned_desc', label: 'Đã farm nhiều' },
  { id: 'name_asc', label: 'Tên A → Z' },
];

const VALID_FILTERS = new Set(GOLD_FILTER_OPTIONS.map((o) => o.id));
const VALID_SORTS = new Set(GOLD_SORT_OPTIONS.map((o) => o.id));

export function normalizeGoldFilter(value) {
  const clean = String(value || '').trim().toLowerCase();
  return VALID_FILTERS.has(clean) ? clean : 'all';
}

export function normalizeGoldSort(value) {
  const clean = String(value || '').trim().toLowerCase();
  return VALID_SORTS.has(clean) ? clean : 'remaining_desc';
}

export function formatGold(value) {
  const num = Number(value) || 0;
  return Math.round(num).toLocaleString('en-US');
}

export function formatGoldCompact(value) {
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  if (abs >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(abs >= 10_000_000 ? 1 : 2).replace(/\.?0+$/, '')}M`;
  }
  if (abs >= 100_000) {
    return `${Math.round(num / 1000)}k`;
  }
  if (abs >= 10_000) {
    return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  }
  return Math.round(num).toLocaleString('en-US');
}

export function computeGoldSummary(members) {
  let earnedTotal = 0;
  let potentialTotal = 0;
  let remainingTotal = 0;
  let earnedUnbound = 0;
  let potentialUnbound = 0;
  let remainingUnbound = 0;
  let earnedBound = 0;
  let potentialBound = 0;
  let remainingBound = 0;
  let accountCount = 0;
  let goldEarnerCount = 0;
  let anomalyMemberCount = 0;
  let underEarnerCapAccounts = 0;
  let overEarnerCapAccounts = 0;
  let manualOverrideChars = 0;
  let underThreeGoldRaidChars = 0;

  for (const member of Array.isArray(members) ? members : []) {
    const g = member?.gold || {};
    earnedTotal += Number(g.earnedTotal) || 0;
    potentialTotal += Number(g.potentialTotal) || 0;
    remainingTotal += Number(g.remainingTotal) || 0;
    earnedUnbound += Number(g.earnedUnbound) || 0;
    potentialUnbound += Number(g.potentialUnbound) || 0;
    remainingUnbound += Number(g.remainingUnbound) || 0;
    earnedBound += Number(g.earnedBound) || 0;
    potentialBound += Number(g.potentialBound) || 0;
    remainingBound += Number(g.remainingBound) || 0;
    goldEarnerCount += Number(member?.goldEarnerCount) || 0;

    const memberAnomalies = Array.isArray(member?.anomalies) ? member.anomalies : [];
    if (memberAnomalies.length > 0) anomalyMemberCount += 1;

    for (const anomaly of memberAnomalies) {
      if (anomaly.code === 'under_earner_cap') {
        underEarnerCapAccounts += Number(anomaly.count) || 1;
      } else if (anomaly.code === 'over_earner_cap') {
        overEarnerCapAccounts += Number(anomaly.count) || 1;
      } else if (anomaly.code === 'manual_gold_override') {
        manualOverrideChars += Number(anomaly.count) || 1;
      } else if (anomaly.code === 'under_three_gold_raids') {
        underThreeGoldRaidChars += Number(anomaly.count) || 1;
      }
    }

    accountCount += Array.isArray(member?.accounts) ? member.accounts.length : 0;
  }

  return {
    memberCount: Array.isArray(members) ? members.length : 0,
    accountCount,
    goldEarnerCount,
    earnedTotal,
    potentialTotal,
    remainingTotal,
    earnedUnbound,
    potentialUnbound,
    remainingUnbound,
    earnedBound,
    potentialBound,
    remainingBound,
    anomalyMemberCount,
    underEarnerCapAccounts,
    overEarnerCapAccounts,
    manualOverrideChars,
    underThreeGoldRaidChars,
  };
}

function matchesSearch(member, needle) {
  if (!needle) return true;
  if (String(member?.displayName || '').toLowerCase().includes(needle)) return true;
  if (String(member?.username || '').toLowerCase().includes(needle)) return true;
  for (const acc of member?.accounts || []) {
    if (String(acc?.accountName || '').toLowerCase().includes(needle)) return true;
    for (const ch of acc?.characters || []) {
      if (String(ch?.name || '').toLowerCase().includes(needle)) return true;
    }
  }
  return false;
}

export function filterAndSortGoldMembers(
  members,
  { search = '', filter = 'all', sortBy = 'remaining_desc' } = {},
) {
  const needle = String(search || '').trim().toLowerCase();
  const normalizedFilter = normalizeGoldFilter(filter);
  const normalizedSort = normalizeGoldSort(sortBy);

  const filtered = (Array.isArray(members) ? members : []).filter((member) => {
    if (!matchesSearch(member, needle)) return false;
    const rem = Number(member?.gold?.remainingTotal) || 0;
    const pot = Number(member?.gold?.potentialTotal) || 0;
    const hasAnomalies = Array.isArray(member?.anomalies) && member.anomalies.length > 0;

    if (normalizedFilter === 'remaining') return rem > 0;
    if (normalizedFilter === 'done') return pot > 0 && rem === 0;
    if (normalizedFilter === 'anomalies') return hasAnomalies;
    return true;
  });

  // Leaders always stay pinned at top across every sort preset
  filtered.sort((a, b) => {
    const leaderDiff = Number(Boolean(b?.isManagerRoster)) - Number(Boolean(a?.isManagerRoster));
    if (leaderDiff !== 0) return leaderDiff;

    if (normalizedSort === 'total_desc') {
      const diff = (Number(b?.gold?.potentialTotal) || 0) - (Number(a?.gold?.potentialTotal) || 0);
      if (diff !== 0) return diff;
    } else if (normalizedSort === 'earned_desc') {
      const diff = (Number(b?.gold?.earnedTotal) || 0) - (Number(a?.gold?.earnedTotal) || 0);
      if (diff !== 0) return diff;
    } else if (normalizedSort === 'name_asc') {
      return String(a?.displayName || '').localeCompare(String(b?.displayName || ''), 'vi', {
        sensitivity: 'base',
      });
    } else {
      const remDiff = (Number(b?.gold?.remainingTotal) || 0) - (Number(a?.gold?.remainingTotal) || 0);
      if (remDiff !== 0) return remDiff;
      const potDiff = (Number(b?.gold?.potentialTotal) || 0) - (Number(a?.gold?.potentialTotal) || 0);
      if (potDiff !== 0) return potDiff;
    }

    return String(a?.displayName || '').localeCompare(String(b?.displayName || ''), 'vi', {
      sensitivity: 'base',
    });
  });

  return filtered;
}
