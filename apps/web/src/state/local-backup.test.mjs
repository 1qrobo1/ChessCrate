import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LOCAL_BACKUP_FORMAT,
  LOCAL_BACKUP_SCHEMA_VERSION,
  formatStorageBytes,
  importFullLocalBackupText,
  validateLocalBackupObject
} from './local-backup.js';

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
