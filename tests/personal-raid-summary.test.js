import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computePersonalRaidSummary,
  filterPersonalAccounts,
  findManagerMember,
  formatCompactRaidChipLabel,
  formatPersonalRaidChipStatus,
} from '../src/admin/shell/personalRaidSummary.js';

function makeManagerMember() {
  return {
    discordId: '1001',
    displayName: 'Du',
    accounts: [
      {
        accountKey: 'main',
        accountName: 'Main Roster',
        characters: [
          {
            id: 'c1',
            name: 'Clauseduk',
            classId: 'holyknight_female',
            itemLevel: 1785,
            raids: [
              {
                raidKey: 'belgardin',
                modeKey: 'nightmare',
                raidId: 'belgardin:nightmare',
                raidLabel: 'Belgardin',
                modeLabel: 'Nightmare',
                label: 'Belgardin Nightmare',
                status: 'done',
                gates: [
                  { gate: 'G1', done: true },
                  { gate: 'G2', done: true },
                ],
              },
              {
                raidKey: 'kazeros',
                modeKey: 'hard',
                raidId: 'kazeros:hard',
                raidLabel: 'Kazeros',
                modeLabel: 'Hard',
                label: 'Kazeros Hard',
                status: 'partial',
                gates: [
                  { gate: 'G1', done: true },
                  { gate: 'G2', done: false },
                ],
              },
            ],
          },
          {
            id: 'c2',
            name: 'Episduk',
            classId: 'soul_eater',
            itemLevel: 1770,
            raids: [
              {
                raidKey: 'horizon',
                modeKey: 'nightmare',
                raidId: 'horizon:nightmare',
                raidLabel: 'Horizon',
                modeLabel: 'Level 3',
                label: 'Horizon Level 3',
                status: 'pending',
                gates: [
                  { gate: 'G1', done: false },
                  { gate: 'G2', done: false },
                ],
              },
            ],
          },
        ],
      },
      {
        accountKey: 'alt',
        accountName: 'Alt Roster',
        characters: [
          {
            id: 'c3',
            name: 'DoneChar',
            classId: 'bard',
            itemLevel: 1750,
            raids: [
              {
                raidKey: 'kazeros',
                modeKey: 'normal',
                raidId: 'kazeros:normal',
                raidLabel: 'Kazeros',
                modeLabel: 'Normal',
                label: 'Kazeros Normal',
                status: 'done',
                gates: [
                  { gate: 'G1', done: true },
                  { gate: 'G2', done: true },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

test('findManagerMember matches manager sub or discordId safely', () => {
  const members = [makeManagerMember(), { discordId: '2002', accounts: [] }];
  assert.equal(findManagerMember(members, { sub: '1001' })?.displayName, 'Du');
  assert.equal(findManagerMember(members, { discordId: '1001' })?.displayName, 'Du');
  assert.equal(findManagerMember(members, { sub: '9999' }), null);
  assert.equal(findManagerMember([], { sub: '1001' }), null);
});

test('formatCompactRaidChipLabel and formatPersonalRaidChipStatus format modes and gate progress', () => {
  assert.equal(
    formatCompactRaidChipLabel({ raidLabel: 'Belgardin', modeKey: 'nightmare', modeLabel: 'Nightmare' }),
    'Belgardin NM',
  );
  assert.equal(
    formatCompactRaidChipLabel({ raidLabel: 'Kazeros', modeKey: 'hard', modeLabel: 'Hard' }),
    'Kazeros HM',
  );
  assert.equal(
    formatCompactRaidChipLabel({ raidLabel: 'Horizon', modeKey: 'nightmare', modeLabel: 'Level 3' }),
    'Horizon Lv3',
  );
  assert.equal(
    formatCompactRaidChipLabel({ raidLabel: 'Act 4', modeKey: 'normal', modeLabel: 'Normal' }),
    'Act 4 Nor',
  );

  assert.equal(formatPersonalRaidChipStatus({ status: 'done' }), '✓');
  assert.equal(
    formatPersonalRaidChipStatus({
      status: 'partial',
      gates: [
        { gate: 'G1', done: true },
        { gate: 'G2', done: false },
      ],
    }),
    'G1',
  );
  assert.equal(formatPersonalRaidChipStatus({ status: 'pending', gates: [] }), '—');
});

test('computePersonalRaidSummary and filterPersonalAccounts aggregate and filter across multi-account rosters', () => {
  const empty = computePersonalRaidSummary(null);
  assert.equal(empty.hasRoster, false);
  assert.equal(empty.total, 0);

  const member = makeManagerMember();
  const summary = computePersonalRaidSummary(member);
  assert.equal(summary.hasRoster, true);
  assert.equal(summary.done, 2);
  assert.equal(summary.total, 4);
  assert.equal(summary.remaining, 2);
  assert.equal(summary.percent, 50);
  assert.equal(summary.totalChars, 3);
  assert.equal(summary.pendingChars, 2);

  const kazeros = summary.raidBreakdown.find((r) => r.raidKey === 'kazeros');
  assert.deepEqual(kazeros, {
    raidKey: 'kazeros',
    raidLabel: 'Kazeros',
    done: 1,
    pending: 1,
    total: 2,
  });

  // onlyPending hides Alt Roster (all clear) and keeps Main Roster's 2 pending chars
  const pendingOnly = filterPersonalAccounts(member, { onlyPending: true });
  assert.equal(pendingOnly.length, 1);
  assert.equal(pendingOnly[0].accountKey, 'main');
  assert.deepEqual(
    pendingOnly[0].characters.map((c) => c.name),
    ['Clauseduk', 'Episduk'],
  );

  // raidKey = kazeros + onlyPending keeps only Clauseduk and displays only its Kazeros chip
  const kazerosPending = filterPersonalAccounts(member, {
    onlyPending: true,
    raidKey: 'kazeros',
  });
  assert.equal(kazerosPending.length, 1);
  assert.equal(kazerosPending[0].characters.length, 1);
  assert.equal(kazerosPending[0].characters[0].name, 'Clauseduk');
  assert.equal(kazerosPending[0].characters[0].displayRaids.length, 1);
  assert.equal(kazerosPending[0].characters[0].displayRaids[0].raidKey, 'kazeros');
});
