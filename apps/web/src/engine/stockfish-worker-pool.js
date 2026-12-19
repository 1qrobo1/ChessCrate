import {
  finalizeUciSearch,
  formatEvalScore,
  parseUciInfoLine,
  terminalPositionEvaluation
} from './client-engine-logic.js';
import {
  detectBrowserComputeCapabilities,
  readEngineMaxWorkers,
  readEnginePerfMode
} from './browser-compute-boost.js';

export const ENGINE_MODE_KEY = 'openchesscoach.engineMode';
export const ENGINE_MODE_EVENT = 'occ:engine-mode';
export const STOCKFISH_SINGLE_WORKER_URL = '/stockfish/stockfish-19-lite-single.js';
export const STOCKFISH_THREADED_WORKER_URL = '/stockfish/stockfish-19-lite.js';
const WORKER_INIT_TIMEOUT_MS = 45_000;
const WORKER_SEARCH_TIMEOUT_MS = 90_000;
const STOCKFISH_HASH_MB = 32;
const MAX_WORKER_QUEUE = 128;
const BACKGROUND_IDLE_MS = 25_000;
export const ON_UPDATE_THROTTLE_MS = 120;
export const MAX_SEARCHES_BEFORE_RECYCLE = 350;
export const IDLE_INTERACTIVE_MS = 60_000;
export const IDLE_REVIEW_MS = 60_000;

export function canUseThreadedStockfishWasm(env = globalThis) {
  return detectBrowserComputeCapabilities(env).threadedWasm;
}

export function computeSafeReviewConcurrency({
  hardwareConcurrency = 4,
  deviceMemory = 4,
  isMobile = false,
  perfMode = 'balanced',
  maxWorkersOverride = 0
} = {}) {
  const cores = Math.max(1, Number(hardwareConcurrency) || 4);
  const override = Number(maxWorkersOverride);
  if (Number.isFinite(override) && override > 0) {
    return Math.max(1, Math.min(16, Math.floor(override)));
  }
  const mem = Number(deviceMemory);
  const knownMem = Number.isFinite(mem) && mem > 0;
  const turbo = perfMode === 'turbo';

  // Stockfish 19 Lite single-threaded WASM (~1.8 MB binary; ~26-48 MB linear memory
  // with dynamic 16-32 MB Hash). Position-level parallelism scales nearly linearly
  // across CPU cores, so we scale cleanly up to core count while keeping memory safe.
  if (turbo) {
    if (isMobile) {
      if (knownMem && mem < 3) return Math.min(2, cores);
      return Math.max(2, Math.min(6, cores));
    }
    if (knownMem && mem <= 2) return Math.min(4, cores);
    return Math.max(1, Math.min(16, cores));
  }

  if (isMobile) {
    if (knownMem && mem < 3) return 1;
    if (cores >= 6 && (!knownMem || mem >= 4)) return 4;
    if (cores >= 4 && (!knownMem || mem >= 4)) return 3;
    if (cores >= 4) return 2;
    return 1;
  }
  if (cores <= 2) return cores;
  if (knownMem && mem <= 2) return Math.min(2, cores);
  if (knownMem && mem <= 4) return Math.min(4, cores);
  return Math.min(12, Math.max(4, cores));
}

export function computeBackgroundReviewConcurrency({
  hardwareConcurrency = 4,
  deviceMemory = 4,
  isMobile = false
} = {}) {
  const cores = Math.max(1, Number(hardwareConcurrency) || 4);
  const mem = Number(deviceMemory);
  const knownMem = Number.isFinite(mem) && mem > 0;
  if (isMobile) {
    if (knownMem && mem <= 2) return 1;
    return Math.min(2, Math.max(1, Math.floor(cores / 2)));
  }
  if (knownMem && mem <= 2) return 1;
  if (knownMem && mem <= 4) return Math.min(2, cores);
  return Math.min(4, Math.max(2, Math.floor(cores / 2)));
}

export function computeWorkerHashMb({
  workerCount = 4,
  deviceMemory = 8,
  isMobile = false
} = {}) {
  const workers = Math.max(1, Number(workerCount) || 1);
  const mem = Number(deviceMemory);
  const knownMem = Number.isFinite(mem) && mem > 0;
  if (isMobile || (knownMem && mem <= 4)) {
    return workers >= 4 ? 12 : 16;
  }
  if (workers >= 8) return 16;
  if (workers >= 5) return 24;
  return STOCKFISH_HASH_MB;
}

export function computeInteractiveThreads({
  hardwareConcurrency = 4,
  isMobile = false,
  perfMode = 'balanced',
  threadedWasm = false
} = {}) {
  if (!threadedWasm) return 1;
  const cores = Math.max(1, Number(hardwareConcurrency) || 4);
  if (cores <= 1) return 1;
  if (isMobile) return Math.min(2, cores);
  if (perfMode === 'turbo') return Math.min(8, cores);
  return Math.min(4, Math.max(2, Math.ceil(cores / 2)));
}

export function estimateReviewDurationSeconds({
  plies = 64,
  concurrency = 4,
  fastMode = false,
  depth = 14
} = {}) {
  const workers = Math.max(1, Number(concurrency) || 1);
  const depthScale = Math.pow(1.45, Math.max(-4, Math.min(6, (Number(depth) || 14) - 14)));
  // Calibrated from Stockfish 19 Lite WASM benchmarks (64-ply game):
  // - Fast 1-PV @ d14: ~22 worker-seconds total
  // - Standard 3-stage MultiPV + tiered Pass 2 @ d14/d16/d18: ~44 worker-seconds total
  const plyScale = Math.max(0.35, Number(plies || 64) / 64);
  const workerSeconds = (fastMode ? 22 : 44) * plyScale * depthScale;
  return Math.max(3, Math.round(workerSeconds / workers + 1));
}

export function readEngineMode() {
  try {
    const saved = globalThis.localStorage?.getItem(ENGINE_MODE_KEY);
    return saved === 'server' ? 'server' : 'client';
  } catch (_error) {
    return 'client';
  }
}

export function saveEngineMode(mode) {
  const normalized = mode === 'server' ? 'server' : 'client';
  try {
    globalThis.localStorage?.setItem(ENGINE_MODE_KEY, normalized);
  } catch (_error) {
    // Ignore storage failures in private browsing.
  }
  if (typeof globalThis.window?.dispatchEvent === 'function') {
    globalThis.window.dispatchEvent(new CustomEvent(ENGINE_MODE_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function canUseClientWorkerEngine() {
  if (readEngineMode() === 'server') return false;
  return (
    typeof globalThis.Worker === 'function'
    && typeof globalThis.WebAssembly === 'object'
    && typeof globalThis.window === 'object'
  );
}

export class StockfishWebWorker {
  constructor(name = 'interactive', {
    idleTimeoutMs = IDLE_INTERACTIVE_MS,
    createWorker = null,
    onUpdateThrottleMs = ON_UPDATE_THROTTLE_MS,
    maxSearchesBeforeRecycle = MAX_SEARCHES_BEFORE_RECYCLE,
    threads = 1,
    hashMb = STOCKFISH_HASH_MB,
    initialMultiPv = 1,
    useThreadedWasm = false
  } = {}) {
    this.name = name;
    this.idleTimeoutMs = idleTimeoutMs;
    this.createWorker = createWorker;
    this.onUpdateThrottleMs = Number.isFinite(Number(onUpdateThrottleMs)) ? Math.max(0, Number(onUpdateThrottleMs)) : ON_UPDATE_THROTTLE_MS;
    this.maxSearchesBeforeRecycle = Number.isFinite(Number(maxSearchesBeforeRecycle)) && Number(maxSearchesBeforeRecycle) > 0
      ? Math.floor(Number(maxSearchesBeforeRecycle))
      : MAX_SEARCHES_BEFORE_RECYCLE;
    this.threads = Math.max(1, Math.min(16, Math.floor(Number(threads) || 1)));
    this.hashMb = Math.max(8, Math.min(128, Math.floor(Number(hashMb) || STOCKFISH_HASH_MB)));
    this.initialMultiPv = Math.max(1, Math.min(3, Math.floor(Number(initialMultiPv) || 1)));
    this.useThreadedWasm = Boolean(useThreadedWasm && canUseThreadedStockfishWasm());
    this.threadedBootFailed = false;
    this.worker = null;
    this.ready = false;
    this.initPromise = null;
    this.engineName = 'Stockfish 19 (Browser)';
    this.currentMultiPv = this.initialMultiPv;
    this.needsReadySync = false;
    this.queue = [];
    this.active = null;
    this.sequence = 0;
    this.completedSearches = 0;
    this.idleTimer = null;
    this.bootTimer = null;
    this.bootReject = null;
    this.workerGeneration = 0;
  }

  workerScriptUrl() {
    if (this.useThreadedWasm && !this.threadedBootFailed && canUseThreadedStockfishWasm()) {
      return STOCKFISH_THREADED_WORKER_URL;
    }
    return STOCKFISH_SINGLE_WORKER_URL;
  }

  effectiveThreads() {
    if (this.workerScriptUrl() === STOCKFISH_THREADED_WORKER_URL) {
      return this.threads;
    }
    return 1;
  }

  clearIdleTimer() {
    if (this.idleTimer !== null) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  scheduleIdleTerminate() {
    this.clearIdleTimer();
    if (!this.worker || this.active || this.queue.length > 0) return;
    if (!Number.isFinite(this.idleTimeoutMs) || this.idleTimeoutMs <= 0) return;
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null;
      if (!this.active && this.queue.length === 0 && this.worker) {
        this.terminateIdle();
      }
    }, this.idleTimeoutMs);
  }

  terminateIdle() {
    this.clearIdleTimer();
    if (this.active || this.queue.length > 0) return false;
    const rejectBoot = this.bootReject;
    this.bootReject = null;
    if (this.bootTimer !== null) {
      clearTimeout(this.bootTimer);
      this.bootTimer = null;
    }
    this.workerGeneration += 1;
    if (this.worker) {
      const worker = this.worker;
      this.worker = null;
      try { worker.onmessage = null; worker.onerror = null; } catch (_error) { /* noop */ }
      try { worker.terminate(); } catch (_error) { /* noop */ }
    }
    this.ready = false;
    this.initPromise = null;
    this.currentMultiPv = this.initialMultiPv;
    this.needsReadySync = false;
    this.completedSearches = 0;
    if (rejectBoot) {
      const bootError = makeAbortError();
      bootError.message = 'Stockfish WebWorker was terminated during startup.';
      bootError.bootCancelled = true;
      rejectBoot(bootError);
    }
    return true;
  }

  async ensureReady() {
    this.clearIdleTimer();
    if (this.worker && this.ready) return true;
    if (this.initPromise) return this.initPromise;

    const bootOnce = (scriptUrl, activeThreads) => new Promise((resolve, reject) => {
      let worker;
      try {
        worker = typeof this.createWorker === 'function'
          ? this.createWorker(scriptUrl)
          : new Worker(scriptUrl);
      } catch (error) {
        reject(makeWorkerUnavailableError(error?.message || 'Stockfish WebWorker could not start.', error));
        return;
      }

      this.worker = worker;
      this.ready = false;
      this.currentMultiPv = this.initialMultiPv;
      const generation = ++this.workerGeneration;
      let phase = 'uci';
      let bootSettled = false;
      let failBoot = null;
      const settleBoot = () => {
        if (bootSettled) return false;
        bootSettled = true;
        clearTimeout(timer);
        if (this.bootTimer === timer) this.bootTimer = null;
        if (failBoot && this.bootReject === failBoot) this.bootReject = null;
        return true;
      };
      failBoot = (error) => {
        if (!settleBoot()) return false;
        reject(error);
        return true;
      };
      this.bootReject = failBoot;
      const timer = setTimeout(() => {
        if (!settleBoot()) return;
        // Ignore a stale boot timer from a superseded worker (for example the
        // threaded worker timing out after the single-threaded fallback began).
        if (this.worker !== worker || this.workerGeneration !== generation) return;
        const bootTimeout = makeWorkerUnavailableError('Stockfish WebWorker initialization timed out.');
        this.worker = null;
        this.ready = false;
        try { worker.onmessage = null; worker.onerror = null; } catch (_error) { /* noop */ }
        try { worker.terminate(); } catch (_error) { /* noop */ }
        this.workerGeneration += 1;
        this.failAll(bootTimeout);
        reject(bootTimeout);
      }, WORKER_INIT_TIMEOUT_MS);
      this.bootTimer = timer;

      const handleLine = (raw) => {
        if (this.worker !== worker || this.workerGeneration !== generation) return;
        const text = typeof raw === 'string' ? raw : String(raw || '');
        const lines = text.split(/\r?\n/);
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          if (trimmed.startsWith('id name ')) {
            const suffix = activeThreads > 1 ? ` (WebWorker ${activeThreads}T)` : ' (WebWorker)';
            this.engineName = `${trimmed.slice(8).trim()}${suffix}`;
            continue;
          }
          if (phase === 'uci' && trimmed === 'uciok') {
            phase = 'ready';
            if (activeThreads > 1) {
              worker.postMessage(`setoption name Threads value ${activeThreads}`);
            }
            worker.postMessage(`setoption name Hash value ${this.hashMb}`);
            worker.postMessage(`setoption name MultiPV value ${this.initialMultiPv}`);
            worker.postMessage('isready');
            continue;
          }
          if (phase === 'ready' && trimmed === 'readyok') {
            if (!settleBoot()) return;
            phase = 'idle';
            this.ready = true;
            this.needsReadySync = false;
            this.initPromise = null;
            resolve(true);
            this.pump();
            continue;
          }
          this.handleSearchLine(trimmed);
        }
      };

      worker.onmessage = (event) => handleLine(event.data);
      worker.onerror = (event) => {
        if (this.worker !== worker || this.workerGeneration !== generation) return;
        const wasBooting = phase !== 'idle';
        if (wasBooting && !settleBoot()) return;
        const message = event?.message || 'Stockfish WebWorker encountered an error.';
        const err = wasBooting ? makeWorkerUnavailableError(message) : new Error(message);
        if (!wasBooting) {
          this.failAll(err);
        } else {
          this.worker = null;
          try { worker.onmessage = null; worker.onerror = null; worker.terminate(); } catch (_err) { /* noop */ }
          reject(err);
        }
      };

      worker.postMessage('uci');
    });

    const primaryUrl = this.workerScriptUrl();
    const primaryThreads = primaryUrl === STOCKFISH_THREADED_WORKER_URL ? this.threads : 1;

    this.initPromise = bootOnce(primaryUrl, primaryThreads).catch((error) => {
      // A pool-level terminate/fail during startup already rejected this boot;
      // never spawn a fallback worker behind a cancelled operation.
      if (error?.bootCancelled) throw error;
      if (primaryUrl === STOCKFISH_THREADED_WORKER_URL) {
        // Gracefully fall back to single-threaded WASM if pthread worker fails to boot.
        this.threadedBootFailed = true;
        const fallbackPromise = bootOnce(STOCKFISH_SINGLE_WORKER_URL, 1).catch((fallbackError) => {
          this.initPromise = null;
          if (fallbackError?.bootCancelled) throw fallbackError;
          this.failAll(fallbackError);
          throw fallbackError;
        });
        // Keep initPromise pointed at the fallback so concurrent ensureReady()
        // callers share the same boot instead of spawning a competing worker.
        this.initPromise = fallbackPromise;
        return fallbackPromise;
      }
      this.initPromise = null;
      this.failAll(error);
      throw error;
    });

    return this.initPromise;
  }

  handleSearchLine(line) {
    const active = this.active;
    if (!active) return;

    if (active.phase === 'syncing') {
      if (line === 'readyok') {
        active.phase = 'searching';
        if (active.cancelled) {
          this.finishActiveAborted();
          return;
        }
        this.worker.postMessage(`position fen ${active.fen}`);
        this.worker.postMessage(`go depth ${active.depth}`);
      }
      return;
    }

    const parsed = parseUciInfoLine(line);
    if (parsed) {
      active.hasEval = true;
      const previous = active.linesByPv.get(parsed.multipv);
      if (!previous || parsed.depth >= previous.depth) {
        active.linesByPv.set(parsed.multipv, {
          sideCp: parsed.sideCp,
          mate: parsed.mate,
          depth: parsed.depth,
          bestMoveUci: parsed.bestMoveUci,
          pv: parsed.pv
        });
      }
      if (parsed.multipv === 1) {
        active.sideCp = parsed.sideCp;
        active.mate = parsed.mate;
        active.reachedDepth = parsed.depth;
      }
      if (!active.cancelled && typeof active.onUpdate === 'function' && active.linesByPv.size > 0) {
        const now = Date.now();
        const reachedTarget = parsed.depth >= active.depth && active.linesByPv.size >= active.multiPv;
        if (this.onUpdateThrottleMs <= 0 || reachedTarget || now - (active.lastUpdateAt || 0) >= this.onUpdateThrottleMs) {
          active.lastUpdateAt = now;
          const alternatives = [...active.linesByPv.entries()]
            .sort((a, b) => a[0] - b[0])
            .map(([rank, entry]) => {
              const lineWhiteCp = active.turn === 'w' ? entry.sideCp : -entry.sideCp;
              const lineMateWhite = entry.mate === undefined ? undefined : active.turn === 'w' ? entry.mate : -entry.mate;
              return {
                rank,
                rawCp: lineWhiteCp,
                ...(lineMateWhite !== undefined ? { mate: lineMateWhite } : {}),
                bestMoveUci: entry.bestMoveUci,
                pv: entry.pv,
                depth: entry.depth
              };
            });
          const topLine = alternatives[0];
          if (topLine) {
            active.onUpdate({
              rawCp: topLine.rawCp,
              ...(topLine.mate !== undefined ? { mate: topLine.mate } : {}),
              score: formatEvalScore(topLine.rawCp, topLine.mate, 1),
              bestMove: topLine.bestMoveUci,
              bestMoveUci: topLine.bestMoveUci,
              pv: topLine.pv,
              alternatives,
              depth: active.reachedDepth || parsed.depth,
              requestedDepth: active.depth,
              engineName: this.engineName,
              runtime: 'browser-worker'
            });
          }
        }
      }
      return;
    }

    if (line.startsWith('bestmove')) {
      const bestMoveUci = line.split(/\s+/)[1] || '';
      const completed = this.active;
      this.active = null;
      this.completedSearches += 1;
      this.cleanupTask(completed, { clearLines: false });

      if (completed.cancelled) {
        completed.linesByPv?.clear();
        completed.reject(makeAbortError());
        this.pump();
        return;
      }

      if (!completed.hasEval && (!bestMoveUci || bestMoveUci === '(none)')) {
        completed.linesByPv?.clear();
        completed.reject(new Error('Stockfish WebWorker returned no evaluation.'));
        this.pump();
        return;
      }

      const result = finalizeUciSearch({
        fen: completed.fen,
        bestMoveUci,
        linesByPv: completed.linesByPv,
        fallbackSideCp: completed.sideCp,
        fallbackMate: completed.mate,
        reachedDepth: completed.reachedDepth,
        requestedDepth: completed.depth,
        engineName: this.engineName
      });
      result.settings = {
        threads: this.effectiveThreads(),
        hashMb: this.hashMb,
        runtime: 'browser-worker'
      };
      completed.linesByPv?.clear();
      completed.resolve(result);
      this.pump();
    }
  }

  finishActiveAborted() {
    const active = this.active;
    if (!active) return;
    this.active = null;
    this.cleanupTask(active);
    active.reject(makeAbortError());
    this.pump();
  }

  cleanupTask(task, { clearLines = true } = {}) {
    if (!task) return;
    if (task.timer) {
      clearTimeout(task.timer);
      task.timer = null;
    }
    if (task.signal && task.abortHandler) {
      task.signal.removeEventListener('abort', task.abortHandler);
      task.abortHandler = null;
    }
    task.onUpdate = null;
    if (clearLines) task.linesByPv?.clear();
  }

  pump() {
    if (!this.ready || !this.worker || this.active) return;
    if (!this.queue.length) {
      // Periodically recycle long-lived WASM workers when idle so Emscripten's
      // grow-only linear memory returns to OS baseline.
      if (this.completedSearches >= this.maxSearchesBeforeRecycle) {
        this.terminateIdle();
        return;
      }
      this.scheduleIdleTerminate();
      return;
    }
    this.clearIdleTimer();
    const next = this.queue.shift();
    if (next.cancelled || next.signal?.aborted) {
      this.cleanupTask(next);
      next.reject(makeAbortError());
      this.pump();
      return;
    }

    this.active = next;
    next.timer = setTimeout(() => {
      if (this.active !== next) return;
      this.failAll(new Error(`Stockfish WebWorker search timed out at depth ${next.depth}.`));
    }, WORKER_SEARCH_TIMEOUT_MS);

    if (this.currentMultiPv !== next.multiPv) {
      this.currentMultiPv = next.multiPv;
      this.worker.postMessage(`setoption name MultiPV value ${next.multiPv}`);
      this.needsReadySync = true;
    }

    if (this.needsReadySync) {
      this.needsReadySync = false;
      next.phase = 'syncing';
      this.worker.postMessage('isready');
      return;
    }

    next.phase = 'searching';
    this.worker.postMessage(`position fen ${next.fen}`);
    this.worker.postMessage(`go depth ${next.depth}`);
  }

  analyze(fen, depth = 14, onUpdate = undefined, signal = undefined, multiPv = 1) {
    if (typeof fen !== 'string' || !fen.trim() || /[\r\n]/.test(fen)) {
      return Promise.reject(new Error('Invalid FEN'));
    }
    const terminal = terminalPositionEvaluation(fen, depth);
    if (terminal) {
      onUpdate?.(terminal);
      return Promise.resolve(terminal);
    }
    if (signal?.aborted) return Promise.reject(makeAbortError());
    if (this.queue.length >= MAX_WORKER_QUEUE) {
      return Promise.reject(new Error('Stockfish WebWorker queue is full.'));
    }

    this.clearIdleTimer();
    return this.ensureReady().then(() => new Promise((resolve, reject) => {
      if (signal?.aborted) {
        this.scheduleIdleTerminate();
        reject(makeAbortError());
        return;
      }
      if (this.queue.length >= MAX_WORKER_QUEUE) {
        reject(new Error('Stockfish WebWorker queue is full.'));
        return;
      }
      const clampedDepth = Math.max(1, Math.min(26, Number(depth) || 14));
      const clampedMultiPv = Math.max(1, Math.min(3, Number(multiPv) || 1));
      const task = {
        id: ++this.sequence,
        fen: fen.trim(),
        turn: fen.trim().split(/\s+/)[1] === 'b' ? 'b' : 'w',
        depth: clampedDepth,
        multiPv: clampedMultiPv,
        onUpdate,
        signal,
        resolve,
        reject,
        cancelled: false,
        phase: 'queued',
        hasEval: false,
        sideCp: 0,
        mate: undefined,
        reachedDepth: 0,
        lastUpdateAt: 0,
        linesByPv: new Map(),
        timer: null,
        abortHandler: null
      };

      if (signal) {
        task.abortHandler = () => {
          task.cancelled = true;
          task.onUpdate = null;
          if (this.active === task) {
            if (task.phase === 'searching' && this.worker) {
              this.needsReadySync = true;
              this.worker.postMessage('stop');
            }
            return;
          }
          const idx = this.queue.indexOf(task);
          if (idx !== -1) {
            this.queue.splice(idx, 1);
            this.cleanupTask(task);
            reject(makeAbortError());
            this.scheduleIdleTerminate();
          }
        };
        signal.addEventListener('abort', task.abortHandler, { once: true });
      }

      this.queue.push(task);
      this.pump();
    }));
  }

  failAll(error) {
    this.clearIdleTimer();
    const rejectBoot = this.bootReject;
    this.bootReject = null;
    if (this.bootTimer !== null) {
      clearTimeout(this.bootTimer);
      this.bootTimer = null;
    }
    this.workerGeneration += 1;
    if (this.worker) {
      const worker = this.worker;
      this.worker = null;
      try { worker.onmessage = null; worker.onerror = null; } catch (_error) { /* noop */ }
      try { worker.terminate(); } catch (_error) { /* noop */ }
    }
    this.ready = false;
    this.initPromise = null;
    this.currentMultiPv = this.initialMultiPv;
    this.needsReadySync = false;
    this.completedSearches = 0;
    if (this.active) {
      const active = this.active;
      this.active = null;
      this.cleanupTask(active);
      active.reject(error);
    }
    for (const task of this.queue.splice(0)) {
      this.cleanupTask(task);
      task.reject(error);
    }
    if (rejectBoot) {
      const bootError = error || makeWorkerUnavailableError('Stockfish WebWorker stopped during startup.');
      if (bootError && typeof bootError === 'object') bootError.bootCancelled = true;
      rejectBoot(bootError);
    }
  }

  terminate() {
    this.failAll(makeAbortError());
  }
}

function makeAbortError() {
  const error = new Error('Analysis cancelled');
  error.name = 'AbortError';
  return error;
}

export const WORKER_UNAVAILABLE_CODE = 'WORKER_UNAVAILABLE';

function makeWorkerUnavailableError(message, cause) {
  const error = new Error(message, cause ? { cause } : undefined);
  error.code = WORKER_UNAVAILABLE_CODE;
  return error;
}

export function isWorkerUnavailableError(error) {
  return Boolean(error && error.code === WORKER_UNAVAILABLE_CODE);
}

export class ClientEnginePool {
  constructor(options = {}) {
    this.createWorker = typeof options.createWorker === 'function' ? options.createWorker : null;
    this.idleInteractiveMs = Number.isFinite(Number(options.idleInteractiveMs)) ? Number(options.idleInteractiveMs) : IDLE_INTERACTIVE_MS;
    this.idleReviewMs = Number.isFinite(Number(options.idleReviewMs)) ? Number(options.idleReviewMs) : IDLE_REVIEW_MS;
    this.isSupported = typeof options.isSupported === 'function' ? options.isSupported : () => canUseClientWorkerEngine();
    this.interactiveWorker = null;
    this.reviewWorkers = [];
    this.reviewCursor = 0;
  }

  detectHostHardware() {
    const caps = detectBrowserComputeCapabilities();
    const isMobile = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 768px)').matches
      : false;
    const perfMode = readEnginePerfMode();
    const maxWorkersOverride = readEngineMaxWorkers();
    return {
      ...caps,
      isMobile,
      perfMode,
      maxWorkersOverride
    };
  }

  interactiveThreads() {
    const host = this.detectHostHardware();
    return computeInteractiveThreads({
      hardwareConcurrency: host.cores,
      isMobile: host.isMobile,
      perfMode: host.perfMode,
      threadedWasm: host.threadedWasm
    });
  }

  getInteractiveWorker() {
    // Reclaim idle review workers when switching back to interactive analysis so
    // parallel review WASM heaps do not stay resident alongside the interactive worker.
    for (const reviewWorker of this.reviewWorkers) {
      if (reviewWorker && !reviewWorker.active && !reviewWorker.queue.length) {
        reviewWorker.terminateIdle();
      }
    }
    const desiredThreads = this.interactiveThreads();
    if (this.interactiveWorker && !this.interactiveWorker.active && !this.interactiveWorker.queue.length) {
      if (this.interactiveWorker.threads !== desiredThreads) {
        this.interactiveWorker.terminateIdle();
        this.interactiveWorker = null;
      }
    }
    if (!this.interactiveWorker) {
      this.interactiveWorker = new StockfishWebWorker('interactive', {
        createWorker: this.createWorker,
        idleTimeoutMs: this.idleInteractiveMs,
        threads: desiredThreads,
        hashMb: desiredThreads > 1 ? 48 : STOCKFISH_HASH_MB,
        useThreadedWasm: desiredThreads > 1
      });
    }
    return this.interactiveWorker;
  }

  reviewConcurrency() {
    const host = this.detectHostHardware();
    return computeSafeReviewConcurrency({
      hardwareConcurrency: host.cores,
      deviceMemory: host.memoryGb,
      isMobile: host.isMobile,
      perfMode: host.perfMode,
      maxWorkersOverride: host.maxWorkersOverride
    });
  }

  backgroundReviewConcurrency() {
    const host = this.detectHostHardware();
    return computeBackgroundReviewConcurrency({
      hardwareConcurrency: host.cores,
      deviceMemory: host.memoryGb,
      isMobile: host.isMobile
    });
  }

  ensureReviewWorkers(desired = this.reviewConcurrency(), { initialMultiPv = 1 } = {}) {
    const count = Math.max(1, Number(desired) || 1);
    const host = this.detectHostHardware();
    const hashMb = computeWorkerHashMb({
      workerCount: count,
      deviceMemory: host.memoryGb,
      isMobile: host.isMobile
    });
    if (count <= 1) {
      return [this.getInteractiveWorker()];
    }
    if (this.interactiveWorker && !this.interactiveWorker.active && !this.interactiveWorker.queue.length) {
      this.interactiveWorker.terminateIdle();
    }
    // Trim extra idle workers if user lowered concurrency in settings.
    while (this.reviewWorkers.length > count) {
      const last = this.reviewWorkers[this.reviewWorkers.length - 1];
      if (!last || (!last.active && !last.queue.length)) {
        last?.terminateIdle();
        this.reviewWorkers.pop();
      } else {
        break;
      }
    }
    const useFastThreadedBuild = Boolean(
      host.threadedWasm
      && !host.isMobile
      && count <= 8
      && (!host.memoryGb || host.memoryGb >= 4)
    );
    while (this.reviewWorkers.length < count) {
      this.reviewWorkers.push(new StockfishWebWorker(`review-${this.reviewWorkers.length + 1}`, {
        createWorker: this.createWorker,
        idleTimeoutMs: this.idleReviewMs,
        threads: 1,
        hashMb,
        initialMultiPv,
        useThreadedWasm: useFastThreadedBuild
      }));
    }
    return this.reviewWorkers.slice(0, count);
  }

  prewarmReview(count = null, { initialMultiPv = 1 } = {}) {
    if (!this.isSupported()) return Promise.resolve([]);
    const desired = Math.max(1, Math.min(this.reviewConcurrency(), Number(count) || this.reviewConcurrency()));
    const workers = this.ensureReviewWorkers(desired, { initialMultiPv });
    return Promise.all(workers.map((worker) => worker.ensureReady().catch(() => false)));
  }

  getReviewWorker(workerIndex = null, desiredOverride = null) {
    const desired = Number.isInteger(desiredOverride) && desiredOverride > 0
      ? desiredOverride
      : this.reviewConcurrency();
    const workers = this.ensureReviewWorkers(desired, { initialMultiPv: 1 });
    if (workers.length === 1) return workers[0];
    if (Number.isInteger(workerIndex) && workerIndex >= 0) {
      return workers[workerIndex % workers.length];
    }
    // Pick the least loaded worker to keep multi-ply review balanced.
    let best = workers[0];
    let bestLoad = (best.active ? 1 : 0) + best.queue.length;
    for (let i = 1; i < workers.length; i += 1) {
      const candidate = workers[i];
      const load = (candidate.active ? 1 : 0) + candidate.queue.length;
      if (load < bestLoad) {
        best = candidate;
        bestLoad = load;
      }
    }
    return best;
  }

  analyze(fen, depth = 14, onUpdate = undefined, signal = undefined, multiPv = 1, lane = 'interactive', workerIndex = null, desiredWorkers = null) {
    const worker = lane === 'review' ? this.getReviewWorker(workerIndex, desiredWorkers) : this.getInteractiveWorker();
    return worker.analyze(fen, depth, onUpdate, signal, multiPv);
  }

  /**
   * Create a scoped review worker session with guaranteed cleanup on cancel/unmount.
   * Workers stay warm across consecutive games in the same session and are cleanly
   * terminated if `terminateOnDispose` is true (or reclaimed when idle).
   */
  createReviewSession({ background = false, concurrency = null, signal = null, terminateOnDispose = false } = {}) {
    const resolvedConcurrency = Number.isInteger(concurrency) && concurrency > 0
      ? concurrency
      : (background ? this.backgroundReviewConcurrency() : this.reviewConcurrency());
    let disposed = false;
    const prewarm = () => this.prewarmReview(resolvedConcurrency, { initialMultiPv: 1 });
    const analyze = (fen, depth = 14, onUpdate = undefined, sig = signal, multiPv = 1, workerIndex = null) => {
      if (disposed || sig?.aborted) return Promise.reject(makeAbortError());
      return this.analyze(fen, depth, onUpdate, sig, multiPv, 'review', workerIndex, resolvedConcurrency);
    };
    const dispose = ({ forceTerminate = terminateOnDispose } = {}) => {
      if (disposed) return;
      disposed = true;
      if (forceTerminate) {
        this.terminateReviewWorkers();
      } else {
        this.reclaimIdle();
      }
    };
    const onAbort = () => dispose({ forceTerminate: terminateOnDispose });
    if (signal) {
      if (signal.aborted) dispose({ forceTerminate: terminateOnDispose });
      else signal.addEventListener('abort', onAbort, { once: true });
    }
    return {
      concurrency: resolvedConcurrency,
      prewarm,
      analyze,
      dispose: (opts) => {
        if (signal) signal.removeEventListener('abort', onAbort);
        dispose(opts);
      }
    };
  }

  terminateReviewWorkers() {
    for (const worker of this.reviewWorkers.splice(0)) {
      worker.terminate();
    }
  }

  activeWorkers() {
    return [
      ...(this.interactiveWorker?.worker ? [this.interactiveWorker] : []),
      ...this.reviewWorkers.filter((item) => Boolean(item.worker))
    ];
  }

  // Report browser-worker capability lazily without spawning WASM workers
  // just for periodic health checks.
  async health() {
    if (!this.isSupported()) {
      throw makeWorkerUnavailableError('Browser WebWorker Stockfish is disabled or unsupported.');
    }
    const allWorkers = this.activeWorkers();
    const readyWorkers = allWorkers.filter((item) => item.ready).length;
    const busyWorkers = allWorkers.filter((item) => Boolean(item.active)).length;
    const queueLength = allWorkers.reduce((sum, item) => sum + item.queue.length, 0);
    const engineName = allWorkers[0]?.engineName || 'Stockfish 19 (Browser)';
    const host = this.detectHostHardware();
    const maxReviewWorkers = this.reviewConcurrency();
    const interactiveThreads = this.interactiveThreads();
    return {
      ok: true,
      service: 'openchesscoach-client-worker',
      engine: {
        available: true,
        lazyStart: allWorkers.length === 0,
        runtime: 'browser-worker',
        name: engineName,
        binaryExists: true,
        workers: allWorkers.length,
        maxWorkers: maxReviewWorkers,
        interactiveThreads,
        threadedWasm: host.threadedWasm,
        perfMode: host.perfMode,
        cores: host.cores,
        readyWorkers,
        busyWorkers,
        queueLength
      }
    };
  }

  reclaimIdle() {
    let reclaimed = 0;
    if (this.interactiveWorker?.terminateIdle()) reclaimed += 1;
    for (const worker of this.reviewWorkers) {
      if (worker?.terminateIdle()) reclaimed += 1;
    }
    return reclaimed;
  }

  terminateAll() {
    this.interactiveWorker?.terminate();
    this.interactiveWorker = null;
    for (const worker of this.reviewWorkers.splice(0)) worker.terminate();
  }
}

export const clientEnginePool = new ClientEnginePool();

if (typeof globalThis.window?.addEventListener === 'function') {
  let backgroundReclaimTimer = null;
  const clearBackgroundTimer = () => {
    if (backgroundReclaimTimer !== null) {
      clearTimeout(backgroundReclaimTimer);
      backgroundReclaimTimer = null;
    }
  };
  globalThis.window.addEventListener('pagehide', () => {
    clearBackgroundTimer();
    clientEnginePool.terminateAll();
  });
  if (typeof globalThis.document?.addEventListener === 'function') {
    globalThis.document.addEventListener('visibilitychange', () => {
      clearBackgroundTimer();
      if (globalThis.document.visibilityState === 'hidden') {
        backgroundReclaimTimer = setTimeout(() => {
          backgroundReclaimTimer = null;
          if (globalThis.document?.visibilityState === 'hidden') {
            clientEnginePool.reclaimIdle();
          }
        }, BACKGROUND_IDLE_MS);
      }
    });
  }
}

export async function fetchLichessExplorerDirect(_fen, _eloBand = 1500, _signal = undefined) {
  // Lichess Explorer now returns HTTP 401 for unauthenticated browser requests;
  // use the built-in client-side Maia Elo cognitive model directly so comparison
  // runs instantaneously off-network with zero console errors.
  return [];
}
