import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ClientEnginePool,
  STOCKFISH_SINGLE_WORKER_URL,
  STOCKFISH_THREADED_WORKER_URL,
  StockfishWebWorker,
  computeBackgroundReviewConcurrency,
  computeInteractiveThreads,
  computeSafeReviewConcurrency,
  computeWorkerHashMb,
  estimateReviewDurationSeconds
} from './stockfish-worker-pool.js';

test('computeSafeReviewConcurrency scales across cores in balanced, turbo, and explicit override modes', () => {
  // Desktop balanced scales beyond old 6-worker cap up to 12
  assert.equal(computeSafeReviewConcurrency({ hardwareConcurrency: 4, deviceMemory: 8, isMobile: false, perfMode: 'balanced' }), 4);
  assert.equal(computeSafeReviewConcurrency({ hardwareConcurrency: 8, deviceMemory: 16, isMobile: false, perfMode: 'balanced' }), 8);
  assert.equal(computeSafeReviewConcurrency({ hardwareConcurrency: 12, deviceMemory: 16, isMobile: false, perfMode: 'balanced' }), 12);
  assert.equal(computeSafeReviewConcurrency({ hardwareConcurrency: 16, deviceMemory: 32, isMobile: false, perfMode: 'balanced' }), 12);

  // Desktop turbo unlocks all cores up to 16
  assert.equal(computeSafeReviewConcurrency({ hardwareConcurrency: 16, deviceMemory: 32, isMobile: false, perfMode: 'turbo' }), 16);
  assert.equal(computeSafeReviewConcurrency({ hardwareConcurrency: 8, deviceMemory: 4, isMobile: false, perfMode: 'turbo' }), 8);

  // Mobile scales safely with RAM & cores
  assert.equal(computeSafeReviewConcurrency({ hardwareConcurrency: 8, deviceMemory: 6, isMobile: true, perfMode: 'balanced' }), 4);
  assert.equal(computeSafeReviewConcurrency({ hardwareConcurrency: 8, deviceMemory: 6, isMobile: true, perfMode: 'turbo' }), 6);
  assert.equal(computeSafeReviewConcurrency({ hardwareConcurrency: 4, deviceMemory: 2, isMobile: true, perfMode: 'balanced' }), 1);

  // Explicit worker override takes precedence (clamped to 1..16)
  assert.equal(computeSafeReviewConcurrency({ hardwareConcurrency: 4, maxWorkersOverride: 6 }), 6);
  assert.equal(computeSafeReviewConcurrency({ hardwareConcurrency: 4, maxWorkersOverride: 32 }), 16);
});

test('computeWorkerHashMb reduces per-worker hash as worker count grows to stay memory-safe', () => {
  assert.equal(computeWorkerHashMb({ workerCount: 4, deviceMemory: 8, isMobile: false }), 32);
  assert.equal(computeWorkerHashMb({ workerCount: 6, deviceMemory: 16, isMobile: false }), 24);
  assert.equal(computeWorkerHashMb({ workerCount: 12, deviceMemory: 16, isMobile: false }), 16);
  assert.equal(computeWorkerHashMb({ workerCount: 4, deviceMemory: 4, isMobile: true }), 12);
});

test('computeInteractiveThreads uses multi-threaded WASM only when crossOriginIsolated threadedWasm is true', () => {
  assert.equal(computeInteractiveThreads({ hardwareConcurrency: 8, threadedWasm: false, perfMode: 'turbo' }), 1);
  assert.equal(computeInteractiveThreads({ hardwareConcurrency: 8, threadedWasm: true, perfMode: 'balanced' }), 4);
  assert.equal(computeInteractiveThreads({ hardwareConcurrency: 8, threadedWasm: true, perfMode: 'turbo' }), 8);
  assert.equal(computeInteractiveThreads({ hardwareConcurrency: 8, threadedWasm: true, isMobile: true, perfMode: 'turbo' }), 2);
});

test('StockfishWebWorker boots with configured initialMultiPv and hashMb and falls back cleanly', async () => {
  const sentCommands = [];
  const urls = [];
  const fakeWorkerFactory = (url) => {
    urls.push(url);
    const worker = {
      onmessage: null,
      onerror: null,
      terminate() {},
      postMessage(msg) {
        sentCommands.push(msg);
        if (msg === 'uci') {
          queueMicrotask(() => worker.onmessage?.({ data: 'id name Stockfish 19\nuciok' }));
        } else if (msg === 'isready') {
          queueMicrotask(() => worker.onmessage?.({ data: 'readyok' }));
        }
      }
    };
    return worker;
  };

  const w = new StockfishWebWorker('review-1', {
    createWorker: fakeWorkerFactory,
    hashMb: 16,
    initialMultiPv: 3,
    threads: 1,
    idleTimeoutMs: 0
  });
  await w.ensureReady();
  assert.equal(urls[0], STOCKFISH_SINGLE_WORKER_URL);
  assert.ok(sentCommands.includes('setoption name Hash value 16'));
  assert.ok(sentCommands.includes('setoption name MultiPV value 3'));
  assert.equal(w.currentMultiPv, 3);
  w.terminate();
});

test('estimateReviewDurationSeconds decreases monotonically with higher concurrency', () => {
  const std4 = estimateReviewDurationSeconds({ plies: 64, concurrency: 4, fastMode: false });
  const std8 = estimateReviewDurationSeconds({ plies: 64, concurrency: 8, fastMode: false });
  const fast4 = estimateReviewDurationSeconds({ plies: 64, concurrency: 4, fastMode: true });
  assert.ok(std8 < std4, 'More workers must estimate a faster review');
  assert.ok(fast4 < std4, 'Fast mode must estimate faster than standard mode');
  assert.notEqual(STOCKFISH_THREADED_WORKER_URL, STOCKFISH_SINGLE_WORKER_URL);
});

test('computeBackgroundReviewConcurrency follows min(4, max(2, floor(cores/2))) with mobile memory caps', () => {
  assert.equal(computeBackgroundReviewConcurrency({ hardwareConcurrency: 2, deviceMemory: 8, isMobile: false }), 2);
  assert.equal(computeBackgroundReviewConcurrency({ hardwareConcurrency: 6, deviceMemory: 8, isMobile: false }), 3);
  assert.equal(computeBackgroundReviewConcurrency({ hardwareConcurrency: 8, deviceMemory: 16, isMobile: false }), 4);
  assert.equal(computeBackgroundReviewConcurrency({ hardwareConcurrency: 16, deviceMemory: 32, isMobile: false }), 4);
  assert.equal(computeBackgroundReviewConcurrency({ hardwareConcurrency: 8, deviceMemory: 2, isMobile: false }), 1);
  assert.equal(computeBackgroundReviewConcurrency({ hardwareConcurrency: 8, deviceMemory: 4, isMobile: true }), 2);
  assert.equal(computeBackgroundReviewConcurrency({ hardwareConcurrency: 8, deviceMemory: 2, isMobile: true }), 1);
});

test('ClientEnginePool.createReviewSession terminates workers on cancel/dispose', async () => {
  let terminated = 0;
  const fakeFactory = () => {
    const w = {
      onmessage: null,
      onerror: null,
      terminate() { terminated += 1; },
      postMessage(msg) {
        if (msg === 'uci') queueMicrotask(() => w.onmessage?.({ data: 'id name SF19\nuciok' }));
        else if (msg === 'isready') queueMicrotask(() => w.onmessage?.({ data: 'readyok' }));
      }
    };
    return w;
  };
  const pool = new ClientEnginePool({ createWorker: fakeFactory, isSupported: () => true });
  const ac = new AbortController();
  const session = pool.createReviewSession({ background: true, concurrency: 2, signal: ac.signal, terminateOnDispose: true });
  await session.prewarm();
  assert.equal(pool.reviewWorkers.length, 2);
  ac.abort();
  assert.equal(terminated, 2);
  assert.equal(pool.reviewWorkers.length, 0);
});
