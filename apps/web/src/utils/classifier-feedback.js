import { Chess } from 'chess.js';
import { classifySacrificeShape } from '@openchesscoach/core';

// Guarded "Wrong grade?" classifier feedback helpers.
//
// The popover only offers reports that make sense for the assigned grade, so
// junk "Missed Brilliant" notes never reach /api/feedback. The deterministic
// reasons below are shown inline instead of sending a report.

export const CLASSIFIER_FEEDBACK_SESSION_CAP = 3;
export const CLASSIFIER_FEEDBACK_COUNT_KEY = 'openchesscoach.classifierFeedback.count';

export const CRUSHING_EVAL_PAWNS = 8.0;
export const HIGH_SIGNAL_EVAL_PAWNS = 7.0;
export const NEAR_BEST_CPL = 60;

export const EXPECTED_GRADE_LABELS = Object.freeze({
  'false-brilliant': 'False Brilliant',
  'missed-brilliant': 'Missed Brilliant',
  'wrong-blunder': 'Wrong Blunder / Miss',
  'explanation-off': 'Explanation feels off'
});

export const EXPECTED_GRADE_IDS = Object.freeze(Object.keys(EXPECTED_GRADE_LABELS));

const BAD_MOVE_TYPES = new Set(['inaccuracy', 'mistake', 'miss', 'blunder']);

function finiteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function assignedGradeOf(record) {
  return String(record?.classification?.type || '').trim().toLowerCase() || null;
}

// Evaluation in pawns from the mover's perspective. Mate scores saturate at
// ±100 pawns so |eval| comparisons stay decisive without special cases.
export function evalToPawns(record, side = 'before') {
  if (!record) return null;
  const classification = record.classification || {};
  const engine = side === 'before' ? record.engineBefore : record.engineAfter;
  const rawCp = finiteNumber(classification[side === 'before' ? 'beforeCp' : 'afterCp'])
    ?? finiteNumber(engine?.rawCp);
  if (rawCp === null) return null;
  const whitePawns = Math.max(-100, Math.min(100, rawCp / 100));
  const moverPawns = record.color === 'b' ? -whitePawns : whitePawns;
  return Number(moverPawns.toFixed(2));
}

export function centipawnLossPawns(record) {
  const cpl = finiteNumber(record?.classification?.centipawnLoss);
  return cpl === null ? null : Number((cpl / 100).toFixed(2));
}

function engineBestUciOf(record) {
  return record?.classification?.bestMoveUci || record?.engineBefore?.bestMoveUci || null;
}

export function isEngineBestOrNearBest(record) {
  if (!record) return false;
  const best = engineBestUciOf(record);
  const top = Boolean(best && record.uci && record.uci === best);
  if (top) return true;
  const cpl = finiteNumber(record.classification?.centipawnLoss);
  return cpl !== null && cpl <= NEAR_BEST_CPL;
}

// A material offer is either a detected sacrifice shape or a moved piece left
// hanging (attacked by a cheaper piece, or undefended) after the move.
export function movedPieceHangingAfter(record) {
  if (!record?.fen || !record?.uci) return false;
  try {
    const board = new Chess(record.fen);
    const to = String(record.uci).slice(2, 4);
    const piece = board.get(to);
    if (!piece || piece.color !== record.color || piece.type === 'k') return false;
    const opponentColor = piece.color === 'w' ? 'b' : 'w';
    const attackers = board.attackers(to, opponentColor) || [];
    if (!attackers.length) return false;
    const values = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
    const pieceValue = values[piece.type] ?? 0;
    const defenders = board.attackers(to, piece.color) || [];
    if (!defenders.length) return true;
    const cheapestAttacker = Math.min(...attackers.map((square) => values[board.get(square)?.type] ?? 99));
    return cheapestAttacker < pieceValue;
  } catch (_error) {
    return false;
  }
}

export function sacrificeDetectedFor(record) {
  if (!record) return false;
  if (record.classification?.sacrificeShape || record.sacrificeShape) return true;
  try {
    return Boolean(classifySacrificeShape(record, record.engineAfter, { minMovedPieceCp: 300 }));
  } catch (_error) {
    return false;
  }
}

function formatPawnCount(value) {
  return Number.isFinite(value) ? Math.abs(value).toFixed(1) : null;
}

// Deterministic 1-line reason a move cannot be a "Missed Brilliant" report.
// Returns null when the move is a valid missed-brilliant candidate.
export function missedBrilliantBlockReason(record) {
  if (!record) return null;
  const grade = assignedGradeOf(record);
  if (grade === 'forced') return 'Only legal move — there was no alternative to choose';
  if (grade === 'book') return 'Book move — opening theory is never graded Brilliant';
  if (BAD_MOVE_TYPES.has(grade)) {
    const san = record.san || 'this move';
    const after = evalToPawns(record, 'after');
    if (after !== null && after <= -90) return `Walks into a forced mate after ${san}`;
    const loss = centipawnLossPawns(record);
    if (loss !== null && loss > 0) {
      const shown = Math.min(10, loss);
      return `Drops ${shown.toFixed(1)} pawns after ${san}`;
    }
    return `Gives up the advantage after ${san}`;
  }
  const before = evalToPawns(record, 'before');
  if (before !== null && Math.abs(before) >= CRUSHING_EVAL_PAWNS) {
    if (Math.abs(before) >= 90) return 'Position was already decided by a forced mate';
    if (before > 0) return `Position was already winning by +${formatPawnCount(before)}`;
    return `Position was already lost by ${formatPawnCount(before)}`;
  }
  return null;
}

// Deterministic answer for the always-available "Why wasn't this Brilliant?"
// question. Works for every grade; never submits anything.
export function whyNotBrilliantLine(record) {
  if (!record) return 'No move selected.';
  const grade = assignedGradeOf(record);
  const blocking = missedBrilliantBlockReason(record);
  if (blocking) return blocking;
  if (grade === 'brilliant') return 'Already graded Brilliant';
  const san = record.san || 'This move';
  const top = Boolean(engineBestUciOf(record) && record.uci === engineBestUciOf(record));
  if (!top) return `Not the engine's best move — only a sound best move can be Brilliant`;
  if (sacrificeDetectedFor(record) || movedPieceHangingAfter(record)) {
    return `${san} offered material, but the position did not pass the Brilliant check`;
  }
  return 'No material offer detected — nothing was sacrificed';
}

export function gradeOptionsFor(record) {
  const grade = assignedGradeOf(record);
  const options = [];
  if (grade === 'forced') {
    return [{ id: 'explanation-off', label: 'Explanation feels off' }];
  }
  if (grade === 'brilliant') {
    options.push({ id: 'false-brilliant', label: 'False Brilliant (Desperado / Not a sac)' });
  }
  if ((grade === 'best' || grade === 'great') && !missedBrilliantBlockReason(record)) {
    options.push({ id: 'missed-brilliant', label: 'Missed Brilliant' });
  }
  if (grade !== 'best') {
    options.push({ id: 'wrong-blunder', label: 'Wrong Blunder / Miss' });
  }
  options.push({ id: 'explanation-off', label: 'Explanation feels off' });
  return options;
}

export function defaultExpectedGrade(record) {
  const options = gradeOptionsFor(record);
  const grade = assignedGradeOf(record);
  if (grade === 'brilliant') return 'false-brilliant';
  if ((grade === 'best' || grade === 'great') && options.some((option) => option.id === 'missed-brilliant')) return 'missed-brilliant';
  if (BAD_MOVE_TYPES.has(grade) && options.some((option) => option.id === 'wrong-blunder')) return 'wrong-blunder';
  return 'explanation-off';
}

// HIGH signal = a plausible classifier failure that can be tested directly:
//   * any False Brilliant report, or
//   * Missed Brilliant on an engine-best/near-best move in a non-crushing
//     position (|evalBefore| < 7.0) with a material offer or hanging piece.
// Everything else is LOW.
export function computeSignal(record, expectedGrade) {
  if (expectedGrade === 'false-brilliant') return 'HIGH';
  if (expectedGrade !== 'missed-brilliant') return 'LOW';
  const before = evalToPawns(record, 'before');
  const nonCrushing = before !== null && Math.abs(before) < HIGH_SIGNAL_EVAL_PAWNS;
  const materialOffer = sacrificeDetectedFor(record) || movedPieceHangingAfter(record);
  return isEngineBestOrNearBest(record) && nonCrushing && materialOffer ? 'HIGH' : 'LOW';
}

export function resolveRoute(route) {
  if (route) return String(route);
  if (typeof window !== 'undefined' && window.location?.pathname) return window.location.pathname;
  return '/review';
}

export function resolveViewport(viewport) {
  if (viewport) return String(viewport);
  if (typeof window !== 'undefined' && Number.isFinite(window.innerWidth)) {
    return `${window.innerWidth}x${window.innerHeight}`;
  }
  return 'unknown';
}

function pvFromRecord(record) {
  const candidates = [
    record?.engineBefore?.pv,
    record?.engineAfter?.pv,
    record?.classification?.pv
  ];
  for (const list of candidates) {
    if (Array.isArray(list) && list.length) {
      return list.filter((item) => typeof item === 'string' && item).slice(0, 12);
    }
  }
  return [];
}

// Build the exact regression payload. Returns null when the requested report is
// not allowed for this move (defence in depth; the UI also hides those options).
export function buildClassifierFailurePayload({
  record,
  index = -1,
  expectedGrade,
  note = '',
  pgn = '',
  explanation = '',
  route,
  viewport
} = {}) {
  if (!record) return null;
  if (!EXPECTED_GRADE_IDS.includes(expectedGrade)) return null;
  const assignedGrade = assignedGradeOf(record);
  if (assignedGrade === 'forced' && expectedGrade !== 'explanation-off') return null;
  if (expectedGrade === 'false-brilliant' && assignedGrade !== 'brilliant') return null;
  if (expectedGrade === 'missed-brilliant') {
    if (!(assignedGrade === 'best' || assignedGrade === 'great')) return null;
    if (missedBrilliantBlockReason(record)) return null;
  }
  const bestMove = engineBestUciOf(record);
  // Report 1-based ply (move count), matching the Chessigma benchmark and the
  // classifier test suite; internal review records store a 0-based index.
  const rawPly = Number(record.ply);
  const zeroBasedPly = Number.isFinite(rawPly) ? rawPly : (index >= 0 ? index : null);
  return {
    type: 'classifier-failure',
    signal: computeSignal(record, expectedGrade),
    ply: zeroBasedPly === null ? null : zeroBasedPly + 1,
    moveSan: record.san || '',
    fenBefore: record.prevFen || '',
    pgn: String(pgn || ''),
    assignedGrade,
    expectedGrade,
    evalBefore: evalToPawns(record, 'before'),
    evalAfter: evalToPawns(record, 'after'),
    bestMove: bestMove || null,
    sacrificeDetected: sacrificeDetectedFor(record),
    pv: pvFromRecord(record),
    explanation: String(explanation || '').slice(0, 2000),
    note: String(note || '').trim().slice(0, 1000),
    route: resolveRoute(route),
    viewport: resolveViewport(viewport)
  };
}

export function buildClassifierCopyText(payload) {
  if (!payload) return '';
  const lines = [
    'ChessCrate classifier report',
    `Move: ${payload.moveSan || '?'} (ply ${payload.ply ?? '?'})`,
    `Grade: ${payload.assignedGrade || '?'} -> expected: ${payload.expectedGrade || '?'} (signal ${payload.signal})`,
    '',
    JSON.stringify(payload, null, 2)
  ];
  return lines.join('\n');
}

// In-memory fallback so the 3-report cap still holds when sessionStorage is
// blocked (private mode, quota, embedded webviews).
let memoryReportCount = 0;
let memoryCountAuthoritative = false;

function defaultCountStorage() {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage : null;
  } catch (_error) {
    return null;
  }
}

export function readClassifierReportCount(storage = undefined) {
  const explicit = storage !== undefined;
  if (!explicit && memoryCountAuthoritative) return memoryReportCount;
  const store = explicit ? storage : defaultCountStorage();
  if (!store) return explicit ? 0 : memoryReportCount;
  try {
    const raw = Number(store.getItem(CLASSIFIER_FEEDBACK_COUNT_KEY));
    if (Number.isFinite(raw) && raw > 0) {
      const value = Math.floor(raw);
      if (!explicit) memoryReportCount = Math.max(memoryReportCount, value);
      return value;
    }
    return explicit ? 0 : memoryReportCount;
  } catch (_error) {
    return explicit ? 0 : memoryReportCount;
  }
}

export function bumpClassifierReportCount(storage = undefined) {
  const explicit = storage !== undefined;
  const next = readClassifierReportCount(storage) + 1;
  if (!explicit) memoryReportCount = next;
  const store = explicit ? storage : defaultCountStorage();
  try {
    if (!store) throw new Error('sessionStorage unavailable');
    store.setItem(CLASSIFIER_FEEDBACK_COUNT_KEY, String(next));
    if (!explicit) memoryCountAuthoritative = false;
  } catch (_error) {
    if (!explicit) memoryCountAuthoritative = true;
  }
  return next;
}
