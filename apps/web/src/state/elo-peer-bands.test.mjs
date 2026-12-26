import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  aggregateBenchmarks,
  bracketForRating,
  buildBands,
  parseArgs,
  rescoreTraceEntry
} from '../../../../scripts/calibrate-elo-baselines.mjs';
import { bracketCenter } from './dna-elo.js';
import { peerBandForElo, PEER_BAND_KEYS } from './elo-peer-bands.js';
import { benchmarkBracketCenter } from './game-rating.js';

const SCRIPT_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../scripts/calibrate-elo-baselines.mjs');
const LEGACY_KEYS = ['400', '600', '800', '1000', '1200', '1400', '1600', '1800', '2000', '2200', '2400'];
const FINE_KEYS = [
  '400', '500', '600', '700', '800', '900', '1000', '1100', '1200', '1300', '1400',
  '1500', '1600', '1700', '1800', '1900', '2000', '2100', '2200', '2300', '2400'
];
const METRIC_VALUES = {
  accuracy: 80,
  acpl: 65,
  blundersPerGame: 1.2,
  mistakesPerGame: 2,
  inaccuraciesPerGame: 3,
  missesPerGame: 0.5,
  blunderRatePerMove: 0.02,
  openingScore: 70,
  blundersScore: 72,
  tacticsScore: 68,
  conversionScore: 66,
  clockScore: 74,
  endgameScore: 63,
  overallScore: 70
};

function makeSide(band, index, suffix = '') {
  const rating = Math.round((band.min + Math.min(band.max, band.min + 99)) / 2);
  return {
    gameId: `game-${band.key}-${index}`,
    side: suffix || (index % 2 === 0 ? 'w' : 'b'),
    username: `player_${band.key}_${index}`,
    rating,
    bracket: band.key,
    timeClass: 'rapid',
    reviewDepth: 14,
    ...Object.fromEntries(Object.entries(METRIC_VALUES).map(([key, value]) => [key, value + (index * 0.25)]))
  };
}

test('buildBands supports 21 x 100-point bands and legacy 11 x 200-point bands', () => {
  const fine = buildBands(100);
  assert.deepEqual(fine.map((band) => band.key), FINE_KEYS);
  assert.equal(fine.length, 21);
  assert.deepEqual(fine[0], { key: '400', min: 400, max: 499, label: '400-499', width: 100 });
  assert.deepEqual(fine[19], { key: '2300', min: 2300, max: 2399, label: '2300-2399', width: 100 });
  assert.deepEqual(fine[20], { key: '2400', min: 2400, max: 3600, label: '2400+', width: null });

  const legacy = buildBands(200);
  assert.deepEqual(legacy.map((band) => band.key), LEGACY_KEYS);
  assert.deepEqual(legacy[0], { key: '400', min: 400, max: 599, label: '400-599', width: 200 });
  assert.equal(legacy[legacy.length - 1].label, '2400+');

  assert.equal(bracketForRating(400, fine).key, '400');
  assert.equal(bracketForRating(499, fine).key, '400');
  assert.equal(bracketForRating(500, fine).key, '500');
  assert.equal(bracketForRating(1250, fine).key, '1200');
  assert.equal(bracketForRating(2399, fine).key, '2300');
  assert.equal(bracketForRating(2400, fine).key, '2400');
  assert.equal(bracketForRating(3600, fine).key, '2400');
  assert.equal(bracketForRating(3601, fine), null);
  assert.equal(bracketForRating(399, fine), null);
  assert.equal(bracketForRating(null, fine), null);
  assert.throws(() => buildBands(0), RangeError);
});

test('peerBandForElo returns exact 100-Elo labels for every calibrated band boundary', () => {
  assert.deepEqual(PEER_BAND_KEYS, FINE_KEYS);
  for (const band of buildBands(100)) {
    const first = peerBandForElo(band.min);
    assert.equal(first.key, band.key, `band start ${band.min}`);
    assert.equal(first.label, band.label, `band start ${band.min} label`);
    assert.equal(first.low, band.min);
    assert.equal(first.high, band.max);
    if (band.max < 2400) {
      const last = peerBandForElo(band.max);
      assert.equal(last.key, band.key, `band end ${band.max}`);
      assert.equal(last.label, band.label, `band end ${band.max} label`);
      const next = peerBandForElo(band.max + 1);
      assert.equal(next.key, String(band.max + 1), `band transition ${band.max + 1}`);
    }
  }
  assert.equal(peerBandForElo(350).label, '400-499');
  assert.equal(peerBandForElo(2399).label, '2300-2399');
  assert.equal(peerBandForElo(2400).label, '2400+');
  assert.equal(peerBandForElo(9999).label, '2400+');
});

test('parseArgs defaults to rapid, 100-point bands, 100 games/band and supports workers/cache/out flags', () => {
  const defaults = parseArgs(['node', 'script']);
  assert.equal(defaults.bandWidth, 100);
  assert.equal(defaults.perBracket, 100);
  assert.deepEqual(defaults.timeClasses, ['rapid']);
  assert.equal(defaults.aggregateOnly, false);
  assert.equal(defaults.resume, false);

  const custom = parseArgs([
    'node', 'script',
    '--band-width', '100',
    '--per-bracket', '100',
    '--workers', '4',
    '--cache-dir', 'C:/tmp/peer-cache',
    '--out', 'C:/tmp/peer-out.json',
    '--time-classes', 'rapid,blitz',
    '--resume'
  ]);
  assert.equal(custom.bandWidth, 100);
  assert.equal(custom.perBracket, 100);
  assert.equal(custom.concurrency, 4);
  assert.equal(custom.cacheDir, path.resolve('C:/tmp/peer-cache'));
  assert.equal(custom.outPath, path.resolve('C:/tmp/peer-out.json'));
  assert.deepEqual(custom.timeClasses, ['rapid', 'blitz']);
  assert.equal(custom.resume, true);

  const aggregate = parseArgs(['node', 'script', '--aggregate-only', '--rescore', '--concurrency', '3']);
  assert.equal(aggregate.aggregateOnly, true);
  assert.equal(aggregate.rescore, true);
  assert.equal(aggregate.concurrency, 3);
});

test('aggregateBenchmarks produces valid 21-band and legacy 11-band shapes', () => {
  const fineBands = buildBands(100);
  const sides = fineBands.flatMap((band, bandIndex) => (
    Array.from({ length: 4 }, (_, index) => makeSide(band, bandIndex * 4 + index))
  ));
  const fine = aggregateBenchmarks(sides, { bandWidth: 100, timeClasses: ['rapid'] });
  assert.deepEqual(fine.meta.bracketKeys, FINE_KEYS);
  assert.equal(fine.meta.bandWidth, 100);
  assert.deepEqual(fine.meta.timeClasses, ['rapid']);
  assert.equal(fine.meta.totalGames, 21 * 4);
  assert.equal(fine.meta.totalPlayerSides, sides.length);
  for (const key of FINE_KEYS) {
    const bracket = fine.brackets[key];
    assert.ok(bracket, `missing band ${key}`);
    assert.equal(bracket.n, 4);
    assert.equal(bracket.games, 4);
    assert.equal(bracket.uniquePlayers, 4);
    assert.ok(bracket.accuracy.mean > 0);
    assert.ok(bracket.accuracy.p10 <= bracket.accuracy.median && bracket.accuracy.median <= bracket.accuracy.p90);
  }
  assert.equal(fine.brackets['2400'].label, '2400+');

  const legacy = aggregateBenchmarks(sides, { bandWidth: 200, timeClasses: ['rapid', 'blitz'] });
  assert.deepEqual(legacy.meta.bracketKeys, LEGACY_KEYS);
  assert.equal(legacy.meta.bandWidth, 200);
  assert.deepEqual(legacy.meta.timeClasses, ['rapid', 'blitz']);
  assert.equal(legacy.meta.totalPlayerSides, sides.length);
  for (const key of LEGACY_KEYS) {
    assert.ok(legacy.brackets[key], `missing legacy bracket ${key}`);
    assert.ok(legacy.brackets[key].n > 0);
  }
});

test('bracket centers support both 100-point and legacy 200-point JSON consumers', () => {
  for (const centerOf of [bracketCenter, benchmarkBracketCenter]) {
    assert.equal(centerOf({ min: 400, max: 499 }), 450);
    assert.equal(centerOf({ min: 1200, max: 1299 }), 1250);
    assert.equal(centerOf({ min: 2300, max: 2399 }), 2350);
    assert.equal(centerOf({ min: 400, max: 599 }), 500);
    assert.equal(centerOf({ min: 1200, max: 1399 }), 1300);
    assert.equal(centerOf({ min: 2400, max: 3600 }), 2550);
    assert.equal(centerOf({ min: 'nope', max: 599 }), null);
    assert.equal(centerOf({ min: 600, max: 500 }), null);
  }
});

test('--aggregate-only rebuilds 21-band JSON from cached raw traces without Stockfish', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chesscrate-peer-bands-'));
  const cacheDir = path.join(tempDir, 'cache');
  const outPath = path.join(tempDir, 'elo-benchmarks.json');
  fs.mkdirSync(cacheDir, { recursive: true });
  try {
    const bands = buildBands(100);
    const lines = bands.flatMap((band) => {
      const side = makeSide(band, Number(band.key) + 1, 'w');
      return [{
        version: 1,
        type: 'game',
        gameId: side.gameId,
        bandKey: band.key,
        game: {
          id: side.gameId,
          pgn: '[Result "*"]',
          white: { username: side.username, rating: side.rating },
          black: { username: `${side.username}_b`, rating: side.rating },
          timeClass: 'rapid',
          bandKey: band.key
        },
        sides: [side, { ...side, side: 'b', username: `${side.username}_b`, gameId: side.gameId }],
        trace: { depth: 14, classifierProfile: 'chesscom', engineVersion: 'test', analyses: [] },
        analyzedAt: new Date().toISOString(),
        ms: 1
      }];
    });
    fs.writeFileSync(path.join(cacheDir, 'raw-traces.jsonl'), `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`);

    const run = spawnSync(process.execPath, [
      SCRIPT_PATH,
      '--aggregate-only',
      '--band-width', '100',
      '--per-bracket', '2',
      '--cache-dir', cacheDir,
      '--out', outPath
    ], { encoding: 'utf8', timeout: 30_000 });
    assert.equal(run.status, 0, `aggregate-only failed:\n${run.stdout}\n${run.stderr}`);
    const result = JSON.parse(fs.readFileSync(outPath, 'utf8'));
    assert.deepEqual(result.meta.bracketKeys, FINE_KEYS);
    assert.equal(result.meta.bandWidth, 100);
    assert.equal(result.meta.totalGames, 21);
    assert.equal(result.meta.totalPlayerSides, 42);
    for (const key of FINE_KEYS) {
      assert.equal(result.brackets[key].n, 2);
      assert.equal(result.brackets[key].games, 1);
    }
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('rescoreTraceEntry replays cached analyses without invoking Stockfish', async () => {
  const storedA = { rawCp: 12, bestMoveUci: 'e2e4', alternatives: [], depth: 14, consistentDepth: 14, multiPvCount: 1 };
  const storedB = { rawCp: -7, bestMoveUci: 'd7d5', alternatives: [], depth: 16, consistentDepth: 16, multiPvCount: 1 };
  const calls = [];
  const review = {
    summaries: {
      w: { accuracy: 81, averageCentipawnLoss: 55, counts: { blunder: 1, mistake: 1, inaccuracy: 2, miss: 0 } },
      b: { accuracy: 72, averageCentipawnLoss: 80, counts: { blunder: 2, mistake: 2, inaccuracy: 1, miss: 1 } }
    },
    records: [
      { color: 'w', classification: { type: 'good' } },
      { color: 'b', classification: { type: 'book' } }
    ]
  };
  const deps = {
    terminalPositionEvaluation: () => null,
    reviewGameInClient: async (_pgn, _depth, analyzeFn) => {
      const first = await analyzeFn('fen-a', 14, undefined, undefined, 3);
      const second = await analyzeFn('fen-b', 16, undefined, undefined, 1);
      calls.push(first, second);
      return review;
    },
    buildDnaReport: () => ({ dimensions: [] }),
    fallbackDimensionScore: () => ({ score: 50 })
  };
  const entry = {
    gameId: 'g-trace',
    bandKey: '1200',
    game: {
      id: 'g-trace',
      pgn: '1. e4 e5 *',
      white: { username: 'white', rating: 1250 },
      black: { username: 'black', rating: 1350 },
      timeClass: 'rapid'
    },
    trace: {
      analyses: [
        { fen: 'fen-a', depth: 14, multiPv: 3, result: storedA },
        { fen: 'fen-b', depth: 16, multiPv: 3, result: storedB }
      ]
    }
  };
  const sides = await rescoreTraceEntry(entry, deps, buildBands(100));
  assert.equal(calls.length, 2);
  assert.equal(calls[0], storedA);
  assert.equal(calls[1], storedB, 'falls back to the cached per-FEN analysis when multiPv differs');
  assert.equal(sides[0].bracket, '1200');
  assert.equal(sides[1].bracket, '1300');
  assert.equal(sides[0].accuracy, 81);
  assert.equal(sides[1].accuracy, 72);
  assert.equal(sides[0].overallScore, 50);

  const missing = {
    ...entry,
    trace: { analyses: [] }
  };
  await assert.rejects(() => rescoreTraceEntry(missing, deps, buildBands(100)), /Cached trace is missing analysis/);
});
