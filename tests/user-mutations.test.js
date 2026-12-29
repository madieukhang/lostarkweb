import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMemberRosterDetail } from '../functions/lib/raidCheck/rosterDetailDto.js';
import {
  applyAdminCharacterRaidConfig,
  applyAdminGoldEarners,
  applyAdminRaidSet,
  applyAdminRemoveAccount,
  applyAdminRemoveCharacter,
  mutateUserWithOptimisticLock,
} from '../functions/lib/raidCheck/userMutations.js';
import { getTargetResetKey } from '../functions/lib/raidCheck/weeklyReset.js';

const NOW = new Date('2026-12-23T12:00:00.000Z');
const NOW_MS = NOW.getTime();
const RESET_KEY = getTargetResetKey(NOW);

function makeSampleUserDoc() {
  return {
    _id: 'doc-1',
    __v: 3,
    discordId: '999',
    discordDisplayName: 'Tester',
    discordUsername: 'tester',
    weeklyResetKey: RESET_KEY,
    lastLocalSyncToken: 'SECRET_DO_NOT_LEAK',
    accounts: [
      {
        accountName: 'MainChar',
        sharedTasks: [{ taskId: 'st1', name: 'PRIVATE_SHARED' }],
        characters: [
          {
            id: 'c1',
            name: 'MainChar',
            class: 'Bard',
            itemLevel: 1750,
            isGoldEarner: true,
            sideTasks: [{ taskId: 't1', name: 'PRIVATE_SIDE' }],
            assignedRaids: {
              armoche: {
                modeKey: 'hard',
                goldOverride: 'include',
                hidden: true,
                G1: { difficulty: 'Hard', completedDate: null },
                G2: { difficulty: 'Hard', completedDate: null },
              },
              kazeros: {
                modeKey: 'hard',
                G1: { difficulty: 'Hard', completedDate: NOW_MS - 1000 },
                G2: { difficulty: 'Hard', completedDate: null },
              },
            },
          },
          {
            id: 'c2',
            name: 'AltOne',
            class: 'Berserker',
            itemLevel: 1700,
            isGoldEarner: true,
            assignedRaids: {},
          },
        ],
      },
      {
        accountName: 'AltOne',
        characters: [
          {
            id: 'c3',
            name: 'AltTwo',
            class: 'Reaper',
            itemLevel: 1730,
            isGoldEarner: true,
            assignedRaids: {},
          },
        ],
      },
    ],
  };
}

test('applyAdminRaidSet handles complete, cumulative process, reset preserving metadata, and guards', () => {
  const doc = makeSampleUserDoc();

  // Stale week rejection
  const stale = applyAdminRaidSet(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'armoche',
    action: 'complete',
    expectedResetKey: '2026-W01',
    now: NOW,
  });
  assert.equal(stale.ok, false);
  assert.equal(stale.code, 'WEEK_ROLLED_OVER');

  // Ineligible item level rejection
  const low = applyAdminRaidSet(doc, {
    accountName: 'MainChar',
    characterId: 'c2',
    raidKey: 'kazeros',
    modeKey: 'hard',
    action: 'complete',
    expectedResetKey: RESET_KEY,
    now: NOW,
  });
  assert.equal(low.ok, false);
  assert.equal(low.code, 'INELIGIBLE_ITEM_LEVEL');

  // Complete all gates
  const done = applyAdminRaidSet(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'armoche',
    action: 'complete',
    expectedResetKey: RESET_KEY,
    now: NOW,
  });
  assert.equal(done.ok, true);
  assert.equal(done.changed, true);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.armoche.G1.completedDate, NOW_MS);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.armoche.G2.completedDate, NOW_MS);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.armoche.goldOverride, 'include');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.armoche.hidden, true);

  // Step down via process G1 (cumulative: G1 kept, G2 cleared)
  const g1 = applyAdminRaidSet(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'armoche',
    action: 'process',
    gate: 'G1',
    expectedResetKey: RESET_KEY,
    now: NOW,
  });
  assert.equal(g1.ok, true);
  assert.equal(g1.changed, true);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.armoche.G1.completedDate, NOW_MS);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.armoche.G2.completedDate, null);

  // Reset clears gates while preserving modeKey, goldOverride, and hidden
  const reset = applyAdminRaidSet(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'armoche',
    action: 'reset',
    expectedResetKey: RESET_KEY,
    now: NOW,
  });
  assert.equal(reset.ok, true);
  assert.equal(reset.changed, true);
  const armoche = doc.accounts[0].characters[0].assignedRaids.armoche;
  assert.equal(armoche.G1.completedDate, null);
  assert.equal(armoche.G2.completedDate, null);
  assert.equal(armoche.modeKey, 'hard');
  assert.equal(armoche.goldOverride, 'include');
  assert.equal(armoche.hidden, true);
});

test('applyAdminGoldEarners enforces max 6 earners per account', () => {
  const doc = {
    accounts: [
      {
        accountName: 'BigRoster',
        characters: Array.from({ length: 7 }, (_, i) => ({
          id: `g${i}`,
          name: `Char${i}`,
          class: 'Bard',
          itemLevel: 1730,
          isGoldEarner: i < 6,
        })),
      },
    ],
  };

  const over = applyAdminGoldEarners(doc, {
    accountName: 'BigRoster',
    characterIds: ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6'],
  });
  assert.equal(over.ok, false);
  assert.equal(over.code, 'GOLD_EARNER_CAP_EXCEEDED');

  const ok = applyAdminGoldEarners(doc, {
    accountName: 'BigRoster',
    characterIds: ['g1', 'g2', 'g3', 'g4', 'g5', 'g6'],
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.changed, true);
  assert.equal(doc.accounts[0].characters[0].isGoldEarner, false);
  assert.equal(doc.accounts[0].characters[6].isGoldEarner, true);
});

test('applyAdminCharacterRaidConfig handles immediate/deferred mode switch, gold cap 3, and hidden', () => {
  const doc = makeSampleUserDoc();

  // armoche has no clears -> immediate switch
  const imm = applyAdminCharacterRaidConfig(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'armoche',
    modeKey: 'normal',
    hidden: false,
  });
  assert.equal(imm.ok, true);
  assert.equal(imm.actionResult.modeOutcome, 'immediate');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.armoche.modeKey, 'normal');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.armoche.hidden, undefined);

  // kazeros already has G1 clear -> deferred pendingModeKey
  const def = applyAdminCharacterRaidConfig(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'kazeros',
    modeKey: 'normal',
  });
  assert.equal(def.ok, true);
  assert.equal(def.actionResult.modeOutcome, 'deferred');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.kazeros.modeKey, 'hard');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.kazeros.pendingModeKey, 'normal');

  // Cancel pendingModeKey
  const cancel = applyAdminCharacterRaidConfig(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'kazeros',
    cancelPendingMode: true,
  });
  assert.equal(cancel.ok, true);
  assert.equal(cancel.actionResult.modeOutcome, 'cancelled');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.kazeros.pendingModeKey, undefined);

  // Gold pin cap 3 enforcement
  applyAdminCharacterRaidConfig(doc, { accountName: 'MainChar', characterId: 'c1', raidKey: 'kazeros', goldOverride: 'include' });
  applyAdminCharacterRaidConfig(doc, { accountName: 'MainChar', characterId: 'c1', raidKey: 'serca', goldOverride: 'include' });
  const overPin = applyAdminCharacterRaidConfig(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'horizon',
    goldOverride: 'include',
  });
  assert.equal(overPin.ok, false);
  assert.equal(overPin.code, 'GOLD_PIN_CAP_EXCEEDED');
});

test('applyAdminRemoveCharacter re-seeds without colliding with sibling roster name and applyAdminRemoveAccount deletes roster', () => {
  const doc = makeSampleUserDoc();
  // Add a third char so when MainChar is removed, AltOne is skipped (used by account 2) and SafeChar is chosen
  doc.accounts[0].characters.push({ id: 'c9', name: 'SafeChar', class: 'Summoner', itemLevel: 1720 });

  const rmChar = applyAdminRemoveCharacter(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
  });
  assert.equal(rmChar.ok, true);
  assert.equal(rmChar.actionResult.removedName, 'MainChar');
  assert.equal(rmChar.actionResult.reseededTo, 'SafeChar');
  assert.equal(doc.accounts[0].accountName, 'SafeChar');

  const rmAcc = applyAdminRemoveAccount(doc, { accountName: 'AltOne' });
  assert.equal(rmAcc.ok, true);
  assert.equal(rmAcc.actionResult.remainingAccounts, 1);
  assert.equal(doc.accounts.length, 1);
});

test('mutateUserWithOptimisticLock retries on __v conflict and preserves private fields', async () => {
  const stored = makeSampleUserDoc();
  let updateCalls = 0;

  const mockCollection = {
    async findOne() {
      return structuredClone(stored);
    },
    async updateOne(filter, update) {
      updateCalls += 1;
      if (updateCalls === 1) {
        // Simulate bot incrementing __v concurrently
        stored.__v += 1;
        return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
      }
      assert.equal(filter.__v, stored.__v);
      assert.equal(Object.hasOwn(update.$set, 'sideTasks'), false);
      assert.equal(Object.hasOwn(update.$set, 'sharedTasks'), false);
      assert.equal(Object.hasOwn(update.$set, 'lastLocalSyncToken'), false);
      stored.accounts = update.$set.accounts;
      stored.weeklyResetKey = update.$set.weeklyResetKey;
      stored.__v += update.$inc.__v;
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    },
  };

  const outcome = await mutateUserWithOptimisticLock({
    collection: mockCollection,
    discordId: '999',
    now: NOW,
    mutateFn: (doc) =>
      applyAdminRaidSet(doc, {
        accountName: 'MainChar',
        characterId: 'c1',
        raidKey: 'armoche',
        action: 'complete',
        expectedResetKey: RESET_KEY,
        now: NOW,
      }),
  });

  assert.equal(outcome.ok, true);
  assert.equal(outcome.saved, true);
  assert.equal(updateCalls, 2);
  assert.equal(stored.__v, 5);
  assert.equal(stored.lastLocalSyncToken, 'SECRET_DO_NOT_LEAK');
  assert.equal(stored.accounts[0].sharedTasks[0].name, 'PRIVATE_SHARED');
  assert.equal(stored.accounts[0].characters[0].sideTasks[0].name, 'PRIVATE_SIDE');
});

test('buildMemberRosterDetail includes <1720 chars and hidden raids while stripping private fields', () => {
  const detail = buildMemberRosterDetail(makeSampleUserDoc(), { now: NOW });
  const json = JSON.stringify(detail);

  assert.equal(json.includes('SECRET_DO_NOT_LEAK'), false);
  assert.equal(json.includes('PRIVATE_SHARED'), false);
  assert.equal(json.includes('PRIVATE_SIDE'), false);
  assert.equal(detail.accounts[0].characters.length, 2);
  const lowChar = detail.accounts[0].characters.find((c) => c.id === 'c2');
  assert.equal(lowChar.raidCheckEligible, false);
  const mainChar = detail.accounts[0].characters.find((c) => c.id === 'c1');
  const armoche = mainChar.raids.find((r) => r.raidKey === 'armoche');
  assert.equal(armoche.hidden, true);
  assert.equal(detail.accounts[0].gold.total > 0, true);
});
