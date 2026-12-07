export const CLASS_NAMES = {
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

const SUPPORT_CLASS_NAMES = new Set(['Bard', 'Paladin', 'Artist', 'Valkyrie']);

export function getClassName(classId) {
  if (!classId) return '';
  return CLASS_NAMES[classId] ?? String(classId).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function isSupportClass(classIdOrName) {
  const val = String(classIdOrName || '').trim();
  return SUPPORT_CLASS_IDS.has(val) || SUPPORT_CLASS_NAMES.has(val);
}

export function getClassIconUrl(classId) {
  if (!classId) return '';
  return `/class-icons/${encodeURIComponent(classId)}.png`;
}

export function formatItemLevel(itemLevel) {
  const num = Number(itemLevel);
  return Number.isFinite(num) && num > 0 ? num.toFixed(2) : '';
}

export function formatCombatScore(combatScore) {
  const text = String(combatScore || '').trim();
  if (!text || text === '?') return '';
  return /\sCP$/iu.test(text) ? text : `${text} CP`;
}

export function getRosterUrl(name) {
  return `https://lostark.bible/character/NA/${encodeURIComponent(String(name || '').trim())}/roster`;
}

export function formatShortDate(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export const STATUS_META = {
  black: {
    icon: '⛔',
    label: 'Blacklist',
    borderClass: 'border-l-red-500',
    badgeClass: 'border-red-500/30 bg-red-500/15 text-red-300',
    dotClass: 'bg-red-500',
    reasonBoxClass: 'border-red-500/20 bg-red-950/25',
  },
  watch: {
    icon: '⚠️',
    label: 'Watchlist',
    borderClass: 'border-l-amber-400',
    badgeClass: 'border-amber-400/30 bg-amber-400/15 text-amber-300',
    dotClass: 'bg-amber-400',
    reasonBoxClass: 'border-amber-400/20 bg-amber-950/20',
  },
  white: {
    icon: '✅',
    label: 'Whitelist',
    borderClass: 'border-l-emerald-500',
    badgeClass: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300',
    dotClass: 'bg-emerald-500',
    reasonBoxClass: 'border-emerald-500/20 bg-emerald-950/20',
  },
  trusted: {
    icon: '🛡️',
    label: 'Trusted',
    borderClass: 'border-l-violet-400',
    badgeClass: 'border-violet-400/30 bg-violet-500/15 text-violet-300',
    dotClass: 'bg-violet-400',
    reasonBoxClass: 'border-violet-500/20 bg-violet-950/20',
  },
  clean: {
    icon: '❓',
    label: 'Chưa có trong danh sách',
    borderClass: 'border-l-zinc-700',
    badgeClass: 'border-zinc-700 bg-zinc-800/80 text-zinc-400',
    dotClass: 'bg-zinc-500',
    reasonBoxClass: 'border-zinc-800 bg-zinc-900/60',
  },
};
