export const MEMBER_SORT_OPTIONS = [
  { id: 'pending_desc', label: 'Nhiều pending nhất' },
  { id: 'sup_desc', label: 'Nhiều SUP trống nhất' },
  { id: 'cp_desc', label: 'CP cao nhất' },
  { id: 'name_asc', label: 'Tên A → Z (cố định)' },
];

export const CHAR_SORT_OPTIONS = [
  { id: 'cp_desc', label: 'CP giảm dần' },
  { id: 'role_cp', label: 'SUP trước · CP giảm dần' },
];

const VALID_MEMBER_SORTS = new Set(MEMBER_SORT_OPTIONS.map((o) => o.id));
const VALID_CHAR_SORTS = new Set(CHAR_SORT_OPTIONS.map((o) => o.id));

export function normalizeMemberSort(value) {
  return VALID_MEMBER_SORTS.has(value) ? value : 'pending_desc';
}

export function normalizeCharSort(value) {
  return VALID_CHAR_SORTS.has(value) ? value : 'cp_desc';
}

export function parseCombatPower(characterOrRaw) {
  if (characterOrRaw && typeof characterOrRaw === 'object') {
    const direct = Number(characterOrRaw.combatPower);
    if (Number.isFinite(direct) && direct > 0) return direct;
    return parseCombatPower(characterOrRaw.combatScore);
  }
  const sanitized = String(characterOrRaw ?? '')
    .replace(/,/g, '')
    .replace(/[^\d.-]/g, '');
  const parsed = parseFloat(sanitized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function formatCombatPower(character) {
  const cp = parseCombatPower(character);
  if (cp <= 0) return null;
  const rawScore = typeof character?.combatScore === 'string' ? character.combatScore.trim() : '';
  const prefix = rawScore.startsWith('≈') ? '≈' : '';
  return `${prefix}${Math.round(cp).toLocaleString('en-US')}`;
}

function compareTextVi(a, b) {
  return String(a || '').localeCompare(String(b || ''), 'vi', { sensitivity: 'base' });
}

function compareCharacters(a, b, charSort = 'cp_desc') {
  if (charSort === 'role_cp') {
    const aSup = a?.role === 'support' ? 0 : 1;
    const bSup = b?.role === 'support' ? 0 : 1;
    if (aSup !== bSup) return aSup - bSup;
  }
  const cpDiff = parseCombatPower(b) - parseCombatPower(a);
  if (cpDiff !== 0) return cpDiff;
  const ilvlDiff = (Number(b?.itemLevel) || 0) - (Number(a?.itemLevel) || 0);
  if (ilvlDiff !== 0) return ilvlDiff;
  return compareTextVi(a?.name, b?.name);
}

function computeAccountSortMetrics(account) {
  let pending = 0;
  let maxCp = 0;
  let maxIlvl = 0;
  for (const char of account?.characters || []) {
    const cp = parseCombatPower(char);
    const ilvl = Number(char?.itemLevel) || 0;
    if (cp > maxCp) maxCp = cp;
    if (ilvl > maxIlvl) maxIlvl = ilvl;
    for (const raid of char?.raids || []) {
      if (raid.status !== 'done') pending += 1;
    }
  }
  return { pending, maxCp, maxIlvl };
}

function computeMemberSortMetrics(member) {
  let pendingCount = 0;
  let pendingSup = 0;
  let maxCp = 0;
  let maxSupCp = 0;
  let maxIlvl = 0;
  for (const acc of member?.accounts || []) {
    for (const char of acc?.characters || []) {
      const cp = parseCombatPower(char);
      const ilvl = Number(char?.itemLevel) || 0;
      const isSup = char?.role === 'support';
      if (cp > maxCp) maxCp = cp;
      if (ilvl > maxIlvl) maxIlvl = ilvl;
      if (isSup && cp > maxSupCp) maxSupCp = cp;
      for (const raid of char?.raids || []) {
        if (raid.status !== 'done') {
          pendingCount += 1;
          if (isSup) pendingSup += 1;
        }
      }
    }
  }
  return { pendingCount, pendingSup, maxCp, maxSupCp, maxIlvl };
}

export function sortRaidCheckMembers(
  members,
  { memberSort = 'pending_desc', charSort = 'cp_desc' } = {},
) {
  const activeMemberSort = normalizeMemberSort(memberSort);
  const activeCharSort = normalizeCharSort(charSort);

  const normalized = (Array.isArray(members) ? members : []).map((member) => {
    const accounts = (member?.accounts || []).map((account) => ({
      ...account,
      characters: [...(account?.characters || [])].sort((a, b) =>
        compareCharacters(a, b, activeCharSort),
      ),
    }));

    const accountMetrics = new Map();
    for (const acc of accounts) {
      accountMetrics.set(acc, computeAccountSortMetrics(acc));
    }
    accounts.sort((a, b) => {
      const ma = accountMetrics.get(a);
      const mb = accountMetrics.get(b);
      const pendingDiff = mb.pending - ma.pending;
      if (pendingDiff !== 0) return pendingDiff;
      const cpDiff = mb.maxCp - ma.maxCp;
      if (cpDiff !== 0) return cpDiff;
      const ilvlDiff = mb.maxIlvl - ma.maxIlvl;
      if (ilvlDiff !== 0) return ilvlDiff;
      return compareTextVi(a.accountName, b.accountName);
    });

    const nextMember = { ...member, accounts };
    return { member: nextMember, metrics: computeMemberSortMetrics(nextMember) };
  });

  normalized.sort((entryA, entryB) => {
    const managerDiff =
      (entryB.member.isManagerRoster ? 1 : 0) - (entryA.member.isManagerRoster ? 1 : 0);
    if (managerDiff !== 0) return managerDiff;

    const a = entryA.metrics;
    const b = entryB.metrics;
    const nameA = entryA.member.displayName;
    const nameB = entryB.member.displayName;

    if (activeMemberSort === 'name_asc') {
      return compareTextVi(nameA, nameB);
    }
    if (activeMemberSort === 'sup_desc') {
      const supDiff = b.pendingSup - a.pendingSup;
      if (supDiff !== 0) return supDiff;
      const pendingDiff = b.pendingCount - a.pendingCount;
      if (pendingDiff !== 0) return pendingDiff;
      const supCpDiff = b.maxSupCp - a.maxSupCp;
      if (supCpDiff !== 0) return supCpDiff;
      return compareTextVi(nameA, nameB);
    }
    if (activeMemberSort === 'cp_desc') {
      const cpDiff = b.maxCp - a.maxCp;
      if (cpDiff !== 0) return cpDiff;
      const ilvlDiff = b.maxIlvl - a.maxIlvl;
      if (ilvlDiff !== 0) return ilvlDiff;
      const pendingDiff = b.pendingCount - a.pendingCount;
      if (pendingDiff !== 0) return pendingDiff;
      return compareTextVi(nameA, nameB);
    }

    // Default: pending_desc (on filtered raids)
    const pendingDiff = b.pendingCount - a.pendingCount;
    if (pendingDiff !== 0) return pendingDiff;
    const supDiff = b.pendingSup - a.pendingSup;
    if (supDiff !== 0) return supDiff;
    const cpDiff = b.maxCp - a.maxCp;
    if (cpDiff !== 0) return cpDiff;
    return compareTextVi(nameA, nameB);
  });

  return normalized.map((entry) => entry.member);
}

function hasPendingOnRow(row, targetRaidSet) {
  for (const raid of row?.character?.raids || []) {
    if (targetRaidSet.size > 0 && !targetRaidSet.has(raid.raidId)) continue;
    if (raid.status !== 'done') return true;
  }
  return false;
}

export function sortMatrixRows(
  rows,
  { sortBy = 'cp_desc', pendingFirst = false, targetRaidIds = [] } = {},
) {
  const targetRaidSet = new Set(normalizeRaidIds(targetRaidIds));
  const list = [...(Array.isArray(rows) ? rows : [])];

  list.sort((a, b) => {
    if (pendingFirst) {
      const aPending = hasPendingOnRow(a, targetRaidSet) ? 0 : 1;
      const bPending = hasPendingOnRow(b, targetRaidSet) ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
    }

    const cpA = parseCombatPower(a?.character);
    const cpB = parseCombatPower(b?.character);
    const ilvlA = Number(a?.character?.itemLevel) || 0;
    const ilvlB = Number(b?.character?.itemLevel) || 0;

    if (sortBy === 'cp_asc') {
      // Keep missing CP (0) at the bottom even in ascending order
      const aHas = cpA > 0 ? 0 : 1;
      const bHas = cpB > 0 ? 0 : 1;
      if (aHas !== bHas) return aHas - bHas;
      if (cpA !== cpB) return cpA - cpB;
      if (ilvlA !== ilvlB) return ilvlA - ilvlB;
      return compareTextVi(a?.character?.name, b?.character?.name);
    }

    if (sortBy === 'role_sup' || sortBy === 'role_dps') {
      const supFirst = sortBy === 'role_sup';
      const rankA = a?.character?.role === 'support' ? (supFirst ? 0 : 1) : (supFirst ? 1 : 0);
      const rankB = b?.character?.role === 'support' ? (supFirst ? 0 : 1) : (supFirst ? 1 : 0);
      if (rankA !== rankB) return rankA - rankB;
      if (cpB !== cpA) return cpB - cpA;
      if (ilvlB !== ilvlA) return ilvlB - ilvlA;
      return compareTextVi(a?.character?.name, b?.character?.name);
    }

    if (sortBy === 'name_asc') {
      return compareTextVi(a?.character?.name, b?.character?.name);
    }

    if (sortBy === 'member_asc') {
      const managerDiff =
        (b?.member?.isManagerRoster ? 1 : 0) - (a?.member?.isManagerRoster ? 1 : 0);
      if (managerDiff !== 0) return managerDiff;
      const memberDiff = compareTextVi(a?.member?.displayName, b?.member?.displayName);
      if (memberDiff !== 0) return memberDiff;
      const accDiff = compareTextVi(a?.account?.accountName, b?.account?.accountName);
      if (accDiff !== 0) return accDiff;
      if (cpB !== cpA) return cpB - cpA;
      if (ilvlB !== ilvlA) return ilvlB - ilvlA;
      return compareTextVi(a?.character?.name, b?.character?.name);
    }

    // Default: cp_desc
    if (cpB !== cpA) return cpB - cpA;
    if (ilvlB !== ilvlA) return ilvlB - ilvlA;
    return compareTextVi(a?.character?.name, b?.character?.name);
  });

  return list;
}

export function buildTeamBuilderPool(members, { raidId = '', pendingOnly = true } = {}) {
  const cleanRaidId = String(raidId || '').trim();
  const supports = [];
  const dps = [];
  let totalSupports = 0;
  let pendingSupports = 0;
  let totalDps = 0;
  let pendingDps = 0;

  if (!cleanRaidId) {
    return {
      supports,
      dps,
      counts: { totalSupports, pendingSupports, totalDps, pendingDps },
    };
  }

  for (const member of Array.isArray(members) ? members : []) {
    for (const account of member?.accounts || []) {
      for (const character of account?.characters || []) {
        const raid = (character?.raids || []).find((r) => r.raidId === cleanRaidId);
        if (!raid) continue;

        const isDone = raid.status === 'done';
        const isPartial = raid.status === 'partial';
        const isPending = !isDone;
        const isSupport = character?.role === 'support';

        if (isSupport) {
          totalSupports += 1;
          if (isPending) pendingSupports += 1;
        } else {
          totalDps += 1;
          if (isPending) pendingDps += 1;
        }

        if (pendingOnly && isDone) continue;

        const entry = {
          entryKey: `${member.discordId}:${account.accountKey}:${character.id}`,
          member,
          account,
          character,
          raid,
          combatPower: parseCombatPower(character),
          isPending,
          isPartial,
          isDone,
        };

        if (isSupport) supports.push(entry);
        else dps.push(entry);
      }
    }
  }

  const comparePoolEntry = (a, b) => {
    if (!pendingOnly) {
      const doneDiff = (a.isDone ? 1 : 0) - (b.isDone ? 1 : 0);
      if (doneDiff !== 0) return doneDiff;
    }
    const cpDiff = b.combatPower - a.combatPower;
    if (cpDiff !== 0) return cpDiff;
    const ilvlDiff = (Number(b.character?.itemLevel) || 0) - (Number(a.character?.itemLevel) || 0);
    if (ilvlDiff !== 0) return ilvlDiff;
    return compareTextVi(a.character?.name, b.character?.name);
  };

  supports.sort(comparePoolEntry);
  dps.sort(comparePoolEntry);

  return {
    supports,
    dps,
    counts: { totalSupports, pendingSupports, totalDps, pendingDps },
  };
}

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
    const managerDiff = (b.isManagerRoster ? 1 : 0) - (a.isManagerRoster ? 1 : 0);
    if (managerDiff !== 0) return managerDiff;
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
