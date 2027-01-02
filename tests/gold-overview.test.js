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
                // Retired Act 4 stored in legacy DB must be ignored in gold totals
                armoche: {
                  modeKey: 'hard',
                  goldOverride: 'include',
                  G1: { difficulty: 'Hard', completedDate: NOW_MS - 1000 },
                  G2: { difficulty: 'Hard', completedDate: NOW_MS - 1000 },
                },
                // Kazeros Normal: G1=11000, G2=21000, goldFactor=0.5 -> total=32000, bound=16000, unbound=16000
                kazeros: {
                  modeKey: 'normal',
                  goldOverride: 'include',
                  G1: { difficulty: 'Normal', completedDate: NOW_MS - 1000 },
                  G2: { difficulty: 'Normal', completedDate: null },
                },
                // Horizon Level 3: 100% bound (G1=20000, G2=30000) -> excluded from auto gold slots
                horizon: {
                  modeKey: 'nightmare',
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
            {
              id: 'c2b',
              name: 'BelowActiveMinNonEarner',
              class: 'Summoner',
              itemLevel: 1705,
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

  // Verify no double counting of bound gold inside totalGold (and retired Act 4 is excluded)
  const mainChar = reg.accounts[0].characters[0];
  assert.equal(mainChar.goldRaids.some((r) => r.raidKey === 'armoche'), false);
  assert.equal(mainChar.gold.potentialTotal, 32000);
  assert.equal(mainChar.gold.potentialBound, 16000);
  assert.equal(mainChar.gold.potentialUnbound, 16000);
  assert.equal(mainChar.gold.earnedTotal, 11000);
  assert.equal(mainChar.gold.earnedBound, 5500);
  assert.equal(mainChar.gold.earnedUnbound, 5500);
  assert.equal(mainChar.gold.remainingTotal, 21000);

  // Verify anomalies detected (1705 non-earner excluded under MIN_GOLD_RAID_ITEM_LEVEL=1710)
  assert.equal(reg.accounts[0].eligibleNonEarnerCount, 1);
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

test('buildGoldOverview caps counted gold earners at top 6 by itemLevel and flags over_earner_cap', () => {
  // 8 characters all flagged isGoldEarner=true (legacy roster default)
  const chars = [1760, 1755, 1750, 1745, 1740, 1735, 1720, 1710].map((ilvl, idx) => ({
    id: `c${idx}`,
    name: `Char${idx}`,
    class: 'Bard',
    itemLevel: ilvl,
    isGoldEarner: true,
    assignedRaids: {
      kazeros: {
        modeKey: 'normal',
        goldOverride: 'include',
        G1: { difficulty: 'Normal', completedDate: null },
        G2: { difficulty: 'Normal', completedDate: null },
      },
      serca: { modeKey: 'nightmare', goldOverride: 'exclude' },
      belgardin: { modeKey: 'normal', goldOverride: 'exclude' },
    },
  }));

  const { data } = buildGoldOverview(
    [
      {
        discordId: '500',
        discordDisplayName: 'EightEarners',
        weeklyResetKey: RESET_KEY,
        accounts: [{ accountName: 'LegacyMain', characters: chars }],
      },
    ],
    { now: NOW },
  );

  const member = data.members[0];
  const acc = member.accounts[0];
  // 6 counted earners * 32,000 = 192,000 (NOT 8 * 32,000 = 256,000)
  assert.equal(acc.goldEarnerCount, 6);
  assert.equal(acc.flaggedGoldEarnerCount, 8);
  assert.equal(acc.gold.potentialTotal, 6 * 32_000);
  assert.equal(data.summary.overEarnerCapAccounts, 1);
  assert.equal(member.anomalies.some((a) => a.code === 'over_earner_cap'), true);

  // Lowest 2 iLvl chars must have earnsGold=false
  const char1720 = acc.characters.find((c) => c.name === 'Char6');
  const char1710 = acc.characters.find((c) => c.name === 'Char7');
  const char1760 = acc.characters.find((c) => c.name === 'Char0');
  assert.equal(char1760.earnsGold, true);
  assert.equal(char1720.earnsGold, false);
  assert.equal(char1710.earnsGold, false);

  const summary = computeGoldSummary(data.members);
  assert.equal(summary.overEarnerCapAccounts, 1);
});
