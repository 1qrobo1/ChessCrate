import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acquireReviewComputeBoost,
  detectBrowserComputeCapabilities,
  normalizeEngineMaxWorkers,
  normalizeEnginePerfMode,
  runHighPriorityTask
} from './browser-compute-boost.js';

test('detectBrowserComputeCapabilities reports hardware cores, threaded WASM, and browser boost APIs', () => {
  const fullCaps = detectBrowserComputeCapabilities({
    navigator: {
      hardwareConcurrency: 12,
      deviceMemory: 16,
      wakeLock: { request: async () => ({ release: async () => {} }) },
      locks: { request: async () => {} }
    },
    crossOriginIsolated: true,
    SharedArrayBuffer: function FakeSAB() {},
    Atomics: {},
    scheduler: { postTask: (fn) => Promise.resolve(fn()) },
    PressureObserver: function FakePressureObserver() {}
  });
  assert.equal(fullCaps.cores, 12);
  assert.equal(fullCaps.memoryGb, 16);
  assert.equal(fullCaps.threadedWasm, true);
  assert.equal(fullCaps.wakeLockSupported, true);
  assert.equal(fullCaps.webLocksSupported, true);
  assert.equal(fullCaps.schedulerSupported, true);
  assert.equal(fullCaps.computePressureSupported, true);

  const limitedCaps = detectBrowserComputeCapabilities({
    navigator: { hardwareConcurrency: 4 },
    crossOriginIsolated: false
  });
  assert.equal(limitedCaps.cores, 4);
  assert.equal(limitedCaps.memoryGb, null);
  assert.equal(limitedCaps.threadedWasm, false);
  assert.equal(limitedCaps.wakeLockSupported, false);
  assert.equal(limitedCaps.webLocksSupported, false);
});

test('normalizeEnginePerfMode and normalizeEngineMaxWorkers clamp cleanly', () => {
  assert.equal(normalizeEnginePerfMode('turbo'), 'turbo');
  assert.equal(normalizeEnginePerfMode('balanced'), 'balanced');
  assert.equal(normalizeEnginePerfMode('invalid'), 'balanced');

  assert.equal(normalizeEngineMaxWorkers(0), 0);
  assert.equal(normalizeEngineMaxWorkers(-2), 0);
  assert.equal(normalizeEngineMaxWorkers('8'), 8);
  assert.equal(normalizeEngineMaxWorkers(99), 16);
});

test('acquireReviewComputeBoost acquires and cleanly releases Wake Lock, Web Lock, and PressureObserver', async () => {
  let wakeReleased = false;
  let webLockReleased = false;
  let pressureDisconnected = false;
  let observedPressure = null;

  const fakeEnv = {
    document: {
      visibilityState: 'visible',
      addEventListener() {},
      removeEventListener() {}
    },
    navigator: {
      wakeLock: {
        request: async (type) => {
          assert.equal(type, 'screen');
          return {
            addEventListener() {},
            release: async () => { wakeReleased = true; }
          };
        }
      },
      locks: {
        request: (_name, _opts, cb) => Promise.resolve(cb()).then(() => { webLockReleased = true; })
      }
    },
    PressureObserver: class {
      constructor(cb) { this.cb = cb; }
      observe() { this.cb([{ state: 'nominal' }]); return Promise.resolve(); }
      disconnect() { pressureDisconnected = true; }
    }
  };

  const session = await acquireReviewComputeBoost({
    enabled: true,
    env: fakeEnv,
    onPressure: (state) => { observedPressure = state; }
  });

  assert.equal(session.active, true);
  assert.equal(session.wakeLockActive, true);
  assert.equal(session.webLockActive, true);
  assert.equal(observedPressure, 'nominal');
  assert.equal(session.pressureState, 'nominal');

  await session.release();
  assert.equal(wakeReleased, true);
  assert.equal(webLockReleased, true);
  assert.equal(pressureDisconnected, true);
  assert.equal(session.active, false);
});

test('acquireReviewComputeBoost degrades quietly when disabled or unsupported and respects AbortSignal', async () => {
  const disabled = await acquireReviewComputeBoost({ enabled: false, env: {} });
  assert.equal(disabled.active, false);
  await disabled.release();

  let released = false;
  const controller = new AbortController();
  const env = {
    navigator: {
      wakeLock: {
        request: async () => ({
          addEventListener() {},
          release: async () => { released = true; }
        })
      }
    }
  };
  const active = await acquireReviewComputeBoost({ enabled: true, env, signal: controller.signal });
  assert.equal(active.wakeLockActive, true);
  controller.abort();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(released, true);
});

test('runHighPriorityTask uses scheduler.postTask when available and falls back safely', async () => {
  let usedScheduler = false;
  const val = await runHighPriorityTask(() => 42, {
    env: {
      scheduler: {
        postTask: (fn, opts) => {
          usedScheduler = opts?.priority === 'user-blocking';
          return Promise.resolve(fn());
        }
      }
    }
  });
  assert.equal(val, 42);
  assert.equal(usedScheduler, true);

  const fallback = await runHighPriorityTask(() => 'ok', { env: {} });
  assert.equal(fallback, 'ok');
});
