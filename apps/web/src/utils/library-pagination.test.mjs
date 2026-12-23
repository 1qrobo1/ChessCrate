import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LIBRARY_PAGE_SIZE,
  LIBRARY_PAGE_SIZES,
  clampLibraryPage,
  libraryPageCount,
  libraryRangeLabel,
  normalizeLibraryPageSize,
  paginateLibraryItems
} from './library-pagination.js';
import { librarySearchText, matchLibraryHaystack } from './library-search.js';

function makeGames(count) {
  return Array.from({ length: count }, (_, index) => ({
    id: `game-${index + 1}`,
    white: `White ${index + 1}`,
    black: `Black ${index + 1}`,
    opening: index % 3 === 0 ? 'Sicilian Defense' : (index % 3 === 1 ? 'French Defense' : 'Italian Game'),
    result: index % 2 === 0 ? '1-0' : '0-1'
  }));
}

test('library pagination defaults to 25 per page and offers 25/50/100', () => {
  assert.equal(DEFAULT_LIBRARY_PAGE_SIZE, 25);
  assert.deepEqual([...LIBRARY_PAGE_SIZES], [25, 50, 100]);
  assert.equal(normalizeLibraryPageSize(25), 25);
  assert.equal(normalizeLibraryPageSize('50'), 50);
  assert.equal(normalizeLibraryPageSize(100), 100);
  for (const invalid of [undefined, null, '', 0, 10, 75, 1000, 'abc']) {
    assert.equal(normalizeLibraryPageSize(invalid), 25, `expected ${String(invalid)} to fall back to 25`);
  }
});

test('paginates 1,234 games with exact ranges and a partial final page', () => {
  const games = makeGames(1234);
  assert.equal(libraryPageCount(games.length, 25), 50);
  const first = paginateLibraryItems(games, 1, 25);
  assert.equal(first.items.length, 25);
  assert.equal(first.items[0].id, 'game-1');
  assert.equal(first.items[24].id, 'game-25');
  assert.equal(first.total, 1234);
  assert.equal(first.pageCount, 50);
  assert.equal(libraryRangeLabel(1234, 1, 25), 'Showing 1\u201325 of 1234');

  const middle = paginateLibraryItems(games, 20, 25);
  assert.equal(middle.items.length, 25);
  assert.equal(middle.items[0].id, 'game-476');
  assert.equal(libraryRangeLabel(1234, 20, 25), 'Showing 476\u2013500 of 1234');

  const last = paginateLibraryItems(games, 50, 25);
  assert.equal(last.items.length, 9);
  assert.equal(last.items[0].id, 'game-1226');
  assert.equal(last.items[8].id, 'game-1234');
  assert.equal(libraryRangeLabel(1234, 50, 25), 'Showing 1226\u20131234 of 1234');

  const byFifty = paginateLibraryItems(games, 25, 50);
  assert.equal(byFifty.pageCount, 25);
  assert.equal(byFifty.items.length, 34);
  assert.equal(libraryRangeLabel(1234, 25, 50), 'Showing 1201\u20131234 of 1234');

  const byHundred = paginateLibraryItems(games, 13, 100);
  assert.equal(byHundred.pageCount, 13);
  assert.equal(byHundred.items.length, 34);
  assert.equal(libraryRangeLabel(1234, 13, 100), 'Showing 1201\u20131234 of 1234');
});

test('clamps pages below 1, above the final page, and for an empty library', () => {
  assert.equal(clampLibraryPage(0, 1000, 25), 1);
  assert.equal(clampLibraryPage(-5, 1000, 25), 1);
  assert.equal(clampLibraryPage('nonsense', 1000, 25), 1);
  assert.equal(clampLibraryPage(999, 1000, 25), 40);
  assert.equal(clampLibraryPage(40, 1000, 25), 40);
  assert.equal(clampLibraryPage(41, 1000, 25), 40);
  assert.equal(clampLibraryPage(2, 0, 25), 1);
  assert.equal(libraryPageCount(0, 25), 1);
  assert.equal(libraryPageCount(26, 25), 2);

  const empty = paginateLibraryItems([], 5, 25);
  assert.equal(empty.items.length, 0);
  assert.equal(empty.page, 1);
  assert.equal(empty.pageCount, 1);
  assert.equal(libraryRangeLabel(0, 3, 25), 'Showing 0 of 0');
});

test('deleting the last item on the final page clamps to the previous page', () => {
  let games = makeGames(1001); // 41 pages of 25; page 41 holds one game
  let page = 41;
  assert.equal(paginateLibraryItems(games, page, 25).items.length, 1);
  assert.equal(libraryRangeLabel(games.length, page, 25), 'Showing 1001\u20131001 of 1001');

  games = games.slice(0, -1);
  page = clampLibraryPage(page, games.length, 25);
  assert.equal(page, 40);
  const afterDelete = paginateLibraryItems(games, page, 25);
  assert.equal(afterDelete.page, 40);
  assert.equal(afterDelete.pageCount, 40);
  assert.equal(afterDelete.items.length, 25);
  assert.equal(afterDelete.items[24].id, 'game-1000');
  assert.equal(libraryRangeLabel(games.length, page, 25), 'Showing 976\u20131000 of 1000');

  // Deleting down to an empty library returns to page 1.
  const cleared = clampLibraryPage(40, 0, 25);
  assert.equal(cleared, 1);
  assert.equal(libraryRangeLabel(0, cleared, 25), 'Showing 0 of 0');
});

test('filters and paginates 1,200 reviewed games without recomputing search text', () => {
  const reviewed = makeGames(1200).map((game, index) => ({
    id: game.id,
    title: `${game.white} vs ${game.black}`,
    username: game.white,
    importSource: 'lichess',
    sourceKey: `pgn:${game.id}`,
    review: {
      headers: {
        White: game.white,
        Black: game.black,
        Opening: game.opening,
        Result: game.result,
        Event: index % 4 === 0 ? 'Classical Masters' : 'Online Rated'
      },
      records: [{ san: 'e4', uci: 'e2e4' }]
    }
  }));

  // Build the lowercase searchable index once per item, then only filter
  // against those precomputed haystacks while the user types.
  const entries = reviewed.map((item, index) => ({
    kind: 'review',
    item,
    rowKey: item.id,
    key: item.sourceKey,
    index,
    haystack: librarySearchText(item, 'review')
  }));
  assert.equal(entries.length, 1200);
  assert.ok(entries.every((entry) => entry.haystack === entry.haystack.toLowerCase()));

  const queryFeed = (text) => {
    const query = text.trim().toLowerCase();
    return entries.filter((entry) => matchLibraryHaystack(entry.haystack, query));
  };

  // Typing a query only reads the precomputed haystacks.
  const sicilian = queryFeed('sicilian');
  assert.equal(sicilian.length, 400);
  const page1 = paginateLibraryItems(sicilian, 1, 25);
  assert.equal(page1.items.length, 25);
  assert.equal(page1.pageCount, 16);
  assert.equal(libraryRangeLabel(sicilian.length, 1, 25), 'Showing 1\u201325 of 400');
  const page16 = paginateLibraryItems(sicilian, 16, 25);
  assert.equal(page16.items.length, 25);
  assert.equal(page16.items[0].item.id, 'game-1126');
  assert.equal(libraryRangeLabel(sicilian.length, 16, 25), 'Showing 376\u2013400 of 400');

  // Multi-token search matches across fields and resets page via clamp.
  const classicalSicilian = queryFeed('classical masters sicilian');
  assert.equal(classicalSicilian.length, 100);
  assert.equal(clampLibraryPage(16, classicalSicilian.length, 25), 4);
  assert.equal(libraryRangeLabel(classicalSicilian.length, 16, 25), 'Showing 76\u2013100 of 100');

  // Empty query returns the full set; empty result renders the empty range.
  assert.equal(queryFeed('').length, 1200);
  const noMatch = queryFeed('caro-kann');
  assert.equal(noMatch.length, 0);
  assert.equal(paginateLibraryItems(noMatch, 3, 25).items.length, 0);
  assert.equal(libraryRangeLabel(noMatch.length, 3, 25), 'Showing 0 of 0');
});
