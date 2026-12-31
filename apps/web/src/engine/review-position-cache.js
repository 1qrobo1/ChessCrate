// Persistent exact position cache (in-memory LRU + IndexedDB) for browser Stockfish reviews.
// Keys include engine version, FEN, search depth, and MultiPV so evaluations are
// strictly scoped to identical engine configurations and never drift across settings.

import { POSITION_CACHE_DB_NAME, POSITION_CACHE_STORE } from '../config/app-constants.js';

const DEFAULT_DB_NAME = POSITION_CACHE_DB_NAME;
const DEFAULT_STORE_NAME = POSITION_CACHE_STORE;
const DEFAULT_ENGINE_VERSION = 'sf19-wasm-v1';
const DEFAULT_MEMORY_LIMIT = 2500;
const DEFAULT_IDB_LIMIT = 15000;

/**
 * Normalize a FEN to its transposition-equivalent key (board, side to move,
 * castling rights, en-passant square). Strips fullmove number and halfmove
 * clock unless halfmove >= 80 where the 50-move draw rule can affect search.
 */
export function normalizeTranspositionFen(fen) {
  const clean = String(fen || '').trim();
  if (!clean) return '';
  const parts = clean.split(/\s+/);
  if (parts.length < 4) return clean;
  const halfmove = Number(parts[4] || 0);
  if (Number.isFinite(halfmove) && halfmove >= 80) {
    return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]} ${halfmove}`;
  }
  return `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]}`;
}

export function buildPositionCacheKey({
  engineVersion = DEFAULT_ENGINE_VERSION,
  fen,
  depth,
  multiPv = 1
}) {
  const cleanFen = normalizeTranspositionFen(fen);
  const cleanDepth = Math.max(1, Number(depth) || 1);
  const cleanMultiPv = Math.max(1, Number(multiPv) || 1);
  const cleanVersion = String(engineVersion || DEFAULT_ENGINE_VERSION).trim();
  return `${cleanVersion}|${cleanFen}|d${cleanDepth}|pv${cleanMultiPv}`;
}

export function isCacheableEngineResult(result, requestedDepth) {
  if (!result || typeof result !== 'object') return false;
  if (result.engineName === 'Terminal' || result.bookSkipped === true) return false;
  if (result.partial === true || result.aborted === true) return false;
  const reportedDepth = Number(result.depth);
  const targetDepth = Number(requestedDepth);
  if (!Number.isFinite(reportedDepth) || !Number.isFinite(targetDepth)) return false;
  if (reportedDepth < targetDepth) return false;
  if (result.rawCp === undefined || result.rawCp === null) return false;
  if (typeof result.rawCp === 'boolean' || (typeof result.rawCp === 'string' && result.rawCp.trim() === '')) return false;
  if (!Number.isFinite(Number(result.rawCp))) return false;
  return true;
}

function cloneEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  return {
    ...entry,
    alternatives: Array.isArray(entry.alternatives)
      ? entry.alternatives.map((line) => ({ ...line }))
      : []
  };
}

function createBrowserIndexedDbAdapter(dbName = DEFAULT_DB_NAME, storeName = DEFAULT_STORE_NAME) {
  let dbPromise = null;
  let knownEmpty = false;
  let emptyChecked = false;
  const pendingWrites = new Map();
  let flushTimer = null;

  const openDb = () => {
    if (typeof indexedDB === 'undefined' || !indexedDB) return Promise.resolve(null);
    if (!dbPromise) {
      dbPromise = new Promise((resolve) => {
        try {
          const req = indexedDB.open(dbName, 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(storeName)) {
              db.createObjectStore(storeName);
            }
          };
          req.onsuccess = () => {
            const db = req.result;
            if (!emptyChecked) {
              emptyChecked = true;
              try {
                const tx = db.transaction(storeName, 'readonly');
                const countReq = tx.objectStore(storeName).count();
                countReq.onsuccess = () => {
                  if (Number(countReq.result || 0) === 0 && pendingWrites.size === 0) {
                    knownEmpty = true;
                  }
                  resolve(db);
                };
                countReq.onerror = () => resolve(db);
              } catch (_err) {
                resolve(db);
              }
              return;
            }
            resolve(db);
          };
          req.onerror = () => {
            dbPromise = null;
            resolve(null);
          };
        } catch (_err) {
          dbPromise = null;
          resolve(null);
        }
      });
    }
    return dbPromise;
  };

  const flushPendingWrites = async () => {
    flushTimer = null;
    if (pendingWrites.size === 0) return;
    const db = await openDb();
    if (!db) return;
    const batch = [...pendingWrites.entries()];
    const flushed = await new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        for (const [k, v] of batch) {
          store.put(v, k);
        }
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => resolve(false);
        tx.onabort = () => resolve(false);
      } catch (_err) {
        resolve(false);
      }
    });
    if (flushed) {
      for (const [k, v] of batch) {
        if (pendingWrites.get(k) === v) pendingWrites.delete(k);
      }
    }
  };

  const scheduleFlush = () => {
    if (flushTimer !== null) return;
    flushTimer = setTimeout(() => {
      void flushPendingWrites();
    }, 35);
  };

  return {
    async get(key) {
      if (pendingWrites.has(key)) return pendingWrites.get(key);
      if (knownEmpty) return null;
      const db = await openDb();
      if (!db || knownEmpty) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(storeName, 'readonly');
          const req = tx.objectStore(storeName).get(key);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => {
            dbPromise = null;
            resolve(null);
          };
        } catch (_err) {
          dbPromise = null;
          resolve(null);
        }
      });
    },
    async set(key, value) {
      knownEmpty = false;
      pendingWrites.set(key, value);
      if (pendingWrites.size >= 24) {
        if (flushTimer !== null) {
          clearTimeout(flushTimer);
          flushTimer = null;
        }
        void flushPendingWrites();
      } else {
        scheduleFlush();
      }
    },
    async pruneIfNeeded(limit = DEFAULT_IDB_LIMIT) {
      const db = await openDb();
      if (!db) return;
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(storeName, 'readwrite');
          const store = tx.objectStore(storeName);
          const countReq = store.count();
          countReq.onsuccess = () => {
            const count = Number(countReq.result || 0);
            if (count <= limit) return;
            let toDelete = Math.ceil(limit * 0.2);
            const cursorReq = store.openCursor();
            cursorReq.onsuccess = () => {
              const cursor = cursorReq.result;
              if (!cursor || toDelete <= 0) return;
              cursor.delete();
              toDelete -= 1;
              cursor.continue();
            };
          };
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (_err) {
          resolve();
        }
      });
    },
    async clear() {
      pendingWrites.clear();
      if (flushTimer !== null) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      knownEmpty = true;
      const db = await openDb();
      if (!db) return;
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(storeName, 'readwrite');
          tx.objectStore(storeName).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (_err) {
          resolve();
        }
      });
    }
  };
}

export function createReviewPositionCache({
  engineVersion = DEFAULT_ENGINE_VERSION,
  memoryLimit = DEFAULT_MEMORY_LIMIT,
  idbLimit = DEFAULT_IDB_LIMIT,
  storage = null
} = {}) {
  const memory = new Map();
  const backing = storage || createBrowserIndexedDbAdapter();
  let writesSincePrune = 0;
  const counters = {
    memoryHits: 0,
    idbHits: 0,
    misses: 0,
    writes: 0
  };

  const remember = (key, value) => {
    if (memory.has(key)) memory.delete(key);
    memory.set(key, value);
    while (memory.size > memoryLimit) {
      const oldest = memory.keys().next().value;
      if (oldest === undefined) break;
      memory.delete(oldest);
    }
  };

  const getByKey = async (key) => {
    if (memory.has(key)) {
      const hit = memory.get(key);
      remember(key, hit);
      counters.memoryHits += 1;
      return cloneEntry(hit);
    }
    if (backing?.get) {
      try {
        const stored = await backing.get(key);
        if (stored && typeof stored === 'object') {
          remember(key, stored);
          counters.idbHits += 1;
          return cloneEntry(stored);
        }
      } catch (_err) { /* ignore backing read errors */ }
    }
    return null;
  };

  return {
    engineVersion,
    buildKey(params) {
      return buildPositionCacheKey({ engineVersion, ...params });
    },
    async get({ fen, depth, multiPv = 1, engineVersion: versionOverride } = {}) {
      const version = versionOverride || engineVersion;
      const exactKey = buildPositionCacheKey({ engineVersion: version, fen, depth, multiPv });
      const exact = await getByKey(exactKey);
      if (exact) return exact;

      // A wider MultiPV search at the exact same engineVersion/normalized FEN/depth
      // carries the exact rank-1 (and rank-2) lines needed by narrower MultiPV lookups.
      const reqPv = Math.max(1, Number(multiPv) || 1);
      if (reqPv < 3) {
        for (let widerPv = 3; widerPv > reqPv; widerPv -= 1) {
          const widerKey = buildPositionCacheKey({ engineVersion: version, fen, depth, multiPv: widerPv });
          const wider = await getByKey(widerKey);
          if (wider) return wider;
        }
      }

      counters.misses += 1;
      return null;
    },
    async set({ fen, depth, multiPv = 1, engineVersion: versionOverride } = {}, result) {
      if (!isCacheableEngineResult(result, depth)) return false;
      const version = versionOverride || engineVersion;
      const key = buildPositionCacheKey({ engineVersion: version, fen, depth, multiPv });
      const snapshot = cloneEntry(result);
      remember(key, snapshot);
      counters.writes += 1;
      if (backing?.set) {
        try {
          await backing.set(key, snapshot);
          writesSincePrune += 1;
          if (writesSincePrune >= 200 && typeof backing.pruneIfNeeded === 'function') {
            writesSincePrune = 0;
            void backing.pruneIfNeeded(idbLimit);
          }
        } catch (_err) { /* keep memory hit even if IndexedDB quota is full */ }
      }
      return true;
    },
    stats() {
      return { ...counters, memorySize: memory.size };
    },
    async clear() {
      memory.clear();
      counters.memoryHits = 0;
      counters.idbHits = 0;
      counters.misses = 0;
      counters.writes = 0;
      if (backing?.clear) {
        try { await backing.clear(); } catch (_err) { /* ignore */ }
      }
    }
  };
}

export const reviewPositionCache = createReviewPositionCache();
