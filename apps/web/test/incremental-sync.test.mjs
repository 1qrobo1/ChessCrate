import test from 'node:test';
import assert from 'node:assert/strict';
import core from '@openchesscoach/core';
import {
  importChesscomDirect,
  importLichessDirect,
  importPublicGames,
  normalizeArchiveUrl,
  selectChesscomArchiveWindow
} from '../src/api/client.js';
import { buildAnalysisPgn, START_FEN } from '../src/state/analysis-board.js';
import {
  gameFromPgn,
  mergeGames,
  removeGameRecords
} from '../src/state/game-library.js';
import { nextSyncCursor, syncCursorKey } from '../src/state/sync-cursor.js';

const { replayPgn } = core;

const PLAYABLE_PGN = (label) => `[Event "${label}"]\n[White "Alpha"]\n[Black "Beta"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 *`;

function monthUrl(offset = 0, username = 'tester') {
  const date = new Date();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return `https://api.chess.com/pub/player/${username}/games/${date.getUTCFullYear()}/${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function response({ ok = true, status = 200, json = null, text = '' } = {}) {
  return {
    ok,
    status,
    async json() {
      if (json === null) throw new Error('No JSON body');
      return json;
    },
    async text() {
      return text;
    }
  };
}

async function withFetch(impl, run) {
  const original = globalThis.fetch;
  globalThis.fetch = impl;
  try {
    return await run();
  } finally {
    globalThis.fetch = original;
  }
}

test('selectChesscomArchiveWindow requests only the stored archive month and newer plus the current month', () => {
  const archives = [monthUrl(-3), monthUrl(-2), monthUrl(-1), monthUrl(0)];
  const currentMonthUrl = monthUrl(0);
  const picked = selectChesscomArchiveWindow({
    archives,
    currentMonthUrl,
    lastArchiveUrl: `${monthUrl(-1).toUpperCase()}/`,
    fullAccount: false,
    limit: 20
  });
  assert.deepEqual(picked, [monthUrl(0), monthUrl(-1)]);
  assert.equal(normalizeArchiveUrl(`${monthUrl(-1)}///`), monthUrl(-1).toLowerCase());

  // No cursor yet: every month can be scanned; full resync includes all months too.
  const full = selectChesscomArchiveWindow({ archives, currentMonthUrl, lastArchiveUrl: monthUrl(-1), fullAccount: true, limit: 20 });
  assert.deepEqual(full, [monthUrl(0), monthUrl(0), monthUrl(-1), monthUrl(-2), monthUrl(-3)].filter((url, index, list) => list.indexOf(url) === index));
});

test('importChesscomDirect fetches only delta archives, filters games at or before the cursor, and skips stored IDs', async () => {
  const archives = [monthUrl(-3), monthUrl(-2), monthUrl(-1), monthUrl(0)];
  const since = 1_760_000_000_000;
  const sinceSec = Math.floor(since / 1000);
  const requested = [];
  const monthGames = {
    [monthUrl(0)]: [
      { url: 'https://www.chess.com/game/live/111', pgn: PLAYABLE_PGN('current-new'), end_time: sinceSec + 3600, white: { username: 'tester', result: 'win' }, black: { username: 'opp' } },
      { url: 'https://www.chess.com/game/live/111', pgn: PLAYABLE_PGN('current-dup'), end_time: sinceSec + 3600, white: { username: 'tester', result: 'win' }, black: { username: 'opp' } },
      { url: 'https://www.chess.com/game/live/222', pgn: PLAYABLE_PGN('current-old'), end_time: sinceSec - 3600, white: { username: 'tester', result: 'win' }, black: { username: 'opp' } },
      { url: 'https://www.chess.com/game/live/333', pgn: PLAYABLE_PGN('current-known'), end_time: sinceSec + 3600, white: { username: 'tester', result: 'win' }, black: { username: 'opp' } }
    ],
    [monthUrl(-1)]: [
      { url: 'https://www.chess.com/game/live/444', pgn: PLAYABLE_PGN('prev-new'), end_time: sinceSec + 1800, white: { username: 'tester', result: 'win' }, black: { username: 'opp' } }
    ],
    [monthUrl(-2)]: [
      { url: 'https://www.chess.com/game/live/555', pgn: PLAYABLE_PGN('older'), end_time: sinceSec + 900, white: { username: 'tester', result: 'win' }, black: { username: 'opp' } }
    ]
  };

  const payload = await withFetch(async (url) => {
    requested.push(String(url));
    if (String(url).endsWith('/games/archives')) return response({ json: { archives } });
    const games = monthGames[String(url)] || [];
    return response({ json: { games } });
  }, () => importChesscomDirect('Tester', 50, {
    since,
    lastArchiveUrl: monthUrl(-1),
    knownGameIds: new Set(['333'])
  }));

  assert.deepEqual(requested, [
    'https://api.chess.com/pub/player/tester/games/archives',
    monthUrl(0),
    monthUrl(-1)
  ]);
  assert.ok(!requested.includes(monthUrl(-2)), 'older archives must not be requested');
  assert.ok(!requested.includes(monthUrl(-3)), 'older archives must not be requested');
  assert.deepEqual(payload.games.map((game) => game.url), [
    'https://www.chess.com/game/live/111',
    'https://www.chess.com/game/live/444'
  ]);
  assert.equal(payload.lastArchiveUrl, monthUrl(0));
});

test('importLichessDirect passes since=lastSyncedAt+1, ignores duplicates, and filters stored IDs', async () => {
  const since = 1_760_000_000_000;
  const sinceMs = since + 3600_000;
  const requested = [];
  const lines = [
    { id: 'aaaa', variant: 'standard', lastMoveAt: sinceMs, pgn: PLAYABLE_PGN('known'), winner: 'white' },
    { id: 'bbbb', variant: 'standard', lastMoveAt: sinceMs, pgn: PLAYABLE_PGN('fresh-1'), winner: 'white' },
    { id: 'bbbb', variant: 'standard', lastMoveAt: sinceMs, pgn: PLAYABLE_PGN('fresh-1-dup'), winner: 'white' },
    { id: 'cccc', variant: 'standard', lastMoveAt: since - 3600_000, pgn: PLAYABLE_PGN('old'), winner: 'white' },
    { id: 'dddd', variant: 'standard', lastMoveAt: sinceMs + 1000, pgn: PLAYABLE_PGN('fresh-2'), winner: 'black' }
  ].map((game) => JSON.stringify(game)).join('\n');

  const payload = await withFetch(async (url) => {
    requested.push(String(url));
    return response({ text: lines });
  }, () => importLichessDirect('tester', 50, {
    since,
    knownGameIds: new Set(['lichess:aaaa'])
  }));

  assert.equal(requested.length, 1);
  assert.ok(requested[0].startsWith('https://lichess.org/api/games/user/tester?'));
  assert.ok(requested[0].includes(`&since=${since + 1}`), 'Lichess request must carry since=lastSyncedAt+1');
  assert.deepEqual(payload.games.map((game) => game.id), ['bbbb', 'dddd']);
  assert.equal(payload.games[0].result, '1-0');
  assert.equal(payload.games[1].result, '0-1');
});

test('importPublicGames forwards since and lastArchiveUrl through the proxy query and dedupes cached ids', async () => {
  const since = 1_760_000_000_000;
  const requested = [];
  await withFetch(async (url) => {
    requested.push(String(url));
    return response({ json: { source: 'chess.com', username: 'tester', games: [], lastArchiveUrl: monthUrl(0) } });
  }, () => importPublicGames('chesscom', 'tester', 50, {
    since,
    lastArchiveUrl: monthUrl(-1),
    knownGameIds: new Set()
  }));
  assert.equal(requested.length, 1);
  assert.ok(requested[0].startsWith('/api/import/chesscom/tester?'));
  assert.ok(requested[0].includes(`since=${since + 1}`));
  assert.ok(requested[0].includes(`lastArchiveUrl=${encodeURIComponent(monthUrl(-1))}`));

  requested.length = 0;
  await withFetch(async (url) => {
    requested.push(String(url));
    return response({ json: { source: 'lichess', username: 'tester', games: [] } });
  }, () => importPublicGames('lichess', 'tester', 50, { since, knownGameIds: new Set() }));
  assert.ok(requested[0].startsWith('/api/import/lichess/tester?'));
  assert.ok(requested[0].includes(`since=${since + 1}`));
  assert.ok(!requested[0].includes('lastArchiveUrl='));
});

test('nextSyncCursor advances the sync point and appends stored game IDs', () => {
  const previous = {
    key: syncCursorKey('chesscom', 'Tester'),
    platform: 'chesscom',
    username: 'Tester',
    lastSyncedAt: 1000,
    lastArchiveUrl: monthUrl(-1),
    totalSyncedCount: 50,
    lastLimit: 50,
    capped: false,
    gameIds: ['old-game']
  };
  const addedGame = {
    key: 'chesscom:def',
    sourceKey: 'sk-def',
    url: 'https://www.chess.com/game/live/def',
    externalId: 'def',
    provider: 'chesscom'
  };
  const next = nextSyncCursor(previous, {
    platform: 'chesscom',
    username: 'tester',
    addedGames: [addedGame],
    lastArchiveUrl: monthUrl(0),
    lastEndTime: 5000,
    fetchedCount: 80,
    requestedLimit: 50,
    now: 9000
  });
  assert.equal(next.key, 'chesscom:tester');
  assert.equal(next.lastSyncedAt, 9000);
  assert.equal(next.lastArchiveUrl, monthUrl(0));
  assert.equal(next.totalSyncedCount, 80);
  assert.equal(next.capped, true);
  assert.ok(next.gameIds.includes('old-game'));
  assert.ok(next.gameIds.includes('chesscom:def'));
  assert.ok(next.gameIds.includes('https://www.chess.com/game/live/def'));

  const laterEnd = nextSyncCursor(previous, {
    platform: 'chesscom',
    username: 'tester',
    lastEndTime: 12000,
    now: 9000
  });
  assert.equal(laterEnd.lastSyncedAt, 12000);
  assert.equal(laterEnd.lastArchiveUrl, monthUrl(-1), 'missing archive keeps the previous archive URL');
  assert.equal(laterEnd.capped, false);
});

test('buildAnalysisPgn serializes standard games with headers and SAN movetext', () => {
  const pgn = buildAnalysisPgn({
    startFen: START_FEN,
    moves: [{ san: 'e4' }, { san: 'e5' }, { san: 'Nf3' }, { san: 'Nc6' }],
    headers: { Event: 'Analysis session', White: 'Alice', Black: 'Bob', Site: 'Local' },
    result: '1-0'
  });
  assert.match(pgn, /\[Event "Analysis session"\]/);
  assert.match(pgn, /\[Site "Local"\]/);
  assert.match(pgn, /\[White "Alice"\]/);
  assert.match(pgn, /\[Black "Bob"\]/);
  assert.match(pgn, /\[Result "1-0"\]/);
  assert.ok(!pgn.includes('[SetUp "1"]'), 'standard start must not emit SetUp');
  assert.ok(!pgn.includes('[FEN "'), 'standard start must not emit FEN');
  assert.ok(pgn.endsWith('\n\n1. e4 e5 2. Nf3 Nc6 1-0'));
  const parsed = replayPgn(pgn);
  assert.equal(parsed.records.length, 4);
  assert.equal(parsed.records[0].san, 'e4');
});

test('buildAnalysisPgn preserves a custom starting FEN with SetUp and continues move numbering', () => {
  const customFen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  const pgn = buildAnalysisPgn({
    startFen: customFen,
    moves: [{ san: 'Nc3' }, { san: 'Nf6' }],
    headers: { White: 'Carol', Black: 'Dan' }
  });
  assert.match(pgn, /\[SetUp "1"\]/);
  assert.ok(pgn.includes(`[FEN "${customFen}"]`));
  assert.ok(pgn.includes('3. Nc3 Nf6 *'));
  const parsed = replayPgn(pgn);
  assert.equal(parsed.headers.FEN, customFen);
  assert.equal(parsed.records.length, 2);
  assert.equal(parsed.records[0].moveNumber, 3);

  const blackToMove = buildAnalysisPgn({
    startFen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
    moves: [{ san: 'e5' }, { san: 'Nf3' }]
  });
  assert.ok(blackToMove.includes('1... e5 2. Nf3 *'));
  assert.equal(replayPgn(blackToMove).records.length, 2);
});

test('merging refetched provider games dedupes stored IDs/URLs and leaves saved reviews untouched', () => {
  const pgn = `[Event "Rated Blitz"]\n[White "tester"]\n[Black "opponent"]\n[Result "1-0"]\n\n1. e4 c5 2. Nf3 d6 1-0`;
  const existing = gameFromPgn(pgn, {
    provider: 'chesscom',
    externalId: '9001',
    url: 'https://www.chess.com/game/live/9001',
    username: 'tester',
    importedAt: 1000
  });
  const savedLibrary = [{
    id: 7001,
    sourceKey: existing.sourceKey,
    importSource: 'chesscom',
    username: 'tester',
    externalId: '9001',
    review: {
      pgn,
      headers: { White: 'tester', Black: 'opponent', Result: '1-0' },
      records: replayPgn(pgn).records,
      summaries: { w: { accuracy: 81 }, b: { accuracy: 74 } }
    }
  }];
  const refetched = gameFromPgn(pgn, {
    provider: 'chesscom',
    externalId: '9001',
    url: 'https://www.chess.com/game/live/9001',
    username: 'tester',
    importedAt: 2000
  });
  const fresh = gameFromPgn(pgn.replace('2. Nf3 d6', '2. Nf3 Nc6'), {
    provider: 'chesscom',
    externalId: '9002',
    url: 'https://www.chess.com/game/live/9002',
    username: 'tester',
    importedAt: 3000
  });

  const merged = mergeGames([existing], [refetched, fresh]);
  assert.equal(merged.length, 2, 'refetched game is deduped against the stored game');
  assert.equal(merged.filter((game) => game.externalId === '9001').length, 1);
  assert.ok(merged.some((game) => game.externalId === '9002'));
  assert.equal(savedLibrary[0].review.records.length, 4);
  assert.equal(savedLibrary[0].review.summaries.w.accuracy, 81);
  assert.equal(savedLibrary[0].sourceKey, existing.sourceKey);
});

test('analysis game added to the library can be removed with its saved review and blunder tokens', () => {
  const pgnA = `[Event "Analysis"]\n[White "Alice"]\n[Black "Bob"]\n[Result "*"]\n\n1. e4 e5 2. Nf3 Nc6 *`;
  const pgnB = `[Event "Analysis"]\n[White "Carol"]\n[Black "Dan"]\n[Result "*"]\n\n1. d4 d5 2. c4 e6 *`;
  const gameA = gameFromPgn(pgnA, { provider: 'analysis', externalId: 'analysis-1', title: 'Analysis session' });
  const gameB = gameFromPgn(pgnB, { provider: 'analysis', externalId: 'analysis-2' });
  assert.match(gameA.key, /^analysis:analysis-1$/);

  const games = mergeGames([], [gameA, gameB]);
  const library = [{
    id: 1,
    sourceKey: gameA.sourceKey,
    title: 'Analysis session',
    importSource: 'analysis',
    review: { pgn: pgnA, headers: { White: 'Alice', Black: 'Bob' }, records: replayPgn(pgnA).records }
  }];

  // Removing the unreviewed game row clears both the game and its saved review.
  const fromGame = removeGameRecords({ games, library, target: gameA });
  assert.equal(fromGame.changed, true);
  assert.deepEqual(fromGame.games.map((game) => game.key), [gameB.key]);
  assert.equal(fromGame.library.length, 0);
  assert.ok(fromGame.tokens.includes(gameA.key));
  assert.ok(fromGame.tokens.includes(gameA.sourceKey));

  // Removing the saved review row clears the matching game too.
  const fromReview = removeGameRecords({ games, library, target: library[0] });
  assert.deepEqual(fromReview.games.map((game) => game.key), [gameB.key]);
  assert.equal(fromReview.library.length, 0);

  // Removing game B leaves the unrelated library item alone.
  const unrelated = removeGameRecords({ games, library, target: gameB });
  assert.deepEqual(unrelated.games.map((game) => game.key), [gameA.key]);
  assert.equal(unrelated.library.length, 1);

  // Provider games (Chess.com) match by source key/URL/external ID as well.
  const chessPgn = `[Event "Rated Blitz"]\n[White "tester"]\n[Black "opponent"]\n[Result "1-0"]\n\n1. e4 c5 2. Nf3 d6 1-0`;
  const chessGame = gameFromPgn(chessPgn, {
    provider: 'chesscom',
    externalId: '999',
    url: 'https://www.chess.com/game/live/999'
  });
  const chessLibrary = [{
    id: 2,
    sourceKey: chessGame.sourceKey,
    title: 'tester vs opponent',
    importSource: 'chesscom',
    username: 'tester',
    review: { pgn: chessPgn, records: replayPgn(chessPgn).records }
  }];
  const chessRemoved = removeGameRecords({ games: mergeGames([], [chessGame, gameB]), library: chessLibrary, target: chessGame });
  assert.deepEqual(chessRemoved.games.map((game) => game.key), [gameB.key]);
  assert.equal(chessRemoved.library.length, 0);
  assert.ok(chessRemoved.tokens.includes('https://www.chess.com/game/live/999'));
});

test('P1-3 regression: a failed archive after some games flags the direct Chess.com import partial and keeps the previous cursor', async () => {
  const archives = [monthUrl(-2), monthUrl(-1), monthUrl(0)];
  const previousCursor = monthUrl(-1);
  const payload = await withFetch(async (url) => {
    const key = String(url);
    if (key.endsWith('/games/archives')) return response({ json: { archives } });
    if (key === monthUrl(0)) {
      return response({
        json: {
          games: [{
            url: 'https://www.chess.com/game/live/901',
            pgn: PLAYABLE_PGN('new-game'),
            end_time: 1_760_000_300,
            white: { username: 'tester', result: 'win' },
            black: { username: 'opp' }
          }]
        }
      });
    }
    if (key === monthUrl(-1)) return response({ ok: false, status: 500, json: {} });
    return response({ json: { games: [] } });
  }, () => importChesscomDirect('Tester', 50, { lastArchiveUrl: previousCursor }));

  assert.equal(payload.partial, true);
  assert.equal(payload.games.length, 1);
  assert.equal(payload.lastArchiveUrl, previousCursor, 'a partial import must keep the caller\'s previous cursor');
});

test('P1-3 regression: a benign 404 on the synthetic current-month URL is not treated as partial', async () => {
  const archives = [monthUrl(-1)];
  const payload = await withFetch(async (url) => {
    const key = String(url);
    if (key.endsWith('/games/archives')) return response({ json: { archives } });
    if (key === monthUrl(0)) return response({ ok: false, status: 404, json: {} });
    return response({
      json: {
        games: [{
          url: 'https://www.chess.com/game/live/902',
          pgn: PLAYABLE_PGN('prev-month-game'),
          end_time: 1_760_000_300,
          white: { username: 'tester', result: 'win' },
          black: { username: 'opp' }
        }]
      }
    });
  }, () => importChesscomDirect('Tester', 50));

  assert.equal(payload.partial, undefined);
  assert.equal(payload.games.length, 1);
  assert.equal(payload.lastArchiveUrl, monthUrl(-1));
});
