import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  OFFLINE_PUZZLE_CATALOG_SIZE,
  OFFLINE_PUZZLE_SOURCE_LABEL,
  ONLINE_PUZZLE_BANK_LABEL,
  fetchOnlinePuzzleDatabase,
  queryOfflinePuzzleDatabase,
  queryOfflinePuzzleRows
} from './puzzle-database.js';
import { normalizePublicWoodpeckerPuzzles } from './training.js';
import { isDatabaseBackedPoolItem, readWoodpeckerPool } from './library.js';
import { ENDGAME_TRAINER_BANK } from '../data/endgame-bank.js';
import { STARTER_BLUNDER_FIX, STARTER_BLUNDER_SHIELD, STARTER_WOODPECKER_SET } from '../data/training-presets.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const webSrc = path.resolve(here, '..');

test('offline puzzle database is the real 1,521-row Lichess CC0 snapshot', () => {
  assert.ok(OFFLINE_PUZZLE_CATALOG_SIZE >= 1500, `expected at least 1500 rows, got ${OFFLINE_PUZZLE_CATALOG_SIZE}`);
  assert.match(OFFLINE_PUZZLE_SOURCE_LABEL, /Lichess/i);
});

test('offline queries return only converted database rows with real identifiers', () => {
  const rows = JSON.parse(readFileSync(path.resolve(webSrc, '../../api/data/offline-puzzles.json'), 'utf8')).puzzles;
  const result = queryOfflinePuzzleDatabase({ count: 30, theme: 'mix', random: () => 0.42 });
  assert.equal(result.mode, 'offline');
  assert.equal(result.catalogSize, rows.length);
  assert.equal(result.puzzles.length, 30);
  const rowIds = new Set(rows.map((row) => String(row[0])));
  for (const entry of result.puzzles) {
    assert.ok(rowIds.has(String(entry.puzzle.id)), `puzzle id ${entry.puzzle.id} must exist in snapshot`);
    assert.match(entry.source, /^Offline Lichess CC0 Bank$/);
    const normalized = normalizePublicWoodpeckerPuzzles([entry])[0];
    assert.match(normalized.puzzleKey, /^lichess-cc0-/);
    assert.ok(normalized.prevFen && normalized.answerUci && normalized.solution.length > 0);
  }
});

test('themed offline queries stay inside the requested database theme', () => {
  const result = queryOfflinePuzzleDatabase({ count: 20, theme: 'mate', random: () => 0.17 });
  assert.ok(result.puzzles.length > 0);
  for (const entry of result.puzzles) {
    const themes = entry.puzzle.themes.map((t) => String(t).toLowerCase());
    assert.ok(themes.some((t) => t.includes('mate')), `expected mate theme, got ${themes.join(',')}`);
  }
  const quiet = queryOfflinePuzzleRows(
    JSON.parse(readFileSync(path.resolve(webSrc, '../../api/data/offline-puzzles.json'), 'utf8')).puzzles,
    { count: 12, theme: 'quietMove', random: () => 0.63 }
  );
  assert.ok(quiet.puzzles.length > 0);
  for (const entry of quiet.puzzles) {
    const themes = entry.puzzle.themes.map((t) => String(t).toLowerCase());
    assert.ok(themes.some((t) => t.includes('quiet') || t.includes('zugzwang') || t.includes('defensive')));
  }
});

test('offline queries do not relabel unrelated rows when a theme has no match', () => {
  const themeIsMate = [['only-mate', '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', 'f7g7', 1800, ['mate', 'mateIn1']]];
  const result = queryOfflinePuzzleRows(themeIsMate, { count: 5, theme: 'fork' });
  assert.equal(result.totalMatching, 0);
  assert.equal(result.puzzles.length, 0);
});

test('fork theme filter strictly excludes pin, discovered, trapped, and sacrifice puzzles', () => {
  const fen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const rows = [
    ['p-pin', fen, 'e2e4 e7e5', 1500, ['pin']],
    ['p-disc', fen, 'e2e4 e7e5', 1500, ['discoveredAttack']],
    ['p-trap', fen, 'e2e4 e7e5', 1500, ['trappedPiece']],
    ['p-sac', fen, 'e2e4 e7e5', 1500, ['sacrifice']],
    ['p-fork', fen, 'e2e4 e7e5', 1500, ['fork', 'short']]
  ];
  const result = queryOfflinePuzzleRows(rows, { count: 10, theme: 'fork' });
  assert.equal(result.totalMatching, 1);
  assert.equal(result.puzzles.length, 1);
  assert.equal(result.puzzles[0].puzzle.id, 'p-fork');
});

test('saved puzzle pools accept Lichess CC0 starters and fixtures but reject legacy synthetic keys', () => {
  const cc0Starters = [
    STARTER_WOODPECKER_SET[0],
    STARTER_BLUNDER_SHIELD[0],
    STARTER_BLUNDER_FIX[0],
    ENDGAME_TRAINER_BANK[0]
  ].filter(Boolean);
  assert.ok(cc0Starters.length >= 4);
  for (const item of cc0Starters) {
    assert.match(item.puzzleId, /^[A-Za-z0-9]+$/, `${item.puzzleKey} must keep its Lichess puzzle id`);
    assert.ok(item.gameId, `${item.puzzleKey} must keep its Lichess game id`);
    assert.ok(String(item.sourceUrl).startsWith('https://lichess.org/training/'), `${item.puzzleKey} must keep its Lichess puzzle URL`);
    assert.match(item.source, /Lichess CC0/);
  }
  const woodpeckerStarter = STARTER_WOODPECKER_SET[0];
  assert.equal(isDatabaseBackedPoolItem(woodpeckerStarter), true, 'Woodpecker CC0 starter is database-backed');

  const dbEntries = normalizePublicWoodpeckerPuzzles(
    queryOfflinePuzzleDatabase({ count: 2, theme: 'mix', random: () => 0.2 }).puzzles
  );
  assert.equal(dbEntries.length, 2);
  for (const entry of dbEntries) {
    assert.equal(isDatabaseBackedPoolItem(entry), true, `${entry.puzzleKey} must count as a database puzzle`);
    assert.equal(entry.sourceUrl, `https://lichess.org/training/${entry.puzzleId}`);
  }

  const fixture = {
    puzzleKey: 'fixture-mate-in-one',
    source: 'Test fixture · One-move mate',
    prevFen: '7k/5Q2/6K1/8/8/8/8/8 w - - 0 1',
    answerUci: 'f7g7',
    solution: ['f7g7']
  };
  assert.equal(isDatabaseBackedPoolItem(fixture), true);
  const legacyStarter = { ...fixture, puzzleKey: 'starter-shield-1', source: 'Woodpecker Core · Legacy' };
  assert.equal(isDatabaseBackedPoolItem(legacyStarter), false);

  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value))
    }
  });
  try {
    store.set('openchesscoach.publicPuzzlePositions', JSON.stringify([legacyStarter, ...cc0Starters, ...dbEntries, fixture]));
    const keys = readWoodpeckerPool().map((item) => item.puzzleKey);
    const expectedKeys = [...cc0Starters, ...dbEntries].filter(isDatabaseBackedPoolItem).map((entry) => entry.puzzleKey);
    assert.deepEqual(new Set(keys), new Set([...expectedKeys, fixture.puzzleKey]));
  } finally {
    if (originalDescriptor) Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
    else delete globalThis.localStorage;
  }

  const dashboard = readFileSync(path.resolve(webSrc, 'components/DashboardPuzzleWidget.jsx'), 'utf8');
  assert.match(dashboard, /isDatabaseBackedPoolItem/);
  const pages = readFileSync(path.resolve(webSrc, 'pages/puzzles.jsx'), 'utf8');
  assert.doesNotMatch(pages, /isUsableSavedPuzzlePoolItem/);
});

test('online themed queries sample dataset rows and keep only matching database positions', async () => {
  const snapshot = JSON.parse(readFileSync(path.resolve(webSrc, '../../api/data/offline-puzzles.json'), 'utf8')).puzzles;
  const toOnlineRow = (row) => ({ PuzzleId: row[0], FEN: row[1], Moves: row[2], Rating: row[3], Themes: row[4] });
  const forkRows = snapshot
    .filter((row) => String(row[4]).toLowerCase().includes('fork'))
    .slice(0, 8)
    .map(toOnlineRow);
  const otherRows = snapshot
    .filter((row) => !/fork|pin|discovered|trapped|sacrifice/i.test(String(row[4])))
    .slice(0, 2)
    .map(toOnlineRow);
  const originalFetch = globalThis.fetch;
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        num_rows_total: 6157341,
        rows: [...forkRows, ...otherRows].map((row) => ({ row }))
      })
    };
  };
  try {
    const result = await fetchOnlinePuzzleDatabase({ count: 5, theme: 'fork' });
    assert.equal(result.mode, 'online');
    assert.equal(result.puzzles.length, 5);
    assert.equal(result.puzzles[0].source, ONLINE_PUZZLE_BANK_LABEL);
    for (const entry of result.puzzles) {
      assert.ok(entry.puzzle.themes.some((theme) => /fork/i.test(theme)));
    }
    assert.match(result.source, /Online Lichess CC0 Database/);
    assert.ok(urls.length >= 1);
    assert.match(urls[0], /\/rows\?dataset=Lichess\/chess-puzzles/);
    assert.doesNotMatch(urls[0], /\/search\?/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('online database errors surface instead of returning generated positions', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false,
    status: 503,
    text: async () => JSON.stringify({ error: 'index unavailable' })
  });
  try {
    await assert.rejects(
      () => fetchOnlinePuzzleDatabase({ count: 4, theme: 'mate' }),
      /Online puzzle service returned HTTP 503: index unavailable/
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('woodpecker and one-move pages never fall back to generated puzzle banks', () => {
  const pages = readFileSync(path.resolve(webSrc, 'pages/puzzles.jsx'), 'utf8');
  const client = readFileSync(path.resolve(webSrc, 'api/client.js'), 'utf8');
  const widget = readFileSync(path.resolve(webSrc, 'components/DashboardPuzzleWidget.jsx'), 'utf8');
  const storm = readFileSync(path.resolve(webSrc, 'components/IntuitionStorm.jsx'), 'utf8');
  for (const [name, src] of [['puzzles.jsx', pages], ['client.js', client], ['DashboardPuzzleWidget.jsx', widget], ['IntuitionStorm.jsx', storm]]) {
    assert.doesNotMatch(src, /STARTER_WOODPECKER_SET|ENDGAME_TRAINER_BANK|QUIET_MOVES_BANK|buildLocalPuzzleBank/, `${name} must not use generated puzzle banks`);
  }
  assert.match(pages, /queryOfflinePuzzleDatabase/);
  assert.match(pages, /fetchPublicPuzzles/);
  assert.match(pages, /source: 'online'/);
});
