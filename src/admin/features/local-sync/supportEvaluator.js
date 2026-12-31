// Pure BigInt support evaluator & PUG Support grouper for Admin Local Log Sync.
// Mirrors lostarkbotcheckstatus/bot/services/whitelist-sup-auto/evaluator.js and lowBuffs.js.
// Free of JSX, DOM globals, and `@/` aliases so Node unit tests import it directly.

export const SUPPORT_CLASSES = Object.freeze(['Bard', 'Paladin', 'Artist', 'Valkyrie']);

export const DEFAULT_SUPPORT_THRESHOLDS = Object.freeze({
  brand: 90,
  buffAtk: 90,
  identity: 60,
});
export const DEFAULT_BARD_IDENTITY_Z2 = 60;

export const DEFAULT_ALT_BRANCH = Object.freeze({
  enabled: true,
  brand: 90,
  buffAtk: 90,
  identity: 80,
  identityZ2: 80,
});

export const DEFAULT_BLACKLIST_THRESHOLDS = Object.freeze({
  brand: 90,
  buffAtk: 90,
  identity: 50,
});

export const DEFAULT_NEAR_MISS_MARGIN_TENTHS = 10;

export const AGGREGATION_MODE = Object.freeze({
  UNWEIGHTED: 'unweighted',
  WEIGHTED: 'weighted',
});

export const DEFAULT_AGGREGATION_MODE = AGGREGATION_MODE.UNWEIGHTED;

const SUPPORT_CLASS_LOOKUP = new Map(
  SUPPORT_CLASSES.map((name) => [name.toLowerCase(), name]),
);

const ANONYMOUS_NAME_PATTERN = /#\d+\s*$/;

const KNOWN_DPS_SPECS = new Set([
  'shining knight',
  'judgment',
  'true courage',
  'recurrence',
]);

export const SUPPORT_SPECS_BY_CLASS = Object.freeze({
  Bard: Object.freeze(['Desperate Salvation']),
  Paladin: Object.freeze(['Blessed Aura']),
  Artist: Object.freeze(['Full Bloom']),
  Valkyrie: Object.freeze(['Liberator']),
});

const SUPPORT_SPEC_SETS = new Map(
  Object.entries(SUPPORT_SPECS_BY_CLASS).map(([className, specs]) => [
    className,
    new Set(specs.map((spec) => spec.toLowerCase())),
  ]),
);

// Weighted shortfall weights scaled by 40: Brand 25% (10), AP buff 42.5% (17),
// Identity 32.5% (13). With metric gaps in tenths of a percentage point,
// 10*hB + 17*hA + 13*hI equals 400 * shortfall, compared against 40 * marginTenths.
const SHORTFALL_WEIGHT_BRAND = 10;
const SHORTFALL_WEIGHT_ATK = 17;
const SHORTFALL_WEIGHT_IDENTITY = 13;
const SHORTFALL_SCALE_PER_TENTH = 40;

const MIN_LOW_BUFFS = 2;

const BUFF_PARTS = Object.freeze([
  ['brand', [['brandTenths', 'brand']]],
  ['buffAtk', [['buffAtkTenths', 'buffAtk']]],
  ['identity', [['identityTenths', 'identity'], ['identityZ2Tenths', 'identityZ2']]],
]);

export const ELIGIBLE_RAID_SPECS = Object.freeze([
  { raidKey: 'kazeros', difficulties: ['hard'], label: 'Kazeros Hard', gates: ['G1', 'G2'] },
  { raidKey: 'serca', difficulties: ['hard'], label: 'Serca Hard', gates: ['G1', 'G2'] },
  { raidKey: 'serca', difficulties: ['nightmare', 'nm'], label: 'Serca NM', gates: ['G1', 'G2'] },
  { raidKey: 'horizon', difficulties: ['nightmare', 'level 3', 'lv3', 'nm'], label: 'Horizon Lv3', gates: ['G1', 'G2'] },
  { raidKey: 'belgardin', difficulties: ['normal'], label: 'Belgardin Nor', gates: ['G1', 'G2'] },
  { raidKey: 'belgardin', difficulties: ['hard'], label: 'Belgardin Hard', gates: ['G1', 'G2'] },
  { raidKey: 'belgardin', difficulties: ['nightmare', 'nm'], label: 'Belgardin NM', gates: ['G1', 'G2'] },
]);

const ELIGIBLE_RAID_MAP = new Map();
for (const spec of ELIGIBLE_RAID_SPECS) {
  for (const difficulty of spec.difficulties) {
    ELIGIBLE_RAID_MAP.set(`${spec.raidKey}::${difficulty}`, spec);
  }
}

export function normalizeNameKey(name) {
  return String(name || '').trim().normalize('NFC').toLowerCase();
}

export function resolveEligibleRaid(raidKey, difficulty) {
  const rKey = String(raidKey || '').trim().toLowerCase();
  const dKey = String(difficulty || '').trim().toLowerCase();
  const spec = ELIGIBLE_RAID_MAP.get(`${rKey}::${dKey}`);
  return spec ? { raidKey: spec.raidKey, label: spec.label, gates: [...spec.gates] } : null;
}

export function normalizeSupportClassName(className) {
  return SUPPORT_CLASS_LOOKUP.get(String(className || '').trim().toLowerCase()) || null;
}

export function isRealCharacterName(name) {
  const trimmed = String(name || '').trim();
  if (!trimmed || trimmed.length > 32) return false;
  if (ANONYMOUS_NAME_PATTERN.test(trimmed)) return false;
  return true;
}

export function validateSupportSpec(support) {
  const className = normalizeSupportClassName(support?.className);
  if (!className) return { ok: false, reason: 'not_support_class' };

  const specKey = String(support?.spec || '').trim().toLowerCase();
  if (specKey && KNOWN_DPS_SPECS.has(specKey)) {
    return { ok: false, reason: 'dps_spec' };
  }
  if (specKey) {
    return SUPPORT_SPEC_SETS.get(className)?.has(specKey)
      ? { ok: true, className }
      : { ok: false, reason: 'support_spec_unconfirmed' };
  }
  if (support?.isSupportSpec === true) {
    return { ok: true, className };
  }
  return { ok: false, reason: 'support_spec_unconfirmed' };
}

export function isValidThresholdValue(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100;
}

function parseNonNegativeBigInt(value) {
  if (typeof value === 'bigint') return value >= 0n ? value : null;
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value) || value < 0) return null;
    return BigInt(value);
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+$/.test(trimmed)) return null;
    return BigInt(trimmed);
  }
  return null;
}

export function formatTenthsNumber(tenths) {
  const safe = Math.max(0, Math.trunc(Number(tenths) || 0));
  return `${Math.floor(safe / 10)}.${safe % 10}`;
}

export function formatTenthsPercent(tenths) {
  return `${formatTenthsNumber(tenths)}%`;
}

function parseDpsRow(row) {
  const totalDmg = parseNonNegativeBigInt(row?.totalDmg);
  const brandDmg = parseNonNegativeBigInt(row?.brandDmg);
  const buffAtkDmg = parseNonNegativeBigInt(row?.buffAtkDmg);
  const identityDmg = parseNonNegativeBigInt(row?.identityDmg);
  if (totalDmg === null || totalDmg <= 0n) return null;
  if (brandDmg === null || buffAtkDmg === null || identityDmg === null) return null;
  if (brandDmg > totalDmg || buffAtkDmg > totalDmg || identityDmg > totalDmg) return null;
  return { totalDmg, brand: brandDmg, buffAtk: buffAtkDmg, identity: identityDmg };
}

function evaluateMetricExact(rows, field, threshold, aggregationMode) {
  let num;
  let den;
  if (aggregationMode === AGGREGATION_MODE.WEIGHTED) {
    num = rows[0][field] + rows[1][field] + rows[2][field];
    den = rows[0].totalDmg + rows[1].totalDmg + rows[2].totalDmg;
  } else {
    const [r0, r1, r2] = rows;
    num = (r0[field] * r1.totalDmg * r2.totalDmg)
      + (r1[field] * r0.totalDmg * r2.totalDmg)
      + (r2[field] * r0.totalDmg * r1.totalDmg);
    den = 3n * r0.totalDmg * r1.totalDmg * r2.totalDmg;
  }
  const passed = 100n * num >= BigInt(threshold) * den;
  // Derive display tenths purely from integer math so float drift never rounds up.
  const tenths = Number((1000n * num) / den);
  return { passed, tenths };
}

export function evaluateSupportBuffs(
  dpsRows,
  thresholds,
  { aggregationMode = DEFAULT_AGGREGATION_MODE } = {},
) {
  if (!Array.isArray(dpsRows) || dpsRows.length !== 3) {
    return { ok: false, reason: 'invalid_party_size' };
  }
  if (
    !isValidThresholdValue(thresholds?.brand)
    || !isValidThresholdValue(thresholds?.buffAtk)
    || !isValidThresholdValue(thresholds?.identity)
  ) {
    return { ok: false, reason: 'invalid_thresholds' };
  }
  const parsed = dpsRows.map(parseDpsRow);
  if (parsed.some((row) => row === null)) {
    return { ok: false, reason: 'invalid_dps_damage' };
  }

  const brand = evaluateMetricExact(parsed, 'brand', thresholds.brand, aggregationMode);
  const buffAtk = evaluateMetricExact(parsed, 'buffAtk', thresholds.buffAtk, aggregationMode);
  const identity = evaluateMetricExact(parsed, 'identity', thresholds.identity, aggregationMode);

  return {
    ok: true,
    passed: brand.passed && buffAtk.passed && identity.passed,
    metrics: {
      brandTenths: brand.tenths,
      buffAtkTenths: buffAtk.tenths,
      identityTenths: identity.tenths,
    },
    formatted: {
      brand: formatTenthsPercent(brand.tenths),
      buffAtk: formatTenthsPercent(buffAtk.tenths),
      identity: formatTenthsPercent(identity.tenths),
    },
  };
}

function parseBardZGroup(group, denom) {
  const b1 = parseNonNegativeBigInt(group?.b1 ?? 0);
  const b2 = parseNonNegativeBigInt(group?.b2 ?? 0);
  const b3 = parseNonNegativeBigInt(group?.b3 ?? 0);
  if (b1 === null || b2 === null || b3 === null) return null;
  if (b1 + b2 + b3 > denom) return null;
  return { b1, b2, b3, weighted: b1 + (2n * b2) + (3n * b3) };
}

function parseBardZRow(row) {
  const bardZ = row?.bardZ;
  if (!bardZ || typeof bardZ !== 'object') return null;
  const denom = parseNonNegativeBigInt(bardZ.effectiveDenom);
  if (denom === null || denom <= 0n) return null;
  const z1 = parseBardZGroup(bardZ.z1, denom);
  const z2 = parseBardZGroup(bardZ.z2, denom);
  if (!z1 || !z2) return null;
  return { denom, z1, z2 };
}

function evaluateBardGroupEffective(rows, groupKey, threshold, aggregationMode) {
  let effNum;
  let effDen;
  if (aggregationMode === AGGREGATION_MODE.WEIGHTED) {
    effNum = rows[0][groupKey].weighted + rows[1][groupKey].weighted + rows[2][groupKey].weighted;
    effDen = 3n * (rows[0].denom + rows[1].denom + rows[2].denom);
  } else {
    const [r0, r1, r2] = rows;
    effNum = (r0[groupKey].weighted * r1.denom * r2.denom)
      + (r1[groupKey].weighted * r0.denom * r2.denom)
      + (r2[groupKey].weighted * r0.denom * r1.denom);
    effDen = 9n * r0.denom * r1.denom * r2.denom;
  }
  const passed = 100n * effNum >= BigInt(threshold) * effDen;
  const effTenths = Number((1000n * effNum) / effDen);
  return { passed, effTenths };
}

export function evaluateBardIdentityEffective(
  dpsRows,
  thresholds,
  { aggregationMode = DEFAULT_AGGREGATION_MODE } = {},
) {
  if (!Array.isArray(dpsRows) || dpsRows.length !== 3) {
    return { ok: false, reason: 'invalid_party_size' };
  }
  const z1Threshold = thresholds?.identity;
  const z2Threshold = thresholds?.identityZ2 ?? DEFAULT_BARD_IDENTITY_Z2;
  if (!isValidThresholdValue(z1Threshold) || !isValidThresholdValue(z2Threshold)) {
    return { ok: false, reason: 'invalid_thresholds' };
  }
  const parsed = dpsRows.map(parseBardZRow);
  if (parsed.some((row) => row === null)) {
    return { ok: false, reason: 'missing_bard_z_breakdown' };
  }

  const z1 = evaluateBardGroupEffective(parsed, 'z1', z1Threshold, aggregationMode);
  const z2 = evaluateBardGroupEffective(parsed, 'z2', z2Threshold, aggregationMode);

  return {
    ok: true,
    passed: z1.passed && z2.passed,
    z1,
    z2,
  };
}

function evaluateClassSupportBuffs(className, dpsRows, classThresholds, options) {
  if (className !== 'Bard') {
    return evaluateSupportBuffs(dpsRows, classThresholds, options);
  }

  const baseThresholds = {
    brand: classThresholds?.brand,
    buffAtk: classThresholds?.buffAtk,
    identity: 0,
  };
  const buffResult = evaluateSupportBuffs(dpsRows, baseThresholds, options);
  if (!buffResult.ok) return buffResult;

  const bardIdentity = evaluateBardIdentityEffective(dpsRows, classThresholds, options);
  if (!bardIdentity.ok) return bardIdentity;

  return {
    ok: true,
    passed: buffResult.passed && bardIdentity.passed,
    z2Passed: bardIdentity.z2.passed,
    metrics: {
      brandTenths: buffResult.metrics.brandTenths,
      buffAtkTenths: buffResult.metrics.buffAtkTenths,
      identityTenths: bardIdentity.z1.effTenths,
      identityZ2Tenths: bardIdentity.z2.effTenths,
    },
    formatted: {
      brand: buffResult.formatted.brand,
      buffAtk: buffResult.formatted.buffAtk,
      identity: formatTenthsPercent(bardIdentity.z1.effTenths),
      identityZ2: formatTenthsPercent(bardIdentity.z2.effTenths),
    },
  };
}

function resolveAltThresholds(className, altBranch) {
  if (altBranch?.enabled !== true) return null;
  return {
    brand: altBranch.brand,
    buffAtk: altBranch.buffAtk,
    identity: altBranch.identity,
    ...(className === 'Bard' ? { identityZ2: altBranch.identityZ2 } : {}),
  };
}

function buildThresholdsTenths(className, thresholds) {
  return {
    brand: thresholds.brand * 10,
    buffAtk: thresholds.buffAtk * 10,
    identity: thresholds.identity * 10,
    ...(className === 'Bard'
      ? { identityZ2: (thresholds.identityZ2 ?? DEFAULT_BARD_IDENTITY_Z2) * 10 }
      : {}),
  };
}

function evaluateBranchShortfall(className, branchResult, thresholds, branch) {
  // Bard Z2 stays outside the weighted shortfall and must pass its own threshold.
  if (className === 'Bard' && branchResult.z2Passed !== true) return null;
  const thresholdsTenths = buildThresholdsTenths(className, thresholds);
  const hBrand = Math.max(0, thresholdsTenths.brand - branchResult.metrics.brandTenths);
  const hAtk = Math.max(0, thresholdsTenths.buffAtk - branchResult.metrics.buffAtkTenths);
  const hIdentity = Math.max(0, thresholdsTenths.identity - branchResult.metrics.identityTenths);
  const weightedScaled = (SHORTFALL_WEIGHT_BRAND * hBrand)
    + (SHORTFALL_WEIGHT_ATK * hAtk)
    + (SHORTFALL_WEIGHT_IDENTITY * hIdentity);
  return {
    branch,
    weightedScaled,
    shortfallHundredths: Math.round(weightedScaled / 4),
    thresholdsTenths,
    metricShortfallsTenths: { brand: hBrand, buffAtk: hAtk, identity: hIdentity },
  };
}

function pickCloserShortfall(primaryShortfall, altShortfall) {
  if (!primaryShortfall) return altShortfall;
  if (!altShortfall) return primaryShortfall;
  return altShortfall.weightedScaled < primaryShortfall.weightedScaled
    ? altShortfall
    : primaryShortfall;
}

export function lowBuffKeys(gate) {
  const bars = gate?.thresholdsTenths;
  if (!bars) return [];
  return BUFF_PARTS.filter(([, parts]) => {
    const measured = parts.filter(([valueKey, barKey]) => gate[valueKey] != null && bars[barKey] != null);
    return measured.length > 0 && measured.every(([valueKey, barKey]) => gate[valueKey] < bars[barKey]);
  }).map(([key]) => key);
}

export function isLowGate(gate) {
  return lowBuffKeys(gate).length >= MIN_LOW_BUFFS;
}

function validateCandidateHeader(candidate, config) {
  if (!config?.enabled) return { ok: false, reason: 'disabled' };
  if (candidate?.isBus === true) return { ok: false, reason: 'bus_log' };

  const raid = resolveEligibleRaid(candidate?.raidKey, candidate?.difficulty);
  if (!raid) return { ok: false, reason: 'ineligible_raid' };

  const gate = String(candidate?.gate || '').trim().toUpperCase();
  if (!raid.gates.includes(gate)) return { ok: false, reason: 'invalid_gate' };

  const supportName = String(candidate?.support?.name || '').trim();
  if (!isRealCharacterName(supportName)) return { ok: false, reason: 'anonymous_name' };

  const specCheck = validateSupportSpec(candidate?.support);
  if (!specCheck.ok) return { ok: false, reason: specCheck.reason };

  return {
    ok: true,
    raid,
    gate,
    supportName,
    className: specCheck.className,
    classThresholds: config.thresholds?.[specCheck.className],
  };
}

export function evaluateSupportCandidate(candidate, config, options = {}) {
  const header = validateCandidateHeader(candidate, config);
  if (!header.ok) return header;
  const { raid, gate, supportName, className, classThresholds } = header;

  const buffResult = evaluateClassSupportBuffs(
    className,
    candidate?.dpsRows,
    classThresholds,
    options,
  );
  if (!buffResult.ok) return buffResult;

  const altThresholds = buffResult.passed
    ? null
    : resolveAltThresholds(className, config.altBranch);
  const altResult = altThresholds
    ? evaluateClassSupportBuffs(className, candidate?.dpsRows, altThresholds, options)
    : null;
  if (altResult && !altResult.ok) return altResult;

  const baseResult = {
    ok: true,
    raidLabel: raid.label,
    requiredGates: raid.gates,
    gate,
    supportName,
    className,
    metrics: buffResult.metrics,
    formatted: buffResult.formatted,
  };

  if (buffResult.passed || altResult?.passed) {
    const matchedBranch = buffResult.passed ? 'primary' : 'alt';
    const matchedThresholds = buffResult.passed ? classThresholds : altThresholds;
    return {
      ...baseResult,
      passed: true,
      tier: 'pass',
      matchedBranch,
      thresholdsTenths: buildThresholdsTenths(className, matchedThresholds),
      shortfallHundredths: 0,
      metricShortfallsTenths: { brand: 0, buffAtk: 0, identity: 0 },
    };
  }

  const marginTenths = typeof config?.nearMissMarginTenths === 'number'
    && Number.isInteger(config.nearMissMarginTenths)
    && config.nearMissMarginTenths > 0
    ? config.nearMissMarginTenths
    : 0;
  if (marginTenths > 0) {
    const primaryShortfall = evaluateBranchShortfall(className, buffResult, classThresholds, 'primary');
    const altShortfall = altResult
      ? evaluateBranchShortfall(className, altResult, altThresholds, 'alt')
      : null;
    const best = pickCloserShortfall(primaryShortfall, altShortfall);
    if (best && best.weightedScaled > 0 && best.weightedScaled <= SHORTFALL_SCALE_PER_TENTH * marginTenths) {
      return {
        ...baseResult,
        passed: false,
        tier: 'near',
        matchedBranch: best.branch,
        thresholdsTenths: best.thresholdsTenths,
        shortfallHundredths: best.shortfallHundredths,
        metricShortfallsTenths: best.metricShortfallsTenths,
      };
    }
  }

  return {
    ok: false,
    passed: false,
    reason: 'below_threshold',
    tier: 'fail',
    metrics: buffResult.metrics,
    formatted: buffResult.formatted,
    thresholdsTenths: buildThresholdsTenths(className, classThresholds),
  };
}

function sanitizeSupportDeaths(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : undefined;
}

export function evaluateBlacklistCandidate(candidate, config) {
  const header = validateCandidateHeader(candidate, config);
  if (!header.ok) return header;
  const { raid, gate, supportName, className, classThresholds } = header;

  const plainResult = evaluateClassSupportBuffs(
    className,
    candidate?.dpsRows,
    classThresholds,
    { aggregationMode: AGGREGATION_MODE.UNWEIGHTED },
  );
  if (!plainResult.ok) return plainResult;

  const weightedResult = evaluateClassSupportBuffs(
    className,
    candidate?.dpsRows,
    classThresholds,
    { aggregationMode: AGGREGATION_MODE.WEIGHTED },
  );
  if (!weightedResult.ok) return weightedResult;

  const thresholdsTenths = buildThresholdsTenths(className, classThresholds);
  const plainLow = isLowGate({ ...plainResult.metrics, thresholdsTenths });
  const weightedLow = isLowGate({ ...weightedResult.metrics, thresholdsTenths });
  if (!plainLow || !weightedLow) {
    return {
      ok: false,
      reason: 'not_low_enough',
      raidLabel: raid.label,
      gate,
      supportName,
      className,
      metrics: plainResult.metrics,
      formatted: plainResult.formatted,
      thresholdsTenths,
    };
  }

  const deaths = sanitizeSupportDeaths(candidate?.support?.deaths);
  return {
    ok: true,
    raidLabel: raid.label,
    requiredGates: raid.gates,
    gate,
    supportName,
    className,
    metrics: plainResult.metrics,
    formatted: plainResult.formatted,
    thresholdsTenths,
    ...(deaths !== undefined ? { deaths } : {}),
  };
}

function buildFallbackThresholds(defaults, overrides = null) {
  const out = {};
  for (const className of SUPPORT_CLASSES) {
    const src = overrides?.[className] || {};
    const base = {
      brand: isValidThresholdValue(src.brand) ? src.brand : defaults.brand,
      buffAtk: isValidThresholdValue(src.buffAtk) ? src.buffAtk : defaults.buffAtk,
      identity: isValidThresholdValue(src.identity) ? src.identity : defaults.identity,
    };
    if (className === 'Bard') {
      base.identityZ2 = isValidThresholdValue(src.identityZ2)
        ? src.identityZ2
        : (defaults.identityZ2 ?? defaults.identity);
    }
    out[className] = base;
  }
  return out;
}

export function buildManualWhitelistConfig(whitelistConfig = null) {
  const rawAlt = whitelistConfig?.altBranch || {};
  return {
    enabled: true,
    nearMissMarginTenths:
      typeof whitelistConfig?.nearMissMarginTenths === 'number'
      && Number.isInteger(whitelistConfig.nearMissMarginTenths)
      && whitelistConfig.nearMissMarginTenths >= 0
        ? whitelistConfig.nearMissMarginTenths
        : DEFAULT_NEAR_MISS_MARGIN_TENTHS,
    thresholds: buildFallbackThresholds(
      { ...DEFAULT_SUPPORT_THRESHOLDS, identityZ2: DEFAULT_BARD_IDENTITY_Z2 },
      whitelistConfig?.thresholds,
    ),
    altBranch: {
      enabled: rawAlt.enabled === undefined ? DEFAULT_ALT_BRANCH.enabled : rawAlt.enabled === true,
      brand: isValidThresholdValue(rawAlt.brand) ? rawAlt.brand : DEFAULT_ALT_BRANCH.brand,
      buffAtk: isValidThresholdValue(rawAlt.buffAtk) ? rawAlt.buffAtk : DEFAULT_ALT_BRANCH.buffAtk,
      identity: isValidThresholdValue(rawAlt.identity) ? rawAlt.identity : DEFAULT_ALT_BRANCH.identity,
      identityZ2: isValidThresholdValue(rawAlt.identityZ2)
        ? rawAlt.identityZ2
        : DEFAULT_ALT_BRANCH.identityZ2,
    },
  };
}

export function buildManualBlacklistConfig(blacklistConfig = null) {
  return {
    enabled: true,
    thresholds: buildFallbackThresholds(
      { ...DEFAULT_BLACKLIST_THRESHOLDS, identityZ2: DEFAULT_BLACKLIST_THRESHOLDS.identity },
      blacklistConfig?.thresholds,
    ),
  };
}

export function collectRegisteredCharacterNameSet(snapshot = null) {
  const set = new Set();
  const members = Array.isArray(snapshot?.members) ? snapshot.members : [];
  for (const member of members) {
    for (const account of Array.isArray(member?.accounts) ? member.accounts : []) {
      for (const character of Array.isArray(account?.characters) ? account.characters : []) {
        const key = normalizeNameKey(character?.name);
        if (key) set.add(key);
      }
    }
  }
  return set;
}

export function resolveSupportClassId(className) {
  const key = String(className || '').trim().toLowerCase();
  if (key === 'bard') return 'bard';
  if (key === 'paladin' || key === 'holyknight') return 'holyknight';
  if (key === 'artist' || key === 'yinyangshi') return 'yinyangshi';
  if (key === 'valkyrie' || key === 'holyknight_female') return 'holyknight_female';
  return '';
}

function resolveVerdictForGates(gates, requiredGates) {
  if (gates.length < requiredGates.length) {
    let partialHint = 'neutral';
    if (gates.every((g) => g.wlTier === 'pass')) partialHint = 'whitelist';
    else if (gates.every((g) => g.wlTier === 'pass' || g.wlTier === 'near')) partialHint = 'near';
    else if (gates.every((g) => g.blQualified)) partialHint = 'blacklist';
    return { verdict: 'partial', partialHint };
  }
  if (gates.every((g) => g.wlTier === 'pass')) return { verdict: 'whitelist', partialHint: null };
  if (gates.every((g) => g.wlTier === 'pass' || g.wlTier === 'near')) {
    return { verdict: 'near', partialHint: null };
  }
  if (gates.every((g) => g.blQualified)) return { verdict: 'blacklist', partialHint: null };
  return { verdict: 'neutral', partialHint: null };
}

/**
 * Filter out guild roster members, evaluate all PUG Support candidates against
 * both Whitelist and Blacklist rules, deduplicate per (char, raid, gate), and
 * group by (char, raid).
 */
export function buildPugSupportGroups({
  candidates = [],
  snapshot = null,
  whitelistConfig = null,
  blacklistConfig = null,
  existingByName = {},
} = {}) {
  const registeredSet = collectRegisteredCharacterNameSet(snapshot);
  const wlCfg = buildManualWhitelistConfig(whitelistConfig);
  const blCfg = buildManualBlacklistConfig(blacklistConfig);

  const groupsByKey = new Map();
  const pugNameSet = new Map();
  let skippedGuildCount = 0;

  for (const candidate of Array.isArray(candidates) ? candidates : []) {
    const rawName = String(candidate?.support?.name || '').trim();
    const nameKey = normalizeNameKey(rawName);
    if (!nameKey || !isRealCharacterName(rawName)) continue;

    if (registeredSet.has(nameKey)) {
      skippedGuildCount += 1;
      continue;
    }

    const raid = resolveEligibleRaid(candidate?.raidKey, candidate?.difficulty);
    if (!raid) continue;

    const wlRes = evaluateSupportCandidate(candidate, wlCfg);
    const blRes = evaluateBlacklistCandidate(candidate, blCfg);
    const metrics = wlRes.metrics || blRes.metrics || null;
    const formatted = wlRes.formatted || blRes.formatted || null;
    if (!metrics || !formatted) continue;

    const className = wlRes.className || blRes.className || candidate?.support?.className || '';
    const blThresholdsTenths = blRes.thresholdsTenths || buildThresholdsTenths(className, blCfg.thresholds[className]);
    const wlThresholdsTenths = wlRes.thresholdsTenths || buildThresholdsTenths(className, wlCfg.thresholds[className]);
    const lowBuffs = lowBuffKeys({ ...metrics, thresholdsTenths: blThresholdsTenths });
    const wlTier = wlRes.passed ? 'pass' : wlRes.tier === 'near' ? 'near' : 'fail';
    const gateName = String(candidate?.gate || '').trim().toUpperCase();
    const clearedAtMs = Number(candidate?.clearedAtMs) || 0;
    const itemLevel = Number(candidate?.itemLevel || candidate?.support?.itemLevel) || 0;
    const deaths = sanitizeSupportDeaths(candidate?.support?.deaths);

    pugNameSet.set(nameKey, rawName);

    const groupKey = `${nameKey}::${raid.label}`;
    let group = groupsByKey.get(groupKey);
    if (!group) {
      group = {
        id: groupKey,
        nameKey,
        supportName: rawName,
        className,
        classId: resolveSupportClassId(className),
        spec: String(candidate?.support?.spec || '').trim(),
        itemLevel,
        raidKey: raid.raidKey,
        raidLabel: raid.label,
        requiredGates: raid.gates,
        latestClearedAtMs: clearedAtMs,
        gatesMap: new Map(),
      };
      groupsByKey.set(groupKey, group);
    } else {
      if (itemLevel > group.itemLevel) group.itemLevel = itemLevel;
      if (clearedAtMs > group.latestClearedAtMs) group.latestClearedAtMs = clearedAtMs;
    }

    const existingGate = group.gatesMap.get(gateName);
    if (existingGate && existingGate.clearedAtMs >= clearedAtMs) continue;

    group.gatesMap.set(gateName, {
      gate: gateName,
      encounterId: candidate?.encounterId ?? null,
      clearedAtMs,
      logsUrl: typeof candidate?.logsUrl === 'string' ? candidate.logsUrl.trim() : '',
      metrics,
      formatted,
      wlTier,
      wlBranch: wlRes.matchedBranch || 'primary',
      wlThresholdsTenths,
      blThresholdsTenths,
      shortfallHundredths: typeof wlRes.shortfallHundredths === 'number' ? wlRes.shortfallHundredths : null,
      blQualified: blRes.ok === true,
      lowBuffs,
      deaths: deaths ?? null,
    });
  }

  const lookupMap = existingByName && typeof existingByName === 'object' ? existingByName : {};
  const groups = [];
  const summary = {
    total: 0,
    actionable: 0,
    whitelist: 0,
    near: 0,
    blacklist: 0,
    partial: 0,
    neutral: 0,
    listed: 0,
    skippedGuildCount,
  };

  for (const rawGroup of groupsByKey.values()) {
    const gates = [...rawGroup.gatesMap.values()].sort(
      (a, b) => String(a.gate).localeCompare(String(b.gate)),
    );
    const { verdict, partialHint } = resolveVerdictForGates(gates, rawGroup.requiredGates);
    const existing = lookupMap[rawGroup.nameKey] || null;
    const isActionable = !existing && (verdict === 'whitelist' || verdict === 'near' || verdict === 'blacklist');
    const primaryLogsUrl = gates.map((g) => g.logsUrl).find(Boolean) || '';
    const totalDeaths = gates.some((g) => typeof g.deaths === 'number')
      ? gates.reduce((sum, g) => sum + (typeof g.deaths === 'number' ? g.deaths : 0), 0)
      : null;

    summary.total += 1;
    if (isActionable) summary.actionable += 1;
    if (existing) summary.listed += 1;
    if (verdict === 'whitelist') summary.whitelist += 1;
    else if (verdict === 'near') summary.near += 1;
    else if (verdict === 'blacklist') summary.blacklist += 1;
    else if (verdict === 'partial') summary.partial += 1;
    else summary.neutral += 1;

    groups.push({
      id: rawGroup.id,
      nameKey: rawGroup.nameKey,
      supportName: rawGroup.supportName,
      className: rawGroup.className,
      classId: rawGroup.classId,
      spec: rawGroup.spec,
      itemLevel: rawGroup.itemLevel,
      raidKey: rawGroup.raidKey,
      raidLabel: rawGroup.raidLabel,
      requiredGates: rawGroup.requiredGates,
      latestClearedAtMs: rawGroup.latestClearedAtMs,
      gates,
      verdict,
      partialHint,
      isActionable,
      existing,
      primaryLogsUrl,
      totalDeaths,
    });
  }

  const getRank = (g) => {
    if (g.existing) return 5;
    if (g.verdict === 'whitelist') return 0;
    if (g.verdict === 'near') return 1;
    if (g.verdict === 'blacklist') return 2;
    if (g.verdict === 'partial') return 3;
    return 4;
  };

  groups.sort((a, b) => {
    const rankDiff = getRank(a) - getRank(b);
    if (rankDiff !== 0) return rankDiff;
    const timeDiff = (b.latestClearedAtMs || 0) - (a.latestClearedAtMs || 0);
    if (timeDiff !== 0) return timeDiff;
    return a.supportName.localeCompare(b.supportName, 'vi', { sensitivity: 'base' });
  });

  return {
    groups,
    summary,
    pugNames: [...pugNameSet.values()],
  };
}

const ARTIST_WHITELIST_REASONS = Object.freeze([
  'Artist soi log thấy buff phủ đều tăm tắp luôn~',
  'Nuôi DPS mát tay ghê, Artist chấm điểm cộng liền~',
  'Buff mượt quá trời, Artist lén ghi tên vào sổ ngoan rồi nha~',
  'Gặp support giữ buff thế này là Artist không nỡ bỏ qua đâu~',
  'Artist lượn một vòng log nhặt được support giữ buff cực chắc tay~',
  'Hì, party có người này buff là DPS cứ yên tâm đánh nha~',
  'Buff qua ngưỡng gọn ơ, Artist tặng ngay một dấu sao nha~',
]);

const ARTIST_NEAR_MISS_REASONS = Object.freeze([
  'Artist soi log thấy hụt đúng một tẹo thôi nè: {details}~',
  'Suýt chạm ngưỡng luôn rồi đó, Artist thấy chỉ thiếu xíu ở {details}~',
  'Buff giữ khá chắc tay, tiếc là hụt nhẹ {details} nên Artist gửi cậu ngắm thử nha~',
  'Artist lượn log gặp kèo sát nút quá chừng: {details}~',
  'Chỉ thiếu đúng một nhịp nhỏ ở {details}, Artist nhờ cậu cân nhắc giúp nha~',
  'Gần qua ngưỡng lắm luôn, hụt mỗi {details} thôi nè~',
  'Artist chấm kỹ rồi, chỉ vướng nhẹ {details} nên đưa lên cho cậu chốt nha~',
]);

const ARTIST_WATCHLIST_REASONS = Object.freeze([
  'Artist đánh dấu lại để theo dõi thêm vài trận nữa nha~',
  'Ghi chú nhẹ vào sổ theo dõi, gặp lại Artist soi kỹ hơn nè~',
  'Buff tạm ổn thôi nên Artist để chế độ ngắm thêm nhé~',
  'Cứ ghim tạm vào danh sách theo dõi cho chắc ăn nha~',
]);

const ARTIST_BLACKLIST_REASONS = Object.freeze([
  'Artist soi log thấy buff thấp ở mọi gate',
  'Gate nào buff cũng tụt dưới mức tối thiểu theo log Artist rà được',
  'Cả trận buff phủ thưa, gate nào cũng dưới mức tối thiểu',
  'Artist kiểm lại từng gate mà buff vẫn hụt dưới ngưỡng',
  'DPS chờ buff hơi lâu, gate nào cũng hụt mức tối thiểu',
  'Artist rà cả raid mà không thấy gate nào giữ buff ổn',
  'Buff lúc có lúc không, gate nào cũng thấp',
]);

const NEAR_MISS_METRIC_LABELS = Object.freeze([
  ['brand', 'brandTenths', 'Brand'],
  ['buffAtk', 'buffAtkTenths', 'Atk'],
  ['identity', 'identityTenths', 'Iden'],
  ['identityZ2', 'identityZ2Tenths', 'Z2'],
]);

function pickVariant(variants, index) {
  if (!Array.isArray(variants) || variants.length === 0) return '';
  if (Number.isInteger(index)) {
    const safe = ((index % variants.length) + variants.length) % variants.length;
    return variants[safe];
  }
  return variants[Math.floor(Math.random() * variants.length)];
}

function formatNearMissDetails(group) {
  const gates = Array.isArray(group?.gates)
    ? [...group.gates].sort((a, b) => String(a?.gate || '').localeCompare(String(b?.gate || '')))
    : [];
  const details = [];
  for (const g of gates) {
    const bars = g?.wlThresholdsTenths;
    const metrics = g?.metrics;
    if (!bars || !metrics) continue;
    const misses = [];
    for (const [barKey, metricKey, label] of NEAR_MISS_METRIC_LABELS) {
      const value = metrics[metricKey];
      const bar = bars[barKey];
      if (typeof value !== 'number' || typeof bar !== 'number' || value >= bar) continue;
      misses.push(`${label} (-${formatTenthsNumber(bar - value)}pt)`);
    }
    if (misses.length > 0) {
      details.push(`${g.gate} ${misses.join(', ')}`);
    }
  }
  if (details.length > 0) return details.join('; ');
  return gates.map((g) => g?.gate).filter(Boolean).join(' + ') || 'buff';
}

/**
 * Generate an editable Artist-voice default reason matching LoaLogs Bot copy,
 * without `(Local log)` or duplicated per-gate % tables (already in the PNG card).
 */
export function buildDefaultSupportListReason(group, targetType = 'white', options = {}) {
  if (!group) return '';
  const idx = options?.index;

  if (targetType === 'black') {
    return pickVariant(ARTIST_BLACKLIST_REASONS, idx);
  }
  if (group.verdict === 'near') {
    const template = pickVariant(ARTIST_NEAR_MISS_REASONS, idx);
    return template.replace('{details}', formatNearMissDetails(group)).slice(0, 950);
  }
  if (targetType === 'watch') {
    return pickVariant(ARTIST_WATCHLIST_REASONS, idx);
  }
  return pickVariant(ARTIST_WHITELIST_REASONS, idx);
}
