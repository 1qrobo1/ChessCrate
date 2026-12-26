'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { Chess } = require('chess.js');

const {
  classifyMove,
  classifyMoveWithProfile,
  isForcedMove,
  lichessGameAccuracy,
  shouldRecheckMove,
  summarizeCplAccuracy
} = require('../src/index.js');

// White Ka1 is in check from Rb1; the black pawn on b3 covers a2, so Kxb1 is
// the sole legal move (a recapture out of check).
const SOLE_RECAPTURE_BEFORE = '4k3/8/8/8/8/1p6/8/Kr6 w - - 0 1';
const SOLE_RECAPTURE_AFTER = '4k3/8/8/8/8/1p6/8/1K6 b - - 0 1';

function soleLegalRecord() {
  return {
    color: 'w',
    uci: 'a1b1',
    san: 'Kxb1',
    prevFen: SOLE_RECAPTURE_BEFORE,
    fen: SOLE_RECAPTURE_AFTER,
    captured: 'r',
    classification: { type: 'best', baseType: 'best' }
  };
}

test('position fixture has exactly one legal move: the recapture out of check', () => {
  const chess = new Chess(SOLE_RECAPTURE_BEFORE);
  const moves = chess.moves({ verbose: true });
  assert.equal(moves.length, 1);
  assert.equal(moves[0].san, 'Kxb1');
});

test('sole legal recapture classifies as forced, never best or brilliant', () => {
  const record = soleLegalRecord();
  const before = {
    rawCp: -500,
    bestMoveUci: 'a1b1',
    alternatives: [{ bestMoveUci: 'a1b1', rawCp: -500 }, { bestMoveUci: 'a1a2', rawCp: -500 }]
  };
  const after = { rawCp: -600, bestMoveUci: 'e8f7' };

  const defaultResult = classifyMove(record, 0, [record], before, after);
  assert.equal(defaultResult.type, 'forced');

  const chesscomResult = classifyMoveWithProfile(record, 0, [record], before, after, 'chesscom');
  assert.equal(chesscomResult.type, 'forced');
  assert.notEqual(chesscomResult.type, 'best');
  assert.notEqual(chesscomResult.type, 'brilliant');
  assert.equal(chesscomResult.baseType, 'forced');

  // Error-tier profiles still surface the neutral forced tier.
  for (const profile of ['lichess', 'wintrchess']) {
    assert.equal(classifyMoveWithProfile(record, 0, [record], before, after, profile).type, 'forced');
  }

  // Even a stale/different cached top move cannot turn a forced ply into a choice.
  const staleBefore = { rawCp: -100, bestMoveUci: 'h8h2', alternatives: [] };
  assert.equal(classifyMoveWithProfile(record, 0, [record], staleBefore, after, 'chesscom').type, 'forced');
});

test('isForcedMove recognizes derived flags and rejects normal multi-legal moves', () => {
  assert.equal(isForcedMove(soleLegalRecord()), true);
  assert.equal(isForcedMove({ ...soleLegalRecord(), classification: { type: 'best' }, forcedMoveDerived: true }), true);
  assert.equal(isForcedMove({ ...soleLegalRecord(), classification: { type: 'best' }, engineBefore: { forcedMoveDerived: true } }), true);
  assert.equal(isForcedMove({ prevFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', classification: { type: 'best' } }), false);
  assert.equal(isForcedMove(null), false);
});

function nonForcedSequence() {
  return [
    { color: 'w', classification: { type: 'best', beforeCp: 20, afterCp: 30, cplAccuracy: 96 } },
    { color: 'b', classification: { type: 'good', beforeCp: 30, afterCp: 10, cplAccuracy: 88 } },
    { color: 'w', classification: { type: 'mistake', beforeCp: 10, afterCp: -150, cplAccuracy: 45 } },
    { color: 'b', classification: { type: 'best', beforeCp: -150, afterCp: -140, cplAccuracy: 92 } },
    { color: 'w', classification: { type: 'best', beforeCp: -140, afterCp: -130, cplAccuracy: 91 } }
  ];
}

function forcedPly(color = 'b') {
  return {
    color,
    san: 'Kg1',
    uci: 'h1g1',
    prevFen: '6kr/1b6/8/8/8/6p1/8/7K w - - 0 1',
    fen: '6kr/1b6/8/8/8/6p1/8/6K1 b - - 1 1',
    forcedMoveDerived: true,
    classification: { type: 'forced', baseType: 'forced', beforeCp: -999, afterCp: -400, centipawnLoss: 599, cplAccuracy: 1 }
  };
}

test('adding or removing forced plies leaves Accuracy and ACPL unchanged', () => {
  const base = nonForcedSequence();
  const withForced = [
    base[0], base[1], forcedPly('w'), base[2], base[3], forcedPly('b'), base[4]
  ];

  for (const color of ['w', 'b']) {
    assert.equal(lichessGameAccuracy(withForced, color), lichessGameAccuracy(base, color), `lichess accuracy ${color}`);
  }

  const baseCplMoves = base.map((record) => ({ ...record.classification }));
  const forcedCplMoves = withForced.map((record) => ({ ...record.classification }));
  assert.equal(summarizeCplAccuracy(forcedCplMoves), summarizeCplAccuracy(baseCplMoves));
});

test('forced classifications are never rechecked or flagged as review errors', () => {
  assert.equal(shouldRecheckMove({ type: 'forced', loss: 0.2, centipawnLoss: 500 }), false);
  assert.equal(shouldRecheckMove({ type: 'best', baseType: 'forced', loss: 0.2, centipawnLoss: 500 }), false);
  assert.equal(shouldRecheckMove({ type: 'mistake', loss: 0.06, centipawnLoss: 200 }), true);
});
