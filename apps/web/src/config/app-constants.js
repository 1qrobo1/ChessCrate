// Centralized app-wide JavaScript literals (single source of truth).
// Zero imports: safe to import from state, engine, api, utils, pages and components.
// Values here must preserve the exact existing runtime strings, keys and numbers.

// ── Elo / rating bands ────────────────────────────────────────────────
export const ELO_BAND_WIDTH = 100;
export const ELO_MIN_BAND = 400;
export const ELO_MAX_BAND = 2400;
export const DEFAULT_FALLBACK_ELO = 1200;

// ── Pagination & storage limits ──────────────────────────────────────────
export const LIBRARY_PAGE_SIZES = Object.freeze([25, 50, 100]);
export const DEFAULT_LIBRARY_PAGE_SIZE = 25;
export const QUEUE_PAGE_SIZE = 25;
export const LIBRARY_DEFAULT_LIMIT = 100;
export const LIBRARY_MAX_LIMIT = 500;
export const PGN_KEY_CACHE_MAX = 500;
export const LIBRARY_LOCALSTORAGE_MIRROR_MAX_CHARS = 1_500_000;
export const GAMES_MAX_STORED = 4000;
export const MAX_BACKUP_BYTES = 52_428_800;
export const LOCAL_BACKUP_MAX_BYTES = 50 * 1024 * 1024;
export const SETTINGS_BACKUP_MAX_BYTES = 200_000;
export const MAX_CUSTOM_SET_BYTES = 1_200_000;
export const MAX_TOTAL_CUSTOM_BYTES = 4_000_000;
export const SYNC_IMPORT_LIMIT = 100;
export const RECENT_RETRY_GAME_WINDOW = 5;
export const RECENT_RETRY_LIMIT = 10;
export const DEFAULT_ACCOUNT_FETCH_LIMIT = 100;
export const DEFAULT_AUTO_REVIEW_LIMIT = 6;
export const MAX_CURSOR_GAME_IDS = 12000;
export const RATING_CACHE_MAX_POINTS_PER_CONTROL = 1200;

// ── Timers / network budgets ─────────────────────────────────────────────
export const AUTO_REFRESH_MS = 2 * 60_000;
export const RATING_SYNC_TIMEOUT_MS = 120_000;
export const LICHESS_REFRESH_MS = 15 * 60_000;
export const CHESSCOM_REFRESH_MS = 12 * 60 * 60_000;
export const DEFAULT_FETCH_TIMEOUT_MS = 30_000;

// ── Engine analysis depth bounds ────────────────────────────────────────
export const ANALYSIS_DEPTH_MIN = 8;
export const ANALYSIS_DEPTH_MAX = 24;
export const LIGHT_ANALYSIS_DEPTH = 10;

// ── Per-endpoint API deadlines (ms) ──────────────────────────────────────
export const API_REQUEST_TIMEOUTS = Object.freeze({
  review: 300_000,
  analyze: 60_000,
  streamConnect: 15_000,
  health: 10_000,
  puzzles: 20_000,
  botMove: 60_000,
  coach: 105_000,
  ollamaModels: 12_000,
  import: 60_000,
  reportCard: 45_000,
  deepAnalyze: 120_000,
  maiaCompare: 25_000,
  archiveList: 20_000,
  archivePage: 25_000,
  importFull: 180_000,
  importExtended: 90_000,
  importProxyFull: 185_000,
  importProxyExtended: 95_000,
  puzzleQuery: 12_000,
  explorer: 12_000
});

// ── localStorage keys (exact strings — never rename) ──────────────────────
export const STORAGE_KEYS = Object.freeze({
  uiStyle: 'openchesscoach.uiStyle',
  navShell: 'openchesscoach.navShell',
  sidebarCollapsed: 'openchesscoach.sidebarCollapsed',
  uiDensity: 'openchesscoach.uiDensity',
  uiGlass: 'openchesscoach.uiGlass',
  boardAppearance: 'openchesscoach.boardAppearance',
  boardOrientation: 'openchesscoach.boardOrientation',
  interactionPreferences: 'openchesscoach.interactionPreferences',
  syncCursors: 'openchesscoach.syncCursors',
  ratingSettings: 'openchesscoach.ratingSettings',
  ratingCache: 'openchesscoach.ratingCache',
  library: 'openchesscoach.library',
  libraryLimit: 'openchesscoach.libraryLimit',
  trainingProgress: 'openchesscoach.trainingProgress',
  aiSettings: 'openchesscoach.aiSettings',
  depth: 'openchesscoach.depth',
  coach: 'openchesscoach.coach',
  classifierProfile: 'openchesscoach.classifierProfile',
  reviewSpeed: 'openchesscoach.reviewSpeed',
  publicPuzzlePositions: 'openchesscoach.publicPuzzlePositions',
  woodpeckerServedPuzzles: 'openchesscoach.woodpeckerServedPuzzles',
  customPieceSets: 'openchesscoach.customPieceSets',
  listudySrs: 'openchesscoach.listudySrs.v1',
  listudyDecks: 'openchesscoach.listudyDecks.v1',
  openingProgress: 'openchesscoach.openingProgress',
  lichessOpenings: 'openchesscoach.lichessOpenings',
  accountOnboarding: 'openchesscoach.accountOnboarding.v1',
  lichessToken: 'openchesscoach.lichessToken',
  lichessUsername: 'openchesscoach.lichessUsername',
  mistakeDrillHandoff: 'occ.handoff.mistakeDrill',
  woodpeckerCycleTimes: 'openchesscoach.woodpeckerCycleTimes',
  legacyOpeningsProgress: 'openchesscoach.openings.progress'
});

// ── IndexedDB database / store names (exact strings — never rename) ─────────
export const LIBRARY_DB_NAME = 'openchesscoach';
export const LIBRARY_DB_STORE = 'state';
export const USER_PROFILE_DB_NAME = 'openchesscoach-user-profile';
export const USER_PROFILE_STORE = 'profile';
export const BG_REVIEW_DB_NAME = 'openchesscoach-bg-review-queue';
export const BG_REVIEW_JOBS_STORE = 'jobs';
export const BG_REVIEW_BLUNDERS_STORE = 'blunders';
export const SYNC_CURSOR_DB_NAME = 'openchesscoach-sync-cursors';
export const SYNC_CURSOR_STORE = 'cursors';
export const POSITION_CACHE_DB_NAME = 'openchesscoach-position-cache';
export const POSITION_CACHE_STORE = 'positions';
