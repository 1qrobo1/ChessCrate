import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cursorTokensForGame,
  nextSyncCursor,
  normalizeCursorPlatform,
  normalizeSyncCursor,
  readAllSyncCursors,
  readSyncCursor,
  resetSyncCursorCache,
  syncCursorKey,
  writeSyncCursor
} from './sync-cursor.js';

function installLocalStorageMock() {
  const map = new Map();
  const previous = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => { map.set(key, String(value)); },
    removeItem: (key) => { map.delete(key); }
  };
  return () => {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  };
}

test('sync cursor platform and account keys normalize provider aliases', () => {
  assert.equal(normalizeCursorPlatform('Chess.com'), 'chesscom');
  assert.equal(normalizeCursorPlatform('chesscom'), 'chesscom');
  assert.equal(normalizeCursorPlatform('lichess.org'), 'lichess');
  assert.equal(normalizeCursorPlatform('lichess'), 'lichess');
  assert.equal(normalizeCursorPlatform('pgn'), 'pgn');
  assert.equal(normalizeCursorPlatform(''), 'pgn');
  assert.equal(syncCursorKey('chess.com', ' River_Knight '), 'chesscom:river_knight');
  assert.equal(syncCursorKey('lichess.org', 'Stone_Bishop'), 'lichess:stone_bishop');
});

test('sync cursor normalization keeps the persistent fields and dedupes game tokens', () => {
  const cursor = normalizeSyncCursor({
    platform: 'Lichess.org',
    username: ' Stone_Bishop ',
    lastSyncedAt: 1765000000000,
    lastArchiveUrl: 'https://api.chess.com/ignored',
    totalSyncedCount: 52,
    lastLimit: 100,
    capped: true,
    gameIds: ['alpha', 'beta', 'alpha', '', null, 'lichess:gamma']
  });
  assert.equal(cursor.key, 'lichess:stone_bishop');
  assert.equal(cursor.platform, 'lichess');
  assert.equal(cursor.username, 'Stone_Bishop');
  assert.equal(cursor.lastSyncedAt, 1765000000000);
  assert.equal(cursor.lastArchiveUrl, '', 'Lichess cursors never store a Chess.com archive URL');
  assert.equal(cursor.totalSyncedCount, 52);
  assert.equal(cursor.lastLimit, 100);
  assert.equal(cursor.capped, true);
  assert.deepEqual(cursor.gameIds, ['alpha', 'beta', 'lichess:gamma']);

  const tokens = cursorTokensForGame({
    provider: 'chess.com',
    externalId: '9001',
    url: 'https://www.chess.com/game/live/9001',
    key: 'chesscom:9001',
    sourceKey: 'test-pgn-key'
  });
  assert.ok(tokens.includes('https://www.chess.com/game/live/9001'));
  assert.ok(tokens.includes('9001'));
  assert.ok(tokens.includes('chesscom:9001'), 'provider alias is normalized in dedup tokens');
  assert.ok(tokens.includes('test-pgn-key'));
});

test('cursor persistence round-trips through the local mirror and advances monotonically', async () => {
  const restore = installLocalStorageMock();
  try {
    resetSyncCursorCache();
    const saved = await writeSyncCursor({
      platform: 'chess.com',
      username: 'River_Knight',
      lastSyncedAt: 5000,
      lastArchiveUrl: 'https://api.chess.com/pub/player/river_knight/games/2026/12',
      totalSyncedCount: 54,
      lastLimit: 100,
      capped: false,
      gameIds: ['chesscom:9001', 'https://www.chess.com/game/live/9001']
    });
    assert.equal(saved.key, 'chesscom:river_knight');
    resetSyncCursorCache();
    const loadedMap = await readAllSyncCursors();
    const loaded = loadedMap['chesscom:river_knight'];
    assert.ok(loaded);
    assert.equal(loaded.platform, 'chesscom');
    assert.equal(loaded.username, 'River_Knight');
    assert.equal(loaded.lastSyncedAt, 5000);
    assert.equal(loaded.lastArchiveUrl, 'https://api.chess.com/pub/player/river_knight/games/2026/12');
    assert.equal(loaded.totalSyncedCount, 54);
    assert.ok(loaded.gameIds.includes('chesscom:9001'));
    assert.equal((await readSyncCursor('chess.com', 'river_knight'))?.key, 'chesscom:river_knight');

    const second = nextSyncCursor(loaded, {
      platform: 'chesscom',
      username: 'River_Knight',
      addedGames: [{ provider: 'chesscom', externalId: '9002', url: 'https://www.chess.com/game/live/9002', key: 'chesscom:9002' }],
      lastArchiveUrl: 'https://api.chess.com/pub/player/river_knight/games/2026/12',
      lastEndTime: 7000,
      fetchedCount: 55,
      requestedLimit: 100,
      now: 7000
    });
    assert.equal(second.lastSyncedAt, 7000);
    assert.equal(second.totalSyncedCount, 55);
    assert.ok(second.gameIds.includes('chesscom:9002'));
    assert.ok(second.gameIds.includes('https://www.chess.com/game/live/9002'));
    assert.equal(second.capped, false, '55 results under a 100 limit is not capped');
  } finally {
    resetSyncCursorCache();
    restore();
  }
});
