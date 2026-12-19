import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MISTAKE_DRILL_HANDOFF_KEY,
  analysisPositionPath,
  clearMistakeDrillHandoff,
  filterCoursesByEco,
  filterRowsByEco,
  openingsPath,
  openingWeaknessPath,
  passThresholdMessage,
  readMistakeDrillHandoff,
  reviewGamePath,
  sparringPositionPath,
  trainingDrillPath,
  writeMistakeDrillHandoff
} from './drill-handoffs.js';

test('route helpers build encoded query handoffs without empty fields', () => {
  assert.equal(analysisPositionPath({ fen: '8/8 w - - 0 1', opening: 'Sicilian Defence', ply: 12 }), '/analysis?fen=8%2F8+w+-+-+0+1&opening=Sicilian+Defence&ply=12');
  assert.equal(openingsPath({ eco: 'B20' }), '/openings?eco=B20');
  assert.equal(openingWeaknessPath({ eco: 'B20', opening: 'Sicilian' }), '/opening-weakness?eco=B20&opening=Sicilian');
  assert.equal(reviewGamePath('game key', 4), '/review?game=game+key&ply=4');
  assert.equal(sparringPositionPath('fen'), '/sparring?fen=fen');
  assert.equal(trainingDrillPath({ theme: 'fork', fen: 'abc' }), '/training?theme=fork&fen=abc');
  assert.equal(reviewGamePath('', ''), '/review');
});

test('Eco filters match rows and courses while preserving order', () => {
  const rows = [
    { eco: 'B20', opening: 'Sicilian Defence' },
    { eco: 'C50', opening: 'Italian Game' }
  ];
  assert.deepEqual(filterRowsByEco(rows, 'b20').map((row) => row.eco), ['B20']);
  assert.deepEqual(filterRowsByEco(rows, 'italian').map((row) => row.eco), ['C50']);
  assert.equal(filterRowsByEco(rows, '').length, 2);
  const courses = [
    { eco: 'B20', name: 'Sicilian', variation: 'Open' },
    { eco: 'C50', name: 'Italian', variation: 'Giuoco Piano' }
  ];
  assert.deepEqual(filterCoursesByEco(courses, 'C5').map((course) => course.eco), ['C50']);
  assert.equal(filterCoursesByEco(courses, 'B20').length, 1);
});

test('mistake-drill handoff round-trips and clears safely without browser storage', () => {
  const store = new Map();
  const fakeWindow = {
    sessionStorage: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => { store.set(key, String(value)); },
      removeItem: (key) => { store.delete(key); }
    }
  };
  const previous = globalThis.window;
  globalThis.window = fakeWindow;
  try {
    assert.equal(writeMistakeDrillHandoff({ fen: '8/8 w - - 0 1', title: 'Test' }), true);
    assert.ok(store.has(MISTAKE_DRILL_HANDOFF_KEY));
    const read = readMistakeDrillHandoff();
    assert.equal(read.fen, '8/8 w - - 0 1');
    assert.equal(read.title, 'Test');
    clearMistakeDrillHandoff();
    assert.equal(readMistakeDrillHandoff(), null);
    assert.equal(writeMistakeDrillHandoff({ title: 'missing fen' }), false);
  } finally {
    globalThis.window = previous;
  }
});

test('sync status copy stays plain and counts one new game correctly', () => {
  assert.equal(passThresholdMessage(4, false, 0), 'Added 4 new games');
  assert.equal(passThresholdMessage(1, false, 0), 'Added 1 new game');
  assert.equal(passThresholdMessage(0, true, 0), 'Already up to date');
  assert.equal(passThresholdMessage(0, false, 1), 'Could not finish syncing every account. Try again.');
});
