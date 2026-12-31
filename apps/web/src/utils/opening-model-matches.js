import { Chess } from 'chess.js';
import { START_FEN, normalizeGameKey } from '../state/library.js';
import { yieldToEventLoop } from './event-loop-yield.js';

const MAX_SCAN_PLIES = 24;

export function fenPositionKey(fen) {
  return String(fen || '').trim().split(/\s+/).slice(0, 4).join(' ');
}

/**
 * Normalizes a 3-, 4-, 5-, or 6-field FEN string (such as the 3-field keys
 * stored in eco-catalog.json) into a validated 6-field FEN accepted by chess.js.
 * Returns '' when the input cannot be parsed as a legal FEN.
 */
export function normalizeEcoFenKey(rawKey) {
  const cleaned = String(rawKey || '').trim();
  if (!cleaned) return '';
  const parts = cleaned.split(/\s+/);
  let candidate = cleaned;
  if (parts.length === 3) {
    candidate = `${parts[0]} ${parts[1]} ${parts[2]} - 0 1`;
  } else if (parts.length === 4) {
    candidate = `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]} 0 1`;
  } else if (parts.length === 5) {
    candidate = `${parts[0]} ${parts[1]} ${parts[2]} ${parts[3]} ${parts[4]} 1`;
  }
  try {
    return new Chess(candidate).fen();
  } catch (_error) {
    return '';
  }
}

// Maps each reviewed library entry to its stored move records so local model
// matching reads FENs directly instead of replaying every PGN with chess.js.
export function buildReviewRecordsLookup(library = []) {
  const map = new Map();
  for (const item of Array.isArray(library) ? library : []) {
    const records = item?.review?.records;
    if (!Array.isArray(records) || !records.length) continue;
    const key = normalizeGameKey(item);
    if (key && !map.has(key)) map.set(key, records);
  }
  return map;
}

function matchFromRecords(records, targetKey) {
  if (fenPositionKey(START_FEN) === targetKey) return true;
  const limit = Math.min(MAX_SCAN_PLIES, records.length);
  for (let index = 0; index < limit; index += 1) {
    const fen = records[index]?.fen;
    if (typeof fen === 'string' && fen && fenPositionKey(fen) === targetKey) return true;
  }
  return false;
}

function matchFromPgn(pgn, targetKey) {
  const chess = new Chess();
  chess.loadPgn(pgn);
  const history = chess.history();
  const replay = new Chess();
  let hit = fenPositionKey(replay.fen()) === targetKey;
  for (let index = 0; index < Math.min(MAX_SCAN_PLIES, history.length) && !hit; index += 1) {
    replay.move(history[index]);
    if (fenPositionKey(replay.fen()) === targetKey) hit = true;
  }
  return hit;
}

function gameMatchesTarget(game, recordsByKey, targetKey) {
  if (!game?.pgn) return false;
  const records = recordsByKey.get(normalizeGameKey(game));
  if (records) return matchFromRecords(records, targetKey);
  try {
    return matchFromPgn(game.pgn, targetKey);
  } catch (_error) {
    return false;
  }
}

function modelRowFor(game) {
  return {
    white: game.white || 'White',
    black: game.black || 'Black',
    result: game.result || '*',
    year: game.date || '',
    sampleTitle: `${game.white || 'White'} vs ${game.black || 'Black'}`
  };
}

export function findLocalOpeningMatchesSync({ games = [], library = [], targetFen = '' } = {}) {
  const targetKey = fenPositionKey(targetFen);
  const recordsByKey = buildReviewRecordsLookup(library);
  const list = Array.isArray(games) ? games : [];
  const out = [];
  for (const game of list) {
    if (gameMatchesTarget(game, recordsByKey, targetKey)) out.push(modelRowFor(game));
  }
  return out;
}

export async function findLocalOpeningMatchesAsync({
  games = [],
  library = [],
  targetFen = '',
  signal = null,
  chunkBudgetMs = 10,
  onProgress = null
} = {}) {
  if (signal?.aborted) return null;
  const targetKey = fenPositionKey(targetFen);
  const recordsByKey = buildReviewRecordsLookup(library);
  const list = Array.isArray(games) ? games : [];
  const out = [];
  let sliceStart = performance.now();
  for (let index = 0; index < list.length; index += 1) {
    if (signal?.aborted) return null;
    const game = list[index];
    if (gameMatchesTarget(game, recordsByKey, targetKey)) out.push(modelRowFor(game));
    if (index + 1 < list.length && performance.now() - sliceStart >= chunkBudgetMs) {
      onProgress?.({ stage: 'local-opening-models', done: index + 1, total: list.length });
      await yieldToEventLoop();
      if (signal?.aborted) return null;
      sliceStart = performance.now();
    }
  }
  onProgress?.({ stage: 'local-opening-models', done: list.length, total: list.length });
  return out;
}
