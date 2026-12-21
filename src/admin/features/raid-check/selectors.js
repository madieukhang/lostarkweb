export function normalizeStatusFilter(value) {
  if (value === 'pending' || value === 'done') return value;
  return 'all';
}

export function matchesStatusFilter(raid, statusFilter) {
  const status = normalizeStatusFilter(statusFilter);
  if (status === 'all') return true;
  if (status === 'done') return raid?.status === 'done';
  return raid?.status !== 'done';
}

export function normalizeRaidIds(raidIds, legacyRaidId = '') {
  const rawList = [];
  if (Array.isArray(raidIds)) {
    for (const item of raidIds) {
      if (typeof item === 'string') rawList.push(...item.split(','));
    }
  } else if (typeof raidIds === 'string' && raidIds.trim()) {
    rawList.push(...raidIds.split(','));
  }
  if (typeof legacyRaidId === 'string' && legacyRaidId.trim()) {
    rawList.push(...legacyRaidId.split(','));
  }

  const seen = new Set();
  const out = [];
  for (const part of rawList) {
    const clean = part.trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  return out;
}

export function filterRaidCheckMembers(
  members,
  { userId = '', accountKey = '', raidId = '', raidIds = [], status = 'all' } = {},
) {
  const activeStatus = normalizeStatusFilter(status);
  const selectedRaidSet = new Set(normalizeRaidIds(raidIds, raidId));
  const out = [];

  for (const member of Array.isArray(members) ? members : []) {
    if (userId && member.discordId !== userId) continue;

    const accounts = [];
    for (const account of member.accounts || []) {
      if (userId && accountKey && account.accountKey !== accountKey) continue;

      const characters = [];
      for (const character of account.characters || []) {
        const raids = (character.raids || []).filter(
          (raid) =>
            (selectedRaidSet.size === 0 || selectedRaidSet.has(raid.raidId)) &&
            matchesStatusFilter(raid, activeStatus),
        );
        if (raids.length === 0) continue;
        characters.push({ ...character, raids });
      }

      if (characters.length === 0) continue;
      accounts.push({ ...account, characters });
    }

    if (accounts.length === 0) continue;
    out.push({ ...member, accounts });
  }

  return out;
}

export function computeRaidCheckSummary(filteredMembers) {
  let totalAccounts = 0;
  let totalCharacters = 0;
  let totalRaids = 0;
  let doneRaids = 0;
  let partialRaids = 0;
  let pendingRaids = 0;
  let pendingSupport = 0;
  let pendingDps = 0;

  for (const member of Array.isArray(filteredMembers) ? filteredMembers : []) {
    totalAccounts += member.accounts.length;
    for (const account of member.accounts) {
      totalCharacters += account.characters.length;
      for (const character of account.characters) {
        for (const raid of character.raids) {
          totalRaids += 1;
          if (raid.status === 'done') {
            doneRaids += 1;
          } else {
            pendingRaids += 1;
            if (raid.status === 'partial') partialRaids += 1;
            if (character.role === 'support') pendingSupport += 1;
            else pendingDps += 1;
          }
        }
      }
    }
  }

  const completionRate = totalRaids > 0 ? Math.round((doneRaids / totalRaids) * 100) : 0;

  return {
    totalMembers: Array.isArray(filteredMembers) ? filteredMembers.length : 0,
    totalAccounts,
    totalCharacters,
    totalRaids,
    doneRaids,
    partialRaids,
    pendingRaids,
    pendingSupport,
    pendingDps,
    completionRate,
  };
}

export function computeRaidBreakdown(
  members,
  raidOptions = [],
  { userId = '', accountKey = '' } = {},
) {
  const byRaidId = new Map();
  for (const option of raidOptions) {
    byRaidId.set(option.raidId, {
      raidId: option.raidId,
      label: option.label,
      retired: Boolean(option.retired),
      pending: 0,
      supports: 0,
      dps: 0,
      done: 0,
      total: 0,
    });
  }

  for (const member of Array.isArray(members) ? members : []) {
    if (userId && member.discordId !== userId) continue;
    for (const account of member.accounts || []) {
      if (userId && accountKey && account.accountKey !== accountKey) continue;
      for (const character of account.characters || []) {
        for (const raid of character.raids || []) {
          let entry = byRaidId.get(raid.raidId);
          if (!entry) {
            entry = {
              raidId: raid.raidId,
              label: raid.label,
              retired: Boolean(raid.retired),
              pending: 0,
              supports: 0,
              dps: 0,
              done: 0,
              total: 0,
            };
            byRaidId.set(raid.raidId, entry);
          }
          entry.total += 1;
          if (raid.status === 'done') {
            entry.done += 1;
          } else {
            entry.pending += 1;
            if (character.role === 'support') entry.supports += 1;
            else entry.dps += 1;
          }
        }
      }
    }
  }

  return [...byRaidId.values()].filter((entry) => entry.total > 0);
}

export function computeMemberFilterOptions(members, { raidId = '', raidIds = [] } = {}) {
  const selectedRaidSet = new Set(normalizeRaidIds(raidIds, raidId));
  const options = [];
  for (const member of Array.isArray(members) ? members : []) {
    let pendingCount = 0;
    let pendingSupport = 0;
    let pendingDps = 0;
    let totalMatching = 0;

    for (const account of member.accounts || []) {
      for (const character of account.characters || []) {
        for (const raid of character.raids || []) {
          if (selectedRaidSet.size > 0 && !selectedRaidSet.has(raid.raidId)) continue;
          totalMatching += 1;
          if (raid.status !== 'done') {
            pendingCount += 1;
            if (character.role === 'support') pendingSupport += 1;
            else pendingDps += 1;
          }
        }
      }
    }

    if (selectedRaidSet.size > 0 && totalMatching === 0) continue;

    options.push({
      discordId: member.discordId,
      displayName: member.displayName,
      username: member.username,
      avatarUrl: member.avatarUrl,
      inGuild: member.inGuild,
      isManagerRoster: member.isManagerRoster,
      pendingCount,
      pendingSupport,
      pendingDps,
      totalMatching,
    });
  }

  return options.sort((a, b) => {
    const diff = b.pendingCount - a.pendingCount;
    if (diff !== 0) return diff;
    return a.displayName.localeCompare(b.displayName, 'vi', { sensitivity: 'base' });
  });
}

export function formatRelativeTimeVi(timestampMs, nowMs = Date.now()) {
  const ts = Number(timestampMs);
  if (!Number.isFinite(ts) || ts <= 0) return 'Chưa có';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  return `${diffDay} ngày trước`;
}

export function isTimestampStale(timestampMs, nowMs = Date.now(), thresholdMs = 24 * 60 * 60 * 1000) {
  const ts = Number(timestampMs);
  if (!Number.isFinite(ts) || ts <= 0) return false;
  return nowMs - ts > thresholdMs;
}
