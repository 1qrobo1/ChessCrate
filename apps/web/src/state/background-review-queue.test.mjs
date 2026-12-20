import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CORAL_THREAT_COLOR,
  createBackgroundReviewQueue,
  extractBlundersFromReview,
  fetchRecentProviderGames
} from './background-review-queue.js';

function createMemoryQueueStorage() {
  const jobs = new Map();
  const blunders = new Map();
  return {
    jobs,
    blunders,
    async getAllJobs() { return [...jobs.values()]; },
    async putJobs(list) { for (const item of list) jobs.set(item.id, { ...item }); },
    async getAllBlunders() { return [...blunders.values()]; },
    async putBlunders(list) { for (const item of list) blunders.set(item.id, { ...item }); },
    async clear() { jobs.clear(); blunders.clear(); }
  };
}

const SAMPLE_BLUNDER_REVIEW = {
  pgn: '[White "Alice"]\n[Black "Bob"]\n[Result "0-1"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 *',
  headers: { White: 'Alice', Black: 'Bob', WhiteElo: '1450', BlackElo: '1480', Result: '0-1', TimeControl: '600+0' },
  records: [
    {
      color: 'w',
      san: 'Nxe5',
      uci: 'f3e5',
      prevFen: 'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 4',
      fen: 'r1bqkbnr/pppp1ppp/8/4N3/2BnP3/8/PPPP1PPP/RNBQK2R b KQkq - 0 4',
      engineBefore: { rawCp: 120, bestMoveUci: 'f3d4' },
      engineAfter: { rawCp: -280, bestMoveUci: 'd8g5' },
      classification: { type: 'blunder', centipawnLoss: 400, loss: 0.34, winDrop: 34 }
    },
    {
      color: 'b',
      san: 'Qg5',
      uci: 'd8g5',
      prevFen: 'r1bqkbnr/pppp1ppp/8/4N3/2BnP3/8/PPPP1PPP/RNBQK2R b KQkq - 0 4',
      fen: 'r1b1kbnr/pppp1ppp/8/4N1q1/2BnP3/8/PPPP1PPP/RNBQK2R w KQkq - 1 5',
      engineBefore: { rawCp: -280, bestMoveUci: 'd8g5' },
      engineAfter: { rawCp: -280, bestMoveUci: 'e5f7' },
      classification: { type: 'best', centipawnLoss: 0, loss: 0, winDrop: 0 }
    }
  ]
};

test('extractBlundersFromReview emits playable puzzle with Coral #FF7570 threat arrow and filters by player username', () => {
  const whitePuzzles = extractBlundersFromReview(SAMPLE_BLUNDER_REVIEW, {
    username: 'Alice',
    provider: 'chesscom',
    gameKey: 'chesscom:123',
    url: 'https://www.chess.com/game/live/123'
  });
  assert.equal(whitePuzzles.length, 1);
  const p = whitePuzzles[0];
  assert.equal(p.fen, SAMPLE_BLUNDER_REVIEW.records[0].prevFen);
  assert.equal(p.bestMoveUci, 'f3d4');
  assert.equal(p.bestMoveSan, 'Nxd4');
  assert.equal(p.playedBlunderUci, 'f3e5');
  assert.equal(p.playedBlunderSan, 'Nxe5');
  assert.equal(p.threatArrow.color, CORAL_THREAT_COLOR);
  assert.equal(p.threatArrow.color, '#FF7570');
  assert.equal(p.threatArrow.from, 'd8');
  assert.equal(p.threatArrow.to, 'g5');
  assert.equal(p.threatArrow.san, 'Qg5');
  assert.equal(p.gameMeta.provider, 'chesscom');
  assert.equal(p.gameMeta.white, 'Alice');

  // Black ('Bob') had no blunders in this game
  const blackPuzzles = extractBlundersFromReview(SAMPLE_BLUNDER_REVIEW, { username: 'Bob' });
  assert.equal(blackPuzzles.length, 0);
});

test('fetchRecentProviderGames fetches directly from Chess.com and Lichess APIs without apps/api', async () => {
  const urls = [];
  const fakeFetch = async (url) => {
    urls.push(url);
    if (url.includes('api.chess.com') && url.endsWith('/archives')) {
      return { ok: true, json: async () => ({ archives: ['https://api.chess.com/pub/player/alice/games/2026/12'] }) };
    }
    if (url.includes('api.chess.com')) {
      return {
        ok: true,
        json: async () => ({
          games: [{ url: 'https://www.chess.com/game/live/99', rules: 'chess', pgn: '[White "Alice"]\n[Black "Bob"]\n\n1. e4 e5 *' }]
        })
      };
    }
    if (url.includes('lichess.org')) {
      return {
        ok: true,
        text: async () => JSON.stringify({ id: 'abc12345', variant: 'standard', pgn: '[White "Alice"]\n[Black "Bob"]\n\n1. d4 d5 *' })
      };
    }
    return { ok: false, status: 404 };
  };

  const ccGames = await fetchRecentProviderGames({ provider: 'chesscom', username: 'Alice', limit: 5, fetchImpl: fakeFetch });
  assert.equal(ccGames.length, 1);
  assert.equal(ccGames[0].provider, 'chesscom');

  const liGames = await fetchRecentProviderGames({ provider: 'lichess', username: 'Alice', limit: 5, fetchImpl: fakeFetch });
  assert.equal(liGames.length, 1);
  assert.equal(liGames[0].provider, 'lichess');
  assert.ok(urls.every((u) => u.startsWith('https://api.chess.com/') || u.startsWith('https://lichess.org/')));
});

test('createBackgroundReviewQueue evaluates games one-by-one, persists to store, streams blunders live, and resumes persisted jobs', async () => {
  const storage = createMemoryQueueStorage();
  const persisted = [];
  const streamedBlunders = [];
  let disposed = 0;

  const fakePool = {
    createReviewSession() {
      return {
        concurrency: 2,
        prewarm: async () => [],
        analyze: async () => ({ rawCp: 0, bestMoveUci: 'e2e4', depth: 14, alternatives: [] }),
        dispose: () => { disposed += 1; }
      };
    }
  };

  const fakeReviewGame = async (pgn) => ({
    ...SAMPLE_BLUNDER_REVIEW,
    pgn
  });

  const queue = createBackgroundReviewQueue({
    storage,
    pool: fakePool,
    reviewGameFn: fakeReviewGame,
    persistResultFn: (job, review) => {
      persisted.push(job.id);
      return review;
    },
    yieldFn: async () => {}
  });

  queue.subscribeBlunders((puzzle) => streamedBlunders.push(puzzle));

  await queue.enqueueGames([
    { key: 'g1', pgn: '[White "Alice"]\n[Black "Bob"]\n\n1. e4 e5 *', provider: 'chesscom', username: 'Alice' },
    { key: 'g2', pgn: '[White "Alice"]\n[Black "Carl"]\n\n1. d4 d5 *', provider: 'chesscom', username: 'Alice' }
  ], { autoStart: false });

  await queue.start();

  assert.deepEqual(persisted, ['g1', 'g2']);
  assert.equal(streamedBlunders.length, 2);
  assert.equal(streamedBlunders[0].threatArrow.color, '#FF7570');
  assert.equal(queue.status().completed, 2);
  assert.equal(queue.status().blunderCount, 2);
  assert.equal(queue.consumeNextBlunder()?.id, streamedBlunders[0].id);
  assert.equal(queue.consumeNextBlunder()?.id, streamedBlunders[1].id);
  assert.equal(queue.consumeNextBlunder(), null);
  assert.ok(disposed >= 1);

  // Fresh queue instance hydrates persisted jobs & blunders from storage
  const queue2 = createBackgroundReviewQueue({ storage, pool: fakePool, yieldFn: async () => {} });
  await queue2.hydrate();
  assert.equal(queue2.status().completed, 2);
  assert.equal(queue2.getBlunders().length, 2);
});

test('importAndEnqueue persists all fetched games (>6) while auto-queuing only 6 unreviewed games', async () => {
  const storage = createMemoryQueueStorage();
  const persistedLibraryGames = [];
  const sampleGames = Array.from({ length: 12 }, (_, idx) => {
    const n = idx + 1;
    return {
      key: `chesscom:game-${n}`,
      sourceKey: `sk-${n}`,
      externalId: `game-${n}`,
      provider: 'chesscom',
      username: 'Alice',
      pgn: `[White "Alice"]\n[Black "Opp${n}"]\n[Result "1-0"]\n\n1. e4 e5 ${n}. Nf3 Nc6 *`
    };
  });

  const fakePool = {
    createReviewSession() {
      return {
        concurrency: 1,
        prewarm: async () => [],
        analyze: async () => ({ rawCp: 0, bestMoveUci: 'e2e4', depth: 10, alternatives: [] }),
        dispose: () => {}
      };
    }
  };

  const queue = createBackgroundReviewQueue({
    storage,
    pool: fakePool,
    fetchGamesFn: async ({ limit }) => {
      assert.ok(limit >= 50, `Expected decoupled account fetch limit >= 50, got ${limit}`);
      return sampleGames;
    },
    persistGamesFn: (games) => {
      persistedLibraryGames.push(...games);
    },
    getReviewedKeysFn: () => ['sk-1'],
    reviewGameFn: async (pgn) => ({ ...SAMPLE_BLUNDER_REVIEW, pgn }),
    persistResultFn: (_job, review) => review,
    yieldFn: async () => {}
  });

  const result = await queue.importAndEnqueue({
    provider: 'chesscom',
    username: 'Alice',
    autoStart: false
  });

  assert.equal(result.fetchedCount, 12);
  assert.equal(persistedLibraryGames.length, 12);
  assert.equal(result.enqueuedCount, 6);
  assert.equal(result.unreviewedCount, 5);
  assert.deepEqual(
    result.enqueuedGames.map((g) => g.sourceKey),
    ['sk-2', 'sk-3', 'sk-4', 'sk-5', 'sk-6', 'sk-7']
  );

  await queue.start();
  assert.equal(queue.status().total, 6);
  assert.equal(queue.status().completed, 6);
});

test('fetchRecentProviderGames walks backward across Chess.com archives and supports beforeTimestamp/excludeKeys for Chess.com and Lichess', async () => {
  const seenUrls = [];
  const baseSec = Math.floor(Date.UTC(2026, 11, 15, 12, 0, 0) / 1000);
  const novSec = Math.floor(Date.UTC(2026, 10, 20, 12, 0, 0) / 1000);
  const octSec = Math.floor(Date.UTC(2026, 9, 10, 12, 0, 0) / 1000);

  const ccMoves = ['1. e4 e5 2. Nf3 Nc6', '1. d4 d5 2. c4 e6', '1. c4 c5 2. Nc3 Nc6', '1. Nf3 Nf6 2. g3 g6', '1. e4 c5 2. Nf3 d6'];
  const makeCcGame = (id, endSec) => ({
    url: `https://www.chess.com/game/live/${id}`,
    uuid: `uuid-${id}`,
    rules: 'chess',
    end_time: endSec,
    white: { username: 'Alice' },
    black: { username: `Bob${id}` },
    pgn: `[Event "Live Chess"]\n[Site "Chess.com"]\n[White "Alice"]\n[Black "Bob${id}"]\n[Result "1-0"]\n\n${ccMoves[(id - 1) % ccMoves.length]} 1-0`
  });

  const fakeFetch = async (url) => {
    seenUrls.push(url);
    if (url.endsWith('/archives')) {
      return {
        ok: true,
        json: async () => ({
          archives: [
            'https://api.chess.com/pub/player/alice/games/2026/10',
            'https://api.chess.com/pub/player/alice/games/2026/11',
            'https://api.chess.com/pub/player/alice/games/2026/12'
          ]
        })
      };
    }
    if (url.endsWith('/2026/12')) {
      return { ok: true, json: async () => ({ games: [makeCcGame(1, baseSec - 60), makeCcGame(2, baseSec)] }) };
    }
    if (url.endsWith('/2026/11')) {
      return { ok: true, json: async () => ({ games: [makeCcGame(3, novSec), makeCcGame(4, novSec - 10)] }) };
    }
    if (url.endsWith('/2026/10')) {
      return { ok: true, json: async () => ({ games: [makeCcGame(5, octSec)] }) };
    }
    if (url.includes('lichess.org/api/games/user/')) {
      const lines = [
        JSON.stringify({ id: 'li1', variant: 'standard', lastMoveAt: 3000, pgn: '[White "Alice"]\n[Black "B1"]\n\n1. e4 e5 *' }),
        JSON.stringify({ id: 'li2', variant: 'standard', lastMoveAt: 2000, pgn: '[White "Alice"]\n[Black "B2"]\n\n1. d4 d5 *' }),
        JSON.stringify({ id: 'li3', variant: 'standard', lastMoveAt: 1000, pgn: '[White "Alice"]\n[Black "B3"]\n\n1. c4 c5 *' })
      ];
      return { ok: true, text: async () => lines.join('\n') };
    }
    return { ok: false, status: 404 };
  };

  // Multi-month backward walk
  const recent = await fetchRecentProviderGames({
    provider: 'chesscom',
    username: 'Alice',
    limit: 4,
    fetchImpl: fakeFetch
  });
  assert.equal(recent.length, 4);
  assert.deepEqual(recent.map((g) => g.externalId), ['uuid-2', 'uuid-1', 'uuid-3', 'uuid-4']);

  // Load older using oldest timestamp and excludeKeys
  const older = await fetchRecentProviderGames({
    provider: 'chesscom',
    username: 'Alice',
    limit: 10,
    beforeTimestamp: (novSec - 10) * 1000,
    excludeKeys: ['uuid-4'],
    fetchImpl: fakeFetch
  });
  assert.equal(older.length, 1);
  assert.equal(older[0].externalId, 'uuid-5');

  // Lichess until + excludeKeys
  const liOlder = await fetchRecentProviderGames({
    provider: 'lichess',
    username: 'Alice',
    limit: 10,
    beforeTimestamp: 2000,
    excludeKeys: ['li2'],
    fetchImpl: fakeFetch
  });
  assert.equal(liOlder.length, 1);
  assert.equal(liOlder[0].externalId, 'li3');
  assert.ok(seenUrls.some((u) => u.includes('until=2000')));
});


test('importAndEnqueue persists all fetched games (>6) while auto-queuing only 6 unreviewed games', async () => {
  const storage = createMemoryQueueStorage();
  const persistedLibraryGames = [];
  const sampleGames = Array.from({ length: 12 }, (_, idx) => {
    const n = idx + 1;
    return {
      key: `chesscom:game-${n}`,
      sourceKey: `sk-${n}`,
      externalId: `game-${n}`,
      provider: 'chesscom',
      username: 'Alice',
      pgn: `[White "Alice"]\n[Black "Opp${n}"]\n[Result "1-0"]\n\n1. e4 e5 ${n}. Nf3 Nc6 *`
    };
  });

  const fakePool = {
    createReviewSession() {
      return {
        concurrency: 1,
        prewarm: async () => [],
        analyze: async () => ({ rawCp: 0, bestMoveUci: 'e2e4', depth: 10, alternatives: [] }),
        dispose: () => {}
      };
    }
  };

  const queue = createBackgroundReviewQueue({
    storage,
    pool: fakePool,
    fetchGamesFn: async ({ limit }) => {
      assert.ok(limit >= 50, `Expected decoupled account fetch limit >= 50, got ${limit}`);
      return sampleGames;
    },
    persistGamesFn: (games) => {
      persistedLibraryGames.push(...games);
    },
    getReviewedKeysFn: () => ['sk-1'],
    reviewGameFn: async (pgn) => ({ ...SAMPLE_BLUNDER_REVIEW, pgn }),
    persistResultFn: (_job, review) => review,
    yieldFn: async () => {}
  });

  const result = await queue.importAndEnqueue({
    provider: 'chesscom',
    username: 'Alice',
    autoStart: false
  });

  assert.equal(result.fetchedCount, 12);
  assert.equal(persistedLibraryGames.length, 12);
  assert.equal(result.enqueuedCount, 6);
  assert.equal(result.unreviewedCount, 5);
  assert.deepEqual(
    result.enqueuedGames.map((g) => g.sourceKey),
    ['sk-2', 'sk-3', 'sk-4', 'sk-5', 'sk-6', 'sk-7']
  );

  await queue.start();
  assert.equal(queue.status().total, 6);
  assert.equal(queue.status().completed, 6);
});

test('fetchRecentProviderGames walks backward across Chess.com archives and supports beforeTimestamp/excludeKeys for Chess.com and Lichess', async () => {
  const seenUrls = [];
  const baseSec = Math.floor(Date.UTC(2026, 11, 15, 12, 0, 0) / 1000);
  const novSec = Math.floor(Date.UTC(2026, 10, 20, 12, 0, 0) / 1000);
  const octSec = Math.floor(Date.UTC(2026, 9, 10, 12, 0, 0) / 1000);

  const ccMoves = ['1. e4 e5 2. Nf3 Nc6', '1. d4 d5 2. c4 e6', '1. c4 c5 2. Nc3 Nc6', '1. Nf3 Nf6 2. g3 g6', '1. e4 c5 2. Nf3 d6'];
  const makeCcGame = (id, endSec) => ({
    url: `https://www.chess.com/game/live/${id}`,
    uuid: `uuid-${id}`,
    rules: 'chess',
    end_time: endSec,
    white: { username: 'Alice' },
    black: { username: `Bob${id}` },
    pgn: `[Event "Live Chess"]\n[Site "Chess.com"]\n[White "Alice"]\n[Black "Bob${id}"]\n[Result "1-0"]\n\n${ccMoves[(id - 1) % ccMoves.length]} 1-0`
  });

  const fakeFetch = async (url) => {
    seenUrls.push(url);
    if (url.endsWith('/archives')) {
      return {
        ok: true,
        json: async () => ({
          archives: [
            'https://api.chess.com/pub/player/alice/games/2026/10',
            'https://api.chess.com/pub/player/alice/games/2026/11',
            'https://api.chess.com/pub/player/alice/games/2026/12'
          ]
        })
      };
    }
    if (url.endsWith('/2026/12')) {
      return { ok: true, json: async () => ({ games: [makeCcGame(1, baseSec - 60), makeCcGame(2, baseSec)] }) };
    }
    if (url.endsWith('/2026/11')) {
      return { ok: true, json: async () => ({ games: [makeCcGame(3, novSec), makeCcGame(4, novSec - 10)] }) };
    }
    if (url.endsWith('/2026/10')) {
      return { ok: true, json: async () => ({ games: [makeCcGame(5, octSec)] }) };
    }
    if (url.includes('lichess.org/api/games/user/')) {
      const lines = [
        JSON.stringify({ id: 'li1', variant: 'standard', lastMoveAt: 3000, pgn: '[White "Alice"]\n[Black "B1"]\n\n1. e4 e5 *' }),
        JSON.stringify({ id: 'li2', variant: 'standard', lastMoveAt: 2000, pgn: '[White "Alice"]\n[Black "B2"]\n\n1. d4 d5 *' }),
        JSON.stringify({ id: 'li3', variant: 'standard', lastMoveAt: 1000, pgn: '[White "Alice"]\n[Black "B3"]\n\n1. c4 c5 *' })
      ];
      return { ok: true, text: async () => lines.join('\n') };
    }
    return { ok: false, status: 404 };
  };

  // Multi-month backward walk
  const recent = await fetchRecentProviderGames({
    provider: 'chesscom',
    username: 'Alice',
    limit: 4,
    fetchImpl: fakeFetch
  });
  assert.equal(recent.length, 4);
  assert.deepEqual(recent.map((g) => g.externalId), ['uuid-2', 'uuid-1', 'uuid-3', 'uuid-4']);

  // Load older using oldest timestamp and excludeKeys
  const older = await fetchRecentProviderGames({
    provider: 'chesscom',
    username: 'Alice',
    limit: 10,
    beforeTimestamp: (novSec - 10) * 1000,
    excludeKeys: ['uuid-4'],
    fetchImpl: fakeFetch
  });
  assert.equal(older.length, 1);
  assert.equal(older[0].externalId, 'uuid-5');

  // Lichess until + excludeKeys
  const liOlder = await fetchRecentProviderGames({
    provider: 'lichess',
    username: 'Alice',
    limit: 10,
    beforeTimestamp: 2000,
    excludeKeys: ['li2'],
    fetchImpl: fakeFetch
  });
  assert.equal(liOlder.length, 1);
  assert.equal(liOlder[0].externalId, 'li3');
  assert.ok(seenUrls.some((u) => u.includes('until=2000')));
});

