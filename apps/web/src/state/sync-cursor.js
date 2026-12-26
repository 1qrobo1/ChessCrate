// Per-account incremental sync cursors live in IndexedDB so a reload keeps
// the exact point the last sync reached. A localStorage mirror keeps reads
// synchronous-friendly and lets the pure cursor helpers run in Node tests
// where indexedDB does not exist.
import {
  MAX_CURSOR_GAME_IDS as MAX_CURSOR_GAME_IDS_LIMIT,
  STORAGE_KEYS,
  SYNC_CURSOR_DB_NAME as SYNC_CURSOR_DB_NAME_CONFIG,
  SYNC_CURSOR_STORE as SYNC_CURSOR_STORE_CONFIG
} from '../config/app-constants.js';

export const SYNC_CURSOR_DB_NAME = SYNC_CURSOR_DB_NAME_CONFIG;
export const SYNC_CURSOR_STORE = SYNC_CURSOR_STORE_CONFIG;
export const SYNC_CURSOR_STORAGE_KEY = STORAGE_KEYS.syncCursors;

const MAX_CURSOR_GAME_IDS = MAX_CURSOR_GAME_IDS_LIMIT;

export function normalizeCursorPlatform(value) {
  const raw = String(value || '').trim().toLowerCase();
  const provider = raw.replace(/\./g, '');
  if (provider === 'chesscom' || /chess\.com$/.test(raw)) return 'chesscom';
  if (provider === 'lichess' || provider === 'lichessorg' || /lichess\.org$/.test(raw)) return 'lichess';
  return provider || 'pgn';
}

export function syncCursorKey(platform, username) {
  return `${normalizeCursorPlatform(platform)}:${String(username || '').trim().toLowerCase()}`;
}

export function cursorTokensForGame(game) {
  if (!game || typeof game !== 'object') return [];
  const tokens = [
    game.url,
    game.externalId,
    game.key,
    game.sourceKey,
    game.provider && game.externalId ? `${normalizeCursorPlatform(game.provider)}:${game.externalId}` : ''
  ];
  return tokens.map((token) => String(token || '').trim()).filter(Boolean);
}

export function normalizeSyncCursor(record) {
  if (!record || typeof record !== 'object') return null;
  const platform = normalizeCursorPlatform(record.platform || record.provider);
  const username = String(record.username || '').trim();
  if (!platform || !username) return null;
  const gameIds = Array.isArray(record.gameIds)
    ? [...new Set(record.gameIds.map((token) => String(token || '').trim()).filter(Boolean))]
    : [];
  const totalSyncedCount = Number(record.totalSyncedCount);
  const lastLimit = Number(record.lastLimit);
  return {
    key: String(record.key || syncCursorKey(platform, username)),
    platform,
    username,
    lastSyncedAt: Number.isFinite(Number(record.lastSyncedAt)) && Number(record.lastSyncedAt) > 0 ? Number(record.lastSyncedAt) : 0,
    lastArchiveUrl: platform === 'chesscom' ? String(record.lastArchiveUrl || '') : '',
    totalSyncedCount: Number.isFinite(totalSyncedCount) && totalSyncedCount >= 0 ? Math.round(totalSyncedCount) : gameIds.length,
    lastLimit: Number.isFinite(lastLimit) && lastLimit > 0 ? Math.round(lastLimit) : 0,
    capped: Boolean(record.capped),
    gameIds: gameIds.slice(-MAX_CURSOR_GAME_IDS)
  };
}

/**
 * Advance a cursor after a successful sync. Existing reviews/blunders are not
 * touched here - the cursor only remembers how far the fetch reached and which
 * game IDs are already stored so a response can never add duplicates.
 */
export function nextSyncCursor(previous, {
  platform,
  username,
  addedGames = [],
  lastArchiveUrl = '',
  lastEndTime = 0,
  fetchedCount = 0,
  requestedLimit = 0,
  now = Date.now()
} = {}) {
  const prev = normalizeSyncCursor(previous) || normalizeSyncCursor({ platform, username });
  if (!prev) return null;
  const ids = new Set(prev.gameIds);
  for (const game of Array.isArray(addedGames) ? addedGames : []) {
    for (const token of cursorTokensForGame(game)) ids.add(token);
  }
  const addedCount = Array.isArray(addedGames) ? addedGames.filter(Boolean).length : 0;
  const latestEnd = Number(lastEndTime) || 0;
  const lastSyncedAt = Math.max(prev.lastSyncedAt || 0, latestEnd, Number(now) || Date.now());
  const fetched = Number(fetchedCount) || 0;
  const limit = Number(requestedLimit) || 0;
  return {
    key: prev.key,
    platform: prev.platform,
    username: prev.username,
    lastSyncedAt,
    lastArchiveUrl: prev.platform === 'chesscom' ? String(lastArchiveUrl || prev.lastArchiveUrl || '') : '',
    totalSyncedCount: Math.max(prev.totalSyncedCount + addedCount, fetched),
    lastLimit: limit || prev.lastLimit,
    capped: limit > 0 ? fetched >= limit : prev.capped,
    gameIds: [...ids].slice(-MAX_CURSOR_GAME_IDS)
  };
}

function readLocalMirror() {
  if (typeof localStorage === 'undefined') return {};
  try {
    const raw = JSON.parse(localStorage.getItem(SYNC_CURSOR_STORAGE_KEY) || '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const clean = {};
    for (const [key, value] of Object.entries(raw)) {
      const normalized = normalizeSyncCursor(value);
      if (normalized) clean[normalized.key || key] = normalized;
    }
    return clean;
  } catch (_error) {
    return {};
  }
}

function writeLocalMirror(map) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(SYNC_CURSOR_STORAGE_KEY, JSON.stringify(map || {}));
  } catch (_error) { /* IndexedDB remains the primary store. */ }
}

function openCursorDb() {
  if (typeof indexedDB === 'undefined' || !indexedDB) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(SYNC_CURSOR_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SYNC_CURSOR_STORE)) {
          db.createObjectStore(SYNC_CURSOR_STORE, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch (_error) {
      resolve(null);
    }
  });
}

let memoryCursors = null;
let hydrationPromise = null;

async function loadCursors() {
  const map = readLocalMirror();
  const db = await openCursorDb();
  if (db) {
    await new Promise((resolve) => {
      try {
        const request = db.transaction(SYNC_CURSOR_STORE, 'readonly').objectStore(SYNC_CURSOR_STORE).getAll();
        request.onsuccess = () => {
          const rows = Array.isArray(request.result) ? request.result : [];
          for (const row of rows) {
            const normalized = normalizeSyncCursor(row);
            if (normalized) map[normalized.key] = normalized;
          }
          resolve();
        };
        request.onerror = () => resolve();
      } catch (_error) {
        resolve();
      }
    });
  }
  memoryCursors = map;
  writeLocalMirror(map);
  return map;
}

export function readAllSyncCursors() {
  if (!hydrationPromise) hydrationPromise = loadCursors().catch(() => ({}));
  return hydrationPromise;
}

export async function readSyncCursor(platform, username) {
  const all = await readAllSyncCursors();
  return all[syncCursorKey(platform, username)] || null;
}

let writeQueue = Promise.resolve();

export function writeSyncCursor(cursor) {
  const normalized = normalizeSyncCursor(cursor);
  if (!normalized) return Promise.resolve(null);
  // Serialise read-modify-write updates so concurrent account syncs never
  // overwrite each other's cursors in memory, the local mirror, or IndexedDB.
  const task = writeQueue.catch(() => null).then(async () => {
    const all = memoryCursors || await readAllSyncCursors();
    const existing = all[normalized.key];
    // Never let an older snapshot replace a newer cursor for the same key;
    // keep the union of stored game IDs so nothing already seen is refetched.
    const chosen = existing && Number(existing.lastSyncedAt) > Number(normalized.lastSyncedAt)
      ? {
          ...existing,
          gameIds: [...new Set([...existing.gameIds, ...normalized.gameIds])].slice(-MAX_CURSOR_GAME_IDS),
          totalSyncedCount: Math.max(Number(existing.totalSyncedCount) || 0, Number(normalized.totalSyncedCount) || 0)
        }
      : normalized;
    const next = { ...all, [normalized.key]: chosen };
    memoryCursors = next;
    writeLocalMirror(next);
    const db = await openCursorDb();
    if (db) {
      await new Promise((resolve) => {
        try {
          const tx = db.transaction(SYNC_CURSOR_STORE, 'readwrite');
          tx.objectStore(SYNC_CURSOR_STORE).put(chosen);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (_error) {
          resolve();
        }
      });
    }
    return chosen;
  });
  writeQueue = task.catch(() => null);
  return task;
}

export function resetSyncCursorCache() {
  memoryCursors = null;
  hydrationPromise = null;
  writeQueue = Promise.resolve();
}
