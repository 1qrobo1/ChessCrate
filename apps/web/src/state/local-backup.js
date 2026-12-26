import {
  COACH_CONFIG_KEY,
  LIBRARY_STORAGE_KEY,
  mergeReviewLibraries,
  normalizeGameKey,
  readReviewDatabase,
  readStoredLibrary,
  writeReviewDatabase
} from './library.js';
import {
  NAV_SHELLS,
  UI_DENSITIES,
  UI_GLASS_MODES,
  UI_STYLES
} from './ui-styles.js';
import {
  BG_REVIEW_BLUNDERS_STORE,
  BG_REVIEW_DB_NAME,
  BG_REVIEW_JOBS_STORE
} from './background-review-queue.js';
import {
  USER_PROFILE_DB_NAME,
  USER_PROFILE_EVENT,
  USER_PROFILE_STORE,
  readUserProfileFromDb,
  saveUserProfileToDb
} from './account-onboarding.js';
import {
  SYNC_CURSOR_DB_NAME,
  SYNC_CURSOR_STORAGE_KEY,
  SYNC_CURSOR_STORE,
  resetSyncCursorCache
} from './sync-cursor.js';
import {
  LIBRARY_LOCALSTORAGE_MIRROR_MAX_CHARS,
  LOCAL_BACKUP_MAX_BYTES as LOCAL_BACKUP_MAX_BYTES_CONFIG,
  STORAGE_KEYS
} from '../config/app-constants.js';

export const LOCAL_BACKUP_FORMAT = 'openchesscoach-local-backup';
export const LOCAL_BACKUP_SCHEMA_VERSION = 1;
export const LOCAL_BACKUP_MAX_BYTES = LOCAL_BACKUP_MAX_BYTES_CONFIG; // 50 MB safety cap
export const LOCAL_BACKUP_RESTORED_EVENT = 'occ:local-backup-restored';
export const LOCAL_DATA_WIPED_EVENT = 'occ:local-data-wiped';

const LOCAL_STORAGE_PREFIXES = ['openchesscoach.', 'occ_', 'occ.'];
const MAX_STORAGE_KEY_CHARS = 256;
const MAX_STORAGE_VALUE_CHARS = 2_000_000;
const MAX_COACH_FIELD_CHARS = 512;

// Mirrors LEGACY_STYLE_ALIASES in ui-styles.js so older backups restore to a
// valid theme instead of being dropped.
const LEGACY_UI_STYLE_IDS = Object.freeze([
  'spatial-glass', 'nordic-frost', 'sigma-noir', 'swiss-paper', 'linear-slate',
  'quant-terminal', 'neo-brutalist', 'warm-clay', 'tournament-felt'
]);
const VALID_UI_STYLE_IDS = new Set([...UI_STYLES.map((style) => style.id), ...LEGACY_UI_STYLE_IDS]);
const VALID_NAV_SHELL_IDS = new Set(NAV_SHELLS.map((shell) => shell.id));
const VALID_DENSITY_IDS = new Set(UI_DENSITIES.map((density) => density.id));
const VALID_GLASS_IDS = new Set(UI_GLASS_MODES.map((glass) => glass.id));
const VALID_COACH_PROVIDERS = new Set(['local', 'cloud', 'ollama']);
const FORBIDDEN_STORAGE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeCoachConfigValue(raw) {
  if (typeof raw !== 'string' || raw.length > 16_384) return null;
  let parsed;
  try { parsed = JSON.parse(raw); } catch (_err) { return null; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  if (!VALID_COACH_PROVIDERS.has(parsed.provider)) return null;
  const clean = { provider: parsed.provider };
  if (typeof parsed.model === 'string' && parsed.model.trim()) {
    clean.model = parsed.model.trim().slice(0, MAX_COACH_FIELD_CHARS);
  }
  if (typeof parsed.baseUrl === 'string') {
    const candidate = parsed.baseUrl.trim();
    if (candidate && candidate.length <= MAX_COACH_FIELD_CHARS * 4) {
      try {
        const url = new URL(candidate);
        if (url.protocol === 'http:' || url.protocol === 'https:') clean.baseUrl = candidate;
      } catch (_err) { /* drop invalid URL */ }
    }
  }
  if (typeof parsed.apiKey === 'string') {
    clean.apiKey = parsed.apiKey.trim().slice(0, MAX_COACH_FIELD_CHARS);
  }
  return JSON.stringify(clean);
}

export function redactCoachConfigForExport(raw) {
  if (typeof raw !== 'string') return null;
  let parsed;
  try { parsed = JSON.parse(raw); } catch (_err) { return null; }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const clean = { ...parsed, apiKey: '' };
  return JSON.stringify(clean);
}

export function sanitizeManagedStorageEntry(key, value) {
  if (typeof key !== 'string' || typeof value !== 'string') return null;
  if (!key || key.length > MAX_STORAGE_KEY_CHARS || value.length > MAX_STORAGE_VALUE_CHARS) return null;
  if (FORBIDDEN_STORAGE_KEYS.has(key) || !isManagedStorageKey(key)) return null;
  if (key === STORAGE_KEYS.uiStyle) {
    const trimmed = value.trim();
    return VALID_UI_STYLE_IDS.has(trimmed) ? trimmed : null;
  }
  if (key === STORAGE_KEYS.navShell) {
    const trimmed = value.trim();
    return VALID_NAV_SHELL_IDS.has(trimmed) ? trimmed : null;
  }
  if (key === STORAGE_KEYS.uiDensity) {
    const trimmed = value.trim();
    return VALID_DENSITY_IDS.has(trimmed) ? trimmed : null;
  }
  if (key === STORAGE_KEYS.uiGlass) {
    const trimmed = value.trim();
    return VALID_GLASS_IDS.has(trimmed) ? trimmed : null;
  }
  if (key === COACH_CONFIG_KEY) return sanitizeCoachConfigValue(value);
  return value;
}

let autoPersistAttempted = false;

export function formatStorageBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  if (n < 1024) return `${Math.round(n)} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export async function getStorageProtectionStatus() {
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return { supported: false, persisted: false, usage: 0, quota: 0, percent: 0 };
  }
  let persisted = false;
  let usage = 0;
  let quota = 0;
  try {
    if (typeof navigator.storage.persisted === 'function') {
      persisted = Boolean(await navigator.storage.persisted());
    }
  } catch (_err) { /* ignore */ }
  try {
    if (typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      usage = Number(est?.usage) || 0;
      quota = Number(est?.quota) || 0;
    }
  } catch (_err) { /* ignore */ }
  const percent = quota > 0 ? Math.min(100, Math.round((usage / quota) * 1000) / 10) : 0;
  return {
    supported: typeof navigator.storage.persist === 'function',
    persisted,
    usage,
    quota,
    percent
  };
}

export async function requestPersistentStorage({ auto = false } = {}) {
  if (auto && autoPersistAttempted) return { attempted: false, persisted: false };
  if (auto) autoPersistAttempted = true;
  if (typeof navigator === 'undefined' || !navigator.storage) {
    return { supported: false, attempted: true, persisted: false };
  }
  try {
    if (typeof navigator.storage.persisted === 'function') {
      const already = await navigator.storage.persisted();
      if (already) return { supported: true, attempted: true, persisted: true };
    }
    if (typeof navigator.storage.persist === 'function') {
      const granted = Boolean(await navigator.storage.persist());
      return { supported: true, attempted: true, persisted: granted };
    }
  } catch (_err) {
    return { supported: true, attempted: true, persisted: false };
  }
  return { supported: false, attempted: true, persisted: false };
}

function isManagedStorageKey(key) {
  return typeof key === 'string' && LOCAL_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function readAllManagedLocalStorage(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const snapshot = {};
  if (!storage) return snapshot;
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!isManagedStorageKey(key)) continue;
      const val = storage.getItem(key);
      if (val !== null) snapshot[key] = val;
    }
  } catch (_err) { /* storage unavailable */ }
  return snapshot;
}

function openBgQueueDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('Browser storage unavailable')); return; }
    const req = indexedDB.open(BG_REVIEW_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BG_REVIEW_JOBS_STORE)) {
        db.createObjectStore(BG_REVIEW_JOBS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(BG_REVIEW_BLUNDERS_STORE)) {
        db.createObjectStore(BG_REVIEW_BLUNDERS_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open background review queue'));
  });
}

async function readBgQueueSnapshot() {
  try {
    const db = await openBgQueueDb();
    return await new Promise((resolve) => {
      const tx = db.transaction([BG_REVIEW_JOBS_STORE, BG_REVIEW_BLUNDERS_STORE], 'readonly');
      let jobs = [];
      let blunders = [];
      const r1 = tx.objectStore(BG_REVIEW_JOBS_STORE).getAll();
      const r2 = tx.objectStore(BG_REVIEW_BLUNDERS_STORE).getAll();
      r1.onsuccess = () => { jobs = Array.isArray(r1.result) ? r1.result : []; };
      r2.onsuccess = () => { blunders = Array.isArray(r2.result) ? r2.result : []; };
      tx.oncomplete = () => { try { db.close(); } catch (_e) { /* ignore */ } resolve({ jobs, blunders }); };
      tx.onerror = () => { try { db.close(); } catch (_e) { /* ignore */ } resolve({ jobs: [], blunders: [] }); };
    });
  } catch (_err) {
    return { jobs: [], blunders: [] };
  }
}

async function writeBgQueueSnapshot({ jobs = [], blunders = [] } = {}) {
  try {
    const db = await openBgQueueDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction([BG_REVIEW_JOBS_STORE, BG_REVIEW_BLUNDERS_STORE], 'readwrite');
      const jobStore = tx.objectStore(BG_REVIEW_JOBS_STORE);
      const blunderStore = tx.objectStore(BG_REVIEW_BLUNDERS_STORE);
      jobStore.clear();
      blunderStore.clear();
      for (const job of Array.isArray(jobs) ? jobs : []) {
        if (job && job.id !== undefined) jobStore.put(job);
      }
      for (const blunder of Array.isArray(blunders) ? blunders : []) {
        if (blunder && blunder.id !== undefined) blunderStore.put(blunder);
      }
      tx.oncomplete = () => { try { db.close(); } catch (_e) { /* ignore */ } resolve(); };
      tx.onerror = () => { try { db.close(); } catch (_e) { /* ignore */ } reject(tx.error); };
    });
  } catch (_err) { /* best effort when IDB unavailable */ }
}

function safeJsonParse(raw, fallback) {
  if (!raw || typeof raw !== 'string') return fallback;
  try { return JSON.parse(raw); } catch (_err) { return fallback; }
}

function countWoodpeckerProgress(storage) {
  if (!storage) return 0;
  try {
    let total = 0;
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!key || !key.toLowerCase().includes('woodpecker')) continue;
      const parsed = safeJsonParse(storage.getItem(key), null);
      if (Array.isArray(parsed)) total += parsed.length;
      else if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.cycles)) total += parsed.cycles.length;
        else if (Array.isArray(parsed.sets)) total += parsed.sets.length;
        else if (Number.isFinite(parsed.cycle) && parsed.cycle > 0) total += parsed.cycle;
        else total += Object.keys(parsed).length;
      }
    }
    return total;
  } catch (_err) {
    return 0;
  }
}

function countOpeningMastery(openingProgress, storage) {
  if (openingProgress && typeof openingProgress === 'object') {
    const entries = Object.values(openingProgress);
    return entries.filter((card) => card && (Number(card.reps || card.repetitions || card.streak || 0) > 0 || card.dueAt)).length;
  }
  if (!storage) return 0;
  const parsed = safeJsonParse(storage.getItem(STORAGE_KEYS.legacyOpeningsProgress), null);
  if (parsed && typeof parsed === 'object') {
    return Object.values(parsed).filter(Boolean).length;
  }
  return 0;
}

export async function collectLocalStorageTelemetry({ library = [], games = [], openingProgress = null } = {}) {
  const storageStatus = await getStorageProtectionStatus();
  const safeLibrary = Array.isArray(library) ? library.filter(Boolean) : [];
  const safeGames = Array.isArray(games) ? games.filter(Boolean) : [];
  const queue = await readBgQueueSnapshot();
  const storage = typeof localStorage !== 'undefined' ? localStorage : null;

  const reviewBlunders = safeLibrary.reduce((sum, item) => {
    const records = Array.isArray(item?.review?.records) ? item.review.records : [];
    return sum + records.filter((r) => ['blunder', 'mistake', 'miss'].includes(r?.classification?.type)).length;
  }, 0);

  const uniqueGameKeys = new Set();
  for (const g of safeGames) {
    const key = normalizeGameKey(g);
    if (key) uniqueGameKeys.add(key);
  }
  for (const item of safeLibrary) {
    const key = normalizeGameKey(item);
    if (key) uniqueGameKeys.add(key);
  }

  return {
    ...storageStatus,
    savedGames: uniqueGameKeys.size,
    reviewedGames: safeLibrary.filter((item) => Array.isArray(item?.review?.records)).length,
    blunderPuzzles: Math.max(reviewBlunders, queue.blunders.length),
    queuedReviews: queue.jobs.filter((j) => j?.status === 'pending' || j?.status === 'running').length,
    woodpeckerProgress: countWoodpeckerProgress(storage),
    openingMastery: countOpeningMastery(openingProgress, storage)
  };
}

export async function buildFullLocalBackupPayload({ library = null, appVersion = '0.9.0-beta.1' } = {}) {
  const storage = typeof localStorage !== 'undefined' ? localStorage : null;
  const managedLocalStorage = readAllManagedLocalStorage(storage);
  if (Object.prototype.hasOwnProperty.call(managedLocalStorage, COACH_CONFIG_KEY)) {
    const redacted = redactCoachConfigForExport(managedLocalStorage[COACH_CONFIG_KEY]);
    if (redacted === null) delete managedLocalStorage[COACH_CONFIG_KEY];
    else managedLocalStorage[COACH_CONFIG_KEY] = redacted;
  }

  let reviews = Array.isArray(library) ? library : [];
  if (!Array.isArray(library)) {
    try {
      const dbReviews = await readReviewDatabase();
      reviews = mergeReviewLibraries(dbReviews, readStoredLibrary());
    } catch (_err) {
      reviews = readStoredLibrary();
    }
  }
  const queue = await readBgQueueSnapshot();
  let userProfile = null;
  try {
    userProfile = await readUserProfileFromDb(USER_PROFILE_DB_NAME);
  } catch (_err) {
    userProfile = null;
  }

  return {
    format: LOCAL_BACKUP_FORMAT,
    version: LOCAL_BACKUP_SCHEMA_VERSION,
    appVersion,
    exportedAt: new Date().toISOString(),
    localStorage: managedLocalStorage,
    indexedDB: {
      reviews,
      queueJobs: queue.jobs,
      queueBlunders: queue.blunders,
      userProfile
    }
  };
}

export function validateLocalBackupObject(parsed) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Backup file must contain a JSON object.' };
  }
  if (parsed.format !== LOCAL_BACKUP_FORMAT) {
    return { ok: false, error: 'Unrecognized backup format. Choose a ChessCrate local backup (.json).' };
  }
  if (parsed.version !== LOCAL_BACKUP_SCHEMA_VERSION) {
    return { ok: false, error: `Unsupported backup schema version (${String(parsed.version)}).` };
  }
  if (parsed.localStorage && (typeof parsed.localStorage !== 'object' || Array.isArray(parsed.localStorage))) {
    return { ok: false, error: 'This backup file is corrupted or incomplete.' };
  }
  const idb = parsed.indexedDB || {};
  if (typeof idb !== 'object' || Array.isArray(idb)) {
    return { ok: false, error: 'Backup storage section is invalid.' };
  }
  if (idb.reviews !== undefined && !Array.isArray(idb.reviews)) {
    return { ok: false, error: 'Backup reviews list is corrupted.' };
  }
  if (idb.queueJobs !== undefined && !Array.isArray(idb.queueJobs)) {
    return { ok: false, error: 'Backup queue jobs list is corrupted.' };
  }
  if (idb.queueBlunders !== undefined && !Array.isArray(idb.queueBlunders)) {
    return { ok: false, error: 'Backup blunder pool is corrupted.' };
  }
  return { ok: true, data: parsed };
}

export async function importFullLocalBackupText(rawText, { merge = false } = {}) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return { ok: false, error: 'The selected backup file is empty.' };
  }
  if (rawText.length > LOCAL_BACKUP_MAX_BYTES) {
    return { ok: false, error: 'The backup file exceeds the 50 MB safety limit.' };
  }
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch (_err) {
    return { ok: false, error: 'That file is not valid JSON.' };
  }
  const validation = validateLocalBackupObject(parsed);
  if (!validation.ok) return validation;

  const data = validation.data;
  const storage = typeof localStorage !== 'undefined' ? localStorage : null;

  // 1. Restore managed localStorage keys
  // Replace mode clears every managed key even when the backup has no
  // localStorage section, otherwise stale local settings would survive the
  // restore and contradict the backed-up state. Unmanaged keys are untouched.
  if (storage && !merge) {
    const existingKeys = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (isManagedStorageKey(key)) existingKeys.push(key);
    }
    for (const key of existingKeys) {
      try { storage.removeItem(key); } catch (_e) { /* ignore */ }
    }
  }
  if (storage && data.localStorage) {
    for (const [key, value] of Object.entries(data.localStorage)) {
      if (FORBIDDEN_STORAGE_KEYS.has(key)) continue;
      const sanitized = sanitizeManagedStorageEntry(key, value);
      if (sanitized === null) continue;
      try { storage.setItem(key, sanitized); } catch (_e) { /* quota fallback */ }
    }
  }

  // 2. Restore reviewed games to IndexedDB + localStorage mirror
  const incomingReviews = Array.isArray(data.indexedDB?.reviews) ? data.indexedDB.reviews : [];
  let finalReviews = incomingReviews;
  if (merge) {
    try {
      const existing = await readReviewDatabase();
      finalReviews = mergeReviewLibraries(incomingReviews, existing);
    } catch (_err) {
      finalReviews = mergeReviewLibraries(incomingReviews, readStoredLibrary());
    }
  }
  try {
    await writeReviewDatabase(finalReviews);
  } catch (_err) { /* fallback to localStorage mirror below */ }
  if (storage) {
    try {
      const serialized = JSON.stringify(finalReviews);
      if (serialized.length <= LIBRARY_LOCALSTORAGE_MIRROR_MAX_CHARS) storage.setItem(LIBRARY_STORAGE_KEY, serialized);
    } catch (_err) { /* IDB is primary */ }
  }

  // 3. Restore background review queue & blunders
  await writeBgQueueSnapshot({
    jobs: Array.isArray(data.indexedDB?.queueJobs) ? data.indexedDB.queueJobs : [],
    blunders: Array.isArray(data.indexedDB?.queueBlunders) ? data.indexedDB.queueBlunders : []
  });

  // 4. Restore user profile
  const userProfile = data.indexedDB?.userProfile || null;
  if (userProfile && typeof userProfile === 'object') {
    try {
      await saveUserProfileToDb(userProfile, USER_PROFILE_DB_NAME);
    } catch (_err) { /* ignore */ }
  }

  // 5. Request persistent storage after restoring user data
  requestPersistentStorage({ auto: true }).catch(() => {});

  // 6. Notify active app views to hydrate immediately
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LOCAL_BACKUP_RESTORED_EVENT, {
      detail: {
        library: finalReviews,
        userProfile,
        blunderCount: Array.isArray(data.indexedDB?.queueBlunders) ? data.indexedDB.queueBlunders.length : 0
      }
    }));
    if (userProfile) {
      window.dispatchEvent(new CustomEvent(USER_PROFILE_EVENT, { detail: userProfile }));
    }
  }

  return {
    ok: true,
    reviewedCount: finalReviews.length,
    blunderCount: Array.isArray(data.indexedDB?.queueBlunders) ? data.indexedDB.queueBlunders.length : 0,
    userProfile
  };
}

export async function wipeAllLocalBrowserData() {
  const storage = typeof localStorage !== 'undefined' ? localStorage : null;
  if (storage) {
    const keys = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (isManagedStorageKey(key)) keys.push(key);
    }
    for (const key of keys) {
      try { storage.removeItem(key); } catch (_e) { /* ignore */ }
    }
  }

  try { await writeReviewDatabase([]); } catch (_e) { /* ignore */ }
  await writeBgQueueSnapshot({ jobs: [], blunders: [] });

  // Wipe incremental sync cursors (IndexedDB + local mirror) and reset the
  // in-memory hydration cache so the next sync fetches as a fresh account.
  try {
    if (typeof indexedDB !== 'undefined') {
      await new Promise((resolve) => {
        try {
          const req = indexedDB.open(SYNC_CURSOR_DB_NAME, 1);
          req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(SYNC_CURSOR_STORE)) {
              db.createObjectStore(SYNC_CURSOR_STORE, { keyPath: 'key' });
            }
          };
          req.onsuccess = () => {
            const db = req.result;
            try {
              if (!db.objectStoreNames.contains(SYNC_CURSOR_STORE)) {
                try { db.close(); } catch (_e) { /* ignore */ }
                resolve();
                return;
              }
              const tx = db.transaction(SYNC_CURSOR_STORE, 'readwrite');
              tx.objectStore(SYNC_CURSOR_STORE).clear();
              tx.oncomplete = () => { try { db.close(); } catch (_e) { /* ignore */ } resolve(); };
              tx.onerror = () => { try { db.close(); } catch (_e) { /* ignore */ } resolve(); };
            } catch (_e) {
              try { db.close(); } catch (_c) { /* ignore */ }
              resolve();
            }
          };
          req.onerror = () => resolve();
        } catch (_e) { resolve(); }
      });
    }
  } catch (_e) { /* ignore */ }
  if (storage) {
    try { storage.removeItem(SYNC_CURSOR_STORAGE_KEY); } catch (_e) { /* ignore */ }
  }
  resetSyncCursorCache();

  try {
    if (typeof indexedDB !== 'undefined') {
      await new Promise((resolve) => {
        const req = indexedDB.open(USER_PROFILE_DB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(USER_PROFILE_STORE)) {
            req.result.createObjectStore(USER_PROFILE_STORE);
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          try {
            const tx = db.transaction(USER_PROFILE_STORE, 'readwrite');
            tx.objectStore(USER_PROFILE_STORE).clear();
            tx.oncomplete = () => { try { db.close(); } catch (_e) { /* ignore */ } resolve(); };
            tx.onerror = () => { try { db.close(); } catch (_e) { /* ignore */ } resolve(); };
          } catch (_e) {
            try { db.close(); } catch (_c) { /* ignore */ }
            resolve();
          }
        };
        req.onerror = () => resolve();
      });
    }
  } catch (_e) { /* ignore */ }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LOCAL_DATA_WIPED_EVENT));
    window.dispatchEvent(new CustomEvent(USER_PROFILE_EVENT, { detail: null }));
  }
}
