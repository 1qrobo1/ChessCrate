import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findSavedReview,
  mergeReviewLibraries,
  normalizeLibrary,
  normalizeLibraryEntry,
  pgnKeyFromParsed
} from './library.js';
import { computeDashboardAnalytics } from './dashboard-stats.js';
import { parsePgnText } from './game-library.js';
import { ONBOARDING_DEMO_PGNS } from '../data/demo-game.js';
import { persistCompletedReviewToUnifiedStore } from './background-review-queue.js';

const HEADERS = { White: 'Paul Morphy', Black: 'Duke Karl & Count Isouard', Result: '1-0', Opening: 'Philidor Defense' };
const TITLE = 'Paul Morphy vs Duke Karl & Count Isouard';

function sampleReview() {
  const records = [
    { color: 'w', san: 'e4', uci: 'e2e4', ply: 0, prevFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', classification: { type: 'book', accuracy: 95 } },
    { color: 'b', san: 'e5', uci: 'e7e5', ply: 1, prevFen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', classification: { type: 'book', accuracy: 96 } }
  ];
  return { pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 *', headers: HEADERS, records, summaries: { w: { accuracy: 82.5 }, b: { accuracy: 84.1 } }, finalFen: records[1].fen };
}

test('normalizeLibraryEntry upgrades legacy flat background-review entries', () => {
  const review = sampleReview();
  const legacy = {
    id: 42,
    sourceKey: pgnKeyFromParsed(HEADERS, review.records, review.pgn),
    provider: 'demo',
    username: 'Paul Morphy',
    ...review
  };
  const normalized = normalizeLibraryEntry(legacy);
  assert.equal(normalized.title, TITLE);
  assert.deepEqual(normalized.review.records, review.records);
  assert.equal(normalized.review.headers.White, 'Paul Morphy');
  assert.equal(normalized.review.summaries.w.accuracy, 82.5);
  assert.equal(normalized.pgn, undefined);
  assert.deepEqual(normalizeLibrary([legacy])[0], normalized);
  assert.equal(findSavedReview([legacy], legacy.sourceKey)?.id, 42);
});

test('persistCompletedReviewToUnifiedStore saves a nested review entry with real identity fields', async () => {
  const store = new Map();
  const previousStorage = globalThis.localStorage;
  const previousWindow = globalThis.window;
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)); },
    removeItem: (key) => { store.delete(key); }
  };
  globalThis.window = { indexedDB: null };
  try {
    const parsed = parsePgnText(ONBOARDING_DEMO_PGNS[0]);
    const game = parsed.games[0];
    assert.ok(game, 'demo PGN should parse');
    const review = { ...sampleReview(), pgn: game.pgn, headers: { ...reviewHeaders(game) } };
    const entry = persistCompletedReviewToUnifiedStore({
      pgn: game.pgn,
      provider: 'demo',
      white: game.white,
      black: game.black,
      username: game.white,
      userColor: 'w',
      featuredSide: 'white',
      externalId: 'demo-onboarding-1'
    }, review);
    assert.equal(entry.title, 'Paul Morphy vs Duke Karl & Count Isouard');
    assert.equal(entry.importSource, 'demo');
    assert.equal(entry.username, 'Paul Morphy');
    assert.equal(entry.userColor, 'w');
    assert.equal(entry.featuredSide, 'white');
    assert.equal(entry.review.records.length, 2);
    assert.equal(entry.review.headers.Result, '1-0');
    const merged = mergeReviewLibraries([entry], []);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].review.records.length, 2);
    assert.equal(merged[0].userColor, 'w');
    assert.equal(merged[0].featuredSide, 'white');
    // Wait for the async localStorage fallback write, then confirm stored shape.
    await new Promise((resolve) => setTimeout(resolve, 30));
    const stored = JSON.parse(store.get('openchesscoach.library') || '[]');
    assert.equal(stored.length, 1);
    assert.equal(stored[0].review.records.length, 2);
    assert.equal(stored[0].userColor, 'w');
    assert.equal(stored[0].featuredSide, 'white');
  } finally {
    if (previousStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previousStorage;
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});

function reviewHeaders(game) {
  return {
    White: game.white,
    Black: game.black,
    Result: game.result,
    Opening: game.opening || 'Philidor Defense'
  };
}

test('dashboard analytics and review lookup agree after normalizing legacy entries', () => {
  const review = sampleReview();
  const item = normalizeLibraryEntry({
    id: 7,
    sourceKey: pgnKeyFromParsed(HEADERS, review.records, review.pgn),
    provider: 'demo',
    username: 'Paul Morphy',
    featuredSide: 'white',
    userColor: 'w',
    ...review
  });
  const game = {
    key: `demo:${item.sourceKey}`,
    sourceKey: item.sourceKey,
    pgn: review.pgn,
    white: 'Paul Morphy',
    black: 'Duke Karl & Count Isouard',
    result: '1-0',
    outcome: 'win',
    userColor: 'w',
    featuredSide: 'white',
    username: 'Paul Morphy'
  };
  const analytics = computeDashboardAnalytics({ library: [item], games: [game], progress: {} });
  assert.equal(analytics.overview.gamesReviewed, 1);
  assert.equal(analytics.overview.totalGamesTracked, 1);
  assert.equal(analytics.overview.avgAccuracy, 82.5);
  assert.equal(analytics.recentGames.length, 1);
  assert.equal(analytics.recentGames[0].title, TITLE);
  assert.equal(analytics.overview.record.wins, 1);
  assert.equal(analytics.overview.record.losses, 0);
});
