export type Part1SlotKey =
  | 'weapon'
  | 'helmet'
  | 'shoulders'
  | 'chestpiece'
  | 'pants'
  | 'gloves';

export type GearQuality =
  | 'Base'
  | 'Uncommon'
  | 'Rare'
  | 'Epic'
  | 'Legendary'
  | 'Relic'
  | 'Ancient';

export type GearSide = 'left' | 'right';

export interface Part1GearInputs {
  weapon: number;
  helmet: number;
  shoulders: number;
  chestpiece: number;
  pants: number;
  gloves: number;
}

export interface Part1SlotMeta {
  key: Part1SlotKey;
  label: string;
  targets: string[];
}

export interface RoundingBracket {
  minExclusive: number;
  maxInclusive: number;
  tier: 'T1' | 'T2' | 'T3' | 'T4';
  quality: GearQuality;
  refineLevel: number;
  newIlvl: number;
  isLeapfrog?: boolean;
}

export interface PieceConversionResult {
  inputIlvl: number;
  tier: 'T1' | 'T2' | 'T3' | 'T4';
  quality: GearQuality;
  refineLevel: number;
  newIlvl: number;
  isLeapfrog: boolean;
  isSiderealRange: boolean;
  bracketLabel: string;
}

export interface Part2SlotMapping {
  slotId: string;
  slotName: string;
  sourceKey: Part1SlotKey;
  sourceLabel: string;
  side: GearSide;
  systemLabel: 'Slot-based Honing' | 'Magick Infusion';
  note?: string;
}

export interface ConvertedSlotResult extends Part2SlotMapping, PieceConversionResult {}

export interface CharnierDifficultyStatus {
  name: 'Normal' | 'Hard' | 'Master' | 'Nightmare';
  requiredIlvl: number;
  modeTag: string;
  unlocked: boolean;
  gap: number;
}

export interface GearConversionSummary {
  oldAvg: number;
  newAvg: number;
  delta: number;
  hasLeapfrog: boolean;
  leapfrogSlotCount: number;
  hasSiderealRange: boolean;
  slots: ConvertedSlotResult[];
  leftSlots: ConvertedSlotResult[];
  rightSlots: ConvertedSlotResult[];
  charnier: CharnierDifficultyStatus[];
  highestCharnier: CharnierDifficultyStatus | null;
  nextCharnier: CharnierDifficultyStatus | null;
}

export const PART1_SLOTS: Part1SlotMeta[] = [
  {
    key: 'weapon',
    label: 'Weapon',
    targets: ['Weapon', 'Vambraces', 'Belt', 'Halidom (Relic)', 'Sigil (Insignia)', 'Bracelet'],
  },
  {
    key: 'helmet',
    label: 'Helmet',
    targets: ['Helm', 'Necklace'],
  },
  {
    key: 'shoulders',
    label: 'Shoulders',
    targets: ['Pauldrons', 'Earring 1'],
  },
  {
    key: 'chestpiece',
    label: 'Chestpiece',
    targets: ['Chestpiece', 'Earring 2'],
  },
  {
    key: 'pants',
    label: 'Pants',
    targets: ['Pants', 'Ring 1'],
  },
  {
    key: 'gloves',
    label: 'Gloves',
    targets: ['Gloves', 'Ring 2'],
  },
];

export const PART2_SLOT_MAPPINGS: Part2SlotMapping[] = [
  // Left 8 slots — Slot-based Honing
  {
    slotId: 'p2-weapon',
    slotName: 'Weapon',
    sourceKey: 'weapon',
    sourceLabel: 'Weapon',
    side: 'left',
    systemLabel: 'Slot-based Honing',
  },
  {
    slotId: 'p2-vambraces',
    slotName: 'Vambraces',
    sourceKey: 'weapon',
    sourceLabel: 'Weapon',
    side: 'left',
    systemLabel: 'Slot-based Honing',
  },
  {
    slotId: 'p2-belt',
    slotName: 'Belt',
    sourceKey: 'weapon',
    sourceLabel: 'Weapon',
    side: 'left',
    systemLabel: 'Slot-based Honing',
    note: 'Honing từ 0',
  },
  {
    slotId: 'p2-helm',
    slotName: 'Helm',
    sourceKey: 'helmet',
    sourceLabel: 'Helmet',
    side: 'left',
    systemLabel: 'Slot-based Honing',
  },
  {
    slotId: 'p2-pauldrons',
    slotName: 'Pauldrons',
    sourceKey: 'shoulders',
    sourceLabel: 'Shoulders',
    side: 'left',
    systemLabel: 'Slot-based Honing',
  },
  {
    slotId: 'p2-chestpiece',
    slotName: 'Chestpiece',
    sourceKey: 'chestpiece',
    sourceLabel: 'Chestpiece',
    side: 'left',
    systemLabel: 'Slot-based Honing',
  },
  {
    slotId: 'p2-pants',
    slotName: 'Pants',
    sourceKey: 'pants',
    sourceLabel: 'Pants',
    side: 'left',
    systemLabel: 'Slot-based Honing',
  },
  {
    slotId: 'p2-gloves',
    slotName: 'Gloves',
    sourceKey: 'gloves',
    sourceLabel: 'Gloves',
    side: 'left',
    systemLabel: 'Slot-based Honing',
  },
  // Right 8 slots — Magick Infusion
  {
    slotId: 'p2-halidom',
    slotName: 'Halidom (Relic)',
    sourceKey: 'weapon',
    sourceLabel: 'Weapon',
    side: 'right',
    systemLabel: 'Magick Infusion',
  },
  {
    slotId: 'p2-sigil',
    slotName: 'Sigil (Insignia)',
    sourceKey: 'weapon',
    sourceLabel: 'Weapon',
    side: 'right',
    systemLabel: 'Magick Infusion',
  },
  {
    slotId: 'p2-bracelet',
    slotName: 'Bracelet',
    sourceKey: 'weapon',
    sourceLabel: 'Weapon',
    side: 'right',
    systemLabel: 'Magick Infusion',
  },
  {
    slotId: 'p2-necklace',
    slotName: 'Necklace',
    sourceKey: 'helmet',
    sourceLabel: 'Helmet',
    side: 'right',
    systemLabel: 'Magick Infusion',
  },
  {
    slotId: 'p2-earring-1',
    slotName: 'Earring 1',
    sourceKey: 'shoulders',
    sourceLabel: 'Shoulders',
    side: 'right',
    systemLabel: 'Magick Infusion',
  },
  {
    slotId: 'p2-earring-2',
    slotName: 'Earring 2',
    sourceKey: 'chestpiece',
    sourceLabel: 'Chestpiece',
    side: 'right',
    systemLabel: 'Magick Infusion',
  },
  {
    slotId: 'p2-ring-1',
    slotName: 'Ring 1',
    sourceKey: 'pants',
    sourceLabel: 'Pants',
    side: 'right',
    systemLabel: 'Magick Infusion',
  },
  {
    slotId: 'p2-ring-2',
    slotName: 'Ring 2',
    sourceKey: 'gloves',
    sourceLabel: 'Gloves',
    side: 'right',
    systemLabel: 'Magick Infusion',
  },
];

export const GEAR_PRESETS = [
  { ilvl: 1680, label: '1680', note: 'Alt T4 Early' },
  { ilvl: 1720, label: '1720', note: 'Mid T4' },
  { ilvl: 1775, label: '1775', note: 'Mốc nhảy cóc Relic' },
  { ilvl: 1795, label: '1795', note: 'Endgame Ancient' },
] as const;

export const CHARNIER_DIFFICULTIES = [
  { name: 'Normal' as const, requiredIlvl: 1740, modeTag: 'Solo-only' },
  { name: 'Hard' as const, requiredIlvl: 1765, modeTag: 'Solo AI / Party' },
  { name: 'Master' as const, requiredIlvl: 1790, modeTag: 'AI Companion max' },
  { name: 'Nightmare' as const, requiredIlvl: 1815, modeTag: 'Thuần Party' },
];

export const ROUNDING_BRACKETS: RoundingBracket[] = [
  // T1 (>50 - 250)
  { minExclusive: 50, maxInclusive: 100, tier: 'T1', quality: 'Uncommon', refineLevel: 0, newIlvl: 100 },
  { minExclusive: 100, maxInclusive: 150, tier: 'T1', quality: 'Rare', refineLevel: 0, newIlvl: 150 },
  { minExclusive: 150, maxInclusive: 200, tier: 'T1', quality: 'Epic', refineLevel: 0, newIlvl: 200 },
  { minExclusive: 200, maxInclusive: 250, tier: 'T1', quality: 'Legendary', refineLevel: 0, newIlvl: 250 },
  // T2 (>250 - 1000)
  { minExclusive: 250, maxInclusive: 600, tier: 'T2', quality: 'Uncommon', refineLevel: 0, newIlvl: 600 },
  { minExclusive: 600, maxInclusive: 700, tier: 'T2', quality: 'Rare', refineLevel: 0, newIlvl: 700 },
  { minExclusive: 700, maxInclusive: 800, tier: 'T2', quality: 'Epic', refineLevel: 0, newIlvl: 800 },
  { minExclusive: 800, maxInclusive: 900, tier: 'T2', quality: 'Legendary', refineLevel: 0, newIlvl: 900 },
  { minExclusive: 900, maxInclusive: 1000, tier: 'T2', quality: 'Relic', refineLevel: 0, newIlvl: 1000 },
  // T3 (>1000 - 1600)
  { minExclusive: 1000, maxInclusive: 1200, tier: 'T3', quality: 'Uncommon', refineLevel: 0, newIlvl: 1200 },
  { minExclusive: 1200, maxInclusive: 1300, tier: 'T3', quality: 'Rare', refineLevel: 0, newIlvl: 1300 },
  { minExclusive: 1300, maxInclusive: 1400, tier: 'T3', quality: 'Epic', refineLevel: 0, newIlvl: 1400 },
  { minExclusive: 1400, maxInclusive: 1500, tier: 'T3', quality: 'Legendary', refineLevel: 0, newIlvl: 1500 },
  { minExclusive: 1500, maxInclusive: 1600, tier: 'T3', quality: 'Relic', refineLevel: 0, newIlvl: 1600 },
  // T4 Uncommon (>1600 - 1695)
  { minExclusive: 1600, maxInclusive: 1675, tier: 'T4', quality: 'Uncommon', refineLevel: 0, newIlvl: 1675 },
  { minExclusive: 1675, maxInclusive: 1680, tier: 'T4', quality: 'Uncommon', refineLevel: 1, newIlvl: 1680 },
  { minExclusive: 1680, maxInclusive: 1685, tier: 'T4', quality: 'Uncommon', refineLevel: 2, newIlvl: 1685 },
  { minExclusive: 1685, maxInclusive: 1690, tier: 'T4', quality: 'Uncommon', refineLevel: 3, newIlvl: 1690 },
  { minExclusive: 1690, maxInclusive: 1695, tier: 'T4', quality: 'Uncommon', refineLevel: 4, newIlvl: 1695 },
  // T4 Rare (>1695 - 1720)
  { minExclusive: 1695, maxInclusive: 1700, tier: 'T4', quality: 'Rare', refineLevel: 0, newIlvl: 1700 },
  { minExclusive: 1700, maxInclusive: 1705, tier: 'T4', quality: 'Rare', refineLevel: 1, newIlvl: 1705 },
  { minExclusive: 1705, maxInclusive: 1710, tier: 'T4', quality: 'Rare', refineLevel: 2, newIlvl: 1710 },
  { minExclusive: 1710, maxInclusive: 1715, tier: 'T4', quality: 'Rare', refineLevel: 3, newIlvl: 1715 },
  { minExclusive: 1715, maxInclusive: 1720, tier: 'T4', quality: 'Rare', refineLevel: 4, newIlvl: 1720 },
  // T4 Epic (>1720 - 1745)
  { minExclusive: 1720, maxInclusive: 1725, tier: 'T4', quality: 'Epic', refineLevel: 0, newIlvl: 1725 },
  { minExclusive: 1725, maxInclusive: 1730, tier: 'T4', quality: 'Epic', refineLevel: 1, newIlvl: 1730 },
  { minExclusive: 1730, maxInclusive: 1735, tier: 'T4', quality: 'Epic', refineLevel: 2, newIlvl: 1735 },
  { minExclusive: 1735, maxInclusive: 1740, tier: 'T4', quality: 'Epic', refineLevel: 3, newIlvl: 1740 },
  { minExclusive: 1740, maxInclusive: 1745, tier: 'T4', quality: 'Epic', refineLevel: 4, newIlvl: 1745 },
  // T4 Legendary (>1745 - 1770)
  { minExclusive: 1745, maxInclusive: 1750, tier: 'T4', quality: 'Legendary', refineLevel: 0, newIlvl: 1750 },
  { minExclusive: 1750, maxInclusive: 1755, tier: 'T4', quality: 'Legendary', refineLevel: 1, newIlvl: 1755 },
  { minExclusive: 1755, maxInclusive: 1760, tier: 'T4', quality: 'Legendary', refineLevel: 2, newIlvl: 1760 },
  { minExclusive: 1760, maxInclusive: 1765, tier: 'T4', quality: 'Legendary', refineLevel: 3, newIlvl: 1765 },
  { minExclusive: 1765, maxInclusive: 1770, tier: 'T4', quality: 'Legendary', refineLevel: 4, newIlvl: 1770 },
  // T4 Leapfrog Relic & Ancient (>1770 - 1800)
  { minExclusive: 1770, maxInclusive: 1775, tier: 'T4', quality: 'Relic', refineLevel: 2, newIlvl: 1785, isLeapfrog: true },
  { minExclusive: 1775, maxInclusive: 1780, tier: 'T4', quality: 'Relic', refineLevel: 3, newIlvl: 1790, isLeapfrog: true },
  { minExclusive: 1780, maxInclusive: 1785, tier: 'T4', quality: 'Relic', refineLevel: 4, newIlvl: 1795, isLeapfrog: true },
  { minExclusive: 1785, maxInclusive: 1790, tier: 'T4', quality: 'Ancient', refineLevel: 0, newIlvl: 1800, isLeapfrog: true },
  { minExclusive: 1790, maxInclusive: 1795, tier: 'T4', quality: 'Ancient', refineLevel: 2, newIlvl: 1810, isLeapfrog: true },
  { minExclusive: 1795, maxInclusive: 1800, tier: 'T4', quality: 'Ancient', refineLevel: 3, newIlvl: 1815, isLeapfrog: true },
];

export function createUniformPreset(ilvl: number): Part1GearInputs {
  return {
    weapon: ilvl,
    helmet: ilvl,
    shoulders: ilvl,
    chestpiece: ilvl,
    pants: ilvl,
    gloves: ilvl,
  };
}

export function sanitizeIlvl(raw: number): number {
  if (!Number.isFinite(raw) || raw < 0) return 0;
  return raw;
}

export function convertPieceItemLevel(rawIlvl: number): PieceConversionResult {
  const inputIlvl = sanitizeIlvl(rawIlvl);

  if (inputIlvl <= 50) {
    return {
      inputIlvl,
      tier: 'T1',
      quality: 'Base',
      refineLevel: 0,
      newIlvl: 50,
      isLeapfrog: false,
      isSiderealRange: false,
      bracketLabel: '≤50',
    };
  }

  for (const bracket of ROUNDING_BRACKETS) {
    if (inputIlvl > bracket.minExclusive && inputIlvl <= bracket.maxInclusive) {
      return {
        inputIlvl,
        tier: bracket.tier,
        quality: bracket.quality,
        refineLevel: bracket.refineLevel,
        newIlvl: bracket.newIlvl,
        isLeapfrog: Boolean(bracket.isLeapfrog),
        isSiderealRange: false,
        bracketLabel: `>${bracket.minExclusive}–${bracket.maxInclusive}`,
      };
    }
  }

  return {
    inputIlvl,
    tier: 'T4',
    quality: 'Ancient',
    refineLevel: 3,
    newIlvl: 1815,
    isLeapfrog: true,
    isSiderealRange: true,
    bracketLabel: '>1800 (Sidereal)',
  };
}

export function calculateGearConversion(inputs: Part1GearInputs): GearConversionSummary {
  const pieceResults: Record<Part1SlotKey, PieceConversionResult> = {
    weapon: convertPieceItemLevel(inputs.weapon),
    helmet: convertPieceItemLevel(inputs.helmet),
    shoulders: convertPieceItemLevel(inputs.shoulders),
    chestpiece: convertPieceItemLevel(inputs.chestpiece),
    pants: convertPieceItemLevel(inputs.pants),
    gloves: convertPieceItemLevel(inputs.gloves),
  };

  const oldSum =
    sanitizeIlvl(inputs.weapon) +
    sanitizeIlvl(inputs.helmet) +
    sanitizeIlvl(inputs.shoulders) +
    sanitizeIlvl(inputs.chestpiece) +
    sanitizeIlvl(inputs.pants) +
    sanitizeIlvl(inputs.gloves);
  const oldAvg = Math.round((oldSum / 6) * 100) / 100;

  const slots: ConvertedSlotResult[] = PART2_SLOT_MAPPINGS.map((mapping) => ({
    ...mapping,
    ...pieceResults[mapping.sourceKey],
  }));

  const newSum = slots.reduce((acc, slot) => acc + slot.newIlvl, 0);
  const newAvg = Math.round((newSum / 16) * 100) / 100;
  const delta = Math.round((newAvg - oldAvg) * 100) / 100;

  const leapfrogSlotCount = slots.filter((s) => s.isLeapfrog).length;
  const hasLeapfrog = leapfrogSlotCount > 0;
  const hasSiderealRange = slots.some((s) => s.isSiderealRange);

  const charnier: CharnierDifficultyStatus[] = CHARNIER_DIFFICULTIES.map((diff) => ({
    ...diff,
    unlocked: newAvg >= diff.requiredIlvl,
    gap: Math.max(0, Math.round((diff.requiredIlvl - newAvg) * 100) / 100),
  }));

  const unlockedList = charnier.filter((d) => d.unlocked);
  const highestCharnier = unlockedList.length > 0 ? unlockedList[unlockedList.length - 1] : null;
  const nextCharnier = charnier.find((d) => !d.unlocked) ?? null;

  return {
    oldAvg,
    newAvg,
    delta,
    hasLeapfrog,
    leapfrogSlotCount,
    hasSiderealRange,
    slots,
    leftSlots: slots.filter((s) => s.side === 'left'),
    rightSlots: slots.filter((s) => s.side === 'right'),
    charnier,
    highestCharnier,
    nextCharnier,
  };
}
