import core from '@openchesscoach/core';
import {
  LIBRARY_DB_NAME,
  LIBRARY_DB_STORE,
  LIBRARY_DEFAULT_LIMIT as LIBRARY_DEFAULT_LIMIT_CONFIG,
  LIBRARY_LOCALSTORAGE_MIRROR_MAX_CHARS as LIBRARY_MIRROR_MAX_CHARS_CONFIG,
  LIBRARY_MAX_LIMIT as LIBRARY_MAX_LIMIT_CONFIG,
  PGN_KEY_CACHE_MAX as PGN_KEY_CACHE_MAX_CONFIG,
  STORAGE_KEYS
} from '../config/app-constants.js';

const { replayPgn } = core;

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

// ---------------------------------------------------------------------------
// Review library keys and merging
// ---------------------------------------------------------------------------

export const LIBRARY_STORAGE_KEY = STORAGE_KEYS.library;
export const LIBRARY_LIMIT_KEY = STORAGE_KEYS.libraryLimit;
export const LIBRARY_DEFAULT_LIMIT = LIBRARY_DEFAULT_LIMIT_CONFIG;
export const LIBRARY_MAX_LIMIT = LIBRARY_MAX_LIMIT_CONFIG;

export function normalizeLibraryLimit(value) {
  if (value === null || value === undefined || value === '') return LIBRARY_DEFAULT_LIMIT;
  if (value === 0 || value === '0') return 0;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return LIBRARY_DEFAULT_LIMIT;
  return Math.min(LIBRARY_MAX_LIMIT, Math.max(1, Math.floor(parsed)));
}

export function readLibraryLimit() {
  try { return normalizeLibraryLimit(localStorage.getItem(LIBRARY_LIMIT_KEY)); }
  catch (_error) { return LIBRARY_DEFAULT_LIMIT; }
}

export function saveLibraryLimit(limit) {
  try { localStorage.setItem(LIBRARY_LIMIT_KEY, String(normalizeLibraryLimit(limit))); }
  catch (_error) { /* The in-session limit still applies. */ }
}

const PGN_KEY_CACHE_MAX = PGN_KEY_CACHE_MAX_CONFIG;
const pgnKeyCache = new Map();

function normalizePgnForKey(pgn) {
  return String(pgn || '').replace(/\r\n?/g, '\n').trim().replace(/[ \t]+/g, ' ').replace(/\n+/g, '\n');
}

function cachePgnKey(normalized, key) {
  if (!normalized || !key) return key;
  if (pgnKeyCache.has(normalized)) pgnKeyCache.delete(normalized);
  pgnKeyCache.set(normalized, key);
  if (pgnKeyCache.size > PGN_KEY_CACHE_MAX) {
    const oldest = pgnKeyCache.keys().next().value;
    if (oldest !== undefined) pgnKeyCache.delete(oldest);
  }
  return key;
}

export function pgnKeyFromParsed(headers = {}, records = [], fallbackPgn = '') {
  const normalized = fallbackPgn ? normalizePgnForKey(fallbackPgn) : '';
  const list = Array.isArray(records) ? records : [];
  if (!list.length) {
    const emptyKey = normalized ? 'empty:' + normalized : '';
    return normalized ? cachePgnKey(normalized, emptyKey) : emptyKey;
  }
  const key = `${headers?.FEN || START_FEN}\n${list.map((record) => record?.san || '').join(' ')}`;
  return normalized ? cachePgnKey(normalized, key) : key;
}

export function pgnKey(pgn) {
  const normalized = normalizePgnForKey(pgn);
  if (!normalized) return '';
  if (pgnKeyCache.has(normalized)) {
    const cached = pgnKeyCache.get(normalized);
    pgnKeyCache.delete(normalized);
    pgnKeyCache.set(normalized, cached);
    return cached;
  }
  try {
    const { headers, records } = replayPgn(normalized);
    return pgnKeyFromParsed(headers, records, normalized);
  } catch (_error) {
    return cachePgnKey(normalized, 'unparsed:' + normalized);
  }
}

// Canonical identity shared by saved games, reviewed library entries, telemetry
// and report counters so a game appears once everywhere. Never replays stored
// reviews through chess.js: when move records are present the key is derived
// directly from headers + SAN, matching the sourceKey stored on game rows.
export function normalizeGameKey(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value.trim();
  if (typeof value !== 'object') return '';
  const sourceKey = value.sourceKey;
  if (sourceKey !== undefined && sourceKey !== null && String(sourceKey).trim()) {
    return String(sourceKey).trim();
  }
  const review = value.review && typeof value.review === 'object' ? value.review : null;
  const records = Array.isArray(review?.records) ? review.records : null;
  if (records && records.length && records.some((record) => record?.san)) {
    const usableRecords = records.filter((record) => record?.san);
    const derived = pgnKeyFromParsed(review.headers || {}, usableRecords, review.pgn || '');
    if (derived) return derived;
  }
  const rawKey = value.key !== undefined && value.key !== null ? String(value.key).trim() : '';
  if (rawKey.startsWith('pgn:') && rawKey.length > 4) return rawKey.slice(4);
  if (review?.pgn) {
    const key = pgnKey(review.pgn);
    if (key) return key;
  }
  if (value.pgn) {
    const key = pgnKey(value.pgn);
    if (key) return key;
  }
  if (rawKey) return rawKey;
  if (value.id !== undefined && value.id !== null && String(value.id).trim()) {
    return `id:${String(value.id).trim()}`;
  }
  return '';
}

export function findSavedReview(library, sourceKey) {
  if (!sourceKey || !Array.isArray(library)) return undefined;
  return library.find((item) => {
    const entry = normalizeLibraryEntry(item);
    return entry?.sourceKey === sourceKey || (entry?.review?.pgn && pgnKey(entry.review.pgn) === sourceKey);
  });
}

function fnv1aHex(input = '') {
  const str = String(input || '');
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i += 1) {
    const code = str.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= code + ((i + 1) & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  const part1 = h1.toString(16).padStart(8, '0');
  const part2 = h2.toString(16).padStart(4, '0').slice(-4);
  return `${part1}${part2}`;
}

export function shortGameIdFor(value = '') {
  if (!value) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return '';
    if (/^g-[0-9a-f]{12}$/i.test(trimmed)) return trimmed.toLowerCase();
    return `g-${fnv1aHex(trimmed)}`;
  }
  const sourceKey = value.sourceKey
    || (value.pgn ? pgnKey(value.pgn) : '')
    || (value.review?.pgn ? pgnKey(value.review.pgn) : '')
    || value.key
    || (value.id !== undefined && value.id !== null ? String(value.id) : '');
  if (!sourceKey) return '';
  return `g-${fnv1aHex(sourceKey)}`;
}

export function matchesReviewGameParam(candidate, param) {
  const target = String(param || '').trim();
  if (!candidate || !target) return false;
  if (typeof candidate === 'string') {
    return candidate === target || shortGameIdFor(candidate) === target;
  }
  const keys = [
    candidate.sourceKey,
    candidate.key,
    candidate.id !== undefined && candidate.id !== null ? String(candidate.id) : ''
  ].filter(Boolean);
  if (keys.includes(target)) return true;
  if (candidate.sourceKey && shortGameIdFor(candidate.sourceKey) === target) return true;
  if (candidate.key && shortGameIdFor(candidate.key) === target) return true;
  const pgn = candidate.pgn || candidate.review?.pgn || '';
  if (pgn) {
    try {
      const k = pgnKey(pgn);
      if (k === target || shortGameIdFor(k) === target) return true;
    } catch (_error) { /* ignore malformed PGN */ }
  }
  return false;
}

// Background review jobs used to save review fields at the top level of a
// library entry instead of under `review`. Normalize both shapes so old and new
// libraries agree on titles, players, plies, accuracy, and review status.
export function normalizeLibraryEntry(item) {
  if (!item || typeof item !== 'object') return null;
  const nested = item.review && typeof item.review === 'object' && Array.isArray(item.review.records) ? item.review : null;
  if (nested) {
    const headers = nested.headers || {};
    const title = String(item.title || '').trim()
      || `${String(headers.White || item.white || 'White').trim()} vs ${String(headers.Black || item.black || 'Black').trim()}`;
    if (item.title === title && nested.headers === headers) return item;
    return {
      ...item,
      title,
      review: { ...nested, headers, records: nested.records, pgn: nested.pgn || '' }
    };
  }
  if (!item.review && item.pgn && Array.isArray(item.records)) {
    const { pgn, headers, finalFen, analysisSettings, records, summaries, ...rest } = item;
    return normalizeLibraryEntry({
      ...rest,
      review: { pgn, headers: headers || {}, finalFen, analysisSettings, records, summaries }
    });
  }
  return item;
}

export function normalizeLibrary(library) {
  return (Array.isArray(library) ? library : [])
    .map((item) => normalizeLibraryEntry(item))
    .filter(Boolean);
}

// Concurrent imports can finish in the same millisecond. Keep ids strictly
// increasing so React keys and the newest-first library order never collide.
export function nextReviewId(library = []) {
  const highest = (Array.isArray(library) ? library : []).reduce((max, item) => Math.max(max, Number(item.id) || 0), 0);
  return Math.max(Date.now(), highest + 1);
}

export function mergeReviewLibraries(...libraries) {
  const unique = new Map();
  libraries.flat().forEach((raw) => {
    const item = normalizeLibraryEntry(raw);
    if (!item) return;
    // Derive the key from stored records instead of replaying review.pgn via
    // chess.js on boot (600 reviews used to stall startup for seconds).
    const key = normalizeGameKey(item);
    if (key && !unique.has(key)) unique.set(key, item);
  });
  // Never evict here. Loading a library with more reviews than the current
  // target must preserve every review; trimming is an explicit user action.
  return [...unique.values()].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
}

export function trimLibrary(library, limit) {
  const target = normalizeLibraryLimit(limit);
  if (!target || !Array.isArray(library) || library.length <= target) return Array.isArray(library) ? library : [];
  return library.slice(0, target);
}

export function readStoredLibrary() {
  try { return normalizeLibrary(JSON.parse(localStorage.getItem(LIBRARY_STORAGE_KEY) || '[]')); } catch (_error) { console.warn('[library] ignoring corrupted local review storage:', _error); return []; }
}

// ---------------------------------------------------------------------------
// IndexedDB persistence (primary store; localStorage mirrors as fallback)
// ---------------------------------------------------------------------------

function openReviewDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error('Browser storage is unavailable')); return; }
    const request = window.indexedDB.open(LIBRARY_DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(LIBRARY_DB_STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local review storage'));
  });
}

export async function readReviewDatabase() {
  const database = await openReviewDatabase();
  return new Promise((resolve, reject) => {
    let closed = false;
    const closeDb = () => {
      if (closed) return;
      closed = true;
      try { database.close(); } catch (_err) { /* ignore */ }
    };
    const transaction = database.transaction(LIBRARY_DB_STORE, 'readonly');
    const request = transaction.objectStore(LIBRARY_DB_STORE).get('reviews');
    let result = [];
    request.onsuccess = () => { result = Array.isArray(request.result) ? request.result : []; };
    request.onerror = () => { closeDb(); reject(request.error || new Error('Could not read local reviews')); };
    transaction.oncomplete = () => { closeDb(); resolve(result); };
    transaction.onerror = () => { closeDb(); reject(transaction.error || new Error('Could not read local reviews')); };
    transaction.onabort = () => { closeDb(); reject(transaction.error || new Error('Local review read was aborted')); };
  });
}

export async function writeReviewDatabase(library) {
  const database = await openReviewDatabase();
  return new Promise((resolve, reject) => {
    let closed = false;
    const closeDb = () => {
      if (closed) return;
      closed = true;
      try { database.close(); } catch (_err) { /* ignore */ }
    };
    const transaction = database.transaction(LIBRARY_DB_STORE, 'readwrite');
    transaction.objectStore(LIBRARY_DB_STORE).put(library, 'reviews');
    transaction.oncomplete = () => { closeDb(); resolve(); };
    transaction.onerror = () => { closeDb(); reject(transaction.error || new Error('Could not save local reviews')); };
    transaction.onabort = () => { closeDb(); reject(transaction.error || new Error('Local review storage was aborted')); };
  });
}

// Serialized, coalesced library persistence.
//
// Every save is chained onto the previous one, so an IndexedDB write starts
// only after the save before it finished and snapshots can no longer commit
// out of order. While a save is queued but has not started writing yet, a
// newer save replaces its snapshot (latest wins), so a burst of saves costs
// a single IndexedDB write of the newest data.
let libraryWriteChain = Promise.resolve();
let queuedLibraryWrite = null;

const LIBRARY_LOCALSTORAGE_MIRROR_MAX_CHARS = LIBRARY_MIRROR_MAX_CHARS_CONFIG;

function estimateLibrarySerializedChars(library) {
  if (!Array.isArray(library)) return 0;
  let total = 2;
  for (let i = 0; i < library.length; i += 1) {
    const item = library[i];
    if (!item || typeof item !== 'object') { total += 8; continue; }
    const pgnLen = typeof item.review?.pgn === 'string' ? item.review.pgn.length : 0;
    const recordCount = Array.isArray(item.review?.records) ? item.review.records.length : 0;
    // Each reviewed move record serializes to ~800-1400 chars of JSON.
    total += 256 + pgnLen + recordCount * 800;
    if (total > LIBRARY_LOCALSTORAGE_MIRROR_MAX_CHARS * 1.5) return total;
  }
  return total;
}

let autoPersistRequested = false;

function requestAutoPersistentStorage() {
  if (autoPersistRequested) return;
  autoPersistRequested = true;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
      Promise.resolve(navigator.storage.persisted?.())
        .then((already) => (already ? true : navigator.storage.persist()))
        .catch(() => {});
    }
  } catch (_err) { /* ignore */ }
}

async function performLibraryWrite(library) {
  if (Array.isArray(library) && library.length > 0) {
    requestAutoPersistentStorage();
  }
  try {
    await writeReviewDatabase(library);
    try {
      if (estimateLibrarySerializedChars(library) > LIBRARY_LOCALSTORAGE_MIRROR_MAX_CHARS * 1.5) {
        localStorage.removeItem(LIBRARY_STORAGE_KEY);
      } else {
        const serialized = JSON.stringify(library);
        if (serialized.length <= LIBRARY_LOCALSTORAGE_MIRROR_MAX_CHARS) {
          localStorage.setItem(LIBRARY_STORAGE_KEY, serialized);
        } else {
          localStorage.removeItem(LIBRARY_STORAGE_KEY);
        }
      }
    } catch (_error) {
      try { localStorage.removeItem(LIBRARY_STORAGE_KEY); } catch (_removeError) { /* IndexedDB remains the primary copy. */ }
    }
    return '';
  } catch (_error) {
    try {
      const serialized = JSON.stringify(library);
      localStorage.setItem(LIBRARY_STORAGE_KEY, serialized);
      return 'Browser storage is unavailable; reviews are using smaller storage and may reach its quota sooner.';
    } catch (_storageError) {
      return 'Browser storage is full or unavailable. Delete older reviews or free browser space to keep saving new games.';
    }
  }
}

// Writes the library to IndexedDB with a localStorage fallback, returning a
// user-facing storage warning ('' when everything persisted cleanly). Saves
// are serialized through one promise chain, and same-burst saves coalesce:
// only the latest snapshot is written, and every coalesced save settles with
// that single write's result.
export async function persistLibrary(library) {
  let write = queuedLibraryWrite;
  if (write && !write.started) {
    write.library = library;
  } else {
    write = { library, started: false };
    write.promise = libraryWriteChain.then(async () => {
      write.started = true;
      const snapshot = write.library;
      write.library = null;
      try {
        return await performLibraryWrite(snapshot);
      } finally {
        if (queuedLibraryWrite === write) queuedLibraryWrite = null;
      }
    });
    libraryWriteChain = write.promise.then(() => {}, () => {});
    queuedLibraryWrite = write;
  }
  return write.promise;
}

// ---------------------------------------------------------------------------
// Training progress, AI settings, and coach/engine preferences
// ---------------------------------------------------------------------------

export const TRAINING_PROGRESS_KEY = STORAGE_KEYS.trainingProgress;
export const TRAINING_DEFAULTS = { rating: 1500, attempts: 0, correct: 0, solved: {}, solveTimes: [], daily: {}, woodpeckerCycle: 1, woodpeckerCyclesCompleted: 0, woodpeckerComplete: false };

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

// Normalise stored training progress so a malformed or partially written
// value can never crash a page: `solved`/`daily` are always plain objects,
// `solveTimes` is always an array of finite-timestamp entries, and every
// numeric counter is a finite number (falling back to its default).
export function readTrainingProgress() {
  const defaults = { ...TRAINING_DEFAULTS, solved: {}, solveTimes: [], daily: {} };
  let stored;
  try {
    stored = JSON.parse(localStorage.getItem(TRAINING_PROGRESS_KEY) || '{}');
  } catch (_error) {
    return defaults;
  }
  if (!isPlainObject(stored)) return defaults;
  const rating = Number(stored.rating);
  const attempts = Number(stored.attempts);
  const correct = Number(stored.correct);
  const woodpeckerCycle = Number(stored.woodpeckerCycle);
  const woodpeckerCyclesCompleted = Number(stored.woodpeckerCyclesCompleted);
  const solved = {};
  if (isPlainObject(stored.solved)) {
    for (const [key, value] of Object.entries(stored.solved)) {
      if (value) solved[key] = true;
    }
  }
  const solveTimes = (Array.isArray(stored.solveTimes) ? stored.solveTimes : [])
    .filter((item) => isPlainObject(item))
    .map((item) => ({ ...item, seconds: Number(item.seconds) }))
    .filter((item) => Number.isFinite(item.seconds));
  return {
    ...defaults,
    rating: Number.isFinite(rating) && rating > 0 ? rating : defaults.rating,
    attempts: Number.isFinite(attempts) && attempts >= 0 ? Math.floor(attempts) : defaults.attempts,
    correct: Number.isFinite(correct) && correct >= 0 ? Math.floor(correct) : defaults.correct,
    solved,
    solveTimes,
    daily: isPlainObject(stored.daily) ? stored.daily : {},
    woodpeckerCycle: Number.isFinite(woodpeckerCycle) && woodpeckerCycle >= 1 ? Math.floor(woodpeckerCycle) : defaults.woodpeckerCycle,
    woodpeckerCyclesCompleted: Number.isFinite(woodpeckerCyclesCompleted) && woodpeckerCyclesCompleted >= 0 ? Math.floor(woodpeckerCyclesCompleted) : defaults.woodpeckerCyclesCompleted,
    woodpeckerComplete: stored.woodpeckerComplete === true
  };
}

export function saveTrainingProgress(progress) {
  // Progress is a convenience cache: if storage is full or unavailable the
  // session keeps working in memory instead of throwing from the save effect.
  try { localStorage.setItem(TRAINING_PROGRESS_KEY, JSON.stringify(progress)); } catch (_error) { /* keep the in-memory progress for this session */ }
}

export const AI_SETTINGS_KEY = STORAGE_KEYS.aiSettings;
export const AI_FEATURE_DEFAULTS = { coachChat: true, puzzleHints: true, puzzleExplanations: true };

export function readAISettings() {
  const defaults = { setupComplete: false, enabled: false, features: AI_FEATURE_DEFAULTS };
  try {
    const stored = JSON.parse(localStorage.getItem(AI_SETTINGS_KEY) || '{}');
    return {
      ...defaults,
      ...stored,
      enabled: stored.enabled === true,
      setupComplete: stored.setupComplete === true,
      features: { ...AI_FEATURE_DEFAULTS, ...(stored.features || {}) }
    };
  } catch (_error) { return defaults; }
}

export function saveAISettings(settings) {
  try { localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings)); } catch (_error) { /* AI remains disabled for this session if preferences cannot be saved. */ }
}

export const DEPTH_KEY = STORAGE_KEYS.depth;
export const COACH_CONFIG_KEY = STORAGE_KEYS.coach;
const COACH_CONFIG_DEFAULTS = { provider: 'local', model: 'llama3.2', baseUrl: 'http://127.0.0.1:11434', apiKey: '' };

export function readAnalysisDepth() {
  return localStorage.getItem(DEPTH_KEY) || '14';
}

export function saveAnalysisDepth(depth) {
  localStorage.setItem(DEPTH_KEY, depth);
}

export const CLASSIFIER_PROFILE_KEY = STORAGE_KEYS.classifierProfile;
// Single calibrated rating-adaptive move classifier used site-wide.
export const CLASSIFIER_PROFILES = ['chesscom'];

export function readClassifierProfile() {
  return 'chesscom';
}

export function saveClassifierProfile() {
  try { localStorage.setItem(CLASSIFIER_PROFILE_KEY, 'chesscom'); }
  catch (_error) { /* The calibrated classifier still applies to this session. */ }
}

export const REVIEW_SPEED_KEY = STORAGE_KEYS.reviewSpeed;
export const REVIEW_SPEED_EVENT = 'openchesscoach:review-speed';
export const REVIEW_SPEEDS = ['standard'];

export function normalizeReviewSpeed() {
  return 'standard';
}

export function readReviewSpeed() {
  return 'standard';
}

export function saveReviewSpeed() {
  try { localStorage.setItem(REVIEW_SPEED_KEY, 'standard'); }
  catch (_error) { /* Standard mode applies to this session. */ }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(REVIEW_SPEED_EVENT, { detail: 'standard' }));
  }
  return 'standard';
}

export function readCoachConfig() {
  try { return { ...COACH_CONFIG_DEFAULTS, ...JSON.parse(localStorage.getItem(COACH_CONFIG_KEY) || '{}') }; }
  catch (_error) { return COACH_CONFIG_DEFAULTS; }
}

export function saveCoachConfig(coach) {
  localStorage.setItem(COACH_CONFIG_KEY, JSON.stringify(coach));
}

// ---------------------------------------------------------------------------
// Woodpecker / public puzzle pool persistence
// ---------------------------------------------------------------------------

export const PUBLIC_PUZZLE_POOL_KEY = STORAGE_KEYS.publicPuzzlePositions;
export const WOODPECKER_SERVED_KEY = STORAGE_KEYS.woodpeckerServedPuzzles;

export function readServedWoodpeckerKeys(progress = {}) {
  try {
    const saved = JSON.parse(localStorage.getItem(WOODPECKER_SERVED_KEY) || '[]');
    const keys = Array.isArray(saved) ? saved.filter((key) => typeof key === 'string') : [];
    const solved = Object.keys(progress.solved || {}).filter((key) => key.startsWith('woodpecker-public-'));
    const historical = (progress.solveTimes || []).filter((item) => item.mode === 'woodpecker' && item.key?.startsWith('woodpecker-public-')).map((item) => item.key);
    return new Set([...keys, ...solved, ...historical]);
  } catch (_error) { return new Set(); }
}

export function saveServedWoodpeckerKeys(keys) {
  try { localStorage.setItem(WOODPECKER_SERVED_KEY, JSON.stringify([...keys])); } catch (_error) { /* Keep the current session's no-repeat guard even if storage is unavailable. */ }
}

// Saved pools can outlive app releases. Older builds stored generated starter
// positions in the same key, so only real database rows (or the e2e test
// fixtures) may re-enter Woodpecker or One-Move from storage.
export function isDatabaseBackedPoolItem(item) {
  if (!item?.prevFen || !item?.answerUci || !item?.puzzleKey) return false;
  const key = String(item.puzzleKey);
  const source = String(item.source || '');
  if (key.startsWith('fixture-') && source.startsWith('Test fixture')) return true;
  if (key.startsWith('lichess-cc0-')) {
    return /Lichess CC0/i.test(source) && !/starter|Woodpecker Core|Endgame Trainer/i.test(source);
  }
  if (key.startsWith('woodpecker-public-')) {
    return /Lichess/i.test(source) && !/starter|Woodpecker Core|Endgame Trainer/i.test(source);
  }
  return false;
}

export function readWoodpeckerPool() {
  try {
    const saved = JSON.parse(localStorage.getItem(PUBLIC_PUZZLE_POOL_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter(isDatabaseBackedPoolItem) : [];
  } catch (_error) { return []; }
}

export function saveWoodpeckerPool(positions) {
  try { localStorage.setItem(PUBLIC_PUZZLE_POOL_KEY, JSON.stringify(positions)); } catch (_error) { /* Keep the session pool usable even if browser storage is full. */ }
}
