import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BARD_Z1_BUFF_IDS,
  BARD_Z2_BUFF_IDS,
  buildDpsRowFromDamageStats,
  classifyPartyMemberRole,
  countSupportDeaths,
} from '../src/admin/features/local-sync/supportBuffShared.js';
import {
  buildDefaultSupportListReason,
  buildManualBlacklistConfig,
  buildManualWhitelistConfig,
  buildPugSupportGroups,
  evaluateBlacklistCandidate,
  evaluateSupportCandidate,
  lowBuffKeys,
} from '../src/admin/features/local-sync/supportEvaluator.js';
import {
  extractSupportCandidatesFromEncounter,
  hasEligibleSupportPreviewRow,
} from '../src/admin/features/local-sync/sqlite/supportBuffQuery.js';
import { buildLocalSyncCatalog } from '../functions/lib/localSync/catalog.js';
import { normalizeLookupNames } from '../functions/lib/loalogs/listManager.js';

function makeDpsRow(total, brand, atk, identity, bardZ = null) {
  return bardZ
    ? { totalDmg: total, brandDmg: brand, buffAtkDmg: atk, identityDmg: identity, bardZ }
    : { totalDmg: total, brandDmg: brand, buffAtkDmg: atk, identityDmg: identity };
}

function makeBardZ(denom, z1Bars, z2Bars) {
  return {
    effectiveDenom: denom,
    z1: { b1: z1Bars[0], b2: z1Bars[1], b3: z1Bars[2] },
    z2: { b1: z2Bars[0], b2: z2Bars[1], b3: z2Bars[2] },
  };
}

test('classifyPartyMemberRole distinguishes support, DPS, and ambiguous specs across all 4 support classes', () => {
  assert.deepEqual(classifyPartyMemberRole('Bard', 'Desperate Salvation'), {
    role: 'support',
    canonicalClass: 'Bard',
  });
  assert.deepEqual(classifyPartyMemberRole('Paladin', 'Blessed Aura'), {
    role: 'support',
    canonicalClass: 'Paladin',
  });
  assert.deepEqual(classifyPartyMemberRole('Artist', 'Full Bloom'), {
    role: 'support',
    canonicalClass: 'Artist',
  });
  assert.deepEqual(classifyPartyMemberRole('Valkyrie', 'Liberator'), {
    role: 'support',
    canonicalClass: 'Valkyrie',
  });

  // DPS specs on support classes
  assert.deepEqual(classifyPartyMemberRole('Valkyrie', 'Shining Knight'), { role: 'dps' });
  assert.deepEqual(classifyPartyMemberRole('Paladin', 'Judgment'), { role: 'dps' });
  assert.deepEqual(classifyPartyMemberRole('Bard', 'True Courage'), { role: 'dps' });
  assert.deepEqual(classifyPartyMemberRole('Artist', 'Recurrence'), { role: 'dps' });

  // Fail closed on unknown or empty spec
  assert.deepEqual(classifyPartyMemberRole('Valkyrie', 'Unknown'), { role: 'ambiguous' });
  assert.deepEqual(classifyPartyMemberRole('Bard', ''), { role: 'ambiguous' });

  // Regular DPS class
  assert.deepEqual(classifyPartyMemberRole('Deathblade', 'Surge'), { role: 'dps' });
});

test('buildDpsRowFromDamageStats excludes hyper awakening and special skills without double subtraction', () => {
  const damageStats = {
    damageDealt: 1000,
    hyperAwakeningDamage: 100,
    debuffedBySupport: 810,
    buffedBySupport: 720,
    buffedByIdentity: 540,
    buffedBy: {
      [BARD_Z1_BUFF_IDS[0]]: 0,
      [BARD_Z1_BUFF_IDS[1]]: 100,
      [BARD_Z1_BUFF_IDS[2]]: 400,
      [BARD_Z2_BUFF_IDS[0]]: 0,
      [BARD_Z2_BUFF_IDS[1]]: 200,
      [BARD_Z2_BUFF_IDS[2]]: 300,
    },
  };
  const skills = {
    1: { totalDamage: 500, special: false },
    2: { totalDamage: 100, special: true, isHyperAwakening: true }, // must NOT subtract twice
    3: { totalDamage: 100, special: true, isHyperAwakening: false }, // subtract once
  };
  // denom = 1000 - 100 (HA) - 100 (special) = 800; debuffedBySupport=810 exceeds tolerance -> null
  const overflowed = buildDpsRowFromDamageStats(damageStats, skills, { includeBardZ: true });
  assert.equal(overflowed, null);

  const valid = buildDpsRowFromDamageStats(
    { ...damageStats, debuffedBySupport: 790 },
    skills,
    { includeBardZ: true },
  );
  assert.deepEqual(valid, {
    totalDmg: 800,
    brandDmg: 790,
    buffAtkDmg: 720,
    identityDmg: 540,
    bardZ: {
      effectiveDenom: 800,
      z1: { b1: 0, b2: 100, b3: 400 },
      z2: { b1: 0, b2: 200, b3: 300 },
    },
  });

  // Fail closed when skills is missing
  assert.equal(buildDpsRowFromDamageStats(damageStats, null), null);
});

test('countSupportDeaths subtracts shared wipe death within 5s window but keeps solo deaths', () => {
  const sharedPlayers = [
    { name: 'Sup', deaths: 2, deathTime: 100_000 },
    { name: 'Dps1', deaths: 1, deathTime: 101_000 },
    { name: 'Dps2', deaths: 1, deathTime: 102_500 },
    { name: 'Dps3', deaths: 0, deathTime: 0 },
  ];
  assert.equal(countSupportDeaths(sharedPlayers, 'Sup'), 1);

  const soloPlayers = [
    { name: 'Sup', deaths: 1, deathTime: 50_000 },
    { name: 'Dps1', deaths: 1, deathTime: 120_000 },
    { name: 'Dps2', deaths: 1, deathTime: 121_000 },
    { name: 'Dps3', deaths: 1, deathTime: 122_000 },
  ];
  assert.equal(countSupportDeaths(soloPlayers, 'Sup'), 1);
});

test('evaluateSupportCandidate enforces exact BigInt thresholds (no rounding up), Alt branch, and Near-Miss', () => {
  const wlCfg = buildManualWhitelistConfig({
    enabled: false,
    nearMissMarginTenths: 10,
    thresholds: {
      Paladin: { brand: 90, buffAtk: 90, identity: 60 },
      Bard: { brand: 90, buffAtk: 90, identity: 60, identityZ2: 60 },
    },
    altBranch: { enabled: true, brand: 90, buffAtk: 90, identity: 80, identityZ2: 80 },
  });

  // 8999 / 10000 = 89.99% MUST fail 90% primary (no round up) -> caught as Near-Miss
  const almost = evaluateSupportCandidate(
    {
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G1',
      support: { name: 'PalyOne', className: 'Paladin', spec: 'Blessed Aura' },
      dpsRows: [
        makeDpsRow(10000, 8999, 9500, 7000),
        makeDpsRow(10000, 8999, 9500, 7000),
        makeDpsRow(10000, 8999, 9500, 7000),
      ],
    },
    wlCfg,
  );
  assert.equal(almost.passed, false);
  assert.equal(almost.tier, 'near');
  assert.equal(almost.formatted.brand, '89.9%');

  // Exact pass
  const passed = evaluateSupportCandidate(
    {
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G2',
      support: { name: 'PalyOne', className: 'Paladin', spec: 'Blessed Aura' },
      dpsRows: [
        makeDpsRow(10000, 9200, 9100, 6500),
        makeDpsRow(10000, 9200, 9100, 6500),
        makeDpsRow(10000, 9200, 9100, 6500),
      ],
    },
    wlCfg,
  );
  assert.equal(passed.passed, true);
  assert.equal(passed.tier, 'pass');
  assert.equal(passed.matchedBranch, 'primary');

  // Bard Z2 under bar MUST NOT qualify as Near-Miss even if Brand/Atk/Z1 are great
  const bardBadZ2 = evaluateSupportCandidate(
    {
      raidKey: 'belgardin',
      difficulty: 'normal',
      gate: 'G1',
      support: { name: 'BardTwo', className: 'Bard', spec: 'Desperate Salvation' },
      dpsRows: [
        makeDpsRow(10000, 9600, 9500, 7000, makeBardZ(10000, [0, 0, 7000], [0, 0, 5000])),
        makeDpsRow(10000, 9600, 9500, 7000, makeBardZ(10000, [0, 0, 7000], [0, 0, 5000])),
        makeDpsRow(10000, 9600, 9500, 7000, makeBardZ(10000, [0, 0, 7000], [0, 0, 5000])),
      ],
    },
    wlCfg,
  );
  assert.equal(bardBadZ2.passed, false);
  assert.equal(bardBadZ2.tier, 'fail');
});

test('evaluateBlacklistCandidate requires >=2 low buffs under BOTH plain and weighted averages', () => {
  const blCfg = buildManualBlacklistConfig({
    thresholds: {
      Paladin: { brand: 90, buffAtk: 90, identity: 50 },
      Bard: { brand: 90, buffAtk: 90, identity: 50, identityZ2: 50 },
    },
  });

  // One early-dead DPS drags unweighted average down, while weighted stays high -> MUST NOT flag
  const skewed = evaluateBlacklistCandidate(
    {
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G1',
      support: { name: 'GoodSup', className: 'Paladin', spec: 'Blessed Aura' },
      dpsRows: [
        makeDpsRow(1000, 500, 500, 200),
        makeDpsRow(50000, 48000, 48000, 35000),
        makeDpsRow(50000, 48000, 48000, 35000),
      ],
    },
    blCfg,
  );
  assert.equal(skewed.ok, false);
  assert.equal(skewed.reason, 'not_low_enough');

  // Truly bad support under both plain and weighted -> flagged
  const bad = evaluateBlacklistCandidate(
    {
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G1',
      support: { name: 'BadSup', className: 'Paladin', spec: 'Blessed Aura', deaths: 2 },
      dpsRows: [
        makeDpsRow(10000, 8000, 8200, 4000),
        makeDpsRow(10000, 8100, 8300, 4100),
        makeDpsRow(10000, 7900, 8000, 3900),
      ],
    },
    blCfg,
  );
  assert.equal(bad.ok, true);
  assert.equal(bad.deaths, 2);

  // Bard identity is only low when BOTH Z1 and Z2 are under bar
  assert.deepEqual(
    lowBuffKeys({
      brandTenths: 920,
      buffAtkTenths: 850,
      identityTenths: 450,
      identityZ2Tenths: 550,
      thresholdsTenths: { brand: 900, buffAtk: 900, identity: 500, identityZ2: 500 },
    }),
    ['buffAtk'],
  );
});

test('buildPugSupportGroups strips guild members, groups G1+G2, handles partial gate, and attaches list lookup', () => {
  const snapshot = {
    members: [
      {
        accounts: [
          {
            characters: [{ name: 'GuildPaladin' }],
          },
        ],
      },
    ],
  };
  const goodRows = [
    makeDpsRow(10000, 9600, 9600, 7000),
    makeDpsRow(10000, 9600, 9600, 7000),
    makeDpsRow(10000, 9600, 9600, 7000),
  ];
  const candidates = [
    // Guild member -> stripped
    {
      encounterId: 1,
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G1',
      clearedAtMs: 1000,
      support: { name: 'GuildPaladin', className: 'Paladin', spec: 'Blessed Aura', itemLevel: 1750 },
      dpsRows: goodRows,
    },
    // PUG full clear G1+G2 -> Whitelist actionable
    {
      encounterId: 1,
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G1',
      clearedAtMs: 1000,
      logsUrl: 'https://lostark.bible/logs/AbCdEf1',
      support: { name: 'PugStar', className: 'Paladin', spec: 'Blessed Aura', itemLevel: 1760 },
      dpsRows: goodRows,
    },
    {
      encounterId: 2,
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G2',
      clearedAtMs: 2000,
      logsUrl: 'https://lostark.bible/logs/AbCdEf2',
      support: { name: 'PugStar', className: 'Paladin', spec: 'Blessed Aura', itemLevel: 1760 },
      dpsRows: goodRows,
    },
    // PUG only G1 -> partial
    {
      encounterId: 3,
      raidKey: 'serca',
      difficulty: 'hard',
      gate: 'G1',
      clearedAtMs: 3000,
      support: { name: 'OnlyG1', className: 'Artist', spec: 'Full Bloom', itemLevel: 1750 },
      dpsRows: goodRows,
    },
    // PUG already listed
    {
      encounterId: 4,
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G1',
      clearedAtMs: 4000,
      support: { name: 'KnownPug', className: 'Valkyrie', spec: 'Liberator', itemLevel: 1755 },
      dpsRows: goodRows,
    },
    {
      encounterId: 5,
      raidKey: 'kazeros',
      difficulty: 'hard',
      gate: 'G2',
      clearedAtMs: 5000,
      support: { name: 'KnownPug', className: 'Valkyrie', spec: 'Liberator', itemLevel: 1755 },
      dpsRows: goodRows,
    },
  ];

  const result = buildPugSupportGroups({
    candidates,
    snapshot,
    existingByName: {
      knownpug: { status: 'white', isTrusted: false, listTypes: ['white'], matchedEntryName: 'KnownPug', matchedByAlt: false },
    },
  });

  assert.equal(result.summary.skippedGuildCount, 1);
  assert.equal(result.summary.total, 3);
  assert.equal(result.summary.actionable, 1);
  assert.equal(result.summary.whitelist, 2);
  assert.equal(result.summary.partial, 1);
  assert.equal(result.summary.listed, 1);

  const star = result.groups.find((g) => g.supportName === 'PugStar');
  assert.equal(star.verdict, 'whitelist');
  assert.equal(star.isActionable, true);
  assert.equal(star.gates.length, 2);

  const wlReason = buildDefaultSupportListReason(star, 'white', { index: 0 });
  assert.equal(wlReason, 'Artist soi log thấy buff phủ đều tăm tắp luôn~');
  assert.doesNotMatch(wlReason, /Local log/i);
  assert.doesNotMatch(wlReason, /96\.0%/);

  const watchReason = buildDefaultSupportListReason(star, 'watch', { index: 0 });
  assert.equal(watchReason, 'Artist đánh dấu lại để theo dõi thêm vài trận nữa nha~');

  const blReason = buildDefaultSupportListReason(star, 'black', { index: 0 });
  assert.equal(blReason, 'Artist soi log thấy buff thấp ở mọi gate');
  assert.doesNotMatch(blReason, /Local log/i);

  const nearGroup = {
    verdict: 'near',
    gates: [
      {
        gate: 'G1',
        metrics: { brandTenths: 946, buffAtkTenths: 958, identityTenths: 662 },
        wlThresholdsTenths: { brand: 950, buffAtk: 950, identity: 650 },
      },
    ],
  };
  const nearReason = buildDefaultSupportListReason(nearGroup, 'white', { index: 0 });
  assert.equal(nearReason, 'Artist soi log thấy hụt đúng một tẹo thôi nè: G1 Brand (-0.4pt)~');
  assert.doesNotMatch(nearReason, /Local log/i);

  const partial = result.groups.find((g) => g.supportName === 'OnlyG1');
  assert.equal(partial.verdict, 'partial');
  assert.equal(partial.partialHint, 'whitelist');
  assert.equal(partial.isActionable, false);
});

test('hasEligibleSupportPreviewRow and extractSupportCandidatesFromEncounter handle Valkyrie DPS vs Support cleanly', () => {
  const catalog = buildLocalSyncCatalog();
  assert.equal(
    hasEligibleSupportPreviewRow([['Veskal', 'Normal', 1]], catalog),
    false,
  );
  assert.equal(
    hasEligibleSupportPreviewRow([['Abyss Lord Kazeros', 'Hard', 1]], catalog),
    true,
  );
  assert.equal(
    hasEligibleSupportPreviewRow([['Belgardin, Arbiter of Death', 'Normal', 1]], catalog),
    true,
  );

  // Party with 1 Liberator Valkyrie (support) + 1 Shining Knight Valkyrie (DPS) + 2 DPS -> valid!
  const extracted = extractSupportCandidatesFromEncounter({
    encounterId: 99,
    raidKey: 'kazeros',
    difficulty: 'hard',
    gate: 'G1',
    clearedAtMs: 12345,
    upstreamId: 'Cc4ZB2Y',
    miscParsed: { partyInfo: { 0: ['SupValk', 'DpsValk', 'Dps1', 'Dps2'] } },
    entities: [
      { name: 'SupValk', className: 'Valkyrie', spec: 'Liberator', dps: 100, gearScore: 1752.4 },
      { name: 'DpsValk', className: 'Valkyrie', spec: 'Shining Knight', dps: 5000 },
      { name: 'Dps1', className: 'Slayer', spec: 'Predator', dps: 6000 },
      { name: 'Dps2', className: 'Destroyer', spec: 'Rage Hammer', dps: 5500 },
    ],
  });
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].support.name, 'SupValk');
  assert.equal(extracted[0].support.itemLevel, 1752);
  assert.equal(extracted[0].logsUrl, 'https://lostark.bible/logs/Cc4ZB2Y');
});

test('normalizeLookupNames trims, deduplicates case-insensitively, and caps at 100', () => {
  const list = normalizeLookupNames(['  Alice  ', 'ALICE', '', 123, ...Array.from({ length: 120 }, (_, i) => `P${i}`)]);
  assert.equal(list.length, 100);
  assert.equal(list[0].name, 'Alice');
  assert.equal(list[0].key, 'alice');
});
