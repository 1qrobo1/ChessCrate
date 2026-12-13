// Browser compute boost & hardware capability helpers using standard Web APIs:
// - Screen Wake Lock API (keeps CPU clocks unthrottled & screen awake during reviews)
// - Web Locks API (signals active foreground compute to browser tab freezer/scheduler)
// - Prioritized Task Scheduling API (scheduler.postTask user-blocking dispatch)
// - Compute Pressure API (PressureObserver CPU thermal/load awareness when supported)
// - Cross-Origin Isolation / SharedArrayBuffer detection for pthread Stockfish WASM

export const ENGINE_PERF_MODE_KEY = 'openchesscoach.enginePerfMode';
export const ENGINE_PERF_MODE_EVENT = 'occ:engine-perf-mode';
export const ENGINE_MAX_WORKERS_KEY = 'openchesscoach.engineMaxWorkers';
export const ENGINE_WAKE_LOCK_KEY = 'openchesscoach.engineWakeLock';

export const ENGINE_PERF_MODES = Object.freeze(['balanced', 'turbo']);

export function normalizeEnginePerfMode(value) {
  return value === 'turbo' ? 'turbo' : 'balanced';
}

export function readEnginePerfMode() {
  try {
    return normalizeEnginePerfMode(globalThis.localStorage?.getItem(ENGINE_PERF_MODE_KEY));
  } catch (_error) {
    return 'balanced';
  }
}

export function saveEnginePerfMode(mode) {
  const normalized = normalizeEnginePerfMode(mode);
  try {
    globalThis.localStorage?.setItem(ENGINE_PERF_MODE_KEY, normalized);
  } catch (_error) {
    // Keep preference active in memory when storage is unavailable.
  }
  dispatchPerfChange();
  return normalized;
}

export function normalizeEngineMaxWorkers(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0; // 0 = Auto
  return Math.max(1, Math.min(16, Math.floor(parsed)));
}

export function readEngineMaxWorkers() {
  try {
    const raw = globalThis.localStorage?.getItem(ENGINE_MAX_WORKERS_KEY);
    if (raw === null || raw === undefined || raw === '') return 0;
    return normalizeEngineMaxWorkers(raw);
  } catch (_error) {
    return 0;
  }
}

export function saveEngineMaxWorkers(value) {
  const normalized = normalizeEngineMaxWorkers(value);
  try {
    globalThis.localStorage?.setItem(ENGINE_MAX_WORKERS_KEY, String(normalized));
  } catch (_error) {
    // Ignore storage failures.
  }
  dispatchPerfChange();
  return normalized;
}

export function readWakeLockBoostEnabled() {
  try {
    const raw = globalThis.localStorage?.getItem(ENGINE_WAKE_LOCK_KEY);
    if (raw === null || raw === undefined) return true;
    return raw !== 'false';
  } catch (_error) {
    return true;
  }
}

export function saveWakeLockBoostEnabled(enabled) {
  const normalized = Boolean(enabled);
  try {
    globalThis.localStorage?.setItem(ENGINE_WAKE_LOCK_KEY, normalized ? 'true' : 'false');
  } catch (_error) {
    // Ignore storage failures.
  }
  dispatchPerfChange();
  return normalized;
}

function dispatchPerfChange() {
  if (typeof globalThis.window?.dispatchEvent === 'function') {
    globalThis.window.dispatchEvent(new CustomEvent(ENGINE_PERF_MODE_EVENT, {
      detail: {
        perfMode: readEnginePerfMode(),
        maxWorkers: readEngineMaxWorkers(),
        wakeLockEnabled: readWakeLockBoostEnabled()
      }
    }));
  }
}

export function detectBrowserComputeCapabilities(env = globalThis) {
  const nav = env?.navigator || {};
  const cores = Math.max(1, Number(nav.hardwareConcurrency) || 4);
  const rawMem = Number(nav.deviceMemory);
  const memoryGb = Number.isFinite(rawMem) && rawMem > 0 ? rawMem : null;
  const crossOriginIsolated = Boolean(env?.crossOriginIsolated);
  const sharedArrayBuffer = typeof env?.SharedArrayBuffer === 'function';
  const atomics = typeof env?.Atomics === 'object' && env?.Atomics !== null;
  const threadedWasm = Boolean(crossOriginIsolated && sharedArrayBuffer && atomics);
  const wakeLockSupported = Boolean(nav?.wakeLock && typeof nav.wakeLock.request === 'function');
  const webLocksSupported = Boolean(nav?.locks && typeof nav.locks.request === 'function');
  const schedulerSupported = Boolean(env?.scheduler && typeof env.scheduler.postTask === 'function');
  const computePressureSupported = typeof env?.PressureObserver === 'function';
  return {
    cores,
    memoryGb,
    crossOriginIsolated,
    sharedArrayBuffer,
    threadedWasm,
    wakeLockSupported,
    webLocksSupported,
    schedulerSupported,
    computePressureSupported
  };
}

export function runHighPriorityTask(fn, { env = globalThis, signal } = {}) {
  if (env?.scheduler && typeof env.scheduler.postTask === 'function') {
    try {
      return env.scheduler.postTask(fn, { priority: 'user-blocking', ...(signal ? { signal } : {}) });
    } catch (_error) {
      // Fall through to standard microtask execution.
    }
  }
  return Promise.resolve().then(fn);
}

/**
 * Acquires real browser compute hints (Screen Wake Lock, Web Lock, optional
 * Compute Pressure observer) for the duration of an active game review so the
 * browser/OS does not throttle CPU workers or dim/freeze the tab mid-review.
 * Always resolves cleanly even if permissions or APIs are unavailable.
 */
export async function acquireReviewComputeBoost({
  enabled = true,
  signal = null,
  env = globalThis,
  onPressure = null
} = {}) {
  let released = false;
  let wakeLockSentinel = null;
  let releaseWebLock = null;
  let pressureObserver = null;
  let wakeLockActive = false;
  let webLockActive = false;
  let pressureState = null;

  const doc = env?.document;
  const nav = env?.navigator;

  const requestWakeLock = async () => {
    if (released || !enabled) return false;
    if (!nav?.wakeLock || typeof nav.wakeLock.request !== 'function') return false;
    if (doc && doc.visibilityState === 'hidden') return false;
    try {
      const sentinel = await nav.wakeLock.request('screen');
      if (released) {
        try { await sentinel?.release?.(); } catch (_err) { /* noop */ }
        return false;
      }
      wakeLockSentinel = sentinel;
      wakeLockActive = true;
      sentinel?.addEventListener?.('release', () => {
        if (wakeLockSentinel === sentinel) {
          wakeLockSentinel = null;
          wakeLockActive = false;
        }
      }, { once: true });
      return true;
    } catch (_error) {
      wakeLockActive = false;
      return false;
    }
  };

  const onVisibilityChange = () => {
    if (!released && enabled && doc?.visibilityState === 'visible' && !wakeLockSentinel) {
      void requestWakeLock();
    }
  };

  if (enabled) {
    await requestWakeLock();
    doc?.addEventListener?.('visibilitychange', onVisibilityChange);

    // Hold a shared Web Lock during review so Chromium's tab lifecycle manager
    // recognizes active foreground compute and avoids freezing/throttling workers.
    if (nav?.locks && typeof nav.locks.request === 'function') {
      try {
        await new Promise((resolveReady) => {
          let resolvedReady = false;
          const markReady = () => {
            if (!resolvedReady) {
              resolvedReady = true;
              resolveReady();
            }
          };
          void nav.locks.request('occ-stockfish-review', { mode: 'shared' }, () => new Promise((resolveHold) => {
            webLockActive = true;
            releaseWebLock = () => {
              webLockActive = false;
              resolveHold();
            };
            markReady();
            if (released) releaseWebLock();
          })).catch(() => {
            webLockActive = false;
            markReady();
          });
          setTimeout(markReady, 40);
        });
      } catch (_error) {
        webLockActive = false;
      }
    }

    // Optional Compute Pressure API observer (Chrome 125+); never blocks if unavailable.
    if (typeof env?.PressureObserver === 'function') {
      try {
        pressureObserver = new env.PressureObserver((records) => {
          const latest = Array.isArray(records) && records.length ? records[records.length - 1] : null;
          if (latest?.state) {
            pressureState = latest.state;
            if (typeof onPressure === 'function') {
              try { onPressure(latest.state); } catch (_err) { /* noop */ }
            }
          }
        });
        void Promise.resolve(pressureObserver.observe('cpu', { sampleInterval: 2000 })).catch(() => {});
      } catch (_error) {
        pressureObserver = null;
      }
    }
  }

  const release = async () => {
    if (released) return;
    released = true;
    doc?.removeEventListener?.('visibilitychange', onVisibilityChange);
    if (wakeLockSentinel) {
      const sentinel = wakeLockSentinel;
      wakeLockSentinel = null;
      wakeLockActive = false;
      try { await sentinel.release?.(); } catch (_error) { /* noop */ }
    }
    if (releaseWebLock) {
      const unlock = releaseWebLock;
      releaseWebLock = null;
      try { unlock(); } catch (_error) { /* noop */ }
    }
    if (pressureObserver) {
      const obs = pressureObserver;
      pressureObserver = null;
      try { obs.disconnect?.(); } catch (_error) { /* noop */ }
    }
  };

  if (signal) {
    if (signal.aborted) {
      await release();
    } else {
      signal.addEventListener('abort', () => { void release(); }, { once: true });
    }
  }

  return {
    get active() { return !released && (wakeLockActive || webLockActive); },
    get wakeLockActive() { return wakeLockActive; },
    get webLockActive() { return webLockActive; },
    get pressureState() { return pressureState; },
    release
  };
}
