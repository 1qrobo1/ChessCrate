import assert from 'node:assert/strict';
import test from 'node:test';
import {
  QUEUE_PAGE_SIZE,
  clampQueueLimit,
  nextQueueStep,
  queueHiddenCount,
  visibleQueueItems
} from './queue-pagination.js';

function makeQueue(count) {
  return Array.from({ length: count }, (_, index) => ({ id: `b-${index + 1}`, moveNumber: index + 1 }));
}

test('queue pagination renders one page by default and walks the full 2,533-item queue', () => {
  const items = makeQueue(2533);
  assert.equal(QUEUE_PAGE_SIZE, 25);
  assert.equal(visibleQueueItems(items, QUEUE_PAGE_SIZE).length, 25);
  assert.equal(visibleQueueItems(items, QUEUE_PAGE_SIZE)[24].id, 'b-25');
  assert.equal(queueHiddenCount(items.length, QUEUE_PAGE_SIZE), 2508);
  assert.equal(nextQueueStep(items.length, QUEUE_PAGE_SIZE), 25);

  // Clicking "Show more" repeatedly must eventually show every item.
  let limit = QUEUE_PAGE_SIZE;
  let steps = 0;
  while (queueHiddenCount(items.length, limit) > 0) {
    limit += QUEUE_PAGE_SIZE;
    steps += 1;
  }
  assert.equal(limit, 2550);
  assert.equal(steps, 101);
  assert.equal(visibleQueueItems(items, limit).length, 2533);
  assert.equal(visibleQueueItems(items, 2525).length, 2525);
  assert.equal(nextQueueStep(items.length, 2525), 8);
});

test('queue limit clamps on queue mutation and never collapses below one page', () => {
  assert.equal(clampQueueLimit(250, 2533), 250);
  assert.equal(clampQueueLimit(250, 40), 40);
  assert.equal(clampQueueLimit(10, 40), 25);
  assert.equal(clampQueueLimit(500, 5), 25);
  assert.equal(clampQueueLimit(Number.NaN, 2533), 25);
  assert.equal(clampQueueLimit(25, 0), 25);
  assert.equal(visibleQueueItems(makeQueue(10), 500).length, 10);
  assert.equal(visibleQueueItems(null, 25).length, 0);
});
