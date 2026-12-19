import test from 'node:test';
import assert from 'node:assert/strict';
import { librarySearchText, matchesLibrarySearch } from './library-search.js';

const reviewItem = {
  title: 'ClubPlayer vs TrapMaster',
  username: 'ClubPlayer',
  importSource: 'demo',
  review: {
    headers: {
      White: 'ClubPlayer',
      Black: 'TrapMaster',
      Opening: 'Italian Game: Blackburne Shilling',
      Result: '0-1',
      ECO: 'C50'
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

test('library search finds reviewed games by player, opening, result, and source', () => {
  for (const query of ['ClubPlayer', 'TrapMaster', 'italian', 'blackburne', '0-1', 'C50', 'demo']) {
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

test('library search indexes case-insensitively and indexes puzzle reviews separately', () => {
  assert.match(librarySearchText(reviewItem, 'review'), /clubplayer/);
  assert.equal(matchesLibrarySearch(unreviewedGame, 'FRENCH', 'game'), true);
  const puzzle = { title: 'Mating Net', source: 'Lichess', solutionSan: ['Qh7+', 'Kf8', 'Qh8#'] };
  assert.equal(matchesLibrarySearch(puzzle, 'mate', 'puzzle'), false);
  assert.equal(matchesLibrarySearch(puzzle, 'Qh8#', 'puzzle'), true);
  assert.equal(matchesLibrarySearch(puzzle, 'lichess', 'puzzle'), true);
});
