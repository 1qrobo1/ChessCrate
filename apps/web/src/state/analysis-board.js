import { Chess } from 'chess.js';
import { friendlyPgnFenError } from '../utils/friendly-errors.js';
import {
  classifyMoveWithProfile,
  parsePlayerElo,
  replayPgn
} from '@openchesscoach/core';
import { formatLineScore } from '../engine/client-engine-logic.js';
import { MOVE_QUALITY_PRESENTATION } from '../components/review-presentation.js';
import { sanForUci } from '../utils/chess.js';
import { STORAGE_KEYS } from '../config/app-constants.js';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const MAX_ANALYSIS_EVAL_CACHE = 120;

/**
 * Inserts or updates an evaluation entry in a plain FEN-keyed object while
 * enforcing a bounded LRU capacity (relying on JS string-key insertion order).
 */
export function putBoundedEval(prev, fen, entry, maxEntries = MAX_ANALYSIS_EVAL_CACHE) {
  if (!fen) return prev;
  if (prev && prev[fen] === entry) return prev;
  const next = { ...(prev || {}) };
  if (Object.prototype.hasOwnProperty.call(next, fen)) {
    delete next[fen];
  }
  next[fen] = entry;
  const limit = Math.max(1, Number(maxEntries) || MAX_ANALYSIS_EVAL_CACHE);
  const keys = Object.keys(next);
  if (keys.length > limit) {
    const excess = keys.length - limit;
    for (let i = 0; i < excess; i += 1) {
      delete next[keys[i]];
    }
  }
  return next;
}

export const ANALYSIS_PRESETS = Object.freeze([
  {
    id: 'start',
    label: 'Starting position',
    description: 'Standard chess opening position',
    fen: START_FEN
  },
  {
    id: 'greek-gift',
    label: 'Greek Gift sacrifice',
    description: 'White to move — try Bxh7+ to test Brilliant classification',
    fen: 'r1bq1rk1/ppp2ppp/2n1pn2/3p4/3P4/2PBPN2/PP3PPP/RNBQ1RK1 w - - 0 8'
  },
  {
    id: 'sicilian-najdorf',
    label: 'Sicilian Najdorf',
    description: 'Sharp 6.Be3 e5 main line middlegame',
    fen: 'rnbqkb1r/1p3ppp/p2p1n2/4p3/3NP3/2N1B3/PPP2PPP/R2QKB1R w KQkq - 0 7'
  },
  {
    id: 'tactical-finish',
    label: 'Back-rank tactic',
    description: 'Test Great move & mate detection',
    fen: '6k1/5ppp/8/8/8/3Q4/5PPP/4R1K1 w - - 0 24'
  }
]);

export const CLASSIFIER_OPTIONS = Object.freeze([
  { value: 'chesscom', label: 'Rating-adaptive' }
]);

export const RATING_PRESETS = Object.freeze([
  { value: '', label: 'Unrated (1500)' },
  { value: '700', label: '700 · Beginner' },
  { value: '1200', label: '1200 · Club' },
  { value: '1500', label: '1500 · Intermediate' },
  { value: '2000', label: '2000 · Advanced' },
  { value: '2400', label: '2400 · Master' }
]);

/**
 * Converts a UCI Principal Variation starting from `baseFen` into concrete
 * board-preview steps so hovering or clicking any move in a top engine line
 * previews that exact future position on the board.
 */
export function buildLinePreview(baseFen, pvUci = [], maxPlies = 10) {
  if (!baseFen || !Array.isArray(pvUci) || !pvUci.length) return [];
  let board;
  try {
    board = new Chess(baseFen);
  } catch (_error) {
    return [];
  }

  const steps = [];
  for (const rawUci of pvUci.slice(0, maxPlies)) {
    const uci = String(rawUci || '').trim();
    if (uci.length < 4) break;
    const fenBefore = board.fen();
    const moveNumber = board.moveNumber();
    const color = board.turn();
    let played;
    try {
      played = board.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci[4] ? { promotion: uci[4] } : {})
      });
    } catch (_error) {
      break;
    }
    if (!played) break;
    const fenAfter = board.fen();
    steps.push({
      index: steps.length,
      uci: `${played.from}${played.to}${played.promotion || ''}`,
      san: played.san,
      from: played.from,
      to: played.to,
      promotion: played.promotion || '',
      captured: Boolean(played.captured),
      color,
      moveNumber,
      prefix: color === 'w'
        ? `${moveNumber}.`
        : steps.length === 0
          ? `${moveNumber}...`
          : '',
      fenBefore,
      fenAfter
    });
  }
  return steps;
}

/**
 * Normalizes MultiPV output from either the browser Stockfish WebWorker or
 * the server `/api/deep-analyze` endpoint into up to `maxLines` (default 3)
 * ranked lines with full interactive SAN preview steps.
 */
export function normalizeEngineLines(baseFen, evaluation, maxLines = 3) {
  if (!baseFen || !evaluation) return [];

  const rawList = Array.isArray(evaluation.lines) && evaluation.lines.length
    ? evaluation.lines
    : Array.isArray(evaluation.alternatives) && evaluation.alternatives.length
      ? evaluation.alternatives
      : evaluation.bestMoveUci && evaluation.bestMoveUci !== '(none)'
        ? [{
            rank: 1,
            rawCp: evaluation.rawCp ?? 0,
            mate: evaluation.mate,
            bestMoveUci: evaluation.bestMoveUci,
            pv: Array.isArray(evaluation.pv) && evaluation.pv.length ? evaluation.pv : [evaluation.bestMoveUci]
          }]
        : [];

  const seenFirst = new Set();
  const lines = [];
  for (let i = 0; i < rawList.length && lines.length < maxLines; i += 1) {
    const entry = rawList[i];
    if (!entry) continue;
    const pvUci = Array.isArray(entry.pv) && entry.pv.length
      ? entry.pv
      : entry.bestMoveUci ? [entry.bestMoveUci] : [];
    const firstUci = String(entry.bestMoveUci || pvUci[0] || '').trim();
    if (!firstUci || firstUci === '(none)' || seenFirst.has(firstUci)) continue;
    seenFirst.add(firstUci);

    const steps = buildLinePreview(baseFen, pvUci, 10);
    if (!steps.length) continue;

    const rawCp = Number(entry.rawCp ?? 0);
    const mate = entry.mate !== undefined && Number.isFinite(Number(entry.mate))
      ? Number(entry.mate)
      : undefined;
    const score = typeof entry.score === 'string' && entry.score.trim()
      ? entry.score
      : formatLineScore(rawCp, mate);

    lines.push({
      rank: lines.length + 1,
      rawCp,
      mate,
      score,
      depth: Number(entry.depth || evaluation.depth || 0),
      bestMoveUci: steps[0].uci,
      bestMoveSan: steps[0].san,
      pvUci: steps.map((s) => s.uci),
      steps
    });
  }
  return lines;
}

/**
 * Classifies a played move in the analysis board history using our single
 * calibrated rating-adaptive move classifier.
 */
export function classifyAnalysisMove({
  moves = [],
  moveIndex,
  beforeEval,
  afterEval,
  playerElo = null
}) {
  if (!Array.isArray(moves) || moveIndex < 0 || moveIndex >= moves.length) return null;
  if (!beforeEval || !afterEval) return null;

  const target = moves[moveIndex];
  const parsedElo = parsePlayerElo(playerElo);
  const profile = 'chesscom';

  const records = moves.map((m, idx) => ({
    ply: m.ply ?? idx + 1,
    moveNumber: m.moveNumber,
    color: m.color,
    uci: m.uci,
    san: m.san,
    prevFen: m.fenBefore,
    fen: m.fenAfter,
    captured: Boolean(m.captured),
    ...(parsedElo ? { playerElo: parsedElo } : {}),
    ...(m.classification ? { classification: m.classification } : {})
  }));

  const normalizedBefore = {
    rawCp: Number(beforeEval.rawCp ?? 0),
    bestMoveUci: beforeEval.bestMoveUci || beforeEval.alternatives?.[0]?.bestMoveUci || '',
    bestMove: beforeEval.bestMove || '',
    alternatives: Array.isArray(beforeEval.alternatives) ? beforeEval.alternatives : []
  };
  const normalizedAfter = {
    rawCp: Number(afterEval.rawCp ?? 0),
    bestMoveUci: afterEval.bestMoveUci || afterEval.alternatives?.[0]?.bestMoveUci || '',
    bestMove: afterEval.bestMove || '',
    alternatives: Array.isArray(afterEval.alternatives) ? afterEval.alternatives : []
  };

  const result = classifyMoveWithProfile(
    records[moveIndex],
    moveIndex,
    records,
    normalizedBefore,
    normalizedAfter,
    profile,
    parsedElo ? { playerElo: parsedElo } : {}
  );

  const presentation = MOVE_QUALITY_PRESENTATION[result.type] || { label: result.type, notation: '' };
  const bestMoveUci = result.bestMoveUci || normalizedBefore.bestMoveUci || '';
  const bestMoveSan = bestMoveUci ? (sanForUci(target.fenBefore, bestMoveUci) || bestMoveUci) : '';

  return {
    ...result,
    label: presentation.label,
    notation: presentation.notation,
    bestMoveUci,
    bestMoveSan,
    beforeCp: normalizedBefore.rawCp,
    afterCp: normalizedAfter.rawCp,
    profile
  };
}

/**
 * Selects the next missing move FEN to backfill without ever creating an
 * eviction loop when a game has more FENs than `maxCacheEntries`.
 * Prioritizes the currently viewed move's `fenBefore`, then expands outward
 * around `currentPly`, skipping any FEN already cached or previously attempted
 * and stopping once the bounded cache budget for the game is reached.
 */
export function pickNextBackfillFen({
  moves = [],
  evalByFen = {},
  currentPly = -1,
  attemptedFens = null,
  maxCacheEntries = MAX_ANALYSIS_EVAL_CACHE
} = {}) {
  if (!Array.isArray(moves) || moves.length === 0) return null;
  const cacheBudget = Math.max(4, (Number(maxCacheEntries) || MAX_ANALYSIS_EVAL_CACHE) - 2);
  const cachedCount = Object.keys(evalByFen || {}).length;
  const attempted = attemptedFens instanceof Set ? attemptedFens : null;
  if (cachedCount >= cacheBudget && attempted && attempted.size >= cacheBudget) {
    return null;
  }

  const isEligible = (fen) => Boolean(fen && !evalByFen[fen] && !(attempted && attempted.has(fen)));

  if (currentPly >= 0 && currentPly < moves.length) {
    const activeMove = moves[currentPly];
    if (isEligible(activeMove?.fenBefore)) return activeMove.fenBefore;
    if (isEligible(activeMove?.fenAfter)) return activeMove.fenAfter;
  }

  // Stop background backfill once we are near cache capacity so we never evict
  // previously analyzed positions and spin the engine in an infinite loop.
  if (cachedCount >= cacheBudget) return null;

  const anchor = currentPly >= 0 && currentPly < moves.length ? currentPly : 0;
  const maxOffset = Math.max(anchor, moves.length - 1 - anchor);
  for (let offset = 0; offset <= maxOffset; offset += 1) {
    const indices = offset === 0 ? [anchor] : [anchor - offset, anchor + offset];
    for (const idx of indices) {
      if (idx < 0 || idx >= moves.length) continue;
      if (isEligible(moves[idx]?.fenBefore)) return moves[idx].fenBefore;
      if (isEligible(moves[idx]?.fenAfter)) return moves[idx].fenAfter;
    }
  }
  return null;
}

/**
 * Incrementally classifies all moves in `moves` in O(N) total record-array
 * construction (instead of O(N^2)), reusing cached per-ply classifications
 * whenever `beforeEval`, `afterEval`, previous-move type, profile, and Elo
 * are unchanged.
 */
export function classifyAnalysisHistory({
  moves = [],
  evalByFen = {},
  playerElo = null,
  previous = null
} = {}) {
  if (!Array.isArray(moves) || moves.length === 0) {
    return { classifiedMoves: [], cache: [] };
  }

  const parsedElo = parsePlayerElo(playerElo);
  const normalizedProfile = 'chesscom';
  const prevCache = Array.isArray(previous) ? previous : [];

  const records = moves.map((m, idx) => ({
    ply: m.ply ?? idx + 1,
    moveNumber: m.moveNumber,
    color: m.color,
    uci: m.uci,
    san: m.san,
    prevFen: m.fenBefore,
    fen: m.fenAfter,
    captured: Boolean(m.captured),
    ...(parsedElo ? { playerElo: parsedElo } : {}),
    ...(m.classification ? { classification: m.classification } : {})
  }));

  const classifiedMoves = new Array(moves.length);
  const nextCache = new Array(moves.length);

  for (let i = 0; i < moves.length; i += 1) {
    const move = moves[i];
    const beforeEval = evalByFen[move.fenBefore] || null;
    const afterEval = evalByFen[move.fenAfter] || null;
    const prevMoveType = i > 0 ? (classifiedMoves[i - 1]?.classification?.type || null) : null;
    const cached = prevCache[i];

    if (
      cached
      && cached.move === move
      && cached.beforeEval === beforeEval
      && cached.afterEval === afterEval
      && cached.prevMoveType === prevMoveType
      && cached.profile === normalizedProfile
      && cached.parsedElo === parsedElo
    ) {
      classifiedMoves[i] = cached.result;
      nextCache[i] = cached;
      if (cached.result.classification) {
        records[i].classification = cached.result.classification;
      }
      continue;
    }

    let classification = null;
    if (beforeEval && afterEval) {
      const normalizedBefore = {
        rawCp: Number(beforeEval.rawCp ?? 0),
        bestMoveUci: beforeEval.bestMoveUci || beforeEval.alternatives?.[0]?.bestMoveUci || '',
        bestMove: beforeEval.bestMove || '',
        alternatives: Array.isArray(beforeEval.alternatives) ? beforeEval.alternatives : []
      };
      const normalizedAfter = {
        rawCp: Number(afterEval.rawCp ?? 0),
        bestMoveUci: afterEval.bestMoveUci || afterEval.alternatives?.[0]?.bestMoveUci || '',
        bestMove: afterEval.bestMove || '',
        alternatives: Array.isArray(afterEval.alternatives) ? afterEval.alternatives : []
      };

      const rawResult = classifyMoveWithProfile(
        records[i],
        i,
        records,
        normalizedBefore,
        normalizedAfter,
        normalizedProfile,
        parsedElo ? { playerElo: parsedElo } : {}
      );

      const presentation = MOVE_QUALITY_PRESENTATION[rawResult.type] || { label: rawResult.type, notation: '' };
      const bestMoveUci = rawResult.bestMoveUci || normalizedBefore.bestMoveUci || '';
      const bestMoveSan = bestMoveUci ? (sanForUci(move.fenBefore, bestMoveUci) || bestMoveUci) : '';

      classification = {
        ...rawResult,
        label: presentation.label,
        notation: presentation.notation,
        bestMoveUci,
        bestMoveSan,
        beforeCp: normalizedBefore.rawCp,
        afterCp: normalizedAfter.rawCp,
        profile: normalizedProfile
      };
      records[i].classification = classification;
    }

    const resultMove = { ...move, classification };
    classifiedMoves[i] = resultMove;
    nextCache[i] = {
      move,
      beforeEval,
      afterEval,
      prevMoveType,
      profile: normalizedProfile,
      parsedElo,
      result: resultMove
    };
  }

  return { classifiedMoves, cache: nextCache };
}

/**
 * Applies a chess.js move to the current analysis board history at `currentPly`.
 * Playing a move from an earlier ply cleanly starts a new continuation from that point.
 */
export function applyMoveToHistory({ moves = [], currentPly = -1, move, fenBefore, fenAfter }) {
  const prefix = currentPly >= 0 ? moves.slice(0, currentPly + 1) : [];
  let moveNumber = 1;
  try {
    const boardBefore = new Chess(fenBefore);
    moveNumber = boardBefore.moveNumber();
  } catch (_error) {
    moveNumber = Math.floor(prefix.length / 2) + 1;
  }

  const uci = `${move.from}${move.to}${move.promotion || ''}`;
  const entry = {
    id: `${prefix.length + 1}-${uci}-${Date.now()}`,
    ply: prefix.length + 1,
    moveNumber,
    color: move.color,
    uci,
    san: move.san,
    from: move.from,
    to: move.to,
    promotion: move.promotion || '',
    captured: Boolean(move.captured),
    fenBefore,
    fenAfter,
    classification: null
  };

  const nextMoves = [...prefix, entry];
  return {
    moves: nextMoves,
    currentPly: nextMoves.length - 1,
    entry
  };
}

/**
 * Parses either a FEN string or a PGN string into an initial analysis board state.
 * Never silently falls back on invalid input; returns `{ ok: false, error }`.
 */
export function parseAnalysisInput(rawInput) {
  const text = String(rawInput || '').trim();
  if (!text) return { ok: false, error: 'Paste a valid FEN position or PGN movetext.' };

  // Try FEN first if it looks like a single-line Forsyth-Edwards string.
  if (!text.includes('\n') && text.split('/').length === 8) {
    try {
      const board = new Chess(text);
      return {
        ok: true,
        kind: 'fen',
        startFen: board.fen(),
        moves: [],
        currentPly: -1,
        headers: {}
      };
    } catch (_error) {
      return { ok: false, error: 'That FEN string is not a legal chess position.' };
    }
  }

  try {
    const parsed = replayPgn(text);
    if (!parsed.records.length) {
      return { ok: false, error: 'No playable moves were found in that PGN.' };
    }
    const startFen = parsed.records[0]?.prevFen || START_FEN;
    const moves = parsed.records.map((rec, index) => ({
      id: `pgn-${index + 1}-${rec.uci}`,
      ply: index + 1,
      moveNumber: rec.moveNumber,
      color: rec.color,
      uci: rec.uci,
      san: rec.san,
      from: rec.uci.slice(0, 2),
      to: rec.uci.slice(2, 4),
      promotion: rec.uci[4] || '',
      captured: Boolean(rec.captured),
      fenBefore: rec.prevFen,
      fenAfter: rec.fen,
      classification: null
    }));
    return {
      ok: true,
      kind: 'pgn',
      startFen,
      moves,
      currentPly: moves.length - 1,
      headers: parsed.headers || {}
    };
  } catch (error) {
    return { ok: false, error: friendlyPgnFenError(error, 'pgn', 'Could not read that FEN or PGN. Check the notation and try again.') };
  }
}

function normalizePgnResult(value) {
  const result = String(value || '').trim();
  if (result === '1-0' || result === '0-1' || result === '1/2-1/2' || result === '*') return result;
  return '*';
}

function escapePgnHeaderValue(value) {
  return String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ');
}

/**
 * Serialize the analysis board's current game into a valid PGN. Preserves the
 * supplied headers, emits `[SetUp "1"]` + `[FEN "..."]` for custom starting
 * positions, and keeps SAN movetext numbered from the start position.
 */
export function buildAnalysisPgn({ startFen = START_FEN, moves = [], headers = {}, result = '' } = {}) {
  let normalizedStart = START_FEN;
  try {
    normalizedStart = new Chess(startFen || START_FEN).fen();
  } catch (_error) {
    normalizedStart = START_FEN;
  }
  const customStart = normalizedStart !== START_FEN;
  let startTurn = 'w';
  let startMoveNumber = 1;
  try {
    const board = new Chess(normalizedStart);
    startTurn = board.turn();
    startMoveNumber = Math.max(1, Number(normalizedStart.split(' ')[5]) || 1);
  } catch (_error) {
    startTurn = 'w';
    startMoveNumber = 1;
  }
  const resultValue = normalizePgnResult(result || headers?.Result || '*');
  const now = new Date();
  const dateTag = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
  const merged = {
    Event: 'Analysis',
    Site: 'ChessCrate',
    Date: dateTag,
    Round: '-',
    White: 'White',
    Black: 'Black',
    Result: resultValue
  };
  for (const [key, value] of Object.entries(headers && typeof headers === 'object' ? headers : {})) {
    const name = String(key || '').trim();
    if (!name || name === 'SetUp' || name === 'FEN' || name === 'Result') continue;
    if (value === undefined || value === null || String(value) === '') continue;
    merged[name] = String(value);
  }
  merged.Result = resultValue;
  const standardOrder = ['Event', 'Site', 'Date', 'Round', 'White', 'Black', 'Result'];
  const headerKeys = [
    ...standardOrder,
    ...Object.keys(merged).filter((key) => !standardOrder.includes(key))
  ];
  const headerLines = headerKeys.map((key) => `[${key} "${escapePgnHeaderValue(merged[key])}"]`);
  if (customStart) {
    headerLines.push('[SetUp "1"]', `[FEN "${normalizedStart}"]`);
  }
  const parts = [];
  let moveNumber = startMoveNumber;
  let turn = startTurn;
  for (const move of Array.isArray(moves) ? moves : []) {
    const san = String(move?.san || '').trim();
    if (!san) continue;
    if (turn === 'w') {
      parts.push(`${moveNumber}.`, san);
      turn = 'b';
    } else {
      if (parts.length === 0) parts.push(`${moveNumber}...`);
      parts.push(san);
      turn = 'w';
      moveNumber += 1;
    }
  }
  parts.push(resultValue);
  return `${headerLines.join('\n')}\n\n${parts.join(' ')}`;
}

/**
 * Groups flat ply entries into paired White/Black rows for the move list table.
 */
export function groupMovesIntoRows(moves = []) {
  const rows = [];
  for (let i = 0; i < moves.length; i += 1) {
    const move = moves[i];
    const entry = { index: i, move };
    if (move.color === 'w') {
      rows.push({ number: move.moveNumber, white: entry, black: null });
    } else if (rows.length && rows[rows.length - 1].number === move.moveNumber && !rows[rows.length - 1].black) {
      rows[rows.length - 1].black = entry;
    } else {
      rows.push({ number: move.moveNumber, white: null, black: entry });
    }
  }
  return rows;
}

/**
 * Tallies move classifications across the current analysis line.
 */
export function summarizeClassifications(moves = []) {
  const counts = {};
  let classified = 0;
  for (const move of moves) {
    const type = move?.classification?.type;
    if (!type) continue;
    counts[type] = (counts[type] || 0) + 1;
    classified += 1;
  }
  return { counts, classified };
}

// ---------------------------------------------------------------------------
// Context-preserving handoff URLs and local drill handoff helpers.
// These keep the exact position (PGN + ply/FEN, custom start FEN, ECO code)
// across routes without putting application state into a global store.
// ---------------------------------------------------------------------------

export const MISTAKE_DRILL_HANDOFF_KEY = STORAGE_KEYS.mistakeDrillHandoff;

export function isValidFen(fen) {
  const clean = String(fen || '').trim();
  if (!clean) return false;
  try {
    return Boolean(new Chess(clean).fen());
  } catch (_error) {
    return false;
  }
}

export function normalizeHandoffPly(value) {
  if (value === null || value === undefined || value === '') return null;
  if (value === 'start') return -1;
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return null;
  return Math.max(-1, Math.floor(numeric));
}

function appendQueryParam(params, key, value) {
  if (value === null || value === undefined) return;
  const text = String(value).trim();
  if (!text || text === '-1' && key === 'ply') {
    if (key === 'ply' && text === '-1') params.set(key, '-1');
    return;
  }
  params.set(key, text);
}

export function buildAnalysisPath({
  pgn = '',
  fen = '',
  ply = null,
  opening = '',
  eco = '',
  orientation = '',
  title = ''
} = {}) {
  const params = new URLSearchParams();
  appendQueryParam(params, 'pgn', pgn);
  appendQueryParam(params, 'fen', fen);
  const normalizedPly = normalizeHandoffPly(ply);
  if (normalizedPly !== null) params.set('ply', String(normalizedPly));
  appendQueryParam(params, 'opening', opening);
  appendQueryParam(params, 'eco', eco);
  if (orientation === 'w' || orientation === 'b') params.set('orientation', orientation);
  appendQueryParam(params, 'title', title);
  const search = params.toString();
  return `/analysis${search ? `?${search}` : ''}`;
}

export function parseAnalysisHandoffSearch(search = '') {
  const raw = String(search || '').replace(/^\?/, '');
  if (!raw) return null;
  const params = new URLSearchParams(raw);
  const pgn = String(params.get('pgn') || '').trim();
  const fen = String(params.get('fen') || '').trim();
  if (!pgn && !fen) return null;
  const orientation = params.get('orientation');
  return {
    pgn,
    fen,
    ply: normalizeHandoffPly(params.get('ply')),
    opening: String(params.get('opening') || '').trim(),
    eco: String(params.get('eco') || '').trim(),
    orientation: orientation === 'w' || orientation === 'b' ? orientation : '',
    title: String(params.get('title') || '').trim()
  };
}

export function buildSparringPath({ fen = '', orientation = '' } = {}) {
  const params = new URLSearchParams();
  if (isValidFen(fen)) params.set('fen', new Chess(fen).fen());
  if (orientation === 'w' || orientation === 'b') params.set('orientation', orientation);
  const search = params.toString();
  return `/sparring${search ? `?${search}` : ''}`;
}

export function parseSparringHandoff(search = '') {
  const raw = String(search || '').replace(/^\?/, '');
  const params = new URLSearchParams(raw);
  const rawFen = String(params.get('fen') || '').trim();
  let fen = START_FEN;
  let loaded = false;
  if (rawFen) {
    try {
      fen = new Chess(rawFen).fen();
      loaded = true;
    } catch (_error) {
      fen = START_FEN;
      loaded = false;
    }
  }
  let turn = 'w';
  try { turn = new Chess(fen).turn(); } catch (_error) { turn = 'w'; }
  const rawOrientation = params.get('orientation');
  const orientation = rawOrientation === 'w' || rawOrientation === 'b'
    ? rawOrientation
    : (loaded ? turn : 'w');
  return {
    loaded,
    fen,
    orientation,
    playerColor: loaded ? turn : 'w',
    sideChoice: loaded ? turn : 'w'
  };
}

export function buildOpeningCheckPath({ eco = '', opening = '' } = {}) {
  const params = new URLSearchParams();
  appendQueryParam(params, 'eco', eco);
  appendQueryParam(params, 'opening', opening);
  const search = params.toString();
  return `/opening-weakness${search ? `?${search}` : ''}`;
}

export function createMistakeDrillHandoff({
  fen = '',
  pgn = '',
  ply = -1,
  moveSan = '',
  moveNumber = null,
  playedUci = '',
  bestMoveUci = '',
  bestMoveSan = '',
  classificationType = '',
  evalDrop = null,
  title = '',
  color = '',
  opening = '',
  eco = ''
} = {}) {
  const number = Number(moveNumber);
  const drop = Number(evalDrop);
  const type = ['blunder', 'mistake', 'inaccuracy'].includes(classificationType) ? classificationType : 'mistake';
  return {
    fen: isValidFen(fen) ? new Chess(fen).fen() : '',
    pgn: String(pgn || ''),
    ply: normalizeHandoffPly(ply) ?? -1,
    moveSan: String(moveSan || ''),
    moveNumber: Number.isFinite(number) && number > 0 ? Math.floor(number) : null,
    playedUci: String(playedUci || '').trim().toLowerCase(),
    bestMoveUci: String(bestMoveUci || '').trim().toLowerCase(),
    bestMoveSan: String(bestMoveSan || ''),
    classificationType: type,
    evalDrop: Number.isFinite(drop) && drop > 0 ? drop : null,
    title: String(title || ''),
    color: color === 'b' ? 'b' : color === 'w' ? 'w' : '',
    opening: String(opening || ''),
    eco: String(eco || ''),
    at: Date.now()
  };
}

export function storeMistakeDrillHandoff(payload, storage = null) {
  const record = createMistakeDrillHandoff(payload);
  if (!record.fen && !record.pgn) return null;
  try {
    const target = storage || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    target?.setItem(MISTAKE_DRILL_HANDOFF_KEY, JSON.stringify(record));
  } catch (_error) { /* The route still opens when session storage is blocked. */ }
  return record;
}

export function readMistakeDrillHandoff(storage = null) {
  try {
    const target = storage || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    const raw = target?.getItem(MISTAKE_DRILL_HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!isValidFen(parsed.fen) && !String(parsed.pgn || '').trim()) return null;
    return parsed;
  } catch (_error) {
    return null;
  }
}

export function clearMistakeDrillHandoff(storage = null) {
  try {
    const target = storage || (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    target?.removeItem(MISTAKE_DRILL_HANDOFF_KEY);
  } catch (_error) { /* ignore */ }
}

export function navigateToPath(path) {
  if (!path || typeof window === 'undefined') return false;
  try {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
    return true;
  } catch (_error) {
    try { window.location.assign(path); } catch (_assignError) { /* ignore */ }
    return false;
  }
}
