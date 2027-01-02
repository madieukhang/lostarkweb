import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildLocalSyncCatalog,
  getNumericClassInfo,
  getRaidGateForBoss,
  normalizeLocalSyncDifficulty,
} from '../functions/lib/localSync/catalog.js';
import { buildLocalSyncSnapshot } from '../functions/lib/localSync/snapshotDto.js';
import { applyAdminLocalSyncBatch } from '../functions/lib/localSync/batchApply.js';
import { toSyncHealthMemberDTO } from '../functions/lib/raidCheck/syncHealthDto.js';
import { mutateUserWithOptimisticLock } from '../functions/lib/raidCheck/userMutations.js';
import {
  getTargetResetKey,
  weeklyResetStartMs,
} from '../functions/lib/raidCheck/weeklyReset.js';
import {
  computeAdminLocalSyncView,
  parseEncounterParticipants,
} from '../src/admin/features/local-sync/diffEngine.js';
import { buildWeeklyEncounterSql } from '../src/admin/features/local-sync/sqlite/encounterQuery.js';

const NOW = new Date('2026-12-26T15:00:00.000Z'); // Saturday inside current raid week
const WEEK_START_MS = weeklyResetStartMs(NOW);
const RESET_KEY = getTargetResetKey(NOW);

test('localSync catalog maps bosses, difficulty aliases, and numeric class IDs', () => {
  assert.deepEqual(getRaidGateForBoss('Abyss Lord Kazeros'), { raidKey: 'kazeros', gate: 'G1' });
  assert.deepEqual(getRaidGateForBoss('Death Incarnate Kazeros'), { raidKey: 'kazeros', gate: 'G2' });
  assert.deepEqual(getRaidGateForBoss('Corvus Tul Rak'), { raidKey: 'serca', gate: 'G2' });
  assert.deepEqual(getRaidGateForBoss('Phaetus An Kragma'), { raidKey: 'belgardin', gate: 'G2' });
  assert.equal(getRaidGateForBoss('Brelshaza, Ember in the Ashes'), null);
  assert.equal(getRaidGateForBoss('Armoche, Sentinel of the Abyss'), null);
  assert.equal(getRaidGateForBoss('Unknown Guardian'), null);

  assert.equal(normalizeLocalSyncDifficulty('Trial'), 'nightmare');
  assert.equal(normalizeLocalSyncDifficulty('Inferno'), 'nightmare');
  assert.equal(normalizeLocalSyncDifficulty('Solo Mode'), 'solo');
  assert.equal(normalizeLocalSyncDifficulty('Level 3'), 'nightmare');
  assert.equal(normalizeLocalSyncDifficulty('Level 1'), 'normal');
  assert.equal(normalizeLocalSyncDifficulty('Hard'), 'hard');
  assert.equal(normalizeLocalSyncDifficulty('Extreme'), null);

  const artist = getNumericClassInfo(602);
  assert.equal(artist.bibleId, 'yinyangshi');
  assert.equal(artist.className, 'Artist');
  assert.equal(artist.iconUrl, '/class-icons/yinyangshi.png');

  const catalog = buildLocalSyncCatalog();
  assert.equal(catalog.version, 1);
  assert.equal(catalog.raidOrder.includes('armoche'), false);
  assert.equal(Object.hasOwn(catalog.raids, 'armoche'), false);
  assert.ok(catalog.bossToRaidGate.length >= 9);
  assert.equal(
    catalog.bossToRaidGate.some(([, target]) => target.raidKey === 'armoche'),
    false,
  );
  assert.ok(catalog.classesById['602']);
});

test('buildLocalSyncSnapshot strips private fields, includes <1720 & non-gold earners, and rolls stale week', () => {
  const staleClearTs = WEEK_START_MS - 3_600_000;
  const freshClearTs = WEEK_START_MS + 3_600_000;

  const docs = [
    {
      discordId: 'mem-1',
      weeklyResetKey: '2026-W01',
      discordDisplayName: 'Alice',
      autoManageEnabled: true,
      sideTasks: [{ title: 'SECRET_SIDE_TASK' }],
      sharedTasks: [{ title: 'SECRET_SHARED' }],
      lastLocalSyncToken: 'SECRET_TOKEN',
      accounts: [
        {
          accountName: 'AliceMain',
          characters: [
            {
              id: 'c-low',
              name: 'LowAlt',
              class: 'Artist',
              itemLevel: 1715,
              combatScore: '1200',
              isGoldEarner: false,
              assignedRaids: {
                armoche: {
                  modeKey: 'normal',
                  G1: { difficulty: 'Normal', completedDate: freshClearTs },
                  G2: { difficulty: 'Normal', completedDate: freshClearTs },
                },
                kazeros: {
                  modeKey: 'normal',
                  G1: { difficulty: 'Normal', completedDate: staleClearTs },
                  G2: { difficulty: 'Normal', completedDate: freshClearTs },
                },
              },
            },
          ],
        },
      ],
    },
  ];

  const snapshot = buildLocalSyncSnapshot(docs, { managerIds: new Set(['mem-1']), now: NOW });
  const json = JSON.stringify(snapshot);
  assert.equal(json.includes('SECRET_SIDE_TASK'), false);
  assert.equal(json.includes('SECRET_SHARED'), false);
  assert.equal(json.includes('SECRET_TOKEN'), false);

  assert.equal(snapshot.meta.memberCount, 1);
  assert.equal(snapshot.meta.characterCount, 1);
  const lowChar = snapshot.data.members[0].accounts[0].characters[0];
  assert.equal(lowChar.name, 'LowAlt');
  assert.equal(lowChar.itemLevel, 1715);
  assert.equal(lowChar.isGoldEarner, false);
  assert.equal(Object.hasOwn(lowChar.assignedRaids, 'armoche'), false);
  assert.equal(lowChar.assignedRaids.kazeros.gates.G1.completedDate, null);
  assert.equal(lowChar.assignedRaids.kazeros.gates.G2.completedDate, freshClearTs);
});

test('applyAdminLocalSyncBatch enforces safety rules, partial process, overwrite + pendingModeAuto, and reset key guard', () => {
  const freshClearTs = WEEK_START_MS + 1000;
  const userDoc = {
    discordId: 'u-1',
    weeklyResetKey: RESET_KEY,
    accounts: [
      {
        accountName: 'Main',
        characters: [
          {
            id: 'char-a',
            name: 'CharA',
            class: 'Bard',
            itemLevel: 1750,
            assignedRaids: {
              kazeros: {
                modeKey: 'hard',
                G1: { difficulty: 'Hard', completedDate: null },
                G2: { difficulty: 'Hard', completedDate: null },
              },
              serca: {
                modeKey: 'normal',
                G1: { difficulty: 'Normal', completedDate: freshClearTs },
                G2: { difficulty: 'Normal', completedDate: freshClearTs },
              },
              belgardin: {
                modeKey: 'normal',
                G1: { difficulty: 'Normal', completedDate: freshClearTs },
                G2: { difficulty: 'Normal', completedDate: freshClearTs },
              },
            },
          },
        ],
      },
    ],
  };

  // Reject stale week
  const stale = applyAdminLocalSyncBatch(userDoc, [], { expectedResetKey: '2020-W01', now: NOW });
  assert.equal(stale.ok, false);
  assert.equal(stale.code, 'WEEK_ROLLED_OVER');

  // Batch: new G1 process, conflict without overwrite, already_synced, and retired armoche rejected
  const first = applyAdminLocalSyncBatch(
    userDoc,
    [
      {
        clientKey: 'k-kaz-g1',
        discordId: 'u-1',
        accountName: 'Main',
        characterId: 'char-a',
        characterName: 'CharA',
        raidKey: 'kazeros',
        modeKey: 'hard',
        gate: 'G1',
      },
      {
        clientKey: 'k-serca-conflict',
        discordId: 'u-1',
        accountName: 'Main',
        characterId: 'char-a',
        characterName: 'CharA',
        raidKey: 'serca',
        modeKey: 'hard',
        gate: 'G2',
        allowModeOverwrite: false,
      },
      {
        clientKey: 'k-belg-synced',
        discordId: 'u-1',
        accountName: 'Main',
        characterId: 'char-a',
        characterName: 'CharA',
        raidKey: 'belgardin',
        modeKey: 'normal',
        gate: 'G2',
      },
      {
        clientKey: 'k-armoche-retired',
        discordId: 'u-1',
        accountName: 'Main',
        characterId: 'char-a',
        characterName: 'CharA',
        raidKey: 'armoche',
        modeKey: 'hard',
        gate: 'G2',
      },
    ],
    { expectedResetKey: RESET_KEY, now: NOW },
  );

  assert.equal(first.ok, true);
  assert.equal(first.changed, true);
  assert.equal(first.result.applied.length, 1);
  assert.equal(first.result.applied[0].gate, 'G1');
  assert.equal(first.result.skipped.length, 2);
  assert.equal(
    first.result.skipped.find((s) => s.raidKey === 'serca')?.reason,
    'mode_conflict',
  );
  assert.equal(
    first.result.skipped.find((s) => s.raidKey === 'belgardin')?.reason,
    'already_synced',
  );
  assert.equal(
    first.result.failed.find((f) => f.raidKey === 'armoche')?.reason,
    'INVALID_TARGET',
  );
  assert.ok(userDoc.accounts[0].characters[0].assignedRaids.kazeros.G1.completedDate > 0);
  assert.equal(userDoc.accounts[0].characters[0].assignedRaids.kazeros.G2.completedDate, null);

  // Explicit overwrite allowed -> switches mode and preserves baseline pendingModeAuto
  const second = applyAdminLocalSyncBatch(
    userDoc,
    [
      {
        clientKey: 'k-serca-overwrite',
        discordId: 'u-1',
        accountName: 'Main',
        characterId: 'char-a',
        characterName: 'CharA',
        raidKey: 'serca',
        modeKey: 'hard',
        gate: 'G2',
        allowModeOverwrite: true,
      },
    ],
    { expectedResetKey: RESET_KEY, now: NOW },
  );

  assert.equal(second.ok, true);
  assert.equal(second.result.applied.length, 1);
  assert.equal(second.result.applied[0].overwroteMode, true);
  assert.equal(userDoc.accounts[0].characters[0].assignedRaids.serca.modeKey, 'hard');
  assert.equal(userDoc.accounts[0].characters[0].assignedRaids.serca.pendingModeKey, 'normal');
  assert.equal(userDoc.accounts[0].characters[0].assignedRaids.serca.pendingModeAuto, true);
});

test('diffEngine expands group parties even when Admin char is already synced or unmanaged, isolates Solo, and preserves timeline', () => {
  const catalog = buildLocalSyncCatalog();
  const clearG1 = WEEK_START_MS + 10_000;
  const clearG2 = WEEK_START_MS + 20_000;

  const docs = [
    {
      discordId: 'admin',
      weeklyResetKey: RESET_KEY,
      discordDisplayName: 'AdminUser',
      accounts: [
        {
          accountName: 'AdminRoster',
          characters: [
            {
              id: 'adm-1',
              name: 'AdminBard',
              class: 'Bard',
              itemLevel: 1750,
              assignedRaids: {
                kazeros: {
                  modeKey: 'hard',
                  G1: { difficulty: 'Hard', completedDate: clearG1 },
                  G2: { difficulty: 'Hard', completedDate: clearG1 },
                },
              },
            },
          ],
        },
      ],
    },
    {
      discordId: 'member',
      weeklyResetKey: RESET_KEY,
      discordDisplayName: 'MemberUser',
      accounts: [
        {
          accountName: 'MemberRoster',
          characters: [
            {
              id: 'mem-1',
              name: 'MemberSorc',
              class: 'Sorceress',
              itemLevel: 1750,
              assignedRaids: {
                kazeros: {
                  modeKey: 'hard',
                  G1: { difficulty: 'Hard', completedDate: null },
                  G2: { difficulty: 'Hard', completedDate: null },
                },
                serca: {
                  modeKey: 'normal',
                  G1: { difficulty: 'Normal', completedDate: clearG1 },
                  G2: { difficulty: 'Normal', completedDate: clearG1 },
                },
              },
            },
          ],
        },
      ],
    },
  ];

  const snapshot = buildLocalSyncSnapshot(docs, { managerIds: new Set(['admin']), now: NOW });
  const rawRows = [
    // Kazeros Hard G2: AdminBard is ALREADY SYNCED, MemberSorc is NEW, RandomPug is PUG
    [
      'Archdemon Kazeros',
      'Hard',
      1,
      'AdminBard',
      clearG2,
      '204:AdminBard,205:MemberSorc,102:RandomPug',
    ],
    // Kazeros Hard G1: earlier run preserved in Encounter Timeline
    [
      'Abyss Lord Kazeros',
      'Hard',
      1,
      'AdminBard',
      clearG1,
      '204:AdminBard,205:MemberSorc,102:RandomPug',
    ],
    // Serca Hard G2: MemberSorc already cleared Normal -> conflict (default unchecked!)
    [
      'Corvus Tul Rak',
      'Hard',
      1,
      'UnknownAlt',
      clearG2 + 5000,
      '103:UnknownAlt,205:MemberSorc',
    ],
    // Solo clear: MUST NOT expand teammates from players column
    [
      'Corvus Tul Rak',
      'Solo Mode',
      1,
      'AdminBard',
      clearG2 + 9000,
      '204:AdminBard,205:MemberSorc',
    ],
  ];

  const view = computeAdminLocalSyncView({
    rawRows,
    snapshot: snapshot.data,
    catalog,
    weekStartMs: WEEK_START_MS,
  });

  // Timeline keeps all 4 encounters (newest first)
  assert.equal(view.encounters.length, 4);
  const soloEnc = view.encounters[0];
  assert.equal(soloEnc.modeKey, 'solo');
  assert.equal(soloEnc.participants.length, 1);
  assert.equal(soloEnc.participants[0].charName, 'AdminBard');

  // Check PUG tagging in Kazeros G2 encounter
  const kazG2Enc = view.encounters.find((e) => e.raidKey === 'kazeros' && e.gate === 'G2');
  assert.ok(kazG2Enc);
  assert.equal(kazG2Enc.managedCount, 2);
  assert.equal(kazG2Enc.participants.find((p) => p.charName === 'RandomPug')?.managed, false);
  assert.equal(kazG2Enc.participants.find((p) => p.charName === 'RandomPug')?.status, 'pug');

  // MemberUser has 1 new (Kazeros Hard G2, co-raid) + 1 conflict (Serca Hard G2, default unchecked)
  const memGroup = view.memberGroups.find((g) => g.discordId === 'member');
  assert.ok(memGroup);
  const kazItem = memGroup.items.find((i) => i.raidKey === 'kazeros');
  const sercaItem = memGroup.items.find((i) => i.raidKey === 'serca');
  assert.equal(kazItem.status, 'new');
  assert.equal(kazItem.isCoRaid, true);
  assert.equal(kazItem.defaultSelected, true);
  assert.deepEqual(kazItem.gates, ['G1', 'G2']);
  assert.equal(sercaItem.status, 'conflict');
  assert.equal(sercaItem.defaultSelected, false);
  assert.equal(sercaItem.existingModeKey, 'normal');

  // AdminBard Kazeros is synced; Solo is new
  const admGroup = view.memberGroups.find((g) => g.discordId === 'admin');
  assert.equal(admGroup.items.find((i) => i.raidKey === 'kazeros')?.status, 'synced');
  assert.equal(admGroup.items.find((i) => i.raidKey === 'serca' && i.modeKey === 'solo')?.status, 'new');
});

test('parseEncounterParticipants deduplicates and preserves local player', () => {
  const catalog = buildLocalSyncCatalog();
  const list = parseEncounterParticipants(
    '602:ArtistA,204:BardB,602:artista',
    'LocalChar',
    catalog.classesById,
  );
  assert.equal(list.length, 3);
  assert.equal(list.find((p) => p.charName === 'LocalChar')?.isLocalPlayer, true);
  assert.equal(list.find((p) => p.charName === 'ArtistA')?.className, 'Artist');
});

test('buildWeeklyEncounterSql handles optional columns cleanly without GROUP BY', () => {
  const sql = buildWeeklyEncounterSql({
    tableSql: '"encounter_preview"',
    bossSql: '"current_boss"',
    tsSql: '"fight_start"',
    diffSql: '"difficulty"',
    clearedSql: '"cleared"',
    charSql: '"local_player"',
    playersSql: '"players"',
    bossNames: ['Abyss Lord Kazeros', "Witch's Test"],
  });
  assert.ok(sql.includes('FROM "encounter_preview"'));
  assert.ok(sql.includes('AND "cleared" = 1'));
  assert.ok(sql.includes(`AND "current_boss" IN ('Abyss Lord Kazeros', 'Witch''s Test')`));
  assert.ok(sql.indexOf('IN (') < sql.indexOf('LIMIT'));
  assert.equal(sql.includes('GROUP BY'), false);

  const legacySql = buildWeeklyEncounterSql({
    tableSql: '"encounter"',
    bossSql: '"current_boss_name"',
    tsSql: '"last_combat_packet"',
  });
  assert.ok(legacySql.includes("'Normal' AS difficulty"));
  assert.equal(legacySql.includes('GROUP BY'), false);
});

test('localSync catalog resolves legacy DB difficulty shorthands', () => {
  assert.equal(normalizeLocalSyncDifficulty('HM'), 'hard');
  assert.equal(normalizeLocalSyncDifficulty('NM'), 'normal');
  assert.equal(normalizeLocalSyncDifficulty('TF'), 'nightmare');
  assert.equal(normalizeLocalSyncDifficulty('The First'), 'nightmare');
});

test('buildLocalSyncSnapshot keeps accountKey aligned when an earlier duplicate-named account is empty', () => {
  const docs = [
    {
      discordId: 'u-dup',
      weeklyResetKey: RESET_KEY,
      discordDisplayName: 'DupUser',
      accounts: [
        { accountName: 'Main', characters: [] },
        {
          accountName: 'Main',
          characters: [
            {
              id: 'c-real',
              name: 'RealChar',
              class: 'Bard',
              itemLevel: 1750,
              assignedRaids: {},
            },
          ],
        },
      ],
    },
  ];
  const snapshot = buildLocalSyncSnapshot(docs, { now: NOW });
  assert.equal(snapshot.data.members[0].accounts.length, 1);
  assert.equal(snapshot.data.members[0].accounts[0].accountKey, 'name:main#1');
});

test('applyAdminLocalSyncBatch orders oldest-first, guards completed raids in batch, and prevents gate regression', () => {
  const freshClearTs = WEEK_START_MS + 1000;
  const userDoc = {
    discordId: 'u-safe',
    weeklyResetKey: RESET_KEY,
    accounts: [
      {
        accountName: 'Main',
        characters: [
          {
            id: 'c-1',
            name: 'CharOne',
            class: 'Bard',
            itemLevel: 1750,
            assignedRaids: {
              kazeros: {
                modeKey: 'hard',
                G1: { difficulty: 'Hard', completedDate: null },
                G2: { difficulty: 'Hard', completedDate: freshClearTs },
              },
              serca: {
                modeKey: 'normal',
                G1: { difficulty: 'Normal', completedDate: null },
                G2: { difficulty: 'Normal', completedDate: null },
              },
            },
          },
        ],
      },
    ],
  };

  const outcome = applyAdminLocalSyncBatch(
    userDoc,
    [
      // Sending G1 when G2 is already cleared -> must NOT wipe G2!
      {
        clientKey: 'k-kaz-g1',
        discordId: 'u-safe',
        accountName: 'Main',
        characterId: 'c-1',
        characterName: 'CharOne',
        raidKey: 'kazeros',
        modeKey: 'hard',
        gate: 'G1',
        clearedAt: freshClearTs + 1000,
      },
      // Two modes for serca: older G1 Hard, newer G2 Normal
      {
        clientKey: 'k-serca-hard',
        discordId: 'u-safe',
        accountName: 'Main',
        characterId: 'c-1',
        characterName: 'CharOne',
        raidKey: 'serca',
        modeKey: 'hard',
        gate: 'G1',
        clearedAt: freshClearTs + 2000,
      },
      {
        clientKey: 'k-serca-normal',
        discordId: 'u-safe',
        accountName: 'Main',
        characterId: 'c-1',
        characterName: 'CharOne',
        raidKey: 'serca',
        modeKey: 'normal',
        gate: 'G2',
        clearedAt: freshClearTs + 5000,
        allowModeOverwrite: true,
      },
    ],
    { expectedResetKey: RESET_KEY, now: NOW },
  );

  assert.equal(outcome.ok, true);
  assert.ok(userDoc.accounts[0].characters[0].assignedRaids.kazeros.G1.completedDate > 0);
  assert.ok(userDoc.accounts[0].characters[0].assignedRaids.kazeros.G2.completedDate > 0);
  assert.equal(userDoc.accounts[0].characters[0].assignedRaids.serca.modeKey, 'normal');
  assert.ok(userDoc.accounts[0].characters[0].assignedRaids.serca.G2.completedDate > 0);
});

test('diffEngine handles split-gate dual modes and duplicate character names across members', () => {
  const catalog = buildLocalSyncCatalog();
  const t1 = WEEK_START_MS + 10_000;
  const t2 = WEEK_START_MS + 20_000;

  const docs = [
    {
      discordId: 'm-1',
      weeklyResetKey: RESET_KEY,
      discordDisplayName: 'OwnerA',
      accounts: [
        {
          accountName: 'RosterA',
          characters: [
            { id: 'ca', name: 'SharedName', class: 'Bard', itemLevel: 1750, assignedRaids: {} },
          ],
        },
      ],
    },
    {
      discordId: 'm-2',
      weeklyResetKey: RESET_KEY,
      discordDisplayName: 'OwnerB',
      accounts: [
        {
          accountName: 'RosterB',
          characters: [
            { id: 'cb', name: 'SharedName', class: 'Bard', itemLevel: 1750, assignedRaids: {} },
            { id: 'cs', name: 'SplitChar', class: 'Sorceress', itemLevel: 1750, assignedRaids: {} },
          ],
        },
      ],
    },
  ];

  const snapshot = buildLocalSyncSnapshot(docs, { now: NOW });
  const rawRows = [
    ['Abyss Lord Kazeros', 'Hard', 1, 'SharedName', t1, '204:SharedName'],
    ['Abyss Lord Kazeros', 'Hard', 1, 'SplitChar', t1, '205:SplitChar'],
    ['Archdemon Kazeros', 'Normal', 1, 'SplitChar', t2, '205:SplitChar'],
  ];

  const view = computeAdminLocalSyncView({
    rawRows,
    snapshot: snapshot.data,
    catalog,
    weekStartMs: WEEK_START_MS,
  });

  // Both owners matched with duplicateNameWarning and defaultSelected=false
  const sharedA = view.memberGroups
    .find((g) => g.discordId === 'm-1')
    .items.find((i) => i.characterName === 'SharedName');
  const sharedB = view.memberGroups
    .find((g) => g.discordId === 'm-2')
    .items.find((i) => i.characterName === 'SharedName');
  assert.equal(sharedA.duplicateNameWarning, true);
  assert.equal(sharedA.defaultSelected, false);
  assert.equal(sharedB.duplicateNameWarning, true);
  assert.equal(sharedB.defaultSelected, false);

  // SplitChar has only the winning mode (Normal G2) auto-selected
  const splitItems = view.memberGroups
    .find((g) => g.discordId === 'm-2')
    .items.filter((i) => i.characterName === 'SplitChar');
  const win = splitItems.find((i) => i.modeKey === 'normal');
  const lose = splitItems.find((i) => i.modeKey === 'hard');
  assert.equal(win.defaultSelected, true);
  assert.equal(lose.defaultSelected, false);
  assert.equal(lose.supersededByModeLabel, 'Normal');
});

test('diffEngine holds defaultSelected until final gate is cleared for auto-check and Auto-Sync', () => {
  const catalog = buildLocalSyncCatalog();
  const clearG1 = WEEK_START_MS + 10_000;
  const clearG2 = WEEK_START_MS + 20_000;

  const snapshot = {
    catalog,
    members: [
      {
        discordId: 'm-gate',
        displayName: 'GateTester',
        username: 'gatetester',
        isManager: false,
        accounts: [
          {
            accountKey: 'm-gate:0',
            accountName: 'Main',
            characters: [
              {
                id: 'c-1',
                name: 'OnlyG1',
                classId: 'bard',
                className: 'Bard',
                itemLevel: 1790,
                assignedRaids: {
                  belgardin: { modeKey: 'nightmare', gates: {} },
                },
              },
            ],
          },
        ],
      },
    ],
  };

  // G1 only on a 2-gate raid -> status=new, isFullClear=false, defaultSelected=false
  const g1View = computeAdminLocalSyncView({
    rawRows: [
      ['Belgardin, Arbiter of Death', 'Nightmare', 1, 'OnlyG1', clearG1, '204:OnlyG1'],
    ],
    snapshot,
    catalog,
    weekStartMs: WEEK_START_MS,
  });
  const g1Item = g1View.memberGroups[0].items[0];
  assert.equal(g1Item.status, 'new');
  assert.equal(g1Item.isFullClear, false);
  assert.equal(g1Item.totalGates, 2);
  assert.equal(g1Item.defaultSelected, false);
  assert.deepEqual(g1Item.gates, ['G1']);
  assert.equal(g1View.encounters[0].participants[0].isFullClear, false);

  // Once G2 is cleared too -> aggregates to full clear and enables defaultSelected=true
  const fullView = computeAdminLocalSyncView({
    rawRows: [
      ['Belgardin, Arbiter of Death', 'Nightmare', 1, 'OnlyG1', clearG1, '204:OnlyG1'],
      ['Phaetus An Kragma', 'Nightmare', 1, 'OnlyG1', clearG2, '204:OnlyG1'],
    ],
    snapshot,
    catalog,
    weekStartMs: WEEK_START_MS,
  });
  const fullItem = fullView.memberGroups[0].items[0];
  assert.equal(fullItem.status, 'new');
  assert.equal(fullItem.isFullClear, true);
  assert.equal(fullItem.totalGates, 2);
  assert.equal(fullItem.defaultSelected, true);
  assert.deepEqual(fullItem.gates, ['G1', 'G2']);
});

test('applyAdminLocalSyncBatch stamps lastLocalSyncAt only for localSyncEnabled members when clears apply and clears sync_stale', async () => {
  const staleTs = NOW.getTime() - 26 * 24 * 60 * 60 * 1000;
  const makeLocalDoc = (overrides = {}) => ({
    _id: 'doc-local-1',
    __v: 2,
    discordId: 'u-local',
    weeklyResetKey: RESET_KEY,
    localSyncEnabled: true,
    autoManageEnabled: false,
    lastLocalSyncAt: staleTs,
    lastLocalSyncToken: 'KEEP_TOKEN',
    accounts: [
      {
        accountName: 'Main',
        lastRefreshedAt: NOW.getTime() - 60_000,
        characters: [
          {
            id: 'c-1',
            name: 'DuMain',
            class: 'Bard',
            itemLevel: 1780,
            assignedRaids: {
              kazeros: {
                modeKey: 'hard',
                G1: { difficulty: 'Hard', completedDate: null },
                G2: { difficulty: 'Hard', completedDate: null },
              },
            },
          },
        ],
      },
    ],
    ...overrides,
  });

  // 1. Before apply, Sync Health flags sync_stale (> 72h)
  const stored = makeLocalDoc();
  const beforeDto = toSyncHealthMemberDTO(stored, { now: NOW, targetResetKey: RESET_KEY });
  assert.equal(beforeDto.healthStatus, 'warning');
  assert.ok(beforeDto.issues.some((i) => i.code === 'sync_stale'));

  // 2. Apply clear through mutateUserWithOptimisticLock -> stamps lastLocalSyncAt & preserves token
  const collection = {
    async findOne() {
      return structuredClone(stored);
    },
    async updateOne(filter, update) {
      assert.equal(filter._id, stored._id);
      assert.equal(filter.__v, stored.__v);
      assert.equal(update.$set.lastLocalSyncAt, NOW.getTime());
      assert.equal(Object.hasOwn(update.$set, 'lastLocalSyncToken'), false);
      Object.assign(stored, update.$set);
      stored.__v += update.$inc.__v;
      return { acknowledged: true, matchedCount: 1, modifiedCount: 1 };
    },
  };

  const applyOutcome = await mutateUserWithOptimisticLock({
    collection,
    discordId: 'u-local',
    now: NOW,
    mutateFn: (doc, { nowDate }) =>
      applyAdminLocalSyncBatch(
        doc,
        [
          {
            clientKey: 'k-1',
            discordId: 'u-local',
            accountName: 'Main',
            characterId: 'c-1',
            characterName: 'DuMain',
            raidKey: 'kazeros',
            modeKey: 'hard',
            gate: 'G2',
          },
        ],
        { expectedResetKey: RESET_KEY, now: nowDate },
      ),
  });

  assert.equal(applyOutcome.ok, true);
  assert.equal(applyOutcome.saved, true);
  assert.equal(stored.lastLocalSyncAt, NOW.getTime());
  assert.equal(stored.lastLocalSyncToken, 'KEEP_TOKEN');
  assert.equal(applyOutcome.userDoc.lastLocalSyncAt, NOW.getTime());

  // After apply, Sync Health clears sync_stale and reports healthy
  const afterDto = toSyncHealthMemberDTO(stored, { now: NOW, targetResetKey: RESET_KEY });
  assert.equal(afterDto.healthStatus, 'healthy');
  assert.equal(afterDto.lastLocalSyncAt, NOW.getTime());
  assert.equal(afterDto.issues.some((i) => i.code === 'sync_stale'), false);

  // 3. Re-applying already synced clear -> changed=false, no extraSet, timestamp untouched
  const later = new Date(NOW.getTime() + 60_000);
  const noopOutcome = applyAdminLocalSyncBatch(
    stored,
    [
      {
        clientKey: 'k-2',
        discordId: 'u-local',
        accountName: 'Main',
        characterId: 'c-1',
        characterName: 'DuMain',
        raidKey: 'kazeros',
        modeKey: 'hard',
        gate: 'G2',
      },
    ],
    { expectedResetKey: RESET_KEY, now: later },
  );
  assert.equal(noopOutcome.ok, true);
  assert.equal(noopOutcome.changed, false);
  assert.equal(noopOutcome.extraSet, undefined);
  assert.equal(stored.lastLocalSyncAt, NOW.getTime());

  // 4. Member in Bible Auto mode (localSyncEnabled: false) -> lastLocalSyncAt is NOT stamped
  const autoDoc = makeLocalDoc({
    discordId: 'u-auto',
    localSyncEnabled: false,
    autoManageEnabled: true,
    lastLocalSyncAt: staleTs,
  });
  const autoOutcome = applyAdminLocalSyncBatch(
    autoDoc,
    [
      {
        clientKey: 'k-3',
        discordId: 'u-auto',
        accountName: 'Main',
        characterId: 'c-1',
        characterName: 'DuMain',
        raidKey: 'kazeros',
        modeKey: 'hard',
        gate: 'G2',
      },
    ],
    { expectedResetKey: RESET_KEY, now: NOW },
  );
  assert.equal(autoOutcome.ok, true);
  assert.equal(autoOutcome.changed, true);
  assert.equal(autoOutcome.extraSet, undefined);
  assert.equal(autoDoc.lastLocalSyncAt, staleTs);

  // 5. Monotonic guard: never moves lastLocalSyncAt backward if existing timestamp is newer
  const futureTs = NOW.getTime() + 30_000;
  const newerDoc = makeLocalDoc({ lastLocalSyncAt: futureTs });
  const newerOutcome = applyAdminLocalSyncBatch(
    newerDoc,
    [
      {
        clientKey: 'k-4',
        discordId: 'u-local',
        accountName: 'Main',
        characterId: 'c-1',
        characterName: 'DuMain',
        raidKey: 'kazeros',
        modeKey: 'hard',
        gate: 'G2',
      },
    ],
    { expectedResetKey: RESET_KEY, now: NOW },
  );
  assert.equal(newerOutcome.ok, true);
  assert.equal(newerOutcome.extraSet.lastLocalSyncAt, futureTs);
  assert.equal(newerDoc.lastLocalSyncAt, futureTs);
});
