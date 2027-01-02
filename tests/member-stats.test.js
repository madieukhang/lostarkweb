import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGuildMemberStatsSummaryText,
  buildMemberRaidStatsRows,
  computeMemberStatsOverview,
  computeMemberStatsStatusCounts,
  filterAndSortMemberStatsRows,
  normalizeMemberStatsSort,
  normalizeMemberStatsStatus,
} from '../src/admin/features/member-stats/selectors.js';

const RAID_OPTIONS = [
  { raidId: 'belgardin_nightmare', label: 'Belgardin Nightmare', retired: false },
  { raidId: 'kazeros_hard', label: 'Kazeros Hard', retired: false },
  { raidId: 'serca_hard', label: 'Serca Hard', retired: false },
  { raidId: 'armoche_hard', label: 'Armoche Hard', retired: true },
];

const SAMPLE_MEMBERS = [
  {
    discordId: 'u-leader',
    displayName: 'Du',
    username: 'dukazuo',
    isManagerRoster: true,
    inGuild: true,
    syncMode: 'local',
    accounts: [
      {
        accountKey: 'u-leader:0',
        accountName: 'Main',
        characters: [
          {
            id: 'c1',
            name: 'Clauseduk',
            role: 'support',
            raids: [
              {
                raidId: 'belgardin_nightmare',
                raidKey: 'belgardin',
                raidLabel: 'Belgardin',
                modeKey: 'nightmare',
                modeLabel: 'Nightmare',
                label: 'Belgardin Nightmare',
                status: 'done',
                gates: [{ key: 'G1', done: true }, { key: 'G2', done: true }],
              },
              {
                raidId: 'kazeros_hard',
                raidKey: 'kazeros',
                raidLabel: 'Kazeros',
                modeKey: 'hard',
                modeLabel: 'Hard',
                label: 'Kazeros Hard',
                status: 'partial',
                gates: [{ key: 'G1', done: true }, { key: 'G2', done: false }],
              },
            ],
          },
          {
            id: 'c2',
            name: 'DuDps',
            role: 'dps',
            raids: [
              {
                raidId: 'kazeros_hard',
                raidKey: 'kazeros',
                raidLabel: 'Kazeros',
                modeKey: 'hard',
                modeLabel: 'Hard',
                label: 'Kazeros Hard',
                status: 'pending',
                gates: [{ key: 'G1', done: false }, { key: 'G2', done: false }],
              },
              {
                raidId: 'serca_hard',
                raidKey: 'serca',
                raidLabel: 'Serca',
                modeKey: 'hard',
                modeLabel: 'Hard',
                label: 'Serca Hard',
                status: 'done',
                gates: [{ key: 'G1', done: true }, { key: 'G2', done: true }],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    discordId: 'u-done',
    displayName: 'Mai Anh',
    username: 'notakey',
    isManagerRoster: false,
    inGuild: true,
    syncMode: 'auto',
    accounts: [
      {
        accountKey: 'u-done:0',
        accountName: 'Matmauxanh',
        characters: [
          {
            id: 'c3',
            name: 'Cruelfighter',
            role: 'dps',
            raids: [
              {
                raidId: 'belgardin_nightmare',
                raidKey: 'belgardin',
                raidLabel: 'Belgardin',
                modeKey: 'nightmare',
                modeLabel: 'Nightmare',
                label: 'Belgardin Nightmare',
                status: 'done',
                gates: [{ key: 'G1', done: true }, { key: 'G2', done: true }],
              },
              {
                raidId: 'serca_hard',
                raidKey: 'serca',
                raidLabel: 'Serca',
                modeKey: 'hard',
                modeLabel: 'Hard',
                label: 'Serca Hard',
                status: 'done',
                gates: [{ key: 'G1', done: true }, { key: 'G2', done: true }],
              },
            ],
          },
        ],
      },
    ],
  },
  {
    discordId: 'u-heavy',
    displayName: 'D.K.',
    username: 'd.k.',
    isManagerRoster: false,
    inGuild: true,
    syncMode: 'auto',
    accounts: [
      {
        accountKey: 'u-heavy:0',
        accountName: 'DK1',
        characters: [
          {
            id: 'c4',
            name: 'Erwen',
            role: 'support',
            raids: [
              {
                raidId: 'kazeros_hard',
                raidKey: 'kazeros',
                raidLabel: 'Kazeros',
                modeKey: 'hard',
                modeLabel: 'Hard',
                label: 'Kazeros Hard',
                status: 'pending',
                gates: [{ key: 'G1', done: false }, { key: 'G2', done: false }],
              },
              {
                raidId: 'armoche_hard',
                raidKey: 'armoche',
                raidLabel: 'Armoche',
                modeKey: 'hard',
                modeLabel: 'Hard',
                label: 'Armoche Hard',
                retired: true,
                status: 'pending',
                gates: [{ key: 'G1', done: false }, { key: 'G2', done: false }],
              },
            ],
          },
          {
            id: 'c5',
            name: 'Hailua',
            role: 'dps',
            raids: [
              {
                raidId: 'kazeros_hard',
                raidKey: 'kazeros',
                raidLabel: 'Kazeros',
                modeKey: 'hard',
                modeLabel: 'Hard',
                label: 'Kazeros Hard',
                status: 'pending',
                gates: [{ key: 'G1', done: false }, { key: 'G2', done: false }],
              },
            ],
          },
        ],
      },
    ],
  },
];

test('buildMemberRaidStatsRows aggregates total, done, pending, partial, role counts, and canonical raid order', () => {
  const rows = buildMemberRaidStatsRows(SAMPLE_MEMBERS, RAID_OPTIONS);
  assert.equal(rows.length, 3);

  const du = rows.find((r) => r.discordId === 'u-leader');
  assert.equal(du.totalRaids, 4);
  assert.equal(du.doneRaids, 2);
  assert.equal(du.pendingRaids, 2);
  assert.equal(du.partialRaids, 1);
  assert.equal(du.pendingSup, 1);
  assert.equal(du.pendingDps, 1);
  assert.equal(du.completionRate, 50);
  assert.deepEqual(
    du.raids.map((r) => r.raidId),
    ['belgardin_nightmare', 'kazeros_hard', 'serca_hard'],
  );
  assert.deepEqual(
    du.pendingRaidsList.map((r) => ({ id: r.raidId, pending: r.pending, short: r.shortLabel })),
    [{ id: 'kazeros_hard', pending: 2, short: 'Kazeros HM' }],
  );
  assert.deepEqual(
    du.doneRaidsList.map((r) => ({ id: r.raidId, done: r.done, short: r.shortLabel })),
    [
      { id: 'belgardin_nightmare', done: 1, short: 'Belgardin NM' },
      { id: 'serca_hard', done: 1, short: 'Serca HM' },
    ],
  );
  assert.deepEqual(
    du.pendingRaidsList[0].pendingChars.map((c) => ({
      name: c.name,
      role: c.role,
      status: c.status,
      remainingGates: c.remainingGates,
    })),
    [
      { name: 'Clauseduk', role: 'support', status: 'partial', remainingGates: ['G2'] },
      { name: 'DuDps', role: 'dps', status: 'pending', remainingGates: ['G1', 'G2'] },
    ],
  );

  // Raid filter excludes members without that raid
  const kazerosOnly = buildMemberRaidStatsRows(SAMPLE_MEMBERS, RAID_OPTIONS, {
    raidIds: ['kazeros_hard'],
  });
  assert.deepEqual(
    kazerosOnly.map((r) => r.discordId),
    ['u-leader', 'u-heavy'],
  );
  assert.equal(kazerosOnly[0].totalRaids, 2);
  assert.equal(kazerosOnly[1].totalRaids, 2);
});

test('filterAndSortMemberStatsRows supports leader-first ordering, search by char name, status filters, and sort presets', () => {
  const rows = buildMemberRaidStatsRows(SAMPLE_MEMBERS, RAID_OPTIONS);

  const counts = computeMemberStatsStatusCounts(rows);
  assert.deepEqual(counts, { all: 3, pending: 2, done: 1, partial: 1 });

  // Leader pinned first, then pending_desc
  const defaultSorted = filterAndSortMemberStatsRows(rows, { sortBy: 'pending_desc' });
  assert.deepEqual(
    defaultSorted.map((r) => r.discordId),
    ['u-leader', 'u-heavy', 'u-done'],
  );

  // Sort by done_desc keeps leader first, then Mai Anh (2 done) ahead of D.K. (0 done)
  const doneSorted = filterAndSortMemberStatsRows(rows, { sortBy: 'done_desc' });
  assert.deepEqual(
    doneSorted.map((r) => r.discordId),
    ['u-leader', 'u-done', 'u-heavy'],
  );

  // Filter status = partial
  const partialOnly = filterAndSortMemberStatsRows(rows, { status: 'partial' });
  assert.deepEqual(
    partialOnly.map((r) => r.discordId),
    ['u-leader'],
  );

  // Search matches character name (Erwen -> D.K.)
  const searchChar = filterAndSortMemberStatsRows(rows, { search: 'erwen' });
  assert.deepEqual(
    searchChar.map((r) => r.discordId),
    ['u-heavy'],
  );

  // Normalizers fall back cleanly
  assert.equal(normalizeMemberStatsStatus('bogus'), 'all');
  assert.equal(normalizeMemberStatsSort('bogus'), 'pending_desc');
});

test('computeMemberStatsOverview and buildGuildMemberStatsSummaryText summarize guild progress and top pending raid', () => {
  const rows = buildMemberRaidStatsRows(SAMPLE_MEMBERS, RAID_OPTIONS);
  const overview = computeMemberStatsOverview(rows);

  assert.equal(overview.totalMembers, 3);
  assert.equal(overview.completedMembers, 1);
  assert.equal(overview.pendingMembers, 2);
  assert.equal(overview.totalRaids, 9);
  assert.equal(overview.doneRaids, 4);
  assert.equal(overview.pendingRaids, 5);
  assert.equal(overview.partialRaids, 1);
  assert.equal(overview.pendingSup, 3);
  assert.equal(overview.pendingDps, 2);
  assert.equal(overview.topPendingRaid.raidId, 'kazeros_hard');
  assert.equal(overview.topPendingRaid.pending, 4);
  assert.equal(overview.topPendingRaid.memberCount, 2);

  // Members with 0 assignable raids are omitted so 0/0 never counts as 100% done
  const withEmpty = buildMemberRaidStatsRows(
    [
      ...SAMPLE_MEMBERS,
      {
        discordId: 'u-empty',
        displayName: 'NoRaids',
        username: 'noraids',
        accounts: [{ accountKey: 'u-empty:0', accountName: 'Empty', characters: [] }],
      },
    ],
    RAID_OPTIONS,
  );
  assert.equal(withEmpty.length, 3);
  assert.equal(withEmpty.some((r) => r.discordId === 'u-empty'), false);

  const summaryText = buildGuildMemberStatsSummaryText(
    filterAndSortMemberStatsRows(rows),
    { resetKey: '2026-W53' },
  );
  assert.ok(summaryText.includes('2026-W53'));
  assert.ok(summaryText.includes('4/9'));
  assert.ok(summaryText.includes('Du: 2/4 (50%) · Còn 2: Kazeros HM ×2'));
  assert.ok(summaryText.includes('Mai Anh: ✓ 2/2 (100%)'));
});
