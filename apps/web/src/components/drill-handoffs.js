// Route handoff helpers for the hub, diagnostic, drill, and account pages.
// Query parameters keep a destination bookmarkable and reload-safe; the
// session handoff carries a custom mistake drill without storing it in the URL.

import { STORAGE_KEYS } from '../config/app-constants.js';

export const MISTAKE_DRILL_HANDOFF_KEY = STORAGE_KEYS.mistakeDrillHandoff;

function appendParams(path, params = {}) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export function analysisPositionPath({ fen = '', opening = '', eco = '', pgn = '', ply = '', title = '' } = {}) {
  return appendParams('/analysis', { fen, opening, eco, pgn, ply, title });
}

export function openingsPath({ eco = '', query = '' } = {}) {
  return appendParams('/openings', { eco, q: query });
}

export function openingWeaknessPath({ eco = '', opening = '' } = {}) {
  return appendParams('/opening-weakness', { eco, opening });
}

export function reviewGamePath(gameKey = '', ply = '') {
  return appendParams('/review', { game: gameKey, ply });
}

export function sparringPositionPath(fen = '') {
  return appendParams('/sparring', { fen });
}

export function trainingDrillPath({ theme = '', fen = '', title = '' } = {}) {
  return appendParams('/training', { theme, fen, title });
}

export function navigateToPath(path, onNavigate = null) {
  if (!path) return;
  if (typeof onNavigate === 'function') {
    onNavigate(path);
    return;
  }
  if (typeof window === 'undefined') return;
  window.history.pushState({}, '', path);
  window.dispatchEvent(new Event('popstate'));
}

export function writeMistakeDrillHandoff(payload) {
  if (typeof window === 'undefined' || !window.sessionStorage) return false;
  if (!payload || typeof payload !== 'object' || !payload.fen) return false;
  try {
    window.sessionStorage.setItem(MISTAKE_DRILL_HANDOFF_KEY, JSON.stringify({ ...payload, at: Date.now() }));
    return true;
  } catch (_error) {
    return false;
  }
}

export function readMistakeDrillHandoff() {
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(MISTAKE_DRILL_HANDOFF_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !data.fen) return null;
    return data;
  } catch (_error) {
    return null;
  }
}

export function clearMistakeDrillHandoff() {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try { window.sessionStorage.removeItem(MISTAKE_DRILL_HANDOFF_KEY); } catch (_error) { /* ignore */ }
}

export function readSearchParam(name, search = null) {
  if (!name) return '';
  if (typeof window === 'undefined' && search === null) return '';
  try {
    const raw = search === null ? window.location.search : search;
    return new URLSearchParams(raw || '').get(name) || '';
  } catch (_error) {
    return '';
  }
}

export function filterRowsByEco(rows, eco) {
  const list = Array.isArray(rows) ? rows : [];
  const needle = String(eco || '').trim().toLowerCase();
  if (!needle) return list;
  return list.filter((row) => {
    const rowEco = String(row?.eco || '').trim().toLowerCase();
    const rowOpening = String(row?.opening || row?.name || row?.variation || '').trim().toLowerCase();
    return rowEco === needle || rowEco.startsWith(needle) || rowOpening.includes(needle);
  });
}

export function filterCoursesByEco(courses, eco) {
  const list = Array.isArray(courses) ? courses : [];
  const needle = String(eco || '').trim().toLowerCase();
  if (!needle) return list;
  return list.filter((course) => {
    const fields = [course?.eco, course?.name, course?.variation, course?.tagline].map((value) => String(value || '').toLowerCase());
    return fields.some((value) => value === needle || value.startsWith(needle) || value.includes(needle));
  });
}

export function passThresholdMessage(added = 0, upToDate = false, failed = 0) {
  if (failed > 0 && added === 0) return 'Could not finish syncing every account. Try again.';
  if (added > 0) return `Added ${added} new game${added === 1 ? '' : 's'}`;
  if (upToDate) return 'Already up to date';
  return 'Already up to date';
}
