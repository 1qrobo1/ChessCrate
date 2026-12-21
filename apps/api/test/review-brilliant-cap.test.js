'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { applyBrilliantCap } = require('../src/review');

test('per-game Brilliant cap keeps the earliest two and explains every fallback', () => {
  const records = [0, 1, 2].map((index) => ({
    classification: { type: 'brilliant', baseType: index === 2 ? 'great' : 'best' },
    verification: { confirmedType: 'brilliant' }
  }));
  applyBrilliantCap(records);
  assert.deepEqual(records.map((record) => record.classification.type), ['brilliant', 'brilliant', 'great']);
  assert.match(records[2].classification.brilliantLimit, /cap of 2/);
  assert.equal(records[2].verification.confirmedType, 'great');
});

test('per-game Brilliant cap is configurable and defaults a missing base label to best', () => {
  const records = [0, 1].map(() => ({ classification: { type: 'brilliant' } }));
  applyBrilliantCap(records, 1);
  assert.deepEqual(records.map((record) => record.classification.type), ['brilliant', 'best']);
  assert.match(records[1].classification.brilliantLimit, /cap of 1/);
});

test('per-game Brilliant cap keeps a verified forced-mate sacrifice Brilliant after the budget is used', () => {
  const records = [0, 1, 2, 3].map((index) => ({
    color: 'w',
    classification: { type: 'brilliant', baseType: 'great' },
    engineAfter: index === 2 ? { rawCp: 9900, forcedMoveDerived: true } : { rawCp: 500 }
  }));
  applyBrilliantCap(records);
  assert.deepEqual(records.map((record) => record.classification.type), ['brilliant', 'brilliant', 'brilliant', 'great']);
  assert.match(records[3].classification.brilliantLimit, /cap of 2/);
});
