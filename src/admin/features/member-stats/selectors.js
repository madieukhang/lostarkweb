// Pure aggregation, filtering, sorting, and Discord summary builders
// for Admin Member Raid Statistics (/admin/member-stats).
// Free of JSX, DOM globals, and `@/` aliases so Node unit tests import it directly.

import { formatCompactRaidChipLabel } from '../../shell/personalRaidSummary.js';
import { normalizeRaidIds } from '../raid-check/selectors.js';

export const MEMBER_STATS_STATUS_OPTIONS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'pending', label: 'Còn raid' },
  { id: 'done', label: 'Xong 100%' },
  { id: 'partial', label: 'Có partial' },
];

export const MEMBER_STATS_SORT_OPTIONS = [
  { id: 'pending_desc', label: 'Còn nhiều nhất' },
  { id: 'pct_asc', label: '% hoàn thành thấp → cao' },
  { id: 'total_desc', label: 'Tổng raid nhiều nhất' },
  { id: 'done_desc', label: 'Đã xong nhiều nhất' },
  { id: 'name_asc', label: 'Tên A → Z' },
];

const VALID_STATUSES = new Set(MEMBER_STATS_STATUS_OPTIONS.map((o) => o.id));
const VALID_SORTS = new Set(MEMBER_STATS_SORT_OPTIONS.map((o) => o.id));

export function normalizeMemberStatsStatus(value) {
  return VALID_STATUSES.has(value) ? value : 'all';
}

export function normalizeMemberStatsSort(value) {
  return VALID_SORTS.has(value) ? value : 'pending_desc';
}

function compareTextVi(a, b) {
  return String(a || '').localeCompare(String(b || ''), 'vi', { sensitivity: 'base' });
}

function buildCompactLabelForRaid(raid) {
  const compact = formatCompactRaidChipLabel(raid);
  if (compact) return compact;
  return String(raid?.label || raid?.raidId || '').trim();
}

/**
 * Aggregate per-member raid statistics (total, done, pending, partial, role breakdown,
 * and per-raid done vs pending lists) in canonical raidOptions order.
 */
export function buildMemberRaidStatsRows(
  members,
  raidOptions = [],
  { raidIds = [] } = {},
) {
  const cleanRaidIds = normalizeRaidIds(raidIds);
  const raidFilterSet = new Set(cleanRaidIds);
  const hasRaidFilter = raidFilterSet.size > 0;

  const raidOrderIndex = new Map();
  (Array.isArray(raidOptions) ? raidOptions : []).forEach((opt, idx) => {
    const id = String(opt?.raidId || '').trim();
    if (id && !raidOrderIndex.has(id)) {
      raidOrderIndex.set(id, idx);
    }
  });

  const rows = [];

  for (const member of Array.isArray(members) ? members : []) {
    const accounts = Array.isArray(member?.accounts) ? member.accounts : [];
    const byRaidId = new Map();
    let totalChars = 0;
    let scopedChars = 0;
    let totalRaids = 0;
    let doneRaids = 0;
    let partialRaids = 0;
    let pendingSup = 0;
    let pendingDps = 0;
    const searchTokens = [
      member?.displayName,
      member?.username,
      member?.discordId,
    ];

    for (const account of accounts) {
      if (account?.accountName) searchTokens.push(account.accountName);
      for (const character of Array.isArray(account?.characters) ? account.characters : []) {
        totalChars += 1;
        if (character?.name) searchTokens.push(character.name);
        const isSup = character?.role === 'support';
        let charMatchedScope = false;

        for (const raid of Array.isArray(character?.raids) ? character.raids : []) {
          const rId = String(raid?.raidId || '').trim();
          if (!rId) continue;
          if (hasRaidFilter && !raidFilterSet.has(rId)) continue;

          charMatchedScope = true;
          totalRaids += 1;
          const isDone = raid.status === 'done';
          const isPartial = raid.status === 'partial';

          if (isDone) {
            doneRaids += 1;
          } else {
            if (isPartial) partialRaids += 1;
            if (isSup) pendingSup += 1;
            else pendingDps += 1;
          }

          let bucket = byRaidId.get(rId);
          if (!bucket) {
            bucket = {
              raidId: rId,
              raidKey: String(raid?.raidKey || '').trim(),
              modeKey: String(raid?.modeKey || '').trim(),
              label: String(raid?.label || rId).trim(),
              shortLabel: buildCompactLabelForRaid(raid),
              retired: Boolean(raid?.retired),
              total: 0,
              done: 0,
              pending: 0,
              partial: 0,
              pendingSup: 0,
              pendingDps: 0,
              completionRate: 100,
              pendingChars: [],
            };
            byRaidId.set(rId, bucket);
          }

          bucket.total += 1;
          if (isDone) {
            bucket.done += 1;
          } else {
            bucket.pending += 1;
            if (isPartial) bucket.partial += 1;
            if (isSup) bucket.pendingSup += 1;
            else bucket.pendingDps += 1;

            const remainingGates = (Array.isArray(raid?.gates) ? raid.gates : [])
              .filter((g) => !g?.done)
              .map((g) => String(g?.key || g?.gate || '').trim())
              .filter(Boolean);

            bucket.pendingChars.push({
              id: String(character?.id || character?.name || ''),
              name: String(character?.name || 'Unknown'),
              role: isSup ? 'support' : 'dps',
              status: isPartial ? 'partial' : 'pending',
              remainingGates,
            });
          }
        }

        if (charMatchedScope) scopedChars += 1;
      }
    }

    if (totalRaids === 0) continue;

    const raids = [...byRaidId.values()]
      .map((bucket) => ({
        ...bucket,
        completionRate:
          bucket.total > 0 ? Math.round((bucket.done / bucket.total) * 100) : 100,
      }))
      .sort((a, b) => {
        const idxA = raidOrderIndex.has(a.raidId)
          ? raidOrderIndex.get(a.raidId)
          : Number.MAX_SAFE_INTEGER;
        const idxB = raidOrderIndex.has(b.raidId)
          ? raidOrderIndex.get(b.raidId)
          : Number.MAX_SAFE_INTEGER;
        if (idxA !== idxB) return idxA - idxB;
        if (a.retired !== b.retired) return a.retired ? 1 : -1;
        return compareTextVi(a.label, b.label);
      });

    const pendingRaids = Math.max(0, totalRaids - doneRaids);
    const completionRate =
      totalRaids > 0 ? Math.round((doneRaids / totalRaids) * 100) : 100;
    const pendingRaidsList = raids.filter((r) => r.pending > 0);
    const doneRaidsList = raids.filter((r) => r.pending === 0 && r.total > 0);

    rows.push({
      discordId: String(member?.discordId || ''),
      displayName: String(member?.displayName || member?.discordId || 'Unknown'),
      username: String(member?.username || ''),
      avatarUrl: member?.avatarUrl || null,
      inGuild: member?.inGuild ?? null,
      isManagerRoster: Boolean(member?.isManagerRoster),
      syncMode: member?.syncMode || 'off',
      totalRosters: accounts.length,
      totalChars: hasRaidFilter ? scopedChars : totalChars,
      allChars: totalChars,
      totalRaids,
      doneRaids,
      pendingRaids,
      partialRaids,
      pendingSup,
      pendingDps,
      completionRate,
      raids,
      pendingRaidsList,
      doneRaidsList,
      searchText: searchTokens
        .map((t) => String(t || '').trim().toLowerCase())
        .filter(Boolean)
        .join(' '),
      member,
    });
  }

  return rows;
}

export function computeMemberStatsStatusCounts(rows, { search = '' } = {}) {
  const q = String(search || '').trim().toLowerCase();
  const base = q
    ? (Array.isArray(rows) ? rows : []).filter((row) => row.searchText.includes(q))
    : Array.isArray(rows)
      ? rows
      : [];

  let pending = 0;
  let done = 0;
  let partial = 0;
  for (const row of base) {
    if (row.pendingRaids > 0) pending += 1;
    else done += 1;
    if (row.partialRaids > 0) partial += 1;
  }

  return {
    all: base.length,
    pending,
    done,
    partial,
  };
}

export function filterAndSortMemberStatsRows(
  rows,
  { search = '', status = 'all', sortBy = 'pending_desc' } = {},
) {
  const q = String(search || '').trim().toLowerCase();
  const activeStatus = normalizeMemberStatsStatus(status);
  const activeSort = normalizeMemberStatsSort(sortBy);

  const filtered = (Array.isArray(rows) ? rows : []).filter((row) => {
    if (q && !row.searchText.includes(q)) return false;
    if (activeStatus === 'pending' && row.pendingRaids <= 0) return false;
    if (activeStatus === 'done' && row.pendingRaids > 0) return false;
    if (activeStatus === 'partial' && row.partialRaids <= 0) return false;
    return true;
  });

  filtered.sort((a, b) => {
    const managerDiff = (b.isManagerRoster ? 1 : 0) - (a.isManagerRoster ? 1 : 0);
    if (managerDiff !== 0) return managerDiff;

    if (activeSort === 'name_asc') {
      return compareTextVi(a.displayName, b.displayName);
    }

    if (activeSort === 'pct_asc') {
      if (a.completionRate !== b.completionRate) return a.completionRate - b.completionRate;
      if (b.pendingRaids !== a.pendingRaids) return b.pendingRaids - a.pendingRaids;
      return compareTextVi(a.displayName, b.displayName);
    }

    if (activeSort === 'total_desc') {
      if (b.totalRaids !== a.totalRaids) return b.totalRaids - a.totalRaids;
      if (b.pendingRaids !== a.pendingRaids) return b.pendingRaids - a.pendingRaids;
      return compareTextVi(a.displayName, b.displayName);
    }

    if (activeSort === 'done_desc') {
      if (b.doneRaids !== a.doneRaids) return b.doneRaids - a.doneRaids;
      if (b.completionRate !== a.completionRate) return b.completionRate - a.completionRate;
      return compareTextVi(a.displayName, b.displayName);
    }

    // Default: pending_desc
    if (b.pendingRaids !== a.pendingRaids) return b.pendingRaids - a.pendingRaids;
    if (a.completionRate !== b.completionRate) return a.completionRate - b.completionRate;
    if (b.totalRaids !== a.totalRaids) return b.totalRaids - a.totalRaids;
    return compareTextVi(a.displayName, b.displayName);
  });

  return filtered;
}

export function computeMemberStatsOverview(rows) {
  const list = Array.isArray(rows) ? rows : [];
  let totalMembers = list.length;
  let completedMembers = 0;
  let totalRaids = 0;
  let doneRaids = 0;
  let pendingRaids = 0;
  let partialRaids = 0;
  let pendingSup = 0;
  let pendingDps = 0;

  const pendingByRaid = new Map();

  for (const row of list) {
    if (row.pendingRaids === 0 && row.totalRaids > 0) completedMembers += 1;
    totalRaids += row.totalRaids;
    doneRaids += row.doneRaids;
    pendingRaids += row.pendingRaids;
    partialRaids += row.partialRaids;
    pendingSup += row.pendingSup;
    pendingDps += row.pendingDps;

    for (const r of row.pendingRaidsList || []) {
      let cur = pendingByRaid.get(r.raidId);
      if (!cur) {
        cur = {
          raidId: r.raidId,
          label: r.label,
          shortLabel: r.shortLabel,
          pending: 0,
          memberCount: 0,
          pendingSup: 0,
          pendingDps: 0,
        };
        pendingByRaid.set(r.raidId, cur);
      }
      cur.pending += r.pending;
      cur.memberCount += 1;
      cur.pendingSup += r.pendingSup;
      cur.pendingDps += r.pendingDps;
    }
  }

  const topPendingRaid =
    [...pendingByRaid.values()].sort(
      (a, b) =>
        b.pending - a.pending ||
        b.memberCount - a.memberCount ||
        compareTextVi(a.label, b.label),
    )[0] || null;

  const completionRate =
    totalRaids > 0 ? Math.round((doneRaids / totalRaids) * 100) : 0;
  const memberCompletionRate =
    totalMembers > 0 ? Math.round((completedMembers / totalMembers) * 100) : 0;

  return {
    totalMembers,
    completedMembers,
    pendingMembers: Math.max(0, totalMembers - completedMembers),
    memberCompletionRate,
    totalRaids,
    doneRaids,
    pendingRaids,
    partialRaids,
    pendingSup,
    pendingDps,
    completionRate,
    topPendingRaid,
  };
}

export function buildGuildMemberStatsSummaryText(
  rows,
  { resetKey = '', raidLabels = [] } = {},
) {
  const list = Array.isArray(rows) ? rows : [];
  if (list.length === 0) return '';

  const overview = computeMemberStatsOverview(list);
  const scopeNote =
    Array.isArray(raidLabels) && raidLabels.length > 0
      ? ` · Lọc: ${raidLabels.join(', ')}`
      : '';
  const header = `**Thống kê Raid tuần${resetKey ? ` (${resetKey})` : ''}${scopeNote}** — ${overview.doneRaids}/${overview.totalRaids} (${overview.completionRate}%) · Còn ${overview.pendingRaids} (SUP ${overview.pendingSup} · DPS ${overview.pendingDps})`;

  const lines = [header];
  for (const row of list) {
    if (row.pendingRaids === 0) {
      lines.push(`- ${row.displayName}: ✓ ${row.doneRaids}/${row.totalRaids} (100%)`);
      continue;
    }
    const pendingText = row.pendingRaidsList
      .map((r) => `${r.shortLabel} ×${r.pending}`)
      .join(', ');
    lines.push(
      `- ${row.displayName}: ${row.doneRaids}/${row.totalRaids} (${row.completionRate}%) · Còn ${row.pendingRaids}: ${pendingText}`,
    );
  }
  return lines.join('\n');
}
