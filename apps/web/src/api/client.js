import { readAnalysisDepth, readClassifierProfile, readReviewSpeed } from '../state/library.js';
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
import {
  acquireReviewComputeBoost,
  readWakeLockBoostEnabled,
  runHighPriorityTask
} from '../engine/browser-compute-boost.js';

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
const REQUEST_TIMEOUTS = Object.freeze({
  review: 300_000,
  analyze: 60_000,
  streamConnect: 15_000,
  health: 10_000,
  puzzles: 20_000,
  botMove: 60_000,
  coach: 105_000,
  ollamaModels: 12_000,
  import: 60_000,
  reportCard: 45_000
});

// fetch() with an absolute deadline. A caller-supplied signal still wins if it
// aborts first; our own timeout abort maps to a plain 'Request timed out' error.
export async function fetchWithTimeout(url, { timeoutMs = 30_000, ...options } = {}) {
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
  console.warn(`[engine] browser WebWorker unavailable for ${label}; falling back to server API:`, error?.message || error);
  return true;
}

export const fetchEngineHealth = async () => {
  if (canUseClientWorkerEngine()) {
    try {
      return await clientEnginePool.health();
    } catch (error) {
      if (!shouldFallbackToServer(error, null, 'health')) throw error;
    }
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
  const resolvedFastMode = fastMode !== undefined ? Boolean(fastMode) : readReviewSpeed() === 'fast';
  const dedupKey = `${String(pgn || '').trim()}|d${depth}|${classifierProfile}|${resolvedFastMode ? 'fast' : 'std'}|${deferSyzygy ? 'defer' : 'sync'}`;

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
          if (!shouldFallbackToServer(error, sharedSignal, 'review')) throw error;
        } finally {
          await boost.release();
        }
      }

      const request = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pgn, depth, queue, classifierProfile, fastMode: resolvedFastMode }),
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
    const detach = () => {
      if (typeof onProgress === 'function') entry.progressListeners.delete(onProgress);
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
        detach();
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
      if (!shouldFallbackToServer(error, signal, 'analyze')) throw error;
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
      if (!shouldFallbackToServer(error, signal, 'top-lines')) throw error;
    }
  }
  const response = await fetchWithTimeout('/api/deep-analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fen, depth, multiPv }),
    timeoutMs: 120_000,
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
      if (!shouldFallbackToServer(error, signal, 'deep-analyze')) throw error;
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
      if (!shouldFallbackToServer(error, signal, 'maia-compare')) throw error;
    }
  }
  const response = await fetchWithTimeout('/api/maia-compare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fen, targetElo, engineLines, playedUci }),
    timeoutMs: 25_000,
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
      if (!shouldFallbackToServer(error, signal, 'stream')) throw error;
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
    const data = await response.json();
    throw new Error(data.error || 'Stockfish analysis failed');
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
    const data = JSON.parse(dataLine.slice(5).trim());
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

export const fetchPublicPuzzles = (
  count = 24,
  { theme = 'mix', source = 'auto', minRating, maxRating, refresh = false, signal } = {}
) => {
  const params = new URLSearchParams({ count: String(count) });
  if (theme && theme !== 'mix') params.set('theme', String(theme));
  if (source && source !== 'auto') params.set('source', String(source));
  if (Number.isFinite(Number(minRating)) && Number(minRating) > 0) params.set('minRating', String(minRating));
  if (Number.isFinite(Number(maxRating)) && Number(maxRating) > 0) params.set('maxRating', String(maxRating));
  if (refresh) params.set('refresh', '1');
  return fetchWithTimeout(`/api/puzzles/public?${params}`, { timeoutMs: REQUEST_TIMEOUTS.puzzles, ...(signal ? { signal } : {}) })
    .then(async (response) => parseJsonResponse(response, 'Could not fetch public puzzles'));
};

export const fetchOfflinePuzzles = (
  count = 24,
  { theme = 'mix', minRating, maxRating, signal } = {}
) => {
  const params = new URLSearchParams({ count: String(count) });
  if (theme && theme !== 'mix') params.set('theme', String(theme));
  if (Number.isFinite(Number(minRating)) && Number(minRating) > 0) params.set('minRating', String(minRating));
  if (Number.isFinite(Number(maxRating)) && Number(maxRating) > 0) params.set('maxRating', String(maxRating));
  return fetchWithTimeout(`/api/puzzles/offline?${params}`, { timeoutMs: REQUEST_TIMEOUTS.puzzles, ...(signal ? { signal } : {}) })
    .then(async (response) => parseJsonResponse(response, 'Could not load offline puzzle database'));
};

export const fetchOnlineOpeningsDatabase = ({ query = '', eco = '', limit = 40, signal } = {}) => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (query) params.set('q', String(query));
  if (eco) params.set('eco', String(eco));
  return fetchWithTimeout(`/api/databases/openings?${params}`, { timeoutMs: REQUEST_TIMEOUTS.puzzles, ...(signal ? { signal } : {}) })
    .then(async (response) => parseJsonResponse(response, 'Could not load online ECO openings database'));
};

export const fetchTitledGmRoster = ({ query = '', limit = 24, signal } = {}) => {
  const params = new URLSearchParams({ limit: String(limit) });
  if (query) params.set('q', String(query));
  return fetchWithTimeout(`/api/databases/gm-roster?${params}`, { timeoutMs: REQUEST_TIMEOUTS.puzzles, ...(signal ? { signal } : {}) })
    .then(async (response) => parseJsonResponse(response, 'Could not search titled GM directory'));
};

export const fetchDatabaseStats = ({ signal } = {}) => (
  fetchWithTimeout('/api/databases/stats', { timeoutMs: REQUEST_TIMEOUTS.puzzles, ...(signal ? { signal } : {}) })
    .then(async (response) => parseJsonResponse(response, 'Could not load database stats'))
);

export const fetchLiveGmGames = (player = 'magnuscarlsen', { max = 8, signal } = {}) => {
  const params = new URLSearchParams({ player: String(player), max: String(max) });
  return fetchWithTimeout(`/api/databases/gm-games?${params}`, { timeoutMs: REQUEST_TIMEOUTS.import, ...(signal ? { signal } : {}) })
    .then(async (response) => parseJsonResponse(response, 'Could not load live grandmaster games'));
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
      if (!shouldFallbackToServer(error, signal, 'bot-move')) throw error;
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

export const requestCoachHint = ({ coach, fen, color }, { signal } = {}) =>
  postJson('/api/coach/hint', { provider: coach.provider, config: coach, fen, color }, 'OpenCoach could not create a clue.', REQUEST_TIMEOUTS.coach, { signal });

export const requestMoveExplanation = async ({ coach, fen, moveUci, depth = 12 }, { signal } = {}) => {
  const provider = String(coach?.provider || 'local').toLowerCase();
  if (provider === 'local' && canUseClientWorkerEngine()) {
    try {
      const workerAnalyze = (targetFen, targetDepth, updateCb, sig, mpv) =>
        clientEnginePool.analyze(targetFen, targetDepth, updateCb, sig, mpv, 'interactive');
      return await explainMoveInClient({ fen, moveUci, depth }, workerAnalyze, { signal });
    } catch (error) {
      if (!shouldFallbackToServer(error, signal, 'explain-move')) throw error;
    }
  }
  return postJson('/api/coach/explain-move', { provider: coach.provider, config: coach, fen, moveUci, depth }, 'OpenCoach could not explain this move.', REQUEST_TIMEOUTS.coach, { signal });
};

export const askCoach = async (payload, { signal } = {}) => {
  const provider = String(payload?.provider || 'local').toLowerCase();
  try {
    return await postJson('/api/coach', payload, 'The coach could not answer.', REQUEST_TIMEOUTS.coach, { signal });
  } catch (error) {
    if (provider === 'local' && !isAbortError(error) && !signal?.aborted && (!error?.status || Number(error.status) >= 500)) {
      return answerLocalCoachInClient(payload);
    }
    throw error;
  }
};

export const listOllamaModels = async (baseUrl, { signal } = {}) => {
  const response = await fetchWithTimeout(`/api/coach/ollama/models?baseUrl=${encodeURIComponent(baseUrl)}`, { timeoutMs: REQUEST_TIMEOUTS.ollamaModels, ...(signal ? { signal } : {}) });
  return parseJsonResponse(response, 'Could not detect Ollama models');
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

async function importChesscomDirect(username, max, { signal, fullAccount = false } = {}) {
  const lower = String(username || '').trim().toLowerCase();
  const cap = fullAccount ? 4000 : 1000;
  const limit = Math.max(1, Math.min(cap, Number(max) || (fullAccount ? 4000 : 20)));
  const archiveRes = await fetchWithTimeout(
    `https://api.chess.com/pub/player/${encodeURIComponent(lower)}/games/archives`,
    { headers: { Accept: 'application/json' }, credentials: 'omit', cache: 'no-store', timeoutMs: 20_000, signal }
  );
  if (!archiveRes.ok) {
    const err = new Error(archiveRes.status === 404 ? `No Chess.com account named ${username}.` : `Chess.com archive list unavailable (HTTP ${archiveRes.status})`);
    err.status = archiveRes.status;
    throw err;
  }
  const archiveData = await archiveRes.json();
  const archives = Array.isArray(archiveData?.archives) ? archiveData.archives : [];
  const now = new Date();
  const currentMonthUrl = `https://api.chess.com/pub/player/${encodeURIComponent(lower)}/games/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const candidates = [];
  const seenArchives = new Set();
  const archiveWindow = fullAccount ? [...archives].reverse() : archives.slice(limit > 200 ? -48 : -24).reverse();
  for (const url of [currentMonthUrl, ...archiveWindow]) {
    const key = String(url || '').toLowerCase();
    if (!key || seenArchives.has(key)) continue;
    seenArchives.add(key);
    candidates.push(url);
  }
  const collected = [];
  const seenGames = new Set();
  const drawSet = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);
  const startedAt = Date.now();
  const softBudgetMs = fullAccount ? 150_000 : limit > 200 ? 75_000 : 35_000;
  for (const archiveUrl of candidates) {
    if (collected.length >= limit) break;
    if (collected.length > 0 && Date.now() - startedAt > softBudgetMs) break;
    let origin;
    try { origin = new URL(archiveUrl).origin; } catch (_err) { continue; }
    if (origin !== 'https://api.chess.com') continue;
    const res = await fetchWithTimeout(archiveUrl, {
      headers: { Accept: 'application/json' }, credentials: 'omit', cache: 'no-store', timeoutMs: 25_000, signal
    });
    if (res.status === 429) {
      if (collected.length === 0) {
        const err = new Error('Chess.com is rate-limiting requests. Wait a minute, then retry.');
        err.status = 429;
        throw err;
      }
      break;
    }
    if (!res.ok) continue;
    const monthData = await res.json();
    const usable = (Array.isArray(monthData?.games) ? monthData.games : [])
      .filter((game) => game && (!game.rules || game.rules === 'chess') && pgnHasPlayableMoveClient(game.pgn))
      .sort((a, b) => (Number(b.end_time) || 0) - (Number(a.end_time) || 0));
    for (const game of usable) {
      const urlKey = String(game.url || '');
      if (urlKey && seenGames.has(urlKey)) continue;
      if (urlKey) seenGames.add(urlKey);
      collected.push({
        url: game.url,
        pgn: game.pgn,
        endTime: Number.isFinite(Number(game.end_time)) && Number(game.end_time) > 0 ? Number(game.end_time) * 1000 : null,
        accuracies: game.accuracies && typeof game.accuracies === 'object' ? game.accuracies : null,
        white: game.white?.username,
        black: game.black?.username,
        result: game.white?.result === 'win' ? '1-0' : game.black?.result === 'win' ? '0-1' : drawSet.has(game.white?.result) ? '1/2-1/2' : '*'
      });
      if (collected.length >= limit) break;
    }
  }
  return { source: 'chess.com', username, games: collected.slice(0, limit) };
}

async function importLichessDirect(username, max, { signal, fullAccount = false } = {}) {
  const cap = fullAccount ? 4000 : 1000;
  const limit = Math.max(1, Math.min(cap, Number(max) || (fullAccount ? 4000 : 20)));
  const perfTypes = 'ultraBullet,bullet,blitz,rapid,classical,correspondence';
  const res = await fetchWithTimeout(
    `https://lichess.org/api/games/user/${encodeURIComponent(username)}?max=${limit}&perfType=${perfTypes}&clocks=true&evals=false&opening=true&pgnInJson=true`,
    {
      headers: { Accept: 'application/x-ndjson' },
      credentials: 'omit',
      cache: 'no-store',
      timeoutMs: fullAccount ? 180_000 : limit > 200 ? 90_000 : REQUEST_TIMEOUTS.import,
      signal
    }
  );
  if (!res.ok) {
    const err = new Error(res.status === 429 ? 'Lichess is rate-limiting requests. Wait a minute, then retry.' : `Lichess games unavailable (HTTP ${res.status})`);
    err.status = res.status;
    throw err;
  }
  const text = await res.text();
  const games = [];
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    let game;
    try { game = JSON.parse(trimmed); } catch (_err) { continue; }
    if (game?.variant && game.variant !== 'standard') continue;
    if (!pgnHasPlayableMoveClient(game?.pgn)) continue;
    games.push({
      id: game.id,
      pgn: game.pgn,
      endTime: Number(game.lastMoveAt || game.createdAt) || null,
      white: game.players?.white?.user?.name,
      black: game.players?.black?.user?.name,
      result: game.winner === 'white' ? '1-0' : game.winner === 'black' ? '0-1' : game.status === 'draw' ? '1/2-1/2' : '*'
    });
    if (games.length >= limit) break;
  }
  return { source: 'lichess', username, games };
}

export const importPublicGames = async (source, username, max, { signal, fullAccount = false } = {}) => {
  const numericMax = Math.max(1, Math.round(Number(max) || (fullAccount ? 4000 : 20)));
  const scopeQuery = fullAccount
    ? `scope=full&max=${Math.min(4000, numericMax)}`
    : numericMax > 200
      ? `scope=extended&max=${Math.min(1000, numericMax)}`
      : `max=${numericMax}`;
  const timeoutMs = fullAccount ? 185_000 : numericMax > 200 ? 95_000 : REQUEST_TIMEOUTS.import;
  try {
    const response = await fetchWithTimeout(`/api/import/${source}/${encodeURIComponent(username)}?${scopeQuery}`, {
      timeoutMs,
      cache: 'no-store',
      credentials: 'same-origin',
      signal
    });
    return await parseJsonResponse(response, 'Import failed');
  } catch (proxyError) {
    if (!shouldFallbackImportProxy(proxyError, signal)) throw proxyError;
    try {
      if (source === 'chesscom') return await importChesscomDirect(username, numericMax, { signal, fullAccount });
      if (source === 'lichess') return await importLichessDirect(username, numericMax, { signal, fullAccount });
    } catch (_directError) {
      throw proxyError;
    }
    throw proxyError;
  }
};

export const fetchReportCardPlayers = async () => {
  const response = await fetchWithTimeout('/api/report-card/players', { timeoutMs: REQUEST_TIMEOUTS.import });
  return parseJsonResponse(response, 'Could not list players for the report card');
};

// The report card is built server-side from stored observations; this call never
// starts engine analysis.
export const fetchReportCard = async ({ player, timeControl = 'all', period = 'all', recent = 10 } = {}, { signal } = {}) => {
  const params = new URLSearchParams({ player: String(player || ''), timeControl, period, recent: String(recent) });
  const response = await fetchWithTimeout(`/api/report-card?${params}`, {
    timeoutMs: REQUEST_TIMEOUTS.reportCard,
    ...(signal ? { signal } : {})
  });
  return parseJsonResponse(response, 'Could not build the report card');
};

export const submitFeedback = async (payload, { signal } = {}) => (
  postJson('/api/feedback', payload, 'Could not send feedback right now. Please try again.', 15_000, { signal })
);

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
