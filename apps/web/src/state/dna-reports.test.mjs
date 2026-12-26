import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOpeningsReport,
  buildBlundersReport,
  buildTacticsReport,
  buildTacticsReportAsync,
  buildConversionReport,
  buildClockReport,
  buildAllDnaReports,
  peerBracketForElo
} from './dna-reports.js';

function makeSampleReviewedGame({
  id = 1,
  white = 'alice',
  black = 'opponent1',
  result = '1-0',
  opening = 'Caro-Kann Defense',
  timeControl = '600+0',
  date = '2026.11.20',
  whiteElo = '1450',
  blackElo = '1440',
  blunderAt = 12
} = {}) {
  const pgn = `[Event "Rapid"]
[White "${white}"]
[Black "${black}"]
[Result "${result}"]
[WhiteElo "${whiteElo}"]
[BlackElo "${blackElo}"]
[TimeControl "${timeControl}"]
[Opening "${opening}"]
[Date "${date}"]

1. e4 {[%clk 0:09:56]} c6 {[%clk 0:09:57]} 2. d4 {[%clk 0:09:50]} d5 {[%clk 0:09:51]} 3. Nc3 {[%clk 0:09:42]} dxe4 {[%clk 0:09:40]} 4. Nxe4 {[%clk 0:09:33]} Bf5 {[%clk 0:09:28]} 5. Ng3 {[%clk 0:09:18]} Bg6 {[%clk 0:09:10]} 6. Nf3 {[%clk 0:08:55]} Nd7 {[%clk 0:08:48]} 7. h4 {[%clk 0:08:25]} h6 {[%clk 0:08:20]} 8. Bd3 {[%clk 0:07:50]} Bxd3 {[%clk 0:07:40]} 9. Qxd3 {[%clk 0:07:20]} e6 {[%clk 0:07:10]} 10. Bf4 {[%clk 0:06:35]} Ngf6 {[%clk 0:06:20]} 11. O-O-O {[%clk 0:05:45]} Be7 {[%clk 0:05:30]} 12. Kb1 {[%clk 0:04:10]} O-O {[%clk 0:04:05]} 13. Ne4 {[%clk 0:00:48]} Nxe4 {[%clk 0:03:50]} 14. Qxe4 {[%clk 0:00:32]} Nf6 {[%clk 0:03:35]} ${result}`;

  const fens = [
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    'rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
    'rnbqkbnr/pp1ppppp/2p5/8/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2',
    'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3',
    'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/2N5/PPP2PPP/R1BQKBNR b KQkq - 1 3',
    'rnbqkbnr/pp2pppp/2p5/8/3Pp3/2N5/PPP2PPP/R1BQKBNR w KQkq - 0 4',
    'rnbqkbnr/pp2pppp/2p5/8/3PN3/8/PPP2PPP/R1BQKBNR b KQkq - 0 4'
  ];

  const moves = [
    ['w', 'e4', 'e2e4', 'book', 20, 20, 0, 96],
    ['b', 'c6', 'c7c6', 'book', 20, 20, 0, 96],
    ['w', 'd4', 'd2d4', 'book', 20, 25, 0, 97],
    ['b', 'd5', 'd7d5', 'book', 25, 25, 0, 96],
    ['w', 'Nc3', 'b1c3', 'book', 25, 30, 0, 95],
    ['b', 'dxe4', 'd5e4', 'book', 30, 30, 0, 95],
    ['w', 'Nxe4', 'c3e4', 'best', 30, 45, 0, 99],
    ['b', 'Bf5', 'c8f5', 'best', 45, 45, 0, 98],
    ['w', 'Ng3', 'e4g3', 'good', 120, 110, 1, 90],
    ['b', 'Bg6', 'f5g6', 'good', 110, 110, 0, 92],
    ['w', 'Nf3', 'g1f3', 'great', 260, 280, 0, 99],
    ['b', 'Nd7', 'b8d7', 'mistake', 280, 420, 14, 62],
    ['w', 'h4', 'h2h4', blunderAt === 12 ? 'blunder' : 'best', 420, blunderAt === 12 ? -150 : 450, blunderAt === 12 ? 42 : 0, blunderAt === 12 ? 25 : 98],
    ['b', 'h6', 'h7h6', 'best', -150, -140, 0, 95]
  ];

  const records = moves.map(([color, san, uci, type, beforeCp, afterCp, winDrop, accuracy], ply) => ({
    ply,
    moveNumber: Math.floor(ply / 2) + 1,
    color,
    san,
    uci,
    prevFen: fens[Math.min(ply, fens.length - 1)],
    fen: fens[Math.min(ply + 1, fens.length - 1)],
    classification: {
      type,
      beforeCp,
      afterCp,
      winDrop,
      loss: winDrop / 100,
      accuracy,
      bestMoveUci: uci
    }
  }));

  return {
    id,
    title: `${white} vs ${black}`,
    username: white,
    userColor: 'w',
    review: {
      pgn,
      headers: {
        White: white,
        Black: black,
        Result: result,
        WhiteElo: whiteElo,
        BlackElo: blackElo,
        TimeControl: timeControl,
        Opening: opening,
        Date: date
      },
      records,
      summaries: { w: { accuracy: 86.4 }, b: { accuracy: 79.1 } }
    }
  };
}

test('peerBracketForElo maps ratings into exact calibrated 100-Elo bands across the full range', () => {
  assert.equal(peerBracketForElo(1450).label, '1400-1499');
  assert.equal(peerBracketForElo(1221).label, '1200-1299');

  const expected = [
    [0, '400-499', 400, 499],
    [399, '400-499', 400, 499],
    [400, '400-499', 400, 499],
    [499, '400-499', 400, 499],
    [500, '500-599', 500, 599],
    [600, '600-699', 600, 699],
    [700, '700-799', 700, 799],
    [800, '800-899', 800, 899],
    [900, '900-999', 900, 999],
    [1000, '1000-1099', 1000, 1099],
    [1100, '1100-1199', 1100, 1199],
    [1200, '1200-1299', 1200, 1299],
    [1300, '1300-1399', 1300, 1399],
    [1400, '1400-1499', 1400, 1499],
    [1500, '1500-1599', 1500, 1599],
    [1600, '1600-1699', 1600, 1699],
    [1700, '1700-1799', 1700, 1799],
    [1800, '1800-1899', 1800, 1899],
    [1900, '1900-1999', 1900, 1999],
    [2000, '2000-2099', 2000, 2099],
    [2100, '2100-2199', 2100, 2199],
    [2200, '2200-2299', 2200, 2299],
    [2300, '2300-2399', 2300, 2399],
    [2399, '2300-2399', 2300, 2399],
    [2400, '2400+', 2400, 3600],
    [2600, '2400+', 2400, 3600],
    [9999, '2400+', 2400, 3600]
  ];
  for (const [elo, label, low, high] of expected) {
    const band = peerBracketForElo(elo);
    assert.equal(band.label, label, `Elo ${elo} label`);
    assert.equal(band.low, low, `Elo ${elo} low`);
    assert.equal(band.high, high, `Elo ${elo} high`);
    assert.ok(band.tier >= 0 && band.tier <= 1, `Elo ${elo} tier in range`);
  }
  assert.equal(peerBracketForElo(Number.NaN).label, '1200-1299');
  assert.equal(peerBracketForElo().label, '1200-1299');
});

test('buildOpeningsReport aggregates opening tables, exit status, and top weapon', () => {
  const games = [
    makeSampleReviewedGame({ id: 1, result: '1-0', opening: 'Caro-Kann Defense', date: '2026.11.10' }),
    makeSampleReviewedGame({ id: 2, result: '0-1', opening: 'Caro-Kann Defense', date: '2026.11.15' }),
    makeSampleReviewedGame({ id: 3, result: '1-0', opening: 'London System', date: '2026.11.20' })
  ];
  const report = buildOpeningsReport(games, { baselineElo: 1450, pillars: [{ id: 'opening', elo: 1510, eloDelta: 24 }] });
  assert.equal(report.elo, 1510);
  assert.equal(report.peerBracket, '1400-1499');
  assert.equal(report.whiteOpenings.length, 2);
  assert.equal(report.weapon.name, 'Caro-Kann Defense');
  assert.equal(report.weapon.games, 2);
  assert.equal(report.weapon.winPct, 50);
  assert.equal(report.exitStatus.total, 3);
});

test('buildBlundersReport categorizes game tiles, blunder causes, phases, and worst moves', () => {
  const games = [
    makeSampleReviewedGame({ id: 1, blunderAt: 12 }),
    makeSampleReviewedGame({ id: 2, blunderAt: -1 })
  ];
  const report = buildBlundersReport(games, { baselineElo: 1450, pillars: [{ id: 'blunders', elo: 1380, eloDelta: -15 }] });
  assert.equal(report.elo, 1380);
  assert.equal(report.gameTiles.length, 2);
  assert.equal(report.causes.length, 5);
  assert.equal(report.phases.length, 3);
  assert.ok(report.worstMoves.length >= 1);
  assert.equal(report.worstMoves[0].winDrop, 42);
});

test('buildTacticsReport and buildConversionReport and buildClockReport produce complete structures', () => {
  const games = [
    makeSampleReviewedGame({ id: 1, result: '1-0', blunderAt: 12 }),
    makeSampleReviewedGame({ id: 2, result: '0-1', blunderAt: 12 })
  ];
  const profile = {
    baselineElo: 1450,
    pillars: [
      { id: 'opening', elo: 1500, eloDelta: 10 },
      { id: 'blunders', elo: 1390, eloDelta: -10 },
      { id: 'tactics', elo: 1480, eloDelta: 20 },
      { id: 'conversion', elo: 1420, eloDelta: 5 },
      { id: 'clock', elo: 1360, eloDelta: -18 }
    ]
  };
  const all = buildAllDnaReports(games, profile);

  assert.equal(all.tactics.motifs.length, 5);
  assert.equal(all.tactics.hanging.length, 4);
  assert.equal(all.tactics.mateDepth.length, 3);
  assert.ok(Array.isArray(all.tactics.collection));
  // These fixtures contain a Great move but no exact Brilliant moves, so the
  // Brilliant bucket stays honestly empty instead of backfilling Great.
  assert.equal(all.tactics.collection.filter((e) => e.category === 'brilliant').length, 0);
  assert.equal(all.tactics.collection.some((e) => e.motifType === 'Great'), false);

  assert.equal(all.conversion.aheadBuckets.length, 3);
  assert.equal(all.conversion.behindBuckets.length, 3);
  assert.ok(all.conversion.boards.thrownPositions.length >= 1);

  assert.equal(all.clock.gamesWithClocks, 2);
  assert.equal(all.clock.moveTimeCurve.length, 45);
  assert.equal(all.clock.phaseDistribution.length, 3);
  assert.ok(all.clock.timeTrouble.gamesInTimeTroublePct > 0);
});

test('all five report builders handle empty library safely', () => {
  const all = buildAllDnaReports([], { baselineElo: 1200, pillars: [] });
  assert.equal(all.opening.gamesCount, 0);
  assert.equal(all.blunders.worstMoves.length, 0);
  assert.equal(all.tactics.collection.length, 0);
  assert.equal(all.conversion.aheadBuckets.length, 3);
  assert.equal(all.clock.moveTimeCurve.length, 45);
});

test('buildTacticsReport guards malformed FENs, non-finite evals, and bounds collection size across many games', () => {
  const badGame = makeSampleReviewedGame({ id: 'bad-1', blunderAt: 12 });
  badGame.review.records.push(
    {
      ply: 99,
      moveNumber: 50,
      color: 'w',
      san: 'INVALID',
      uci: 'z9z9',
      prevFen: 'not-a-valid-fen',
      fen: 'also-invalid',
      classification: { type: 'blunder', beforeCp: Number.NaN, afterCp: Number.POSITIVE_INFINITY, winDrop: 50, bestMoveUci: 'a1z9' }
    },
    {
      ply: 100,
      moveNumber: 50,
      color: 'b',
      san: 'Qxh7#',
      uci: 'd8h4',
      prevFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
      classification: { type: 'blunder', beforeCp: Infinity, afterCp: -Infinity, winDrop: 40, bestMoveUci: 'e2e4' }
    },
    null
  );

  const games = [badGame];
  for (let i = 0; i < 69; i += 1) {
    games.push(makeSampleReviewedGame({ id: `many-${i}`, blunderAt: 12 }));
  }

  const start = Date.now();
  const report = buildTacticsReport(games, { baselineElo: 1450, pillars: [{ id: 'tactics', elo: 1480, eloDelta: 12 }] });
  const elapsedMs = Date.now() - start;

  assert.ok(Array.isArray(report.collection));
  assert.ok(report.collection.length <= 240, `Expected <= 240 tactics items, got ${report.collection.length}`);
  const counts = {};
  for (const entry of report.collection) {
    counts[entry.category] = (counts[entry.category] || 0) + 1;
    assert.ok(typeof entry.prevFen === 'string' && entry.prevFen.split(/\s+/)[0].split('/').length === 8);
  }
  for (const [cat, count] of Object.entries(counts)) {
    assert.ok(count <= 60, `Expected <= 60 items in ${cat}, got ${count}`);
  }
  assert.ok(Number.isFinite(report.elo));
  assert.ok(elapsedMs < 5000, `buildTacticsReport took too long: ${elapsedMs}ms`);
});

test('buildTacticsReportAsync matches sync report, reports progress, and respects AbortSignal', async () => {
  const games = [
    makeSampleReviewedGame({ id: 'async-1', result: '1-0', blunderAt: 12 }),
    makeSampleReviewedGame({ id: 'async-2', result: '0-1', blunderAt: 12 }),
    makeSampleReviewedGame({ id: 'async-3', result: '1-0', blunderAt: -1 })
  ];
  const profile = { baselineElo: 1450, pillars: [{ id: 'tactics', elo: 1480, eloDelta: 12 }] };
  const syncReport = buildTacticsReport(games, profile);

  const progressEvents = [];
  const asyncReport = await buildTacticsReportAsync(games, profile, {
    chunkBudgetMs: 0,
    onProgress: (p) => progressEvents.push(p)
  });

  assert.equal(asyncReport.collection.length, syncReport.collection.length);
  assert.deepEqual(asyncReport.motifs, syncReport.motifs);
  assert.deepEqual(asyncReport.hanging, syncReport.hanging);
  assert.deepEqual(asyncReport.mateDepth, syncReport.mateDepth);
  assert.ok(progressEvents.length >= 1);
  assert.equal(progressEvents[progressEvents.length - 1].done, 3);

  const controller = new AbortController();
  controller.abort();
  const aborted = await buildTacticsReportAsync(games, profile, { signal: controller.signal });
  assert.equal(aborted, null);
});

test('buildTacticsReport Brilliant tab contains only exact brilliant moves (never great, best, or forced)', () => {
  // Baseline fixture has a "great" move at ply 10 and zero "brilliant" moves.
  const baseline = buildTacticsReport(
    [makeSampleReviewedGame({ id: 'brill-1', blunderAt: 12 })],
    { baselineElo: 1450, pillars: [{ id: 'tactics', elo: 1480, eloDelta: 12 }] }
  );
  assert.equal(baseline.collection.filter((e) => e.category === 'brilliant').length, 0);
  assert.equal(baseline.collection.some((e) => e.motifType === 'Great' || e.motifType === 'Forced'), false);

  const brilliantGame = makeSampleReviewedGame({ id: 'brill-2', blunderAt: 12 });
  brilliantGame.review.records[10].classification.type = 'brilliant';
  const report = buildTacticsReport(
    [brilliantGame],
    { baselineElo: 1450, pillars: [{ id: 'tactics', elo: 1480, eloDelta: 12 }] }
  );
  const brilliant = report.collection.filter((e) => e.category === 'brilliant');
  assert.equal(brilliant.length, 1);
  assert.equal(brilliant[0].gameId, 'brill-2');
  assert.equal(brilliant[0].ply, 10);
  assert.equal(brilliant[0].motifType, 'Brilliant');
  assert.equal(brilliant[0].result, 'found');

  // A "great" move stays out, and a forced brilliant ply is excluded entirely.
  const greatPlusForced = makeSampleReviewedGame({ id: 'brill-3', blunderAt: 12 });
  greatPlusForced.review.records[10].classification.type = 'great';
  greatPlusForced.review.records[8].classification.type = 'brilliant';
  greatPlusForced.review.records[8].isForced = true;
  const excluded = buildTacticsReport(
    [greatPlusForced],
    { baselineElo: 1450, pillars: [{ id: 'tactics', elo: 1480, eloDelta: 12 }] }
  );
  assert.equal(excluded.collection.filter((e) => e.category === 'brilliant').length, 0);
  for (const entry of excluded.collection) {
    assert.notEqual(entry.motifType, 'Great');
    assert.notEqual(entry.motifType, 'Forced');
    assert.notEqual(entry.ply, 8);
  }
});

test('buildTacticsReport dedupes by (gameId, ply) per bucket and category counts match collection arrays', () => {
  const game = makeSampleReviewedGame({ id: 'dup-1', blunderAt: 12 });
  game.review.records[10].classification.type = 'brilliant';
  const profile = { baselineElo: 1450, pillars: [{ id: 'tactics', elo: 1480, eloDelta: 12 }] };
  const single = buildTacticsReport([game], profile);
  const duplicated = buildTacticsReport([game, game, { ...game, review: { ...game.review } }], profile);

  assert.equal(duplicated.collection.length, single.collection.length);
  const allKeys = duplicated.collection.map((e) => `${e.gameId}:${e.ply}:${e.category}`);
  assert.equal(new Set(allKeys).size, allKeys.length);

  for (const tab of ['brilliant', 'tactics', 'hanging', 'mates']) {
    for (const side of ['player', 'allowed']) {
      const items = duplicated.collection.filter(
        (e) => e.category === tab && (side === 'allowed' ? e.side === 'allowed' : e.side !== 'allowed')
      );
      const keys = items.map((e) => `${e.gameId}:${e.ply}`);
      assert.equal(new Set(keys).size, keys.length, `${tab}/${side} must be unique by (gameId, ply)`);
    }
  }
  // Every stored entry carries the identity used by the UI counter.
  for (const entry of duplicated.collection) {
    assert.ok(entry.gameId !== undefined && entry.gameId !== null);
    assert.ok(Number.isInteger(entry.ply));
  }
});

test('forced plies are excluded from blunder worst moves, conversion boards, and clock blunders', () => {
  const normalGame = makeSampleReviewedGame({ id: 'forced-a', blunderAt: 12 });
  const forcedGame = makeSampleReviewedGame({ id: 'forced-b', blunderAt: 12 });
  forcedGame.review.records[12].isForced = true;
  const profile = { baselineElo: 1450, pillars: [] };

  const normalBlunders = buildBlundersReport([normalGame], profile);
  const forcedBlunders = buildBlundersReport([forcedGame], profile);
  assert.ok(normalBlunders.worstMoves.some((m) => m.ply === 12));
  assert.equal(forcedBlunders.worstMoves.some((m) => m.ply === 12), false);
  assert.ok(forcedBlunders.worstMoves.every((m) => Number.isInteger(m.ply) && m.gameId !== undefined));

  const normalConversion = buildConversionReport([normalGame], profile);
  const forcedConversion = buildConversionReport([forcedGame], profile);
  assert.ok(normalConversion.boards.thrownPositions.some((b) => b.ply === 12));
  assert.equal(forcedConversion.boards.thrownPositions.some((b) => b.ply === 12), false);

  const normalClock = buildClockReport([normalGame], profile);
  const forcedClock = buildClockReport([forcedGame], profile);
  const normalMove7 = normalClock.moveTimeCurve.find((p) => p.move === 7);
  const forcedMove7 = forcedClock.moveTimeCurve.find((p) => p.move === 7);
  assert.ok(normalMove7 && forcedMove7);
  // The forced blunder no longer feeds the clock accuracy bucket or time-trouble blunders.
  assert.ok(normalMove7.accuracy !== null);
  assert.equal(forcedMove7.accuracy, null);
  assert.ok(forcedClock.timeTrouble.timeTroubleBlundersPerGame <= normalClock.timeTrouble.timeTroubleBlundersPerGame);
});
