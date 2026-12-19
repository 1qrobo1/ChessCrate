import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOBILE_PRIMARY_TABS,
  buildMobileMoreGroups,
  resolveMobileActiveTab
} from './mobile-nav.js';

test('MOBILE_PRIMARY_TABS exposes the four core mobile destinations', () => {
  assert.deepEqual(
    MOBILE_PRIMARY_TABS.map((tab) => tab.id),
    ['dashboard', 'review', 'analysis', 'puzzles']
  );
});

test('resolveMobileActiveTab highlights primary tabs and maps all secondary sections to More', () => {
  assert.equal(resolveMobileActiveTab('dashboard'), 'dashboard');
  assert.equal(resolveMobileActiveTab('review'), 'review');
  assert.equal(resolveMobileActiveTab('analysis'), 'analysis');
  assert.equal(resolveMobileActiveTab('puzzles'), 'puzzles');
  assert.equal(resolveMobileActiveTab('puzzle-analysis'), 'more');
  assert.equal(resolveMobileActiveTab('openings'), 'more');
  assert.equal(resolveMobileActiveTab('sparring'), 'more');
  assert.equal(resolveMobileActiveTab('settings'), 'more');
  assert.equal(resolveMobileActiveTab('settings-data'), 'more');
  assert.equal(resolveMobileActiveTab('gm-games'), 'more');
});

test('buildMobileMoreGroups builds complete, duplicate-free manifest groups', () => {
  const groups = buildMobileMoreGroups();
  assert.equal(groups.length, 4);
  assert.deepEqual(groups.map((group) => group.title), ['Play & Review', 'Practice', 'Progress', 'Settings']);
  const ids = groups.flatMap((group) => group.items.map((item) => item.id));
  assert.equal(ids.length, new Set(ids).size);
  for (const id of ['openings', 'sparring', 'dna', 'pacing', 'coach', 'gm-games', 'maneuvers', 'visualization', 'prophylaxis', 'eval-drill', 'settings', 'settings-navigation', 'settings-review', 'settings-accounts', 'settings-data', 'settings-coach', 'settings-appearance']) {
    assert.ok(ids.includes(id), `missing mobile More entry: ${id}`);
  }
  for (const id of ['woodpecker', 'training', 'leaderboard', 'courses', 'styles', 'account', 'daily', 'telemetry']) {
    assert.equal(ids.includes(id), false, `removed route must not be in Mobile More: ${id}`);
  }
  assert.ok(groups.flatMap((group) => group.items).every((item) => item.path && item.label && item.icon));
});
