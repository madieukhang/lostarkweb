import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGoldOverview } from '../functions/lib/raidCheck/goldOverviewDto.js';
import { getTargetResetKey } from '../functions/lib/raidCheck/weeklyReset.js';
import {
  computeGoldSummary,
  filterAndSortGoldMembers,
  formatGoldCompact,
} from '../src/admin/features/gold/selectors.js';

const NOW = new Date('2026-12-23T12:00:00.000Z');
const NOW_MS = NOW.getTime();
const RESET_KEY = getTargetResetKey(NOW);

test('buildGoldOverview splits unbound/bound without double counting and preserves account order', () => {
  const docs = [
    {
      discordId: '100',
      discordDisplayName: 'RegularMember',
      weeklyResetKey: RESET_KEY,
      accounts: [
        {
          accountName: 'FirstRegistered',
          characters: [
            {
              id: 'c1',
              name: 'MainA',
              class: 'Bard',
              itemLevel: 1750,
              combatScore: '≈4000',
              isGoldEarner: true,
              assignedRaids: {
                // Act 4 Normal: G1=10000, G2=17000, goldFactor=0.5 -> total=27000, bound=13500, unbound=13500
                armoche: {
                  modeKey: 'normal',
                  goldOverride: 'include',
                  G1: { difficulty: 'Normal', completedDate: NOW_MS - 1000 },
                  G2: { difficulty: 'Normal', completedDate: null },
                },
                // Horizon Level 3: 100% bound (G1=20000, G2=30000) -> excluded from auto gold slots
                horizon: {
                  modeKey: 'nightmare',
                },
                kazeros: {
                  modeKey: 'hard',
                  goldOverride: 'exclude',
                },
                serca: {
                  modeKey: 'nightmare',
                  goldOverride: 'exclude',
                },
                belgardin: {
                  modeKey: 'normal',
                  goldOverride: 'exclude',
                },
              },
            },
            {
              id: 'c2',
              name: 'EligibleNonEarner',
              class: 'Reaper',
              itemLevel: 1710,
              isGoldEarner: false,
              assignedRaids: {},
            },
          ],
        },
        {
          accountName: 'SecondRegistered',
          characters: [
            {
              id: 'c3',
              name: 'AltB',
              class: 'Berserker',
              itemLevel: 1730,
              isGoldEarner: true,
              assignedRaids: {},
            },
          ],
        },
      ],
    },
    {
      discordId: '200',
      discordDisplayName: 'LeaderUser',
      weeklyResetKey: RESET_KEY,
      accounts: [
        {
          accountName: 'LeaderMain',
          characters: [
            {
              id: 'lc1',
              name: 'LeaderChar',
              class: 'Paladin',
              itemLevel: 1720,
              isGoldEarner: true,
              assignedRaids: {},
            },
          ],
        },
      ],
    },
  ];

  const { data } = buildGoldOverview(docs, {
    managerIds: new Set(['200']),
    now: NOW,
  });

  // Leader pinned at top even though regular member has more remaining gold
  assert.equal(data.members[0].discordId, '200');
  assert.equal(data.members[0].isManagerRoster, true);
  assert.equal(data.members[1].discordId, '100');

  const reg = data.members[1];
  // Preserves MongoDB registration order (FirstRegistered before SecondRegistered)
  assert.equal(reg.accounts[0].accountName, 'FirstRegistered');
  assert.equal(reg.accounts[1].accountName, 'SecondRegistered');

  // Verify no double counting of bound gold inside totalGold
  const mainChar = reg.accounts[0].characters[0];
  assert.equal(mainChar.gold.potentialTotal, 27000);
  assert.equal(mainChar.gold.potentialBound, 13500);
  assert.equal(mainChar.gold.potentialUnbound, 13500);
  assert.equal(mainChar.gold.earnedTotal, 10000);
  assert.equal(mainChar.gold.earnedBound, 5000);
  assert.equal(mainChar.gold.earnedUnbound, 5000);
  assert.equal(mainChar.gold.remainingTotal, 17000);

  // Verify anomalies detected
  const codes = new Set(reg.anomalies.map((a) => a.code));
  assert.equal(codes.has('under_earner_cap'), true);
  assert.equal(codes.has('manual_gold_override'), true);
  assert.equal(codes.has('under_three_gold_raids'), true);

  // Selector helpers
  const filtered = filterAndSortGoldMembers(data.members, {
    filter: 'anomalies',
    sortBy: 'total_desc',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].discordId, '100');

  const sortedByName = filterAndSortGoldMembers(data.members, { sortBy: 'name_asc' });
  assert.equal(sortedByName[0].discordId, '200'); // Leader stays pinned

  const summary = computeGoldSummary(data.members);
  assert.equal(summary.memberCount, 2);
  assert.equal(summary.underEarnerCapAccounts, 1);

  assert.equal(formatGoldCompact(1_250_000), '1.25M');
  assert.equal(formatGoldCompact(450_000), '450k');
  assert.equal(formatGoldCompact(5000), '5,000');
});
