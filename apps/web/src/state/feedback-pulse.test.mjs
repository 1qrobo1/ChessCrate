import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FEEDBACK_COOLDOWN_MS,
  FEEDBACK_PULSE_STORAGE_KEY,
  buildFeedbackPulsePayload,
  dismissFeedbackSurface,
  isFeedbackOnCooldown,
  sanitizePulseContext,
  sendFeedbackPulse
} from './feedback-pulse.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    dump: () => map.get(FEEDBACK_PULSE_STORAGE_KEY)
  };
}

test('feedback pulse enforces a 7-day per-surface cooldown', () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;

  assert.equal(isFeedbackOnCooldown('review', { now: t0, storage }), false);
  dismissFeedbackSurface('review', { now: t0, storage });

  assert.equal(isFeedbackOnCooldown('review', { now: t0 + 1000, storage }), true);
  assert.equal(isFeedbackOnCooldown('review', { now: t0 + FEEDBACK_COOLDOWN_MS - 1, storage }), true);
  assert.equal(isFeedbackOnCooldown('review', { now: t0 + FEEDBACK_COOLDOWN_MS + 1, storage }), false);
  // Cooldown is isolated per surface
  assert.equal(isFeedbackOnCooldown('endgames', { now: t0 + 1000, storage }), false);
});

test('sanitizePulseContext strips PII, secrets, PGNs, usernames, and prompt text', () => {
  const cleaned = sanitizePulseContext({
    moveCount: 42,
    accuracy: 88.4,
    syzygyUsed: true,
    engineMode: 'local',
    apiKey: 'sk-123456789',
    token: 'secret-token',
    secret: 'top-secret',
    authorization: 'Bearer abc',
    rawSecretVal: 'sk-leaked-in-value',
    bearerVal: 'Bearer leaked',
    pgn: '1. e4 e5 2. Nf3 Nc6',
    prompt: 'What was my blunder?',
    username: 'Magnus',
    white: 'Alice',
    black: 'Bob',
    opponent: 'Charlie',
    badNum: NaN,
    toolsUsed: ['get_game_review', 'inspect_position_tactics', 'apiKey']
  });

  assert.deepEqual(cleaned, {
    moveCount: 42,
    accuracy: 88.4,
    syzygyUsed: true,
    engineMode: 'local',
    toolsUsed: ['get_game_review', 'inspect_position_tactics']
  });
});

test('buildFeedbackPulsePayload maps categories and caps message length', () => {
  const reviewPayload = buildFeedbackPulsePayload({
    surface: 'review',
    vote: 'up',
    note: 'Felt spot on',
    context: { moveCount: 30, apiKey: 'sk-nope' },
    route: '/review'
  });
  assert.equal(reviewPayload.category, 'eval-move-label');
  assert.ok(reviewPayload.message.includes('THUMBS UP'));
  assert.ok(reviewPayload.message.includes('Felt spot on'));
  assert.ok(!reviewPayload.message.includes('sk-nope'));
  assert.equal(reviewPayload.metadata.route, '/review');

  const coachDown = buildFeedbackPulsePayload({
    surface: 'coach',
    vote: 'down',
    note: 'x'.repeat(2500),
    context: { provider: 'ollama' },
    route: '/coach'
  });
  assert.equal(coachDown.category, 'confusing-ux');
  assert.ok(coachDown.message.length <= 1950);
});

test('sendFeedbackPulse swallows offline errors and persists cooldown', async () => {
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;
  let calls = 0;

  const res = await sendFeedbackPulse({
    surface: 'endgames',
    vote: 'up',
    context: { drillId: 'lucena', syzygyUsed: true, username: 'ShouldDrop' },
    now: t0,
    storage,
    sendFn: async (payload) => {
      calls += 1;
      assert.ok(!payload.message.includes('ShouldDrop'));
      throw new Error('Network offline');
    }
  });

  assert.equal(calls, 1);
  assert.deepEqual(res, { ok: true, sent: false });
  assert.equal(isFeedbackOnCooldown('endgames', { now: t0 + 5000, storage }), true);
});
