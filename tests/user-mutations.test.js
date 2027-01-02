import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMemberRosterDetail } from '../functions/lib/raidCheck/rosterDetailDto.js';
import {
  applyAdminAddOrEditRoster,
  applyAdminCharacterRaidConfig,
  applyAdminGoldEarners,
  applyAdminQuickRosterRefresh,
  applyAdminRaidSet,
  applyAdminRaidSetBatch,
  applyAdminRemoveAccount,
  applyAdminRemoveCharacter,
  buildAdminSyncModeUpdate,
  buildBibleRosterPreview,
  mutateUserWithOptimisticLock,
  normalizeAdminSyncMode,
  resolveUserSyncMode,
  updateAdminMemberSyncMode,
  upsertUserAndSaveRoster,
} from '../functions/lib/raidCheck/userMutations.js';
import { ensureFreshWeekInMemory, getTargetResetKey } from '../functions/lib/raidCheck/weeklyReset.js';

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
              // Stored legacy retired raid: must survive saves untouched and be rejected by active mutations
              armoche: {
                modeKey: 'hard',
                G1: { difficulty: 'Hard', completedDate: NOW_MS - 5000 },
                G2: { difficulty: 'Hard', completedDate: null },
              },
              serca: {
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
    raidKey: 'serca',
    action: 'complete',
    expectedResetKey: '2026-W01',
    now: NOW,
  });
  assert.equal(stale.ok, false);
  assert.equal(stale.code, 'WEEK_ROLLED_OVER');

  // Retired raid rejection
  const retired = applyAdminRaidSet(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'armoche',
    action: 'complete',
    expectedResetKey: RESET_KEY,
    now: NOW,
  });
  assert.equal(retired.ok, false);
  assert.equal(retired.code, 'INVALID_RAID');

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
    raidKey: 'serca',
    action: 'complete',
    expectedResetKey: RESET_KEY,
    now: NOW,
  });
  assert.equal(done.ok, true);
  assert.equal(done.changed, true);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.G1.completedDate, NOW_MS);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.G2.completedDate, NOW_MS);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.goldOverride, 'include');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.hidden, true);
  // Legacy retired armoche entry survived mutation untouched
  assert.equal(doc.accounts[0].characters[0].assignedRaids.armoche.G1.completedDate, NOW_MS - 5000);

  // Step down via process G1 (cumulative: G1 kept, G2 cleared)
  const g1 = applyAdminRaidSet(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'serca',
    action: 'process',
    gate: 'G1',
    expectedResetKey: RESET_KEY,
    now: NOW,
  });
  assert.equal(g1.ok, true);
  assert.equal(g1.changed, true);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.G1.completedDate, NOW_MS);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.G2.completedDate, null);

  // Reset clears gates while preserving modeKey, goldOverride, and hidden
  const reset = applyAdminRaidSet(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'serca',
    action: 'reset',
    expectedResetKey: RESET_KEY,
    now: NOW,
  });
  assert.equal(reset.ok, true);
  assert.equal(reset.changed, true);
  const serca = doc.accounts[0].characters[0].assignedRaids.serca;
  assert.equal(serca.G1.completedDate, null);
  assert.equal(serca.G2.completedDate, null);
  assert.equal(serca.modeKey, 'hard');
  assert.equal(serca.goldOverride, 'include');
  assert.equal(serca.hidden, true);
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

  // serca has no clears -> immediate switch
  const imm = applyAdminCharacterRaidConfig(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'serca',
    modeKey: 'normal',
    hidden: false,
  });
  assert.equal(imm.ok, true);
  assert.equal(imm.actionResult.modeOutcome, 'immediate');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.modeKey, 'normal');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.hidden, undefined);

  // retired armoche and prototype mode keys cannot be configured
  const retiredCfg = applyAdminCharacterRaidConfig(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'armoche',
    modeKey: 'normal',
  });
  assert.equal(retiredCfg.ok, false);
  assert.equal(retiredCfg.code, 'INVALID_RAID');

  const protoModeCfg = applyAdminCharacterRaidConfig(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'serca',
    modeKey: 'constructor',
  });
  assert.equal(protoModeCfg.ok, false);
  assert.equal(protoModeCfg.code, 'INVALID_MODE');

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

  // Gold pin cap 3 enforcement (legacy retired armoche pin must not consume an active slot)
  doc.accounts[0].characters[0].assignedRaids.armoche.goldOverride = 'include';
  applyAdminCharacterRaidConfig(doc, { accountName: 'MainChar', characterId: 'c1', raidKey: 'kazeros', goldOverride: 'include' });
  applyAdminCharacterRaidConfig(doc, { accountName: 'MainChar', characterId: 'c1', raidKey: 'belgardin', goldOverride: 'include' });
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
        raidKey: 'serca',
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
  assert.equal(mainChar.raids.some((r) => r.raidKey === 'armoche'), false);
  const serca = mainChar.raids.find((r) => r.raidKey === 'serca');
  assert.equal(serca.hidden, true);
  assert.equal(detail.accounts[0].gold.total > 0, true);
});

test('buildBibleRosterPreview tags existing, renamed, new, and missing characters accurately', () => {
  const existingAccount = {
    accountName: 'Main',
    characters: [
      { id: 's1', name: 'OldMainName', class: 'Paladin', itemLevel: 1740, bibleCid: 101 },
      { id: 's2', name: 'KeptAlt', class: 'Bard', itemLevel: 1720, bibleCid: 102 },
      { id: 's3', name: 'UnlistedAlt', class: 'Reaper', itemLevel: 1700, bibleCid: 103 },
    ],
  };

  const bibleCharacters = [
    { charName: 'NewMainName', classId: 'holyknight', className: 'Paladin', itemLevel: 1750, combatScore: '4400', cid: 101 },
    { charName: 'KeptAlt', classId: 'bard', className: 'Bard', itemLevel: 1725, combatScore: '3200', cid: 102 },
    { charName: 'BrandNew', classId: 'blaster', className: 'Artillerist', itemLevel: 1730, combatScore: '3100', cid: 104 },
  ];

  const editPreview = buildBibleRosterPreview({ bibleCharacters, existingAccount, mode: 'edit' });
  assert.equal(editPreview.length, 4);
  assert.equal(editPreview.find((c) => c.charName === 'NewMainName').status, 'renamed');
  assert.equal(editPreview.find((c) => c.charName === 'NewMainName').savedName, 'OldMainName');
  assert.equal(editPreview.find((c) => c.charName === 'NewMainName').defaultSelected, true);
  assert.equal(editPreview.find((c) => c.charName === 'KeptAlt').status, 'existing');
  assert.equal(editPreview.find((c) => c.charName === 'BrandNew').status, 'new');
  assert.equal(editPreview.find((c) => c.charName === 'BrandNew').defaultSelected, false);
  assert.equal(editPreview.find((c) => c.charName === 'UnlistedAlt').status, 'missing');
  assert.equal(editPreview.find((c) => c.charName === 'UnlistedAlt').defaultSelected, true);

  // Add mode fallback selects top 6 by CP (itemLevel tiebreak) when no char is >= 1720
  const lowBible = Array.from({ length: 8 }, (_, i) => ({
    charName: `Low${i}`,
    className: 'Bard',
    itemLevel: 1600 + i * 10,
    combatScore: String(i < 2 ? 5000 - i * 100 : 1000 + i * 10),
    cid: 200 + i,
  }));
  const addPreview = buildBibleRosterPreview({ bibleCharacters: lowBible, mode: 'add' });
  const pickedFallback = addPreview.filter((c) => c.defaultSelected).map((c) => c.charName);
  assert.equal(pickedFallback.length, 6);
  assert.equal(pickedFallback.includes('Low0'), true);
  assert.equal(pickedFallback.includes('Low1'), true);
  assert.equal(pickedFallback.includes('Low2'), false);
  assert.equal(pickedFallback.includes('Low3'), false);
});

test('applyAdminAddOrEditRoster preserves progress on rename/keep, caps at 20, and handles add conflicts', () => {
  const doc = makeSampleUserDoc();
  doc.accounts[0].characters[0].bibleCid = 101;
  doc.accounts[0].characters[0].publicLogDisabled = true;
  doc.accounts[0].newRosterChars = [{ name: 'NewGuy', seenAt: NOW_MS }];

  const overCap = applyAdminAddOrEditRoster(doc, {
    mode: 'add',
    seedCharacterName: 'Seed',
    selectedCharacters: Array.from({ length: 21 }, (_, i) => ({ charName: `C${i}`, className: 'Bard', itemLevel: 1720 })),
    now: NOW,
  });
  assert.equal(overCap.ok, false);
  assert.equal(overCap.code, 'ROSTER_CHAR_CAP_EXCEEDED');

  const dup = applyAdminAddOrEditRoster(doc, {
    mode: 'add',
    accountName: 'MainChar',
    selectedCharacters: [{ charName: 'FreshName', className: 'Bard', itemLevel: 1720 }],
    now: NOW,
  });
  assert.equal(dup.ok, false);
  assert.equal(dup.code, 'DUPLICATE_ROSTER');

  const addOk = applyAdminAddOrEditRoster(doc, {
    mode: 'add',
    accountName: 'ThirdAcc',
    managerDiscordId: '777777777777777777',
    selectedCharacters: [{ charName: 'ThirdMain', className: 'Paladin', itemLevel: 1730, cid: 301 }],
    fetchedCids: [301],
    now: NOW,
  });
  assert.equal(addOk.ok, true);
  assert.equal(doc.accounts[2].registeredBy, '777777777777777777');
  assert.equal(doc.accounts[2].characters[0].isGoldEarner, true);

  // Edit mode: rename c1 via cid, drop c2, add NewGuy
  const editOk = applyAdminAddOrEditRoster(doc, {
    mode: 'edit',
    accountName: 'MainChar',
    selectedCharacters: [
      { charName: 'RenamedMain', className: 'Bard', itemLevel: 1760, cid: 101, savedId: 'c1' },
      { charName: 'NewGuy', className: 'Sharpshooter', itemLevel: 1735, cid: 999 },
    ],
    fetchedCids: [101, 999],
    now: NOW,
  });
  assert.equal(editOk.ok, true);
  assert.equal(editOk.actionResult.keptCount, 1);
  assert.equal(editOk.actionResult.renamedCount, 1);
  assert.equal(editOk.actionResult.addedCount, 1);
  assert.equal(editOk.actionResult.removedCount, 1);

  const renamedChar = doc.accounts[0].characters[0];
  assert.equal(renamedChar.name, 'RenamedMain');
  assert.equal(renamedChar.renamedFrom, 'MainChar');
  assert.equal(renamedChar.publicLogDisabled, true);
  assert.equal(renamedChar.sideTasks[0].name, 'PRIVATE_SIDE');
  assert.equal(renamedChar.assignedRaids.kazeros.G1.completedDate, NOW_MS - 1000);
  assert.equal(doc.accounts[0].newRosterChars.length, 0);
  assert.equal(editOk.actionResult.reseededTo, 'RenamedMain');
  assert.equal(doc.accounts[0].accountName, 'RenamedMain');

  // Edit mode rejects duplicating a character from a sibling roster of the same user
  const dupSibling = applyAdminAddOrEditRoster(doc, {
    mode: 'edit',
    accountName: 'RenamedMain',
    selectedCharacters: [
      { charName: 'AltTwo', className: 'Reaper', itemLevel: 1730 },
    ],
    now: NOW,
  });
  assert.equal(dupSibling.ok, false);
  assert.equal(dupSibling.code, 'DUPLICATE_CHARACTER');
});

test('upsertUserAndSaveRoster inserts brand-new user doc with Local Sync default', async () => {
  let inserted = null;
  const mockCollection = {
    async findOne() {
      return null;
    },
    async insertOne(doc) {
      inserted = doc;
      return { acknowledged: true, insertedCount: 1 };
    },
    async updateOne() {
      return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
    },
  };

  const outcome = await upsertUserAndSaveRoster({
    collection: mockCollection,
    discordId: '123456789012345678',
    guildMember: { displayName: 'NewMember', username: 'new_m' },
    now: NOW,
    mutateFn: (doc) =>
      applyAdminAddOrEditRoster(doc, {
        mode: 'add',
        accountName: 'NewAcc',
        managerDiscordId: '888888888888888888',
        selectedCharacters: [{ charName: 'Hero', className: 'Berserker', itemLevel: 1730, cid: 42 }],
        fetchedCids: [42],
        now: NOW,
      }),
  });

  assert.equal(outcome.ok, true);
  assert.equal(outcome.createdUser, true);
  assert.equal(inserted.localSyncEnabled, true);
  assert.equal(inserted.autoManageEnabled, false);
  assert.equal(inserted.discordDisplayName, 'NewMember');
  assert.equal(inserted.accounts[0].accountName, 'NewAcc');
  assert.equal(inserted.accounts[0].registeredBy, '888888888888888888');
});

test('pendingModeAuto preserves baseline mode on mid-week clear, restores on reset, and promotes/clears in config', () => {
  const doc = makeSampleUserDoc();

  // Mid-week clear of serca in normal when baseline is hard -> queues pendingModeKey='hard', pendingModeAuto=true
  const clearedNormal = applyAdminRaidSet(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'serca',
    modeKey: 'normal',
    action: 'complete',
    expectedResetKey: RESET_KEY,
    now: NOW,
  });
  assert.equal(clearedNormal.ok, true);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.modeKey, 'normal');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.pendingModeKey, 'hard');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.pendingModeAuto, true);

  // rosterDetailDto exposes pendingModeAuto
  const detail = buildMemberRosterDetail(doc, { now: NOW });
  const sercaDto = detail.accounts[0].characters[0].raids.find((r) => r.raidKey === 'serca');
  assert.equal(sercaDto.pendingModeKey, 'hard');
  assert.equal(sercaDto.pendingModeAuto, true);

  // Resetting all gates restores baseline 'hard' immediately and clears pending flags
  const resetRes = applyAdminRaidSet(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'serca',
    action: 'reset',
    expectedResetKey: RESET_KEY,
    now: NOW,
  });
  assert.equal(resetRes.ok, true);
  assert.equal(resetRes.actionResult.modeKey, 'hard');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.modeKey, 'hard');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.pendingModeKey, undefined);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.pendingModeAuto, undefined);

  // Re-trigger auto-revert, then explicitly pick 'hard' in config -> promotes to manual (clears pendingModeAuto)
  applyAdminRaidSet(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'serca',
    modeKey: 'normal',
    action: 'complete',
    expectedResetKey: RESET_KEY,
    now: NOW,
  });
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.pendingModeAuto, true);

  const promoted = applyAdminCharacterRaidConfig(doc, {
    accountName: 'MainChar',
    characterId: 'c1',
    raidKey: 'serca',
    modeKey: 'hard',
  });
  assert.equal(promoted.ok, true);
  assert.equal(promoted.changed, true);
  assert.equal(promoted.actionResult.modeOutcome, 'deferred');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.pendingModeKey, 'hard');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.pendingModeAuto, undefined);

  // Weekly reset applies pendingModeKey and clears pendingModeAuto
  doc.accounts[0].characters[0].assignedRaids.serca.pendingModeAuto = true;
  const nextWeek = new Date(NOW.getTime() + 7 * 24 * 60 * 60 * 1000);
  const rolled = ensureFreshWeekInMemory(doc, nextWeek);
  assert.equal(rolled, true);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.modeKey, 'hard');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.pendingModeKey, undefined);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.pendingModeAuto, undefined);
});

test('applyAdminQuickRosterRefresh updates stats, follows cid rename, tracks new chars, and guards zero overlap', () => {
  const doc = makeSampleUserDoc();
  doc.accounts[0].characters[0].bibleCid = 101;
  doc.accounts[0].knownBibleCids = [101, 102];

  // Zero overlap does NOT stamp lastRefreshedAt
  const zeroRes = applyAdminQuickRosterRefresh(doc, {
    accountName: 'MainChar',
    fetchedChars: [{ charName: 'Stranger', className: 'Bard', itemLevel: 1700, combatScore: '100', cid: 999 }],
    resolvedSeed: 'Stranger',
    attempted: true,
    now: NOW,
  });
  assert.equal(zeroRes.ok, true);
  assert.equal(zeroRes.refreshed, false);
  assert.equal(zeroRes.reason, 'ZERO_OVERLAP');
  assert.equal(doc.accounts[0].lastRefreshedAt, undefined);
  assert.equal(doc.accounts[0].lastRefreshAttemptAt, NOW_MS);

  // Matching roster with renamed main (cid 101), updated alt (folded), and brand-new char (cid 103)
  const okRes = applyAdminQuickRosterRefresh(doc, {
    accountName: 'MainChar',
    fetchedChars: [
      { charName: 'MainRenamed', className: 'Bard', itemLevel: 1765, combatScore: '≈4100.5', cid: 101 },
      { charName: 'ÀltOne', className: 'Berserker', itemLevel: 1720, combatScore: '2200', cid: 102 },
      { charName: 'BrandNewAlt', className: 'Artist', itemLevel: 1640, combatScore: '?', cid: 103 },
    ],
    resolvedSeed: 'AltOne', // collides with sibling account[1].accountName='AltOne'
    attempted: true,
    now: NOW,
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.refreshed, true);
  assert.equal(okRes.summary.updatedCount, 2);
  assert.equal(okRes.summary.renamedChars.length, 1);
  assert.equal(okRes.summary.renamedChars[0].to, 'MainRenamed');
  assert.deepEqual(okRes.summary.newChars, ['BrandNewAlt']);
  assert.equal(okRes.summary.resolvedSeed, null); // skipped collision
  assert.equal(doc.accounts[0].accountName, 'MainChar');
  assert.equal(doc.accounts[0].characters[0].name, 'MainRenamed');
  assert.equal(doc.accounts[0].characters[0].renamedFrom, 'MainChar');
  assert.equal(doc.accounts[0].characters[0].itemLevel, 1765);
  assert.equal(doc.accounts[0].characters[0].combatScore, '≈4100.5');
  assert.equal(doc.accounts[0].characters[1].name, 'ÀltOne');
  assert.equal(doc.accounts[0].newRosterChars[0].name, 'BrandNewAlt');
  assert.equal(doc.accounts[0].lastRefreshedAt, NOW_MS);
});

test('applyAdminQuickRosterRefresh preserves valid combatScore when Bible returns "?"', () => {
  const doc = makeSampleUserDoc();
  doc.accounts[0].characters[0].combatScore = '≈4375.47';
  doc.accounts[0].characters[1].combatScore = '?';

  const res = applyAdminQuickRosterRefresh(doc, {
    accountName: 'MainChar',
    fetchedChars: [
      { charName: 'MainChar', className: 'Bard', itemLevel: 1755, combatScore: '?', cid: 101 },
      { charName: 'AltOne', className: 'Berserker', itemLevel: 1705, combatScore: '1500.5', cid: 102 },
    ],
    attempted: true,
    now: NOW,
  });

  assert.equal(res.ok, true);
  assert.equal(res.refreshed, true);
  assert.equal(doc.accounts[0].characters[0].itemLevel, 1755);
  assert.equal(doc.accounts[0].characters[0].combatScore, '≈4375.47');
  assert.equal(doc.accounts[0].characters[1].combatScore, '1500.5');
});

test('applyAdminRaidSetBatch updates multiple raids in one pass, skips no-ops, isolates failures, and guards week reset', () => {
  const doc = makeSampleUserDoc();
  doc.accounts[0].characters[0].assignedRaids.serca = {
    modeKey: 'nightmare',
    pendingModeKey: 'hard',
    pendingModeAuto: true,
    G1: { difficulty: 'Nightmare', completedDate: NOW_MS - 5000 },
    G2: { difficulty: 'Nightmare', completedDate: NOW_MS - 4000 },
  };

  // Week rollover guard rejects whole batch
  const rolled = applyAdminRaidSetBatch(
    doc,
    [{ key: 'k1', accountName: 'MainChar', characterId: 'c1', raidKey: 'belgardin', action: 'complete' }],
    { expectedResetKey: '2026-W01', now: NOW },
  );
  assert.equal(rolled.ok, false);
  assert.equal(rolled.code, 'WEEK_ROLLED_OVER');

  const res = applyAdminRaidSetBatch(
    doc,
    [
      { key: 'dup-old', accountName: 'MainChar', characterId: 'c1', raidKey: 'belgardin', action: 'reset' },
      { key: 'k-belgardin', accountName: 'MainChar', characterId: 'c1', raidKey: 'belgardin', action: 'complete' },
      { key: 'k-kazeros', accountName: 'MainChar', characterId: 'c1', raidKey: 'kazeros', action: 'complete' },
      { key: 'k-serca-reset', accountName: 'MainChar', characterId: 'c1', raidKey: 'serca', action: 'reset' },
      { key: 'k-bad', accountName: 'MainChar', characterId: 'missing', raidKey: 'belgardin', action: 'complete' },
      { key: 'k-low', accountName: 'MainChar', characterId: 'c2', raidKey: 'kazeros', modeKey: 'hard', action: 'complete' },
    ],
    { expectedResetKey: RESET_KEY, now: NOW },
  );

  assert.equal(res.ok, true);
  assert.equal(res.changed, true);
  assert.equal(res.applied.length, 3);
  assert.equal(res.skipped.length, 1);
  assert.equal(res.skipped[0].key, 'dup-old');
  assert.equal(res.skipped[0].reason, 'SUPERSEDED_IN_BATCH');
  assert.equal(res.failed.length, 2);
  assert.deepEqual(
    res.failed.map((f) => f.key),
    ['k-bad', 'k-low'],
  );

  // pendingModeAuto restores on reset inside batch
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.modeKey, 'hard');
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.pendingModeKey, undefined);
  assert.equal(doc.accounts[0].characters[0].assignedRaids.serca.pendingModeAuto, undefined);

  // Re-running same complete becomes ALREADY_IN_STATE skip
  const second = applyAdminRaidSetBatch(
    doc,
    [{ key: 'k-belgardin', accountName: 'MainChar', characterId: 'c1', raidKey: 'belgardin', action: 'complete' }],
    { expectedResetKey: RESET_KEY, now: NOW },
  );
  assert.equal(second.ok, true);
  assert.equal(second.changed, false);
  assert.equal(second.skipped.length, 1);
  assert.equal(second.skipped[0].reason, 'ALREADY_IN_STATE');

  // Private fields remain untouched
  assert.equal(doc.lastLocalSyncToken, 'SECRET_DO_NOT_LEAK');
  assert.equal(doc.accounts[0].sharedTasks[0].name, 'PRIVATE_SHARED');
  assert.equal(doc.accounts[0].characters[0].sideTasks[0].name, 'PRIVATE_SIDE');
});

test('buildAdminSyncModeUpdate enforces mutex transitions, token revocation, and no-op preservation', () => {
  assert.equal(normalizeAdminSyncMode('local'), 'local');
  assert.equal(normalizeAdminSyncMode('auto'), 'auto');
  assert.equal(normalizeAdminSyncMode('bible'), 'auto');
  assert.equal(normalizeAdminSyncMode('public'), 'auto');
  assert.equal(normalizeAdminSyncMode('off'), 'off');
  assert.equal(normalizeAdminSyncMode('manual'), 'off');
  assert.equal(normalizeAdminSyncMode('invalid'), '');

  assert.equal(resolveUserSyncMode({ localSyncEnabled: true, autoManageEnabled: true }), 'local');
  assert.equal(resolveUserSyncMode({ localSyncEnabled: false, autoManageEnabled: true }), 'auto');
  assert.equal(resolveUserSyncMode({ localSyncEnabled: false, autoManageEnabled: false }), 'off');

  const invalid = buildAdminSyncModeUpdate({ localSyncEnabled: true }, 'bogus', NOW);
  assert.equal(invalid.ok, false);
  assert.equal(invalid.code, 'INVALID_SYNC_MODE');

  // Already cleanly in local -> no-op (must NOT revoke active token)
  const noopLocal = buildAdminSyncModeUpdate(
    { localSyncEnabled: true, autoManageEnabled: false },
    'local',
    NOW,
  );
  assert.equal(noopLocal.ok, true);
  assert.equal(noopLocal.changed, false);
  assert.equal(noopLocal.setFields, null);

  // Dual-flag dirty doc switching to local -> normalizes and clears conflict
  const dirtyToLocal = buildAdminSyncModeUpdate(
    { localSyncEnabled: true, autoManageEnabled: true },
    'local',
    NOW,
  );
  assert.equal(dirtyToLocal.ok, true);
  assert.equal(dirtyToLocal.changed, true);
  assert.equal(dirtyToLocal.setFields.localSyncEnabled, true);
  assert.equal(dirtyToLocal.setFields.autoManageEnabled, false);
  assert.equal(dirtyToLocal.setFields.lastLocalSyncToken, null);
  assert.equal(dirtyToLocal.setFields.lastLocalSyncTokenExpAt, null);

  // Local -> Bible Auto: clears stale attempt/daily-finished gate so bot picks up in ~5m
  const toAuto = buildAdminSyncModeUpdate(
    { localSyncEnabled: true, autoManageEnabled: false },
    'auto',
    NOW,
  );
  assert.equal(toAuto.ok, true);
  assert.equal(toAuto.changed, true);
  assert.equal(toAuto.previousMode, 'local');
  assert.equal(toAuto.syncMode, 'auto');
  assert.equal(toAuto.setFields.autoManageEnabled, true);
  assert.equal(toAuto.setFields.lastAutoManageAttemptAt, null);
  assert.equal(toAuto.setFields.lastAutoManageDailyFinishedDayKey, null);
  assert.equal(toAuto.setFields.autoManageDailyNextAttemptAt, null);
  assert.equal(toAuto.setFields.lastAutoManageDailyOutcome, null);
  assert.equal(toAuto.setFields.localSyncEnabled, false);
  assert.equal(toAuto.setFields.localSyncLinkedAt, null);
  assert.equal(toAuto.setFields.lastLocalSyncToken, null);

  // Bible Auto -> Manual (off): disables both flags and revokes token
  const toOff = buildAdminSyncModeUpdate(
    { localSyncEnabled: false, autoManageEnabled: true },
    'off',
    NOW,
  );
  assert.equal(toOff.ok, true);
  assert.equal(toOff.changed, true);
  assert.equal(toOff.setFields.autoManageEnabled, false);
  assert.equal(toOff.setFields.localSyncEnabled, false);
  assert.equal(toOff.setFields.localSyncLinkedAt, null);
  assert.equal(toOff.setFields.lastLocalSyncToken, null);
});

test('updateAdminMemberSyncMode retries on __v conflict, increments __v, and skips no-op writes', async () => {
  let stored = {
    _id: 'doc-sync-1',
    discordId: '12345',
    __v: 2,
    localSyncEnabled: true,
    localSyncLinkedAt: NOW_MS - 10_000,
    autoManageEnabled: false,
    lastLocalSyncToken: 'active-token',
    lastLocalSyncTokenExpAt: NOW_MS + 60_000,
  };
  let updateCalls = 0;
  let forceOneConflict = true;

  const collection = {
    async findOne(filter) {
      if (filter?.discordId !== stored.discordId) return null;
      return { ...stored };
    },
    async updateOne(filter, update) {
      updateCalls += 1;
      if (forceOneConflict) {
        forceOneConflict = false;
        stored.__v += 1; // simulate concurrent bot write
        return { matchedCount: 0 };
      }
      if (filter._id !== stored._id || filter.__v !== stored.__v) {
        return { matchedCount: 0 };
      }
      Object.assign(stored, update.$set);
      if (update.$inc?.__v) stored.__v += update.$inc.__v;
      return { matchedCount: 1 };
    },
  };

  // Not found
  const missing = await updateAdminMemberSyncMode({
    collection,
    discordId: 'unknown',
    syncMode: 'auto',
    now: NOW,
  });
  assert.equal(missing.ok, false);
  assert.equal(missing.code, 'NOT_FOUND');

  // Switch local -> auto (retries once on __v conflict, succeeds on attempt 2)
  const switched = await updateAdminMemberSyncMode({
    collection,
    discordId: '12345',
    syncMode: 'auto',
    now: NOW,
  });
  assert.equal(switched.ok, true);
  assert.equal(switched.changed, true);
  assert.equal(switched.saved, true);
  assert.equal(switched.previousMode, 'local');
  assert.equal(switched.syncMode, 'auto');
  assert.equal(updateCalls, 2);
  assert.equal(stored.__v, 4);
  assert.equal(stored.autoManageEnabled, true);
  assert.equal(stored.localSyncEnabled, false);
  assert.equal(stored.lastLocalSyncToken, null);
  assert.equal(stored.lastAutoManageAttemptAt, null);
  assert.equal(stored.lastAutoManageDailyFinishedDayKey, null);

  // Re-applying auto is a clean no-op without calling updateOne
  const callsBeforeNoop = updateCalls;
  const noop = await updateAdminMemberSyncMode({
    collection,
    discordId: '12345',
    syncMode: 'auto',
    now: NOW,
  });
  assert.equal(noop.ok, true);
  assert.equal(noop.changed, false);
  assert.equal(noop.saved, false);
  assert.equal(updateCalls, callsBeforeNoop);

  // Legacy document without __v sets __v = 1 cleanly
  let legacyDoc = {
    _id: 'doc-legacy',
    discordId: 'legacy-1',
    autoManageEnabled: true,
    localSyncEnabled: false,
  };
  const legacyCollection = {
    async findOne(filter) {
      return filter?.discordId === legacyDoc.discordId ? { ...legacyDoc } : null;
    },
    async updateOne(filter, update) {
      if (filter._id !== legacyDoc._id || filter.__v?.$exists !== false) return { matchedCount: 0 };
      Object.assign(legacyDoc, update.$set);
      return { matchedCount: 1 };
    },
  };
  const legacyRes = await updateAdminMemberSyncMode({
    collection: legacyCollection,
    discordId: 'legacy-1',
    syncMode: 'off',
    now: NOW,
  });
  assert.equal(legacyRes.ok, true);
  assert.equal(legacyRes.saved, true);
  assert.equal(legacyDoc.__v, 1);
  assert.equal(legacyDoc.autoManageEnabled, false);
  assert.equal(legacyDoc.localSyncEnabled, false);
});

test('mutateUserWithOptimisticLock only persists allowlisted extraSet fields', async () => {
  const stored = makeSampleUserDoc();
  let capturedSet = null;

  const mockCollection = {
    async findOne() {
      return structuredClone(stored);
    },
    async updateOne(_filter, update) {
      capturedSet = update.$set;
      Object.assign(stored, update.$set);
      stored.__v += update.$inc.__v;
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    },
  };

  const outcome = await mutateUserWithOptimisticLock({
    collection: mockCollection,
    discordId: '999',
    now: NOW,
    mutateFn: (doc) => {
      const res = applyAdminRaidSet(doc, {
        accountName: 'MainChar',
        characterId: 'c1',
        raidKey: 'serca',
        action: 'complete',
        expectedResetKey: RESET_KEY,
        now: NOW,
      });
      return {
        ...res,
        extraSet: {
          lastLocalSyncAt: NOW.getTime(),
          lastLocalSyncToken: 'INJECTED_FORBIDDEN',
          autoManageEnabled: false,
          __v: 999,
        },
      };
    },
  });

  assert.equal(outcome.ok, true);
  assert.equal(outcome.saved, true);
  assert.equal(capturedSet.lastLocalSyncAt, NOW.getTime());
  assert.equal(Object.hasOwn(capturedSet, 'lastLocalSyncToken'), false);
  assert.equal(Object.hasOwn(capturedSet, 'autoManageEnabled'), false);
  assert.equal(Object.hasOwn(capturedSet, '__v'), false);
  assert.equal(stored.lastLocalSyncToken, 'SECRET_DO_NOT_LEAK');
});
