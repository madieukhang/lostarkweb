import assert from 'node:assert/strict';
import test from 'node:test';
import {
  chunkQuickTickItemsByMember,
  getCharacterQuickTickState,
  makeQuickTickKey,
  reconcileQuickTickDraft,
  summarizeQuickTickDraft,
  toggleQuickTickCharacter,
  toggleQuickTickRaid,
} from '../src/admin/features/raid-check/quickTick.js';

function makeMemberFixture() {
  const raids = [
    {
      raidKey: 'armoche',
      raidId: 'armoche_hard',
      label: 'Act 4 Hard',
      modeKey: 'hard',
      status: 'pending',
    },
    {
      raidKey: 'kazeros',
      raidId: 'kazeros_hard',
      label: 'Kazeros Hard',
      modeKey: 'hard',
      status: 'partial',
    },
    {
      raidKey: 'serca',
      raidId: 'serca_nightmare',
      label: 'Serca Nightmare',
      modeKey: 'nightmare',
      status: 'done',
    },
  ];
  const character = { id: 'c1', name: 'MainChar', raids };
  const account = { accountKey: 'main-0', accountName: 'MainChar', characters: [character] };
  const member = { discordId: '101', displayName: 'Alice', username: 'alice', accounts: [account] };
  return { member, account, character, raids };
}

test('toggleQuickTickRaid stages complete for pending/partial, reset for done, and undoes on repeat', () => {
  const { member, account, character, raids } = makeMemberFixture();
  let map = new Map();

  // Pending -> complete -> undo
  map = toggleQuickTickRaid(map, { member, account, character, raid: raids[0] });
  const k0 = makeQuickTickKey('101', 'main-0', 'c1', 'armoche');
  assert.equal(map.get(k0)?.action, 'complete');
  map = toggleQuickTickRaid(map, { member, account, character, raid: raids[0] });
  assert.equal(map.has(k0), false);

  // Partial -> complete
  map = toggleQuickTickRaid(map, { member, account, character, raid: raids[1] });
  const k1 = makeQuickTickKey('101', 'main-0', 'c1', 'kazeros');
  assert.equal(map.get(k1)?.action, 'complete');

  // Done -> reset
  map = toggleQuickTickRaid(map, { member, account, character, raid: raids[2] });
  const k2 = makeQuickTickKey('101', 'main-0', 'c1', 'serca');
  assert.equal(map.get(k2)?.action, 'reset');
  assert.equal(map.size, 2);
});

test('toggleQuickTickCharacter handles 0/3 pending, 1/3 done, 3/3 done, and staged reset recovery', () => {
  // Case A: 0/3 pending -> complete all 3 -> undo all 3
  const raidsA = [
    { raidKey: 'armoche', raidId: 'armoche_hard', label: 'Act 4 Hard', modeKey: 'hard', status: 'pending' },
    { raidKey: 'kazeros', raidId: 'kazeros_hard', label: 'Kazeros Hard', modeKey: 'hard', status: 'pending' },
    { raidKey: 'serca', raidId: 'serca_nightmare', label: 'Serca Nightmare', modeKey: 'nightmare', status: 'partial' },
  ];
  const charA = { id: 'ca', name: 'CharA', raids: raidsA };
  const accA = { accountKey: 'a-0', accountName: 'AccA', characters: [charA] };
  const memA = { discordId: '201', displayName: 'Bob', username: 'bob', accounts: [accA] };

  let mapA = new Map();
  assert.equal(getCharacterQuickTickState(mapA, { discordId: '201', accountKey: 'a-0', character: charA }).nextIntent, 'complete_all');
  mapA = toggleQuickTickCharacter(mapA, { member: memA, account: accA, character: charA });
  assert.equal(mapA.size, 3);
  for (const item of mapA.values()) assert.equal(item.action, 'complete');
  assert.equal(getCharacterQuickTickState(mapA, { discordId: '201', accountKey: 'a-0', character: charA }).nextIntent, 'undo_staged');
  mapA = toggleQuickTickCharacter(mapA, { member: memA, account: accA, character: charA });
  assert.equal(mapA.size, 0);

  // Case B: 1/3 done + 2 pending/partial -> stages only the 2 incomplete raids -> undo removes those 2
  const f = makeMemberFixture();
  let mapB = toggleQuickTickCharacter(new Map(), f);
  assert.equal(mapB.size, 2);
  assert.equal(mapB.has(makeQuickTickKey('101', 'main-0', 'c1', 'serca')), false);
  assert.equal(getCharacterQuickTickState(mapB, { discordId: '101', accountKey: 'main-0', character: f.character }).nextIntent, 'undo_staged');
  mapB = toggleQuickTickCharacter(mapB, f);
  assert.equal(mapB.size, 0);

  // Case C: 3/3 DB done -> reset all 3
  const raidsC = raidsA.map((r) => ({ ...r, status: 'done' }));
  const charC = { id: 'cc', name: 'CharC', raids: raidsC };
  const accC = { accountKey: 'c-0', accountName: 'AccC', characters: [charC] };
  const memC = { discordId: '202', displayName: 'Cara', username: 'cara', accounts: [accC] };
  let mapC = new Map();
  assert.equal(getCharacterQuickTickState(mapC, { discordId: '202', accountKey: 'c-0', character: charC }).nextIntent, 'reset_all');
  mapC = toggleQuickTickCharacter(mapC, { member: memC, account: accC, character: charC });
  assert.equal(mapC.size, 3);
  for (const item of mapC.values()) assert.equal(item.action, 'reset');

  // Case D: 3/3 DB done with 1 staged reset -> complete_all restores that raid (deletes staged reset)
  mapC = toggleQuickTickCharacter(mapC, { member: memC, account: accC, character: charC });
  assert.equal(mapC.size, 0);
});

test('reconcileQuickTickDraft drops already-synced or deleted raids and refreshes labels', () => {
  const f = makeMemberFixture();
  let map = new Map();
  map = toggleQuickTickRaid(map, { ...f, raid: f.raids[0] }); // complete armoche (pending)
  map = toggleQuickTickRaid(map, { ...f, raid: f.raids[1] }); // complete kazeros (partial)
  map = toggleQuickTickRaid(map, { ...f, raid: f.raids[2] }); // reset serca (done)

  const refreshedMembers = [
    {
      ...f.member,
      displayName: 'Alice Updated',
      accounts: [
        {
          ...f.account,
          characters: [
            {
              ...f.character,
              raids: [
                { ...f.raids[0], status: 'done' }, // now matches staged complete -> drop
                { ...f.raids[1], label: 'Kazeros NM', status: 'pending' }, // still needs complete -> keep & update
                // serca removed -> drop
              ],
            },
          ],
        },
      ],
    },
  ];

  const reconciled = reconcileQuickTickDraft(map, refreshedMembers);
  assert.equal(reconciled.size, 1);
  const remaining = reconciled.get(makeQuickTickKey('101', 'main-0', 'c1', 'kazeros'));
  assert.equal(remaining?.raidLabel, 'Kazeros NM');
  assert.equal(remaining?.memberName, 'Alice Updated');

  // No-op reconcile preserves reference identity
  const sameRef = reconcileQuickTickDraft(reconciled, refreshedMembers);
  assert.equal(sameRef, reconciled);
});

test('summarizeQuickTickDraft aggregates counts per member and account', () => {
  const f = makeMemberFixture();
  let map = new Map();
  map = toggleQuickTickRaid(map, { ...f, raid: f.raids[0] }); // complete
  map = toggleQuickTickRaid(map, { ...f, raid: f.raids[2] }); // reset

  const summary = summarizeQuickTickDraft(map);
  assert.equal(summary.total, 2);
  assert.equal(summary.completeCount, 1);
  assert.equal(summary.resetCount, 1);
  assert.equal(summary.memberCount, 1);
  assert.equal(summary.characterCount, 1);
  assert.equal(summary.stagedByMember.get('101'), 2);
  assert.equal(summary.stagedByAccount.get('101:main-0'), 2);
});

test('chunkQuickTickItemsByMember keeps members together and splits only oversize single members', () => {
  const items = [
    { key: 'a1', discordId: 'A' },
    { key: 'b1', discordId: 'B' },
    { key: 'a2', discordId: 'A' },
    { key: 'c1', discordId: 'C' },
    { key: 'b2', discordId: 'B' },
  ];

  // With limit 4: [A(2), B(2)] then [C(1)] — no member split
  const packed = chunkQuickTickItemsByMember(items, 4);
  assert.equal(packed.length, 2);
  assert.deepEqual(packed[0].map((i) => i.key), ['a1', 'a2', 'b1', 'b2']);
  assert.deepEqual(packed[1].map((i) => i.key), ['c1']);

  // Oversize single member splits into limit-sized chunks
  const huge = [
    { key: 'x1', discordId: 'X' },
    { key: 'x2', discordId: 'X' },
    { key: 'x3', discordId: 'X' },
    { key: 'x4', discordId: 'X' },
    { key: 'x5', discordId: 'X' },
    { key: 'y1', discordId: 'Y' },
  ];
  const split = chunkQuickTickItemsByMember(huge, 2);
  assert.deepEqual(
    split.map((chunk) => chunk.map((i) => i.key)),
    [['x1', 'x2'], ['x3', 'x4'], ['x5'], ['y1']],
  );
});
