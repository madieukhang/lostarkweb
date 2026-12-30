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
  assert.ok(catalog.bossToRaidGate.length >= 11);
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
              itemLevel: 1705,
              combatScore: '1200',
              isGoldEarner: false,
              assignedRaids: {
                armoche: {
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
  assert.equal(lowChar.itemLevel, 1705);
  assert.equal(lowChar.isGoldEarner, false);
  assert.equal(lowChar.assignedRaids.armoche.gates.G1.completedDate, null);
  assert.equal(lowChar.assignedRaids.armoche.gates.G2.completedDate, freshClearTs);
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
              armoche: {
                modeKey: 'hard',
                G1: { difficulty: 'Hard', completedDate: freshClearTs },
                G2: { difficulty: 'Hard', completedDate: freshClearTs },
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

  // Batch: new G1 process, conflict without overwrite, already_synced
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
        clientKey: 'k-armoche-synced',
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
    first.result.skipped.find((s) => s.raidKey === 'armoche')?.reason,
    'already_synced',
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
  });
  assert.ok(sql.includes('FROM "encounter_preview"'));
  assert.ok(sql.includes('AND "cleared" = 1'));
  assert.equal(sql.includes('GROUP BY'), false);

  const legacySql = buildWeeklyEncounterSql({
    tableSql: '"encounter"',
    bossSql: '"current_boss_name"',
    tsSql: '"last_combat_packet"',
  });
  assert.ok(legacySql.includes("'Normal' AS difficulty"));
  assert.equal(legacySql.includes('GROUP BY'), false);
});
