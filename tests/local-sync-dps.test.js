import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLocalSyncCatalog } from '../functions/lib/localSync/catalog.js';
import {
  buildDefaultDpsListReason,
  buildPugDpsGroups,
  formatCombatPower,
  formatDpsNumber,
  resolveDpsClassId,
  resolveDpsRaidInfo,
  sortPugDpsGroups,
} from '../src/admin/features/local-sync/dpsEvaluator.js';
import {
  extractDpsCandidatesFromEncounter,
  hasEligibleDpsPreviewRow,
} from '../src/admin/features/local-sync/sqlite/dpsQuery.js';

test('hasEligibleDpsPreviewRow includes non-solo cleared raids and excludes solo/guardians', () => {
  const catalog = buildLocalSyncCatalog();
  assert.equal(hasEligibleDpsPreviewRow([['Veskal', 'Normal', 1]], catalog), false);
  assert.equal(hasEligibleDpsPreviewRow([['Abyss Lord Kazeros', 'Solo', 1]], catalog), false);
  assert.equal(hasEligibleDpsPreviewRow([['Abyss Lord Kazeros', 'Hard', 0]], catalog), false);
  assert.equal(hasEligibleDpsPreviewRow([['Abyss Lord Kazeros', 'Normal', 1]], catalog), true);
  assert.equal(hasEligibleDpsPreviewRow([['Brelshaza, Ember in the Ashes', 'Hard', 1]], catalog), false);
  assert.equal(hasEligibleDpsPreviewRow([['Witch of Agony, Serca', 'Hard', 1]], catalog), true);
  assert.equal(hasEligibleDpsPreviewRow([['Belgardin, Arbiter of Death', 'Nightmare', 1]], catalog), true);
});

test('extractDpsCandidatesFromEncounter filters supports, ambiguous specs, anonymous names, and invalid dps', () => {
  const extracted = extractDpsCandidatesFromEncounter({
    encounterId: 42,
    raidKey: 'kazeros',
    difficulty: 'hard',
    gate: 'G1',
    clearedAtMs: 5000,
    upstreamId: 'AbCd123',
    entities: [
      { name: 'MainDps', classIdNum: 612, className: 'Dimensionalist', spec: 'Time Wielder', dps: 791700000, ndps: 285500000, combatPower: 4128.4, gearScore: 1750.2 },
      { name: 'DpsValk', classIdNum: 113, className: 'Valkyrie', spec: 'Shining Knight', dps: 510000000, ndps: 220000000, combatPower: 4300, gearScore: 1752 },
      { name: 'SupValk', classIdNum: 113, className: 'Valkyrie', spec: 'Liberator', dps: 12000000, ndps: 10000000 },
      { name: 'UnknownBard', classIdNum: 204, className: 'Bard', spec: 'Unknown', dps: 15000000, ndps: 12000000 },
      { name: 'Hidden#1234', classIdNum: 102, className: 'Berserker', spec: 'Mayhem', dps: 600000000, ndps: 250000000 },
      { name: 'ZeroDps', classIdNum: 102, className: 'Berserker', spec: 'Mayhem', dps: 0, ndps: 0 },
      { name: 'NoNdpsDps', classIdNum: 403, className: 'Shadowhunter', spec: 'Demonic Impulse', dps: 450000000, ndps: null, combatPower: 0, gearScore: 1740 },
    ],
  });

  assert.equal(extracted.length, 3);
  assert.deepEqual(
    extracted.map((c) => c.player.name),
    ['MainDps', 'DpsValk', 'NoNdpsDps'],
  );
  assert.equal(extracted[0].logsUrl, 'https://lostark.bible/logs/AbCd123');
  assert.equal(extracted[0].player.combatPower, 4128);
  assert.equal(extracted[0].player.itemLevel, 1750);
  assert.equal(extracted[0].player.ndps, 285500000);
  assert.equal(extracted[2].player.ndps, null);

  // Solo encounters always return empty
  assert.deepEqual(
    extractDpsCandidatesFromEncounter({
      encounterId: 43,
      raidKey: 'kazeros',
      difficulty: 'solo',
      gate: 'G1',
      clearedAtMs: 6000,
      entities: [{ name: 'SoloDps', className: 'Slayer', spec: 'Predator', dps: 500000000, ndps: 300000000 }],
    }),
    [],
  );
});

test('resolveDpsClassId, formatDpsNumber, formatCombatPower, and resolveDpsRaidInfo handle edge cases', () => {
  assert.equal(resolveDpsClassId('Dimensionalist', 612), 'dimension_master');
  assert.equal(resolveDpsClassId('Dimensionalist', 0), 'dimension_master');
  assert.equal(resolveDpsClassId('Shadowhunter', 0), 'demonic');
  assert.equal(resolveDpsClassId('Shadow Hunter', 0), 'demonic');
  assert.equal(resolveDpsClassId('Guardianknight', 702), 'dragon_knight');
  assert.equal(resolveDpsClassId('Guardian Knight', 0), 'dragon_knight');
  assert.equal(resolveDpsClassId('UnknownClass', 0), '');

  assert.equal(formatDpsNumber(1_602_242_244), '1.60B');
  assert.equal(formatDpsNumber(320_900_000), '320.9M');
  assert.equal(formatDpsNumber(850_400), '850K');
  assert.equal(formatDpsNumber(null), '—');
  assert.equal(formatDpsNumber(0), '—');

  assert.equal(formatCombatPower(5697.4), '5,697');
  assert.equal(formatCombatPower(0), '');

  const catalog = buildLocalSyncCatalog();
  assert.equal(resolveDpsRaidInfo('kazeros', 'hard', catalog)?.label, 'Kazeros Hard');
  assert.equal(resolveDpsRaidInfo('armoche', 'hard', catalog), null);
  assert.equal(resolveDpsRaidInfo('kazeros', 'nightmare', catalog), null);
  assert.equal(resolveDpsRaidInfo('kazeros', 'toString', catalog), null);
  assert.equal(resolveDpsRaidInfo('horizon', 'normal', catalog)?.label, 'Horizon Lv1');
  assert.equal(resolveDpsRaidInfo('kazeros', 'solo', catalog), null);
});

test('buildPugDpsGroups strips guild members, groups gates, sorts by nDPS, and generates Artist reasons', () => {
  const catalog = buildLocalSyncCatalog();
  const snapshot = {
    catalog,
    members: [
      {
        accounts: [{ characters: [{ name: 'GuildBlade' }] }],
      },
    ],
  };

  const candidates = [
    // Guild member -> stripped
    {
      encounterId: 1,
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G1',
      clearedAtMs: 1000,
      player: { name: 'GuildBlade', classIdNum: 402, className: 'Deathblade', spec: 'Surge', dps: 800_000_000, ndps: 350_000_000, combatPower: 6000, itemLevel: 1780 },
    },
    // PUG 1: G1 + G2 (plus an older duplicate G1 that must be ignored)
    {
      encounterId: 10,
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G1',
      clearedAtMs: 1000,
      logsUrl: 'https://lostark.bible/logs/OldG100',
      player: { name: 'CarrySorc', classIdNum: 205, className: 'Sorceress', spec: 'Reflux', dps: 500_000_000, ndps: 200_000_000, combatPower: 4700, itemLevel: 1750 },
    },
    {
      encounterId: 11,
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G1',
      clearedAtMs: 2000,
      logsUrl: 'https://lostark.bible/logs/NewG100',
      player: { name: 'CarrySorc', classIdNum: 205, className: 'Sorceress', spec: 'Reflux', dps: 640_000_000, ndps: 300_000_000, combatPower: 4710, itemLevel: 1750 },
    },
    {
      encounterId: 12,
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G2',
      clearedAtMs: 3000,
      logsUrl: 'https://lostark.bible/logs/NewG200',
      player: { name: 'CarrySorc', classIdNum: 205, className: 'Sorceress', spec: 'Reflux', dps: 760_000_000, ndps: 340_000_000, combatPower: 4710, itemLevel: 1750 },
    },
    // PUG 2: G1 only, lower nDPS, already listed
    {
      encounterId: 13,
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G1',
      clearedAtMs: 4000,
      player: { name: 'WeakGun', classIdNum: 104, className: 'Gunlancer', spec: 'Lone Knight', dps: 400_000_000, ndps: 150_000_000, combatPower: 3900, itemLevel: 1750 },
    },
    // PUG 3: missing nDPS (null)
    {
      encounterId: 14,
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G1',
      clearedAtMs: 5000,
      player: { name: 'LegacyDps', classIdNum: 305, className: 'Glaivier', spec: 'Control', dps: 520_000_000, ndps: null, combatPower: 4100, itemLevel: 1750 },
    },
  ];

  const result = buildPugDpsGroups({
    candidates,
    snapshot,
    existingByName: {
      weakgun: { status: 'watch', isTrusted: false, listTypes: ['watch'], matchedEntryName: 'WeakGun', matchedByAlt: false },
    },
  });

  assert.equal(result.summary.skippedGuildCount, 1);
  assert.equal(result.summary.total, 3);
  assert.equal(result.summary.unlisted, 2);
  assert.equal(result.summary.listed, 1);
  assert.equal(result.summary.fullClear, 1);
  assert.equal(result.summary.partial, 2);

  const sorc = result.groups.find((g) => g.playerName === 'CarrySorc');
  assert.equal(sorc.gates.length, 2);
  assert.equal(sorc.gates[0].logsUrl, 'https://lostark.bible/logs/NewG100');
  assert.equal(sorc.avgDps, 700_000_000);
  assert.equal(sorc.avgNdps, 320_000_000);
  assert.equal(sorc.isFullClear, true);

  // Sorting: null nDPS must stay at the bottom for both ndps_desc and ndps_asc
  const desc = sortPugDpsGroups(result.groups, 'ndps_desc').map((g) => g.playerName);
  assert.deepEqual(desc, ['CarrySorc', 'WeakGun', 'LegacyDps']);

  const asc = sortPugDpsGroups(result.groups, 'ndps_asc').map((g) => g.playerName);
  assert.deepEqual(asc, ['WeakGun', 'CarrySorc', 'LegacyDps']);

  const wlReason = buildDefaultDpsListReason(sorc, 'white', { index: 0 });
  assert.doesNotMatch(wlReason, /Local log/i);
  assert.ok(wlReason.length > 10);

  const blReason = buildDefaultDpsListReason(sorc, 'black', { index: 0 });
  assert.doesNotMatch(blReason, /Local log/i);
  assert.ok(blReason.length > 10);
});
