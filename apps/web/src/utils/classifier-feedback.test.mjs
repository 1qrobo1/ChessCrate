import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLASSIFIER_FEEDBACK_COUNT_KEY,
  CLASSIFIER_FEEDBACK_SESSION_CAP,
  buildClassifierCopyText,
  buildClassifierFailurePayload,
  bumpClassifierReportCount,
  computeSignal,
  defaultExpectedGrade,
  evalToPawns,
  gradeOptionsFor,
  missedBrilliantBlockReason,
  readClassifierReportCount,
  whyNotBrilliantLine
} from './classifier-feedback.js';

// Benchmark game 0, 23. hxg6 (indirect sacrifice) — the exact production
// position from the Chessigma run.
const HGXG6_BEFORE = '2r3k1/pb1r2bp/1p3qp1/n2Pp1NP/2P2p2/1P1BB2Q/P4P2/2R1K1R1 w - - 0 23';
const HGXG6_AFTER = '2r3k1/pb1r2bp/1p3qP1/n2Pp2P/2P2p2/1P1BB2Q/P4P2/2R1K1R1 b - - 0 23';

function brilliantRecord() {
  return {
    // Internal review records use a 0-based ply index; the report sends 1-based.
    ply: 44,
    moveNumber: 23,
    color: 'w',
    san: 'hxg6',
    uci: 'g5g6',
    captured: 'p',
    prevFen: HGXG6_BEFORE,
    fen: HGXG6_AFTER,
    classification: {
      type: 'brilliant',
      baseType: 'best',
      beforeCp: 593,
      afterCp: 532,
      centipawnLoss: 0,
      bestMoveUci: 'g5g6'
    },
    engineBefore: { bestMoveUci: 'g5g6', rawCp: 593, pv: ['g5g6', 'f6g6', 'd5e6'] },
    engineAfter: { bestMoveUci: 'f6g6', rawCp: 532, pv: ['f6g6', 'h5g6'] }
  };
}

function bestRecord(overrides = {}) {
  return {
    ply: 21,
    moveNumber: 11,
    color: 'w',
    san: 'Qh3',
    uci: 'h1h3',
    prevFen: '4k3/8/8/8/6p1/8/7P/4K2Q w - - 0 1',
    fen: '4k3/8/8/8/6p1/7Q/7P/4K3 b - - 1 1',
    classification: {
      type: 'best',
      baseType: 'best',
      beforeCp: 100,
      afterCp: 80,
      centipawnLoss: 20,
      bestMoveUci: 'h1h3'
    },
    engineBefore: { bestMoveUci: 'h1h3', rawCp: 100, pv: ['h1h3'] },
    engineAfter: { bestMoveUci: 'g4h3', rawCp: 80, pv: ['g4h3'] },
    ...overrides
  };
}

function bookRecord() {
  return {
    ply: 1, moveNumber: 1, color: 'w', san: 'e4', uci: 'e2e4',
    prevFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    classification: { type: 'book', baseType: 'book', beforeCp: 20, afterCp: 20, centipawnLoss: 0 },
    engineBefore: { bestMoveUci: 'e2e4', rawCp: 20 },
    engineAfter: { bestMoveUci: 'e7e5', rawCp: 20 }
  };
}

function blunderRecord() {
  return {
    ply: 34, moveNumber: 17, color: 'b', san: 'Rxg2', uci: 'g4g2', captured: 'p',
    prevFen: '4k3/8/8/8/6r1/8/6P1/4K3 b - - 0 1',
    fen: '4k3/8/8/8/8/8/6r1/4K3 w - - 0 2',
    classification: { type: 'blunder', baseType: 'blunder', beforeCp: 150, afterCp: -90, centipawnLoss: 240 },
    engineBefore: { bestMoveUci: 'g4g2', rawCp: 150 },
    engineAfter: { bestMoveUci: 'e1f1', rawCp: -90 }
  };
}

test('gating: False Brilliant only on brilliant; Missed Brilliant only on best/great outside crushing positions', () => {
  const brilliant = brilliantRecord();
  assert.deepEqual(gradeOptionsFor(brilliant).map((o) => o.id), ['false-brilliant', 'wrong-blunder', 'explanation-off']);
  assert.equal(defaultExpectedGrade(brilliant), 'false-brilliant');

  const best = bestRecord();
  assert.deepEqual(gradeOptionsFor(best).map((o) => o.id), ['missed-brilliant', 'explanation-off']);
  assert.equal(defaultExpectedGrade(best), 'missed-brilliant');

  const great = bestRecord({ classification: { ...bestRecord().classification, type: 'great' } });
  assert.ok(gradeOptionsFor(great).some((o) => o.id === 'missed-brilliant'));

  // Forced (Only Legal Move) has no alternative to choose: only "Explanation feels off".
  const forced = bestRecord({ classification: { ...bestRecord().classification, type: 'forced' } });
  assert.deepEqual(gradeOptionsFor(forced).map((o) => o.id), ['explanation-off']);
  assert.equal(missedBrilliantBlockReason(forced), 'Only legal move — there was no alternative to choose');
  assert.match(whyNotBrilliantLine(forced), /only legal move/i);
  assert.equal(buildClassifierFailurePayload({ record: forced, expectedGrade: 'missed-brilliant' }), null);
  assert.equal(buildClassifierFailurePayload({ record: forced, expectedGrade: 'wrong-blunder' }), null);
  assert.ok(buildClassifierFailurePayload({ record: forced, expectedGrade: 'explanation-off' }));

  for (const type of ['book', 'inaccuracy', 'mistake', 'miss', 'blunder', 'excellent', 'good', 'only-move']) {
    const record = bestRecord({ classification: { ...bestRecord().classification, type } });
    const ids = gradeOptionsFor(record).map((o) => o.id);
    assert.ok(!ids.includes('missed-brilliant'), `${type} must never offer Missed Brilliant`);
    assert.ok(ids.includes('wrong-blunder'), `${type} always offers Wrong Blunder / Miss`);
    assert.ok(ids.includes('explanation-off'), `${type} always offers Explanation feels off`);
  }

  // Already-crushing position (|evalBefore| >= 8.0 pawns) never offers a
  // Missed Brilliant submission; it explains instead.
  const crushing = bestRecord({ classification: { ...bestRecord().classification, beforeCp: 920, afterCp: 900 } });
  assert.ok(!gradeOptionsFor(crushing).some((o) => o.id === 'missed-brilliant'));
  assert.equal(whyNotBrilliantLine(crushing), 'Position was already winning by +9.2');
  assert.equal(missedBrilliantBlockReason(crushing), 'Position was already winning by +9.2');
});

test('deterministic inline explanations: book, blunder, crushing, lost position', () => {
  assert.match(whyNotBrilliantLine(bookRecord()), /^Book move/);
  assert.equal(whyNotBrilliantLine(blunderRecord()), 'Drops 2.4 pawns after Rxg2');
  const lost = bestRecord({ classification: { ...bestRecord().classification, beforeCp: -840 } });
  assert.equal(whyNotBrilliantLine(lost), 'Position was already lost by 8.4');
  // No blocking reason for a normal best move.
  assert.equal(missedBrilliantBlockReason(bestRecord()), null);
});

test('signal: HIGH only for false-brilliant or plausible non-crushing missed-brilliant', () => {
  assert.equal(computeSignal(brilliantRecord(), 'false-brilliant'), 'HIGH');
  assert.equal(computeSignal(blunderRecord(), 'wrong-blunder'), 'LOW');
  assert.equal(computeSignal(bookRecord(), 'explanation-off'), 'LOW');

  // Qh3 hangs the queen in a quiet position, engine-best and near-best -> HIGH.
  const hanging = bestRecord();
  assert.equal(computeSignal(hanging, 'missed-brilliant'), 'HIGH');

  // Same move in an already-crushing position (|eval| 7.5 >= 7.0) -> LOW.
  const shaky = bestRecord({ classification: { ...bestRecord().classification, beforeCp: 750, afterCp: 740 } });
  assert.equal(computeSignal(shaky, 'missed-brilliant'), 'LOW');

  // Not engine-best and not near-best -> LOW.
  const offBest = bestRecord({
    uci: 'h1h2',
    classification: { ...bestRecord().classification, centipawnLoss: 120 }
  });
  assert.equal(computeSignal(offBest, 'missed-brilliant'), 'LOW');

  // No material offer / hanging piece -> LOW.
  const quiet = bestRecord({
    san: 'Kd2',
    uci: 'e1d2',
    prevFen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1',
    fen: '4k3/8/8/8/8/8/3K4/8 b - - 1 1',
    classification: { ...bestRecord().classification, bestMoveUci: 'e1d2' },
    engineBefore: { bestMoveUci: 'e1d2', rawCp: 100 }
  });
  assert.equal(computeSignal(quiet, 'missed-brilliant'), 'LOW');
});

test('eval perspective: mover-relative pawns', () => {
  const black = { color: 'b', classification: { beforeCp: -150, afterCp: 40 } };
  assert.equal(evalToPawns(black, 'before'), 1.5);
  assert.equal(evalToPawns(black, 'after'), -0.4);
});

test('payload has the exact classifier-failure fields and auto-attached regression data', () => {
  const record = brilliantRecord();
  const payload = buildClassifierFailurePayload({
    record,
    index: 44,
    expectedGrade: 'false-brilliant',
    note: 'This was just a recapture.',
    pgn: '[Event "Test"]\n\n1. e4 *',
    explanation: 'Pure flair: hxg6 offers up the pawn.',
    route: '/review',
    viewport: '1440x900'
  });
  assert.deepEqual(Object.keys(payload), [
    'type', 'signal', 'ply', 'moveSan', 'fenBefore', 'pgn', 'assignedGrade', 'expectedGrade',
    'evalBefore', 'evalAfter', 'bestMove', 'sacrificeDetected', 'pv', 'explanation', 'note', 'route', 'viewport'
  ]);
  assert.equal(payload.type, 'classifier-failure');
  assert.equal(payload.signal, 'HIGH');
  assert.equal(payload.ply, 45);
  assert.equal(payload.moveSan, 'hxg6');
  assert.equal(payload.fenBefore, HGXG6_BEFORE);
  assert.equal(payload.assignedGrade, 'brilliant');
  assert.equal(payload.expectedGrade, 'false-brilliant');
  assert.equal(payload.evalBefore, 5.93);
  assert.equal(payload.evalAfter, 5.32);
  assert.equal(payload.bestMove, 'g5g6');
  assert.equal(payload.sacrificeDetected, true);
  assert.deepEqual(payload.pv, ['g5g6', 'f6g6', 'd5e6']);
  assert.equal(payload.explanation, 'Pure flair: hxg6 offers up the pawn.');
  assert.equal(payload.note, 'This was just a recapture.');
  assert.equal(payload.route, '/review');
  assert.equal(payload.viewport, '1440x900');

  const missed = buildClassifierFailurePayload({ record: bestRecord(), index: 20, expectedGrade: 'missed-brilliant', route: '/immersive-review' });
  assert.equal(missed.signal, 'HIGH');
  assert.equal(missed.assignedGrade, 'best');
  assert.equal(missed.sacrificeDetected, true);
  assert.equal(missed.route, '/immersive-review');

  // Blocked reports never build a payload.
  assert.equal(buildClassifierFailurePayload({ record: blunderRecord(), expectedGrade: 'missed-brilliant' }), null);
  assert.equal(buildClassifierFailurePayload({ record: bookRecord(), expectedGrade: 'missed-brilliant' }), null);
  assert.equal(buildClassifierFailurePayload({
    record: bestRecord({ classification: { ...bestRecord().classification, beforeCp: 920, afterCp: 900 } }),
    expectedGrade: 'missed-brilliant'
  }), null);
  assert.equal(buildClassifierFailurePayload({ record: bestRecord(), expectedGrade: 'false-brilliant' }), null);
  assert.equal(buildClassifierFailurePayload({ record: brilliantRecord(), expectedGrade: 'not-a-grade' }), null);

  const copy = buildClassifierCopyText(payload);
  assert.match(copy, /ChessCrate classifier report/);
  assert.match(copy, /"type": "classifier-failure"/);
  assert.match(copy, /"moveSan": "hxg6"/);
});

test('session cap is a light 3-report counter backed by sessionStorage', () => {
  assert.equal(CLASSIFIER_FEEDBACK_SESSION_CAP, 3);
  const map = new Map();
  const storage = {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); }
  };
  assert.equal(readClassifierReportCount(storage), 0);
  assert.equal(bumpClassifierReportCount(storage), 1);
  assert.equal(bumpClassifierReportCount(storage), 2);
  assert.equal(bumpClassifierReportCount(storage), 3);
  assert.equal(readClassifierReportCount(storage), 3);
  assert.equal(map.get(CLASSIFIER_FEEDBACK_COUNT_KEY), '3');
  // Broken storage never throws and falls back to zero.
  const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
  assert.equal(readClassifierReportCount(broken), 0);
  assert.equal(bumpClassifierReportCount(broken), 1);
});

test('session cap still holds in memory when browser sessionStorage throws', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  const broken = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('denied'); }
  };
  Object.defineProperty(globalThis, 'sessionStorage', { value: broken, configurable: true });
  try {
    assert.equal(bumpClassifierReportCount(), 1);
    assert.equal(bumpClassifierReportCount(), 2);
    assert.equal(bumpClassifierReportCount(), 3);
    assert.equal(readClassifierReportCount(), 3);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'sessionStorage', descriptor);
    else delete globalThis.sessionStorage;
  }
});
