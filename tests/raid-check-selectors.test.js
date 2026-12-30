import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildTeamBuilderPool,
  computeMemberFilterOptions,
  computeRaidBreakdown,
  computeRaidCheckSummary,
  filterRaidCheckMembers,
  formatCombatPower,
  normalizeRaidIds,
  parseCombatPower,
  sortMatrixRows,
  sortRaidCheckMembers,
} from '../src/admin/features/raid-check/selectors.js';
import { buildTeamDraftDiscordText } from '../src/admin/features/raid-check/reminder.js';

const SAMPLE_RAID_OPTIONS = [
  { raidId: 'armoche:hard', label: 'Act 4 Hard', retired: false },
  { raidId: 'kazeros:hard', label: 'Kazeros Hard', retired: false },
];

const SAMPLE_MEMBERS = [
  {
    discordId: '1',
    displayName: 'Alice',
    username: 'alice',
    inGuild: true,
    isManagerRoster: true,
    accounts: [
      {
        accountKey: 'name:main',
        accountName: 'Main',
        characters: [
          {
            id: 'c1',
            name: 'AliceBard',
            role: 'support',
            raids: [
              { raidId: 'armoche:hard', label: 'Act 4 Hard', status: 'pending' },
              { raidId: 'kazeros:hard', label: 'Kazeros Hard', status: 'done' },
            ],
          },
        ],
      },
      {
        accountKey: 'name:alt',
        accountName: 'AltAcc',
        characters: [
          {
            id: 'c2',
            name: 'AliceZerk',
            role: 'dps',
            raids: [
              { raidId: 'armoche:hard', label: 'Act 4 Hard', status: 'partial' },
            ],
          },
        ],
      },
    ],
  },
  {
    discordId: '2',
    displayName: 'Bob',
    username: 'bob',
    inGuild: false,
    isManagerRoster: false,
    accounts: [
      {
        accountKey: 'name:bob',
        accountName: 'BobAcc',
        characters: [
          {
            id: 'c3',
            name: 'BobBlade',
            role: 'dps',
            raids: [{ raidId: 'kazeros:hard', label: 'Kazeros Hard', status: 'done' }],
          },
        ],
      },
    ],
  },
];

test('filterRaidCheckMembers and computeRaidCheckSummary handle user, account, raid, and status filters', () => {
  const all = filterRaidCheckMembers(SAMPLE_MEMBERS, {});
  const summaryAll = computeRaidCheckSummary(all);
  assert.equal(summaryAll.totalMembers, 2);
  assert.equal(summaryAll.totalCharacters, 3);
  assert.equal(summaryAll.totalRaids, 4);
  assert.equal(summaryAll.doneRaids, 2);
  assert.equal(summaryAll.pendingRaids, 2);
  assert.equal(summaryAll.partialRaids, 1);
  assert.equal(summaryAll.pendingSupport, 1);
  assert.equal(summaryAll.pendingDps, 1);
  assert.equal(summaryAll.completionRate, 50);

  const pendingOnly = filterRaidCheckMembers(SAMPLE_MEMBERS, { status: 'pending' });
  assert.equal(pendingOnly.length, 1);
  assert.equal(pendingOnly[0].discordId, '1');
  assert.equal(pendingOnly[0].accounts[0].characters[0].raids.length, 1);

  const aliceAltOnly = filterRaidCheckMembers(SAMPLE_MEMBERS, {
    userId: '1',
    accountKey: 'name:alt',
  });
  const summaryAlt = computeRaidCheckSummary(aliceAltOnly);
  assert.equal(summaryAlt.totalAccounts, 1);
  assert.equal(summaryAlt.pendingDps, 1);
  assert.equal(summaryAlt.pendingSupport, 0);
});

test('computeRaidBreakdown and computeMemberFilterOptions tally Support/DPS accurately', () => {
  const breakdown = computeRaidBreakdown(SAMPLE_MEMBERS, SAMPLE_RAID_OPTIONS, {});
  assert.deepEqual(breakdown, [
    {
      raidId: 'armoche:hard',
      label: 'Act 4 Hard',
      retired: false,
      pending: 2,
      supports: 1,
      dps: 1,
      done: 0,
      total: 2,
    },
    {
      raidId: 'kazeros:hard',
      label: 'Kazeros Hard',
      retired: false,
      pending: 0,
      supports: 0,
      dps: 0,
      done: 2,
      total: 2,
    },
  ]);

  const memberOpts = computeMemberFilterOptions(SAMPLE_MEMBERS, { raidId: 'armoche:hard' });
  assert.equal(memberOpts.length, 1);
  assert.equal(memberOpts[0].discordId, '1');
  assert.equal(memberOpts[0].pendingCount, 2);
});

test('normalizeRaidIds and multi-raid raidIds filter members and options accurately', () => {
  assert.deepEqual(
    normalizeRaidIds(' armoche:hard, kazeros:hard , armoche:hard, '),
    ['armoche:hard', 'kazeros:hard'],
  );
  assert.deepEqual(
    normalizeRaidIds(['armoche:hard', 'kazeros:hard,armoche:hard'], 'serca:hard'),
    ['armoche:hard', 'kazeros:hard', 'serca:hard'],
  );
  assert.deepEqual(normalizeRaidIds('', ''), []);

  const multiFiltered = filterRaidCheckMembers(SAMPLE_MEMBERS, {
    raidIds: ['armoche:hard', 'kazeros:hard'],
  });
  assert.equal(multiFiltered.length, 2);
  assert.equal(computeRaidCheckSummary(multiFiltered).totalRaids, 4);

  const multiPendingOnly = filterRaidCheckMembers(SAMPLE_MEMBERS, {
    raidIds: ['armoche:hard', 'kazeros:hard'],
    status: 'pending',
  });
  assert.equal(multiPendingOnly.length, 1);
  assert.equal(multiPendingOnly[0].discordId, '1');
  assert.equal(computeRaidCheckSummary(multiPendingOnly).pendingRaids, 2);

  const multiMemberOpts = computeMemberFilterOptions(SAMPLE_MEMBERS, {
    raidIds: ['armoche:hard', 'kazeros:hard'],
  });
  assert.equal(multiMemberOpts.length, 2);
  assert.equal(multiMemberOpts[0].discordId, '1');
  assert.equal(multiMemberOpts[0].pendingCount, 2);
  assert.equal(multiMemberOpts[1].discordId, '2');
  assert.equal(multiMemberOpts[1].pendingCount, 0);
});

test('parseCombatPower and formatCombatPower handle estimates, commas, and missing values', () => {
  assert.equal(parseCombatPower({ combatScore: '≈4,375.47' }), 4375.47);
  assert.equal(parseCombatPower({ combatPower: 3800, combatScore: '3,800' }), 3800);
  assert.equal(parseCombatPower({ combatScore: '?' }), 0);
  assert.equal(formatCombatPower({ combatScore: '≈4375.47' }), '≈4,375');
  assert.equal(formatCombatPower({ combatScore: '3030.2' }), '3,030');
  assert.equal(formatCombatPower({ combatScore: '?' }), null);
});

test('sortRaidCheckMembers re-sorts members on filtered raids and supports all sort presets', () => {
  const members = [
    {
      discordId: 'm1',
      displayName: 'Zoe',
      accounts: [
        {
          accountKey: 'a1',
          accountName: 'ZoeMain',
          characters: [
            {
              id: 'z1',
              name: 'ZoeDps',
              className: 'Sharpshooter',
              role: 'dps',
              itemLevel: 1750,
              combatScore: '4500',
              raids: [
                { raidId: 'belgardin:hard', status: 'pending' },
                { raidId: 'armoche:hard', status: 'pending' },
              ],
            },
          ],
        },
      ],
    },
    {
      discordId: 'm2',
      displayName: 'An',
      accounts: [
        {
          accountKey: 'a2',
          accountName: 'AnMain',
          characters: [
            {
              id: 'a_sup',
              name: 'AnBard',
              className: 'Bard',
              role: 'support',
              itemLevel: 1740,
              combatScore: '3200',
              raids: [{ raidId: 'belgardin:hard', status: 'pending' }],
            },
            {
              id: 'a_dps',
              name: 'AnZerk',
              className: 'Berserker',
              role: 'dps',
              itemLevel: 1760,
              combatScore: '4100',
              raids: [{ raidId: 'belgardin:hard', status: 'pending' }],
            },
          ],
        },
      ],
    },
  ];

  const raidFiltered = filterRaidCheckMembers(members, { raidIds: ['belgardin:hard'] });
  // Matches dropdown: An has 2 pending Belgardin Hard, Zoe has 1
  const byPending = sortRaidCheckMembers(raidFiltered, { memberSort: 'pending_desc', charSort: 'cp_desc' });
  assert.deepEqual(byPending.map((m) => m.displayName), ['An', 'Zoe']);
  assert.deepEqual(byPending[0].accounts[0].characters.map((c) => c.name), ['AnZerk', 'AnBard']);

  const byRoleCp = sortRaidCheckMembers(raidFiltered, { memberSort: 'sup_desc', charSort: 'role_cp' });
  assert.deepEqual(byRoleCp.map((m) => m.displayName), ['An', 'Zoe']);
  assert.deepEqual(byRoleCp[0].accounts[0].characters.map((c) => c.name), ['AnBard', 'AnZerk']);

  const byCp = sortRaidCheckMembers(raidFiltered, { memberSort: 'cp_desc' });
  assert.deepEqual(byCp.map((m) => m.displayName), ['Zoe', 'An']);

  const byName = sortRaidCheckMembers(raidFiltered, { memberSort: 'name_asc' });
  assert.deepEqual(byName.map((m) => m.displayName), ['An', 'Zoe']);
});

test('sortMatrixRows, buildTeamBuilderPool, and buildTeamDraftDiscordText work with CP ordering', () => {
  const members = [
    {
      discordId: '1',
      displayName: 'Minh',
      username: 'minh',
      accounts: [
        {
          accountKey: 'acc1',
          accountName: 'Main',
          characters: [
            {
              id: 'c1',
              name: 'SupLow',
              className: 'Bard',
              role: 'support',
              itemLevel: 1770,
              combatScore: '?',
              raids: [{ raidId: 'belgardin:hard', status: 'pending', gates: [] }],
            },
            {
              id: 'c2',
              name: 'DpsDone',
              className: 'Slayer',
              role: 'dps',
              itemLevel: 1780,
              combatScore: '5100',
              raids: [{ raidId: 'belgardin:hard', status: 'done', gates: [] }],
            },
            {
              id: 'c3',
              name: 'DpsHigh',
              className: 'Sharpshooter',
              role: 'dps',
              itemLevel: 1750,
              combatScore: '≈4,400',
              raids: [{ raidId: 'belgardin:hard', status: 'pending', gates: [] }],
            },
          ],
        },
      ],
    },
    {
      discordId: '2',
      displayName: 'Lan',
      username: 'lan',
      accounts: [
        {
          accountKey: 'acc2',
          accountName: 'LanAcc',
          characters: [
            {
              id: 'c4',
              name: 'SupHigh',
              className: 'Artist',
              role: 'support',
              itemLevel: 1745,
              combatScore: '3600',
              raids: [{ raidId: 'belgardin:hard', status: 'pending', gates: [] }],
            },
          ],
        },
      ],
    },
  ];

  const rows = members.flatMap((member) =>
    member.accounts.flatMap((account) =>
      account.characters.map((character) => ({ member, account, character })),
    ),
  );

  assert.deepEqual(
    sortMatrixRows(rows, { sortBy: 'cp_desc', pendingFirst: true, targetRaidIds: ['belgardin:hard'] }).map(
      (r) => r.character.name,
    ),
    ['DpsHigh', 'SupHigh', 'SupLow', 'DpsDone'],
  );

  assert.deepEqual(
    sortMatrixRows(rows, { sortBy: 'cp_asc' }).map((r) => r.character.name),
    ['SupHigh', 'DpsHigh', 'DpsDone', 'SupLow'],
  );

  assert.deepEqual(
    sortMatrixRows(rows, { sortBy: 'role_sup', pendingFirst: true }).map((r) => r.character.name),
    ['SupHigh', 'SupLow', 'DpsHigh', 'DpsDone'],
  );

  const pendingPool = buildTeamBuilderPool(members, { raidId: 'belgardin:hard', pendingOnly: true });
  assert.deepEqual(pendingPool.supports.map((e) => e.character.name), ['SupHigh', 'SupLow']);
  assert.deepEqual(pendingPool.dps.map((e) => e.character.name), ['DpsHigh']);
  assert.deepEqual(pendingPool.counts, {
    totalSupports: 2,
    pendingSupports: 2,
    totalDps: 2,
    pendingDps: 1,
  });

  const fullPool = buildTeamBuilderPool(members, { raidId: 'belgardin:hard', pendingOnly: false });
  assert.deepEqual(fullPool.dps.map((e) => e.character.name), ['DpsHigh', 'DpsDone']);

  const text = buildTeamDraftDiscordText({
    raidLabel: 'Belgardin Hard',
    teamSize: 8,
    entries: [pendingPool.supports[0], pendingPool.dps[0]],
  });
  assert.match(text, /\*\*Belgardin Hard\*\* \(2\/8 · Avg CP 4,000\)/);
  assert.match(text, /SupHigh \(Artist · CP 3,600\) — @lan/);
  assert.match(text, /DpsHigh \(Sharpshooter · CP ≈4,400\) — @minh/);
});

test('leader-first sorting pins leaders at top across member sort modes, dropdown, and matrix member_asc', () => {
  const members = [
    {
      discordId: 'm1',
      displayName: 'AlphaMember',
      username: 'alpha',
      isManagerRoster: false,
      accounts: [
        {
          accountKey: 'a1',
          accountName: 'AlphaAcc',
          characters: [
            {
              id: 'c1',
              name: 'AlphaSup',
              role: 'support',
              itemLevel: 1770,
              combatScore: '5000',
              raids: [
                { raidId: 'belgardin:hard', status: 'pending' },
                { raidId: 'serca:nightmare', status: 'pending' },
              ],
            },
          ],
        },
      ],
    },
    {
      discordId: 'l2',
      displayName: 'ZedLeader',
      username: 'zed',
      isManagerRoster: true,
      accounts: [
        {
          accountKey: 'a2',
          accountName: 'ZedAcc',
          characters: [
            {
              id: 'c2',
              name: 'ZedDps',
              role: 'dps',
              itemLevel: 1730,
              combatScore: '2800',
              raids: [{ raidId: 'belgardin:hard', status: 'done' }],
            },
          ],
        },
      ],
    },
    {
      discordId: 'l1',
      displayName: 'BaoLeader',
      username: 'bao',
      isManagerRoster: true,
      accounts: [
        {
          accountKey: 'a3',
          accountName: 'BaoAcc',
          characters: [
            {
              id: 'c3',
              name: 'BaoDps',
              role: 'dps',
              itemLevel: 1750,
              combatScore: '3900',
              raids: [{ raidId: 'belgardin:hard', status: 'pending' }],
            },
          ],
        },
      ],
    },
  ];

  // Leaders always first across all 4 member sort presets
  assert.deepEqual(
    sortRaidCheckMembers(members, { memberSort: 'pending_desc' }).map((m) => m.discordId),
    ['l1', 'l2', 'm1'],
  );
  assert.deepEqual(
    sortRaidCheckMembers(members, { memberSort: 'sup_desc' }).map((m) => m.discordId),
    ['l1', 'l2', 'm1'],
  );
  assert.deepEqual(
    sortRaidCheckMembers(members, { memberSort: 'cp_desc' }).map((m) => m.discordId),
    ['l1', 'l2', 'm1'],
  );
  assert.deepEqual(
    sortRaidCheckMembers(members, { memberSort: 'name_asc' }).map((m) => m.discordId),
    ['l1', 'l2', 'm1'],
  );

  // Member dropdown matches leader-first order
  assert.deepEqual(
    computeMemberFilterOptions(members, { raidId: 'belgardin:hard' }).map((m) => m.discordId),
    ['l1', 'l2', 'm1'],
  );

  // Matrix member_asc pins leaders first; cp_desc stays character-based
  const rows = members.flatMap((member) =>
    member.accounts.flatMap((account) =>
      account.characters.map((character) => ({ member, account, character })),
    ),
  );
  assert.deepEqual(
    sortMatrixRows(rows, { sortBy: 'member_asc' }).map((r) => r.character.name),
    ['BaoDps', 'ZedDps', 'AlphaSup'],
  );
  assert.deepEqual(
    sortMatrixRows(rows, { sortBy: 'cp_desc' }).map((r) => r.character.name),
    ['AlphaSup', 'BaoDps', 'ZedDps'],
  );
});
