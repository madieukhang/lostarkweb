// Pure personal raid aggregation, compact chip formatting, and filtering helpers
// for the global Admin Sidebar Mini-Widget and Personal Raid Drawer.
// Free of JSX, DOM globals, and `@/` aliases so Node unit tests import it directly.

const COMPACT_MODE_SHORT = Object.freeze({
  normal: 'Nor',
  hard: 'HM',
  nightmare: 'NM',
  solo: 'Solo',
});

export function resolveManagerDiscordId(manager) {
  return String(manager?.sub || manager?.discordId || '').trim();
}

export function findManagerMember(members, manager) {
  const managerId = resolveManagerDiscordId(manager);
  if (!managerId || !Array.isArray(members) || members.length === 0) return null;
  return members.find((m) => String(m?.discordId || '').trim() === managerId) || null;
}

export function formatCompactRaidChipLabel(raid) {
  if (!raid) return '';
  const base = String(raid.raidLabel || raid.raidKey || '').trim();
  const modeKey = String(raid.modeKey || '').trim().toLowerCase();
  const rawModeLabel = String(raid.modeLabel || '').trim();

  let shortMode = '';
  const lvMatch = /^level\s*(\d)$/i.exec(rawModeLabel);
  if (lvMatch) {
    shortMode = `Lv${lvMatch[1]}`;
  } else if (Object.hasOwn(COMPACT_MODE_SHORT, modeKey)) {
    shortMode = COMPACT_MODE_SHORT[modeKey];
  } else {
    shortMode = rawModeLabel;
  }

  return `${base} ${shortMode}`.trim();
}

export function formatPersonalRaidChipStatus(raid) {
  if (!raid) return '—';
  if (raid.status === 'done') return '✓';
  if (raid.status === 'partial') {
    const doneGates = (Array.isArray(raid.gates) ? raid.gates : [])
      .filter((g) => g?.done)
      .map((g) => String(g.gate || '').trim())
      .filter(Boolean);
    if (doneGates.length > 0) return doneGates[doneGates.length - 1];
    return '1/2';
  }
  return '—';
}

export function computePersonalRaidSummary(member) {
  if (!member || !Array.isArray(member.accounts)) {
    return {
      hasRoster: false,
      done: 0,
      total: 0,
      remaining: 0,
      percent: 0,
      totalChars: 0,
      pendingChars: 0,
      raidBreakdown: [],
    };
  }

  let done = 0;
  let total = 0;
  let totalChars = 0;
  let pendingChars = 0;
  const byRaidKey = new Map();

  for (const acc of member.accounts) {
    for (const char of Array.isArray(acc?.characters) ? acc.characters : []) {
      totalChars += 1;
      let charHasPending = false;
      for (const raid of Array.isArray(char?.raids) ? char.raids : []) {
        total += 1;
        const isDone = raid?.status === 'done';
        if (isDone) done += 1;
        else charHasPending = true;

        const rKey = String(raid?.raidKey || '').trim();
        if (!rKey) continue;
        let bucket = byRaidKey.get(rKey);
        if (!bucket) {
          bucket = {
            raidKey: rKey,
            raidLabel: String(raid?.raidLabel || rKey).trim(),
            done: 0,
            pending: 0,
            total: 0,
          };
          byRaidKey.set(rKey, bucket);
        }
        bucket.total += 1;
        if (isDone) bucket.done += 1;
        else bucket.pending += 1;
      }
      if (charHasPending) pendingChars += 1;
    }
  }

  const remaining = Math.max(0, total - done);
  const percent = total > 0 ? Math.round((done / total) * 100) : 100;
  const raidBreakdown = [...byRaidKey.values()];

  return {
    hasRoster: member.accounts.length > 0,
    done,
    total,
    remaining,
    percent,
    totalChars,
    pendingChars,
    raidBreakdown,
  };
}

export function filterPersonalAccounts(member, { onlyPending = false, raidKey = 'all' } = {}) {
  if (!member || !Array.isArray(member.accounts)) return [];
  const targetRaidKey = raidKey && raidKey !== 'all' ? String(raidKey).trim() : '';

  const out = [];
  for (const acc of member.accounts) {
    const filteredChars = [];
    for (const char of Array.isArray(acc?.characters) ? acc.characters : []) {
      const allRaids = Array.isArray(char?.raids) ? char.raids : [];
      const matchingRaids = allRaids.filter((r) => {
        if (targetRaidKey && r?.raidKey !== targetRaidKey) return false;
        if (onlyPending && r?.status === 'done') return false;
        return true;
      });
      if (matchingRaids.length === 0) continue;

      const displayRaids = targetRaidKey
        ? allRaids.filter((r) => r?.raidKey === targetRaidKey)
        : allRaids;
      const charDone = allRaids.filter((r) => r?.status === 'done').length;

      filteredChars.push({
        ...char,
        displayRaids,
        charDone,
        charTotal: allRaids.length,
        allClear: allRaids.length > 0 && charDone === allRaids.length,
      });
    }
    if (filteredChars.length > 0) {
      out.push({
        ...acc,
        characters: filteredChars,
      });
    }
  }
  return out;
}
