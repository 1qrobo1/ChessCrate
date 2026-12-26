import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import eloBenchmarks from '../data/elo-benchmarks.json' with { type: 'json' };
import {
  BENCHMARK_CENTERS,
  GAME_RATING_MAX,
  GAME_RATING_MIN,
  GAME_RATING_STEP,
  GAME_RATING_WEIGHTS,
  SMOOTHED_CURVES,
  anchorWeightForGame,
  benchmarkBracketCenter,
  buildSideGameSummary,
  computeGameQuality,
  computeGameRating,
  eloForMetricValue,
  empiricalRatingFromMetrics,
  normalizeSideMetrics,
  parseKnownRating,
  poolAdjacentViolators,
  resolveReviewRating,
  smoothedMetricAtElo
} from './game-rating.js';

const WEB_SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readWebSource = (relativePath) => readFileSync(path.join(WEB_SRC, relativePath), 'utf8');
function sliceBetween(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start + startMarker.length);
  assert.ok(start >= 0 && end > start, `expected ${startMarker} ... ${endMarker}`);
  return source.slice(start, end);
}

const stats = (accuracy, acpl, blunders, mistakes) => ({
  accuracy,
  acpl,
  blundersPerGame: blunders,
  mistakesPerGame: mistakes
});

function isNonDecreasing(values) {
  for (let index = 1; index < values.length; index += 1) {
    assert.ok(values[index] >= values[index - 1] - 1e-9, `expected non-decreasing at ${index}: ${values[index - 1]} -> ${values[index]}`);
  }
}

function isNonIncreasing(values) {
  for (let index = 1; index < values.length; index += 1) {
    assert.ok(values[index] <= values[index - 1] + 1e-9, `expected non-increasing at ${index}: ${values[index - 1]} -> ${values[index]}`);
  }
}

const BENCHMARK_KEYS = Array.isArray(eloBenchmarks.meta?.bracketKeys)
  ? eloBenchmarks.meta.bracketKeys
  : Object.keys(eloBenchmarks.brackets || {});
const EXPECTED_BENCHMARK_CENTERS = BENCHMARK_KEYS.flatMap((key) => {
  const bracket = eloBenchmarks.brackets?.[key];
  const center = benchmarkBracketCenter(bracket);
  return center === null ? [] : [center];
});

test('game-rating: benchmark brackets and smoothed curves are monotone', () => {
  assert.ok([11, 21].includes(BENCHMARK_KEYS.length));
  assert.deepEqual([...BENCHMARK_CENTERS], EXPECTED_BENCHMARK_CENTERS);
  assert.equal(BENCHMARK_CENTERS.length, BENCHMARK_KEYS.length);
  assert.ok(BENCHMARK_CENTERS[0] === 450 || BENCHMARK_CENTERS[0] === 500);
  assert.equal(BENCHMARK_CENTERS[BENCHMARK_CENTERS.length - 1], 2550);
  // Both 100-point and legacy 200-point inclusive bands resolve correctly.
  assert.equal(benchmarkBracketCenter({ min: 400, max: 499 }), 450);
  assert.equal(benchmarkBracketCenter({ min: 2300, max: 2399 }), 2350);
  assert.equal(benchmarkBracketCenter({ min: 400, max: 599 }), 500);
  assert.equal(benchmarkBracketCenter({ min: 2400, max: 3600 }), 2550);
  assert.equal(benchmarkBracketCenter({ min: 'nope', max: 599 }), null);

  for (const key of Object.keys(GAME_RATING_WEIGHTS)) {
    assert.equal(SMOOTHED_CURVES[key].length, BENCHMARK_CENTERS.length, `${key} curve is aligned with bracket centers`);
  }
  isNonDecreasing(SMOOTHED_CURVES.accuracy);
  isNonIncreasing(SMOOTHED_CURVES.acpl);
  isNonIncreasing(SMOOTHED_CURVES.blundersPerGame);
  isNonIncreasing(SMOOTHED_CURVES.mistakesPerGame);

  // Smoothed curves stay monotone between bracket centers too.
  const grid = [];
  for (let elo = 400; elo <= 2700; elo += 25) grid.push(elo);
  isNonDecreasing(grid.map((elo) => smoothedMetricAtElo('accuracy', elo)));
  isNonIncreasing(grid.map((elo) => smoothedMetricAtElo('acpl', elo)));
  isNonIncreasing(grid.map((elo) => smoothedMetricAtElo('blundersPerGame', elo)));
  isNonIncreasing(grid.map((elo) => smoothedMetricAtElo('mistakesPerGame', elo)));
  assert.equal(smoothedMetricAtElo('accuracy', 100), SMOOTHED_CURVES.accuracy[0]);
  assert.equal(smoothedMetricAtElo('accuracy', 5000), SMOOTHED_CURVES.accuracy[SMOOTHED_CURVES.accuracy.length - 1]);
  assert.equal(smoothedMetricAtElo('unknown', 1500), null);
});

test('game-rating: PAV smoothing keeps accuracy and ACPL monotone across raw inversions', () => {
  const accuracy = BENCHMARK_CENTERS.map((elo) => smoothedMetricAtElo('accuracy', elo));
  const acpl = BENCHMARK_CENTERS.map((elo) => smoothedMetricAtElo('acpl', elo));
  isNonDecreasing(accuracy);
  isNonIncreasing(acpl);
  isNonIncreasing(SMOOTHED_CURVES.blundersPerGame);
  isNonIncreasing(SMOOTHED_CURVES.mistakesPerGame);

  // Each smoothed value is an isotonic fit of the raw bracket means, so the
  // inversion-prone midpoint ranges stay ordered regardless of band width.
  const mid = Math.floor(BENCHMARK_CENTERS.length / 2);
  const window = BENCHMARK_CENTERS.slice(Math.max(0, mid - 2), Math.min(BENCHMARK_CENTERS.length, mid + 3));
  isNonDecreasing(window.map((elo) => smoothedMetricAtElo('accuracy', elo)));
  isNonIncreasing(window.map((elo) => smoothedMetricAtElo('acpl', elo)));
  for (let index = 1; index < window.length; index += 1) {
    assert.ok(eloForMetricValue('accuracy', smoothedMetricAtElo('accuracy', window[index])) >= BENCHMARK_CENTERS[0] - 1e-6);
  }

  // Generic PAV check: [5, 3, 4] pools the first two points to 4.
  assert.deepEqual(poolAdjacentViolators([5, 3, 4], null, true), [4, 4, 4]);
  assert.deepEqual(poolAdjacentViolators([5, 3, 4], null, false), [5, 3.5, 3.5]);
});

test('game-rating: metric inversion is monotone and clamps to the benchmark range', () => {
  const accuracies = [55, 65, 70, 75, 77, 80, 82, 85, 88, 95];
  isNonDecreasing(accuracies.map((value) => eloForMetricValue('accuracy', value)));

  const acpls = [20, 40, 50, 65, 80, 90, 110, 140, 200];
  isNonIncreasing(acpls.map((value) => eloForMetricValue('acpl', value)));

  const blunders = [0, 0.3, 0.5, 0.7, 0.85, 1.0, 1.5, 3];
  isNonIncreasing(blunders.map((value) => eloForMetricValue('blundersPerGame', value)));

  const mistakes = [0, 0.5, 1.0, 1.5, 2.0, 3.0];
  isNonIncreasing(mistakes.map((value) => eloForMetricValue('mistakesPerGame', value)));

  assert.equal(eloForMetricValue('accuracy', -10), BENCHMARK_CENTERS[0]);
  assert.equal(eloForMetricValue('accuracy', 100), BENCHMARK_CENTERS[BENCHMARK_CENTERS.length - 1]);
  assert.equal(eloForMetricValue('acpl', 0), BENCHMARK_CENTERS[BENCHMARK_CENTERS.length - 1]);
  assert.equal(eloForMetricValue('acpl', 9999), BENCHMARK_CENTERS[0]);
  assert.equal(eloForMetricValue('accuracy', NaN), null);
  assert.equal(eloForMetricValue('nope', 80), null);

  // A value on a pooled plateau maps to the middle of the plateau's Elo span.
  // Locate the first pooled run in the current calibration so this stays
  // correct as the benchmark data is recalibrated.
  const accuracyCurve = SMOOTHED_CURVES.accuracy;
  let plateauStart = -1;
  let plateauEnd = -1;
  for (let index = 0; index < accuracyCurve.length - 1; index += 1) {
    if (Math.abs(accuracyCurve[index + 1] - accuracyCurve[index]) > 1e-9) continue;
    plateauStart = index;
    plateauEnd = index + 1;
    while (
      plateauEnd + 1 < accuracyCurve.length
      && Math.abs(accuracyCurve[plateauEnd + 1] - accuracyCurve[plateauStart]) <= 1e-9
    ) plateauEnd += 1;
    break;
  }
  assert.ok(plateauStart >= 0, 'calibrated accuracy curve should contain a pooled plateau');
  const expectedPlateauMidpoint = (BENCHMARK_CENTERS[plateauStart] + BENCHMARK_CENTERS[plateauEnd]) / 2;
  assert.ok(Math.abs(eloForMetricValue('accuracy', accuracyCurve[plateauStart]) - expectedPlateauMidpoint) < 1e-6);
});

test('game-rating: computeGameRating is monotone across the Elo range and in each metric', () => {
  // For every benchmark bracket, a game matching the smoothed benchmark profile
  // rates further from 500 as the bracket gets stronger (no rank inversions).
  const profileRatings = BENCHMARK_CENTERS.map((center) => {
    const profile = {
      accuracy: smoothedMetricAtElo('accuracy', center),
      acpl: smoothedMetricAtElo('acpl', center),
      blundersPerGame: smoothedMetricAtElo('blundersPerGame', center),
      mistakesPerGame: smoothedMetricAtElo('mistakesPerGame', center)
    };
    return computeGameRating(profile);
  });
  isNonDecreasing(profileRatings);
  for (let index = 0; index < profileRatings.length; index += 1) {
    assert.ok(profileRatings[index] !== null && Number.isFinite(profileRatings[index]));
  }

  const accuracySweep = [];
  for (let accuracy = 55; accuracy <= 95; accuracy += 2.5) {
    accuracySweep.push(computeGameRating(stats(accuracy, 80, 1, 2)));
  }
  isNonDecreasing(accuracySweep);

  const acplSweep = [];
  for (let acpl = 25; acpl <= 160; acpl += 5) {
    acplSweep.push(computeGameRating(stats(78, acpl, 1, 2)));
  }
  isNonIncreasing(acplSweep);

  const blunderSweep = [0, 1, 2, 3, 4].map((blunders) => computeGameRating(stats(78, 80, blunders, 2)));
  isNonIncreasing(blunderSweep);

  const mistakeSweep = [0, 1, 2, 3, 5].map((mistakes) => computeGameRating(stats(78, 80, 1, mistakes)));
  isNonIncreasing(mistakeSweep);
});

test('game-rating: PGN rating anchor blends while unrated games use pure performance', () => {
  const strongGame = stats(90, 42, 0, 1);
  const empirical = computeGameRating(strongGame);
  assert.ok(empirical !== null && empirical >= 2000, `expected a strong unrated performance, got ${empirical}`);

  // Strings that look like PGN rating tags but are not numbers never anchor.
  assert.equal(computeGameRating(strongGame, { knownRating: '?' }), empirical);
  assert.equal(computeGameRating(strongGame, { knownRating: '-' }), empirical);
  assert.equal(computeGameRating(strongGame, { knownRating: '' }), empirical);
  assert.equal(computeGameRating(strongGame, { knownRating: 0 }), empirical);
  assert.equal(computeGameRating(strongGame, { knownRating: -400 }), empirical);
  assert.equal(computeGameRating(strongGame, { knownRating: 'n/a' }), empirical);

  // A numeric rating pulls the estimate toward the published rating, never past it.
  const anchored = computeGameRating(strongGame, { knownRating: '1100', moves: 30, result: '1-0' });
  assert.ok(anchored < empirical, `anchor should lower a 1100 player's 2000-level game: ${anchored} vs ${empirical}`);
  assert.ok(anchored > 1100, `anchor should stay above the published rating: ${anchored}`);

  // A weak game from a strong player is pulled up toward the published rating.
  const weakGame = stats(62, 150, 3, 4);
  const weakUnrated = computeGameRating(weakGame);
  const weakAnchored = computeGameRating(weakGame, { knownRating: 2300, moves: 30, result: '0-1' });
  assert.ok(weakUnrated < weakAnchored && weakAnchored < 2300);

  // whiteElo / blackElo resolve with an explicit color.
  assert.equal(
    computeGameRating(strongGame, { whiteElo: 1100, color: 'w', moves: 30 }),
    computeGameRating(strongGame, { knownRating: 1100, moves: 30 })
  );
  assert.equal(
    computeGameRating(strongGame, { blackElo: 1100, color: 'b', moves: 30 }),
    computeGameRating(strongGame, { knownRating: 1100, moves: 30 })
  );
  assert.equal(parseKnownRating('1450'), 1450);
  assert.equal(parseKnownRating('?'), null);
  assert.equal(parseKnownRating(null), null);
});

test('game-rating: blunder dampening enforces a strict ladder and caps Rough/Collapsed games', () => {
  const anchored = (blunders) => computeGameRating(stats(85, 45, blunders, 2), {
    knownRating: 1500,
    moves: 40,
    result: '1/2-1/2'
  });
  const ratings = [0, 1, 2, 3, 4].map(anchored);
  assert.ok(ratings[0] > ratings[1], `0 blunders must beat 1: ${ratings[0]} vs ${ratings[1]}`);
  assert.ok(ratings[1] > ratings[2], `1 blunder must beat 2 (Rough): ${ratings[1]} vs ${ratings[2]}`);
  assert.ok(ratings[2] > ratings[3], `2 (Rough) must beat 3+ (Collapsed): ${ratings[2]} vs ${ratings[3]}`);
  assert.ok(ratings[3] >= ratings[4], `Collapsed must never improve with more blunders: ${ratings[3]} vs ${ratings[4]}`);

  // 0 blunders stays unpenalized (strong upside); Rough cannot surge +200 over its anchor.
  assert.ok(ratings[0] >= 1800, `0-blunder 85% game should keep its strong upside: ${ratings[0]}`);
  assert.ok(ratings[2] <= 1600, `2-blunder Rough game must be capped near its 1500 anchor: ${ratings[2]}`);
  assert.equal(computeGameQuality({ blunder: 2, mistake: 2 }, { nonBookMoves: 40 }).tier, 'rough');
  assert.equal(computeGameQuality({ blunder: 3, mistake: 2 }, { nonBookMoves: 40 }).tier, 'collapsed');

  // Game #51 Black-like collapse: 3 blunders, 4 mistakes, 1 miss on a 1620 anchor must land at/below it.
  const collapsed = computeGameRating(
    { accuracy: 86.6, acpl: 45.1, blundersPerGame: 3, mistakesPerGame: 4 },
    { knownRating: 1620, moves: 39, result: '0-1', misses: 1 }
  );
  assert.ok(collapsed <= 1620, `Collapsed game must not exceed the 1620 anchor: ${collapsed}`);
  assert.ok(collapsed >= GAME_RATING_MIN && collapsed % GAME_RATING_STEP === 0);

  // A high blunder rate (same blunder count in fewer moves) is penalized at least as much.
  const longRough = computeGameRating(stats(82, 55, 2, 1), { knownRating: 1500, moves: 40, result: '1/2-1/2' });
  const shortRough = computeGameRating(stats(82, 55, 2, 1), { knownRating: 1500, moves: 12, result: '1/2-1/2' });
  assert.ok(shortRough <= longRough, `short high-rate Rough game should not outrate the long one: ${shortRough} vs ${longRough}`);

  // Raw count fields and options survive malformed values without NaN.
  const fromCounts = computeGameRating(
    { accuracy: 85, acpl: 45, blunders: 2, mistakes: 2, misses: 1 },
    { knownRating: 1500, moves: 40, result: '1/2-1/2' }
  );
  assert.equal(fromCounts, ratings[2]);
  assert.doesNotThrow(() => computeGameRating(stats(85, 45, 3, 2), { misses: 'nope', blunders: undefined, knownRating: '?' }));
});

test('game-rating: short games stay anchored closer to the PGN rating', () => {
  assert.ok(anchorWeightForGame(8) > anchorWeightForGame(24));
  assert.ok(anchorWeightForGame(24) > anchorWeightForGame(45));
  assert.ok(anchorWeightForGame(45) > anchorWeightForGame(70));
  assert.ok(anchorWeightForGame(70) > anchorWeightForGame(120) - 1e-9);
  assert.equal(anchorWeightForGame(70), anchorWeightForGame(120));
  assert.ok(anchorWeightForGame(8) >= 0.15 && anchorWeightForGame(8) <= 0.9);
  assert.ok(anchorWeightForGame(120) >= 0.15);
  // Decisive long games let performance swing more than draws of the same length.
  assert.ok(anchorWeightForGame(40, true) < anchorWeightForGame(40, false));
  assert.equal(anchorWeightForGame(10, true), anchorWeightForGame(10, false));
  // Missing move counts use the neutral default.
  assert.equal(anchorWeightForGame(undefined), anchorWeightForGame(30));

  const elite = stats(92, 30, 0, 0);
  const known = 1000;
  const shortGame = computeGameRating(elite, { knownRating: known, moves: 8, result: '1-0' });
  const longGame = computeGameRating(elite, { knownRating: known, moves: 70, result: '1-0' });
  const longDraw = computeGameRating(elite, { knownRating: known, moves: 70, result: '1/2-1/2' });
  assert.ok(shortGame < longGame, `short game should hug the 1000 anchor: ${shortGame} vs ${longGame}`);
  // Elite performance above a 1000 anchor: the decisive game's lower anchor weight
  // lets it swing further toward the performance than the draw.
  assert.ok(longGame > longDraw, `decisive long game should swing further: ${longGame} vs ${longDraw}`);

  // Short-game anchor weight (0.85 at <=12 rated moves) checked against the formula.
  const empiricalRaw = empiricalRatingFromMetrics(normalizeSideMetrics(elite));
  const expectedShort = Math.round((0.85 * known + 0.15 * empiricalRaw) / GAME_RATING_STEP) * GAME_RATING_STEP;
  assert.equal(shortGame, expectedShort);
});

test('game-rating: results are rounded to the nearest 50 and clamped to [100, 3200]', () => {
  const samples = [
    computeGameRating(stats(82, 68, 1, 2)),
    computeGameRating(stats(71, 95, 2, 3)),
    computeGameRating(stats(88, 50, 0, 1), { knownRating: 1234, moves: 20 }),
    computeGameRating(stats(77, 80, 1, 2), { knownRating: 1463, moves: 45, result: '1-0' }),
    computeGameRating({ accuracy: 81.3 }),
    computeGameRating({ acpl: 77.7 })
  ];
  for (const rating of samples) {
    assert.ok(rating !== null && Number.isFinite(rating));
    assert.equal(rating % GAME_RATING_STEP, 0, `${rating} should be a multiple of ${GAME_RATING_STEP}`);
    assert.ok(rating >= GAME_RATING_MIN && rating <= GAME_RATING_MAX);
  }

  const ceiling = computeGameRating(stats(100, 0, 0, 0), { knownRating: 9000, moves: 2 });
  assert.equal(ceiling, GAME_RATING_MAX);
  const floor = computeGameRating(stats(0, 3000, 200, 200), { knownRating: 5, moves: 2 });
  assert.equal(floor, GAME_RATING_MIN);
  // Extreme unrated inputs stay inside the benchmark curve's own range.
  const curveCeiling = computeGameRating(stats(100, 0, 0, 0));
  const curveFloor = computeGameRating(stats(0, 3000, 200, 200));
  assert.ok(curveCeiling <= GAME_RATING_MAX && curveCeiling >= GAME_RATING_MIN);
  assert.ok(curveFloor >= GAME_RATING_MIN && curveFloor <= GAME_RATING_MAX);
});

test('game-rating: missing metrics renormalize weights; malformed inputs return null', () => {
  // Accuracy-only game still rates (weights renormalize to accuracy alone).
  assert.equal(
    computeGameRating({ accuracy: 82 }),
    Math.round(eloForMetricValue('accuracy', 82) / GAME_RATING_STEP) * GAME_RATING_STEP
  );
  // Alias names are accepted.
  assert.deepEqual(
    normalizeSideMetrics({ acc: 80, averageCentipawnLoss: '70', blunders: 1, mistakes: 2 }),
    { accuracy: 80, acpl: 70, blundersPerGame: 1, mistakesPerGame: 2 }
  );
  // Out-of-range metrics are dropped, not clamped into fake signal.
  assert.deepEqual(normalizeSideMetrics({ accuracy: 140, acpl: -5, blunders: 1 }), {
    accuracy: null, acpl: null, blundersPerGame: 1, mistakesPerGame: null
  });
  assert.equal(empiricalRatingFromMetrics({ accuracy: 70, acpl: null, blundersPerGame: null, mistakesPerGame: null }), eloForMetricValue('accuracy', 70));

  for (const input of [null, undefined, {}, [], 'accuracy', 42, true]) {
    assert.equal(computeGameRating(input), null, `expected null for ${JSON.stringify(input)}`);
  }
  for (const input of [
    { accuracy: NaN },
    { accuracy: Infinity },
    { accuracy: 'abc' },
    { accuracy: 150 },
    { accuracy: -20 },
    { acpl: -10 },
    { acpl: 'NaN' },
    { blundersPerGame: '?' },
    { mistakesPerGame: 999 }
  ]) {
    assert.equal(computeGameRating(input), null, `expected null for ${JSON.stringify(input)}`);
  }
});

test('game-quality: every tier boundary follows the documented decision table', () => {
  const quality = (counts, nonBookMoves) => computeGameQuality(counts, { nonBookMoves });

  // Too Short: under 8 rated moves, regardless of how clean they were.
  assert.equal(quality({ blunder: 0, mistake: 0, inaccuracy: 0 }, 0).tier, 'too-short');
  assert.equal(quality({ blunder: 0, mistake: 0, inaccuracy: 0 }, 7).tier, 'too-short');
  assert.equal(quality({ blunder: 2, mistake: 1, inaccuracy: 1 }, 7).tier, 'too-short');
  {
    const short = quality({}, 7);
    assert.equal(short.label, 'Too Short');
    assert.equal(short.tone, 'neutral');
    assert.match(short.reason, /Only 7 rated moves/);
  }

  // Perfect: no errors at all and at least 10 rated moves.
  {
    const perfect = quality({ blunder: 0, mistake: 0, miss: 0, inaccuracy: 0, best: 12 }, 10);
    assert.deepEqual({ tier: perfect.tier, label: perfect.label, tone: perfect.tone }, { tier: 'perfect', label: 'Perfect', tone: 'elite' });
    assert.equal(perfect.reason, '0 blunders · 0 mistakes · 0 inaccuracies');
  }
  // 10+ clean moves stay Perfect no matter how many good moves there are.
  assert.equal(quality({ best: 20, excellent: 10, good: 5 }, 40).tier, 'perfect');

  // Clean: 0 blunders/misses/mistakes and 1-2 inaccuracies.
  assert.equal(quality({ inaccuracy: 1 }, 8).tier, 'clean');
  assert.equal(quality({ blunder: 0, mistake: 0, miss: 0, inaccuracy: 2 }, 30).tier, 'clean');
  assert.equal(quality({ inaccuracy: 1 }, 8).label, 'Clean');
  // Clean moves in an 8-9 move game are Clean rather than Perfect.
  assert.equal(quality({ blunder: 0, mistake: 0, inaccuracy: 0 }, 8).tier, 'clean');
  assert.equal(quality({ blunder: 0, mistake: 0, inaccuracy: 0 }, 9).tier, 'clean');

  // Good: 0 blunders and exactly 1 mistake/miss; or 0 blunders/heavy errors with 3+ inaccuracies.
  {
    const good = quality({ blunder: 0, mistake: 1, inaccuracy: 2 }, 20);
    assert.deepEqual({ tier: good.tier, label: good.label, tone: good.tone }, { tier: 'good', label: 'Good', tone: 'solid' });
    assert.equal(good.reason, '0 blunders · 1 mistake · 2 inaccuracies');
  }
  assert.equal(quality({ blunder: 0, miss: 1, inaccuracy: 0 }, 20).tier, 'good');
  assert.equal(quality({ blunder: 0, mistake: 0, miss: 0, inaccuracy: 3 }, 20).tier, 'good');
  assert.equal(quality({ blunder: 0, inaccuracy: 9 }, 20).tier, 'good');

  // Mixed: exactly 1 blunder, or 0 blunders with 2+ mistakes/misses.
  assert.equal(quality({ blunder: 1, mistake: 0, miss: 0, inaccuracy: 0 }, 20).tier, 'mixed');
  assert.equal(quality({ blunder: 1, mistake: 5, inaccuracy: 4 }, 20).tier, 'mixed');
  assert.equal(quality({ blunder: 0, mistake: 2, inaccuracy: 0 }, 20).tier, 'mixed');
  assert.equal(quality({ blunder: 0, mistake: 1, miss: 1, inaccuracy: 0 }, 20).tier, 'mixed');
  assert.equal(quality({ blunder: 0, miss: 3, inaccuracy: 0 }, 20).tier, 'mixed');
  {
    const mixed = quality({ blunder: 0, mistake: 1, miss: 1, inaccuracy: 0 }, 20);
    assert.equal(mixed.reason, '0 blunders · 1 mistake · 1 miss · 0 inaccuracies');
  }

  // Rough: exactly 2 blunders, regardless of other counts.
  assert.equal(quality({ blunder: 2, mistake: 0, inaccuracy: 0 }, 20).tier, 'rough');
  assert.equal(quality({ blunder: 2, mistake: 3, miss: 2, inaccuracy: 8 }, 60).tier, 'rough');

  // Collapsed: 3+ blunders.
  assert.equal(quality({ blunder: 3, mistake: 0, inaccuracy: 0 }, 20).tier, 'collapsed');
  assert.equal(quality({ blunder: 3, mistake: 0, miss: 0, inaccuracy: 0 }, 20).label, 'Collapsed');
  assert.equal(quality({ blunder: 9, mistake: 6, inaccuracy: 1 }, 20).tier, 'collapsed');
  {
    const collapsed = quality({ blunder: 3, mistake: 1, inaccuracy: 2 }, 20);
    assert.equal(collapsed.tone, 'severe');
    assert.equal(collapsed.reason, '3 blunders · 1 mistake · 2 inaccuracies');
  }

  // Counts are rounded/ignored safely; nonBookMoves falls back to non-book count total.
  assert.equal(quality({ blunder: 0, mistake: 0, inaccuracy: 0, book: 20 }, undefined).tier, 'too-short');
  assert.equal(quality({ blunder: 0, mistake: 1, inaccuracy: 2, best: 15 }, undefined).tier, 'good');
  assert.equal(quality({ blunder: 0, mistake: 0, inaccuracy: 0, book: 30 }, 0).tier, 'too-short');
  // accuracy is accepted and does not change the deterministic tier boundaries.
  assert.equal(computeGameQuality({ blunder: 0, mistake: 0, inaccuracy: 0 }, { nonBookMoves: 12, accuracy: 99 }).tier, 'perfect');
  assert.equal(computeGameQuality({ blunder: 0, mistake: 0, inaccuracy: 0 }, { nonBookMoves: 12, accuracy: 10 }).tier, 'perfect');
  // Non-object counts return null.
  assert.equal(computeGameQuality(null), null);
  assert.equal(computeGameQuality(undefined), null);
  assert.equal(computeGameQuality('blunder'), null);
});

test('game-rating: buildSideGameSummary reads real review records, summaries and PGN anchors', () => {
  const review = {
    headers: { Result: '1-0', WhiteElo: '1500', BlackElo: '?' },
    pgn: '[WhiteElo "1500"]\n[BlackElo "?"]\n\n1. e4 e5 *',
    records: [
      { color: 'w', classification: { type: 'book', centipawnLoss: 0 } },
      { color: 'w', classification: { type: 'best', centipawnLoss: 5, accuracy: 99 } },
      { color: 'w', classification: { type: 'good', centipawnLoss: 20, accuracy: 90 } },
      { color: 'w', classification: { type: 'inaccuracy', centipawnLoss: 60, accuracy: 70 } }
    ],
    summaries: { w: { accuracy: 84 }, b: { accuracy: 61 } }
  };
  const white = buildSideGameSummary(review, 'w');
  assert.equal(white.nonBookMoves, 3);
  assert.equal(white.blunders, 0);
  assert.equal(white.inaccuracies, 1);
  assert.equal(white.quality.tier, 'too-short');
  assert.equal(white.knownRating, 1500);
  assert.ok(white.acpl > 28 && white.acpl < 29, `ACPL should average non-book centipawn loss, got ${white.acpl}`);
  assert.ok(Number.isFinite(white.rating));
  assert.equal(white.rating % GAME_RATING_STEP, 0);

  const black = buildSideGameSummary(review, 'b');
  assert.equal(black.nonBookMoves, 0);
  assert.equal(black.knownRating, null, 'BlackElo "?" is not a numeric anchor');
  // No moves and no ACPL: only the stored summary accuracy is left to rate with.
  assert.equal(black.rating, BENCHMARK_CENTERS[0], 'accuracy-only 61% rates at the benchmark floor');
  assert.equal(black.quality.tier, 'too-short');

  // PGN-only Elo header still anchors the rating.
  const pgnOnly = {
    headers: { Result: '0-1' },
    pgn: '[WhiteElo "1200"]\n[BlackElo "1710"]\n\n1. e4 e5 *',
    records: review.records,
    summaries: review.summaries
  };
  assert.equal(resolveReviewRating(pgnOnly, 'w'), 1200);
  assert.equal(resolveReviewRating(pgnOnly, 'b'), 1710);
  assert.equal(resolveReviewRating(pgnOnly, 'b', 1800), 1710, 'PGN tag wins over the fallback rating');
  assert.equal(resolveReviewRating({ headers: {}, pgn: '' }, 'b', 1800), 1800, 'fallback is used when no PGN rating exists');

  // Synthetic records without centipawnLoss fall back to beforeCp/afterCp eval swings.
  const synthetic = {
    headers: { Result: '1/2-1/2' },
    pgn: '[WhiteElo "1400"]\n[BlackElo "1400"]',
    records: [
      { color: 'w', classification: { type: 'good', beforeCp: 20, afterCp: 20 } },
      { color: 'w', classification: { type: 'mistake', beforeCp: 40, afterCp: -80 } },
      { color: 'b', classification: { type: 'best', beforeCp: -80, afterCp: -70 } }
    ],
    summaries: { w: { accuracy: 78 }, b: { accuracy: 85 } }
  };
  const synthWhite = buildSideGameSummary(synthetic, 'w');
  assert.equal(synthWhite.acpl, 60, '(0 + 120) / 2 from mover-perspective eval swings');
  assert.equal(synthWhite.quality.tier, 'too-short');
  const synthBlack = buildSideGameSummary(synthetic, 'b');
  assert.equal(synthBlack.acpl, 10);

  // Null / malformed reviews never throw.
  assert.equal(buildSideGameSummary(null, 'w'), null);
  assert.equal(buildSideGameSummary({}, 'w'), null);
  assert.equal(buildSideGameSummary(review, 'x'), null);
  assert.equal(buildSideGameSummary({ records: 'nope', summaries: null, headers: null }, 'w'), null);
  const messy = buildSideGameSummary({
    records: [null, { color: 'w', classification: null }, { color: 'w', classification: { type: 'blunder', centipawnLoss: 'NaN' } }],
    summaries: { w: { accuracy: 'NaN' } }
  }, 'w');
  assert.ok(messy !== null);
  assert.equal(messy.quality.tier, 'too-short');
  assert.ok(Number.isFinite(messy.rating));
});

test('game-rating UI: Game Rating pills hide the visible "vs <elo>" suffix but keep the anchor explanation', () => {
  const home = readWebSource('components/GameReviewHome.jsx');
  const sideMetrics = sliceBetween(home, 'function SideGameMetrics', 'function SummaryCard');
  assert.doesNotMatch(sideMetrics, />\s*vs\s/i, 'home Game Rating pill renders no visible vs <elo> text');
  assert.doesNotMatch(sideMetrics, /vs\s*\{summary\.knownRating\}/);
  assert.doesNotMatch(sideMetrics, /gr-rating-anchor/);
  assert.match(sideMetrics, /versus PGN rating \$\{summary\.knownRating\}/, 'accessible label still exposes the PGN anchor');
  assert.match(sideMetrics, /ratingTip/);
  assert.match(home, /blended with the PGN rating \(\$\{summary\.knownRating\}\) as an anchor/, 'tooltip copy still explains the anchor');

  const review = readWebSource('components/review.jsx');
  const reviewMetrics = sliceBetween(review, 'function ReviewGameMetrics', 'function ReviewReportRail');
  assert.doesNotMatch(reviewMetrics, />\s*vs\s/i, 'mobile review summary rating pill renders no visible vs <elo> text');
  assert.doesNotMatch(reviewMetrics, /vs\s*\{entry\.known\}/);
  assert.doesNotMatch(reviewMetrics, /review-game-rating-anchor/);
  assert.match(reviewMetrics, /versus PGN rating \$\{entry\.known\}/, 'accessible label keeps the PGN anchor');
  assert.match(reviewMetrics, /ratingTip/);
});
