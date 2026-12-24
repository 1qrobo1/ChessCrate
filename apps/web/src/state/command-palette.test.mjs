import { test } from 'node:test';
import assert from 'node:assert/strict';

import { PALETTE_GROUP_ORDER, ROUTE_MANIFEST, ROUTE_MANIFEST_BY_ID, manifestSearchItems } from '../routes/route-manifest.js';
import { pathToSection, sectionToPath, titleForSection } from '../routes/flat-routes.js';
import {
  COMMAND_PALETTE_FUSE_OPTIONS,
  COMMAND_PALETTE_GROUP_ORDER,
  COMMAND_PALETTE_ITEMS,
  damerauLevenshteinDistance,
  groupCommandPaletteResults,
  searchCommandPalette
} from './command-palette.js';

test('route manifest reflects the finalized hub architecture without thin duplicate routes', () => {
  const required = [
    'dashboard', 'review', 'library', 'analysis', 'puzzles', 'audit', 'openings', 'endgames',
    'sparring', 'dna', 'pacing', 'coach', 'shield', 'gm-games', 'maneuvers', 'visualization',
    'prophylaxis', 'eval-drill', 'settings', 'settings-navigation', 'settings-review',
    'settings-accounts', 'settings-data', 'settings-coach', 'settings-appearance'
  ];
  for (const id of required) {
    assert.ok(ROUTE_MANIFEST_BY_ID[id], `missing manifest entry: ${id}`);
  }
  for (const removed of [
    'daily', 'account', 'styles', 'leaderboard', 'courses', 'telemetry', 'training', 'conversion',
    'matrix', 'opening-weakness', 'woodpecker', 'mate-drill', 'quiet-moves', 'intuition-storm', 'puzzle-analysis'
  ]) {
    assert.equal(ROUTE_MANIFEST_BY_ID[removed], undefined, `removed route must not remain in the manifest: ${removed}`);
  }
  assert.equal(ROUTE_MANIFEST_BY_ID['gm-games'].path, '/gm-games');
  assert.equal(new Set(ROUTE_MANIFEST.map((route) => route.path)).size, ROUTE_MANIFEST.length);
  assert.equal(new Set(ROUTE_MANIFEST.map((route) => route.hint)).size, ROUTE_MANIFEST.length);
  assert.ok(ROUTE_MANIFEST.every((route) => route.hint.length === 1));
});

test('the palette is driven by the single manifest and preserves group order', () => {
  assert.deepEqual(COMMAND_PALETTE_GROUP_ORDER, [...PALETTE_GROUP_ORDER]);
  assert.equal(COMMAND_PALETTE_ITEMS.length, ROUTE_MANIFEST.length);
  assert.equal(COMMAND_PALETTE_ITEMS.length, manifestSearchItems().length);
  const groups = groupCommandPaletteResults('');
  assert.deepEqual(groups.map((group) => group.name), [...PALETTE_GROUP_ORDER]);
  assert.ok(groups.find((g) => g.name === 'TRAINING').items.some((i) => i.id === 'puzzles'));
  assert.ok(groups.find((g) => g.name === 'TRAINING').items.some((i) => i.id === 'shield'));
  assert.ok(groups.find((g) => g.name === 'STUDY DRILLS').items.some((i) => i.id === 'gm-games'));
  assert.ok(groups.find((g) => g.name === 'SETTINGS').items.some((i) => i.id === 'settings-data'));
  assert.equal(COMMAND_PALETTE_FUSE_OPTIONS.threshold, 0.3);
});

test('exact page-title queries rank their own page first', () => {
  const cases = [
    ['puzzles', '/puzzles'],
    ['puzzle', '/puzzles'],
    ['dashboard', '/dashboard'],
    ['analysis', '/analysis'],
    ['game review', '/review'],
    ['game library', '/library'],
    ['blunder fix', '/audit'],
    ['openings', '/openings'],
    ['endgames', '/endgames'],
    ['play vs bot', '/sparring'],
    ['chess dna', '/dna'],
    ['clock', '/pacing'],
    ['opencoach', '/coach'],
    ['blunder shield', '/puzzles?mode=shield'],
    ['gm games', '/gm-games'],
    ['settings', '/settings']
  ];
  for (const [query, expectedPath] of cases) {
    const results = searchCommandPalette(query);
    assert.ok(results.length > 0, `expected results for "${query}"`);
    assert.equal(results[0].path, expectedPath, `query "${query}" should open ${expectedPath} first, got ${results[0].title} (${results[0].path})`);
    const grouped = groupCommandPaletteResults(query);
    assert.equal(grouped[0].items[0].path, expectedPath);
  }
});

test('label searches resolve to the right destination and avoid misleading matches', () => {
  const cases = [
    ['sparring', '/sparring'],
    ['coach', '/coach'],
    ['shield', '/puzzles?mode=shield'],
    ['conversion', '/endgames'],
    ['guess the move', '/gm-games'],
    ['woodpecker', '/puzzles'],
    ['mate drill', '/puzzles'],
    ['quiet moves', '/puzzles'],
    ['intuition storm', '/puzzles'],
    ['data storage', '/settings/data'],
    ['backup', '/settings/data'],
    ['appearance', '/settings/appearance'],
    ['engine', '/settings/review'],
    ['connect account', '/settings/accounts'],
    ['pawn structure', '/openings'],
    ['opening weakness', '/openings'],
    ['telemetry', '/gm-games']
  ];
  for (const [query, expectedPath] of cases) {
    const first = searchCommandPalette(query)[0];
    assert.equal(first?.path, expectedPath, `query "${query}" should surface ${expectedPath}, got ${first?.path}`);
  }
  // Leaderboard was removed; searching it must never open Analysis.
  const leaderboard = searchCommandPalette('leaderboard');
  assert.equal(leaderboard.some((item) => item.path === '/analysis'), false);
  // Removed duplicate routes never appear directly.
  for (const removedPath of ['/training', '/telemetry', '/matrix', '/opening-weakness', '/woodpecker', '/styles', '/account', '/leaderboard', '/courses', '/daily']) {
    assert.equal(searchCommandPalette(removedPath).some((item) => item.path === removedPath), false);
  }
});

test('typo tolerance stays scoped and prefers the closest title or synonym', () => {
  assert.equal(damerauLevenshteinDistance('endgane', 'endgame'), 1);
  assert.equal(damerauLevenshteinDistance('opemimg', 'openings'), 3);
  assert.equal(damerauLevenshteinDistance('clokc', 'clock'), 1);
  const typoCases = [
    ['endgane', '/endgames'],
    ['opemimg', '/openings'],
    ['tactisc', '/puzzles'],
    ['clokc', '/pacing'],
    ['structre', '/openings'],
    ['databse', '/openings'],
    ['guss', '/gm-games'],
    ['telmetry', '/gm-games'],
    ['bludner', '/audit'],
    ['blidfold', '/visualization'],
    ['prophylaxsi', '/prophylaxis'],
    ['pawn structre', '/openings']
  ];
  for (const [typoQuery, expectedPath] of typoCases) {
    const results = searchCommandPalette(typoQuery);
    assert.ok(results.length > 0, `expected fuzzy results for typo "${typoQuery}"`);
    assert.equal(results[0].path, expectedPath, `typo "${typoQuery}" should resolve to ${expectedPath}, got ${results[0].path}`);
  }
  assert.deepEqual(searchCommandPalette('zzzz-no-chess-match'), []);
  assert.deepEqual(searchCommandPalette('gym'), []);
});

test('path helpers resolve manifest entries and legacy aliases', () => {
  for (const route of ROUTE_MANIFEST) {
    if (route.id === 'settings') {
      assert.equal(sectionToPath('settings'), '/settings/review');
      assert.equal(pathToSection('/settings'), 'settings');
      continue;
    }
    assert.equal(sectionToPath(route.id), route.path, `sectionToPath(${route.id})`);
    if (route.id.startsWith('settings-')) {
      assert.equal(pathToSection(route.path), 'settings');
    } else {
      assert.equal(pathToSection(route.path), route.id);
    }
    assert.ok(titleForSection(route.id).endsWith('ChessCrate'));
  }
  assert.equal(pathToSection('/more'), 'more');
  assert.equal(sectionToPath('more'), '/more');
  assert.equal(titleForSection('more'), 'More \u2014 ChessCrate');
  assert.equal(pathToSection('/telemetry'), 'gm-games');
  assert.equal(pathToSection('/unknown-path'), 'dashboard');
  assert.equal(sectionToPath('settings', 'accounts'), '/settings/accounts');
  assert.equal(sectionToPath('settings-accounts'), '/settings/accounts');
  assert.equal(pathToSection('/settings/accounts'), 'settings');
});
