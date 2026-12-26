// Client-side access to the Lichess CC0 puzzle databases.
// Offline: the verified 1,521-puzzle snapshot stored in apps/api/data.
// Online: the 6.15M-row Lichess/chess-puzzles dataset on Hugging Face.
// No generated or curated starter positions are ever used here.

import { Chess } from 'chess.js';
import offlinePuzzleDatabase from '../../../api/data/offline-puzzles.json' with { type: 'json' };
import { API_REQUEST_TIMEOUTS } from '../config/app-constants.js';

const ALLOWED_PUZZLE_THEMES = new Set([
  'mix',
  'endgame',
  'pawnEndgame',
  'rookEndgame',
  'bishopEndgame',
  'knightEndgame',
  'minorEndgame',
  'queenEndgame',
  'queenRookEndgame',
  'quietMove',
  'mate',
  'mateIn1',
  'mateIn2',
  'mateIn3',
  'fork',
  'pin',
  'skewer',
  'sacrifice',
  'deflection',
  'discoveredAttack',
  'trappedPiece',
  'hangingPiece',
  'crushing',
  'advantage',
  'defensiveMove',
  'zugzwang',
  'opening',
  'middlegame',
  'master',
  'superGM'
]);

const HF_PUZZLES_BASE = 'https://datasets-server.huggingface.co';

export const ONLINE_PUZZLE_CATALOG_SIZE = 6157341;
export const OFFLINE_PUZZLE_SOURCE_LABEL = offlinePuzzleDatabase?.source || 'Lichess CC0 Puzzle Database (offline snapshot)';
export const OFFLINE_PUZZLE_BANK_LABEL = 'Offline Lichess CC0 Bank';
export const ONLINE_PUZZLE_BANK_LABEL = 'Lichess CC0 Online Database (6.15M)';

const offlineRows = Array.isArray(offlinePuzzleDatabase?.puzzles) ? offlinePuzzleDatabase.puzzles : [];
export const OFFLINE_PUZZLE_CATALOG_SIZE = offlineRows.length;

export function normalizePuzzleTheme(rawTheme) {
  const cleaned = String(rawTheme || 'mix').trim();
  return ALLOWED_PUZZLE_THEMES.has(cleaned) ? cleaned : 'mix';
}

function themeMatchesOfflineRow(themes, requestedTheme) {
  if (!requestedTheme || requestedTheme === 'mix') return true;
  const lower = (Array.isArray(themes) ? themes : []).map((t) => String(t).toLowerCase());
  const target = String(requestedTheme).toLowerCase();
  if (target === 'minorendgame') {
    return lower.some((t) => t.includes('bishopendgame') || t.includes('knightendgame'));
  }
  if (target === 'mate') {
    return lower.some((t) => t.includes('mate'));
  }
  if (target === 'quietmove') {
    return lower.some((t) => t.includes('quiet') || t.includes('zugzwang') || t.includes('defensive'));
  }
  if (target === 'fork') {
    return lower.some((t) => t.includes('fork') || t.includes('pin') || t.includes('discovered') || t.includes('trapped') || t.includes('sacrifice'));
  }
  return lower.some((t) => t === target || t.includes(target));
}

function shuffleWith(arr, random = Math.random) {
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function convertLichessFenRowToPayload(row, sourceLabel) {
  try {
    let id;
    let fenBeforeSetup;
    let movesStr;
    let rating;
    let themes;
    if (Array.isArray(row)) {
      [id, fenBeforeSetup, movesStr, rating, themes] = row;
    } else {
      id = row?.PuzzleId || row?.id;
      fenBeforeSetup = row?.FEN || row?.fen;
      movesStr = row?.Moves || row?.moves;
      rating = row?.Rating ?? row?.rating ?? 1500;
      themes = Array.isArray(row?.Themes)
        ? row.Themes
        : typeof row?.Themes === 'string'
          ? row.Themes.split(/\s+/).filter(Boolean)
          : Array.isArray(row?.themes)
            ? row.themes
            : [];
    }
    if (!id || !fenBeforeSetup || !movesStr) return null;
    const moves = String(movesStr).trim().split(/\s+/).filter(Boolean);
    if (moves.length < 2) return null;

    const chess = new Chess(fenBeforeSetup);
    const setupUci = moves[0].toLowerCase();
    const setupMove = chess.move({
      from: setupUci.slice(0, 2),
      to: setupUci.slice(2, 4),
      ...(setupUci[4] ? { promotion: setupUci[4] } : {})
    });
    if (!setupMove) return null;
    const prevFen = chess.fen();
    const solution = moves.slice(1).map((m) => m.toLowerCase());

    // Validate the full solution line is legal from prevFen.
    const verify = new Chess(prevFen);
    for (const uci of solution) {
      const move = verify.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci[4] ? { promotion: uci[4] } : {})
      });
      if (!move) return null;
    }

    return {
      puzzle: {
        id: String(id),
        fen: prevFen,
        setupUci,
        setupSan: setupMove.san,
        rating: Number(rating) || 1500,
        themes: Array.isArray(themes) ? themes : [],
        solution
      },
      source: sourceLabel || OFFLINE_PUZZLE_BANK_LABEL
    };
  } catch (_error) {
    return null;
  }
}

export function queryOfflinePuzzleRows(rows, {
  count = 24,
  theme = 'mix',
  minRating = 0,
  maxRating = 3500,
  random = Math.random
} = {}) {
  const dbRows = Array.isArray(rows) ? rows : [];
  const normalizedTheme = normalizePuzzleTheme(theme);
  const limit = Math.max(1, Math.min(60, Number(count) || 24));
  const minR = Number.isFinite(Number(minRating)) ? Number(minRating) : 0;
  const maxR = Number.isFinite(Number(maxRating)) ? Number(maxRating) : 3500;

  let matched = dbRows.filter((row) => {
    const rating = Number(row?.[3]) || 1500;
    if (rating < minR || rating > maxR) return false;
    return themeMatchesOfflineRow(row?.[4], normalizedTheme);
  });

  if (matched.length < Math.min(6, limit)) {
    // Relax the rating filter first if the band was too narrow.
    matched = dbRows.filter((row) => themeMatchesOfflineRow(row?.[4], normalizedTheme));
  }

  const pool = shuffleWith([...matched], random);
  const puzzles = [];
  for (const row of pool) {
    if (puzzles.length >= limit) break;
    const converted = convertLichessFenRowToPayload(row, OFFLINE_PUZZLE_BANK_LABEL);
    if (converted) puzzles.push(converted);
  }

  return {
    source: `Offline Lichess CC0 Database (${dbRows.length.toLocaleString()} puzzles)`,
    mode: 'offline',
    theme: normalizedTheme,
    catalogSize: dbRows.length,
    totalMatching: matched.length,
    puzzles
  };
}

export function queryOfflinePuzzleDatabase(options = {}) {
  return queryOfflinePuzzleRows(offlineRows, options);
}

async function fetchHfRowsPage(offset, length, signal) {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const url = `${HF_PUZZLES_BASE}/rows?dataset=Lichess/chess-puzzles&config=default&split=train&offset=${offset}&length=${length}`;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; controller.abort(); }, API_REQUEST_TIMEOUTS.puzzleQuery);
  const abortFromCaller = () => controller.abort();
  signal?.addEventListener('abort', abortFromCaller, { once: true });
  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      signal: controller.signal
    });
    const text = await response.text();
    let data = null;
    let parsed = false;
    try {
      data = text ? JSON.parse(text) : {};
      parsed = true;
    } catch (_error) {
      parsed = false;
    }
    if (!response.ok) {
      const detail = parsed && typeof data?.error === 'string'
        ? `: ${data.error}`
        : parsed && data?.error?.message
          ? `: ${data.error.message}`
          : '';
      throw new Error(`Online puzzle service returned HTTP ${response.status}${detail}`);
    }
    if (!parsed) throw new Error('Online puzzle service returned a non-JSON response');
    return data;
  } catch (error) {
    if (timedOut) throw new Error('Online puzzle service timed out');
    throw error;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abortFromCaller);
  }
}

function rowThemes(row) {
  if (Array.isArray(row?.Themes)) return row.Themes;
  if (typeof row?.Themes === 'string') return row.Themes.split(/\s+/).filter(Boolean);
  if (Array.isArray(row?.themes)) return row.themes;
  return [];
}

export async function fetchOnlinePuzzleDatabase({ count = 24, theme = 'mix', signal } = {}) {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const normalizedTheme = normalizePuzzleTheme(theme);
  const limit = Math.max(1, Math.min(50, Number(count) || 24));
  const puzzles = [];
  const seenIds = new Set();
  let lastError = null;
  let totalRows = ONLINE_PUZZLE_CATALOG_SIZE;

  const collectRows = (rows) => {
    for (const row of rows) {
      if (puzzles.length >= limit) break;
      const id = String(row?.PuzzleId || row?.id || '');
      if (!id || seenIds.has(id)) continue;
      const themes = rowThemes(row);
      if (normalizedTheme !== 'mix' && !themeMatchesOfflineRow(themes, normalizedTheme)) continue;
      const converted = convertLichessFenRowToPayload(row, ONLINE_PUZZLE_BANK_LABEL);
      if (!converted) continue;
      seenIds.add(id);
      puzzles.push(converted);
    }
  };

  if (normalizedTheme === 'mix') {
    // Random slice across the 6.15M dataset so every "New set" delivers fresh puzzles.
    const pageLength = Math.min(60, Math.max(limit + 8, 24));
    const offset = Math.floor(Math.random() * (ONLINE_PUZZLE_CATALOG_SIZE - pageLength));
    const data = await fetchHfRowsPage(offset, pageLength, signal);
    totalRows = Number(data?.num_rows_total) || totalRows;
    collectRows((data?.rows || []).map((item) => item?.row).filter(Boolean));
  } else {
    // The Hugging Face search index can be unavailable while it loads. Sample
    // random pages from the rows endpoint and filter by the requested theme here.
    const pageLength = 100;
    const pagesPerBatch = 4;
    for (let batch = 0; batch < 3 && puzzles.length < limit; batch += 1) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      const offsets = Array.from({ length: pagesPerBatch }, () => (
        Math.floor(Math.random() * (ONLINE_PUZZLE_CATALOG_SIZE - pageLength))
      ));
      const results = await Promise.allSettled(
        offsets.map((offset) => fetchHfRowsPage(offset, pageLength, signal))
      );
      for (const result of results) {
        if (puzzles.length >= limit) break;
        if (result.status !== 'fulfilled') {
          lastError = result.reason;
          continue;
        }
        const data = result.value;
        totalRows = Number(data?.num_rows_total) || totalRows;
        collectRows((data?.rows || []).map((item) => item?.row).filter(Boolean));
      }
    }
  }

  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (!puzzles.length) {
    if (lastError) throw lastError;
    throw new Error(`Online puzzle dataset returned no playable ${normalizedTheme} positions`);
  }

  return {
    source: `Online Lichess CC0 Database (${totalRows.toLocaleString()} puzzles)`,
    mode: 'online',
    theme: normalizedTheme,
    catalogSize: ONLINE_PUZZLE_CATALOG_SIZE,
    totalMatching: totalRows,
    puzzles
  };
}
