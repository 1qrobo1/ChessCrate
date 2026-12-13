import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ONBOARDING_GATED_ROUTES,
  isOnboardingGatedPath,
  readAccountOnboarding,
  resetAccountOnboarding,
  saveAccountOnboarding,
  shouldShowAccountOnboarding,
  summarizeOnboardingWeaknesses
} from './account-onboarding.js';

function createMockStorage() {
  const map = new Map();
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); }
  };
}

test('onboarding gates the 10 review-dependent routes and leaves puzzles/dashboard/review open', () => {
  for (const route of ONBOARDING_GATED_ROUTES) {
    assert.equal(isOnboardingGatedPath(route), true, `expected ${route} to be gated`);
    assert.equal(shouldShowAccountOnboarding({ pathname: route, libraryCount: 0, state: { completed: false, skipped: false } }), true);
  }
  for (const openRoute of ['/puzzles', '/dashboard', '/review', '/analysis', '/settings']) {
    assert.equal(isOnboardingGatedPath(openRoute), false, `expected ${openRoute} to stay open`);
    assert.equal(shouldShowAccountOnboarding({ pathname: openRoute, libraryCount: 0, state: { completed: false, skipped: false } }), false);
  }
});

test('onboarding persists completion/skip flags and unlocks once games are reviewed', () => {
  const storage = createMockStorage();
  assert.equal(readAccountOnboarding(storage).completed, false);

  const skipped = saveAccountOnboarding({ skipped: true }, storage);
  assert.equal(skipped.skipped, true);
  assert.equal(shouldShowAccountOnboarding({ pathname: '/training', libraryCount: 0, state: skipped }), false);

  const reset = resetAccountOnboarding(storage);
  assert.equal(reset.skipped, false);
  assert.equal(shouldShowAccountOnboarding({ pathname: '/training', libraryCount: 1, state: reset }), false);
  assert.equal(shouldShowAccountOnboarding({ pathname: '/training', libraryCount: 1, state: reset, activeSession: true }), true);
});

test('summarizeOnboardingWeaknesses aggregates blunder/mistake/miss/inaccuracy counts and top focus', () => {
  const sampleLibrary = [
    {
      username: 'Hero',
      review: {
        headers: { White: 'Hero', Black: 'Villain' },
        records: [
          { color: 'w', moveNumber: 8, classification: { type: 'blunder' } },
          { color: 'b', moveNumber: 8, classification: { type: 'blunder' } }, // opponent blunder ignored
          { color: 'w', moveNumber: 18, classification: { type: 'mistake' } },
          { color: 'w', moveNumber: 22, classification: { type: 'miss' } },
          { color: 'w', moveNumber: 25, classification: { type: 'inaccuracy' } }
        ]
      }
    }
  ];
  const summary = summarizeOnboardingWeaknesses(sampleLibrary);
  assert.equal(summary.games, 1);
  assert.equal(summary.blunders, 1);
  assert.equal(summary.mistakes, 1);
  assert.equal(summary.misses, 1);
  assert.equal(summary.inaccuracies, 1);
  assert.equal(summary.openingErrors, 1);
  assert.equal(summary.middlegameErrors, 2);
  assert.equal(summary.totalCritical, 3);
  assert.ok(summary.topFocus.length > 0);
});
