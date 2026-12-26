import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGameInsights } from './review-insights.js';

function makeSampleReview() {
  const fens = [
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    'rnbqkbnr/pp1ppppp/2p5/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2',
    'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3',
    'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/2N5/PPP2PPP/R1BQKBNR b KQkq - 1 3',
    'rnbqkbnr/pp2pppp/2p5/8/3Pp3/2N5/PPP2PPP/R1BQKBNR w KQkq - 0 4',
    'rnbqkbnr/pp2pppp/2p5/8/3PN3/8/PPP2PPP/R1BQKBNR b KQkq - 0 4',
    'rn1qkbnr/pp2pppp/2p5/5b2/3PN3/8/PPP2PPP/R1BQKBNR w KQkq - 1 5',
    'rn1qkbnr/pp2pppp/2p5/5b2/3P4/6N1/PPP2PPP/R1BQKBNR b KQkq - 2 5'
  ];
  const pgn = `[White "1qschool1"]
[Black "relaxps"]
[Result "1-0"]
[WhiteElo "1320"]
[BlackElo "1310"]
[TimeControl "600+0"]

1. e4 {[%clk 0:09:56]} c6 {[%clk 0:09:57]} 2. d4 {[%clk 0:09:49]} d5 {[%clk 0:09:46]} 3. Nc3 {[%clk 0:09:38]} dxe4 {[%clk 0:09:20]} 4. Nxe4 {[%clk 0:09:10]} Bf5 {[%clk 0:08:20]} 5. Ng3 {[%clk 0:08:55]} Bg6 {[%clk 0:08:05]} 1-0`;

  const moves = [
    ['w', 'e4', 'e2e4', 'book', 20, 20, 0, 98],
    ['b', 'c6', 'c7c6', 'book', 20, 20, 0, 96],
    ['w', 'd4', 'd2d4', 'book', 20, 25, 0, 96],
    ['b', 'd5', 'd7d5', 'book', 25, 25, 0, 94],
    ['w', 'Nc3', 'b1c3', 'best', 25, 35, 0, 97],
    ['b', 'dxe4', 'd5e4', 'good', 35, 30, 0, 88],
    ['w', 'Nxe4', 'c3e4', 'best', 30, 50, 0, 99],
    ['b', 'Bf5', 'c8f5', 'blunder', 50, 320, 28, 22],
    ['w', 'Ng3', 'e4g3', 'great', 320, 340, 0, 98],
    ['b', 'Bg6', 'f5g6', 'good', 340, 340, 0, 82]
  ];

  return {
    pgn,
    headers: { White: '1qschool1', Black: 'relaxps', Result: '1-0', WhiteElo: '1320', BlackElo: '1310', TimeControl: '600+0' },
    summaries: { w: { accuracy: 88.4 }, b: { accuracy: 64.7 } },
    records: moves.map(([color, san, uci, type, beforeCp, afterCp, winDrop, accuracy], ply) => ({
      ply,
      moveNumber: Math.floor(ply / 2) + 1,
      color,
      san,
      uci,
      prevFen: fens[Math.min(ply, fens.length - 1)],
      fen: fens[Math.min(ply + 1, fens.length - 1)],
      classification: { type, beforeCp, afterCp, winDrop, accuracy }
    }))
  };
}

test('buildGameInsights computes principles, peer standing, accuracy curve, and mirrored clock bars', () => {
  const insights = buildGameInsights(makeSampleReview(), 'w');
  assert.equal(insights.peerBracket, '1300-1399');
  assert.ok(insights.winChance > 50 && insights.winChance <= 100);
  assert.equal(insights.principles.opening.length, 3);
  assert.equal(insights.principles.middlegame.length, 5);
  assert.equal(insights.whereYouStand.length, 4);
  assert.equal(insights.coachReview.rows.length, 5);
  assert.ok(insights.coachReview.whiteStamp.quality);
  assert.ok(insights.coachReview.blackStamp.quality);
  assert.ok(insights.gameClassifications.overall.grades.w?.type);
  assert.ok(insights.gameClassifications.opening.grades.w?.type);
  assert.ok(insights.gameClassifications.tactics.grades.b?.type);
  assert.equal(insights.accuracyChart.series.length, 5);
  assert.equal(insights.accuracyChart.series[3].bBlunder, true);
  assert.equal(insights.timeChart.hasClocks, true);
  assert.equal(insights.timeChart.series.length, 5);
  assert.equal(insights.timeChart.maxBlack.sec, 60);
});

test('buildGameInsights handles empty or clockless reviews safely', () => {
  const insights = buildGameInsights({ headers: {}, records: [] });
  assert.equal(insights.winChance, 50);
  assert.equal(insights.timeChart.hasClocks, false);
  assert.equal(insights.principles.opening.length, 3);
  assert.equal(insights.whereYouStand.length, 4);
});

test('P1-2 regression: null summary accuracy is treated as unknown, not as 0%', () => {
  const nullReview = makeSampleReview();
  nullReview.summaries = { w: { accuracy: null }, b: { accuracy: null } };
  const missingReview = makeSampleReview();
  delete missingReview.summaries;

  const withNull = buildGameInsights(nullReview, 'w');
  const withMissing = buildGameInsights(missingReview, 'w');
  const nullRow = withNull.whereYouStand.find((row) => row.id === 'accuracy');
  const missingRow = withMissing.whereYouStand.find((row) => row.id === 'accuracy');

  assert.deepEqual(nullRow, missingRow);
  assert.ok(nullRow.norm > 0, 'fallback move accuracy must be used instead of a coerced 0');
  assert.equal(withNull.coachVerdict, withMissing.coachVerdict);
});

test('P2-1 regression: partial clock comments disable the clock pillar and time chart', () => {
  const review = makeSampleReview();
  review.pgn = review.pgn.replace(' Bg6 {[%clk 0:08:05]}', ' Bg6');
  const insights = buildGameInsights(review, 'w');
  assert.equal(insights.timeChart.hasClocks, false);
  assert.equal(insights.timeChart.series.length, 0);
  const clockRow = insights.coachReview.rows.find((row) => row.id === 'clock');
  assert.equal(clockRow.w, null);
  assert.equal(clockRow.b, null);
});

test('P2-2 regression: phase fallback ply uses the full records index after filtering forced/opponent plies', () => {
  const records = [
    { color: 'w', san: 'e4', classification: { type: 'best', accuracy: 98, winDrop: 0 } }
  ];
  for (let index = 1; index < 20; index += 1) {
    records.push({
      color: index % 2 ? 'b' : 'w',
      san: 'Nf3',
      forced: true,
      classification: { type: 'forced', accuracy: 50, winDrop: 0 }
    });
  }
  records.push({ color: 'w', san: 'Qh5', classification: { type: 'best', accuracy: 30, winDrop: 0 } });

  const insights = buildGameInsights({ headers: {}, records }, 'w');
  const opening = insights.coachReview.rows.find((row) => row.id === 'opening');
  // Full index 0 -> moveNumber fallback 1 (opening, accuracy 98). The forced
  // plies and the white move at full index 20 must not be treated as opening
  // moves just because they are adjacent in the filtered own-move list.
  // Buggy filtered-index fallback averaged 98 and 30 into 64 -> 'good', delta -5.
  assert.equal(opening.w.quality, 'best', 'only the move at full index 0 belongs to the opening');
  assert.equal(opening.w.delta, Math.round((98 - 74) * 0.45));
});
