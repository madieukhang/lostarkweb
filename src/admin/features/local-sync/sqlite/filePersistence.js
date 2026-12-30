// IndexedDB persistence for the Admin's picked encounters.db FileSystemFileHandle.
// Keyed by manager discordId so switching accounts cleanly drops the old handle.

const DB_NAME = 'lostarkweb-admin-local-sync';
const DB_VERSION = 1;
const STORE = 'fileHandles';
const ENTRY_KEY = 'current';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function withStore(mode, fn) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const store = tx.objectStore(STORE);
      let result;
      Promise.resolve(fn(store))
        .then((v) => {
          result = v;
        })
        .catch((err) => reject(err));
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close?.();
  }
}

export async function saveHandle({ discordId, handle, fileName }) {
  if (!handle || !discordId) return;
  try {
    await withStore('readwrite', (store) => {
      store.put({ discordId, handle, fileName: fileName || '', savedAt: Date.now() }, ENTRY_KEY);
    });
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export async function clearHandle() {
  try {
    await withStore('readwrite', (store) => {
      store.delete(ENTRY_KEY);
    });
  } catch {
    // Ignore
  }
}

export async function tryRestoreForUser(currentDiscordId) {
  if (!currentDiscordId) return null;
  let entry = null;
  try {
    entry = await withStore('readonly', (store) =>
      new Promise((resolve, reject) => {
        const req = store.get(ENTRY_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      }),
    );
  } catch {
    return null;
  }

  if (!entry || !entry.handle) return null;
  if (entry.discordId && entry.discordId !== currentDiscordId) {
    await clearHandle();
    return null;
  }

  let permission;
  try {
    permission = await entry.handle.queryPermission({ mode: 'read' });
  } catch {
    return null;
  }

  return {
    handle: entry.handle,
    fileName: entry.fileName || entry.handle.name || 'encounters.db',
    granted: permission === 'granted',
    savedAt: entry.savedAt || null,
  };
}
