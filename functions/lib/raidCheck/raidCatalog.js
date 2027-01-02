const CHARACTER_BOUND_GOLD = Object.freeze({ factor: 1 });
const NORMAL_MODE_KEY = 'normal';
const SOLO_MODE_KEY = 'solo';

function buildSoloMode(normalMode) {
  return {
    ...(normalMode || {}),
    label: 'Solo',
    gold: { ...(normalMode?.gold || {}) },
    baseModeKey: NORMAL_MODE_KEY,
    manualOnly: true,
  };
}

function installSoloModes(raidRequirements) {
  for (const raid of Object.values(raidRequirements || {})) {
    if (raid?.supportsSolo !== true) continue;
    const normalMode = raid?.modes?.[NORMAL_MODE_KEY];
    if (!normalMode || raid.modes[SOLO_MODE_KEY]) continue;
    const { normal, ...otherModes } = raid.modes;
    raid.modes = {
      normal,
      solo: buildSoloMode(normalMode),
      ...otherModes,
    };
  }
  return raidRequirements;
}

export function normalizeModeKey(value) {
  return String(value || '').trim().toLowerCase();
}

export function isSoloModeKey(modeKey) {
  return normalizeModeKey(modeKey) === SOLO_MODE_KEY;
}

export function isRetiredRaid(raidKey) {
  return (
    Object.hasOwn(RAID_REQUIREMENTS, raidKey) &&
    RAID_REQUIREMENTS[raidKey]?.retired === true
  );
}

export function hasRaidMode(raidKey, modeKey) {
  const normalizedModeKey = normalizeModeKey(modeKey);
  if (!normalizedModeKey || !Object.hasOwn(RAID_REQUIREMENTS, raidKey)) return false;
  if (isRetiredRaid(raidKey)) return false;
  const modes = RAID_REQUIREMENTS[raidKey]?.modes;
  return Boolean(modes && Object.hasOwn(modes, normalizedModeKey) && modes[normalizedModeKey]);
}

export function isSelectableMode(raidKey, modeKey) {
  const normalizedModeKey = normalizeModeKey(modeKey);
  if (!normalizedModeKey || !Object.hasOwn(RAID_REQUIREMENTS, raidKey)) return false;
  if (isRetiredRaid(raidKey)) return false;
  const modes = RAID_REQUIREMENTS[raidKey]?.modes;
  const mode = modes && Object.hasOwn(modes, normalizedModeKey) ? modes[normalizedModeKey] : null;
  return Boolean(mode && mode.selectable !== false);
}

export const RAID_REQUIREMENTS = installSoloModes({
  // Retired from active play: excluded from RAID_ORDER, requirement lists/maps,
  // pickers, gold slots, and syncs, while kept in the catalog so stored
  // assignedRaids.armoche entries survive saves.
  armoche: {
    label: 'Act 4',
    retired: true,
    gates: ['G1', 'G2'],
    supportsSolo: true,
    modes: {
      normal: { label: 'Normal', minItemLevel: 1700, gold: { G1: 10000, G2: 17000 }, goldFactor: 0.5 },
      hard: { label: 'Hard', minItemLevel: 1720, gold: { G1: 13500, G2: 24500 } },
    },
  },
  kazeros: {
    label: 'Kazeros',
    gates: ['G1', 'G2'],
    supportsSolo: true,
    modes: {
      normal: { label: 'Normal', minItemLevel: 1710, gold: { G1: 11000, G2: 21000 }, goldFactor: 0.5 },
      hard: { label: 'Hard', minItemLevel: 1730, gold: { G1: 16000, G2: 32000 } },
    },
  },
  serca: {
    label: 'Serca',
    gates: ['G1', 'G2'],
    supportsSolo: true,
    modes: {
      normal: { label: 'Normal', minItemLevel: 1710, gold: { G1: 13000, G2: 19000 }, goldFactor: 0.5 },
      hard: { label: 'Hard', minItemLevel: 1730, gold: { G1: 17500, G2: 26500 } },
      nightmare: { label: 'Nightmare', minItemLevel: 1740, gold: { G1: 21000, G2: 33000 } },
    },
  },
  horizon: {
    label: 'Horizon',
    gates: ['G1', 'G2'],
    supportsSolo: false,
    modes: {
      normal: {
        label: 'Level 1',
        minItemLevel: 1700,
        gold: { G1: 13500, G2: 16500 },
        boundGold: CHARACTER_BOUND_GOLD,
        selectable: false,
      },
      hard: {
        label: 'Level 2',
        minItemLevel: 1720,
        gold: { G1: 16000, G2: 24000 },
        boundGold: CHARACTER_BOUND_GOLD,
        selectable: false,
      },
      nightmare: {
        label: 'Level 3',
        minItemLevel: 1750,
        gold: { G1: 20000, G2: 30000 },
        boundGold: CHARACTER_BOUND_GOLD,
      },
    },
  },
  belgardin: {
    label: 'Belgardin',
    gates: ['G1', 'G2'],
    supportsSolo: true,
    modes: {
      normal: { label: 'Normal', minItemLevel: 1750, gold: { G1: 20000, G2: 30000 }, goldFactor: 0.5 },
      hard: { label: 'Hard', minItemLevel: 1770, gold: { G1: 25000, G2: 37000 } },
      nightmare: { label: 'Nightmare', minItemLevel: 1780, gold: { G1: 30000, G2: 45000 } },
    },
  },
});

// Every catalog key, retired raids included: needed so stored legacy entries
// under assignedRaids survive mutations without being dropped.
export const ALL_RAID_KEYS = Object.freeze(Object.keys(RAID_REQUIREMENTS));

// Canonical progression order for active raids (Kazeros -> Serca -> Horizon ->
// Belgardin). Drives Raid Check, Gold Overview, Member Stats, Local Sync, and resets.
export const RAID_ORDER = ALL_RAID_KEYS.filter((raidKey) => !isRetiredRaid(raidKey));

export function getRaidLabel(raidKey) {
  return RAID_REQUIREMENTS[raidKey]?.label || String(raidKey || '');
}

export function getRaidModeDisplayLabel(raidKey, modeKey) {
  const normalizedMode = normalizeModeKey(modeKey);
  const mode = RAID_REQUIREMENTS[raidKey]?.modes?.[normalizedMode];
  if (mode?.label) return mode.label;
  if (!normalizedMode) return '';
  return normalizedMode.charAt(0).toUpperCase() + normalizedMode.slice(1);
}

export function getGatesForRaid(raidKey) {
  return RAID_REQUIREMENTS[raidKey]?.gates || ['G1', 'G2'];
}

export function getRaidRequirementList() {
  const list = [];
  for (const [raidKey, raidGroup] of Object.entries(RAID_REQUIREMENTS)) {
    if (raidGroup?.retired === true) continue;
    for (const [modeKey, mode] of Object.entries(raidGroup.modes || {})) {
      list.push({
        value: `${raidKey}_${modeKey}`,
        label: `${raidGroup.label} ${mode.label}`,
        minItemLevel: mode.minItemLevel,
        raidKey,
        modeKey,
        selectable: isSelectableMode(raidKey, modeKey),
      });
    }
  }
  return list;
}

export function getRaidRequirementMap() {
  return Object.assign(
    Object.create(null),
    Object.fromEntries(
      getRaidRequirementList().map((raid) => [
        raid.value,
        {
          label: raid.label,
          minItemLevel: raid.minItemLevel,
          raidKey: raid.raidKey,
          modeKey: raid.modeKey,
        },
      ]),
    ),
  );
}

export function getBaseGoldForGate(raidKey, modeKey, gate) {
  const mode = RAID_REQUIREMENTS[raidKey]?.modes?.[normalizeModeKey(modeKey)];
  if (!mode || !mode.gold) return 0;
  return Number(mode.gold[gate]) || 0;
}

export function isGoldBound(raidKey, modeKey) {
  return Boolean(RAID_REQUIREMENTS[raidKey]?.modes?.[normalizeModeKey(modeKey)]?.boundGold);
}

export function getGoldForGate(raidKey, modeKey, gate) {
  const mode = RAID_REQUIREMENTS[raidKey]?.modes?.[normalizeModeKey(modeKey)];
  const base = getBaseGoldForGate(raidKey, modeKey, gate);
  if (base <= 0) return 0;
  const factor = Number(mode?.goldFactor ?? mode?.boundGold?.factor ?? 1);
  return Math.round(base * (Number.isFinite(factor) ? factor : 1));
}

export function getBoundGoldForGate(raidKey, modeKey, gate) {
  const base = getBaseGoldForGate(raidKey, modeKey, gate);
  if (base <= 0) return 0;
  if (isGoldBound(raidKey, modeKey)) return base;
  return Math.max(0, base - getGoldForGate(raidKey, modeKey, gate));
}

export function getGateGoldParts(raidKey, modeKey, gate) {
  const bound = getBoundGoldForGate(raidKey, modeKey, gate);
  const unbound = isGoldBound(raidKey, modeKey) ? 0 : getGoldForGate(raidKey, modeKey, gate);
  return { gold: unbound + bound, bound };
}

const RAID_SORT_INDEX = new Map(RAID_ORDER.map((raidKey, raidIndex) => [raidKey, raidIndex]));
const MODE_SORT_INDEX_BY_RAID = new Map(
  RAID_ORDER.map((raidKey) => [
    raidKey,
    new Map(Object.keys(RAID_REQUIREMENTS[raidKey]?.modes || {}).map((modeKey, modeIndex) => [modeKey, modeIndex])),
  ]),
);

export function raidModeSortRank(raidKey, modeKey) {
  const raidIdx = RAID_SORT_INDEX.get(raidKey);
  const modeIdx = MODE_SORT_INDEX_BY_RAID.get(raidKey)?.get(normalizeModeKey(modeKey));
  return (raidIdx ?? 99) * 100 + (modeIdx ?? 99);
}

export function compareRaidModeOrder(a, b) {
  return raidModeSortRank(a?.raidKey, a?.modeKey) - raidModeSortRank(b?.raidKey, b?.modeKey);
}

export function compareRaidModeOrderDesc(a, b) {
  return raidModeSortRank(b?.raidKey, b?.modeKey) - raidModeSortRank(a?.raidKey, a?.modeKey);
}
