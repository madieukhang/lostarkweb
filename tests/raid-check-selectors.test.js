import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeMemberFilterOptions,
  computeRaidBreakdown,
  computeRaidCheckSummary,
  filterRaidCheckMembers,
  normalizeRaidIds,
} from '../src/admin/features/raid-check/selectors.js';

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
