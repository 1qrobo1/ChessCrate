import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import benchmarks from '../data/elo-benchmarks.json' with { type: 'json' };
import {
  buildDnaEloProfile,
  estimateEloFromMetrics,
  getBenchmarkForElo,
  getCalibrationMetadata,
  scoreMetricAgainstElo
} from './dna-elo.js';

const BRACKET_KEYS = (Array.isArray(benchmarks.meta?.bracketKeys) && benchmarks.meta.bracketKeys.length
  ? benchmarks.meta.bracketKeys
  : Object.keys(benchmarks.brackets || {}));
const BAND_WIDTH = Number(benchmarks.meta?.bandWidth) || (BRACKET_KEYS.length === 21 ? 100 : 200);

function expectedBracketKeys(width) {
  const keys = [];
  for (let min = 400; min < 2400; min += width) keys.push(String(min));
  keys.push('2400');
  return keys;
}

function centerOf(bracket) {
  const min = Number(bracket.min);
  const max = Number(bracket.max);
  return max - min >= 1000 ? min + 150 : (min + max) / 2 + 0.5;
}
const REQUIRED_METRICS = [
  'accuracy',
  'acpl',
  'blundersPerGame',
  'mistakesPerGame',
  'inaccuraciesPerGame',
  'missesPerGame',
  'blunderRatePerMove',
  'openingScore',
  'blundersScore',
  'tacticsScore',
  'conversionScore',
  'clockScore',
  'endgameScore',
  'overallScore'
];
const STAT_FIELDS = ['n', 'mean', 'std', 'p10', 'p25', 'median', 'p75', 'p90'];

function walkNumbers(value, path = '$', out = []) {
  if (typeof value === 'number') {
    out.push({ path, value });
    return out;
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => walkNumbers(entry, `${path}[${index}]`, out));
    return out;
  }
  if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) walkNumbers(entry, `${path}.${key}`, out);
  }
  return out;
}

test('elo-benchmarks.json is compact and covers the full ladder with real samples', () => {
  const size = fs.statSync(new URL('../data/elo-benchmarks.json', import.meta.url)).size;
  assert.ok(size < 60 * 1024, `benchmark file should stay under 60 KB (got ${size} bytes)`);
  assert.equal(benchmarks.meta.source, 'chess.com-pubapi');
  assert.ok([100, 200].includes(BAND_WIDTH), `supported band widths are 100 and 200 (got ${BAND_WIDTH})`);
  assert.deepEqual(BRACKET_KEYS, expectedBracketKeys(BAND_WIDTH));
  assert.equal(BRACKET_KEYS.length, BAND_WIDTH === 100 ? 21 : 11);
  assert.ok(benchmarks.meta.timeClasses.includes('rapid'));
  assert.ok(benchmarks.meta.timeClasses.every((tc) => ['rapid', 'blitz'].includes(tc)));
  assert.ok(Number.isFinite(Number(benchmarks.meta.reviewDepth)) && benchmarks.meta.reviewDepth >= 10);
  assert.ok(benchmarks.meta.totalGames >= 250, 'calibration should be backed by a meaningful game sample');
  assert.ok(benchmarks.meta.totalUniquePlayers >= 100);
  assert.deepEqual(benchmarks.meta.bracketKeys, BRACKET_KEYS);

  for (const key of BRACKET_KEYS) {
    const bracket = benchmarks.brackets[key];
    assert.ok(bracket, `missing bracket ${key}`);
    assert.ok(bracket.n >= 50, `bracket ${key} needs at least 50 player-sides (got ${bracket.n})`);
    assert.ok(bracket.uniquePlayers >= 10, `bracket ${key} needs multiple unique players (got ${bracket.uniquePlayers})`);
    for (const metricKey of REQUIRED_METRICS) {
      const stats = bracket[metricKey];
      assert.ok(stats, `bracket ${key} is missing ${metricKey}`);
      for (const field of STAT_FIELDS) {
        assert.ok(Number.isFinite(stats[field]), `${key}.${metricKey}.${field} must be finite`);
      }
      // Endgame conversion only exists for sides that reached a winning endgame
      // and end with <= 7 pieces; keep its real sample threshold lower than the
      // full-population metrics while still requiring a non-trivial sample.
      const minObservations = metricKey === 'endgameScore' ? 8 : 25;
      assert.ok(stats.n >= minObservations, `${key}.${metricKey} needs enough observations (got ${stats.n})`);
      assert.ok(stats.p10 <= stats.p25 && stats.p25 <= stats.median && stats.median <= stats.p75 && stats.p75 <= stats.p90,
        `${key}.${metricKey} percentiles must be ordered`);
    }
  }

  const everyNumber = walkNumbers(benchmarks);
  assert.ok(everyNumber.length > 500);
  for (const { path, value } of everyNumber) {
    assert.ok(Number.isFinite(value), `${path} must not be NaN or Infinity`);
  }
});

test('higher Elo brackets show higher accuracy and fewer blunders per game', () => {
  const ordered = BRACKET_KEYS.map((key) => benchmarks.brackets[key]);
  const accuracy = ordered.map((bracket) => bracket.accuracy.mean);
  const blunders = ordered.map((bracket) => bracket.blundersPerGame.mean);
  const acpl = ordered.map((bracket) => bracket.acpl.mean);

  const top = ordered.filter((bracket) => bracket.min >= 2000);
  const low = ordered.filter((bracket) => bracket.min <= 1000);
  const meanOf = (list) => list.reduce((sum, bracket) => sum + bracket.accuracy.mean, 0) / list.length;
  assert.ok(meanOf(top) > meanOf(low) + 5, '2000+ brackets must average clearly higher accuracy than <=1000 brackets');
  const topBlunders = top.reduce((sum, bracket) => sum + bracket.blundersPerGame.mean, 0) / top.length;
  const lowBlunders = low.reduce((sum, bracket) => sum + bracket.blundersPerGame.mean, 0) / low.length;
  assert.ok(topBlunders < lowBlunders, '2000+ brackets must blunder less often than <=1000 brackets');

  // Spearman-style rank correlation across the 11 bracket means.
  const ranks = (values) => {
    const sorted = values.map((value, index) => ({ value, index })).sort((a, b) => a.value - b.value);
    const out = new Array(values.length);
    sorted.forEach((entry, rank) => { out[entry.index] = rank + 1; });
    return out;
  };
  const correlation = (left, right) => {
    const lr = ranks(left);
    const rr = ranks(right);
    const n = left.length;
    const mean = (n + 1) / 2;
    let num = 0;
    let denLeft = 0;
    let denRight = 0;
    for (let i = 0; i < n; i += 1) {
      const dl = lr[i] - mean;
      const dr = rr[i] - mean;
      num += dl * dr;
      denLeft += dl * dl;
      denRight += dr * dr;
    }
    return num / Math.sqrt(denLeft * denRight);
  };
  const eloOrder = ordered.map((bracket) => bracket.min);
  assert.ok(correlation(eloOrder, accuracy) > 0.6, 'accuracy should rise with Elo across brackets');
  assert.ok(correlation(eloOrder, blunders) < -0.6, 'blunders per game should fall with Elo across brackets');
  assert.ok(correlation(eloOrder, acpl) < -0.6, 'average centipawn loss should fall with Elo across brackets');
});

test('getBenchmarkForElo interpolates smoothly between bracket centres and clamps at the edges', () => {
  const centers = BRACKET_KEYS.map((key) => centerOf(benchmarks.brackets[key]));
  const first = benchmarks.brackets[BRACKET_KEYS[0]];
  const secondKey = BRACKET_KEYS[1];
  const second = benchmarks.brackets[secondKey];
  const third = benchmarks.brackets[BRACKET_KEYS[2]];

  const center = getBenchmarkForElo(centers[0]);
  assert.ok(center);
  assert.equal(center.bracket, BRACKET_KEYS[0]);
  assert.ok(Math.abs(center.metrics.accuracy.mean - first.accuracy.mean) < 1e-6);
  assert.ok(center.meta.totalGames === benchmarks.meta.totalGames);

  const midpoint = getBenchmarkForElo((centers[0] + centers[1]) / 2);
  assert.equal(midpoint.bracket, secondKey);
  const firstMean = first.accuracy.mean;
  const secondMean = second.accuracy.mean;
  assert.ok(midpoint.metrics.accuracy.mean >= Math.min(firstMean, secondMean) - 1e-6);
  assert.ok(midpoint.metrics.accuracy.mean <= Math.max(firstMean, secondMean) + 1e-6);
  assert.ok(Number.isFinite(third.accuracy.mean));

  const leftIndex = Math.min(4, BRACKET_KEYS.length - 2);
  const leftKey = BRACKET_KEYS[leftIndex];
  const rightKey = BRACKET_KEYS[leftIndex + 1];
  const between = getBenchmarkForElo((centers[leftIndex] + centers[leftIndex + 1]) / 2);
  const atLeft = getBenchmarkForElo(centers[leftIndex]);
  const atRight = getBenchmarkForElo(centers[leftIndex + 1]);
  assert.ok(Math.abs(atLeft.metrics.accuracy.mean - benchmarks.brackets[leftKey].accuracy.mean) < 1e-6);
  assert.ok(Math.abs(atRight.metrics.accuracy.mean - benchmarks.brackets[rightKey].accuracy.mean) < 1e-6);
  const lowEdge = Math.min(atLeft.metrics.accuracy.mean, atRight.metrics.accuracy.mean);
  const highEdge = Math.max(atLeft.metrics.accuracy.mean, atRight.metrics.accuracy.mean);
  assert.ok(between.metrics.accuracy.mean >= lowEdge - 1e-6 && between.metrics.accuracy.mean <= highEdge + 1e-6);
  assert.ok(Number.isFinite(between.metrics.acpl.median));
  assert.ok(between.metrics.acpl.p25 <= between.metrics.acpl.p75);

  const low = getBenchmarkForElo(120);
  const high = getBenchmarkForElo(5000);
  assert.equal(low.elo, 400);
  assert.equal(high.elo, 2900);
  assert.ok(Number.isFinite(low.metrics.accuracy.mean));
  assert.ok(Number.isFinite(high.metrics.blundersPerGame.mean));
  assert.equal(getBenchmarkForElo(null), null);
  assert.equal(getBenchmarkForElo('not-a-number'), null);
});

test('scoreMetricAgainstElo handles higher-is-better and lower-is-better metrics', () => {
  const peer = getBenchmarkForElo(1200);
  const accStats = peer.metrics.accuracy;
  const strongAcc = scoreMetricAgainstElo(accStats.mean + accStats.std, 1200, 'accuracy');
  assert.ok(strongAcc);
  assert.ok(strongAcc.percentile > 60);
  assert.ok(strongAcc.tier === 'Above average');
  assert.ok(strongAcc.delta > 0);
  assert.ok(strongAcc.deltaText.includes('vs 1200 avg'));
  assert.ok(strongAcc.deltaText.includes('%'));

  const weakAcc = scoreMetricAgainstElo(accStats.mean - accStats.std, 1200, 'accuracy');
  assert.ok(weakAcc.percentile < 40);
  assert.ok(weakAcc.tier === 'Below average');
  assert.ok(weakAcc.delta < 0);

  // Lower is better: fewer blunders than peers must score ABOVE average.
  const blunderStats = peer.metrics.blundersPerGame;
  const clean = scoreMetricAgainstElo(Math.max(0, blunderStats.mean - blunderStats.std), 1200, 'blundersPerGame');
  assert.ok(clean, 'blunders score must resolve');
  assert.ok(clean.percentile > 60, `fewer blunders should beat peers (got ${clean.percentile})`);
  assert.ok(clean.tier === 'Above average');
  assert.ok(clean.delta < 0);
  assert.ok(clean.deltaText.startsWith('-'));
  assert.ok(clean.deltaText.includes('blunders/game vs 1200 avg'));
  assert.ok(clean.topPercent > 0 && clean.topPercent < 40);

  const sloppy = scoreMetricAgainstElo(blunderStats.mean + blunderStats.std, 1200, 'blundersPerGame');
  assert.ok(sloppy.percentile < 40);
  assert.ok(sloppy.tier === 'Below average');
  assert.ok(sloppy.delta > 0);

  const acplStats = peer.metrics.acpl;
  const crisp = scoreMetricAgainstElo(Math.max(0, acplStats.mean - acplStats.std), 1200, 'acpl');
  const leaky = scoreMetricAgainstElo(acplStats.mean + acplStats.std, 1200, 'acpl');
  assert.ok(crisp.percentile > leaky.percentile);
  assert.ok(crisp.delta < 0 && leaky.delta > 0);
  assert.ok(crisp.deltaText.includes('cp vs 1200 avg'));

  // Higher Elo comparison should not get worse for the same accuracy.
  const at1600 = scoreMetricAgainstElo(accStats.mean, 1600, 'accuracy');
  const at800 = scoreMetricAgainstElo(accStats.mean, 800, 'accuracy');
  assert.ok(at1600.percentile < at800.percentile, 'the same accuracy is less impressive against stronger peers');

  assert.equal(scoreMetricAgainstElo(null, 1200, 'accuracy'), null);
  assert.equal(scoreMetricAgainstElo(undefined, 1200, 'accuracy'), null);
  assert.equal(scoreMetricAgainstElo(Number.NaN, 1200, 'accuracy'), null);
  assert.equal(scoreMetricAgainstElo(60, 1200, 'unknownMetric'), null);
  assert.equal(scoreMetricAgainstElo(60, null, 'accuracy'), null);
});

test('estimateEloFromMetrics is monotonic, bounded, and safe on missing or garbage input', () => {
  assert.equal(estimateEloFromMetrics(null), null);
  assert.equal(estimateEloFromMetrics({}), null);
  assert.equal(estimateEloFromMetrics({ accuracy: null, acpl: undefined }), null);
  assert.equal(estimateEloFromMetrics({ accuracy: Number.NaN }), null);
  assert.equal(estimateEloFromMetrics({ accuracy: -40, acpl: 999999 }), null);

  const lowAcc = estimateEloFromMetrics({ accuracy: 40 });
  const midAcc = estimateEloFromMetrics({ accuracy: 62 });
  const highAcc = estimateEloFromMetrics({ accuracy: 84 });
  for (const value of [lowAcc, midAcc, highAcc]) {
    assert.ok(Number.isFinite(value));
    assert.ok(value >= 400 && value <= 2900);
  }
  assert.ok(highAcc > lowAcc, `higher accuracy should estimate higher Elo (${lowAcc} -> ${highAcc})`);
  assert.ok(highAcc >= midAcc && midAcc >= lowAcc);

  const manyBlunders = estimateEloFromMetrics({ blundersPerGame: 6 });
  const fewBlunders = estimateEloFromMetrics({ blundersPerGame: 1 });
  assert.ok(Number.isFinite(manyBlunders) && Number.isFinite(fewBlunders));
  assert.ok(fewBlunders > manyBlunders, `fewer blunders should estimate higher Elo (${manyBlunders} -> ${fewBlunders})`);

  const lowAcpl = estimateEloFromMetrics({ acpl: 60 });
  const highAcpl = estimateEloFromMetrics({ acpl: 350 });
  assert.ok(lowAcpl > highAcpl, 'lower centipawn loss should estimate higher Elo');

  const combinedStrong = estimateEloFromMetrics({ accuracy: 82, acpl: 55, blundersPerGame: 1, mistakesPerGame: 1.5 });
  const combinedWeak = estimateEloFromMetrics({ accuracy: 45, acpl: 220, blundersPerGame: 4, mistakesPerGame: 4 });
  assert.ok(combinedStrong > combinedWeak);

  // Extreme but valid values stay bounded and never produce NaN.
  const extremes = [
    estimateEloFromMetrics({ accuracy: 100, acpl: 0, blundersPerGame: 0, mistakesPerGame: 0, inaccuraciesPerGame: 0, missesPerGame: 0, blunderRatePerMove: 0 }),
    estimateEloFromMetrics({ accuracy: 0, acpl: 3000, blundersPerGame: 200, mistakesPerGame: 200, inaccuraciesPerGame: 200, missesPerGame: 200, blunderRatePerMove: 1.5 })
  ];
  for (const value of extremes) {
    assert.ok(Number.isFinite(value));
    assert.ok(value >= 400 && value <= 2900);
  }
});

test('buildDnaEloProfile uses empirical peer comparisons and exposes calibration metadata', () => {
  const calibration = getCalibrationMetadata();
  assert.equal(calibration.source, 'chess.com-pubapi');
  assert.ok(calibration.totalGames > 0);
  assert.equal(calibration.totalGames, benchmarks.meta.totalGames);

  const pgn = [
    '[Event "Rapid"]',
    '[Date "2026.11.20"]',
    '[White "alex"]',
    '[Black "opponent"]',
    '[WhiteElo "1220"]',
    '[BlackElo "1200"]',
    '[TimeControl "600"]',
    '[Result "1-0"]',
    '',
    '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3# 0-1'
  ].join('\n');
  // Reuse replayPgn lazily to avoid duplicating the board logic in this test file.
  const records = [];
  let ply = 0;
  for (const [san, color] of [['e4', 'w'], ['e5', 'b'], ['Nf3', 'w'], ['Nc6', 'b'], ['Bc4', 'w'], ['Nd4', 'b'], ['Nxe5', 'w'], ['Qg5', 'b'], ['Nxf7', 'w'], ['Qxg2', 'b'], ['Rf1', 'w'], ['Qxe4+', 'b'], ['Be2', 'w'], ['Nf3#', 'b']]) {
    ply += 1;
    records.push({
      ply,
      color,
      san,
      uci: 'e2e4',
      classification: {
        type: ply === 12 ? 'blunder' : ply < 5 ? 'book' : 'good',
        beforeCp: 80,
        afterCp: ply === 12 ? -600 : 70,
        bestMoveUci: 'e2e4',
        winDrop: ply === 12 ? 40 : 2
      }
    });
  }
  const item = {
    id: 'peer-test-game',
    sourceKey: 'peer-test-game',
    username: 'alex',
    importSource: 'chesscom',
    review: {
      pgn,
      headers: { Result: '0-1', Date: '2026.11.20', White: 'alex', Black: 'opponent', WhiteElo: '1220', BlackElo: '1200', TimeControl: '600' },
      summaries: { w: { accuracy: 78, averageCentipawnLoss: 92 }, b: { accuracy: 70, averageCentipawnLoss: 110 } },
      records
    }
  };
  const profile = buildDnaEloProfile({
    library: [item],
    games: [],
    progress: { rating: 1220 },
    now: new Date('2026-11-28T12:00:00Z')
  });

  assert.ok(profile.estimatedElo >= 400 && profile.estimatedElo <= 2900);
  assert.equal(profile.estimatedEloSource, 'empirical-benchmarks');
  assert.equal(profile.peerElo, profile.estimatedElo);
  assert.ok(profile.peerComparisons.length >= 1);
  const accuracyRow = profile.peerComparisons.find((entry) => entry.key === 'accuracy');
  assert.ok(accuracyRow);
  assert.ok(accuracyRow.formattedValue.endsWith('%'));
  assert.ok(accuracyRow.peer.percentile >= 0 && accuracyRow.peer.percentile <= 100);
  assert.ok(['Above average', 'Typical', 'Below average'].includes(accuracyRow.peer.tier));
  assert.ok(accuracyRow.peer.deltaText.includes(`vs ${profile.estimatedElo} avg`));

  for (const pillar of profile.pillars) {
    if (pillar.elo !== null) {
      assert.equal(pillar.pillarEloSource, 'empirical-benchmarks');
      assert.ok(pillar.elo >= 400 && pillar.elo <= 2900);
    }
    if (pillar.peer) {
      assert.ok(Number.isFinite(pillar.peer.mean));
      assert.ok(pillar.peer.percentile >= 0 && pillar.peer.percentile <= 100);
    }
  }
  assert.equal(profile.calibration.totalGames, benchmarks.meta.totalGames);
  const weakest = profile.weakestFirst.filter((dim) => dim.elo !== null).map((dim) => dim.elo);
  for (let i = 1; i < weakest.length; i += 1) assert.ok(weakest[i] >= weakest[i - 1]);
});
