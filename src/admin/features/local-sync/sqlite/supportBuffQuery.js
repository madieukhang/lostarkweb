// Client-side SQLite reader for PUG Support buff extraction.
// Reads encounter.misc partyInfo, optional sync_logs.upstream_id, and candidate
// DPS damage_stats + skills blobs from a checkpointed encounters.db so buff and
// Bard Z1/Z2 denominators exclude hyperAwakeningDamage and special skill damage.

import { buildCatalogIndexes, getRaidGateForBoss, normalizeDifficulty } from '../diffEngine.js';
import {
  ANONYMOUS_NAME_RE,
  ELIGIBLE_RAID_MODES,
  buildDpsRowFromDamageStats,
  classifyPartyMemberRole,
  countSupportDeaths,
  normalizeText,
} from '../supportBuffShared.js';
import { listColumns, pickColumn, quoteIdent } from './sqliteSchema.js';

export { classifyPartyMemberRole };

const DEFAULT_ENCOUNTER_LIMIT = 256;
const ID_CHUNK_SIZE = 100;

// Normal is listed for Belgardin Normal only; ELIGIBLE_RAID_MODES drops other
// raids' Normal clears after the read.
const ELIGIBLE_DIFFICULTY_SQL_VALUES = Object.freeze([
  'normal',
  'hard',
  'nightmare',
  'nm',
  'level 3',
  'lv3',
]);

const REQUIRED_ENTITY_COLUMNS = Object.freeze([
  'encounter_id',
  'name',
  'class',
  'spec',
  'entity_type',
  'dps',
  'damage_stats',
  'skills',
]);

function quoteSqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function resolveUpstreamLogsUrl(upstreamId) {
  const clean = String(upstreamId || '').trim();
  if (!clean || !/^[A-Za-z0-9_-]{4,32}$/.test(clean)) return '';
  return `https://lostark.bible/logs/${clean}`;
}

/**
 * Check whether already-loaded preview rows (`[boss, difficulty, cleared, ...]`)
 * contain at least one cleared encounter in an eligible endgame support raid mode.
 */
export function hasEligibleSupportPreviewRow(rawRows, catalogOrResolver) {
  if (!Array.isArray(rawRows) || rawRows.length === 0) return false;
  let resolveRaidGate = null;
  if (typeof catalogOrResolver === 'function') {
    resolveRaidGate = catalogOrResolver;
  } else if (catalogOrResolver && typeof catalogOrResolver === 'object') {
    const indexes = buildCatalogIndexes(catalogOrResolver);
    resolveRaidGate = (boss, difficulty) => {
      const gateInfo = getRaidGateForBoss(boss, indexes);
      if (!gateInfo) return null;
      const modeKey = normalizeDifficulty(difficulty, indexes);
      if (!modeKey) return null;
      return { raidKey: gateInfo.raidKey, difficulty: modeKey, gate: gateInfo.gate };
    };
  }
  if (!resolveRaidGate) return false;

  for (const row of rawRows) {
    const cleared = row?.[2];
    if (cleared !== 1 && cleared !== true) continue;
    const resolved = resolveRaidGate(String(row?.[0] || ''), String(row?.[1] || ''));
    if (!resolved) continue;
    const key = `${normalizeText(resolved.raidKey)}::${normalizeText(resolved.difficulty)}`;
    if (ELIGIBLE_RAID_MODES.has(key)) return true;
  }
  return false;
}

function buildEncounterSourceConfig(table, cols) {
  if (!cols || cols.size === 0) return null;
  const idCol = pickColumn(cols, ['id']);
  const bossCol = pickColumn(cols, ['current_boss', 'current_boss_name']);
  const tsCol = pickColumn(cols, ['fight_start', 'last_combat_packet']);
  const diffCol = pickColumn(cols, ['difficulty']);
  const clearedCol = pickColumn(cols, ['cleared']);
  if (!idCol || !bossCol || !tsCol || !diffCol || !clearedCol) return null;
  return { table, idCol, bossCol, tsCol, diffCol, clearedCol };
}

function resolveSupportBuffSchema({ entityCols, encounterCols, previewCols, syncLogsCols }) {
  for (const col of REQUIRED_ENTITY_COLUMNS) {
    if (!entityCols?.has(col)) {
      return { supported: false, reason: `missing_entity_column:${col}` };
    }
  }
  if (!encounterCols?.has('id') || !encounterCols?.has('misc')) {
    return { supported: false, reason: 'missing_encounter_misc' };
  }

  const previewSource = buildEncounterSourceConfig('encounter_preview', previewCols);
  const encounterSource = previewSource || buildEncounterSourceConfig('encounter', encounterCols);
  if (!encounterSource) {
    return { supported: false, reason: 'missing_encounter_list_columns' };
  }
  return {
    supported: true,
    encounterSource,
    hasIsDead: Boolean(entityCols.has('is_dead')),
    hasGearScore: Boolean(entityCols.has('gear_score')),
    hasSyncLogs: Boolean(syncLogsCols?.has('encounter_id') && syncLogsCols?.has('upstream_id')),
  };
}

function buildEligibleEncounterIdsSql({
  tableSql,
  idSql,
  bossSql,
  tsSql,
  diffSql,
  clearedSql,
  limit = DEFAULT_ENCOUNTER_LIMIT,
}) {
  const safeLimit = Math.max(1, Math.min(512, Math.trunc(Number(limit) || DEFAULT_ENCOUNTER_LIMIT)));
  const diffList = ELIGIBLE_DIFFICULTY_SQL_VALUES.map((value) => `'${value}'`).join(', ');
  return `
    SELECT ${idSql} AS id,
           ${bossSql} AS boss,
           COALESCE(${diffSql}, '') AS difficulty,
           ${tsSql} AS fight_start
    FROM ${tableSql}
    WHERE ${tsSql} >= ?
      AND ${clearedSql} = 1
      AND ${bossSql} IS NOT NULL
      AND ${bossSql} != ''
      AND LOWER(TRIM(COALESCE(${diffSql}, ''))) IN (${diffList})
    ORDER BY ${tsSql} DESC
    LIMIT ${safeLimit};
  `;
}

function parsePartyListsFromMisc(miscParsed) {
  const partyInfo = miscParsed?.partyInfo;
  if (!partyInfo || typeof partyInfo !== 'object' || Array.isArray(partyInfo)) return [];
  return Object.values(partyInfo).filter(Array.isArray);
}

function extractCandidateFromParty(memberNames, entityByName, meta) {
  if (memberNames.length !== 4) return null;
  const uniqueKeys = new Set();
  const members = [];
  for (const rawName of memberNames) {
    const key = normalizeText(rawName);
    const entity = key && !uniqueKeys.has(key) ? entityByName.get(key) : null;
    if (!entity) return null;
    uniqueKeys.add(key);
    members.push(entity);
  }

  const supports = [];
  const dpsMembers = [];
  for (const member of members) {
    const classified = classifyPartyMemberRole(member.className, member.spec);
    if (classified.role === 'ambiguous') return null;
    if (classified.role === 'support') {
      supports.push({ member, canonicalClass: classified.canonicalClass });
    } else {
      dpsMembers.push(member);
    }
  }
  if (supports.length !== 1 || dpsMembers.length !== 3) return null;

  const supportEntity = supports[0].member;
  const supportName = String(supportEntity.name || '').trim();
  if (!supportName || ANONYMOUS_NAME_RE.test(supportName)) return null;

  if (dpsMembers.some((member) => !Number.isFinite(Number(member.dps)) || Number(member.dps) <= 0)) {
    return null;
  }

  const itemLevel = Math.round(Number(supportEntity.gearScore) || 0);

  return {
    ...meta,
    support: {
      name: supportName,
      className: supports[0].canonicalClass,
      spec: String(supportEntity.spec || '').trim(),
      itemLevel: itemLevel > 0 ? itemLevel : 0,
    },
    dpsRows: [],
    _dpsRawNames: dpsMembers.map((member) => String(member.name || '')),
  };
}

export function extractSupportCandidatesFromEncounter(encounter) {
  const raidKey = normalizeText(encounter?.raidKey);
  const difficulty = normalizeText(encounter?.difficulty);
  const gate = String(encounter?.gate || '').trim().toUpperCase();
  if (!ELIGIBLE_RAID_MODES.has(`${raidKey}::${difficulty}`) || !gate) return [];

  let miscParsed = null;
  if (encounter?.miscParsed && typeof encounter.miscParsed === 'object') {
    miscParsed = encounter.miscParsed;
  } else if (typeof encounter?.miscJson === 'string' && encounter.miscJson) {
    try {
      miscParsed = JSON.parse(encounter.miscJson);
    } catch {
      miscParsed = null;
    }
  }
  const parties = parsePartyListsFromMisc(miscParsed);
  if (parties.length === 0) return [];

  const entityByName = new Map();
  for (const row of encounter?.entities || []) {
    const key = normalizeText(row?.name);
    if (key && !entityByName.has(key)) entityByName.set(key, row);
  }

  const meta = {
    encounterId: encounter.encounterId,
    raidKey,
    difficulty,
    gate,
    clearedAtMs: Number(encounter.clearedAtMs) || 0,
    logsUrl: resolveUpstreamLogsUrl(encounter.upstreamId || encounter.logsUrl),
  };
  if (!meta.logsUrl && typeof encounter.logsUrl === 'string' && /^https:\/\//i.test(encounter.logsUrl)) {
    meta.logsUrl = encounter.logsUrl.trim();
  }
  return parties
    .map((memberNames) => extractCandidateFromParty(memberNames, entityByName, meta))
    .filter(Boolean);
}

async function decodeJsonBlob(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  const bytes = raw instanceof Uint8Array ? raw : new Uint8Array(raw);
  if (bytes.byteLength === 0) return null;
  const isGzip = bytes.byteLength >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  try {
    if (isGzip) {
      if (typeof globalThis.DecompressionStream !== 'function') return null;
      const stream = new globalThis.Blob([bytes]).stream().pipeThrough(
        new globalThis.DecompressionStream('gzip'),
      );
      const text = await new globalThis.Response(stream).text();
      return JSON.parse(text);
    }
    return JSON.parse(new globalThis.TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

function addPlayerLookup(playersByEnc, encId, rawName) {
  const key = normalizeText(rawName);
  if (!key) return;
  let names = playersByEnc.get(encId);
  if (!names) {
    names = new Map();
    playersByEnc.set(encId, names);
  }
  names.set(key, String(rawName));
}

function chunkIds(ids) {
  const chunks = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK_SIZE) {
    chunks.push(ids.slice(i, i + ID_CHUNK_SIZE));
  }
  return chunks;
}

async function fetchEntityBlobsByEncounter(sqlite3, db, playersByEnc, { includeSkills, onRow, checkSuperseded }) {
  const selectCols = includeSkills
    ? '"encounter_id", "name", "damage_stats", "skills"'
    : '"encounter_id", "name", "damage_stats"';
  for (const batch of chunkIds([...playersByEnc.keys()])) {
    checkSuperseded?.();
    const batchRawNames = new Set();
    for (const encId of batch) {
      for (const rawName of playersByEnc.get(encId).values()) {
        batchRawNames.add(rawName);
      }
    }
    if (batchRawNames.size === 0) continue;

    const inClause = batch.join(', ');
    const nameInClause = [...batchRawNames].map(quoteSqlString).join(', ');
    await sqlite3.exec(
      db,
      `SELECT ${selectCols}
       FROM "entity"
       WHERE "encounter_id" IN (${inClause})
         AND "entity_type" = 'PLAYER'
         AND "name" IN (${nameInClause});`,
      (row) => {
        const encId = Number(row[0]);
        const nameKey = normalizeText(row[1]);
        if (!playersByEnc.get(encId)?.has(nameKey)) return;
        onRow(encId, nameKey, row);
      },
    );
  }
}

function collectDeadSupportEncIds(candidates, entitiesById) {
  const deadEncIds = new Set();
  for (const candidate of candidates) {
    const supportKey = normalizeText(candidate.support.name);
    const supportEntity = entitiesById.get(candidate.encounterId)?.find(
      (entity) => normalizeText(entity.name) === supportKey,
    );
    if (supportEntity?.isDead) deadEncIds.add(candidate.encounterId);
  }
  return deadEncIds;
}

async function fetchRemainingDeathDamageStats(
  sqlite3,
  db,
  deadSupportEncIds,
  entitiesById,
  dpsPlayersByEnc,
  rawDamageStatsByKey,
  checkSuperseded,
) {
  const deathPlayersByEnc = new Map();
  for (const encId of deadSupportEncIds) {
    const alreadyQueried = dpsPlayersByEnc.get(encId);
    for (const entity of entitiesById.get(encId) || []) {
      if (alreadyQueried?.has(normalizeText(entity.name))) continue;
      addPlayerLookup(deathPlayersByEnc, encId, entity.name);
    }
  }
  await fetchEntityBlobsByEncounter(sqlite3, db, deathPlayersByEnc, {
    includeSkills: false,
    checkSuperseded,
    onRow: (encId, nameKey, row) => {
      rawDamageStatsByKey.set(`${encId}::${nameKey}`, row[2]);
    },
  });
}

async function enrichCandidatesWithEntityBlobs(
  sqlite3,
  db,
  candidates,
  entitiesById,
  { hasIsDead },
  checkSuperseded,
) {
  const dpsPlayersByEnc = new Map();
  for (const candidate of candidates) {
    for (const rawName of candidate._dpsRawNames) {
      addPlayerLookup(dpsPlayersByEnc, candidate.encounterId, rawName);
    }
  }

  const rawDamageStatsByKey = new Map();
  const rawSkillsByKey = new Map();
  await fetchEntityBlobsByEncounter(sqlite3, db, dpsPlayersByEnc, {
    includeSkills: true,
    checkSuperseded,
    onRow: (encId, nameKey, row) => {
      const cacheKey = `${encId}::${nameKey}`;
      rawDamageStatsByKey.set(cacheKey, row[2]);
      rawSkillsByKey.set(cacheKey, row[3]);
    },
  });

  const deadSupportEncIds = hasIsDead ? collectDeadSupportEncIds(candidates, entitiesById) : new Set();
  if (deadSupportEncIds.size > 0) {
    await fetchRemainingDeathDamageStats(
      sqlite3,
      db,
      deadSupportEncIds,
      entitiesById,
      dpsPlayersByEnc,
      rawDamageStatsByKey,
      checkSuperseded,
    );
  }

  const decodedDamageStatsCache = new Map();
  async function getDecodedDamageStats(encId, nameKey) {
    const cacheKey = `${encId}::${nameKey}`;
    if (decodedDamageStatsCache.has(cacheKey)) return decodedDamageStatsCache.get(cacheKey);
    const decoded = await decodeJsonBlob(rawDamageStatsByKey.get(cacheKey));
    decodedDamageStatsCache.set(cacheKey, decoded);
    return decoded;
  }

  const deathRowsByEnc = new Map();
  async function getEncounterDeathRows(encId) {
    if (deathRowsByEnc.has(encId)) return deathRowsByEnc.get(encId);
    const rows = await Promise.all((entitiesById.get(encId) || []).map(async (entity) => {
      const decoded = await getDecodedDamageStats(encId, normalizeText(entity.name));
      return {
        name: entity.name,
        deaths: decoded?.deaths,
        deathTime: decoded?.deathTime,
      };
    }));
    deathRowsByEnc.set(encId, rows);
    return rows;
  }

  const finalCandidates = [];
  for (const candidate of candidates) {
    checkSuperseded?.();
    const includeBardZ = candidate.support.className === 'Bard';
    const dpsRows = await Promise.all(
      candidate._dpsRawNames.map(async (rawName) => {
        const nameKey = normalizeText(rawName);
        const cacheKey = `${candidate.encounterId}::${nameKey}`;
        const rawSkills = rawSkillsByKey.get(cacheKey);
        rawSkillsByKey.delete(cacheKey);
        const [damageStats, skills] = await Promise.all([
          getDecodedDamageStats(candidate.encounterId, nameKey),
          decodeJsonBlob(rawSkills),
        ]);
        return buildDpsRowFromDamageStats(damageStats, skills, { includeBardZ });
      }),
    );
    if (dpsRows.some((row) => !row)) continue;

    let support = candidate.support;
    if (deadSupportEncIds.has(candidate.encounterId)) {
      const deaths = countSupportDeaths(await getEncounterDeathRows(candidate.encounterId), support.name);
      if (deaths !== undefined) support = { ...support, deaths };
    }

    const { _dpsRawNames, ...cleanCandidate } = candidate;
    finalCandidates.push({
      ...cleanCandidate,
      itemLevel: support.itemLevel || 0,
      support,
      dpsRows,
    });
  }
  return finalCandidates;
}

/**
 * Query a checkpointed LOA Logs SQLite database for eligible endgame support
 * candidates from the active raid week.
 */
export async function querySupportBuffCandidates(
  sqlite3,
  db,
  {
    weekStartMs = 0,
    resolveRaidGate,
    checkSuperseded = null,
    limit = DEFAULT_ENCOUNTER_LIMIT,
  } = {},
) {
  if (typeof resolveRaidGate !== 'function') {
    throw new Error('resolveRaidGate callback is required.');
  }
  const weekFloor = Math.max(0, Math.trunc(Number(weekStartMs) || 0));

  const [entityCols, encounterCols, previewCols, syncLogsCols] = await Promise.all([
    listColumns(sqlite3, db, 'entity'),
    listColumns(sqlite3, db, 'encounter'),
    listColumns(sqlite3, db, 'encounter_preview'),
    listColumns(sqlite3, db, 'sync_logs'),
  ]);
  checkSuperseded?.();

  const schema = resolveSupportBuffSchema({ entityCols, encounterCols, previewCols, syncLogsCols });
  if (!schema.supported) {
    return { supported: false, reason: schema.reason, candidates: [] };
  }

  const src = schema.encounterSource;
  const listSql = buildEligibleEncounterIdsSql({
    tableSql: quoteIdent(src.table),
    idSql: quoteIdent(src.idCol),
    bossSql: quoteIdent(src.bossCol),
    tsSql: quoteIdent(src.tsCol),
    diffSql: quoteIdent(src.diffCol),
    clearedSql: quoteIdent(src.clearedCol),
    limit,
  });

  const eligibleEncounters = [];
  await sqlite3.exec(db, listSql.replace('?', String(weekFloor)), (row) => {
    const id = Number(row[0]);
    if (!Number.isSafeInteger(id) || id < 0) return;
    const boss = String(row[1] || '');
    const rawDifficulty = String(row[2] || '');
    const clearedAtMs = Number(row[3]) || 0;
    const resolved = resolveRaidGate(boss, rawDifficulty);
    if (!resolved) return;
    const key = `${normalizeText(resolved.raidKey)}::${normalizeText(resolved.difficulty)}`;
    if (!ELIGIBLE_RAID_MODES.has(key)) return;
    eligibleEncounters.push({
      id,
      raidKey: normalizeText(resolved.raidKey),
      difficulty: normalizeText(resolved.difficulty),
      gate: String(resolved.gate || '').trim().toUpperCase(),
      clearedAtMs,
    });
  });
  checkSuperseded?.();

  if (eligibleEncounters.length === 0) {
    return { supported: true, candidates: [] };
  }

  const miscById = new Map();
  const entitiesById = new Map();
  const upstreamById = new Map();
  const ids = eligibleEncounters.map((enc) => enc.id);

  for (const batch of chunkIds(ids)) {
    checkSuperseded?.();
    const inClause = batch.join(', ');
    await sqlite3.exec(
      db,
      `SELECT "id", "misc" FROM "encounter" WHERE "id" IN (${inClause});`,
      (row) => {
        miscById.set(Number(row[0]), row[1]);
      },
    );

    if (schema.hasSyncLogs) {
      await sqlite3.exec(
        db,
        `SELECT "encounter_id", "upstream_id" FROM "sync_logs" WHERE "encounter_id" IN (${inClause});`,
        (row) => {
          const upstream = typeof row[1] === 'string' ? row[1].trim() : '';
          if (upstream) upstreamById.set(Number(row[0]), upstream);
        },
      );
    }

    const extraCols = [
      schema.hasIsDead ? '"is_dead"' : null,
      schema.hasGearScore ? '"gear_score"' : null,
    ].filter(Boolean);
    const extraSelect = extraCols.length > 0 ? `, ${extraCols.join(', ')}` : '';
    const isDeadIdx = schema.hasIsDead ? 5 : -1;
    const gearScoreIdx = schema.hasGearScore ? (schema.hasIsDead ? 6 : 5) : -1;

    await sqlite3.exec(
      db,
      `SELECT "encounter_id", "name", "class", "spec", "dps"${extraSelect}
       FROM "entity"
       WHERE "encounter_id" IN (${inClause})
         AND "entity_type" = 'PLAYER';`,
      (row) => {
        const encId = Number(row[0]);
        if (!entitiesById.has(encId)) entitiesById.set(encId, []);
        entitiesById.get(encId).push({
          name: String(row[1] || ''),
          className: String(row[2] || ''),
          spec: String(row[3] || ''),
          dps: Number(row[4]),
          ...(isDeadIdx >= 0 ? { isDead: Boolean(row[isDeadIdx]) } : {}),
          ...(gearScoreIdx >= 0 ? { gearScore: Number(row[gearScoreIdx]) || 0 } : {}),
        });
      },
    );
  }
  checkSuperseded?.();

  const candidates = [];
  for (const encounter of eligibleEncounters) {
    checkSuperseded?.();
    const rawMisc = miscById.get(encounter.id);
    const miscParsed = await decodeJsonBlob(rawMisc);
    const extracted = extractSupportCandidatesFromEncounter({
      encounterId: encounter.id,
      raidKey: encounter.raidKey,
      difficulty: encounter.difficulty,
      gate: encounter.gate,
      clearedAtMs: encounter.clearedAtMs,
      miscParsed,
      upstreamId: upstreamById.get(encounter.id) || '',
      entities: entitiesById.get(encounter.id) || [],
    });
    candidates.push(...extracted);
  }

  if (candidates.length === 0) {
    return { supported: true, candidates: [] };
  }

  const enriched = await enrichCandidatesWithEntityBlobs(
    sqlite3,
    db,
    candidates,
    entitiesById,
    schema,
    checkSuperseded,
  );
  return { supported: true, candidates: enriched };
}
