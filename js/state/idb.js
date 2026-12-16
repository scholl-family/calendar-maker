const DB_NAME = 'calmaker';
const STORE_NAME = 'kv';
let db = null;

export function openDB() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
      req.onsuccess = () => { db = req.result; resolve(db); };
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}

export function idbGet(key) {
  return new Promise((resolve) => {
    if (!db) return resolve(undefined);
    try {
      const req = db.transaction(STORE_NAME).objectStore(STORE_NAME).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(undefined);
    } catch (e) {
      resolve(undefined);
    }
  });
}

let lastErr = '';

// Why the last write failed: 'space' when the browser is out of room, otherwise 'blocked'.
export function idbWriteError() {
  return lastErr;
}

function writeOnce(entries) {
  return new Promise((resolve) => {
    if (!db) return resolve('NoDatabase');
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const st = tx.objectStore(STORE_NAME);
      for (const [k, v] of Object.entries(entries)) st.put(v, k);
      tx.oncomplete = () => resolve('');
      tx.onerror = tx.onabort = () => resolve(tx.error?.name || 'AbortError');
    } catch (e) {
      resolve(e?.name || 'Error');
    }
  });
}

// Safari on iPad can drop the connection while the page sleeps; reconnect once before giving up.
export async function idbPutMany(entries) {
  let err = await writeOnce(entries);
  if (err && err !== 'QuotaExceededError') {
    try { db?.close(); } catch (e) {}
    await openDB();
    err = await writeOnce(entries);
  }
  lastErr = !err ? '' : err === 'QuotaExceededError' ? 'space' : 'blocked';
  return !err;
}

export function idbPut(key, val) {
  return idbPutMany({ [key]: val });
}

export function idbDel(key) {
  return new Promise((resolve) => {
    if (!db) return resolve(false);
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) {
      resolve(false);
    }
  });
}

export function idbAllKeys() {
  return new Promise((resolve) => {
    if (!db) return resolve(null);
    try {
      const req = db.transaction(STORE_NAME).objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}
