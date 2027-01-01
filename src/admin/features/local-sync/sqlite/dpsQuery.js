// Client-side SQLite reader for PUG DPS extraction.
// Reads scalar columns directly from encounter_preview/encounter, entity, and
// optional sync_logs without decompressing any gzip blobs.

import { buildCatalogIndexes, getRaidGateForBoss, normalizeDifficulty } from '../diffEngine.js';
import {
  ANONYMOUS_NAME_RE,
  classifyPartyMemberRole,
  normalizeText,
} from '../supportBuffShared.js';
import { listColumns, pickColumn, quoteIdent } from './sqliteSchema.js';

const DEFAULT_ENCOUNTER_LIMIT = 256;
const ID_CHUNK_SIZE = 100;

const REQUIRED_ENTITY_COLUMNS = Object.freeze([
  'encounter_id',
  'name',
  'class',
  'entity_type',
  'dps',
]);

function quoteSqlString(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function resolveUpstreamLogsUrl(upstreamId) {
  const clean = String(upstreamId || '').trim();
  if (!clean || !/^[A-Za-z0-9_-]{4,32}$/.test(clean)) return '';
  return `https://lostark.bible/logs/${clean}`;
}

function isNonSoloMode(modeKey) {
  const normalized = normalizeText(modeKey);
  return Boolean(normalized && normalized !== 'solo');
}

/**
 * Check whether already-loaded preview rows (`[boss, difficulty, cleared, ...]`)
 * contain at least one cleared non-solo group raid encounter.
 */
export function hasEligibleDpsPreviewRow(rawRows, catalogOrResolver) {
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
    if (isNonSoloMode(resolved.difficulty)) return true;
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

function resolveDpsSchema({ entityCols, encounterCols, previewCols, syncLogsCols }) {
  for (const col of REQUIRED_ENTITY_COLUMNS) {
    if (!entityCols?.has(col)) {
      return { supported: false, reason: `missing_entity_column:${col}` };
    }
  }
  const previewSource = buildEncounterSourceConfig('encounter_preview', previewCols);
  const encounterSource = previewSource || buildEncounterSourceConfig('encounter', encounterCols);
  if (!encounterSource) {
    return { supported: false, reason: 'missing_encounter_list_columns' };
  }
  return {
    supported: true,
    encounterSource,
    hasClassId: Boolean(entityCols.has('class_id')),
    hasSpec: Boolean(entityCols.has('spec')),
    hasNdps: Boolean(entityCols.has('ndps')),
    hasCombatPower: Boolean(entityCols.has('combat_power')),
    hasGearScore: Boolean(entityCols.has('gear_score')),
    hasIsDead: Boolean(entityCols.has('is_dead')),
    hasSyncLogs: Boolean(syncLogsCols?.has('encounter_id') && syncLogsCols?.has('upstream_id')),
  };
}

function buildEncounterListSql({
  tableSql,
  idSql,
  bossSql,
  tsSql,
  diffSql,
  clearedSql,
  bossNames = null,
  limit = DEFAULT_ENCOUNTER_LIMIT,
}) {
  const safeLimit = Math.max(1, Math.min(512, Math.trunc(Number(limit) || DEFAULT_ENCOUNTER_LIMIT)));
  const validBosses = Array.isArray(bossNames)
    ? [...new Set(bossNames.map((b) => String(b || '').trim()).filter(Boolean))]
    : [];
  const bossFilterWhere =
    validBosses.length > 0
      ? `AND ${bossSql} IN (${validBosses.map(quoteSqlString).join(', ')})`
      : '';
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
      ${bossFilterWhere}
      AND LOWER(TRIM(COALESCE(${diffSql}, ''))) NOT IN ('solo', 'solo mode')
    ORDER BY ${tsSql} DESC
    LIMIT ${safeLimit};
  `;
}

function chunkIds(ids) {
  const chunks = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK_SIZE) {
    chunks.push(ids.slice(i, i + ID_CHUNK_SIZE));
  }
  return chunks;
}

/**
 * Pure helper to extract non-support, non-anonymous DPS player entries from one
 * cleared raid encounter. Supports unit tests without SQLite WASM.
 */
export function extractDpsCandidatesFromEncounter(encounter) {
  const raidKey = normalizeText(encounter?.raidKey);
  const difficulty = normalizeText(encounter?.difficulty);
  const gate = String(encounter?.gate || '').trim().toUpperCase();
  if (!raidKey || !isNonSoloMode(difficulty) || !gate) return [];

  let logsUrl = resolveUpstreamLogsUrl(encounter?.upstreamId || encounter?.logsUrl);
  if (!logsUrl && typeof encounter?.logsUrl === 'string' && /^https:\/\//i.test(encounter.logsUrl)) {
    logsUrl = encounter.logsUrl.trim();
  }

  const seenKeys = new Set();
  const out = [];
  for (const entity of Array.isArray(encounter?.entities) ? encounter.entities : []) {
    const name = String(entity?.name || '').trim();
    if (!name || ANONYMOUS_NAME_RE.test(name)) continue;

    const nameKey = normalizeText(name);
    if (!nameKey || seenKeys.has(nameKey)) continue;
    seenKeys.add(nameKey);

    const className = String(entity?.className || '').trim();
    const spec = String(entity?.spec || '').trim();
    const classified = classifyPartyMemberRole(className, spec);
    // Skip confirmed supports and fail-closed ambiguous support-class specs.
    if (classified.role !== 'dps') continue;

    const dps = Number(entity?.dps);
    if (!Number.isFinite(dps) || dps <= 0) continue;

    const rawNdps = entity?.ndps;
    const ndpsNum = rawNdps === null || rawNdps === undefined ? NaN : Number(rawNdps);
    const ndps = Number.isFinite(ndpsNum) && ndpsNum > 0 ? Math.round(ndpsNum) : null;

    const cpNum = Number(entity?.combatPower);
    const combatPower = Number.isFinite(cpNum) && cpNum > 0 ? Math.round(cpNum) : 0;

    const ilvlNum = Number(entity?.gearScore);
    const itemLevel = Number.isFinite(ilvlNum) && ilvlNum > 0 ? Math.round(ilvlNum) : 0;

    out.push({
      encounterId: encounter.encounterId,
      raidKey,
      difficulty,
      gate,
      clearedAtMs: Number(encounter.clearedAtMs) || 0,
      logsUrl,
      player: {
        name,
        classIdNum: Number.isFinite(Number(entity?.classIdNum)) ? Number(entity.classIdNum) : 0,
        className,
        spec,
        itemLevel,
        combatPower,
        dps: Math.round(dps),
        ndps,
        isDead: Boolean(entity?.isDead),
      },
    });
  }
  return out;
}

/**
 * Query a checkpointed LOA Logs SQLite database for weekly group-raid DPS
 * players (scalar columns only; zero gzip decompression).
 */
export async function queryDpsPugCandidates(
  sqlite3,
  db,
  {
    weekStartMs = 0,
    bossNames = null,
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

  const schema = resolveDpsSchema({ entityCols, encounterCols, previewCols, syncLogsCols });
  if (!schema.supported) {
    return { supported: false, reason: schema.reason, hasNdps: false, candidates: [] };
  }

  const src = schema.encounterSource;
  const listSql = buildEncounterListSql({
    tableSql: quoteIdent(src.table),
    idSql: quoteIdent(src.idCol),
    bossSql: quoteIdent(src.bossCol),
    tsSql: quoteIdent(src.tsCol),
    diffSql: quoteIdent(src.diffCol),
    clearedSql: quoteIdent(src.clearedCol),
    bossNames,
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
    if (!resolved || !isNonSoloMode(resolved.difficulty)) return;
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
    return { supported: true, hasNdps: schema.hasNdps, candidates: [] };
  }

  const entitiesById = new Map();
  const upstreamById = new Map();
  const ids = eligibleEncounters.map((enc) => enc.id);

  // Build column index map dynamically for optional entity columns
  const optionalCols = [
    ['class_id', 'classIdNum', schema.hasClassId],
    ['spec', 'spec', schema.hasSpec],
    ['ndps', 'ndps', schema.hasNdps],
    ['combat_power', 'combatPower', schema.hasCombatPower],
    ['gear_score', 'gearScore', schema.hasGearScore],
    ['is_dead', 'isDead', schema.hasIsDead],
  ].filter(([, , present]) => present);

  const selectColsSql = [
    '"encounter_id"',
    '"name"',
    '"class"',
    '"dps"',
    ...optionalCols.map(([col]) => `"${col}"`),
  ].join(', ');

  for (const batch of chunkIds(ids)) {
    checkSuperseded?.();
    const inClause = batch.join(', ');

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

    await sqlite3.exec(
      db,
      `SELECT ${selectColsSql}
       FROM "entity"
       WHERE "encounter_id" IN (${inClause})
         AND "entity_type" = 'PLAYER';`,
      (row) => {
        const encId = Number(row[0]);
        if (!entitiesById.has(encId)) entitiesById.set(encId, []);
        const item = {
          name: String(row[1] || ''),
          className: String(row[2] || ''),
          dps: Number(row[3]),
        };
        optionalCols.forEach(([, prop], idx) => {
          const val = row[4 + idx];
          if (prop === 'spec') item.spec = String(val || '');
          else if (prop === 'isDead') item.isDead = Boolean(val);
          else if (prop === 'ndps') item.ndps = val === null || val === undefined ? null : Number(val);
          else item[prop] = Number(val) || 0;
        });
        entitiesById.get(encId).push(item);
      },
    );
  }
  checkSuperseded?.();

  const candidates = [];
  for (const encounter of eligibleEncounters) {
    checkSuperseded?.();
    const extracted = extractDpsCandidatesFromEncounter({
      encounterId: encounter.id,
      raidKey: encounter.raidKey,
      difficulty: encounter.difficulty,
      gate: encounter.gate,
      clearedAtMs: encounter.clearedAtMs,
      upstreamId: upstreamById.get(encounter.id) || '',
      entities: entitiesById.get(encounter.id) || [],
    });
    candidates.push(...extracted);
  }

  return { supported: true, hasNdps: schema.hasNdps, candidates };
}
