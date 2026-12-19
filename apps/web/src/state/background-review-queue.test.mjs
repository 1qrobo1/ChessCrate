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
