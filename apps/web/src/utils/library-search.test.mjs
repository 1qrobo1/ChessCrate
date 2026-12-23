import test from 'node:test';
import assert from 'node:assert/strict';
import { librarySearchText, matchLibraryHaystack, matchesLibrarySearch } from './library-search.js';

const reviewItem = {
  title: 'Paul Morphy vs Duke Karl & Count Isouard',
  username: 'Paul Morphy',
  featuredSide: 'white',
  userColor: 'w',
  importSource: 'demo',
  review: {
    headers: {
      White: 'Paul Morphy',
      Black: 'Duke Karl & Count Isouard',
      Opening: 'Philidor Defense',
      Result: '1-0',
      ECO: 'C41'
    }
  }
};

const unreviewedGame = {
  white: 'Alice',
  black: 'Bob',
  opening: 'French Defense: Exchange Variation',
  result: '1-0',
  provider: 'lichess',
  username: 'Alice',
  moveNumber: 24
};

test('library search finds reviewed classics by player, opening, result, and source', () => {
  for (const query of ['Paul Morphy', 'Duke Karl', 'philidor', '1-0', 'C41', 'demo']) {
    assert.equal(matchesLibrarySearch(reviewItem, query, 'review'), true, `expected "${query}" to match`);
  }
  assert.equal(matchesLibrarySearch(reviewItem, 'sicilian', 'review'), false);
});

test('library search matches the visible White/Black side labels on stored games', () => {
  assert.equal(matchesLibrarySearch(reviewItem, 'White'), true);
  assert.equal(matchesLibrarySearch(unreviewedGame, 'black', 'game'), true);
  assert.equal(matchesLibrarySearch(unreviewedGame, 'white', 'game'), true);
  assert.equal(matchesLibrarySearch(unreviewedGame, 'Alice Bob', 'game'), true);
  assert.equal(matchesLibrarySearch(unreviewedGame, 'Alice sicilian', 'game'), false);
});

test('matchLibraryHaystack matches precomputed lowercase text with whole and multi-token queries', () => {
  const haystack = librarySearchText(reviewItem, 'review');
  assert.equal(matchLibraryHaystack(haystack, ''), true);
  assert.equal(matchLibraryHaystack(haystack, '   '), true);
  assert.equal(matchLibraryHaystack(haystack, 'MORPHY'), true);
  assert.equal(matchLibraryHaystack(haystack, 'Paul Philidor'), true);
  assert.equal(matchLibraryHaystack(haystack, 'Paul Sicilian'), false);
  assert.equal(matchLibraryHaystack('', 'anything'), false);
  assert.equal(matchLibraryHaystack('', ''), true);
  assert.equal(matchLibraryHaystack(null, 'anything'), false);
});

test('library search indexes case-insensitively and indexes puzzle reviews separately', () => {
  assert.match(librarySearchText(reviewItem, 'review'), /paul morphy/);
  assert.match(librarySearchText(reviewItem, 'review'), /philidor/);
  assert.equal(matchesLibrarySearch(unreviewedGame, 'FRENCH', 'game'), true);
  const puzzle = { title: 'Mating Net', source: 'Lichess', solutionSan: ['Qh7+', 'Kf8', 'Qh8#'] };
  assert.equal(matchesLibrarySearch(puzzle, 'mate', 'puzzle'), false);
  assert.equal(matchesLibrarySearch(puzzle, 'Qh8#', 'puzzle'), true);
  assert.equal(matchesLibrarySearch(puzzle, 'lichess', 'puzzle'), true);
});
