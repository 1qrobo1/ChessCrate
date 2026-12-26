import { API_REQUEST_TIMEOUTS, DEFAULT_FETCH_TIMEOUT_MS } from '../config/app-constants.js';
import { readAnalysisDepth, readClassifierProfile } from '../state/library.js';
import {
  canUseClientWorkerEngine,
  clientEnginePool,
  fetchLichessExplorerDirect,
  isWorkerUnavailableError
} from '../engine/stockfish-worker-pool.js';
import {
  answerLocalCoachInClient,
  compareMaiaInClient,
  deepAnalyzeInClient,
  explainMoveInClient,
  reviewGameInClient,
  selectClientBotMove
} from '../engine/client-engine-logic.js';
import { reviewPositionCache } from '../engine/review-position-cache.js';
import { friendlyErrorMessage } from '../utils/friendly-errors.js';
import {
  acquireReviewComputeBoost,
  readWakeLockBoostEnabled,
  runHighPriorityTask
} from '../engine/browser-compute-boost.js';
import {
  CURATED_OPENING_COURSES,
  STARTER_BLUNDER_FIX,
  STARTER_BLUNDER_SHIELD
} from '../data/training-presets.js';
import { CURATED_GM_GAMES, LIVE_GM_ROSTER } from '../data/gm-games-bank.js';
import {
  OFFLINE_PUZZLE_CATALOG_SIZE,
  fetchOnlinePuzzleDatabase,
  queryOfflinePuzzleDatabase
} from '../state/puzzle-database.js';

function isStaticBrowserRuntime() {
  return typeof window !== 'undefined' && Boolean(import.meta.env?.PROD);
}

const inFlightReviews = new Map();

// A wedged or proxied backend can answer with an empty or non-JSON body
// (for example a bare 500 from an offline dev proxy); surfacing the raw
// browser JSON exception to users is worse than the caller's fallback.
export const parseJsonResponse = async (response, fallbackMessage) => {
  let data = null;
  try {
    data = await response.json();
  } catch (_error) {
    if (!response.ok) throw new Error(fallbackMessage);
  }
  if (!response.ok) {
    const error = new Error(data?.error || fallbackMessage);
    error.status = response.status;
    throw error;
  }
  if (!data) throw new Error(fallbackMessage);
  return data;
};

// Per-endpoint deadlines. Engine-heavy routes get generous budgets; discovery
// and health calls fail fast so a wedged API never leaves the UI spinning.
const REQUEST_TIMEOUTS = API_REQUEST_TIMEOUTS;

// fetch() with an absolute deadline. A caller-supplied signal still wins if it
// aborts first; our own timeout abort maps to a plain 'Request timed out' error.
export async function fetchWithTimeout(url, { timeoutMs = DEFAULT_FETCH_TIMEOUT_MS, ...options } = {}) {
  const controller = new AbortController();
  const upstream = options.signal;
  const onUpstreamAbort = () => controller.abort(upstream?.reason);
  if (upstream?.aborted) controller.abort(upstream.reason);
  else upstream?.addEventListener('abort', onUpstreamAbort, { once: true });
  const timer = setTimeout(() => controller.abort('timeout'), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted && controller.signal.reason === 'timeout') throw new Error('Request timed out');
    if (!isAbortError(error) && !upstream?.aborted && (error instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(String(error?.message || '')))) {
      throw new Error('Could not reach the server. Check your connection and try again.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
    upstream?.removeEventListener('abort', onUpstreamAbort);
  }
}

function isAbortError(error) {
  return Boolean(error && (error.name === 'AbortError' || /cancelled|aborted/i.test(String(error.message || ''))));
}

// Only fall back to the server API when the browser WebWorker itself could not
// boot (WASM/worker unsupported or script failed to load). Mid-search failures,
// invalid inputs, aborts, and timeouts must surface directly rather than
// silently running a second slow request on the server.
function shouldFallbackToServer(error, signal, label) {
  if (isAbortError(error) || signal?.aborted) return false;
  if (!isWorkerUnavailableError(error)) return false;
  if (isStaticBrowserRuntime()) return false;
  console.warn(`[engine] browser WebWorker unavailable for ${label}; falling back to server API:`, error?.message || error);
  return true;
}

function surfaceEngineError(error) {
  if (!isStaticBrowserRuntime() || !isWorkerUnavailableError(error)) return error;
  return new Error('Stockfish could not load in this browser. Check your connection, then reload the page.');
}

export const fetchEngineHealth = async () => {
  if (canUseClientWorkerEngine()) {
    try {
      return await clientEnginePool.health();
    } catch (error) {
      if (isStaticBrowserRuntime()) {
        return { ok: true, mode: 'client', engine: 'Stockfish 19 (Browser)' };
      }
      if (!shouldFallbackToServer(error, null, 'health')) throw error;
    }
  }
  if (isStaticBrowserRuntime()) {
    return { ok: true, mode: 'client', engine: 'Stockfish 19 (Browser)' };
  }
  const response = await fetchWithTimeout('/api/health', { timeoutMs: REQUEST_TIMEOUTS.health });
  return parseJsonResponse(response, 'The engine API is unreachable.');
};

// Full PGN game review: runs off the main thread in the browser Stockfish
// WebWorker pool by default; falls back to /api/review if worker mode is off.
// Identical concurrent reviews share a single underlying search; aborting one
// caller only rejects that caller unless all attached callers abort.
export const requestReview = async (
  pgn,
  queue = 'interactive',
  { signal, onProgress, fastMode, deferSyzygy = false, onSyzygyUpdate } = {}
) => {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
  const depth = Number(readAnalysisDepth());
  const classifierProfile = readClassifierProfile();
  const resolvedFastMode = false;
  const dedupKey = `${String(pgn || '').trim()}|d${depth}|${classifierProfile}|std|${deferSyzygy ? 'defer' : 'sync'}`;

  let entry = inFlightReviews.get(dedupKey);
  if (!entry) {
    const sharedController = new AbortController();
    const progressListeners = new Set();
    const syzygyListeners = new Set();
    const runUnderlying = async () => {
      const sharedSignal = sharedController.signal;
      if (canUseClientWorkerEngine()) {
        const boost = await acquireReviewComputeBoost({
          enabled: readWakeLockBoostEnabled(),
          signal: sharedSignal
        });
        try {
          const concurrency = clientEnginePool.reviewConcurrency();
          void clientEnginePool.prewarmReview(concurrency, { initialMultiPv: 1 });
          const reviewAnalyze = (fen, searchDepth, onUpdate, sig, multiPv, workerIndex) =>
            clientEnginePool.analyze(fen, searchDepth, onUpdate, sig, multiPv, 'review', workerIndex);
          const data = await runHighPriorityTask(() => reviewGameInClient(pgn, depth, reviewAnalyze, {
            concurrency,
            signal: sharedSignal,
            classifierProfile,
            fastMode: resolvedFastMode,
            deferSyzygy: Boolean(deferSyzygy),
            positionCache: reviewPositionCache,
            onSyzygyUpdate: (patched, syzygy) => {
              for (const fn of syzygyListeners) {
                try { fn(patched, syzygy); } catch (_err) { /* ignore listener errors */ }
              }
            },
            onProgress: (progress) => {
              const enriched = {
                ...progress,
                workers: concurrency,
                wakeLockActive: boost.wakeLockActive,
                webLockActive: boost.webLockActive
              };
              for (const fn of progressListeners) {
                try { fn(enriched); } catch (_err) { /* ignore listener errors */ }
              }
            }
          }), { signal: sharedSignal });
          if (!Array.isArray(data.records) || !data.records.length) {
            throw new Error('Review returned no move records.');
          }
          return data;
        } catch (error) {
          if (!shouldFallbackToServer(error, sharedSignal, 'review')) throw surfaceEngineError(error);
        } finally {
          await boost.release();
        }
      }

      const request = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pgn, depth, queue, classifierProfile, fastMode: false }),
        timeoutMs: REQUEST_TIMEOUTS.review,
        signal: sharedSignal
      };
      const retryDelay = (ms) => new Promise((resolve, reject) => {
        if (sharedSignal.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
        let timer = null;
        const onAbort = () => {
          if (timer !== null) clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        };
        timer = window.setTimeout(() => {
          timer = null;
          sharedSignal.removeEventListener('abort', onAbort);
          resolve();
        }, ms);
        sharedSignal.addEventListener('abort', onAbort, { once: true });
      });
      let response = await fetchWithTimeout('/api/review', request);
      if (response.status === 503) {
        const retryable = await response.clone().json()
          .then((body) => body?.retryable !== false)
          .catch(() => true);
        if (retryable) {
          await retryDelay(700);
          response = await fetchWithTimeout('/api/review', request);
        }
      }
      let responseText = await response.text();
      if (!responseText && response.ok) {
        await retryDelay(700);
        const retry = await fetchWithTimeout('/api/review', request);
        response = retry;
        responseText = await retry.text();
      }
      let data;
      try {
        data = responseText ? JSON.parse(responseText) : {};
      } catch (_error) {
        throw new Error(`Review service returned an invalid response (${response.status}).`);
      }
      if (!response.ok) throw new Error(data.error || 'Review failed');
      if (!Array.isArray(data.records) || !data.records.length) throw new Error('Review service returned no move records.');
      return data;
    };

    entry = {
      controller: sharedController,
      waiters: 0,
      progressListeners,
      syzygyListeners,
      promise: null
    };
    entry.promise = runUnderlying().finally(() => {
      if (inFlightReviews.get(dedupKey) === entry) {
        inFlightReviews.delete(dedupKey);
      }
    });
    inFlightReviews.set(dedupKey, entry);
  }

  entry.waiters += 1;
  if (typeof onProgress === 'function') entry.progressListeners.add(onProgress);
  if (typeof onSyzygyUpdate === 'function') entry.syzygyListeners.add(onSyzygyUpdate);

  return new Promise((resolve, reject) => {
    let settled = false;
    const detach = ({ keepSyzygy = false } = {}) => {
      if (typeof onProgress === 'function') entry.progressListeners.delete(onProgress);
      if (!keepSyzygy && typeof onSyzygyUpdate === 'function') entry.syzygyListeners.delete(onSyzygyUpdate);
      if (signal) signal.removeEventListener('abort', onCallerAbort);
    };
    const onCallerAbort = () => {
      if (settled) return;
      settled = true;
      detach();
      entry.waiters = Math.max(0, entry.waiters - 1);
      if (entry.waiters === 0) {
        entry.controller.abort();
      }
      reject(new DOMException('Aborted', 'AbortError'));
    };
    if (signal) {
      if (signal.aborted) { onCallerAbort(); return; }
      signal.addEventListener('abort', onCallerAbort, { once: true });
    }
    entry.promise.then(
      (data) => {
        if (settled) return;
        settled = true;
        // Keep the Syzygy listener alive after the first payload resolves so
        // deferred tablebase updates can still patch the review; abort/error
        // paths detach it below to avoid stale updates after cancel.
        detach({ keepSyzygy: true });
        resolve(data);
      },
      (error) => {
        if (settled) return;
        settled = true;
        detach();
        reject(error);
      }
    );
  });
};

export const analyzePosition = async (fen, { depth = 10, signal, multiPv = 1, fallback = 'Stockfish could not analyze this position.' } = {}) => {
  if (canUseClientWorkerEngine()) {
    try {
      return await clientEnginePool.analyze(fen, depth, undefined, signal, multiPv, 'interactive');
    } catch (error) {
      if (!shouldFallbackToServer(error, signal, 'analyze')) throw surfaceEngineError(error);
    }
  }
  const response = await fetchWithTimeout('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fen, depth }),
    timeoutMs: REQUEST_TIMEOUTS.analyze,
    ...(signal ? { signal } : {})
  });
  return parseJsonResponse(response, fallback);
};

// Live MultiPV analysis (Top 3 lines) for the standalone Analysis Board.
// Streams depth-by-depth MultiPV updates from the browser Stockfish WebWorker,
// falling back to server /api/deep-analyze if worker mode is disabled.
export const analyzeTopLines = async (
  fen,
  { depth = 18, multiPv = 3, signal, onUpdate, fallback = 'Stockfish could not analyze this position.' } = {}
) => {
  if (canUseClientWorkerEngine()) {
    try {
      return await clientEnginePool.analyze(fen, depth, onUpdate, signal, multiPv, 'interactive');
    } catch (error) {
      if (!shouldFallbackToServer(error, signal, 'top-lines')) throw surfaceEngineError(error);
    }
  }
  const response = await fetchWithTimeout('/api/deep-analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fen, depth, multiPv }),
    timeoutMs: API_REQUEST_TIMEOUTS.deepAnalyze,
    ...(signal ? { signal } : {})
  });
  const data = await parseJsonResponse(response, fallback);
  const alternatives = Array.isArray(data.lines)
    ? data.lines.map((line) => ({
        rank: line.rank,
        rawCp: line.rawCp,
        ...(line.mate !== undefined ? { mate: line.mate } : {}),
        bestMoveUci: line.bestMoveUci,
        pv: line.pv,
        depth: line.depth || data.depth
      }))
    : [];
  return {
    ...data,
    alternatives,
    runtime: data.runtime || 'server'
  };
};

export const deepAnalyzePosition = async (
  { fen, prevFen, playedUci, san, ply, depth = 20, multiPv = 3, playerElo } = {},
  { signal, onUpdate } = {}
) => {
  const resolvedProfile = readClassifierProfile();
  if (canUseClientWorkerEngine()) {
    try {
      const workerAnalyze = (targetFen, targetDepth, updateCb, sig, mpv) =>
        clientEnginePool.analyze(targetFen, targetDepth, updateCb, sig, mpv, 'interactive');
      return await deepAnalyzeInClient(
        { fen, prevFen, playedUci, san, ply, depth, multiPv, classifierProfile: resolvedProfile, playerElo },
        workerAnalyze,
        { signal, onUpdate }
      );
    } catch (error) {
      if (!shouldFallbackToServer(error, signal, 'deep-analyze')) throw surfaceEngineError(error);
    }
  }
  const response = await fetchWithTimeout('/api/deep-analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fen,
      prevFen,
      playedUci,
      san,
      ply,
      depth,
      multiPv,
      classifierProfile: resolvedProfile,
      ...(playerElo ? { playerElo } : {})
    }),
    timeoutMs: 120_000,
    ...(signal ? { signal } : {})
  });
  return parseJsonResponse(response, 'Deep Stockfish analysis could not complete for this position.');
};

export const compareMaiaMoves = async (
  { fen, targetElo = 1500, engineLines = [], playedUci = '' } = {},
  { signal } = {}
) => {
  if (canUseClientWorkerEngine()) {
    try {
      const workerAnalyze = (targetFen, targetDepth, updateCb, sig, mpv) =>
        clientEnginePool.analyze(targetFen, targetDepth, updateCb, sig, mpv, 'interactive');
      return await compareMaiaInClient(
        { fen, targetElo, engineLines, playedUci },
        workerAnalyze,
        fetchLichessExplorerDirect,
        { signal }
      );
    } catch (error) {
      if (!shouldFallbackToServer(error, signal, 'maia-compare')) throw surfaceEngineError(error);
    }
  }
  const response = await fetchWithTimeout('/api/maia-compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fen, targetElo, engineLines, playedUci }),
    timeoutMs: API_REQUEST_TIMEOUTS.maiaCompare,
    ...(signal ? { signal } : {})
  });
  return parseJsonResponse(response, 'Could not load Maia human-move comparison.');
};

// Streams depth-by-depth updates directly from the browser Stockfish WebWorker
// off the main thread, falling back to /api/analyze/stream SSE if needed.
export const streamAnalysis = async (fen, { depth = 20, signal, onEvent, onQueue } = {}) => {
  if (canUseClientWorkerEngine()) {
    try {
      const result = await clientEnginePool.analyze(
        fen,
        depth,
        (update) => onEvent?.('update', update),
        signal,
        1,
        'interactive'
      );
      onEvent?.('complete', result);
      return;
    } catch (error) {
      if (!shouldFallbackToServer(error, signal, 'stream')) throw surfaceEngineError(error);
    }
  }

  const response = await fetchWithTimeout('/api/analyze/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fen, depth }),
    timeoutMs: REQUEST_TIMEOUTS.streamConnect,
    ...(signal ? { signal } : {})
  });
  if (!response.ok) {
    let detail = '';
    try {
      const data = await response.json();
      detail = data?.error || '';
    } catch (_error) { /* non-JSON error body */ }
    throw new Error(friendlyErrorMessage(detail || 'Stockfish analysis failed. Check the position and try again.', 'Stockfish analysis could not start. Check the position and try again.'));
  }
  if (!response.body) throw new Error('This browser cannot stream engine analysis.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let completed = false;
  const receiveEvent = (block) => {
    const event = block.split(/\r?\n/).find((line) => line.startsWith('event:'))?.slice(6).trim();
    const dataLine = block.split(/\r?\n/).find((line) => line.startsWith('data:'));
    if (!dataLine) return false;
    let data;
    try { data = JSON.parse(dataLine.slice(5).trim()); }
    catch (_error) { throw new Error('Stockfish analysis could not be read. Check the position and try again.'); }
    if (event === 'error') throw new Error(data.error || 'Stockfish analysis failed');
    if (event === 'queue') {
      onQueue?.(data);
      return false;
    }
    if (event === 'update' || event === 'complete') {
      onEvent?.(event, data);
      return event === 'complete';
    }
    return false;
  };
  try {
    while (!completed) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split(/\r?\n\r?\n/);
      buffer = blocks.pop() || '';
      for (const block of blocks) if (receiveEvent(block)) { completed = true; break; }
    }
    if (buffer.trim()) completed = receiveEvent(buffer) || completed;
    if (!completed) throw new Error('Stockfish analysis ended before returning a final result.');
  } finally {
    await reader.cancel();
  }
};

// Puzzle sources are always database rows: the bundled Lichess CC0 snapshot
// offline, or the live Lichess CC0 dataset online. Both work in the static
// production site without a backend, and neither falls back to generated sets.
export const fetchPublicPuzzles = async (
  count = 24,
  { theme = 'mix', source = 'auto', minRating, maxRating, signal } = {}
) => {
  if (source === 'offline') {
    return fetchOfflinePuzzles(count, { theme, minRating, maxRating, signal });
  }
  return fetchOnlinePuzzleDatabase({ count, theme, signal });
};

export const fetchOfflinePuzzles = async (
  count = 24,
  { theme = 'mix', minRating, maxRating, signal } = {}
) => {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  return queryOfflinePuzzleDatabase({ count, theme, minRating, maxRating });
};

function buildLocalOpeningsDatabase({ query = '', eco = '', limit = 40 } = {}) {
  const q = String(query || '').trim().toLowerCase();
  const ecoFilter = String(eco || '').trim().toUpperCase();
  const items = CURATED_OPENING_COURSES.flatMap((course) => (
    (Array.isArray(course.lines) ? course.lines : [course]).map((line, idx) => ({
      id: `${course.id || 'eco'}-${idx}`,
      eco: line.eco || course.eco || 'C20',
      name: line.name || line.title || course.title || 'Opening Line',
      pgn: line.pgn || (Array.isArray(line.moves) ? line.moves.join(' ') : ''),
      moves: Array.isArray(line.moves) ? line.moves : [],
      side: course.side || 'white'
    }))
  )).filter((item) => {
    if (ecoFilter && !String(item.eco).toUpperCase().startsWith(ecoFilter)) return false;
    if (q && !`${item.eco} ${item.name} ${item.pgn}`.toLowerCase().includes(q)) return false;
    return true;
  });
  return { source: 'local-eco', total: items.length, openings: items.slice(0, Math.max(1, Number(limit) || 40)) };
}

export const fetchOnlineOpeningsDatabase = async ({ query = '', eco = '', limit = 40, signal } = {}) => {
  if (isStaticBrowserRuntime()) {
    return buildLocalOpeningsDatabase({ query, eco, limit });
  }
  const params = new URLSearchParams({ limit: String(limit) });
  if (query) params.set('q', String(query));
  if (eco) params.set('eco', String(eco));
  try {
    const response = await fetchWithTimeout(`/api/databases/openings?${params}`, { timeoutMs: REQUEST_TIMEOUTS.puzzles, ...(signal ? { signal } : {}) });
    return await parseJsonResponse(response, 'Could not load online ECO openings database');
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    return buildLocalOpeningsDatabase({ query, eco, limit });
  }
};

function buildLocalGmRoster({ query = '', limit = 24 } = {}) {
  const q = String(query || '').trim().toLowerCase();
  const players = LIVE_GM_ROSTER.filter((gm) => (
    !q || `${gm.name || ''} ${gm.username || ''} ${gm.title || ''}`.toLowerCase().includes(q)
  ));
  return { source: 'local-roster', total: players.length, players: players.slice(0, Math.max(1, Number(limit) || 24)) };
}

export const fetchTitledGmRoster = async ({ query = '', limit = 24, signal } = {}) => {
  if (isStaticBrowserRuntime()) {
    return buildLocalGmRoster({ query, limit });
  }
  const params = new URLSearchParams({ limit: String(limit) });
  if (query) params.set('q', String(query));
  try {
    const response = await fetchWithTimeout(`/api/databases/gm-roster?${params}`, { timeoutMs: REQUEST_TIMEOUTS.puzzles, ...(signal ? { signal } : {}) });
    return await parseJsonResponse(response, 'Could not search titled GM directory');
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    return buildLocalGmRoster({ query, limit });
  }
};

export const fetchDatabaseStats = async ({ signal } = {}) => {
  const localStats = {
    source: 'local-static',
    puzzles: OFFLINE_PUZZLE_CATALOG_SIZE + STARTER_BLUNDER_SHIELD.length + STARTER_BLUNDER_FIX.length,
    openings: CURATED_OPENING_COURSES.length,
    gmRoster: LIVE_GM_ROSTER.length,
    gmGames: CURATED_GM_GAMES.length
  };
  if (isStaticBrowserRuntime()) return localStats;
  try {
    const response = await fetchWithTimeout('/api/databases/stats', { timeoutMs: REQUEST_TIMEOUTS.puzzles, ...(signal ? { signal } : {}) });
    return await parseJsonResponse(response, 'Could not load database stats');
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    return localStats;
  }
};

export const fetchLiveGmGames = async (player = 'magnuscarlsen', { max = 8, signal } = {}) => {
  const cap = Math.max(1, Number(max) || 8);
  const localGames = () => ({
    source: 'local-gm-bank',
    player,
    games: CURATED_GM_GAMES.slice(0, cap)
  });
  if (isStaticBrowserRuntime()) {
    try {
      const direct = await importChesscomDirect(player, cap, { signal });
      if (Array.isArray(direct?.games) && direct.games.length > 0) {
        return { source: 'chesscom-direct', player, games: direct.games };
      }
    } catch (_err) { /* fall back to curated GM bank */ }
    return localGames();
  }
  const params = new URLSearchParams({ player: String(player), max: String(cap) });
  try {
    const response = await fetchWithTimeout(`/api/databases/gm-games?${params}`, { timeoutMs: REQUEST_TIMEOUTS.import, ...(signal ? { signal } : {}) });
    return await parseJsonResponse(response, 'Could not load live grandmaster games');
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    return localGames();
  }
};

export const requestBotMove = async ({ fen, personaId, tilt, targetElo }, { signal } = {}) => {
  if (canUseClientWorkerEngine()) {
    try {
      const workerAnalyze = (targetFen, targetDepth, updateCb, sig, mpv) =>
        clientEnginePool.analyze(targetFen, targetDepth, updateCb, sig, mpv, 'interactive');
      return await selectClientBotMove(
        { fen, personaId, tilt, ...(targetElo !== undefined ? { targetElo } : {}) },
        workerAnalyze,
        { signal, fetchExplorerFn: fetchLichessExplorerDirect }
      );
    } catch (error) {
      if (!shouldFallbackToServer(error, signal, 'bot-move')) throw surfaceEngineError(error);
    }
  }
  return postJson(
    '/api/bot/move',
    { fen, personaId, tilt, ...(targetElo !== undefined ? { targetElo } : {}) },
    'Engine reply failed',
    REQUEST_TIMEOUTS.botMove,
    { signal }
  );
};

export const requestCoachHint = async ({ coach, fen, color }, { signal } = {}) => {
  if (canUseClientWorkerEngine()) {
    try {
      const analysis = await clientEnginePool.analyze(fen, 12, null, signal, 1, 'interactive');
      const uci = String(analysis?.bestMoveUci || '');
      const fromSq = uci.slice(0, 2);
      const toSq = uci.slice(2, 4);
      const hint = fromSq && toSq
        ? `Look closely at the piece on ${fromSq} — calculate forcing checks, captures, and threats toward ${toSq}.`
        : 'Scan for forcing checks, captures, and undefended pieces before committing to a quiet move.';
      return { hint, bestMoveUci: uci, source: 'local-engine' };
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) throw error;
    }
  }
  return {
    hint: `Check for forcing moves for ${color === 'b' ? 'Black' : 'White'}: checks, captures, and attacking undefended squares.`,
    source: 'local-heuristic'
  };
};

export const requestMoveExplanation = async ({ coach, fen, moveUci, depth = 12 }, { signal } = {}) => {
  if (canUseClientWorkerEngine()) {
    try {
      const workerAnalyze = (targetFen, targetDepth, updateCb, sig, mpv) =>
        clientEnginePool.analyze(targetFen, targetDepth, updateCb, sig, mpv, 'interactive');
      return await explainMoveInClient({ fen, moveUci, depth }, workerAnalyze, { signal });
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) throw error;
    }
  }
  return {
    explanation: 'Compare the resulting king safety, piece activity, and undefended targets after this move.',
    source: 'local-heuristic'
  };
};

async function askCloudByokDirect(payload, { signal } = {}) {
  const cfg = payload?.config || {};
  const apiKey = String(cfg.apiKey || '').trim();
  if (!apiKey) return null;
  const baseUrl = String(cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = String(cfg.model || 'gpt-4o-mini');
  const question = String(payload?.question || payload?.prompt || '').trim();
  const response = await fetchWithTimeout(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: 'You are ChessCrate Coach, a concise, practical chess coach. Give concrete, actionable advice grounded in the position or game context.' },
        { role: 'user', content: question }
      ],
      temperature: 0.4
    }),
    timeoutMs: REQUEST_TIMEOUTS.coach,
    ...(signal ? { signal } : {})
  });
  const data = await parseJsonResponse(response, 'Cloud AI provider could not answer.');
  const reply = data?.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('Cloud AI provider returned an empty response.');
  return { reply, provider: 'cloud', model };
}

async function askOllamaDirect(payload, { signal } = {}) {
  const cfg = payload?.config || {};
  const baseUrl = String(cfg.baseUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const model = String(cfg.model || 'llama3.2');
  const question = String(payload?.question || payload?.prompt || '').trim();
  const response = await fetchWithTimeout(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      messages: [
        { role: 'system', content: 'You are ChessCrate Coach, a concise, practical chess coach.' },
        { role: 'user', content: question }
      ]
    }),
    timeoutMs: REQUEST_TIMEOUTS.coach,
    ...(signal ? { signal } : {})
  });
  const data = await parseJsonResponse(response, 'Local Ollama could not answer.');
  const reply = data?.message?.content?.trim();
  if (!reply) throw new Error('Local Ollama returned an empty response.');
  return { reply, provider: 'ollama', model };
}

export const askCoach = async (payload, { signal } = {}) => {
  const provider = String(payload?.provider || 'local').toLowerCase();
  if (provider === 'cloud' && String(payload?.config?.apiKey || '').trim()) {
    try {
      return await askCloudByokDirect(payload, { signal });
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) throw error;
      return answerLocalCoachInClient(payload);
    }
  }
  if (provider === 'ollama') {
    try {
      return await askOllamaDirect(payload, { signal });
    } catch (error) {
      if (isAbortError(error) || signal?.aborted) throw error;
      return answerLocalCoachInClient(payload);
    }
  }
  // Built-in client-side heuristic coaching mode — zero /api/coach network calls!
  return answerLocalCoachInClient(payload);
};

export const listOllamaModels = async (baseUrl, { signal } = {}) => {
  const cleanBase = String(baseUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  try {
    const response = await fetchWithTimeout(`${cleanBase}/api/tags`, {
      timeoutMs: REQUEST_TIMEOUTS.ollamaModels,
      ...(signal ? { signal } : {})
    });
    const data = await parseJsonResponse(response, 'Could not detect local Ollama models');
    return { models: Array.isArray(data?.models) ? data.models.map((m) => m.name || m.model).filter(Boolean) : [] };
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    return { models: [] };
  }
};

function pgnHasPlayableMoveClient(pgn) {
  const movetext = String(pgn || '')
    .replace(/^\s*\[[^\]]*\]\s*$/gm, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(1-0|0-1|1\/2-1\/2|\*)\b/g, ' ');
  return /\b([KQRBN]?[a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?)[+#]?\b/.test(movetext);
}

function shouldFallbackImportProxy(error, signal) {
  if (!error || isAbortError(error) || signal?.aborted) return false;
  const code = Number(error.status);
  if (code === 400 || code === 404 || code === 429) return false;
  return true;
}

export function normalizeArchiveUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '').toLowerCase();
}

function chesscomGameIdFromUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const parts = new URL(raw).pathname.split('/').filter(Boolean);
    return parts[parts.length - 1] || '';
  } catch (_error) {
    return raw.replace(/^.*[/#]/, '');
  }
}

function toKnownTokenSet(knownGameIds) {
  if (knownGameIds instanceof Set) return knownGameIds;
  if (Array.isArray(knownGameIds)) return new Set(knownGameIds.map(String).filter(Boolean));
  return new Set();
}

/**
 * Pick the Chess.com archive URLs to request. With a stored `lastArchiveUrl`
 * only that month and newer months are requested - older history is already
 * stored and never re-downloaded.
 */
export function selectChesscomArchiveWindow({
  archives = [],
  currentMonthUrl = '',
  lastArchiveUrl = '',
  fullAccount = false,
  limit = 20
} = {}) {
  const list = (Array.isArray(archives) ? archives : []).filter(Boolean);
  let windowList;
  if (lastArchiveUrl && !fullAccount) {
    const cutoff = normalizeArchiveUrl(lastArchiveUrl);
    const fromCursor = list.filter((url) => normalizeArchiveUrl(url) >= cutoff);
    windowList = [...(fromCursor.length ? fromCursor : list.slice(-1))].reverse();
  } else {
    windowList = fullAccount ? [...list].reverse() : list.slice(limit > 200 ? -48 : -24).reverse();
  }
  const candidates = [];
  const seen = new Set();
  for (const url of [currentMonthUrl, ...windowList]) {
    const key = normalizeArchiveUrl(url);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    candidates.push(url);
  }
  return candidates;
}

export async function importChesscomDirect(username, max, {
  signal,
  fullAccount = false,
  since = 0,
  lastArchiveUrl = '',
  knownGameIds = null
} = {}) {
  const lower = String(username || '').trim().toLowerCase();
  const cap = fullAccount ? 4000 : 1000;
  const limit = Math.max(1, Math.min(cap, Number(max) || (fullAccount ? 4000 : 20)));
  const archiveRes = await fetchWithTimeout(
    `https://api.chess.com/pub/player/${encodeURIComponent(lower)}/games/archives`,
    { headers: { Accept: 'application/json' }, credentials: 'omit', cache: 'no-store', timeoutMs: API_REQUEST_TIMEOUTS.archiveList, signal }
  );
  if (!archiveRes.ok) {
    const err = new Error(archiveRes.status === 404 ? `No Chess.com account named ${username}.` : `Chess.com archive list unavailable (HTTP ${archiveRes.status})`);
    err.status = archiveRes.status;
    throw err;
  }
  let archiveData;
  try { archiveData = await archiveRes.json(); }
  catch (_error) {
    throw new Error(friendlyErrorMessage(_error, 'Chess.com returned an unexpected response. Check your connection and try again.'));
  }
  const archives = Array.isArray(archiveData?.archives) ? archiveData.archives : [];
  const now = new Date();
  const currentMonthUrl = `https://api.chess.com/pub/player/${encodeURIComponent(lower)}/games/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const candidates = selectChesscomArchiveWindow({ archives, currentMonthUrl, lastArchiveUrl, fullAccount, limit });
  const sinceMs = Number(since) > 0 ? Number(since) : 0;
  const known = toKnownTokenSet(knownGameIds);
  const collected = [];
  const seenGames = new Set();
  let newestFetchedArchive = '';
  // True when the archive walk stopped early (failed archive, 429 after some
  // games, or the soft time budget). A partial response must not advance the
  // sync cursor past months that were never fetched.
  let partial = false;
  const currentMonthKey = normalizeArchiveUrl(currentMonthUrl);
  const drawSet = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);
  const startedAt = Date.now();
  const softBudgetMs = fullAccount ? 150_000 : limit > 200 ? 75_000 : 35_000;
  for (const archiveUrl of candidates) {
    if (collected.length >= limit) break;
    if (collected.length > 0 && Date.now() - startedAt > softBudgetMs) {
      partial = true;
      break;
    }
    let origin;
    try { origin = new URL(archiveUrl).origin; } catch (_err) { partial = true; continue; }
    if (origin !== 'https://api.chess.com') continue;
    const res = await fetchWithTimeout(archiveUrl, {
      headers: { Accept: 'application/json' }, credentials: 'omit', cache: 'no-store', timeoutMs: API_REQUEST_TIMEOUTS.archivePage, signal
    });
    if (res.status === 429) {
      if (collected.length === 0) {
        const err = new Error('Chess.com is rate-limiting requests. Wait a minute, then retry.');
        err.status = 429;
        throw err;
      }
      partial = true;
      break;
    }
    if (!res.ok) {
      // A 404 on the synthetic current-month URL is normal early in a month
      // with no games yet; any other failed archive leaves a gap.
      const isBenignCurrentMonth404 = res.status === 404 && normalizeArchiveUrl(archiveUrl) === currentMonthKey;
      if (!isBenignCurrentMonth404) partial = true;
      continue;
    }
    if (!newestFetchedArchive) newestFetchedArchive = archiveUrl;
    let monthData;
    try { monthData = await res.json(); }
    catch (_error) { throw new Error(friendlyErrorMessage(_error, 'Chess.com returned an unexpected response. Check your connection and try again.')); }
    const usable = (Array.isArray(monthData?.games) ? monthData.games : [])
      .filter((game) => game && (!game.rules || game.rules === 'chess') && pgnHasPlayableMoveClient(game.pgn))
      .sort((a, b) => (Number(b.end_time) || 0) - (Number(a.end_time) || 0));
    for (const game of usable) {
      const urlKey = String(game.url || '').trim();
      const idKey = chesscomGameIdFromUrl(urlKey);
      const endTime = Number.isFinite(Number(game.end_time)) && Number(game.end_time) > 0 ? Number(game.end_time) * 1000 : null;
      if (sinceMs > 0 && endTime && endTime <= sinceMs) continue;
      const isKnown = (urlKey && known.has(urlKey))
        || (idKey && (known.has(idKey) || known.has(`chesscom:${idKey}`)))
        || (urlKey && known.has(`chesscom:${urlKey}`));
      if (isKnown) continue;
      const dedupeKey = urlKey || idKey;
      if (dedupeKey && seenGames.has(dedupeKey)) continue;
      if (dedupeKey) seenGames.add(dedupeKey);
      collected.push({
        url: game.url,
        pgn: game.pgn,
        endTime,
        accuracies: game.accuracies && typeof game.accuracies === 'object' ? game.accuracies : null,
        white: game.white?.username,
        black: game.black?.username,
        result: game.white?.result === 'win' ? '1-0' : game.black?.result === 'win' ? '0-1' : drawSet.has(game.white?.result) ? '1/2-1/2' : '*'
      });
      if (collected.length >= limit) break;
    }
  }
  return {
    source: 'chess.com',
    username,
    games: collected.slice(0, limit),
    ...(partial ? { partial: true } : {}),
    // A partial walk keeps the previous cursor instead of claiming the newest
    // fetched archive as fully synced.
    lastArchiveUrl: partial ? (lastArchiveUrl || '') : (newestFetchedArchive || lastArchiveUrl || '')
  };
}

export async function importLichessDirect(username, max, {
  signal,
  fullAccount = false,
  since = 0,
  knownGameIds = null
} = {}) {
  const cap = fullAccount ? 4000 : 1000;
  const limit = Math.max(1, Math.min(cap, Number(max) || (fullAccount ? 4000 : 20)));
  const perfTypes = 'ultraBullet,bullet,blitz,rapid,classical,correspondence';
  const sinceMs = Number(since) > 0 ? Number(since) : 0;
  const sinceQuery = sinceMs > 0 ? `&since=${Math.floor(sinceMs) + 1}` : '';
  const res = await fetchWithTimeout(
    `https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=${limit}&perfType=${perfTypes}&clocks=true&evals=false&opening=true&pgnInJson=true${sinceQuery}`,
    {
      headers: { Accept: 'application/x-ndjson' },
      credentials: 'omit',
      cache: 'no-store',
      timeoutMs: fullAccount ? API_REQUEST_TIMEOUTS.importFull : limit > 200 ? API_REQUEST_TIMEOUTS.importExtended : REQUEST_TIMEOUTS.import,
      signal
    }
  );
  if (!res.ok) {
    const err = new Error(res.status === 429 ? 'Lichess is rate-limiting requests. Wait a minute, then retry.' : `Lichess games unavailable (HTTP ${res.status})`);
    err.status = res.status;
    throw err;
  }
  const text = await res.text();
  const known = toKnownTokenSet(knownGameIds);
  const seen = new Set();
  const games = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let game;
    try { game = JSON.parse(trimmed); } catch (_err) { continue; }
    if (game?.variant && game.variant !== 'standard') continue;
    if (!pgnHasPlayableMoveClient(game?.pgn)) continue;
    const endTime = Number(game.lastMoveAt || game.createdAt) || null;
    if (sinceMs > 0 && endTime && endTime <= sinceMs) continue;
    const idKey = String(game.id || '').trim();
    const urlKey = idKey ? `https://lichess.org/${idKey}` : '';
    if (idKey && seen.has(idKey)) continue;
    if ((idKey && (known.has(idKey) || known.has(`lichess:${idKey}`))) || (urlKey && known.has(urlKey))) continue;
    if (idKey) seen.add(idKey);
    games.push({
      id: game.id,
      pgn: game.pgn,
      endTime,
      white: game.players?.white?.user?.name,
      black: game.players?.black?.user?.name,
      result: game.winner === 'white' ? '1-0' : game.winner === 'black' ? '0-1' : game.status === 'draw' ? '1/2-1/2' : '*'
    });
    if (games.length >= limit) break;
  }
  return { source: 'lichess', username, games };
}

export const importPublicGames = async (source, username, max, {
  signal,
  fullAccount = false,
  since = 0,
  lastArchiveUrl = '',
  knownGameIds = null
} = {}) => {
  const numericMax = Math.max(1, Math.round(Number(max) || (fullAccount ? 4000 : 20)));
  const directOptions = { signal, fullAccount, since, lastArchiveUrl, knownGameIds };
  if (isStaticBrowserRuntime()) {
    if (source === 'chesscom') return importChesscomDirect(username, numericMax, directOptions);
    if (source === 'lichess') return importLichessDirect(username, numericMax, directOptions);
    throw new Error(`Unsupported import provider: ${source}`);
  }
  const sinceMs = Number(since) > 0 ? Number(since) : 0;
  const incrementalQuery = `${sinceMs > 0 ? `&since=${Math.floor(sinceMs) + 1}` : ''}${source === 'chesscom' && lastArchiveUrl ? `&lastArchiveUrl=${encodeURIComponent(lastArchiveUrl)}` : ''}`;
  const scopeQuery = fullAccount
    ? `scope=full&max=${Math.min(4000, numericMax)}`
    : numericMax > 200
      ? `scope=extended&max=${Math.min(1000, numericMax)}`
      : `max=${numericMax}`;
  const timeoutMs = fullAccount ? API_REQUEST_TIMEOUTS.importProxyFull : numericMax > 200 ? API_REQUEST_TIMEOUTS.importProxyExtended : REQUEST_TIMEOUTS.import;
  try {
    const response = await fetchWithTimeout(`/api/import/${source}/${encodeURIComponent(username)}?${scopeQuery}${incrementalQuery}`, {
      timeoutMs,
      cache: 'no-store',
      credentials: 'same-origin',
      signal
    });
    return await parseJsonResponse(response, 'Import failed');
  } catch (proxyError) {
    if (!shouldFallbackImportProxy(proxyError, signal)) throw proxyError;
    try {
      if (source === 'chesscom') return await importChesscomDirect(username, numericMax, directOptions);
      if (source === 'lichess') return await importLichessDirect(username, numericMax, directOptions);
    } catch (_directError) {
      throw proxyError;
    }
    throw proxyError;
  }
};

export const fetchReportCardPlayers = async () => {
  if (isStaticBrowserRuntime()) {
    return { players: [], mode: 'local-static' };
  }
  const response = await fetchWithTimeout('/api/report-card/players', { timeoutMs: REQUEST_TIMEOUTS.import });
  return parseJsonResponse(response, 'Could not list players for the report card');
};

// The report card is built server-side from stored observations; this call never
// starts engine analysis.
export const fetchReportCard = async ({ player, timeControl = 'all', period = 'all', recent = 10 } = {}, { signal } = {}) => {
  if (isStaticBrowserRuntime()) {
    return {
      player: String(player || ''),
      timeControl,
      period,
      recent,
      mode: 'local-static',
      gamesCount: 0,
      sections: []
    };
  }
  const params = new URLSearchParams({ player: String(player || ''), timeControl, period, recent: String(recent) });
  const response = await fetchWithTimeout(`/api/report-card?${params}`, {
    timeoutMs: REQUEST_TIMEOUTS.reportCard,
    ...(signal ? { signal } : {})
  });
  return parseJsonResponse(response, 'Could not build the report card');
};

export const submitFeedback = async (payload, { signal } = {}) => {
  try {
    return await postJson('/api/feedback', payload, 'Could not send feedback right now. Please try again.', 15_000, { signal });
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    const message = String(error?.message || '');
    if (/choose a valid|must be between|too many|too large|misconfigured|invalid feedback/i.test(message)) {
      throw error;
    }
    throw new Error('Could not send feedback right now. Check your connection and try again.');
  }
};

export const submitClassifierFeedback = async (payload, { signal } = {}) => {
  try {
    return await postJson('/api/feedback', payload, 'Could not send this classifier report right now.', 15_000, { signal });
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    const message = String(error?.message || '');
    if (/classifier|brilliant|too many|too large|misconfigured|invalid feedback/i.test(message)) {
      throw error;
    }
    throw new Error('Could not send this classifier report right now. Check your connection and try again.');
  }
};

async function postJson(path, body, fallbackMessage, timeoutMs = REQUEST_TIMEOUTS.analyze, { signal } = {}) {
  const response = await fetchWithTimeout(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    timeoutMs,
    ...(signal ? { signal } : {})
  });
  return parseJsonResponse(response, fallbackMessage);
}
