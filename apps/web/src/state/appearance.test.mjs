import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_ORIENTATION_KEY,
  INTERACTION_PREFERENCES_KEY,
  normalizeBoardOrientation,
  readBoardOrientation,
  readInteractionPreferences,
  saveBoardOrientation,
  saveInteractionPreferences
} from './appearance.js';

function withMockStorage(fn) {
  const store = new Map();
  const prev = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, String(value)); },
    removeItem: (key) => { store.delete(key); }
  };
  try {
    return fn(store);
  } finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }
}

test('normalizeBoardOrientation only accepts w or b', () => {
  assert.equal(normalizeBoardOrientation('w'), 'w');
  assert.equal(normalizeBoardOrientation('b'), 'b');
  assert.equal(normalizeBoardOrientation(''), null);
  assert.equal(normalizeBoardOrientation('black'), null);
  assert.equal(normalizeBoardOrientation(null), null);
});

test('readBoardOrientation and saveBoardOrientation persist orientation cleanly', () => {
  withMockStorage((store) => {
    assert.equal(readBoardOrientation(), null);
    assert.equal(saveBoardOrientation('b'), 'b');
    assert.equal(store.get(BOARD_ORIENTATION_KEY), 'b');
    assert.equal(readBoardOrientation(), 'b');
    assert.equal(saveBoardOrientation('w'), 'w');
    assert.equal(readBoardOrientation(), 'w');
    assert.equal(saveBoardOrientation('invalid'), 'w');
  });
});

test('saveInteractionPreferences merges partial updates without losing sibling keys', () => {
  withMockStorage((store) => {
    assert.deepEqual(readInteractionPreferences(), { sounds: false, haptics: false, externalLinks: true, githubButton: true, discordButton: true });
    const afterSound = saveInteractionPreferences({ sounds: true });
    assert.deepEqual(afterSound, { sounds: true, haptics: false, externalLinks: true, githubButton: true, discordButton: true });
    assert.equal(JSON.parse(store.get(INTERACTION_PREFERENCES_KEY)).sounds, true);
    const afterHaptics = saveInteractionPreferences({ haptics: true });
    assert.deepEqual(afterHaptics, { sounds: true, haptics: true, externalLinks: true, githubButton: true, discordButton: true });
    const afterGithub = saveInteractionPreferences({ githubButton: false });
    assert.deepEqual(afterGithub, { sounds: true, haptics: true, externalLinks: true, githubButton: false, discordButton: true });
    assert.equal(JSON.parse(store.get(INTERACTION_PREFERENCES_KEY)).githubButton, false);
    assert.equal(readInteractionPreferences().githubButton, false);
    const afterDiscord = saveInteractionPreferences({ discordButton: false });
    assert.deepEqual(afterDiscord, { sounds: true, haptics: true, externalLinks: true, githubButton: false, discordButton: false });
    assert.equal(JSON.parse(store.get(INTERACTION_PREFERENCES_KEY)).discordButton, false);
    assert.equal(readInteractionPreferences().discordButton, false);
  });
});

test('older saved interaction preferences keep the GitHub and Discord buttons on by default', () => {
  withMockStorage((store) => {
    store.set(INTERACTION_PREFERENCES_KEY, JSON.stringify({ sounds: true, externalLinks: false }));
    const loaded = readInteractionPreferences();
    assert.equal(loaded.sounds, true);
    assert.equal(loaded.externalLinks, false);
    assert.equal(loaded.githubButton, true);
    assert.equal(loaded.discordButton, true);
  });
});
