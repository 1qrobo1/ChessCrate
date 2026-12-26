// Pure pagination helpers for the Blunder Fix spaced-repetition queue.
// Kept free of React so the slicing/clamping rules can be unit tested.

import { QUEUE_PAGE_SIZE as QUEUE_PAGE_SIZE_CONFIG } from '../config/app-constants.js';

export const QUEUE_PAGE_SIZE = QUEUE_PAGE_SIZE_CONFIG;

export function clampQueueLimit(limit, total, pageSize = QUEUE_PAGE_SIZE) {
  const safeTotal = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
  const safeLimit = Number.isFinite(limit) ? Math.floor(limit) : pageSize;
  return Math.min(Math.max(safeLimit, pageSize), Math.max(pageSize, safeTotal));
}

export function visibleQueueItems(items, limit, pageSize = QUEUE_PAGE_SIZE) {
  const list = Array.isArray(items) ? items : [];
  return list.slice(0, clampQueueLimit(limit, list.length, pageSize));
}

export function queueHiddenCount(total, limit) {
  const safeTotal = Number.isFinite(total) && total > 0 ? Math.floor(total) : 0;
  return Math.max(0, safeTotal - limit);
}

export function nextQueueStep(total, limit, pageSize = QUEUE_PAGE_SIZE) {
  return Math.min(pageSize, queueHiddenCount(total, limit));
}
