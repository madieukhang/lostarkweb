import {
  RAID_ORDER,
  RAID_REQUIREMENTS,
  getGatesForRaid,
  getRaidLabel,
  getRaidModeDisplayLabel,
  isRetiredRaid,
  normalizeModeKey,
} from '../raidCheck/raidCatalog.js';

/**
 * Boss display name -> { raidKey, gate }.
 * Mirrors `lostark-manage-raid-bot/bot/domain/raid-catalog.js` (`BOSS_TO_RAID_GATE`).
 */
export const BOSS_TO_RAID_GATE = new Map([
  ['Brelshaza, Ember in the Ashes', { raidKey: 'armoche', gate: 'G1' }],
  ['Armoche, Sentinel of the Abyss', { raidKey: 'armoche', gate: 'G2' }],

  ['Abyss Lord Kazeros', { raidKey: 'kazeros', gate: 'G1' }],
  ['Archdemon Kazeros', { raidKey: 'kazeros', gate: 'G2' }],
  ['Death Incarnate Kazeros', { raidKey: 'kazeros', gate: 'G2' }],

  ['Witch of Agony, Serca', { raidKey: 'serca', gate: 'G1' }],
  ['Corvus Tul Rak', { raidKey: 'serca', gate: 'G2' }],

  ['Archbishop Arcenos', { raidKey: 'horizon', gate: 'G1' }],
  ['Arcenos, Vanguard of Fanaticism', { raidKey: 'horizon', gate: 'G2' }],

  ['Belgardin, Arbiter of Death', { raidKey: 'belgardin', gate: 'G1' }],
  ['Phaetus An Kragma', { raidKey: 'belgardin', gate: 'G2' }],
]);

/**
 * LOA Logs difficulty aliases -> canonical RaidManage modeKey.
 * Mirrors `CORE_MODE_ALIASES` + `LOA_LOGS_MODE_ALIASES` from
 * `lostark-manage-raid-bot/bot/domain/difficulty-aliases.js`.
 */
export const DIFFICULTY_TO_MODE_KEY = Object.freeze({
  normal: 'normal',
  nor: 'normal',
  nm: 'normal',
  'level 1': 'normal',
  level1: 'normal',
  l1: 'normal',
  solo: 'solo',
  'solo mode': 'solo',
  hard: 'hard',
  hm: 'hard',
  'level 2': 'hard',
  level2: 'hard',
  l2: 'hard',
  nightmare: 'nightmare',
  '9m': 'nightmare',
  'level 3': 'nightmare',
  level3: 'nightmare',
  l3: 'nightmare',
  trial: 'nightmare',
  inferno: 'nightmare',
  tf: 'nightmare',
  'the first': 'nightmare',
});

const NUMERIC_CLASS_META = Object.freeze({
  102: { bibleId: 'berserker', className: 'Berserker' },
  103: { bibleId: 'destroyer', className: 'Destroyer' },
  104: { bibleId: 'warlord', className: 'Gunlancer' },
  105: { bibleId: 'holyknight', className: 'Paladin' },
  112: { bibleId: 'berserker_female', className: 'Slayer' },
  113: { bibleId: 'holyknight_female', className: 'Valkyrie' },
  202: { bibleId: 'arcana', className: 'Arcanist' },
  203: { bibleId: 'summoner', className: 'Summoner' },
  204: { bibleId: 'bard', className: 'Bard' },
  205: { bibleId: 'elemental_master', className: 'Sorceress' },
  302: { bibleId: 'battle_master', className: 'Wardancer' },
  303: { bibleId: 'infighter', className: 'Scrapper' },
  304: { bibleId: 'soulmaster', className: 'Soulfist' },
  305: { bibleId: 'lance_master', className: 'Glaivier' },
  312: { bibleId: 'battle_master_male', className: 'Striker' },
  313: { bibleId: 'infighter_male', className: 'Breaker' },
  402: { bibleId: 'blade', className: 'Deathblade' },
  403: { bibleId: 'demonic', className: 'Shadow Hunter' },
  404: { bibleId: 'reaper', className: 'Reaper' },
  405: { bibleId: 'soul_eater', className: 'Souleater' },
  502: { bibleId: 'hawk_eye', className: 'Sharpshooter' },
  503: { bibleId: 'devil_hunter', className: 'Deadeye' },
  504: { bibleId: 'blaster', className: 'Artillerist' },
  505: { bibleId: 'scouter', className: 'Machinist' },
  512: { bibleId: 'devil_hunter_female', className: 'Gunslinger' },
  602: { bibleId: 'yinyangshi', className: 'Artist' },
  603: { bibleId: 'weather_artist', className: 'Aeromancer' },
  604: { bibleId: 'alchemist', className: 'Wildsoul' },
  701: { bibleId: 'dragon_knight', className: 'Guardian Knight' },
  702: { bibleId: 'dragon_knight', className: 'Guardian Knight' },
});

export function normalizeLocalSyncDifficulty(raw) {
  const key = String(raw || '').trim().toLowerCase();
  return Object.hasOwn(DIFFICULTY_TO_MODE_KEY, key) ? DIFFICULTY_TO_MODE_KEY[key] : null;
}

export function getRaidGateForBoss(bossName) {
  const key = String(bossName || '').trim();
  const target = BOSS_TO_RAID_GATE.get(key) || null;
  if (!target || isRetiredRaid(target.raidKey)) return null;
  return target;
}

export function getNumericClassInfo(classId) {
  const key = String(classId || '').trim();
  const meta = Object.hasOwn(NUMERIC_CLASS_META, key) ? NUMERIC_CLASS_META[key] : null;
  if (!meta) {
    return {
      numericId: key,
      bibleId: '',
      className: '',
      iconUrl: null,
    };
  }
  return {
    numericId: key,
    bibleId: meta.bibleId,
    className: meta.className,
    iconUrl: `/class-icons/${meta.bibleId}.png`,
  };
}

export function buildLocalSyncCatalog() {
  const raids = {};
  const modeOrder = [];

  for (const raidKey of RAID_ORDER) {
    const raid = RAID_REQUIREMENTS[raidKey];
    const modes = {};
    for (const [modeKey, mode] of Object.entries(raid?.modes || {})) {
      if (!modeOrder.includes(modeKey)) modeOrder.push(modeKey);
      modes[modeKey] = {
        label: getRaidModeDisplayLabel(raidKey, modeKey),
        minItemLevel: Number(mode?.minItemLevel) || 0,
        baseModeKey: mode?.baseModeKey || null,
        manualOnly: mode?.manualOnly === true,
        selectable: mode?.selectable !== false,
      };
    }
    raids[raidKey] = {
      label: getRaidLabel(raidKey),
      gates: [...getGatesForRaid(raidKey)],
      supportsSolo: raid?.supportsSolo === true,
      modes,
    };
  }

  const classesById = {};
  for (const classId of Object.keys(NUMERIC_CLASS_META)) {
    const info = getNumericClassInfo(classId);
    classesById[classId] = {
      bibleId: info.bibleId,
      className: info.className,
      iconUrl: info.iconUrl,
    };
  }

  return {
    version: 1,
    raidOrder: [...RAID_ORDER],
    modeOrder,
    raids,
    bossToRaidGate: [...BOSS_TO_RAID_GATE.entries()]
      .filter(([, target]) => !isRetiredRaid(target.raidKey))
      .map(([boss, target]) => [
        boss,
        { raidKey: target.raidKey, gate: target.gate },
      ]),
    difficultyToModeKey: { ...DIFFICULTY_TO_MODE_KEY },
    classesById,
  };
}

export { normalizeModeKey };
