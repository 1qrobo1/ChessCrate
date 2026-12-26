import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LOCAL_BACKUP_FORMAT,
  LOCAL_BACKUP_SCHEMA_VERSION,
  buildFullLocalBackupPayload,
  formatStorageBytes,
  importFullLocalBackupText,
  redactCoachConfigForExport,
  sanitizeManagedStorageEntry,
  validateLocalBackupObject
} from './local-backup.js';
import { COACH_CONFIG_KEY } from './library.js';
import { UI_STYLES } from './ui-styles.js';

function createStorageMock(seed = {}) {
  const store = new Map(Object.entries(seed));
  return {
    get length() { return store.size; },
    key(index) { return [...store.keys()][index] ?? null; },
    getItem(key) { return store.has(key) ? store.get(key) : null; },
    setItem(key, value) { store.set(key, String(value)); },
    removeItem(key) { store.delete(key); },
    clear() { store.clear(); },
    dump() { return Object.fromEntries(store.entries()); }
  };
}

test('formatStorageBytes formats bytes cleanly across units', () => {
  assert.equal(formatStorageBytes(0), '0 B');
  assert.equal(formatStorageBytes(512), '512 B');
  assert.equal(formatStorageBytes(2048), '2.0 KB');
  assert.equal(formatStorageBytes(2.5 * 1024 * 1024), '2.50 MB');
});

test('validateLocalBackupObject accepts valid v1 backup and rejects malformed payloads', () => {
  const valid = validateLocalBackupObject({
    format: LOCAL_BACKUP_FORMAT,
    version: LOCAL_BACKUP_SCHEMA_VERSION,
    localStorage: { 'openchesscoach.uiStyle': 'obsidian' },
    indexedDB: { reviews: [], queueJobs: [], queueBlunders: [], userProfile: null }
  });
  assert.equal(valid.ok, true);

  assert.equal(validateLocalBackupObject(null).ok, false);
  assert.equal(validateLocalBackupObject({ format: 'wrong', version: 1 }).ok, false);
  assert.equal(validateLocalBackupObject({ format: LOCAL_BACKUP_FORMAT, version: 99 }).ok, false);
  assert.equal(validateLocalBackupObject({
    format: LOCAL_BACKUP_FORMAT,
    version: LOCAL_BACKUP_SCHEMA_VERSION,
    indexedDB: { reviews: 'not-an-array' }
  }).ok, false);
});

test('importFullLocalBackupText rejects empty or invalid JSON gracefully', async () => {
  assert.equal((await importFullLocalBackupText('')).ok, false);
  assert.equal((await importFullLocalBackupText('{not json')).ok, false);
});

test('backup export redacts the coach apiKey from openchesscoach.coach', async () => {
  const redacted = JSON.parse(redactCoachConfigForExport(JSON.stringify({
    provider: 'cloud',
    apiKey: 'super-secret-key',
    model: 'gemini-2.0-flash'
  })));
  assert.equal(redacted.provider, 'cloud');
  assert.equal(redacted.apiKey, '');
  assert.equal(JSON.stringify(redacted).includes('super-secret-key'), false);

  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = createStorageMock({
    [COACH_CONFIG_KEY]: JSON.stringify({ provider: 'cloud', apiKey: 'super-secret-key', model: 'gemini-2.0-flash' })
  });
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  try {
    const payload = await buildFullLocalBackupPayload({ library: [] });
    const exportedCoach = payload.localStorage[COACH_CONFIG_KEY];
    assert.ok(exportedCoach);
    assert.equal(exportedCoach.includes('super-secret-key'), false);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('backup import drops invalid uiStyle and malformed coach config values', () => {
  const validStyle = UI_STYLES[0].id;
  assert.equal(sanitizeManagedStorageEntry('openchesscoach.uiStyle', validStyle), validStyle);
  assert.equal(sanitizeManagedStorageEntry('openchesscoach.uiStyle', 'not-a-style'), null);
  assert.equal(sanitizeManagedStorageEntry('openchesscoach.uiStyle', '<script>'), null);

  assert.equal(sanitizeManagedStorageEntry(COACH_CONFIG_KEY, '{not json'), null);
  assert.equal(sanitizeManagedStorageEntry(COACH_CONFIG_KEY, JSON.stringify({ provider: 'evil' })), null);

  const cleaned = JSON.parse(sanitizeManagedStorageEntry(COACH_CONFIG_KEY, JSON.stringify({
    provider: 'cloud',
    apiKey: 'k'.repeat(2000),
    model: 'gemini',
    baseUrl: 'javascript:alert(1)'
  })));
  assert.equal(cleaned.provider, 'cloud');
  assert.equal(cleaned.baseUrl, undefined);
  assert.ok(cleaned.apiKey.length <= 512);

  const validUrl = JSON.parse(sanitizeManagedStorageEntry(COACH_CONFIG_KEY, JSON.stringify({
    provider: 'ollama',
    baseUrl: 'http://localhost:11434'
  })));
  assert.equal(validUrl.baseUrl, 'http://localhost:11434');
  assert.equal(validUrl.apiKey, undefined);
});

test('importFullLocalBackupText writes sanitized localStorage values only', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = createStorageMock();
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  try {
    const backup = {
      format: LOCAL_BACKUP_FORMAT,
      version: LOCAL_BACKUP_SCHEMA_VERSION,
      localStorage: {
        'openchesscoach.uiStyle': 'not-a-real-style',
        [COACH_CONFIG_KEY]: JSON.stringify({ provider: 'invalid-provider' })
      },
      indexedDB: { reviews: [], queueJobs: [], queueBlunders: [], userProfile: null }
    };
    const result = await importFullLocalBackupText(JSON.stringify(backup));
    assert.equal(result.ok, true);
    const stored = storage.dump();
    assert.equal(stored['openchesscoach.uiStyle'], undefined);
    assert.equal(stored[COACH_CONFIG_KEY], undefined);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('P3-3 regression: replace import clears managed keys even without a localStorage section, merge preserves them', async () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = createStorageMock({
    'openchesscoach.uiStyle': 'obsidian',
    occ_queue: 'cached',
    'occ.training': 'cached',
    'unrelated.setting': 'keep-me'
  });
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  try {
    const backup = {
      format: LOCAL_BACKUP_FORMAT,
      version: LOCAL_BACKUP_SCHEMA_VERSION,
      indexedDB: { reviews: [], queueJobs: [], queueBlunders: [], userProfile: null }
    };

    const merged = await importFullLocalBackupText(JSON.stringify(backup), { merge: true });
    assert.equal(merged.ok, true);
    let stored = storage.dump();
    assert.equal(stored['openchesscoach.uiStyle'], 'obsidian');
    assert.equal(stored.occ_queue, 'cached');
    assert.equal(stored['occ.training'], 'cached');
    assert.equal(stored['unrelated.setting'], 'keep-me');

    const replaced = await importFullLocalBackupText(JSON.stringify(backup));
    assert.equal(replaced.ok, true);
    stored = storage.dump();
    assert.equal(stored['openchesscoach.uiStyle'], undefined);
    assert.equal(stored.occ_queue, undefined);
    assert.equal(stored['occ.training'], undefined);
    assert.equal(stored['unrelated.setting'], 'keep-me', 'unmanaged keys must survive replace mode');
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});
