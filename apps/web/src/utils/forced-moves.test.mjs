import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MobileEngineRow } from '../components/mobile-engine-summary.js';

import {
  buildGameClassificationSummary,
  deriveKeyMoments,
  gradeOverallGameForSide,
  gradePhaseForSide,
  isTacticalRecord,
  phaseGrades
} from './review-metrics.js';
import { buildSideGameSummary, computeGameQuality } from '../state/game-rating.js';
import { shouldShowForcedSummaryRow } from '../components/review-presentation.js';
import { generateCoachFeedback } from './coach-feedback.js';
import {
  buildClassifierFailurePayload,
  gradeOptionsFor,
  missedBrilliantBlockReason,
  whyNotBrilliantLine
} from './classifier-feedback.js';

const MID_FEN = 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5';
const END_FEN = '8/8/8/4k3/8/8/4K3/8 w - - 0 40';

function plainRecord(overrides = {}) {
  return {
    color: 'w',
    san: 'd3',
    uci: 'd2d3',
    moveNumber: 3,
    ply: 4,
    fen: MID_FEN,
    classification: {
      type: 'best',
      baseType: 'best',
      winDrop: 1.5,
      accuracy: 94,
      beforeCp: 30,
      afterCp: 25,
      centipawnLoss: 5
    },
    ...overrides
  };
}

function forcedRecord(overrides = {}) {
  return {
    color: 'w',
    san: 'Kxb1',
    uci: 'a1b1',
    moveNumber: 6,
    ply: 10,
    prevFen: '4k3/8/8/8/8/1p6/8/Kr6 w - - 0 1',
    fen: '4k3/8/8/8/8/1p6/8/1K6 b - - 0 1',
    forcedMoveDerived: true,
    classification: {
      type: 'forced',
      baseType: 'forced',
      winDrop: 45,
      accuracy: 12,
      beforeCp: -500,
      afterCp: -900,
      centipawnLoss: 400
    },
    ...overrides
  };
}

function gradedSequence() {
  return [
    plainRecord({ ply: 0, moveNumber: 1, color: 'w', classification: { type: 'book', baseType: 'book', winDrop: 0, accuracy: 97, centipawnLoss: 0 }, fen: MID_FEN }),
    plainRecord({ ply: 1, moveNumber: 1, color: 'b', fen: MID_FEN }),
    plainRecord({ ply: 2, moveNumber: 2, color: 'w', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R b KQkq - 0 5' }),
    plainRecord({ ply: 3, moveNumber: 2, color: 'b', fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 5' }),
    plainRecord({
      ply: 4,
      moveNumber: 3,
      color: 'w',
      san: 'Qh5',
      classification: { type: 'mistake', baseType: 'mistake', winDrop: 18, accuracy: 55, beforeCp: 20, afterCp: -160, centipawnLoss: 180 },
      fen: END_FEN
    }),
    plainRecord({ ply: 5, moveNumber: 3, color: 'b', san: 'Kf6', fen: END_FEN })
  ];
}

test('phase grades ignore forced plies and their win-drop/classification', () => {
  const base = gradedSequence();
  const phase = { start: 0, end: base.length };
  const baseGrade = gradePhaseForSide(base, phase, 'w');
  assert.ok(baseGrade);

  const withForced = [...base, forcedRecord()];
  const forcedGrade = gradePhaseForSide(withForced, { start: 0, end: withForced.length }, 'w');
  assert.ok(forcedGrade);
  assert.deepEqual(forcedGrade, baseGrade);
});

test('overall grade and game classification summary ignore forced plies', () => {
  const base = gradedSequence();
  const withForced = [...base, forcedRecord()];

  const baseOverall = gradeOverallGameForSide({ summaries: {} }, base, 'w');
  const forcedOverall = gradeOverallGameForSide({ summaries: {} }, withForced, 'w');
  assert.ok(baseOverall);
  assert.deepEqual(forcedOverall, baseOverall);

  const baseSummary = buildGameClassificationSummary({}, base);
  const forcedSummary = buildGameClassificationSummary({}, withForced);
  assert.deepEqual(forcedSummary.overall, baseSummary.overall);
  assert.deepEqual(forcedSummary.tactics, baseSummary.tactics);
});

test('Game Rating and Game Quality are invariant when forced plies are added', () => {
  const baseRecords = gradedSequence();
  const withForcedRecords = [...baseRecords, forcedRecord()];
  const review = (records) => ({ records, headers: { Result: '1-0' }, summaries: {} });

  const base = buildSideGameSummary(review(baseRecords), 'w');
  const withForced = buildSideGameSummary(review(withForcedRecords), 'w');
  assert.ok(base && withForced);
  assert.equal(withForced.accuracy, base.accuracy);
  assert.equal(withForced.acpl, base.acpl);
  assert.equal(withForced.nonBookMoves, base.nonBookMoves);
  assert.equal(withForced.rating, base.rating);
  assert.deepEqual(withForced.quality, base.quality);
  assert.equal(withForced.blunders, base.blunders);
  assert.equal(withForced.mistakes, base.mistakes);

  // Adding a forced count to the Classification mix cannot improve Game Quality.
  const counts = { best: 3, good: 1, book: 1 };
  const qualityWithForced = computeGameQuality({ ...counts, forced: 5 }, {
    nonBookMoves: 4,
    accuracy: 86
  });
  assert.deepEqual(qualityWithForced, computeGameQuality(counts, { nonBookMoves: 4, accuracy: 86 }));
});

test('forced plies are excluded from key moments, tactics and phase split boundaries', () => {
  const base = gradedSequence();
  const forced = forcedRecord();
  const baseMoments = deriveKeyMoments(base);
  const forcedMoments = deriveKeyMoments([...base, forced]);
  assert.ok(baseMoments.every((moment) => moment.type !== 'forced'));
  assert.ok(forcedMoments.every((moment) => moment.type !== 'forced'));
  assert.equal(forcedMoments.length, baseMoments.length);

  assert.equal(isTacticalRecord(forced), false);
  assert.equal(isTacticalRecord(plainRecord({ san: 'Qh5', classification: { type: 'mistake', winDrop: 18 } })), true);

  const phases = phaseGrades([...base, forced]);
  assert.equal(phases.opening.grades.w.moveCount, phaseGrades(base).opening.grades.w.moveCount);
});

test('summary visibility helper hides Forced at 0/0 and shows it when either side has a forced move', () => {
  assert.equal(shouldShowForcedSummaryRow({ w: { forced: 0 }, b: { forced: 0 } }), false);
  assert.equal(shouldShowForcedSummaryRow({ w: {}, b: {} }), false);
  assert.equal(shouldShowForcedSummaryRow({}), false);
  assert.equal(shouldShowForcedSummaryRow({ w: { forced: 1 }, b: { forced: 0 } }), true);
  assert.equal(shouldShowForcedSummaryRow({ w: { forced: 0 }, b: { forced: 2 } }), true);
  assert.equal(shouldShowForcedSummaryRow({ forced: 0 }, { forced: 0 }), false);
  assert.equal(shouldShowForcedSummaryRow({ forced: 1 }, { forced: 0 }), true);
});

test('coach commentary uses deterministic only-legal-move copy with no alternative prompt', () => {
  const record = {
    color: 'w',
    san: 'Kxb1',
    uci: 'a1b1',
    ply: 9,
    moveNumber: 5,
    prevFen: '4k3/8/8/8/8/1p6/8/Kr6 w - - 0 1',
    fen: '4k3/8/8/8/8/1p6/8/1K6 b - - 0 1',
    captured: 'r',
    classification: {
      type: 'forced',
      baseType: 'forced',
      bestMoveUci: 'h8h2',
      bestMove: 'Rh2',
      beforeCp: -500,
      afterCp: -900
    },
    engineBefore: { bestMoveUci: 'h8h2', bestMove: 'Rh2', rawCp: -500 },
    engineAfter: { bestMoveUci: 'e8f7', rawCp: -900 }
  };
  const feedback = generateCoachFeedback(record, { bestSan: 'Rh2' });
  assert.equal(feedback.motif, 'forced');
  assert.equal(feedback.badge, 'Only Legal Move');
  assert.equal(feedback.headline, 'Kxb1 was your only legal move.');
  assert.match(feedback.followup, /^Forced moves don't affect accuracy, Game Rating, or Game Quality\.$/);
  assert.match(feedback.summary, /only legal move/i);
  assert.doesNotMatch(feedback.summary, /best move was|engine|alternative|better|instead|missed/i);

  const noSan = generateCoachFeedback({ ...record, san: '', classification: { type: 'forced' }, prevFen: '', fen: '' }, {});
  assert.equal(noSan.headline, 'This was your only legal move.');
  assert.doesNotMatch(noSan.summary, /best move was|alternative/i);
});

test('classifier feedback treats forced as having no alternative to choose', () => {
  const record = {
    san: 'Kxb1',
    color: 'w',
    classification: {
      type: 'forced',
      baseType: 'forced',
      beforeCp: -500,
      afterCp: -900,
      centipawnLoss: 400,
      bestMoveUci: 'a1b1'
    },
    engineBefore: { bestMoveUci: 'a1b1', rawCp: -500 },
    engineAfter: { bestMoveUci: 'e8f7', rawCp: -900 }
  };
  assert.equal(missedBrilliantBlockReason(record), 'Only legal move — there was no alternative to choose');
  assert.deepEqual(gradeOptionsFor(record).map((option) => option.id), ['explanation-off']);
  assert.match(whyNotBrilliantLine(record), /only legal move/i);
  assert.equal(buildClassifierFailurePayload({ record, expectedGrade: 'missed-brilliant' }), null);
  assert.equal(buildClassifierFailurePayload({ record, expectedGrade: 'wrong-blunder' }), null);
  assert.ok(buildClassifierFailurePayload({ record, expectedGrade: 'explanation-off' }));
});

test('mobile forced-ply detail renders zero "Best" label or button', () => {
  const record = forcedRecord({ classification: { type: 'forced', baseType: 'forced', bestMoveUci: 'a1b1', bestMove: 'Kxb1', winDrop: 0, accuracy: 100, beforeCp: -500, afterCp: -500, centipawnLoss: 0 } });
  const html = renderToStaticMarkup(createElement(MobileEngineRow, {
    selectedRecord: record,
    selectedType: 'forced',
    isProgressiveMove: false,
    bestArrow: false,
    mobileBestSan: 'Kxb1',
    threatBadge: '',
    // Even if a forced record still carries a best-move UCI, the button must stay hidden.
    canShowBest: true,
    keyMomentsCount: 1,
    recordsCount: 6,
    retryableSelected: false,
    nextMistake: -1
  }));
  assert.match(html, /data-testid="analysis-mobile-engine"/);
  assert.match(html, /Only legal move/);
  assert.doesNotMatch(html, /\bBest\b/);
  assert.doesNotMatch(html, /mobile-best-toggle/);
  assert.doesNotMatch(html, /Kxb1/);
});

test('mobile non-forced detail still shows Best label and toggle', () => {
  const record = plainRecord({ classification: { type: 'best', baseType: 'best', bestMoveUci: 'd2d3', bestMove: 'd3', winDrop: 0, accuracy: 95, beforeCp: 30, afterCp: 25, centipawnLoss: 5 } });
  const html = renderToStaticMarkup(createElement(MobileEngineRow, {
    selectedRecord: record,
    selectedType: 'best',
    isProgressiveMove: false,
    bestArrow: false,
    mobileBestSan: 'd3',
    threatBadge: '',
    canShowBest: true,
    keyMomentsCount: 1,
    recordsCount: 6,
    retryableSelected: false,
    nextMistake: -1
  }));
  assert.match(html, /<span>Best<\/span><strong>d3<\/strong>/);
  assert.match(html, /data-testid="mobile-best-toggle"/);
  assert.match(html, /<span>Best<\/span>/);
});
