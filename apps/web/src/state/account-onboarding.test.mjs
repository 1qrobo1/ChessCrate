import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ONBOARDING_GATED_ROUTES,
  WARMUP_INTERMISSION_PUZZLES,
  buildPersonalDiagnosis,
  isOnboardingGatedPath,
  readAccountOnboarding,
  resetAccountOnboarding,
  resolveConnectedProfile,
  saveAccountOnboarding,
  shouldLaunchFirstRunOnboarding,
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

test('shouldLaunchFirstRunOnboarding is opt-in only and never auto-launches on cold arrivals or deep links', () => {
  for (const pathname of ['/', '/dashboard', '/openings', '/puzzles', '/audit', '/review', '/dna', '/pacing']) {
    assert.equal(shouldLaunchFirstRunOnboarding({ pathname, libraryCount: 0, accountCount: 0, state: { completed: false, skipped: false } }), false, `expected ${pathname} to stay open`);
  }
  assert.equal(shouldLaunchFirstRunOnboarding({ pathname: '/dashboard', libraryCount: 0, accountCount: 0, state: { completed: true, skipped: false }, activeSession: true }), true);
  assert.equal(shouldLaunchFirstRunOnboarding({ pathname: '/settings/account', libraryCount: 3, accountCount: 1, state: { completed: true, skipped: false }, activeSession: true }), true);
});

test('resolveConnectedProfile returns unified local identity and buildPersonalDiagnosis produces 3 concrete findings', () => {
  const profile = resolveConnectedProfile({
    accountOnboarding: { provider: 'lichess', username: 'TacticalHero', focus: 'openings' },
    accountSync: { accounts: [] },
    library: []
  });
  assert.equal(profile.connected, true);
  assert.equal(profile.provider, 'lichess');
  assert.equal(profile.username, 'TacticalHero');
  assert.equal(profile.focus, 'openings');

  assert.ok(WARMUP_INTERMISSION_PUZZLES.length >= 2);
  assert.equal(WARMUP_INTERMISSION_PUZZLES[0].isWarmup, true);
  assert.equal(WARMUP_INTERMISSION_PUZZLES[0].threatArrow.color, '#FF7570');

  const diagnosis = buildPersonalDiagnosis([
    {
      username: 'TacticalHero',
      review: {
        headers: { White: 'TacticalHero', Black: 'Rival', Result: '0-1', Opening: 'Italian Game' },
        summaries: { w: { accuracy: 74.2, estimatedRating: 1480 } },
        records: [
          { color: 'w', moveNumber: 5, classification: { type: 'blunder' } },
          { color: 'w', moveNumber: 18, classification: { type: 'mistake' } }
        ]
      }
    }
  ], { username: 'TacticalHero', focus: 'openings' });

  assert.equal(diagnosis.gamesReviewed, 1);
  assert.equal(diagnosis.avgAccuracy, 74.2);
  assert.equal(diagnosis.avgRating, 1480);
  assert.equal(diagnosis.findings.length, 3);
  assert.equal(diagnosis.biggestOpeningLeak.name, 'Italian Game');
});
