import assert from 'node:assert/strict';
import test from 'node:test';
import {
  fenPositionKey,
  findLocalOpeningMatchesAsync,
  findLocalOpeningMatchesSync,
  normalizeEcoFenKey
} from './opening-model-matches.js';
import core from '@openchesscoach/core';
import { normalizeGameKey } from '../state/library.js';

function makeFixture(count, plies = 30) {
  const library = [];
  for (let i = 0; i < count; i += 1) {
    const records = [];
    for (let ply = 0; ply < plies; ply += 1) {
      records.push({
        ply: ply + 1,
        san: `m${i}p${ply}`,
        uci: 'e2e4',
        fen: `fen-${i}-${ply} w - - 0 1`
      });
    }
    const headers = {
      White: `White ${i}`,
      Black: `Black ${i}`,
      Result: i % 2 === 0 ? '1-0' : '0-1',
      TimeControl: '300+0'
    };
    const pgn = `[White "${headers.White}"]\n[Black "${headers.Black}"]\n\n${records.map((record) => record.san).join(' ')} 1-0`;
    library.push({ id: `g-${i}`, review: { headers, records, pgn } });
  }
  const games = library.map((item, i) => {
    const sourceKey = normalizeGameKey(item);
    return {
      id: item.id,
      key: `pgn:${sourceKey}`,
      sourceKey,
      // Deliberately not a real PGN: the records path must never replay it.
      pgn: `not-a-real-pgn-${i}`,
      white: `White ${i}`,
      black: `Black ${i}`,
      result: i % 2 === 0 ? '1-0' : '0-1',
      date: '2024'
    };
  });
  return { library, games };
}

test('opening models: stored review FEN records match without PGN replay', () => {
  const { library, games } = makeFixture(600);
  const targetFen = 'fen-7-10 w - - 0 1';
  const rows = findLocalOpeningMatchesSync({ games, library, targetFen });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].white, 'White 7');
  assert.equal(rows[0].black, 'Black 7');
  assert.equal(rows[0].result, '0-1');

  // Positions beyond the 24-ply model scan window are ignored.
  assert.deepEqual(findLocalOpeningMatchesSync({ games, library, targetFen: 'fen-7-28 w - - 0 1' }), []);

  // Starting position matches every saved game.
  assert.equal(
    findLocalOpeningMatchesSync({ games, library, targetFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1' }).length,
    600
  );
});

test('opening models: async scan matches sync result at 600 games and reports progress', async () => {
  const { library, games } = makeFixture(600);
  const targetFen = 'fen-42-5 w - - 0 1';
  const sync = findLocalOpeningMatchesSync({ games, library, targetFen });
  const progress = [];
  const asyncRows = await findLocalOpeningMatchesAsync({
    games,
    library,
    targetFen,
    chunkBudgetMs: 1,
    onProgress: (event) => progress.push(event)
  });
  assert.deepEqual(asyncRows, sync);
  assert.equal(asyncRows.length, 1);
  assert.equal(asyncRows[0].sampleTitle, 'White 42 vs Black 42');
  assert.ok(progress.length > 0, 'async scan reports progress');
  assert.equal(fenPositionKey(targetFen), 'fen-42-5 w - -');
});

test('opening models: games without stored records fall back to PGN replay', () => {
  const games = [
    {
      pgn: '1. e4 e5 2. Nf3 Nc6',
      white: 'Alice',
      black: 'Bob',
      result: '1-0',
      date: '2024'
    }
  ];
  const afterE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const rows = findLocalOpeningMatchesSync({ games, library: [], targetFen: afterE4 });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].white, 'Alice');
  assert.deepEqual(
    findLocalOpeningMatchesSync({ games, library: [], targetFen: '8/8/8/8/8/8/8/K6k w - - 0 1' }),
    []
  );
  assert.deepEqual(
    findLocalOpeningMatchesSync({ games: [{ pgn: 'garbage' }], library: [], targetFen: afterE4 }),
    []
  );
});

test('opening models: async scan honors AbortSignal and returns null', async () => {
  const { library, games } = makeFixture(60);
  const aborted = new AbortController();
  aborted.abort();
  assert.equal(
    await findLocalOpeningMatchesAsync({ games, library, targetFen: 'fen-0-0 w - - 0 1', signal: aborted.signal }),
    null
  );

  const mid = new AbortController();
  const pending = findLocalOpeningMatchesAsync({
    games,
    library,
    targetFen: 'fen-0-0 w - - 0 1',
    signal: mid.signal,
    chunkBudgetMs: 0,
    onProgress: () => mid.abort()
  });
  assert.equal(await pending, null);
});

test('normalizeEcoFenKey expands 3-field eco-catalog.json entries to real positions instead of START_FEN', () => {
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const sicilian = core.ECO_CATALOG.find((entry) => entry[0] === 'B20' && entry[2] === 'e4 c5');
  assert.ok(sicilian && sicilian[3], 'expected B20 Sicilian entry in ECO_CATALOG');
  assert.equal(sicilian[3].split(' ').length, 3, 'eco-catalog stores 3-field FEN key');

  const normalized = normalizeEcoFenKey(sicilian[3]);
  assert.ok(normalized, 'normalized FEN must be non-empty');
  assert.notEqual(normalized, START_FEN, 'must not fall back to START_FEN');
  assert.equal(normalized, 'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1');

  assert.equal(normalizeEcoFenKey(''), '');
  assert.equal(normalizeEcoFenKey('not a fen'), '');
});
