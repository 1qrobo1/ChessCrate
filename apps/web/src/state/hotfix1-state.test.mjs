import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAnalyzedGameDataset,
  buildAnalyzedGameDatasetAsync
} from './dna-game-analyzer.js';
import { buildDnaReport, buildDnaReportAsync } from './dna.js';
import { buildDnaEloProfile, buildDnaEloProfileAsync } from './dna-elo.js';
import {
  buildBlundersReport,
  buildBlundersReportAsync,
  buildClockReport,
  buildClockReportAsync,
  buildConversionReport,
  buildConversionReportAsync,
  buildOpeningsReport,
  buildOpeningsReportAsync,
  buildTacticsReport,
  buildTacticsReportAsync
} from './dna-reports.js';
import {
  gameFromReview,
  hasUsableStoredReview,
  usableFinalFen
} from './game-library.js';
import { normalizeGameKey } from './library.js';
import { collectLocalStorageTelemetry } from './local-backup.js';
import { dedupeLocalGames } from '../utils/local-games-dedupe.js';

const PLACEHOLDER_RE = /\b(NaN|Infinity|undefined|Lorem ipsum|TBD)\b|\[object Object\]/;

function collectLeaks(value, path = 'root', leaks = []) {
  if (typeof value === 'number' && !Number.isFinite(value)) leaks.push(`${path}=${value}`);
  else if (typeof value === 'string' && PLACEHOLDER_RE.test(value)) leaks.push(`${path}="${value.slice(0, 60)}"`);
  else if (Array.isArray(value)) value.forEach((item, index) => collectLeaks(item, `${path}[${index}]`, leaks));
  else if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) collectLeaks(entry, `${path}.${key}`, leaks);
  }
  return leaks;
}

let cachedScaleDataset = null;
// Lightweight deterministic 600-review fixture: every game has unique SAN
// tokens + headers (so canonical keys are distinct), clock comments in the
// PGN, and opening/time-control metadata without paying chess.js replay cost.
function makeLibraryAndGames(count) {
  if (cachedScaleDataset && cachedScaleDataset.library.length === count) return cachedScaleDataset;
  const timeControls = ['180+0', '300+3', '600+0', '60+0'];
  const openings = [
    { eco: 'C20', opening: 'King\'s Pawn Game' },
    { eco: 'B01', opening: 'Scandinavian Defense' },
    { eco: 'A40', opening: 'Queen\'s Pawn' },
    { eco: 'C50', opening: 'Italian Game' }
  ];
  const library = [];
  for (let i = 0; i < count; i += 1) {
    const color = i % 2 === 0 ? 'w' : 'b';
    const tc = timeControls[i % timeControls.length];
    const opening = openings[i % openings.length];
    const plies = 8;
    const records = [];
    const pgnParts = [];
    for (let ply = 0; ply < plies; ply += 1) {
      const san = `${ply % 2 === 0 ? 'e4' : 'e5'}g${i}m${ply}`;
      records.push({
        ply,
        moveNumber: Math.floor(ply / 2) + 1,
        san,
        uci: `${ply % 2 === 0 ? 'e2e4' : 'e7e5'}`,
        color: ply % 2 === 0 ? 'w' : 'b',
        fen: `fen-${i}-${ply}`,
        prevFen: `fen-${i}-${ply - 1}`,
        clock: 300 - ply * 5,
        classification: {
          type: ply === 5 ? 'blunder' : ply % 3 === 0 ? 'good' : 'book',
          beforeCp: 20,
          afterCp: ply === 5 ? -220 : 15,
          winDrop: ply === 5 ? 24 : 0,
          accuracy: ply === 5 ? 20 : 92,
          bestMoveUci: ply % 2 === 0 ? 'e2e4' : 'e7e5'
        }
      });
      pgnParts.push(`${ply % 2 === 0 ? `${Math.floor(ply / 2) + 1}. ` : ''}${san} [%clk 0:0${5 - Math.floor(ply / 60)}:${String(59 - ply).padStart(2, '0')}]`);
    }
    const headers = {
      White: color === 'w' ? 'ScaleTester' : `Opponent ${i}`,
      Black: color === 'b' ? 'ScaleTester' : `Opponent ${i}`,
      Result: i % 3 === 0 ? '1-0' : i % 3 === 1 ? '0-1' : '1/2-1/2',
      TimeControl: tc,
      ECO: opening.eco,
      Opening: opening.opening,
      Termination: 'Normal'
    };
    const pgn = `[Event "Fixture"]\n[White "${headers.White}"]\n[Black "${headers.Black}"]\n[Result "${headers.Result}"]\n\n${pgnParts.join(' ')} ${headers.Result}`;
    const playedAt = Date.UTC(2026, 0, 1) + i * 86_400_000;
    library.push({
      id: `scale-game-${i + 1}`,
      title: `${headers.White} vs ${headers.Black}`,
      playedAt,
      createdAt: playedAt,
      timeControl: tc,
      userColor: color,
      playerColor: color,
      review: { headers, pgn, records, finalFen: `fen-${i}-${plies - 1}` }
    });
  }
  const games = library.map((item) => {
    const sourceKey = normalizeGameKey(item);
    return {
      id: item.id,
      key: `pgn:${sourceKey}`,
      sourceKey,
      pgn: item.review.pgn,
      title: item.title,
      white: item.review.headers.White,
      black: item.review.headers.Black,
      playedAt: item.playedAt,
      timeControl: item.timeControl,
      userColor: item.userColor,
      review: item.review
    };
  });
  cachedScaleDataset = { library, games };
  return cachedScaleDataset;
}

test('HIGH-04: canonical game key aligns saved game rows with reviewed library entries', () => {
  const { library, games } = makeLibraryAndGames(600);
  const libraryKeys = new Set(library.map((item) => normalizeGameKey(item)));
  assert.equal(libraryKeys.size, 600);
  assert.ok(!libraryKeys.has(''));
  let matched = 0;
  for (const game of games) {
    assert.equal(normalizeGameKey(game), game.sourceKey);
    assert.ok(libraryKeys.has(normalizeGameKey(game)));
    matched += 1;
  }
  assert.equal(matched, 600);

  // Same game duplicated in both sources still yields one canonical key.
  assert.equal(normalizeGameKey(library[0]), normalizeGameKey(games[0]));
});

test('HIGH-04: local games dedupe counts 600 and preserves clock + opening data', () => {
  const { library, games } = makeLibraryAndGames(600);
  const merged = dedupeLocalGames({
    games,
    library,
    include: (game) => Boolean(game?.pgn),
    mapLibraryItem: (item) => ({
      pgn: item?.review?.pgn,
      white: item?.review?.headers?.White,
      black: item?.review?.headers?.Black,
      result: item?.review?.headers?.Result,
      eco: item?.review?.headers?.ECO,
      opening: item?.review?.headers?.Opening,
      timeControl: item?.review?.headers?.TimeControl,
      userColor: item?.userColor,
      featuredSide: item?.featuredSide
    })
  });
  assert.equal(merged.length, 600);

  const timed = dedupeLocalGames({
    games,
    library,
    include: (game) => Boolean(game?.pgn && game.pgn.includes('[%clk')),
    mapLibraryItem: (item) => ({
      pgn: item?.review?.pgn,
      timeControl: item?.review?.headers?.TimeControl,
      sourceKey: item?.sourceKey || item?.key || String(item?.id ?? ''),
      key: item?.key,
      id: item?.id,
      userColor: item?.userColor,
      featuredSide: item?.featuredSide
    })
  });
  assert.equal(timed.length, 600);
  assert.ok(timed.every((game) => game.pgn.includes('[%clk')));
  const openings = new Set(timed.map((game) => game.timeControl).filter(Boolean));
  assert.ok(openings.size > 1, 'time controls / opening buckets preserved');
  assert.ok(merged.every((game) => game.pgn && game.white && game.black));
});

test('HIGH-04: localStorage telemetry reports 600 saved games after dedupe', async () => {
  const { library, games } = makeLibraryAndGames(600);
  const telemetry = await collectLocalStorageTelemetry({ library, games });
  assert.equal(telemetry.savedGames, 600);
  assert.equal(telemetry.reviewedGames, 600);
  assert.ok(Number.isFinite(telemetry.blunderPuzzles));
});

test('HIGH-02: usableFinalFen derives final FEN from the last record without replay', () => {
  const review = {
    headers: { White: 'Alice', Black: 'Bob', Result: '1-0', TimeControl: '300+0' },
    pgn: '1. e4 e5 2. Nf3 Nc6 1-0',
    records: [
      { san: 'e4', uci: 'e2e4', fen: 'fen-1' },
      { san: 'e5', uci: 'e7e5', fen: 'fen-2' },
      { san: 'Nf3', uci: 'g1f3', fen: '  fen-3  ' },
      { san: 'Nc6', uci: 'b8c6', fen: '' }
    ]
  };
  assert.equal(usableFinalFen(review), 'fen-3');
  assert.equal(usableFinalFen({ ...review, finalFen: '  stored  ' }), 'stored');
  assert.equal(usableFinalFen({ records: [] }), '');
  assert.equal(usableFinalFen(null), '');
  assert.equal(hasUsableStoredReview(review), true);
  assert.equal(hasUsableStoredReview({
    headers: review.headers,
    records: [{ san: 'e4', uci: 'e2e4', fen: '' }]
  }), false);

  const game = gameFromReview({ id: 42, userColor: 'w', importSource: 'chesscom', review });
  assert.ok(game);
  assert.equal(game.finalFen, 'fen-3');
  assert.equal(game.key, `pgn:${game.sourceKey}`);
  assert.equal(game.sourceKey, normalizeGameKey({ review }));
});

test('HIGH-01: sync and async DNA builders return identical results at 600 games', async () => {
  const { library, games } = makeLibraryAndGames(600);
  const progress = {};
  const accountSync = null;
  const options = { library, games, progress, accountSync, timeControl: 'all', rangeDays: 0 };

  const datasetSync = buildAnalyzedGameDataset({ library, games, accountSync });
  const datasetAsync = await buildAnalyzedGameDatasetAsync({ library, games, accountSync });
  assert.deepEqual(datasetAsync, datasetSync);
  assert.equal(datasetSync.stockfishCount, 600);
  assert.equal(datasetSync.algorithmicCount, 0);
  assert.equal(datasetSync.items.length, 600);

  const dnaSync = buildDnaReport(datasetSync.items);
  const dnaAsync = await buildDnaReportAsync(datasetSync.items);
  assert.deepEqual(dnaAsync, dnaSync);

  const syncProfile = buildDnaEloProfile(options);
  let progressCalls = 0;
  const asyncProfile = await buildDnaEloProfileAsync({
    ...options,
    chunkBudgetMs: 4,
    onProgress: () => { progressCalls += 1; }
  });
  assert.deepEqual(asyncProfile, syncProfile);
  assert.ok(progressCalls > 0, 'async profile reports progress and yields');
  assert.equal(syncProfile.reviewedGames, 600);
  assert.equal(syncProfile.analyzedItems.length, 600);
  assert.deepEqual(collectLeaks(asyncProfile), []);

  const items = asyncProfile.analyzedItems;
  const pairs = [
    ['openings', buildOpeningsReport(items, asyncProfile), buildOpeningsReportAsync(items, asyncProfile)],
    ['conversion', buildConversionReport(items, asyncProfile), buildConversionReportAsync(items, asyncProfile)],
    ['clock', buildClockReport(items, asyncProfile), buildClockReportAsync(items, asyncProfile)],
    ['blunders', buildBlundersReport(items, asyncProfile), buildBlundersReportAsync(items, asyncProfile)],
    ['tactics', buildTacticsReport(items, asyncProfile), buildTacticsReportAsync(items, asyncProfile)]
  ];
  for (const [name, syncReport, asyncPromise] of pairs) {
    const asyncReport = await asyncPromise;
    assert.deepEqual(asyncReport, syncReport, `${name} async report matches sync`);
    const nonFinite = collectLeaks(asyncReport).filter((leak) => /=(NaN|Infinity|-?Infinity)$/.test(leak));
    assert.deepEqual(nonFinite, [], `${name} has no non-finite numbers`);
  }
});

test('HIGH-01/02: async builders honor AbortSignal and return null instead of partial data', async () => {
  const { library, games } = makeLibraryAndGames(40);
  const controller = new AbortController();
  controller.abort();

  assert.equal(await buildAnalyzedGameDatasetAsync({ library, games, signal: controller.signal }), null);
  assert.equal(await buildDnaEloProfileAsync({ library, games, signal: controller.signal }), null);
  assert.deepEqual(await buildDnaReportAsync([]), buildDnaReport([]));

  const profile = buildDnaEloProfile({ library, games, rangeDays: 0 });
  assert.equal(await buildDnaReportAsync(profile.analyzedItems, { signal: controller.signal }), null);
  assert.equal(await buildOpeningsReportAsync(profile.analyzedItems, profile, { signal: controller.signal }), null);
  assert.equal(await buildConversionReportAsync(profile.analyzedItems, profile, { signal: controller.signal }), null);
  assert.equal(await buildClockReportAsync(profile.analyzedItems, profile, { signal: controller.signal }), null);
  assert.equal(await buildBlundersReportAsync(profile.analyzedItems, profile, { signal: controller.signal }), null);
  assert.equal(await buildTacticsReportAsync(profile.analyzedItems, profile, { signal: controller.signal }), null);

  // Abort mid-flight: the promise resolves null and never emits a partial report.
  const mid = new AbortController();
  const pending = buildDnaEloProfileAsync({
    library,
    games,
    signal: mid.signal,
    chunkBudgetMs: 0,
    onProgress: () => mid.abort()
  });
  assert.equal(await pending, null);
});
