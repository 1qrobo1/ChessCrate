import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShareFilename,
  canNativeShareFiles,
  clampEvalSparkline,
  exportShareCard,
  normalizeChessDnaCardData,
  normalizeGameReviewCardData,
  normalizeMoveSpotlightCardData,
  normalizeTrainingMilestoneCardData,
  parseFenGrid
} from './share-cards.js';

function createFakeCanvas(blob = new Blob(['png-bytes'], { type: 'image/png' }), { asyncDelay = false } = {}) {
  let resolveBlob;
  const pending = asyncDelay
    ? new Promise((resolve) => { resolveBlob = resolve; })
    : null;
  const canvas = {
    convertToBlob: () => (asyncDelay ? pending : Promise.resolve(blob))
  };
  return { canvas, resolveBlob: () => resolveBlob?.(blob) };
}

test('buildShareFilename sanitizes type and formats date', () => {
  const dt = new Date(2026, 2, 5); // March 5, 2026
  assert.equal(buildShareFilename('Game Review!', dt), 'chesscrate-game-review-2026-03-05.png');
  assert.equal(buildShareFilename('___', dt), 'chesscrate-card-2026-03-05.png');
});

test('clampEvalSparkline clamps extremes and drops non-finite points', () => {
  const out = clampEvalSparkline([0, 400, 1200, -1600, NaN, null, undefined, 'bad', 200], 800);
  assert.deepEqual(out, [0, 0.5, 1, -1, 0.25]);
  assert.deepEqual(clampEvalSparkline(null), []);
});

test('parseFenGrid parses standard starting position and black turn', () => {
  const start = parseFenGrid('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  assert.equal(start.valid, true);
  assert.equal(start.turn, 'w');
  assert.equal(start.grid.length, 8);
  assert.deepEqual(start.grid[0][0], { color: 'b', type: 'r' });
  assert.deepEqual(start.grid[0][4], { color: 'b', type: 'k' });
  assert.deepEqual(start.grid[7][3], { color: 'w', type: 'q' });
  assert.equal(start.grid[4][4], null);

  const blackTurn = parseFenGrid('8/8/8/8/8/8/4K3/4k3 b - - 0 1');
  assert.equal(blackTurn.valid, true);
  assert.equal(blackTurn.turn, 'b');
  assert.deepEqual(blackTurn.grid[6][4], { color: 'w', type: 'k' });
  assert.deepEqual(blackTurn.grid[7][4], { color: 'b', type: 'k' });

  const invalid = parseFenGrid('not-a-valid-fen');
  assert.equal(invalid.valid, false);
  assert.equal(invalid.grid.length, 8);
});

test('normalizeGameReviewCardData prettifies draws, clamps counts, and guards ratings', () => {
  const data = normalizeGameReviewCardData({
    white: 'Alice',
    black: 'Bob',
    whiteRating: '1500',
    blackRating: 'bad',
    result: '1/2-1/2',
    opening: 'Caro-Kann Defense',
    eco: 'B12',
    whiteAccuracy: 91.4,
    blackAccuracy: null,
    counts: { brilliant: 2, blunder: -3, mistake: 1.7 },
    evalCurve: [50, 9999, NaN, -9999]
  });
  assert.equal(data.result, '½-½');
  assert.equal(data.whiteRating, 1500);
  assert.equal(data.blackRating, null);
  assert.equal(data.counts.brilliant, 2);
  assert.equal(data.counts.blunder, 0);
  assert.equal(data.counts.mistake, 2);
  assert.deepEqual(data.evalCurve, [0.0625, 1, -1]);
});

test('normalizeMoveSpotlightCardData derives from/to from UCI and formats mate evals', () => {
  const data = normalizeMoveSpotlightCardData({
    uci: 'e2e4',
    san: 'e4',
    classification: 'brilliant',
    beforeCp: 120,
    mateAfter: -3,
    moveNumber: 12,
    color: 'w'
  });
  assert.equal(data.from, 'e2');
  assert.equal(data.to, 'e4');
  assert.equal(data.symbol, '!!');
  assert.equal(data.badgeLabel, 'Brilliant');
  assert.equal(data.evalBefore, '+1.2');
  assert.equal(data.evalAfter, '-M3');
});

test('normalizeChessDnaCardData caps to 5 pillars and clamps scores', () => {
  const data = normalizeChessDnaCardData({
    playerName: 'Tester',
    estimatedElo: 1420.6,
    gamesAnalyzed: 42,
    pillars: Array.from({ length: 7 }, (_, i) => ({
      id: `p${i}`,
      displayLabel: `Pillar ${i}`,
      score: i === 0 ? 150 : i === 1 ? -10 : 60,
      elo: 1300 + i * 20
    }))
  });
  assert.equal(data.pillars.length, 5);
  assert.equal(data.pillars[0].score, 100);
  assert.equal(data.pillars[1].score, 0);
  assert.equal(data.pillars[2].score, 60);
});

test('normalizeTrainingMilestoneCardData preserves syzygyVerified flag', () => {
  const data = normalizeTrainingMilestoneCardData({
    kind: 'endgame',
    title: 'Lucena Position',
    primaryStatLabel: 'Moves',
    primaryStatValue: '14',
    syzygyVerified: true
  });
  assert.equal(data.kind, 'endgame');
  assert.equal(data.syzygyVerified, true);
  assert.equal(data.primaryStatValue, '14');
});

test('exportShareCard passes a Promise directly to ClipboardItem synchronously (Safari-safe)', async () => {
  const { canvas, resolveBlob } = createFakeCanvas(new Blob(['png'], { type: 'image/png' }), { asyncDelay: true });
  let capturedItemData = null;
  let writeCalledBeforeResolve = false;

  class MockClipboardItem {
    constructor(data) {
      capturedItemData = data;
    }
  }

  let writeResolve;
  const nav = {
    clipboard: {
      write: (items) => {
        writeCalledBeforeResolve = true;
        assert.equal(items.length, 1);
        return new Promise((resolve) => { writeResolve = resolve; });
      }
    }
  };

  const promise = exportShareCard(
    { canvas, filename: 'test.png', caption: 'hi' },
    { mode: 'copy', nav, ClipboardItemCtor: MockClipboardItem }
  );

  // Immediately after invocation (zero await inside exportShareCard before write):
  assert.equal(writeCalledBeforeResolve, true, 'clipboard.write must run synchronously before awaiting blob');
  assert.ok(capturedItemData && capturedItemData['image/png'] instanceof Promise, 'ClipboardItem must receive a Promise<Blob>');

  resolveBlob();
  writeResolve();
  const result = await promise;
  assert.deepEqual(result, { ok: true, method: 'clipboard', status: 'Copied' });
});

test('canNativeShareFiles detects Web Share file support safely', () => {
  assert.equal(canNativeShareFiles(null), false);
  assert.equal(canNativeShareFiles({ canShare: () => true, share: async () => {} }), true);
  assert.equal(canNativeShareFiles({ canShare: () => { throw new Error('nope'); }, share: async () => {} }), false);
});

test('exportShareCard uses native Web Share when supported and handles AbortError', async () => {
  const { canvas } = createFakeCanvas();
  let sharedPayload = null;
  const nav = {
    canShare: ({ files }) => Array.isArray(files) && files.length === 1,
    share: async (payload) => { sharedPayload = payload; }
  };

  const result = await exportShareCard(
    { canvas, filename: 'review.png', caption: 'My Game' },
    { mode: 'auto', nav }
  );
  assert.deepEqual(result, { ok: true, method: 'share', status: 'Shared' });
  assert.equal(sharedPayload.text, 'My Game');
  assert.equal(sharedPayload.files[0].name, 'review.png');

  const abortNav = {
    canShare: () => true,
    share: async () => {
      const err = new Error('cancelled');
      err.name = 'AbortError';
      throw err;
    }
  };
  const aborted = await exportShareCard({ canvas, filename: 'review.png' }, { mode: 'share', nav: abortNav });
  assert.deepEqual(aborted, { ok: false, method: 'share', status: 'Cancelled' });
});

test('exportShareCard falls back to PNG download and revokes object URL', async () => {
  const { canvas } = createFakeCanvas();
  const events = [];
  const fakeLink = {
    href: '',
    download: '',
    click: () => events.push(`click:${fakeLink.download}`),
    remove: () => events.push('remove')
  };
  const doc = {
    createElement: () => fakeLink,
    body: { appendChild: () => events.push('append') }
  };
  const urlApi = {
    createObjectURL: () => { events.push('createURL'); return 'blob:fake-url'; },
    revokeObjectURL: (u) => events.push(`revoke:${u}`)
  };

  const result = await exportShareCard(
    { canvas, filename: 'chesscrate-dna-2026-03-05.png' },
    { mode: 'copy', nav: {}, doc, urlApi }
  );
  assert.deepEqual(result, { ok: true, method: 'download', status: 'Saved PNG' });
  assert.deepEqual(events, [
    'createURL',
    'append',
    'click:chesscrate-dna-2026-03-05.png',
    'remove',
    'revoke:blob:fake-url'
  ]);
});
