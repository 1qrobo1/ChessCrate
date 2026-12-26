// Account onboarding flags, opt-in launch gate, and weakness report aggregation.
// The full setup wizard is strictly opt-in (Settings → Relaunch onboarding).
// Cold arrivals and deep links never block on it; /dashboard shows Quick Start.

import { CORAL_THREAT_COLOR } from './semantic-colors.js';
import {
  STORAGE_KEYS,
  USER_PROFILE_DB_NAME as USER_PROFILE_DB_NAME_CONFIG,
  USER_PROFILE_STORE as USER_PROFILE_STORE_CONFIG
} from '../config/app-constants.js';

export const ACCOUNT_ONBOARDING_KEY = STORAGE_KEYS.accountOnboarding;
export const USER_PROFILE_DB_NAME = USER_PROFILE_DB_NAME_CONFIG;
export const USER_PROFILE_STORE = USER_PROFILE_STORE_CONFIG;
export const USER_PROFILE_EVENT = 'occ:user-profile-updated';

export const TRAINING_FOCUS_OPTIONS = Object.freeze([
  { id: 'blunders', label: 'Stop blundering', shortLabel: 'Blunder Fix', route: '/audit' },
  { id: 'openings', label: 'Fix openings', shortLabel: 'Openings', route: '/opening-weakness' },
  { id: 'endgames', label: 'Endgames & conversion', shortLabel: 'Endgames', route: '/endgames' }
]);

// Crisp warm-up tactical puzzles served only during the brief gap before
// Game 1 emits its first live blunder from background-review-queue.js.
export const WARMUP_INTERMISSION_PUZZLES = Object.freeze([
  {
    id: 'warmup-blackburne-trap',
    isWarmup: true,
    classificationType: 'blunder',
    title: 'Warm-up · Punish the Trap',
    prompt: 'Black just played 3...Nd4 offering the e5 pawn. Avoid the greedy capture and find the cleanest refutation.',
    fen: 'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 4',
    playerColor: 'w',
    moveNumber: 4,
    ply: 7,
    bestMoveUci: 'f3d4',
    bestMoveSan: 'Nxd4',
    playedBlunderUci: 'f3e5',
    playedBlunderSan: 'Nxe5',
    threatArrow: {
      from: 'd8',
      to: 'g5',
      uci: 'd8g5',
      color: CORAL_THREAT_COLOR,
      san: 'Qg5',
      label: 'Trap threat after Nxe5?: Qg5'
    },
    gameMeta: {
      white: 'Warm-up',
      black: 'Tactical Trap',
      openingName: 'Italian Game: Blackburne Shilling'
    }
  },
  {
    id: 'warmup-back-rank',
    isWarmup: true,
    classificationType: 'miss',
    title: 'Warm-up · Back-Rank Finish',
    prompt: 'Black’s king is boxed in on the 8th rank. Deliver the immediate tactical finish.',
    fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    playerColor: 'w',
    moveNumber: 31,
    ply: 61,
    bestMoveUci: 'd1d8',
    bestMoveSan: 'Rd8#',
    playedBlunderUci: 'd1d2',
    playedBlunderSan: 'Rd2',
    threatArrow: {
      from: 'g7',
      to: 'g6',
      uci: 'g7g6',
      color: CORAL_THREAT_COLOR,
      san: 'g6',
      label: 'Escape luft if you hesitate: g6'
    },
    gameMeta: {
      white: 'Warm-up',
      black: 'Back-Rank Motif',
      openingName: 'Rook Endgame'
    }
  }
]);

export const ONBOARDING_GATED_ROUTES = Object.freeze([
  '/training',
  '/shield',
  '/conversion',
  '/openings',
  '/opening-weakness',
  '/library',
  '/dna',
  '/audit',
  '/pacing',
  '/daily'
]);

const DEFAULT_STATE = Object.freeze({
  completed: false,
  skipped: false,
  provider: 'chesscom',
  username: '',
  focus: 'blunders',
  isDemo: false,
  importedCount: 0,
  reviewedCount: 0,
  updatedAt: null
});

export function normalizePathname(pathname) {
  const raw = String(pathname || '/').trim();
  if (!raw || raw === '/') return '/';
  return raw.endsWith('/') ? raw.slice(0, -1) : raw;
}

export function isOnboardingGatedPath(pathname) {
  const clean = normalizePathname(pathname);
  return ONBOARDING_GATED_ROUTES.includes(clean);
}

function normalizeFocus(value) {
  return TRAINING_FOCUS_OPTIONS.some((opt) => opt.id === value) ? value : 'blunders';
}

function normalizeProviderValue(value) {
  if (value === 'lichess') return 'lichess';
  if (value === 'demo') return 'demo';
  return 'chesscom';
}

function openUserProfileDb(dbName = USER_PROFILE_DB_NAME) {
  if (typeof indexedDB === 'undefined' || !indexedDB) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(dbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(USER_PROFILE_STORE)) {
          db.createObjectStore(USER_PROFILE_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (_err) {
      resolve(null);
    }
  });
}

export async function readUserProfileFromDb(dbName = USER_PROFILE_DB_NAME) {
  const db = await openUserProfileDb(dbName);
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(USER_PROFILE_STORE, 'readonly');
      const req = tx.objectStore(USER_PROFILE_STORE).get('active');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch (_err) {
      resolve(null);
    }
  });
}

export async function saveUserProfileToDb(profile, dbName = USER_PROFILE_DB_NAME) {
  if (profile && typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.persist === 'function') {
    Promise.resolve(navigator.storage.persisted?.())
      .then((already) => (already ? true : navigator.storage.persist()))
      .catch(() => {});
  }
  const db = await openUserProfileDb(dbName);
  if (!db || !profile) return;
  await new Promise((resolve) => {
    try {
      const tx = db.transaction(USER_PROFILE_STORE, 'readwrite');
      tx.objectStore(USER_PROFILE_STORE).put({ id: 'active', ...profile });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch (_err) {
      resolve();
    }
  });
}

export function readAccountOnboarding(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage) return { ...DEFAULT_STATE };
  try {
    const raw = storage.getItem(ACCOUNT_ONBOARDING_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STATE };
    return {
      ...DEFAULT_STATE,
      completed: parsed.completed === true,
      skipped: parsed.skipped === true,
      provider: normalizeProviderValue(parsed.provider),
      username: typeof parsed.username === 'string' ? parsed.username.trim() : '',
      focus: normalizeFocus(parsed.focus),
      isDemo: parsed.isDemo === true,
      importedCount: Math.max(0, Number(parsed.importedCount) || 0),
      reviewedCount: Math.max(0, Number(parsed.reviewedCount) || 0),
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : null
    };
  } catch (_err) {
    return { ...DEFAULT_STATE };
  }
}

export function saveAccountOnboarding(patch = {}, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const current = readAccountOnboarding(storage);
  const next = {
    ...current,
    ...(patch && typeof patch === 'object' ? patch : {}),
    provider: normalizeProviderValue(patch?.provider ?? current.provider),
    focus: normalizeFocus(patch?.focus ?? current.focus),
    isDemo: patch?.isDemo !== undefined ? Boolean(patch.isDemo) : Boolean(current.isDemo),
    updatedAt: Date.now()
  };
  if (storage) {
    try {
      storage.setItem(ACCOUNT_ONBOARDING_KEY, JSON.stringify(next));
    } catch (_err) { /* keep in-memory state if storage is blocked */ }
  }
  // Mirror durably into IndexedDB and notify subscribers.
  void saveUserProfileToDb(next);
  if (typeof globalThis.window?.dispatchEvent === 'function') {
    globalThis.window.dispatchEvent(new CustomEvent(USER_PROFILE_EVENT, { detail: next }));
  }
  return next;
}

export function resetAccountOnboarding(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (storage) {
    try { storage.removeItem(ACCOUNT_ONBOARDING_KEY); } catch (_err) { /* ignore */ }
  }
  const fresh = { ...DEFAULT_STATE };
  void saveUserProfileToDb(fresh);
  if (typeof globalThis.window?.dispatchEvent === 'function') {
    globalThis.window.dispatchEvent(new CustomEvent(USER_PROFILE_EVENT, { detail: fresh }));
  }
  return fresh;
}

export function shouldShowAccountOnboarding({
  pathname,
  libraryCount = 0,
  state = null,
  activeSession = false
} = {}) {
  if (activeSession) return true;
  if (!isOnboardingGatedPath(pathname)) return false;
  if (Number(libraryCount) > 0) return false;
  const resolved = state || readAccountOnboarding();
  if (resolved.completed || resolved.skipped) return false;
  return true;
}

/**
 * Onboarding wizard launch check. The wizard only opens when a session was
 * explicitly started from Settings ("Relaunch onboarding"). Cold arrivals
 * and deep links never auto-launch it, so the wizard is strictly opt-in.
 */
export function shouldLaunchFirstRunOnboarding({ activeSession = false } = {}) {
  return Boolean(activeSession);
}

/**
 * Single local source of truth for the user's connected chess identity across
 * all downstream workspaces.
 */
export function resolveConnectedProfile({
  accountOnboarding = null,
  accountSync = null,
  library = []
} = {}) {
  const onboarding = accountOnboarding || readAccountOnboarding();
  const accounts = Array.isArray(accountSync?.accounts) ? accountSync.accounts : [];
  const primaryAccount = accounts.find((acc) => acc.id === accountSync?.settings?.primaryAccountId) || accounts[0] || null;

  if (onboarding?.username) {
    return {
      connected: true,
      provider: onboarding.provider === 'lichess' ? 'lichess' : (onboarding.provider === 'demo' ? 'demo' : 'chesscom'),
      username: onboarding.username,
      focus: normalizeFocus(onboarding.focus),
      isDemo: Boolean(onboarding.isDemo || onboarding.provider === 'demo')
    };
  }
  if (primaryAccount?.username) {
    return {
      connected: true,
      provider: primaryAccount.provider === 'lichess' ? 'lichess' : 'chesscom',
      username: primaryAccount.username,
      focus: normalizeFocus(onboarding?.focus),
      isDemo: false
    };
  }
  const firstNamed = (Array.isArray(library) ? library : []).find((item) => item?.username);
  if (firstNamed?.username) {
    return {
      connected: true,
      provider: firstNamed.provider === 'lichess' ? 'lichess' : (firstNamed.provider === 'demo' ? 'demo' : 'chesscom'),
      username: String(firstNamed.username).trim(),
      focus: normalizeFocus(onboarding?.focus),
      isDemo: firstNamed.provider === 'demo'
    };
  }
  return {
    connected: false,
    provider: onboarding?.provider === 'lichess' ? 'lichess' : 'chesscom',
    username: '',
    focus: normalizeFocus(onboarding?.focus),
    isDemo: false
  };
}

export function summarizeOnboardingWeaknesses(library = []) {
  const items = Array.isArray(library) ? library : [];
  const counts = {
    games: items.length,
    blunders: 0,
    mistakes: 0,
    misses: 0,
    inaccuracies: 0,
    totalCritical: 0,
    openingErrors: 0,
    middlegameErrors: 0,
    endgameErrors: 0
  };

  for (const item of items) {
    const records = Array.isArray(item?.review?.records) ? item.review.records : [];
    const username = String(item?.username || '').trim().toLowerCase();
    const headers = item?.review?.headers || {};
    let ownedColor = null;
    if (username) {
      if (String(headers.White || '').trim().toLowerCase() === username) ownedColor = 'w';
      else if (String(headers.Black || '').trim().toLowerCase() === username) ownedColor = 'b';
    }
    for (const record of records) {
      if (ownedColor && record.color !== ownedColor) continue;
      const type = record?.classification?.type;
      if (type === 'blunder') counts.blunders += 1;
      else if (type === 'mistake') counts.mistakes += 1;
      else if (type === 'miss') counts.misses += 1;
      else if (type === 'inaccuracy') counts.inaccuracies += 1;

      if (type === 'blunder' || type === 'mistake' || type === 'miss') {
        counts.totalCritical += 1;
        const moveNum = Number(record.moveNumber || Math.ceil((Number(record.ply) || 1) / 2));
        if (moveNum <= 12) counts.openingErrors += 1;
        else if (moveNum <= 30) counts.middlegameErrors += 1;
        else counts.endgameErrors += 1;
      }
    }
  }

  let topFocus = 'Tactical sharpness';
  if (counts.openingErrors >= counts.middlegameErrors && counts.openingErrors >= counts.endgameErrors && counts.openingErrors > 0) {
    topFocus = 'Opening traps & early development';
  } else if (counts.endgameErrors > counts.middlegameErrors && counts.endgameErrors > 0) {
    topFocus = 'Endgame conversion & calculation';
  } else if (counts.blunders > 0) {
    topFocus = 'Blunder prevention & hanging pieces';
  } else if (counts.mistakes > 0 || counts.misses > 0) {
    topFocus = 'Middlegame tactics & missed opportunities';
  }

  return { ...counts, topFocus };
}

/**
 * Compute the 3 concrete Personal Diagnosis findings for Step 3 from the user's
 * locally reviewed games:
 *  1) Accuracy & Rating Snapshot
 *  2) Biggest Opening Leak
 *  3) Top Recurring Blunder / Tactical Theme
 */
export function buildPersonalDiagnosis(library = [], { username = '', focus = 'blunders' } = {}) {
  const items = Array.isArray(library) ? library : [];
  const weaknesses = summarizeOnboardingWeaknesses(items);
  const handle = String(username || '').trim().toLowerCase();

  let accSum = 0;
  let accCount = 0;
  let ratingSum = 0;
  let ratingCount = 0;
  const openingMap = new Map();

  for (const item of items) {
    const rev = item?.review || item;
    const headers = rev?.headers || {};
    const summaries = rev?.summaries || {};
    const itemHandle = String(item?.username || handle || '').trim().toLowerCase();
    let side = null;
    if (itemHandle) {
      if (String(headers.White || '').trim().toLowerCase() === itemHandle) side = 'w';
      else if (String(headers.Black || '').trim().toLowerCase() === itemHandle) side = 'b';
    }
    const targetSides = side ? [side] : ['w', 'b'];
    for (const s of targetSides) {
      const acc = Number(summaries?.[s]?.accuracy);
      if (Number.isFinite(acc) && acc > 0) {
        accSum += acc;
        accCount += 1;
      }
      const est = Number(summaries?.[s]?.estimatedRating || summaries?.[s]?.gameRating);
      if (Number.isFinite(est) && est > 0) {
        ratingSum += est;
        ratingCount += 1;
      }
    }

    const openingName = String(headers.Opening || rev?.opening?.name || headers.ECO || 'Opening Line').trim();
    const recList = Array.isArray(rev?.records) ? rev.records : [];
    let earlyErrors = 0;
    for (const r of recList) {
      if (side && r.color !== side) continue;
      const moveNum = Number(r.moveNumber || Math.ceil((Number(r.ply) || 1) / 2));
      const t = r?.classification?.type;
      if (moveNum <= 14 && (t === 'blunder' || t === 'mistake' || t === 'miss')) {
        earlyErrors += 1;
      }
    }
    let score = 0.5;
    const res = String(headers.Result || '').trim();
    if (side === 'w') score = res === '1-0' ? 1 : (res === '0-1' ? 0 : 0.5);
    else if (side === 'b') score = res === '0-1' ? 1 : (res === '1-0' ? 0 : 0.5);

    const prev = openingMap.get(openingName) || { name: openingName, games: 0, scoreSum: 0, earlyErrors: 0 };
    prev.games += 1;
    prev.scoreSum += score;
    prev.earlyErrors += earlyErrors;
    openingMap.set(openingName, prev);
  }

  const avgAccuracy = accCount > 0 ? Math.round((accSum / accCount) * 10) / 10 : null;
  const avgRating = ratingCount > 0 ? Math.round(ratingSum / ratingCount / 10) * 10 : null;

  let biggestOpeningLeak = null;
  for (const entry of openingMap.values()) {
    const winRate = Math.round((entry.scoreSum / Math.max(1, entry.games)) * 100);
    const severity = entry.earlyErrors * 25 + (100 - winRate);
    if (!biggestOpeningLeak || severity > biggestOpeningLeak.severity) {
      biggestOpeningLeak = { ...entry, winRate, severity };
    }
  }

  const blundersPerGame = items.length ? Math.round((weaknesses.blunders / items.length) * 10) / 10 : 0;
  const dominantPhase =
    weaknesses.openingErrors >= weaknesses.middlegameErrors && weaknesses.openingErrors >= weaknesses.endgameErrors && weaknesses.openingErrors > 0
      ? 'Opening (moves 1–12)'
      : weaknesses.endgameErrors > weaknesses.middlegameErrors && weaknesses.endgameErrors > 0
        ? 'Endgame (moves 31+)'
        : 'Middlegame (moves 13–30)';

  return {
    gamesReviewed: items.length,
    avgAccuracy,
    avgRating,
    blundersPerGame,
    weaknesses,
    biggestOpeningLeak,
    dominantPhase,
    focus: normalizeFocus(focus),
    findings: [
      {
        id: 'snapshot',
        eyebrow: 'Accuracy & Rating Snapshot',
        title: avgAccuracy !== null ? `${avgAccuracy}% avg accuracy` : `${items.length} games reviewed`,
        detail: avgRating
          ? `Estimated performance ~${avgRating} Elo across ${items.length} reviewed ${items.length === 1 ? 'game' : 'games'} (${blundersPerGame} blunders/game).`
          : `Reviewed ${items.length} ${items.length === 1 ? 'game' : 'games'} locally with Stockfish 19 (${weaknesses.blunders} blunders, ${weaknesses.mistakes} mistakes).`,
        route: '/dna',
        actionLabel: 'Open Chess DNA'
      },
      {
        id: 'opening',
        eyebrow: 'Biggest Opening Leak',
        title: biggestOpeningLeak ? biggestOpeningLeak.name : 'Repertoire scan ready',
        detail: biggestOpeningLeak
          ? `${biggestOpeningLeak.winRate}% score across ${biggestOpeningLeak.games} ${biggestOpeningLeak.games === 1 ? 'game' : 'games'} with ${biggestOpeningLeak.earlyErrors} early critical ${biggestOpeningLeak.earlyErrors === 1 ? 'error' : 'errors'}.`
          : 'Inspect your opening win rates and early traps by color.',
        route: '/openings',
        actionLabel: 'Open Openings'
      },
      {
        id: 'tactics',
        eyebrow: 'Top Recurring Blunder Theme',
        title: weaknesses.topFocus,
        detail: `${weaknesses.totalCritical} critical moments detected, concentrated in the ${dominantPhase}. Ready to drill in Blunder Fix & Woodpecker.`,
        route: '/audit',
        actionLabel: 'Start Blunder Fix'
      }
    ]
  };
}
