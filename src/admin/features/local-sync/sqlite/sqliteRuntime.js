// Lazy singleton runtime loader for wa-sqlite asyncify + FileBackedVFS.
// Keeps the ~2 MB WASM binary completely out of initial & public bundles.

const SQLITE_READONLY_PRAGMAS = 'PRAGMA cache_size = -16384; PRAGMA temp_store = MEMORY;';

let runtimePromise = null;
let sqliteAccessChain = Promise.resolve();

export function loadSqliteRuntime() {
  if (!runtimePromise) {
    runtimePromise = (async () => {
      const [factoryMod, wasmUrlMod, apiMod, vfsMod] = await Promise.all([
        import('@journeyapps/wa-sqlite/dist/wa-sqlite-async.mjs'),
        import('@journeyapps/wa-sqlite/dist/wa-sqlite-async.wasm?url'),
        import('@journeyapps/wa-sqlite/src/sqlite-api.js'),
        import('./fileVfs.js'),
      ]);
      const wasmUrl = wasmUrlMod.default;
      const module = await factoryMod.default({
        locateFile: () => wasmUrl,
      });
      const sqlite3 = apiMod.Factory(module);
      const vfs = await vfsMod.FileBackedVFS.create('admin-file-vfs', module);
      sqlite3.vfs_register(vfs, false);
      return { sqlite3, SQLiteAPI: apiMod, vfs };
    })().catch((err) => {
      runtimePromise = null;
      throw err;
    });
  }
  return runtimePromise;
}

function withSqliteLock(fn) {
  const run = sqliteAccessChain.then(fn, fn);
  sqliteAccessChain = run.then(
    () => {},
    () => {},
  );
  return run;
}

export async function openReadonlySqlite(file, run, { checkSuperseded = null } = {}) {
  const { sqlite3, SQLiteAPI, vfs } = await loadSqliteRuntime();
  if (checkSuperseded) checkSuperseded();

  return withSqliteLock(async () => {
    if (checkSuperseded) checkSuperseded();
    vfs.setFile('encounters.db', file);
    let db = null;
    try {
      db = await sqlite3.open_v2(
        'encounters.db',
        SQLiteAPI.SQLITE_OPEN_READONLY,
        'admin-file-vfs',
      );
      try {
        await sqlite3.exec(db, SQLITE_READONLY_PRAGMAS);
      } catch {
        // Optional performance PRAGMAs must not fail read-only queries.
      }
      return await run(sqlite3, db);
    } finally {
      try {
        if (db != null) await sqlite3.close(db);
      } finally {
        vfs.close();
      }
    }
  });
}

export function warmupSqliteRuntime() {
  void loadSqliteRuntime().catch(() => {});
}
