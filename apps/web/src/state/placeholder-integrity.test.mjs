import assert from 'node:assert/strict';
import test from 'node:test';
import { Chess } from 'chess.js';
import {
  buildOpeningsReport,
  buildBlundersReport,
  buildTacticsReportAsync,
  buildConversionReport,
  buildClockReport
} from './dna-reports.js';
import { buildDnaEloProfile } from './dna-elo.js';
import { computeDashboardAnalytics } from './dashboard-stats.js';
import { timePressureReport, accuracyTrend, mistakeTypeCounts, openingMistakeStats } from './dnaStats.js';
import {
  buildSideGameSummary,
  computeGameQuality,
  computeGameRating,
  eloForMetricValue,
  smoothedMetricAtElo
} from './game-rating.js';

const SAMPLE_LINES = [
  {
    opening: 'Italian Game',
    eco: 'C50',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3', 'Nf6', 'd3', 'd6', 'O-O', 'O-O', 'Re1', 'a6', 'Bb3', 'Ba7', 'Nbd2', 'h6', 'Nf1', 'Re8', 'Ng3', 'Be6']
  },
  {
    opening: 'Sicilian Defense',
    eco: 'B20',
    moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6', 'Be3', 'e6', 'f3', 'b5', 'Qd2', 'Nbd7', 'O-O-O', 'Bb7', 'g4', 'h6', 'h4', 'b4']
  },
  {
    opening: "Queen's Gambit Declined",
    eco: 'D30',
    moves: ['d4', 'd5', 'c4', 'e6', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e3', 'O-O', 'Nf3', 'h6', 'Bh4', 'b6', 'Bd3', 'Bb7', 'O-O', 'Nbd7', 'Rc1', 'c5', 'Qe2', 'dxc4']
  },
  {
    opening: 'Ruy Lopez',
    eco: 'C65',
    moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'Nf6', 'O-O', 'Nxe4', 'd4', 'Nd6', 'Bxc6', 'dxc6', 'dxe5', 'Nf5', 'Qxd8+', 'Kxd8', 'h3', 'Ke8', 'Nc3', 'Be7', 'Bf4', 'Be6']
  },
  {
    opening: 'Caro-Kann Defense',
    eco: 'B12',
    moves: ['e4', 'c6', 'd4', 'd5', 'e5', 'Bf5', 'Nf3', 'e6', 'Be2', 'c5', 'Be3', 'Qb6', 'Nc3', 'Nc6', 'O-O', 'cxd4', 'Nxd4', 'Nxd4', 'Bxd4', 'Bc5', 'Na4', 'Bxd4']
  },
  {
    opening: 'French Defense',
    eco: 'C00',
    moves: ['e4', 'e6', 'd4', 'd5', 'Nc3', 'Nf6', 'Bg5', 'Be7', 'e5', 'Nfd7', 'Bxe7', 'Qxe7', 'f4', 'O-O', 'Nf3', 'c5', 'Qd2', 'Nc6', 'O-O-O', 'a6', 'dxc5', 'Qxc5']
  }
];

function makeReviewedGame({ id, lineIdx, result = '1-0', playerColor = 'w', blunderAt = 14, accuracy = 82, clockBase = 300, dayOffset = 0 }) {
  const line = SAMPLE_LINES[lineIdx % SAMPLE_LINES.length];
  const chess = new Chess();
  const records = [];
  const clocks = [];
  let whiteClock = clockBase;
  let blackClock = clockBase;

  for (let i = 0; i < line.moves.length; i += 1) {
    const prevFen = chess.fen();
    const move = chess.move(line.moves[i]);
    const fen = chess.fen();
    const isBlunder = i === blunderAt;
    const isBook = i < 6;
    const beforeCp = isBlunder ? 180 : 30 + (i % 5) * 8;
    const afterCp = isBlunder ? -240 : 25 + (i % 4) * 10;
    const spent = 4 + (i % 7);
    if (move.color === 'w') {
      whiteClock = Math.max(10, whiteClock - spent);
      clocks.push(whiteClock);
    } else {
      blackClock = Math.max(10, blackClock - spent);
      clocks.push(blackClock);
    }
    records.push({
      ply: i + 1,
      moveNumber: Math.floor(i / 2) + 1,
      color: move.color,
      san: move.san,
      uci: `${move.from}${move.to}${move.promotion || ''}`,
      prevFen,
      fen,
      clockSeconds: move.color === 'w' ? whiteClock : blackClock,
      classification: {
        type: isBook ? 'book' : (isBlunder ? 'blunder' : 'good'),
        beforeCp,
        afterCp,
        loss: isBlunder ? 0.35 : 0.02,
        winDrop: isBlunder ? 35 : 2,
        bestMoveUci: `${move.from}${move.to}${move.promotion || ''}`
      }
    });
  }

  const ts = Date.UTC(2026, 10, 1 + dayOffset, 12, 0, 0);
  const pgn = `[Event "Test"]\n[Result "${result}"]\n[ECO "${line.eco}"]\n[Opening "${line.opening}"]\n[White "${playerColor === 'w' ? 'HeroPlayer' : 'OppPlayer'}"]\n[Black "${playerColor === 'b' ? 'HeroPlayer' : 'OppPlayer'}"]\n[TimeControl "300+0"]\n\n1. e4 e5 *`;

  return {
    id,
    title: `${line.opening} test game`,
    createdAt: ts,
    playedAt: ts,
    timeControl: '300+0',
    timeClass: 'blitz',
    userColor: playerColor,
    playerColor,
    result,
    eco: line.eco,
    opening: line.opening,
    review: {
      headers: {
        Event: 'Test',
        Result: result,
        ECO: line.eco,
        Opening: line.opening,
        White: playerColor === 'w' ? 'HeroPlayer' : 'OppPlayer',
        Black: playerColor === 'b' ? 'HeroPlayer' : 'OppPlayer',
        TimeControl: '300+0'
      },
      pgn,
      records,
      clocks,
      summary: {
        whiteAccuracy: accuracy,
        blackAccuracy: accuracy - 4,
        accuracy: { white: accuracy, black: accuracy - 4 }
      }
    }
  };
}

function makeBaselineDataset() {
  return [
    makeReviewedGame({ id: 'base-1', lineIdx: 0, result: '1-0', playerColor: 'w', blunderAt: 14, accuracy: 84, dayOffset: 0 }),
    makeReviewedGame({ id: 'base-2', lineIdx: 1, result: '0-1', playerColor: 'w', blunderAt: 16, accuracy: 74, dayOffset: 1 }),
    makeReviewedGame({ id: 'base-3', lineIdx: 2, result: '1-0', playerColor: 'b', blunderAt: 15, accuracy: 79, dayOffset: 2 }),
    makeReviewedGame({ id: 'base-4', lineIdx: 3, result: '0-1', playerColor: 'b', blunderAt: 13, accuracy: 88, dayOffset: 3 }),
    makeReviewedGame({ id: 'base-5', lineIdx: 4, result: '1-0', playerColor: 'w', blunderAt: -1, accuracy: 91, dayOffset: 4 }),
    makeReviewedGame({ id: 'base-6', lineIdx: 5, result: '1/2-1/2', playerColor: 'w', blunderAt: 12, accuracy: 76, dayOffset: 5 })
  ];
}

function makePollutedRecords() {
  const polluted = [];
  for (let i = 0; i < 25; i += 1) {
    const mode = i % 5;
    if (mode === 0) {
      // Unreviewed stub with missing review and placeholder opening/name
      polluted.push({
        id: `poll-stub-${i}`,
        title: '?',
        opening: '?',
        eco: null,
        result: '*',
        white: 'Unknown',
        black: 'Unknown',
        review: null,
        accuracy: null,
        clocks: null
      });
    } else if (mode === 1) {
      // Empty records array, accuracy=0, clocks=[]
      polluted.push({
        id: `poll-empty-${i}`,
        title: 'Unknown Opening',
        opening: 'Unknown',
        eco: '',
        result: '1-0',
        review: {
          headers: { Opening: '?', White: 'HeroPlayer', Black: 'TBD' },
          records: [],
          clocks: [],
          summary: { whiteAccuracy: 0, blackAccuracy: 0, accuracy: { white: 0, black: 0 } }
        }
      });
    } else if (mode === 2) {
      // Malformed FENs, NaN / Infinity / null evals, null record holes
      polluted.push({
        id: `poll-badfen-${i}`,
        title: 'Corrupted record test',
        opening: '',
        eco: null,
        result: '0-1',
        userColor: 'w',
        review: {
          headers: { Opening: '', White: 'HeroPlayer', Black: 'Anon' },
          records: [
            null,
            {
              ply: 1,
              moveNumber: 1,
              color: 'w',
              san: 'e4',
              uci: 'e2e4',
              prevFen: 'not-a-valid-fen',
              fen: 'also-broken/fen/123',
              clockSeconds: NaN,
              classification: { type: 'blunder', beforeCp: NaN, afterCp: Infinity, winDrop: NaN, loss: -Infinity }
            },
            {
              ply: 2,
              moveNumber: 1,
              color: 'b',
              san: 'e5',
              uci: 'e7e5',
              prevFen: '',
              fen: null,
              classification: { type: 'mistake', beforeCp: null, afterCp: undefined, winDrop: undefined }
            }
          ],
          clocks: [NaN, null, Infinity],
          summary: { whiteAccuracy: NaN, blackAccuracy: Infinity, accuracy: { white: NaN, black: null } }
        }
      });
    } else if (mode === 3) {
      // Clockless game stub with partial metadata
      polluted.push({
        id: `poll-noclock-${i}`,
        title: 'Clockless stub',
        opening: '?',
        eco: null,
        result: '1-0',
        userColor: 'w',
        review: {
          headers: { White: 'HeroPlayer', Black: 'Someone' },
          records: [
            {
              ply: 1,
              moveNumber: 1,
              color: 'w',
              san: 'd4',
              uci: 'd2d4',
              prevFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
              fen: 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq d3 0 1',
              classification: { type: 'good', beforeCp: 20, afterCp: 20, winDrop: 0 }
            }
          ],
          clocks: null,
          summary: { whiteAccuracy: null, blackAccuracy: null }
        }
      });
    } else {
      // Completely degenerate entry
      polluted.push(null);
    }
  }
  return polluted;
}

function assertCleanValue(value, path = 'root', seen = new WeakSet()) {
  if (value === null || value === undefined) return;
  if (typeof value === 'number') {
    assert.ok(Number.isFinite(value), `Non-finite number (${value}) at ${path}`);
    return;
  }
  if (typeof value === 'string') {
    assert.ok(!/\[object Object\]/.test(value), `Leaked [object Object] at ${path}`);
    assert.ok(!/(^|[^a-zA-Z])NaN([^a-zA-Z]|$)/.test(value), `Leaked NaN string ("${value}") at ${path}`);
    assert.ok(!/(^|[^a-zA-Z])Infinity([^a-zA-Z]|$)/.test(value), `Leaked Infinity string ("${value}") at ${path}`);
    return;
  }
  if (typeof value === 'object') {
    if (seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      for (let i = 0; i < value.length; i += 1) {
        assertCleanValue(value[i], `${path}[${i}]`, seen);
      }
    } else {
      for (const [k, v] of Object.entries(value)) {
        // Skip raw fixture references (`review`) to avoid failing on intentionally injected test inputs
        if (k === 'review') continue;
        assertCleanValue(v, `${path}.${k}`, seen);
      }
    }
  }
}

test('placeholder-integrity: reports and analytics never crash or emit NaN/Infinity/[object Object] on polluted data', async () => {
  const baseline = makeBaselineDataset();
  const polluted = [...baseline, ...makePollutedRecords()];
  const safePolluted = polluted.filter(Boolean);

  const profileA = buildDnaEloProfile({ library: baseline, games: [], progress: {}, accountSync: null });
  const profileB = buildDnaEloProfile({ library: safePolluted, games: [], progress: {}, accountSync: null });

  assertCleanValue(profileA, 'profileA');
  assertCleanValue(profileB, 'profileB');

  const openingsA = buildOpeningsReport(baseline, profileA);
  const openingsB = buildOpeningsReport(safePolluted, profileB);
  assertCleanValue(openingsA, 'openingsA');
  assertCleanValue(openingsB, 'openingsB');

  const blundersA = buildBlundersReport(baseline, profileA);
  const blundersB = buildBlundersReport(safePolluted, profileB);
  assertCleanValue(blundersA, 'blundersA');
  assertCleanValue(blundersB, 'blundersB');

  const tacticsA = await buildTacticsReportAsync(baseline, profileA, { chunkBudgetMs: 16 });
  const tacticsB = await buildTacticsReportAsync(safePolluted, profileB, { chunkBudgetMs: 16 });
  assertCleanValue(tacticsA, 'tacticsA');
  assertCleanValue(tacticsB, 'tacticsB');

  const conversionA = buildConversionReport(baseline, profileA);
  const conversionB = buildConversionReport(safePolluted, profileB);
  assertCleanValue(conversionA, 'conversionA');
  assertCleanValue(conversionB, 'conversionB');

  const clockA = buildClockReport(baseline, profileA);
  const clockB = buildClockReport(safePolluted, profileB);
  assertCleanValue(clockA, 'clockA');
  assertCleanValue(clockB, 'clockB');

  const dashA = computeDashboardAnalytics({ library: baseline, games: [], accountSync: null });
  const dashB = computeDashboardAnalytics({ library: safePolluted, games: [], accountSync: null });
  assertCleanValue(dashA, 'dashA');
  assertCleanValue(dashB, 'dashB');

  // Verify dnaStats helpers handle polluted inputs without NaN
  const idA = baseline.map((item) => ({ item, color: item.playerColor }));
  const idB = safePolluted.map((item) => ({ item, color: item?.playerColor || 'w' }));
  assertCleanValue(timePressureReport(idA), 'timePressureA');
  assertCleanValue(timePressureReport(idB), 'timePressureB');
  assertCleanValue(accuracyTrend(idA), 'accuracyTrendA');
  assertCleanValue(accuracyTrend(idB), 'accuracyTrendB');
  assertCleanValue(mistakeTypeCounts(baseline[0].review.records), 'mistakeCountsA');
  assertCleanValue(mistakeTypeCounts(safePolluted.flatMap((g) => g?.review?.records || [])), 'mistakeCountsB');
  assertCleanValue(openingMistakeStats(idA), 'openingMistakeA');
  assertCleanValue(openingMistakeStats(idB), 'openingMistakeB');
});

test('placeholder-integrity: Game Rating and Game Quality never leak NaN/undefined on malformed or unreviewed inputs', () => {
  // Curve helpers stay finite across and beyond the benchmark range.
  for (const elo of [-100, 0, 500, 1100, 1500, 2550, 4000, NaN, '1500', null]) {
    for (const metric of ['accuracy', 'acpl', 'blundersPerGame', 'mistakesPerGame']) {
      assertCleanValue(smoothedMetricAtElo(metric, elo), `curve.${metric}@${elo}`);
    }
  }
  for (const value of [-50, 0, 50, 76.23, 77.46, 100, 150, 9999, NaN, 'NaN', null, undefined, '']) {
    for (const metric of ['accuracy', 'acpl', 'blundersPerGame', 'mistakesPerGame']) {
      const elo = eloForMetricValue(metric, value);
      assert.ok(elo === null || Number.isFinite(elo), `eloForMetricValue(${metric}, ${value}) must be finite or null, got ${elo}`);
    }
  }

  // Unreviewed / empty / malformed side stats: null or finite, never NaN/undefined.
  const malformedStats = [
    null, undefined, {}, [], 'accuracy 80', 42, true,
    { accuracy: null, acpl: undefined },
    { accuracy: NaN, acpl: NaN, blundersPerGame: NaN, mistakesPerGame: NaN },
    { accuracy: Infinity, acpl: -Infinity },
    { accuracy: 'NaN', acpl: 'Infinity', blundersPerGame: '?', mistakesPerGame: '' },
    { accuracy: -10, acpl: -5, blundersPerGame: -1, mistakesPerGame: -3 },
    { accuracy: 500, acpl: 99999, blundersPerGame: 500, mistakesPerGame: 500 },
    { accuracy: '80%', acpl: '70 cp', blundersPerGame: '1 blunder' },
    { accuracy: 80, acpl: 60, blundersPerGame: 1, mistakesPerGame: 2, knownRating: '?', moves: 'many' },
    { accuracy: 80, knownRating: 1500, moves: NaN },
    { accuracy: 80, knownRating: Infinity, moves: -50 }
  ];
  for (const stats of malformedStats) {
    let rating = null;
    try {
      rating = computeGameRating(stats, { knownRating: '?', result: '', moves: NaN });
    } catch (_error) {
      assert.fail(`computeGameRating threw on malformed stats: ${String(stats)}`);
    }
    assert.ok(rating === null || (typeof rating === 'number' && Number.isFinite(rating)), `rating must be null or finite, got ${rating}`);
    assertCleanValue(rating, 'rating');
  }
  assert.equal(computeGameRating(null), null);
  assert.equal(computeGameRating({}), null);
  assert.equal(computeGameRating({ accuracy: 'NaN' }), null);

  // Quality tiers: null or a clean object with finite strings only.
  const malformedCounts = [
    null, undefined, 'blunder', 42, [],
    {},
    { blunder: NaN, mistake: Infinity, miss: 'NaN', inaccuracy: null, book: 20 },
    { blunder: -3, mistake: -1, inaccuracy: -2 },
    { blunder: '1', mistake: '2 blunders', inaccuracy: undefined },
    { blunder: 1e9, mistake: 1e9, inaccuracy: 1e9, book: 10 }
  ];
  for (const counts of malformedCounts) {
    for (const options of [undefined, null, {}, { nonBookMoves: NaN, accuracy: NaN }, { nonBookMoves: -5 }]) {
      let quality = null;
      try {
        quality = computeGameQuality(counts, options);
      } catch (_error) {
        assert.fail(`computeGameQuality threw on malformed counts: ${JSON.stringify(counts)}`);
      }
      assertCleanValue(quality, 'quality');
      if (quality !== null) {
        assert.equal(typeof quality.tier, 'string');
        assert.equal(typeof quality.label, 'string');
        assert.equal(typeof quality.tone, 'string');
        assert.equal(typeof quality.reason, 'string');
        assert.ok(!/undefined|null/.test(quality.reason), `quality reason leaked placeholder text: ${quality.reason}`);
        assert.ok(!/undefined|null/.test(quality.label), `quality label leaked placeholder text: ${quality.label}`);
      }
    }
  }
  assert.equal(computeGameQuality(null), null);
  assert.equal(computeGameQuality('blunder'), null);
  assert.equal(computeGameQuality({}, { nonBookMoves: 0 }).tier, 'too-short');

  // Whole-review adapter: baseline, polluted and degenerate reviews stay clean.
  const baseline = makeBaselineDataset();
  const polluted = makePollutedRecords();
  for (const review of [
    ...baseline.map((item) => item?.review),
    ...polluted.map((item) => item?.review),
    null, {}, { records: null, summaries: null, headers: null, pgn: null },
    { records: [null, {}, { color: 'w' }], summaries: { w: { accuracy: 'NaN' } }, headers: { WhiteElo: '?' } }
  ]) {
    for (const color of ['w', 'b']) {
      let summary = null;
      try {
        summary = buildSideGameSummary(review, color);
      } catch (_error) {
        assert.fail(`buildSideGameSummary threw for color ${color}`);
      }
      assertCleanValue(summary, `sideSummary.${color}`);
      if (summary) {
        assert.ok(summary.rating === null || Number.isFinite(summary.rating), `summary rating must be finite or null, got ${summary.rating}`);
        assert.ok(summary.quality === null || typeof summary.quality === 'object');
      }
    }
  }
});

test('placeholder-integrity: cross-variable non-contamination (stubs/clockless/NaN evals do not dilute valid stats)', () => {
  const baseline = makeBaselineDataset();
  const polluted = [...baseline, ...makePollutedRecords()].filter(Boolean);

  const dashA = computeDashboardAnalytics({ library: baseline, games: [], accountSync: null });
  const dashB = computeDashboardAnalytics({ library: polluted, games: [], accountSync: null });

  // Unreviewed/zero/NaN accuracy stubs must NOT drag down valid average accuracy drastically
  if (Number.isFinite(dashA.avgAccuracy) && dashA.avgAccuracy !== null) {
    assert.ok(dashB.avgAccuracy !== null && Number.isFinite(dashB.avgAccuracy));
    const delta = Math.abs(dashB.avgAccuracy - dashA.avgAccuracy);
    assert.ok(
      delta <= 10,
      `Dashboard avgAccuracy was corrupted by placeholder stubs: baseline=${dashA.avgAccuracy}, polluted=${dashB.avgAccuracy}`
    );
  }

  // Clockless games must NOT dilute clock/pacing report into 0s averages
  const profileA = buildDnaEloProfile({ library: baseline, games: [], progress: {}, accountSync: null });
  const profileB = buildDnaEloProfile({ library: polluted, games: [], progress: {}, accountSync: null });
  const clockA = buildClockReport(baseline, profileA);
  const clockB = buildClockReport(polluted, profileB);

  assert.equal(
    clockB.gamesWithClocks ?? clockA.gamesWithClocks,
    clockA.gamesWithClocks,
    'Clockless placeholder stubs must not inflate clocked game count'
  );

  // Tactics count should stay finite and not crash or explode with NaN
  const openingsA = buildOpeningsReport(baseline, profileA);
  const openingsB = buildOpeningsReport(polluted, profileB);
  assert.ok(
    openingsB.gamesCount >= openingsA.gamesCount,
    'Valid games must still be counted in openings report'
  );
  // Ensure "?" / "Unknown" opening stubs do not become the #1 topWeapon opening
  if (openingsB.topWeapon?.name) {
    assert.ok(
      !/^(\?|unknown|)$/i.test(String(openingsB.topWeapon.name).trim()),
      `Placeholder opening leaked as topWeapon: ${openingsB.topWeapon.name}`
    );
  }
});
