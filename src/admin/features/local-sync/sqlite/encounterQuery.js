import { listColumns, quoteIdent, resolveEncounterSource } from './sqliteSchema.js';

export const MAX_WEEKLY_ENCOUNTERS = 600;

function sqlStringLiteral(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

/**
 * Query every individual cleared encounter in the current raid week (no GROUP BY),
 * preserving each run's exact timestamp and full party roster for the Encounter
 * Timeline tab and accurate member diffing.
 *
 * When `bossNames` is provided, filters to catalog bosses BEFORE `LIMIT 600`
 * so Guardians, Chaos Dungeons, and old raids never evict current endgame clears.
 *
 * Result row layout:
 *   [boss, difficulty, cleared, localCharName, clearedAtMs, playersRaw]
 */
export function buildWeeklyEncounterSql({
  tableSql,
  bossSql,
  tsSql,
  diffSql = null,
  clearedSql = null,
  charSql = null,
  playersSql = null,
  bossNames = null,
}) {
  const difficultySelect = diffSql ? `COALESCE(${diffSql}, '')` : `'Normal'`;
  const charSelect = charSql ? `COALESCE(${charSql}, '')` : `''`;
  const playersSelect = playersSql ? `COALESCE(${playersSql}, '')` : `''`;
  const clearedSelect = clearedSql ? clearedSql : '1';
  const clearedWhere = clearedSql ? `AND ${clearedSql} = 1` : '';
  const validBosses = Array.isArray(bossNames)
    ? [...new Set(bossNames.map((b) => String(b || '').trim()).filter(Boolean))]
    : [];
  const bossFilterWhere =
    validBosses.length > 0
      ? `AND ${bossSql} IN (${validBosses.map(sqlStringLiteral).join(', ')})`
      : '';

  return `
    SELECT ${bossSql} AS boss,
           ${difficultySelect} AS difficulty,
           ${clearedSelect} AS cleared,
           ${charSelect} AS char_name,
           ${tsSql} AS cleared_ms,
           ${playersSelect} AS players
    FROM ${tableSql}
    WHERE ${tsSql} >= ?
      AND ${bossSql} IS NOT NULL
      AND ${bossSql} != ''
      ${bossFilterWhere}
      ${clearedWhere}
    ORDER BY ${tsSql} DESC
    LIMIT ${MAX_WEEKLY_ENCOUNTERS};
  `;
}

export async function runWeeklyEncounterQuery(
  sqlite3,
  db,
  { weekStartMs = 0, bossNames = null, checkSuperseded = null } = {},
) {
  const [previewCols, encounterCols] = await Promise.all([
    listColumns(sqlite3, db, 'encounter_preview'),
    listColumns(sqlite3, db, 'encounter'),
  ]);
  if (checkSuperseded) checkSuperseded();

  if (previewCols.size === 0 && encounterCols.size === 0) {
    return { kind: 'problem', code: 'NOT_LOA_LOGS' };
  }

  const source = resolveEncounterSource({ previewCols, encounterCols });
  if (!source) {
    return { kind: 'problem', code: 'SCHEMA_UNSUPPORTED' };
  }

  const sql = buildWeeklyEncounterSql({
    tableSql: quoteIdent(source.table),
    bossSql: quoteIdent(source.bossCol),
    tsSql: quoteIdent(source.tsCol),
    diffSql: source.diffCol ? quoteIdent(source.diffCol) : null,
    clearedSql: source.clearedCol ? quoteIdent(source.clearedCol) : null,
    charSql: source.charCol ? quoteIdent(source.charCol) : null,
    playersSql: source.playersCol ? quoteIdent(source.playersCol) : null,
    bossNames,
  });

  const rows = [];
  const floorMs = Math.max(0, Math.floor(Number(weekStartMs) || 0));
  await sqlite3.exec(db, sql.replace('?', String(floorMs)), (row) => {
    rows.push(row);
  });
  if (checkSuperseded) checkSuperseded();

  if (rows.length === 0) {
    return { kind: 'none', table: source.table, truncated: false };
  }

  return {
    kind: 'rows',
    rows,
    table: source.table,
    truncated: rows.length >= MAX_WEEKLY_ENCOUNTERS,
  };
}
