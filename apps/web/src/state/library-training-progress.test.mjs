import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRAINING_DEFAULTS,
  TRAINING_PROGRESS_KEY,
  readTrainingProgress,
  saveTrainingProgress
} from './library.js';

function withLocalStorage(impl, run) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: impl, configurable: true, writable: true });
  try {
    return run();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
}

const storeWith = (raw) => ({
  getItem: (key) => (key === TRAINING_PROGRESS_KEY ? raw : null),
  setItem: () => {}
});

test('P2-4 regression: malformed or non-object stored training progress falls back to fresh defaults', () => {
  const emptyDefaults = { ...TRAINING_DEFAULTS, solved: {}, solveTimes: [], daily: {} };
  for (const raw of ['{not json', 'null', '[]', '"text"', '42']) {
    const progress = withLocalStorage(storeWith(raw), () => readTrainingProgress());
    assert.deepEqual(progress, emptyDefaults, `stored value ${raw} must normalize to defaults`);
  }
  const fresh = withLocalStorage(storeWith(null), () => readTrainingProgress());
  assert.deepEqual(fresh, emptyDefaults);
  // Callers must not share (and mutate) a single defaults object.
  fresh.solved.example = true;
  assert.deepEqual(withLocalStorage(storeWith(null), () => readTrainingProgress()).solved, {});
});

test('P2-4 regression: wrong field types are normalized instead of crashing pages', () => {
  const raw = JSON.stringify({
    rating: 'not-a-number',
    attempts: -3,
    correct: null,
    solved: [1, 2],
    solveTimes: [{ seconds: 'x' }, { seconds: '12', puzzleId: 'p1' }, null],
    daily: 'nope',
    woodpeckerCycle: 0,
    woodpeckerCyclesCompleted: -2,
    woodpeckerComplete: 'yes'
  });
  const progress = withLocalStorage(storeWith(raw), () => readTrainingProgress());
  assert.equal(progress.rating, 1500);
  assert.equal(progress.attempts, 0);
  assert.equal(progress.correct, 0);
  assert.deepEqual(progress.solved, {});
  assert.deepEqual(progress.solveTimes, [{ seconds: 12, puzzleId: 'p1' }]);
  assert.deepEqual(progress.daily, {});
  assert.equal(progress.woodpeckerCycle, 1);
  assert.equal(progress.woodpeckerCyclesCompleted, 0);
  assert.equal(progress.woodpeckerComplete, false);

  const validRaw = JSON.stringify({
    rating: 1620,
    attempts: 12.9,
    correct: 9.7,
    solved: { a: true, b: false, c: 1 },
    solveTimes: [{ seconds: 3.5 }],
    daily: { '2026-12-26': { attempts: 2 } },
    woodpeckerCycle: 3.8,
    woodpeckerCyclesCompleted: 2.2,
    woodpeckerComplete: true
  });
  const valid = withLocalStorage(storeWith(validRaw), () => readTrainingProgress());
  assert.equal(valid.rating, 1620);
  assert.equal(valid.attempts, 12);
  assert.equal(valid.correct, 9);
  assert.deepEqual(valid.solved, { a: true, c: true });
  assert.deepEqual(valid.solveTimes, [{ seconds: 3.5 }]);
  assert.deepEqual(valid.daily, { '2026-12-26': { attempts: 2 } });
  assert.equal(valid.woodpeckerCycle, 3);
  assert.equal(valid.woodpeckerCyclesCompleted, 2);
  assert.equal(valid.woodpeckerComplete, true);
});

test('P2-4 regression: saveTrainingProgress swallows storage failures', () => {
  const throwing = {
    getItem: () => null,
    setItem: () => { throw new Error('QuotaExceededError'); }
  };
  assert.doesNotThrow(() => withLocalStorage(throwing, () => saveTrainingProgress({ rating: 1500 })));
});
