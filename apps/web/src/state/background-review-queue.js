import { Chess } from 'chess.js';
import {
  gameFromPgn,
  mergeGames,
  normalizeProvider,
  openingNameFor,
  persistGames,
  readStoredGames
} from './game-library.js';
import {
  findSavedReview,
  mergeReviewLibraries,
  normalizeLibrary,
  normalizeLibraryEntry,
  nextReviewId,
  persistLibrary,
  pgnKey,
  pgnKeyFromParsed,
  readAnalysisDepth,
  readClassifierProfile,
  readStoredLibrary
} from './library.js';
import { reviewGameInClient } from '../engine/client-engine-logic.js';
import { clientEnginePool } from '../engine/stockfish-worker-pool.js';
import { reviewPositionCache } from '../engine/review-position-cache.js';
import { friendlyErrorMessage } from '../utils/friendly-errors.js';
import { filterBlundersForPlayer } from '../utils/blunder-heatmap.js';
import { toBoardColor } from '../utils/featured-side.js';
import { BEST_MOVE_COLOR, CORAL_THREAT_COLOR } from './semantic-colors.js';
import {
  BG_REVIEW_BLUNDERS_STORE as BG_REVIEW_BLUNDERS_STORE_CONFIG,
  BG_REVIEW_DB_NAME as BG_REVIEW_DB_NAME_CONFIG,
  BG_REVIEW_JOBS_STORE as BG_REVIEW_JOBS_STORE_CONFIG,
  DEFAULT_ACCOUNT_FETCH_LIMIT as DEFAULT_ACCOUNT_FETCH_LIMIT_CONFIG,
  DEFAULT_AUTO_REVIEW_LIMIT as DEFAULT_AUTO_REVIEW_LIMIT_CONFIG
} from '../config/app-constants.js';

export const BG_REVIEW_DB_NAME = BG_REVIEW_DB_NAME_CONFIG;
export const BG_REVIEW_JOBS_STORE = BG_REVIEW_JOBS_STORE_CONFIG;
export const BG_REVIEW_BLUNDERS_STORE = BG_REVIEW_BLUNDERS_STORE_CONFIG;
export { BEST_MOVE_COLOR, CORAL_THREAT_COLOR };
export const BG_REVIEW_COMPLETE_EVENT = 'occ:background-review-game-complete';
export const LIVE_BLUNDER_EVENT = 'occ:live-blunder-discovered';
export const DEFAULT_ACCOUNT_FETCH_LIMIT = DEFAULT_ACCOUNT_FETCH_LIMIT_CONFIG;
export const DEFAULT_AUTO_REVIEW_LIMIT = DEFAULT_AUTO_REVIEW_LIMIT_CONFIG;

function parseUciSquares(uci) {
  const clean = String(uci || '').trim().toLowerCase();
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(clean)) return null;
  return {
    uci: clean,
    from: clean.slice(0, 2),
    to: clean.slice(2, 4),
    promotion: clean.slice(4) || undefined
  };
}

function uciToSan(fen, uci) {
  const parsed = parseUciSquares(uci);
  if (!parsed || !fen) return '';
  try {
    const board = new Chess(fen);
    const move = board.move({
      from: parsed.from,
      to: parsed.to,
      ...(parsed.promotion ? { promotion: parsed.promotion } : {})
    });
    return move?.san || '';
  } catch (_error) {
    return '';
  }
}

function resolvePlayerColor(headers = {}, username = '') {
  const handle = String(username || '').trim().toLowerCase();
  if (!handle) return null;
  const white = String(headers.White || '').trim().toLowerCase();
  const black = String(headers.Black || '').trim().toLowerCase();
  if (white && white === handle) return 'w';
  if (black && black === handle) return 'b';
  return null;
}

/**
 * Extract playable blunder puzzle objects (including Coral opponent refutation
 * threat arrows) from a completed browser game review.
 */
export function extractBlundersFromReview(review, {
  username = '',
  provider = 'pgn',
  gameKey = '',
  url = '',
  includeMisses = true,
  featuredSide = '',
  userColor = ''
} = {}) {
  if (!review || !Array.isArray(review.records) || !review.records.length) return [];
  const headers = review.headers || {};
  const sourceKey = pgnKeyFromParsed(headers, review.records, review.pgn || '');
  const resolvedGameKey = gameKey || sourceKey;
  const explicitFeaturedColor = toBoardColor(featuredSide) || toBoardColor(userColor);
  const targetColor = explicitFeaturedColor || resolvePlayerColor(headers, username);
  const openingName = openingNameFor(headers, review.records);
  const gameMeta = {
    gameKey: resolvedGameKey,
    sourceKey,
    provider: normalizeProvider(provider),
    url: String(url || headers.Site || '').trim(),
    white: String(headers.White || 'White').trim(),
    black: String(headers.Black || 'Black').trim(),
    whiteElo: headers.WhiteElo || '',
    blackElo: headers.BlackElo || '',
    result: String(headers.Result || '*').trim(),
    date: String(headers.UTCDate || headers.Date || '').trim(),
    timeControl: String(headers.TimeControl || '').trim(),
    openingName,
    ...(explicitFeaturedColor ? { featuredSide: explicitFeaturedColor === 'b' ? 'black' : 'white' } : {})
  };

  const puzzles = [];
  for (let idx = 0; idx < review.records.length; idx += 1) {
    const rec = review.records[idx];
    const type = rec?.classification?.type;
    const isBlunder = type === 'blunder' || (includeMisses && type === 'miss');
    if (!isBlunder) continue;
    if (targetColor && rec.color !== targetColor) continue;

    const bestUci = rec.engineBefore?.bestMoveUci || rec.engineBefore?.bestMove || '';
    const bestSquares = parseUciSquares(bestUci);
    const playedSquares = parseUciSquares(rec.uci);
    if (!rec.prevFen || !bestSquares || !playedSquares) continue;
    // A drill must ask for a better move than the one played. Skip evaluation
    // swings where the engine's top choice was the move itself.
    if (bestSquares.uci === playedSquares.uci) continue;

    const bestMoveSan = uciToSan(rec.prevFen, bestSquares.uci);
    const threatUci = rec.engineAfter?.bestMoveUci || rec.engineAfter?.bestMove || '';
    const threatSquares = parseUciSquares(threatUci);
    const threatSan = threatSquares ? uciToSan(rec.fen, threatSquares.uci) : '';

    const ply = idx + 1;
    const moveNumber = Math.floor(idx / 2) + 1;

    puzzles.push({
      id: `${resolvedGameKey}:ply${ply}`,
      classificationType: type,
      fen: rec.prevFen,
      afterBlunderFen: rec.fen,
      playerColor: rec.color,
      ply,
      moveNumber,
      bestMoveUci: bestSquares.uci,
      bestMoveSan,
      bestMoveFrom: bestSquares.from,
      bestMoveTo: bestSquares.to,
      playedBlunderUci: playedSquares.uci,
      playedBlunderSan: rec.san || uciToSan(rec.prevFen, playedSquares.uci),
      playedBlunderFrom: playedSquares.from,
      playedBlunderTo: playedSquares.to,
      threatArrow: threatSquares
        ? {
            from: threatSquares.from,
            to: threatSquares.to,
            color: CORAL_THREAT_COLOR,
            uci: threatSquares.uci,
            san: threatSan,
            label: threatSan ? `Threat: ${threatSan}` : 'Opponent threat'
          }
        : null,
      bestMoveArrow: {
        from: bestSquares.from,
        to: bestSquares.to,
        color: BEST_MOVE_COLOR,
        uci: bestSquares.uci,
        san: bestMoveSan
      },
      evalBeforeCp: Number(rec.engineBefore?.rawCp ?? 0),
      evalAfterCp: Number(rec.engineAfter?.rawCp ?? 0),
      centipawnLoss: Math.round(Number(rec.classification?.centipawnLoss || 0)),
      winDrop: Number(rec.classification?.winDrop ?? (Number(rec.classification?.loss || 0) * 100)),
      discoveredAt: Date.now(),
      gameMeta
    });
  }
  return puzzles;
}

/**
 * Browser-direct Chess.com / Lichess recent-game fetcher (100% client-side,
 * zero dependency on apps/api or any remote proxy).
 */
export async function fetchRecentProviderGames(options = {}) {
  try {
    return await fetchRecentProviderGamesRaw(options);
  } catch (error) {
    if (error?.name === 'AbortError' || options?.signal?.aborted) throw error;
    throw new Error(friendlyErrorMessage(error, 'Could not reach the provider. Check your connection and try again.', {
      provider: options?.provider
    }));
  }
}

function toExcludeTokenSet(excludeKeys) {
  const set = new Set();
  if (!excludeKeys) return set;
  const iter = excludeKeys instanceof Set ? excludeKeys : Array.isArray(excludeKeys) ? excludeKeys : [];
  for (const item of iter) {
    const token = String(item || '').trim();
    if (token) set.add(token);
  }
  return set;
}

function isExcludedGame(parsed, rawUrl, rawId, provider, excludeSet) {
  if (!excludeSet.size) return false;
  const tokens = [
    parsed?.key,
    parsed?.sourceKey,
    rawUrl,
    rawId,
    rawId ? `${provider}:${rawId}` : '',
    rawUrl ? `${provider}:${rawUrl}` : ''
  ];
  return tokens.some((token) => token && excludeSet.has(String(token).trim()));
}

async function fetchRecentProviderGamesRaw({
  provider,
  username,
  limit = DEFAULT_ACCOUNT_FETCH_LIMIT,
  beforeTimestamp = 0,
  excludeKeys = null,
  signal,
  fetchImpl = globalThis.fetch
} = {}) {
  const cleanProvider = normalizeProvider(provider);
  const cleanUser = String(username || '').trim();
  const cap = Math.max(1, Math.min(500, Math.floor(Number(limit) || DEFAULT_ACCOUNT_FETCH_LIMIT)));
  const beforeMs = Number(beforeTimestamp) > 0 ? Number(beforeTimestamp) : 0;
  const excludeSet = toExcludeTokenSet(excludeKeys);
  if (!cleanUser) throw new Error('Username is required to import games.');
  if (typeof fetchImpl !== 'function') throw new Error('Fetch API is unavailable.');

  if (cleanProvider === 'chesscom') {
    const encoded = encodeURIComponent(cleanUser.toLowerCase());
    const archivesRes = await fetchImpl(`https://api.chess.com/pub/player/${encoded}/games/archives`, {
      headers: { Accept: 'application/json' },
      signal
    });
    if (!archivesRes.ok) {
      throw new Error(archivesRes.status === 404
        ? `No Chess.com account named ${cleanUser}.`
        : `Chess.com could not load that account right now (HTTP ${archivesRes.status}).`);
    }
    let archivesJson;
    try { archivesJson = await archivesRes.json(); }
    catch (_error) { throw new Error('Chess.com returned an unexpected response. Check your connection and try again.'); }
    const urls = Array.isArray(archivesJson?.archives) ? [...archivesJson.archives].reverse() : [];
    const collected = [];
    const seen = new Set();
    for (const archiveUrl of urls) {
      if (collected.length >= cap) break;
      if (beforeMs > 0) {
        const match = String(archiveUrl || '').match(/\/(\d{4})\/(\d{2})$/);
        if (match) {
          const monthStartMs = Date.UTC(Number(match[1]), Number(match[2]) - 1, 1);
          if (monthStartMs > beforeMs + 86_400_000) continue;
        }
      }
      const monthRes = await fetchImpl(archiveUrl, { headers: { Accept: 'application/json' }, signal });
      if (!monthRes.ok) continue;
      let monthJson;
      try { monthJson = await monthRes.json(); }
      catch (_error) { continue; }
      const monthGames = (Array.isArray(monthJson?.games) ? [...monthJson.games] : [])
        .sort((a, b) => (Number(b?.end_time) || 0) - (Number(a?.end_time) || 0));
      for (const g of monthGames) {
        if (collected.length >= cap) break;
        if (!g?.pgn || (g.rules && g.rules !== 'chess')) continue;
        const endTime = Number(g.end_time) > 0 ? Number(g.end_time) * 1000 : null;
        if (beforeMs > 0 && endTime && endTime > beforeMs) continue;
        const rawUrl = String(g.url || '').trim();
        const rawId = String(g.uuid || rawUrl || '').trim();
        let parsed;
        try {
          parsed = gameFromPgn(g.pgn, {
            provider: 'chesscom',
            username: cleanUser,
            externalId: rawId,
            url: rawUrl,
            endTime,
            white: g.white?.username,
            black: g.black?.username
          });
        } catch (_err) {
          continue;
        }
        if (!parsed) continue;
        if (seen.has(parsed.sourceKey) || isExcludedGame(parsed, rawUrl, rawId, 'chesscom', excludeSet)) continue;
        seen.add(parsed.sourceKey);
        collected.push(parsed);
      }
    }
    return collected;
  }

  if (cleanProvider === 'lichess') {
    const encoded = encodeURIComponent(cleanUser);
    const untilQuery = beforeMs > 0 ? `&until=${Math.floor(beforeMs)}` : '';
    const url = `https://lichess.org/api/games/user/${encoded}?max=${cap}&pgnInJson=true&opening=true&clocks=true${untilQuery}`;
    const res = await fetchImpl(url, {
      headers: { Accept: 'application/x-ndjson' },
      signal
    });
    if (!res.ok) {
      throw new Error(res.status === 404
        ? `No Lichess account named ${cleanUser}.`
        : `Lichess could not load that account right now (HTTP ${res.status}).`);
    }
    const body = await res.text();
    const lines = body.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const collected = [];
    const seen = new Set();
    for (const line of lines) {
      if (collected.length >= cap) break;
      try {
        const g = JSON.parse(line);
        if (!g?.pgn || (g.variant && g.variant !== 'standard')) continue;
        const endTime = Number(g.lastMoveAt || g.createdAt) || null;
        if (beforeMs > 0 && endTime && endTime > beforeMs) continue;
        const rawId = String(g.id || '').trim();
        const gameUrl = rawId ? `https://lichess.org/${encodeURIComponent(rawId)}` : '';
        const parsed = gameFromPgn(g.pgn, {
          provider: 'lichess',
          username: cleanUser,
          externalId: rawId,
          url: gameUrl,
          endTime,
          white: g.players?.white?.user?.name,
          black: g.players?.black?.user?.name
        });
        if (!parsed) continue;
        if (seen.has(parsed.sourceKey) || isExcludedGame(parsed, gameUrl, rawId, 'lichess', excludeSet)) continue;
        seen.add(parsed.sourceKey);
        collected.push(parsed);
      } catch (_err) { /* ignore malformed NDJSON line */ }
    }
    return collected;
  }

  throw new Error(`Unsupported provider: ${provider}`);
}

function createIndexedDbQueueStorage(dbName = BG_REVIEW_DB_NAME) {
  let dbPromise = null;
  const openDb = () => {
    if (typeof indexedDB === 'undefined' || !indexedDB) return Promise.resolve(null);
    if (!dbPromise) {
      dbPromise = new Promise((resolve) => {
        try {
          const req = indexedDB.open(dbName, 1);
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
          req.onerror = () => resolve(null);
        } catch (_err) {
          resolve(null);
        }
      });
    }
    return dbPromise;
  };

  const getAllFrom = async (storeName) => {
    const db = await openDb();
    if (!db) return [];
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } catch (_err) {
        resolve([]);
      }
    });
  };

  const putMany = async (storeName, items) => {
    const db = await openDb();
    if (!db || !items.length) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        for (const item of items) store.put(item);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_err) {
        resolve();
      }
    });
  };

  const clearStore = async (storeName) => {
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
  };

  const removeMatchingFrom = async (storeName, tokens) => {
    const db = await openDb();
    if (!db) return;
    const list = (Array.isArray(tokens) ? tokens : [tokens]).map((token) => String(token || '').trim()).filter(Boolean);
    if (!list.length) return;
    await new Promise((resolve) => {
      try {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const request = store.getAll();
        request.onsuccess = () => {
          const rows = Array.isArray(request.result) ? request.result : [];
          for (const row of rows) {
            if (!row) continue;
            const keys = [
              row.id,
              row.gameKey,
              row.sourceKey,
              row.url,
              row.externalId,
              row.provider && row.externalId ? `${row.provider}:${row.externalId}` : ''
            ].map((value) => String(value || '').trim()).filter(Boolean);
            const hit = keys.some((key) => list.some((token) => key === token || key.startsWith(`${token}:`)));
            if (hit) store.delete(row.id);
          }
        };
        request.onerror = () => {};
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch (_err) {
        resolve();
      }
    });
  };

  return {
    getAllJobs: () => getAllFrom(BG_REVIEW_JOBS_STORE),
    putJobs: (jobs) => putMany(BG_REVIEW_JOBS_STORE, jobs),
    getAllBlunders: () => getAllFrom(BG_REVIEW_BLUNDERS_STORE),
    putBlunders: (blunders) => putMany(BG_REVIEW_BLUNDERS_STORE, blunders),
    removeGamesMatching: (tokens) => Promise.all([
      removeMatchingFrom(BG_REVIEW_JOBS_STORE, tokens),
      removeMatchingFrom(BG_REVIEW_BLUNDERS_STORE, tokens)
    ]),
    async clear() {
      await Promise.all([clearStore(BG_REVIEW_JOBS_STORE), clearStore(BG_REVIEW_BLUNDERS_STORE)]);
    }
  };
}

function yieldToUiThread() {
  return new Promise((resolve) => {
    if (typeof globalThis.requestIdleCallback === 'function') {
      globalThis.requestIdleCallback(() => resolve(), { timeout: 50 });
      return;
    }
    setTimeout(resolve, 0);
  });
}

export function persistCompletedReviewToUnifiedStore(game, review) {
  const existingGames = readStoredGames();
  const parsedGame = game?.pgn
    ? gameFromPgn(game.pgn, {
        provider: game.provider,
        username: game.username,
        externalId: game.externalId,
        url: game.url
      })
    : null;
  if (parsedGame) {
    persistGames(mergeGames(existingGames, [parsedGame]));
  }

  const library = normalizeLibrary(readStoredLibrary());
  const reviewPayload = review && typeof review === 'object' ? { ...review } : null;
  const headers = reviewPayload?.headers || {};
  const sourceKey = pgnKeyFromParsed(headers, reviewPayload?.records || [], reviewPayload?.pgn || game?.pgn || '');
  const existing = findSavedReview(library, sourceKey);
  const provider = normalizeProvider(game?.provider || existing?.provider || 'pgn');
  const title = String(existing?.title || '').trim()
    || `${String(headers.White || game?.white || 'White').trim()} vs ${String(headers.Black || game?.black || 'Black').trim()}`;
  const featuredColor = toBoardColor(game?.featuredSide) || toBoardColor(game?.userColor);
  const entry = normalizeLibraryEntry({
    ...(existing || {}),
    id: existing?.id || nextReviewId(library),
    sourceKey,
    title,
    savedAt: existing?.savedAt || Date.now(),
    provider,
    importSource: existing?.importSource || provider,
    username: String(game?.username || existing?.username || '').trim(),
    ...(featuredColor ? { userColor: featuredColor, featuredSide: featuredColor === 'b' ? 'black' : 'white' } : {}),
    externalId: String(game?.externalId || existing?.externalId || '').trim(),
    url: String(game?.url || existing?.url || '').trim(),
    ...(game?.accountId || existing?.accountId ? { accountId: game?.accountId || existing?.accountId } : {}),
    ...(game?.accountLabel || existing?.accountLabel ? { accountLabel: game?.accountLabel || existing?.accountLabel } : {}),
    review: { ...(existing?.review || {}), ...(reviewPayload || {}), headers }
  });
  const merged = mergeReviewLibraries([entry], library);
  void persistLibrary(merged);
  return entry;
}

export function persistImportedGamesToUnifiedStore(incomingGames = []) {
  const list = Array.isArray(incomingGames) ? incomingGames.filter(Boolean) : [];
  if (!list.length) return [];
  const merged = mergeGames(readStoredGames(), list);
  persistGames(merged);
  return merged;
}

function defaultReviewedKeys() {
  const library = normalizeLibrary(readStoredLibrary());
  const keys = new Set();
  for (const entry of library) {
    if (entry?.sourceKey) keys.add(entry.sourceKey);
    else if (entry?.review?.pgn) {
      try {
        const key = pgnKey(entry.review.pgn);
        if (key) keys.add(key);
      } catch (_err) { /* ignore malformed PGN */ }
    }
  }
  return keys;
}

export function createBackgroundReviewQueue({
  storage = null,
  pool = clientEnginePool,
  positionCache = reviewPositionCache,
  reviewGameFn = reviewGameInClient,
  persistResultFn = persistCompletedReviewToUnifiedStore,
  persistGamesFn = persistImportedGamesToUnifiedStore,
  getReviewedKeysFn = defaultReviewedKeys,
  fetchGamesFn = fetchRecentProviderGames,
  yieldFn = yieldToUiThread
} = {}) {
  const backing = storage || createIndexedDbQueueStorage();
  const jobs = new Map(); // id -> job
  const blunders = new Map(); // puzzleId -> blunder puzzle
  const statusListeners = new Set();
  const blunderListeners = new Set();

  let hydrated = false;
  let running = false;
  let paused = false;
  let activeJobId = null;
  let activeController = null;
  let activeSession = null;
  let runPromise = null;
  let blunderCursor = 0;

  const snapshotStatus = () => {
    let pending = 0;
    let completed = 0;
    let failed = 0;
    let activeGame = null;
    for (const job of jobs.values()) {
      if (job.status === 'pending' || job.status === 'running') pending += 1;
      else if (job.status === 'completed') completed += 1;
      else if (job.status === 'failed') failed += 1;
      if (job.id === activeJobId) {
        activeGame = {
          id: job.id,
          gameKey: job.gameKey,
          white: job.white,
          black: job.black,
          provider: job.provider,
          progress: job.progress || null
        };
      }
    }
    const dedupedBlunders = new Set();
    for (const puzzle of blunders.values()) {
      const job = jobs.get(puzzle?.gameMeta?.gameKey);
      const filtered = filterBlundersForPlayer([puzzle], job?.username || '');
      if (!filtered.length) continue;
      const gameKey = String(puzzle?.gameMeta?.gameKey || '').trim();
      const key = (puzzle?.fen && puzzle?.playedBlunderUci)
        ? `${gameKey}|${puzzle.fen}|${puzzle.playedBlunderUci}`
        : puzzle?.id;
      if (key) dedupedBlunders.add(key);
    }
    return {
      state: running ? (paused ? 'paused' : 'running') : (paused ? 'paused' : 'idle'),
      total: jobs.size,
      pending,
      completed,
      failed,
      activeGame,
      blunderCount: dedupedBlunders.size
    };
  };

  const emitStatus = () => {
    const snap = snapshotStatus();
    for (const fn of statusListeners) {
      try { fn(snap); } catch (_err) { /* ignore listener errors */ }
    }
    return snap;
  };

  const emitBlunder = (puzzle) => {
    for (const fn of blunderListeners) {
      try { fn(puzzle); } catch (_err) { /* ignore listener errors */ }
    }
    if (typeof globalThis.window?.dispatchEvent === 'function') {
      globalThis.window.dispatchEvent(new CustomEvent(LIVE_BLUNDER_EVENT, { detail: puzzle }));
    }
  };

  let hydratePromise = null;
  const hydrate = () => {
    if (!hydratePromise) {
      hydratePromise = (async () => {
        const [storedJobs, storedBlunders] = await Promise.all([
          backing.getAllJobs().catch(() => []),
          backing.getAllBlunders().catch(() => [])
        ]);
        for (const job of storedJobs) {
          if (!job?.id) continue;
          // Reset any previously interrupted 'running' job back to 'pending' so reload resumes cleanly.
          jobs.set(job.id, job.status === 'running' ? { ...job, status: 'pending', progress: null } : job);
        }
        for (const puzzle of storedBlunders) {
          if (puzzle?.id) blunders.set(puzzle.id, puzzle);
        }
        hydrated = true;
        emitStatus();
      })();
    }
    return hydratePromise;
  };

  const enqueueGames = async (inputGames = [], {
    provider = 'pgn',
    username = '',
    depth = null,
    classifierProfile = null,
    autoStart = true
  } = {}) => {
    await hydrate();
    const list = Array.isArray(inputGames) ? inputGames : [];
    const added = [];
    for (const raw of list) {
      const pgn = typeof raw === 'string' ? raw : raw?.pgn;
      if (!pgn || !String(pgn).trim()) continue;
      const sourceKey = raw?.sourceKey || pgnKey(pgn);
      const id = raw?.key || sourceKey;
      if (!id || jobs.has(id)) continue;
      const job = {
        id,
        gameKey: id,
        sourceKey,
        pgn: String(pgn).trim(),
        provider: normalizeProvider(raw?.provider || provider),
        username: String(raw?.username || username || '').trim(),
        userColor: toBoardColor(raw?.userColor) || '',
        featuredSide: toBoardColor(raw?.featuredSide) ? (toBoardColor(raw?.featuredSide) === 'b' ? 'black' : 'white') : '',
        externalId: String(raw?.externalId || '').trim(),
        url: String(raw?.url || '').trim(),
        white: String(raw?.white || '').trim(),
        black: String(raw?.black || '').trim(),
        depth: depth ? Number(depth) : null,
        fastMode: false,
        classifierProfile: classifierProfile || null,
        status: 'pending',
        enqueuedAt: Date.now(),
        completedAt: null,
        error: null,
        progress: null
      };
      jobs.set(id, job);
      added.push(job);
    }
    if (added.length) {
      await backing.putJobs(added);
      emitStatus();
    }
    if (autoStart && added.length && !paused) {
      void start();
    }
    return added;
  };

  const importAndEnqueue = async ({
    provider,
    username,
    limit = DEFAULT_ACCOUNT_FETCH_LIMIT,
    autoReviewLimit = DEFAULT_AUTO_REVIEW_LIMIT,
    enqueueLimit,
    depth = null,
    classifierProfile = null,
    autoStart = true,
    signal
  } = {}) => {
    const fetchLimit = Math.max(1, Math.min(500, Math.floor(Number(limit) || DEFAULT_ACCOUNT_FETCH_LIMIT)));
    const rawReviewLimit = enqueueLimit !== undefined ? enqueueLimit : autoReviewLimit;
    const reviewLimit = Math.max(0, Math.floor(Number(rawReviewLimit ?? DEFAULT_AUTO_REVIEW_LIMIT)));
    const fetched = await fetchGamesFn({ provider, username, limit: fetchLimit, signal });
    if (fetched.length && typeof persistGamesFn === 'function') {
      persistGamesFn(fetched);
    }
    const reviewedKeys = new Set(typeof getReviewedKeysFn === 'function' ? (getReviewedKeysFn() || []) : []);
    const unreviewed = fetched.filter((game) => {
      const key = game?.sourceKey || (game?.pgn ? pgnKey(game.pgn) : '');
      return !key || !reviewedKeys.has(key);
    });
    const toEnqueue = reviewLimit > 0 ? unreviewed.slice(0, reviewLimit) : [];
    const enqueued = toEnqueue.length
      ? await enqueueGames(toEnqueue, {
          provider,
          username,
          depth,
          classifierProfile,
          autoStart
        })
      : [];
    return {
      fetchedCount: fetched.length,
      enqueuedCount: enqueued.length,
      unreviewedCount: Math.max(0, unreviewed.length - enqueued.length),
      games: fetched,
      enqueuedGames: toEnqueue
    };
  };

  const nextPendingJob = () => {
    let candidate = null;
    for (const job of jobs.values()) {
      if (job.status !== 'pending') continue;
      if (!candidate || job.enqueuedAt < candidate.enqueuedAt) {
        candidate = job;
      }
    }
    return candidate;
  };

  const processLoop = async () => {
    if (running) return;
    running = true;
    activeController = new AbortController();
    activeSession = typeof pool?.createReviewSession === 'function'
      ? pool.createReviewSession({ background: true, signal: activeController.signal, terminateOnDispose: false })
      : null;

    try {
      if (activeSession) {
        void activeSession.prewarm();
      }
      while (!paused && !activeController.signal.aborted) {
        const job = nextPendingJob();
        if (!job) break;

        activeJobId = job.id;
        job.status = 'running';
        job.error = null;
        await backing.putJobs([job]);
        emitStatus();

        // Yield before starting each game so UI paints/interactions stay silky smooth.
        await yieldFn();
        if (paused || activeController.signal.aborted) {
          job.status = 'pending';
          await backing.putJobs([job]);
          break;
        }

        let fallbackDepth = 14;
        let fallbackProfile = 'chesscom-hybrid';
        try { fallbackDepth = Number(readAnalysisDepth()) || 14; } catch (_err) { /* no localStorage */ }
        try { fallbackProfile = readClassifierProfile() || 'chesscom-hybrid'; } catch (_err) { /* no localStorage */ }
        const resolvedDepth = job.depth || fallbackDepth;
        const resolvedProfile = job.classifierProfile || fallbackProfile;
        const concurrency = activeSession?.concurrency || 2;
        const analyzeFn = activeSession
          ? activeSession.analyze
          : (fen, d, onUpdate, sig, multiPv, workerIndex) =>
              pool.analyze(fen, d, onUpdate, sig, multiPv, 'review', workerIndex);

        try {
          const review = await reviewGameFn(job.pgn, resolvedDepth, analyzeFn, {
            concurrency,
            signal: activeController.signal,
            classifierProfile: resolvedProfile,
            fastMode: false,
            enableSyzygy: false,
            positionCache,
            onProgress: (progress) => {
              job.progress = {
                phase: progress?.phase || 'initial',
                done: Number(progress?.done || 0),
                total: Number(progress?.total || 0),
                ply: Number(progress?.ply || 0)
              };
              emitStatus();
            }
          });

          // The user may have removed this game while the job was running;
          // never persist a result (or resurrect it) after removal.
          if (!jobs.has(job.id)) continue;
          const savedEntry = persistResultFn(job, review);
          job.status = 'completed';
          job.completedAt = Date.now();
          job.progress = { phase: 'done', done: review.records.length, total: review.records.length };
          await backing.putJobs([job]);

          const discovered = extractBlundersFromReview(review, {
            username: job.username,
            provider: job.provider,
            gameKey: job.gameKey,
            url: job.url,
            featuredSide: job.featuredSide,
            userColor: job.userColor
          });
          const newlyAdded = [];
          for (const puzzle of discovered) {
            if (!blunders.has(puzzle.id)) {
              blunders.set(puzzle.id, puzzle);
              newlyAdded.push(puzzle);
            }
          }
          if (newlyAdded.length) {
            await backing.putBlunders(newlyAdded);
            for (const puzzle of newlyAdded) emitBlunder(puzzle);
          }

          if (typeof globalThis.window?.dispatchEvent === 'function') {
            globalThis.window.dispatchEvent(new CustomEvent(BG_REVIEW_COMPLETE_EVENT, {
              detail: { job, review: savedEntry, blunders: newlyAdded }
            }));
          }
          emitStatus();
        } catch (error) {
          if (!jobs.has(job.id)) continue;
          if (error?.name === 'AbortError' || activeController.signal.aborted || paused) {
            job.status = 'pending';
            job.progress = null;
            await backing.putJobs([job]);
            break;
          }
          job.status = 'failed';
          job.error = String(error?.message || 'Background review failed');
          job.progress = null;
          await backing.putJobs([job]);
          emitStatus();
        } finally {
          activeJobId = null;
        }
      }
    } finally {
      running = false;
      activeJobId = null;
      // Never force-terminate shared review workers here: interactive review
      // or another session may still be using them. Idle workers reclaim on
      // their own timers.
      activeSession?.dispose({ forceTerminate: false });
      activeSession = null;
      activeController = null;
      emitStatus();
    }
  };

  const start = async () => {
    await hydrate();
    paused = false;
    const previousRun = runPromise;
    if (running && previousRun) {
      // A quick pause/resume can call start() while the old loop is still
      // unwinding. Wait for it, then start a fresh loop so pending jobs are
      // never stranded with an idle queue.
      await previousRun.catch(() => {});
    }
    if (!running) {
      runPromise = processLoop();
    }
    return runPromise;
  };

  const pause = () => {
    paused = true;
    activeController?.abort();
    emitStatus();
  };

  const resume = () => start();

  const cancel = async () => {
    paused = true;
    activeController?.abort();
    if (runPromise) {
      await runPromise.catch(() => {});
    }
    emitStatus();
  };

  const getBlunders = () => [...blunders.values()].sort((a, b) => (a.discoveredAt - b.discoveredAt) || (a.ply - b.ply));

  const consumeNextBlunder = () => {
    const list = getBlunders();
    if (blunderCursor >= list.length) return null;
    const next = list[blunderCursor];
    blunderCursor += 1;
    return next;
  };

  return {
    hydrate,
    importAndEnqueue,
    enqueueGames,
    start,
    pause,
    resume,
    cancel,
    status: snapshotStatus,
    getJobs: () => [...jobs.values()],
    getBlunders,
    consumeNextBlunder,
    subscribeStatus(listener) {
      if (typeof listener !== 'function') return () => {};
      statusListeners.add(listener);
      listener(snapshotStatus());
      return () => statusListeners.delete(listener);
    },
    subscribeBlunders(listener) {
      if (typeof listener !== 'function') return () => {};
      blunderListeners.add(listener);
      return () => blunderListeners.delete(listener);
    },
    async removeGames(tokens = []) {
      const list = (Array.isArray(tokens) ? tokens : [tokens])
        .map((token) => String(token || '').trim())
        .filter(Boolean);
      if (!list.length) return 0;
      const matches = (keys) => keys
        .map((value) => String(value || '').trim())
        .filter(Boolean)
        .some((key) => list.some((token) => key === token || key.startsWith(`${token}:`)));
      let removed = 0;
      for (const [id, job] of [...jobs.entries()]) {
        if (matches([id, job?.gameKey, job?.sourceKey, job?.url, job?.externalId])) {
          jobs.delete(id);
          removed += 1;
        }
      }
      for (const [id, blunder] of [...blunders.entries()]) {
        if (matches([id, blunder?.gameKey, blunder?.sourceKey, blunder?.url])) {
          blunders.delete(id);
          removed += 1;
        }
      }
      if (typeof backing.removeGamesMatching === 'function') {
        await backing.removeGamesMatching(list);
      }
      emitStatus();
      return removed;
    },
    async clear() {
      await cancel();
      paused = false;
      jobs.clear();
      blunders.clear();
      blunderCursor = 0;
      await backing.clear();
      emitStatus();
    }
  };
}

export const backgroundReviewQueue = createBackgroundReviewQueue();
