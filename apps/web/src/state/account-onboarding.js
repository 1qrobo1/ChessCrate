// Account onboarding flags, route gating, and weakness report aggregation.
// Routes that depend on the player's own reviewed games route first-time users
// through AccountOnboarding until they import/review or explicitly skip.

export const ACCOUNT_ONBOARDING_KEY = 'openchesscoach.accountOnboarding.v1';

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
      provider: parsed.provider === 'lichess' ? 'lichess' : 'chesscom',
      username: typeof parsed.username === 'string' ? parsed.username.trim() : '',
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
    provider: (patch?.provider || current.provider) === 'lichess' ? 'lichess' : 'chesscom',
    updatedAt: Date.now()
  };
  if (storage) {
    try {
      storage.setItem(ACCOUNT_ONBOARDING_KEY, JSON.stringify(next));
    } catch (_err) { /* keep in-memory state if storage is blocked */ }
  }
  return next;
}

export function resetAccountOnboarding(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (storage) {
    try { storage.removeItem(ACCOUNT_ONBOARDING_KEY); } catch (_err) { /* ignore */ }
  }
  return { ...DEFAULT_STATE };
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
