// Pure PUG DPS grouper, formatter, sorter, and Artist-voice reason builder.
// Free of JSX, DOM globals, and `@/` aliases so Node unit tests import it directly.

import {
  collectRegisteredCharacterNameSet,
  isRealCharacterName,
  normalizeNameKey,
  resolveEligibleRaid,
} from './supportEvaluator.js';

const NUMERIC_CLASS_TO_ID = Object.freeze({
  102: 'berserker',
  103: 'destroyer',
  104: 'warlord',
  105: 'holyknight',
  112: 'berserker_female',
  113: 'holyknight_female',
  202: 'arcana',
  203: 'summoner',
  204: 'bard',
  205: 'elemental_master',
  302: 'battle_master',
  303: 'infighter',
  304: 'soulmaster',
  305: 'lance_master',
  312: 'battle_master_male',
  313: 'infighter_male',
  402: 'blade',
  403: 'demonic',
  404: 'reaper',
  405: 'soul_eater',
  502: 'hawk_eye',
  503: 'devil_hunter',
  504: 'blaster',
  505: 'scouter',
  512: 'devil_hunter_female',
  602: 'yinyangshi',
  603: 'weather_artist',
  604: 'alchemist',
  612: 'dimension_master',
  701: 'dragon_knight',
  702: 'dragon_knight',
});

const CLASS_NAME_TO_ID = Object.freeze({
  berserker: 'berserker',
  destroyer: 'destroyer',
  gunlancer: 'warlord',
  warlord: 'warlord',
  paladin: 'holyknight',
  holyknight: 'holyknight',
  slayer: 'berserker_female',
  berserkerfemale: 'berserker_female',
  valkyrie: 'holyknight_female',
  holyknightfemale: 'holyknight_female',
  arcanist: 'arcana',
  arcana: 'arcana',
  summoner: 'summoner',
  bard: 'bard',
  sorceress: 'elemental_master',
  elementalmaster: 'elemental_master',
  wardancer: 'battle_master',
  battlemaster: 'battle_master',
  scrapper: 'infighter',
  infighter: 'infighter',
  soulfist: 'soulmaster',
  soulmaster: 'soulmaster',
  forcemaster: 'soulmaster',
  glaivier: 'lance_master',
  lancemaster: 'lance_master',
  striker: 'battle_master_male',
  battlemastermale: 'battle_master_male',
  breaker: 'infighter_male',
  infightermale: 'infighter_male',
  deathblade: 'blade',
  blade: 'blade',
  shadowhunter: 'demonic',
  demonic: 'demonic',
  reaper: 'reaper',
  souleater: 'soul_eater',
  sharpshooter: 'hawk_eye',
  hawkeye: 'hawk_eye',
  deadeye: 'devil_hunter',
  devilhunter: 'devil_hunter',
  artillerist: 'blaster',
  blaster: 'blaster',
  machinist: 'scouter',
  scouter: 'scouter',
  gunslinger: 'devil_hunter_female',
  devilhunterfemale: 'devil_hunter_female',
  artist: 'yinyangshi',
  yinyangshi: 'yinyangshi',
  aeromancer: 'weather_artist',
  weatherartist: 'weather_artist',
  wildsoul: 'alchemist',
  alchemist: 'alchemist',
  dimensionalist: 'dimension_master',
  dimensionmaster: 'dimension_master',
  guardianknight: 'dragon_knight',
  dragonknight: 'dragon_knight',
});

const DISPLAY_CLASS_NAMES = Object.freeze({
  demonic: 'Shadow Hunter',
  dragon_knight: 'Guardian Knight',
  dimension_master: 'Dimensionalist',
});

const COMPACT_MODE_LABELS = Object.freeze({
  normal: 'Nor',
  hard: 'Hard',
  nightmare: 'NM',
});

export function resolveDpsClassId(className, numericClassId = 0) {
  const num = Number(numericClassId);
  if (Number.isInteger(num) && Object.hasOwn(NUMERIC_CLASS_TO_ID, num)) {
    return NUMERIC_CLASS_TO_ID[num];
  }
  const compact = String(className || '').trim().toLowerCase().replace(/[^a-z]/g, '');
  if (compact && Object.hasOwn(CLASS_NAME_TO_ID, compact)) {
    return CLASS_NAME_TO_ID[compact];
  }
  return '';
}

export function formatDpsNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '—';
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${Math.round(num / 1_000)}K`;
  return String(Math.round(num));
}

export function formatCombatPower(value) {
  const num = Math.round(Number(value) || 0);
  if (!Number.isFinite(num) || num <= 0) return '';
  return num.toLocaleString('en-US');
}

export function resolveDpsRaidInfo(raidKey, difficulty, catalog = null) {
  const rKey = String(raidKey || '').trim().toLowerCase();
  const dKey = String(difficulty || '').trim().toLowerCase();
  if (!rKey || !dKey || dKey === 'solo') return null;

  const eligible = resolveEligibleRaid(rKey, dKey);
  if (eligible) return eligible;

  if (catalog?.raids) {
    if (!Object.hasOwn(catalog.raids, rKey)) return null;
    const cfg = catalog.raids[rKey];
    if (cfg?.modes && !Object.hasOwn(cfg.modes, dKey)) return null;
  }
  const raidCfg = catalog?.raids && Object.hasOwn(catalog.raids, rKey) ? catalog.raids[rKey] : null;
  const raidBaseLabel = raidCfg?.label || rKey.charAt(0).toUpperCase() + rKey.slice(1);
  const rawModeLabel =
    raidCfg?.modes && Object.hasOwn(raidCfg.modes, dKey) ? raidCfg.modes[dKey]?.label || '' : '';

  let modeShort = COMPACT_MODE_LABELS[dKey] || rawModeLabel || dKey;
  if (/^level\s*(\d)$/i.test(rawModeLabel)) {
    modeShort = `Lv${rawModeLabel.match(/^level\s*(\d)$/i)[1]}`;
  } else if (rawModeLabel.toLowerCase() === 'normal') {
    modeShort = 'Nor';
  } else if (rawModeLabel.toLowerCase() === 'nightmare') {
    modeShort = 'NM';
  }

  const gates =
    Array.isArray(raidCfg?.gates) && raidCfg.gates.length > 0
      ? [...raidCfg.gates]
      : ['G1', 'G2'];

  return {
    raidKey: rKey,
    label: `${raidBaseLabel} ${modeShort}`.trim(),
    gates,
  };
}

/**
 * Filter out guild roster members, deduplicate per (char, raid, gate), and
 * group by (char, raid) with DPS & nDPS aggregates.
 */
export function buildPugDpsGroups({
  candidates = [],
  snapshot = null,
  existingByName = {},
} = {}) {
  const registeredSet = collectRegisteredCharacterNameSet(snapshot);
  const catalog = snapshot?.catalog || null;

  const groupsByKey = new Map();
  const pugNameSet = new Map();
  let skippedGuildCount = 0;

  for (const candidate of Array.isArray(candidates) ? candidates : []) {
    const player = candidate?.player;
    const rawName = String(player?.name || '').trim();
    const nameKey = normalizeNameKey(rawName);
    if (!nameKey || !isRealCharacterName(rawName)) continue;

    if (registeredSet.has(nameKey)) {
      skippedGuildCount += 1;
      continue;
    }

    const raid = resolveDpsRaidInfo(candidate?.raidKey, candidate?.difficulty, catalog);
    if (!raid) continue;

    const dps = Math.round(Number(player?.dps) || 0);
    if (dps <= 0) continue;

    const rawNdps = player?.ndps;
    const ndpsNum = rawNdps === null || rawNdps === undefined ? NaN : Number(rawNdps);
    const ndps = Number.isFinite(ndpsNum) && ndpsNum > 0 ? Math.round(ndpsNum) : null;

    const gateName = String(candidate?.gate || '').trim().toUpperCase();
    if (!gateName) continue;

    const clearedAtMs = Number(candidate?.clearedAtMs) || 0;
    const itemLevel = Math.round(Number(player?.itemLevel) || 0);
    const combatPower = Math.round(Number(player?.combatPower) || 0);
    const rawClassName = String(player?.className || '').trim();
    const spec = String(player?.spec || '').trim();
    const classId = resolveDpsClassId(rawClassName, player?.classIdNum);
    const className = (classId && DISPLAY_CLASS_NAMES[classId]) || rawClassName;

    pugNameSet.set(nameKey, rawName);

    const groupKey = `${nameKey}::${raid.label}`;
    let group = groupsByKey.get(groupKey);
    if (!group) {
      group = {
        id: groupKey,
        nameKey,
        playerName: rawName,
        className,
        classId,
        spec,
        itemLevel,
        combatPower,
        raidKey: raid.raidKey,
        raidLabel: raid.label,
        requiredGates: raid.gates,
        latestClearedAtMs: clearedAtMs,
        gatesMap: new Map(),
      };
      groupsByKey.set(groupKey, group);
    } else {
      if (itemLevel > group.itemLevel) group.itemLevel = itemLevel;
      if (combatPower > group.combatPower) group.combatPower = combatPower;
      if (clearedAtMs > group.latestClearedAtMs) group.latestClearedAtMs = clearedAtMs;
      if (!group.spec && spec) group.spec = spec;
      if (!group.classId && classId) group.classId = classId;
    }

    const existingGate = group.gatesMap.get(gateName);
    if (existingGate && existingGate.clearedAtMs >= clearedAtMs) continue;

    group.gatesMap.set(gateName, {
      gate: gateName,
      encounterId: candidate?.encounterId ?? null,
      clearedAtMs,
      logsUrl: typeof candidate?.logsUrl === 'string' ? candidate.logsUrl.trim() : '',
      dps,
      ndps,
      formatted: {
        dps: formatDpsNumber(dps),
        ndps: formatDpsNumber(ndps),
      },
      isDead: Boolean(player?.isDead),
    });
  }

  const lookupMap = existingByName && typeof existingByName === 'object' ? existingByName : {};
  const groups = [];
  const summary = {
    total: 0,
    unlisted: 0,
    listed: 0,
    fullClear: 0,
    partial: 0,
    skippedGuildCount,
  };

  for (const rawGroup of groupsByKey.values()) {
    const gates = [...rawGroup.gatesMap.values()].sort((a, b) =>
      String(a.gate).localeCompare(String(b.gate)),
    );
    const isFullClear = gates.length >= rawGroup.requiredGates.length;
    const existing = lookupMap[rawGroup.nameKey] || null;
    const primaryLogsUrl = gates.map((g) => g.logsUrl).find(Boolean) || '';

    const avgDps =
      gates.length > 0
        ? Math.round(gates.reduce((sum, g) => sum + g.dps, 0) / gates.length)
        : 0;
    const ndpsGates = gates.filter((g) => typeof g.ndps === 'number' && g.ndps > 0);
    const avgNdps =
      ndpsGates.length > 0
        ? Math.round(ndpsGates.reduce((sum, g) => sum + g.ndps, 0) / ndpsGates.length)
        : null;

    summary.total += 1;
    if (existing) summary.listed += 1;
    else summary.unlisted += 1;
    if (isFullClear) summary.fullClear += 1;
    else summary.partial += 1;

    groups.push({
      id: rawGroup.id,
      nameKey: rawGroup.nameKey,
      playerName: rawGroup.playerName,
      className: rawGroup.className,
      classId: rawGroup.classId,
      spec: rawGroup.spec,
      itemLevel: rawGroup.itemLevel,
      combatPower: rawGroup.combatPower,
      raidKey: rawGroup.raidKey,
      raidLabel: rawGroup.raidLabel,
      requiredGates: rawGroup.requiredGates,
      latestClearedAtMs: rawGroup.latestClearedAtMs,
      gates,
      isFullClear,
      avgDps,
      avgNdps,
      existing,
      primaryLogsUrl,
    });
  }

  return {
    groups: sortPugDpsGroups(groups, 'recent'),
    summary,
    pugNames: [...pugNameSet.values()],
  };
}

export function sortPugDpsGroups(groups, sortBy = 'recent') {
  const list = Array.isArray(groups) ? [...groups] : [];
  const compareName = (a, b) =>
    a.playerName.localeCompare(b.playerName, 'vi', { sensitivity: 'base' });

  if (sortBy === 'ndps_desc') {
    return list.sort((a, b) => {
      const aHas = typeof a.avgNdps === 'number' && a.avgNdps > 0;
      const bHas = typeof b.avgNdps === 'number' && b.avgNdps > 0;
      if (aHas !== bHas) return aHas ? -1 : 1;
      if (aHas && bHas && b.avgNdps !== a.avgNdps) return b.avgNdps - a.avgNdps;
      if ((b.avgDps || 0) !== (a.avgDps || 0)) return (b.avgDps || 0) - (a.avgDps || 0);
      return (b.latestClearedAtMs || 0) - (a.latestClearedAtMs || 0) || compareName(a, b);
    });
  }

  if (sortBy === 'ndps_asc') {
    return list.sort((a, b) => {
      const aHas = typeof a.avgNdps === 'number' && a.avgNdps > 0;
      const bHas = typeof b.avgNdps === 'number' && b.avgNdps > 0;
      if (aHas !== bHas) return aHas ? -1 : 1;
      if (aHas && bHas && a.avgNdps !== b.avgNdps) return a.avgNdps - b.avgNdps;
      if ((a.avgDps || 0) !== (b.avgDps || 0)) return (a.avgDps || 0) - (b.avgDps || 0);
      return (b.latestClearedAtMs || 0) - (a.latestClearedAtMs || 0) || compareName(a, b);
    });
  }

  if (sortBy === 'dps_desc') {
    return list.sort(
      (a, b) =>
        (b.avgDps || 0) - (a.avgDps || 0) ||
        (b.latestClearedAtMs || 0) - (a.latestClearedAtMs || 0) ||
        compareName(a, b),
    );
  }

  if (sortBy === 'dps_asc') {
    return list.sort(
      (a, b) =>
        (a.avgDps || 0) - (b.avgDps || 0) ||
        (b.latestClearedAtMs || 0) - (a.latestClearedAtMs || 0) ||
        compareName(a, b),
    );
  }

  return list.sort(
    (a, b) =>
      (b.latestClearedAtMs || 0) - (a.latestClearedAtMs || 0) ||
      (b.avgNdps || 0) - (a.avgNdps || 0) ||
      compareName(a, b),
  );
}

const DPS_WHITELIST_REASONS = Object.freeze([
  'Artist soi log thấy đánh cháy máy luôn, gánh mượt cả raid~',
  'DPS đều tay từ đầu tới cuối, Artist chấm ngay một dấu sao nha~',
  'Gặp tay to đánh chắc thế này là Artist ghi liền vào sổ ngoan~',
  'nDPS đẹp mắt quá trời, đi cùng cứ gọi là yên tâm hết nấc~',
  'Artist lượn log nhặt được DPS đánh gọn gàng, giữ nhịp cực ổn nha~',
]);

const DPS_WATCHLIST_REASONS = Object.freeze([
  'Artist đánh dấu lại để theo dõi thêm vài trận nữa nha~',
  'Ghi chú nhẹ vào sổ theo dõi, gặp lại Artist soi kỹ hơn nè~',
  'Đánh tạm ổn thôi nên Artist để chế độ ngắm thêm nhé~',
  'Cứ ghim tạm vào danh sách theo dõi cho chắc ăn nha~',
]);

const DPS_BLACKLIST_REASONS = Object.freeze([
  'Artist soi log thấy damage tụt khá sâu so với mặt bằng chung',
  'nDPS thấp rõ qua từng gate theo log Artist rà được',
  'Cả trận đánh hụt nhịp, damage chưa đạt mức ổn định',
  'Artist kiểm lại từng gate mà DPS vẫn thấp kéo dài',
  'Mất nhịp đánh nhiều, damage không tương xứng trong raid',
]);

function pickVariant(variants, index) {
  if (!Array.isArray(variants) || variants.length === 0) return '';
  if (Number.isInteger(index)) {
    const safe = ((index % variants.length) + variants.length) % variants.length;
    return variants[safe];
  }
  return variants[Math.floor(Math.random() * variants.length)];
}

export function buildDefaultDpsListReason(group, targetType = 'white', options = {}) {
  if (!group) return '';
  const idx = options?.index;
  if (targetType === 'black') return pickVariant(DPS_BLACKLIST_REASONS, idx);
  if (targetType === 'watch') return pickVariant(DPS_WATCHLIST_REASONS, idx);
  return pickVariant(DPS_WHITELIST_REASONS, idx);
}
