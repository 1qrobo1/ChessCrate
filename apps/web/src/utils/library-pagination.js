// Pure pagination helpers for the Game Library. Kept framework-free so the
// 1,000+ game scale cases can be verified in node tests.

import {
  DEFAULT_LIBRARY_PAGE_SIZE as DEFAULT_LIBRARY_PAGE_SIZE_CONFIG,
  LIBRARY_PAGE_SIZES as LIBRARY_PAGE_SIZES_CONFIG
} from '../config/app-constants.js';

export const LIBRARY_PAGE_SIZES = LIBRARY_PAGE_SIZES_CONFIG;
export const DEFAULT_LIBRARY_PAGE_SIZE = DEFAULT_LIBRARY_PAGE_SIZE_CONFIG;

export function normalizeLibraryPageSize(value) {
  const parsed = Number(value);
  return LIBRARY_PAGE_SIZES.includes(parsed) ? parsed : DEFAULT_LIBRARY_PAGE_SIZE;
}

export function libraryPageCount(totalItems, pageSize = DEFAULT_LIBRARY_PAGE_SIZE) {
  const total = Math.max(0, Number(totalItems) || 0);
  const size = normalizeLibraryPageSize(pageSize);
  return Math.max(1, Math.ceil(total / size));
}

export function clampLibraryPage(page, totalItems, pageSize = DEFAULT_LIBRARY_PAGE_SIZE) {
  const parsed = Math.floor(Number(page) || 1);
  return Math.min(libraryPageCount(totalItems, pageSize), Math.max(1, parsed));
}

export function paginateLibraryItems(items, page = 1, pageSize = DEFAULT_LIBRARY_PAGE_SIZE) {
  const list = Array.isArray(items) ? items : [];
  const size = normalizeLibraryPageSize(pageSize);
  const pageCount = libraryPageCount(list.length, size);
  const current = clampLibraryPage(page, list.length, size);
  const startIndex = (current - 1) * size;
  const slice = list.slice(startIndex, startIndex + size);
  return {
    items: slice,
    page: current,
    pageCount,
    total: list.length,
    pageSize: size,
    startIndex,
    endIndex: startIndex + slice.length
  };
}

export function libraryRangeLabel(totalItems, page = 1, pageSize = DEFAULT_LIBRARY_PAGE_SIZE) {
  const total = Math.max(0, Number(totalItems) || 0);
  if (total === 0) return 'Showing 0 of 0';
  const size = normalizeLibraryPageSize(pageSize);
  const current = clampLibraryPage(page, total, size);
  const startIndex = (current - 1) * size;
  const endIndex = Math.min(total, startIndex + size);
  return `Showing ${startIndex + 1}\u2013${endIndex} of ${total}`;
}
