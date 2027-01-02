import {
  ALL_RAID_KEYS,
  RAID_ORDER,
  RAID_REQUIREMENTS,
  getGateGoldParts,
  getGatesForRaid,
  getRaidModeDisplayLabel,
  getRaidRequirementList,
  getRaidRequirementMap,
  isGoldBound,
  isRetiredRaid,
  isSelectableMode,
  isSoloModeKey,
  normalizeModeKey,
} from './raidCatalog.js';

export const RAID_CHECK_MIN_ITEM_LEVEL = 1720;
export const GOLD_RAID_CAP_PER_CHARACTER = 3;
export const GOLD_EARNER_CAP_PER_ACCOUNT = 6;
export const ROSTER_NOTE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Resolve the characters in an account that actually count toward the weekly
 * 6-gold-earner cap (matching `lostark-manage-raid-bot` `countedGoldEarners`).
 * Older rosters default `isGoldEarner: true` on all chars, so sorting by iLvl desc
 * and slicing to 6 prevents over-counting gold on overview surfaces.
 */
export function getCountedGoldEarners(characters) {
  const list = Array.isArray(characters) ? characters : [];
  return new Set(
    list
      .map((character, index) => ({
        character,
        index,
        itemLevel: Number(character?.itemLevel) || 0,
      }))
      .filter((entry) => entry.character && entry.character.isGoldEarner !== false)
      .sort((a, b) => b.itemLevel - a.itemLevel || a.index - b.index)
      .slice(0, GOLD_EARNER_CAP_PER_ACCOUNT)
      .map((entry) => entry.character),
  );
}

const CLASS_NAMES = {
  berserker: 'Berserker',
  berserker_female: 'Slayer',
  dragon_knight: 'Guardian Knight',
  warlord: 'Gunlancer',
  holyknight: 'Paladin',
  holyknight_female: 'Valkyrie',
  destroyer: 'Destroyer',
  battle_master: 'Wardancer',
  infighter: 'Scrapper',
  soulmaster: 'Soulfist',
  force_master: 'Soulfist',
  lance_master: 'Glaivier',
  infighter_male: 'Breaker',
  battle_master_male: 'Striker',
  devil_hunter: 'Deadeye',
  devil_hunter_female: 'Gunslinger',
  blaster: 'Artillerist',
  hawkeye: 'Sharpshooter',
  hawk_eye: 'Sharpshooter',
  scouter: 'Machinist',
  bard: 'Bard',
  arcana: 'Arcanist',
  summoner: 'Summoner',
  elemental_master: 'Sorceress',
  blade: 'Deathblade',
  demonic: 'Shadow Hunter',
  reaper: 'Reaper',
  soul_eater: 'Souleater',
  yinyangshi: 'Artist',
  weather_artist: 'Aeromancer',
  alchemist: 'Wildsoul',
  dimension_master: 'Dimensionalist',
};

const SUPPORT_CLASS_IDS = new Set([
  'bard',
  'holyknight',
  'yinyangshi',
  'holyknight_female',
]);

const CLASS_NAME_TO_ID = new Map();
for (const [id, displayName] of Object.entries(CLASS_NAMES)) {
  const idKey = id.replace(/[\s_-]+/g, '').toLowerCase();
  const nameKey = displayName.replace(/[\s_-]+/g, '').toLowerCase();
  if (!CLASS_NAME_TO_ID.has(idKey)) CLASS_NAME_TO_ID.set(idKey, id);
  if (!CLASS_NAME_TO_ID.has(nameKey)) CLASS_NAME_TO_ID.set(nameKey, id);
}
CLASS_NAME_TO_ID.set('shadowhunter', 'demonic');

export function parseCombatScore(rawValue) {
  const sanitized = String(rawValue ?? '')
    .replace(/,/g, '')
    .replace(/[^\d.-]/g, '');
  const parsed = parseFloat(sanitized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function resolveClassInfo(rawClass) {
  const trimmed = String(rawClass || '').trim();
  if (!trimmed) {
    return { classId: '', className: '', role: 'dps' };
  }
  if (Object.hasOwn(CLASS_NAMES, trimmed)) {
    return {
      classId: trimmed,
      className: CLASS_NAMES[trimmed],
      role: SUPPORT_CLASS_IDS.has(trimmed) ? 'support' : 'dps',
    };
  }
  const normalized = trimmed.replace(/[\s_-]+/g, '').toLowerCase();
  const mappedId = CLASS_NAME_TO_ID.get(normalized) || '';
  if (mappedId) {
    return {
      classId: mappedId,
      className: CLASS_NAMES[mappedId],
      role: SUPPORT_CLASS_IDS.has(mappedId) ? 'support' : 'dps',
    };
  }
  const lower = trimmed.toLowerCase();
  const fallbackSupport =
    lower === 'bard' || lower === 'paladin' || lower === 'artist' || lower === 'valkyrie';
  return {
    classId: lower.replace(/\s+/g, '_'),
    className: trimmed,
    role: fallbackSupport ? 'support' : 'dps',
  };
}

const RAID_REQUIREMENT_MAP = getRaidRequirementMap();
const RAID_REQUIREMENT_LIST = getRaidRequirementList();

function normalizeName(value) {
  return String(value || '').trim().toLowerCase();
}

function toModeKey(value) {
  const norm = normalizeName(value);
  if (norm === 'nm' || norm === 'normal' || norm === 'level 1' || norm === 'lv1' || norm === '1') {
    return 'normal';
  }
  if (norm === 'hm' || norm === 'hard' || norm === 'level 2' || norm === 'lv2' || norm === '2') {
    return 'hard';
  }
  if (
    norm === 'nightmare' ||
    norm === 'tf' ||
    norm === 'the first' ||
    norm === 'level 3' ||
    norm === 'lv3' ||
    norm === '3'
  ) {
    return 'nightmare';
  }
  if (norm === 'solo') return 'solo';
  return norm;
}

function toModeLabel(modeKey) {
  const key = toModeKey(modeKey);
  if (key === 'normal') return 'Normal';
  if (key === 'hard') return 'Hard';
  if (key === 'nightmare') return 'Nightmare';
  if (key === 'solo') return 'Solo';
  return String(modeKey || '');
}

export function getGoldOverride(source) {
  if (source?.goldOverride === 'include' || source?.goldOverride === 'exclude') {
    return source.goldOverride;
  }
  if (source?.goldForced === true) return 'include';
  if (source?.goldDisabled === true) return 'exclude';
  return null;
}

function getRequirementFor(raidKey, modeKey) {
  return RAID_REQUIREMENT_MAP[`${raidKey}_${modeKey}`] || null;
}

function normalizeRaidModeKey(raidKey, modeKey) {
  const key = normalizeName(modeKey);
  if (!key) return null;
  return getRequirementFor(raidKey, key) ? key : null;
}

function getUnsupportedSoloFallbackModeKey(raidKey, modeKey) {
  const key = toModeKey(modeKey);
  if (key !== 'solo' || getRequirementFor(raidKey, 'solo')) return null;
  return getRequirementFor(raidKey, 'normal') ? 'normal' : null;
}

function getAutoModes(raidKey, { includeRetired = false } = {}) {
  return Object.entries(RAID_REQUIREMENTS[raidKey]?.modes || {})
    .filter(([modeKey, mode]) => mode.manualOnly !== true && (includeRetired || isSelectableMode(raidKey, modeKey)))
    .map(([modeKey, mode]) => ({ modeKey, minItemLevel: Number(mode.minItemLevel) || 0 }))
    .sort((a, b) => b.minItemLevel - a.minItemLevel);
}

function getBestEligibleModeKey(raidKey, itemLevel, options) {
  return getAutoModes(raidKey, options).find((item) => Number(itemLevel) >= item.minItemLevel)?.modeKey || null;
}

function getDefaultModeKey(raidKey, itemLevel) {
  const modes = getAutoModes(raidKey);
  return getBestEligibleModeKey(raidKey, itemLevel) || modes[modes.length - 1]?.modeKey || null;
}

function getGateKeys(assignedRaid) {
  return Object.keys(assignedRaid || {})
    .filter((key) => /^G\d+$/i.test(key))
    .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
}

function getCompletedGateKeys(assignedRaid) {
  return getGateKeys(assignedRaid).filter((gate) => Number(assignedRaid?.[gate]?.completedDate) > 0);
}

function isAssignedRaidCompleted(assignedRaid) {
  const gates = getGateKeys(assignedRaid);
  if (gates.length === 0) return false;
  return gates.every((gate) => Number(assignedRaid?.[gate]?.completedDate) > 0);
}

function getAssignedRaidCompletedAt(assignedRaid, gates = null) {
  const gateKeys = Array.isArray(gates) && gates.length > 0 ? gates : getGateKeys(assignedRaid);
  if (gateKeys.length === 0) return null;

  let latest = 0;
  for (const gate of gateKeys) {
    const ts = Number(assignedRaid?.[gate]?.completedDate) || 0;
    if (ts <= 0) return null;
    if (ts > latest) latest = ts;
  }
  return latest > 0 ? latest : null;
}

function tallyCompletedDifficulties(assignedRaid, gateKeys) {
  const diffTally = new Map();
  for (const gate of gateKeys) {
    const source = assignedRaid?.[gate];
    if (!source?.difficulty) continue;
    if (!(Number(source.completedDate) > 0)) continue;
    const key = normalizeName(source.difficulty);
    const entry = diffTally.get(key) || { count: 0, raw: source.difficulty };
    entry.count += 1;
    diffTally.set(key, entry);
  }
  return diffTally;
}

function pickCanonicalDifficultyFromCompletions(diffTally) {
  let best = null;
  for (const entry of diffTally.values()) {
    if (!best || entry.count > best.count) best = entry;
  }
  return best?.raw;
}

function resolveEmptyCompletionDifficulty({ assignedRaid, fallbackDifficulty, raidKey }) {
  const storedModeKey = normalizeRaidModeKey(raidKey, assignedRaid?.modeKey);
  const existingDifficulty = assignedRaid?.G1?.difficulty || assignedRaid?.G2?.difficulty;
  if (storedModeKey) {
    return {
      canonicalDifficulty: toModeLabel(storedModeKey),
      canonicalModeKey: storedModeKey,
    };
  }
  const unsupportedSoloFallback = getUnsupportedSoloFallbackModeKey(
    raidKey,
    assignedRaid?.modeKey || existingDifficulty,
  );
  if (unsupportedSoloFallback) {
    return {
      canonicalDifficulty: toModeLabel(unsupportedSoloFallback),
      canonicalModeKey: unsupportedSoloFallback,
    };
  }
  if (!existingDifficulty) {
    return {
      canonicalDifficulty: fallbackDifficulty,
      canonicalModeKey: null,
    };
  }

  const existingMin = getRequirementFor(raidKey, toModeKey(existingDifficulty))?.minItemLevel || 0;
  const fallbackMin = getRequirementFor(raidKey, toModeKey(fallbackDifficulty))?.minItemLevel || 0;
  return {
    canonicalDifficulty: fallbackMin > existingMin ? fallbackDifficulty : existingDifficulty,
    canonicalModeKey: null,
  };
}

function normalizeAssignedRaid(assignedRaid, fallbackDifficulty, raidKey) {
  const officialGates = getGatesForRaid(raidKey);
  const rawGateKeys = getGateKeys(assignedRaid).filter((k) => officialGates.includes(k));
  const keys = rawGateKeys.length > 0 ? rawGateKeys : officialGates;
  const diffTally = tallyCompletedDifficulties(assignedRaid, keys);

  let canonicalModeKey;
  let canonicalDifficulty;
  if (diffTally.size === 0) {
    ({ canonicalDifficulty, canonicalModeKey } = resolveEmptyCompletionDifficulty({
      assignedRaid,
      fallbackDifficulty,
      raidKey,
    }));
  } else {
    canonicalDifficulty = pickCanonicalDifficultyFromCompletions(diffTally);
    canonicalModeKey =
      normalizeRaidModeKey(raidKey, toModeKey(canonicalDifficulty)) ||
      getUnsupportedSoloFallbackModeKey(raidKey, canonicalDifficulty) ||
      null;
    if (canonicalModeKey) canonicalDifficulty = toModeLabel(canonicalModeKey);
  }

  const canonicalNorm = normalizeName(canonicalDifficulty);
  const normalized = canonicalModeKey ? { modeKey: canonicalModeKey } : {};
  const goldOverride = getGoldOverride(assignedRaid);
  if (goldOverride) normalized.goldOverride = goldOverride;
  const pendingModeKey = normalizeRaidModeKey(raidKey, assignedRaid?.pendingModeKey);
  if (pendingModeKey) {
    normalized.pendingModeKey = pendingModeKey;
    if (assignedRaid?.pendingModeAuto === true) normalized.pendingModeAuto = true;
  }
  if (assignedRaid?.hidden === true) normalized.hidden = true;

  for (const gate of keys) {
    const source = assignedRaid?.[gate] || {};
    const sourceDiff = source.difficulty;
    const sourceFallbackModeKey = getUnsupportedSoloFallbackModeKey(raidKey, sourceDiff);
    const sourceMatchesCanonical =
      !sourceDiff || normalizeName(sourceDiff) === canonicalNorm || sourceFallbackModeKey === canonicalModeKey;
    normalized[gate] = {
      difficulty: canonicalDifficulty,
      completedDate: sourceMatchesCanonical ? Number(source.completedDate) || undefined : undefined,
    };
  }

  return normalized;
}

function buildAssignedRaidFromLegacy(legacyRaid) {
  const requirement = RAID_REQUIREMENT_LIST.find(
    (raid) => normalizeName(raid.label) === normalizeName(legacyRaid?.raidName),
  );
  if (!requirement) return null;

  const modeLabel = toModeLabel(requirement.modeKey);
  const completedDate = legacyRaid?.isCompleted ? Date.now() : undefined;
  const data = { modeKey: requirement.modeKey };
  for (const gate of getGatesForRaid(requirement.raidKey)) {
    data[gate] = { difficulty: modeLabel, completedDate };
  }
  return { raidKey: requirement.raidKey, data };
}

export function ensureAssignedRaids(character) {
  const itemLevel = Number(character?.itemLevel) || 0;
  const existing = character?.assignedRaids || {};
  const legacyRaids = Array.isArray(character?.raids) ? character.raids : [];
  const assigned = {};

  // Pass stored retired raids through untouched so mutations never drop legacy DB data.
  for (const raidKey of ALL_RAID_KEYS) {
    if (!isRetiredRaid(raidKey)) continue;
    if (Object.hasOwn(existing, raidKey) && existing[raidKey] != null) {
      assigned[raidKey] =
        typeof structuredClone === 'function'
          ? structuredClone(existing[raidKey])
          : JSON.parse(JSON.stringify(existing[raidKey]));
    }
  }

  for (const raidKey of RAID_ORDER) {
    const sourceRaid = existing[raidKey] || {};
    const tickedForGold = getGoldOverride(sourceRaid) === 'include';
    const fallbackModeKey =
      (tickedForGold && getBestEligibleModeKey(raidKey, itemLevel, { includeRetired: true })) ||
      getDefaultModeKey(raidKey, itemLevel);
    const fallbackDifficulty = toModeLabel(fallbackModeKey);

    assigned[raidKey] = normalizeAssignedRaid(sourceRaid, fallbackDifficulty, raidKey);
  }

  for (const legacyRaid of legacyRaids) {
    const converted = buildAssignedRaidFromLegacy(legacyRaid);
    if (!converted) continue;
    assigned[converted.raidKey] = converted.data;
  }

  return assigned;
}

function computeRaidGold(raidKey, modeKey, completedGateKeys, allGateKeys) {
  const sumGates = (gates) => {
    let gold = 0;
    let bound = 0;
    for (const gate of gates || []) {
      const parts = getGateGoldParts(raidKey, modeKey, gate);
      gold += parts.gold;
      bound += parts.bound;
    }
    return { gold, bound };
  };
  const earned = sumGates(completedGateKeys);
  const total = sumGates(allGateKeys);
  return {
    earnedGold: earned.gold,
    totalGold: total.gold,
    earnedBoundGold: earned.bound,
    totalBoundGold: total.bound,
    goldBound: isGoldBound(raidKey, modeKey),
  };
}

function raidDisplayRank(raid) {
  const catalogIndex = RAID_ORDER.indexOf(raid?.raidKey);
  return catalogIndex === -1 ? 99 : catalogIndex;
}

function compareGoldSlotPriority(a, b) {
  const aCompletedAt = Number(a?.completedAt) || 0;
  const bCompletedAt = Number(b?.completedAt) || 0;
  const aComplete = aCompletedAt > 0;
  const bComplete = bCompletedAt > 0;
  if (aComplete && bComplete && aCompletedAt !== bCompletedAt) {
    return aCompletedAt - bCompletedAt;
  }
  if (aComplete !== bComplete) return aComplete ? -1 : 1;

  const aPartial = Array.isArray(a?.completedGateKeys) && a.completedGateKeys.length > 0;
  const bPartial = Array.isArray(b?.completedGateKeys) && b.completedGateKeys.length > 0;
  if (aPartial !== bPartial) return aPartial ? -1 : 1;

  const goldDiff = (Number(b?.rawTotalGold) || 0) - (Number(a?.rawTotalGold) || 0);
  if (goldDiff !== 0) return goldDiff;
  const orderDiff = raidDisplayRank(a) - raidDisplayRank(b);
  if (orderDiff !== 0) return orderDiff;
  return (Number(a?.minItemLevel) || 0) - (Number(b?.minItemLevel) || 0);
}

export function applyCharacterGoldCap(raids) {
  const candidates = (raids || [])
    .filter(
      (raid) =>
        Number(raid.rawTotalGold) > 0 &&
        (raid.goldOverride === 'include' || (raid.goldOverride !== 'exclude' && raid.goldAutoEligible === true)),
    )
    .sort((a, b) => {
      const aManual = a.goldOverride === 'include';
      const bManual = b.goldOverride === 'include';
      if (aManual !== bManual) return aManual ? -1 : 1;
      return compareGoldSlotPriority(a, b);
    });

  const selectedRanks = new Map();
  candidates.slice(0, GOLD_RAID_CAP_PER_CHARACTER).forEach((raid, index) => {
    selectedRanks.set(raid, index + 1);
  });

  return (raids || []).map((raid) => {
    const rank = selectedRanks.get(raid) || 0;
    const receivesGold = rank > 0;
    return {
      ...raid,
      goldReceives: receivesGold,
      goldSlotRank: rank || null,
      earnedGold: receivesGold ? raid.rawEarnedGold : 0,
      totalGold: receivesGold ? raid.rawTotalGold : 0,
      earnedBoundGold: receivesGold ? raid.rawEarnedBoundGold : 0,
      totalBoundGold: receivesGold ? raid.rawTotalBoundGold : 0,
    };
  });
}

function getStatusRaidModeKey(assignedRaid, raidKey) {
  return (
    normalizeRaidModeKey(raidKey, assignedRaid?.modeKey) ||
    toModeKey(assignedRaid?.G1?.difficulty || assignedRaid?.G2?.difficulty || 'Normal')
  );
}

export function getStatusRaidsForCharacter(character) {
  const itemLevel = Number(character?.itemLevel) || 0;
  const assignedRaids = ensureAssignedRaids(character);
  const selected = [];

  for (const raidKey of RAID_ORDER) {
    const assignedRaid = assignedRaids[raidKey];
    const modeKey = getStatusRaidModeKey(assignedRaid, raidKey);
    const completedGateKeys = getCompletedGateKeys(assignedRaid);
    const rawGateKeys = getGateKeys(assignedRaid);
    const allGateKeys = rawGateKeys.length > 0 ? rawGateKeys : getGatesForRaid(raidKey);

    const requirement = getRequirementFor(raidKey, modeKey);
    if (!requirement || itemLevel < requirement.minItemLevel) continue;
    const raidGold = computeRaidGold(raidKey, modeKey, completedGateKeys, allGateKeys);
    const goldOverride = getGoldOverride(assignedRaid);

    const gates = allGateKeys.map((gateKey) => {
      const gateObj = assignedRaid?.[gateKey] || {};
      const completedDate = Number(gateObj.completedDate) || 0;
      const numMatch = /\d+/.exec(gateKey);
      return {
        key: gateKey,
        n: numMatch ? Number(numMatch[0]) : 0,
        done: completedDate > 0,
        completedAt: completedDate > 0 ? completedDate : null,
      };
    });

    selected.push({
      raidName: requirement.label,
      raidKey,
      modeKey,
      modeLabel: getRaidModeDisplayLabel(raidKey, modeKey),
      minItemLevel: requirement.minItemLevel,
      allGateKeys,
      completedGateKeys,
      gates,
      isCompleted: isAssignedRaidCompleted(assignedRaid),
      completedAt: getAssignedRaidCompletedAt(assignedRaid, allGateKeys),
      goldOverride,
      goldAutoEligible: goldOverride == null && !raidGold.goldBound,
      hidden: assignedRaid?.hidden === true,
      rawEarnedGold: raidGold.earnedGold,
      rawTotalGold: raidGold.totalGold,
      rawEarnedBoundGold: raidGold.earnedBoundGold,
      rawTotalBoundGold: raidGold.totalBoundGold,
      earnedGold: raidGold.earnedGold,
      totalGold: raidGold.totalGold,
      earnedBoundGold: raidGold.earnedBoundGold,
      totalBoundGold: raidGold.totalBoundGold,
      goldBound: raidGold.goldBound,
    });
  }

  const sorted = selected.sort((a, b) => {
    const orderDiff = raidDisplayRank(a) - raidDisplayRank(b);
    if (orderDiff !== 0) return orderDiff;
    return (Number(a.minItemLevel) || 0) - (Number(b.minItemLevel) || 0);
  });
  return applyCharacterGoldCap(sorted);
}

export function isRaidCheckVisibleCharacter(character) {
  return (Number(character?.itemLevel) || 0) >= RAID_CHECK_MIN_ITEM_LEVEL;
}

export function isRaidCheckVisibleRaid(raid) {
  return !isSoloModeKey(raid?.modeKey) && raid?.goldReceives !== false && raid?.hidden !== true;
}
