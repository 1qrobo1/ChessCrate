// Experimental review-summary metrics — pure derivations of data a review
// already carries. No React, no DOM, no engine calls: phase grades come from
// the records' classification mix and win-percent loss (classification.winDrop,
// the same ΔW the move list shows), and the endgame split reads the FEN after
// each move. All tunable thresholds live in utils/review-constants.js.
//
// Phase split (documented heuristic; no accuracy claim):
// - Opening: the game's initial run of book-classified plies — the first
//   moves while they still follow known theory — capped at
//   PHASE_SPLIT.openingMaxMoveNumber. Book classifications always form a
//   prefix (chess-core's isBookMove matches whole lines from move one), so
//   this is one contiguous range; a game that leaves book on its first move
//   has an empty Opening.
// - Endgame: the game's final low-material stretch. A position counts as low
//   material while the combined non-pawn material of BOTH sides stays at or
//   below PHASE_SPLIT.endgameMaxNonPawnMaterial points. The Endgame starts at
//   the first ply of that final stretch — if material rises above the
//   threshold again (a promotion), the earlier low stretch still counts as
//   Middlegame.
// - Middlegame: everything between the two.

import { isForcedMove } from '@openchesscoach/core';
import { PHASE_SPLIT, PHASE_GRADE_LEVELS, PHASE_GRADE_ADJUSTMENTS, KEY_MOMENTS } from './review-constants.js';
import { parseOptionalFiniteNumber } from './optional-number.js';

// Forced ("Only Legal Move") plies are neutral: they never affect grades,
// key moments, tactics, or averages. They are transparent in phase boundaries.
const isForcedRecord = (record) => isForcedMove(record);

const moveNumberAt = (records, index) => {
  const moveNumber = Number(records[index]?.moveNumber);
  return Number.isFinite(moveNumber) && moveNumber >= 1 ? moveNumber : Math.floor(index / 2) + 1;
};

// Combined non-pawn material (both sides) of the position a FEN describes.
// Kings and pawns are worth 0 here. An unparseable FEN reads as Infinity so a
// bad record can never drag a stretch into the Endgame.
const nonPawnMaterial = (fen) => {
  const board = String(fen || '').split(/\s+/)[0] || '';
  if (!board || !/^[pnbrqkPNBRQK1-8/]+$/.test(board)) return Infinity;
  let total = 0;
  for (const piece of board) total += PHASE_SPLIT.nonPawnPieceValues[piece.toLowerCase()] || 0;
  return total;
};

const isLowMaterial = (fen) => nonPawnMaterial(fen) <= PHASE_SPLIT.endgameMaxNonPawnMaterial;

function openingEndIndex(records) {
  let end = 0;
  while (end < records.length && moveNumberAt(records, end) <= PHASE_SPLIT.openingMaxMoveNumber) {
    const type = records[end]?.classification?.type;
    if (type === 'book' || isForcedRecord(records[end])) {
      end += 1;
      continue;
    }
    break;
  }
  return end;
}

function endgameStartIndex(records, openingEnd) {
  // Walk backwards to the last ply whose position still has material above
  // the threshold; the Endgame is everything after it (clamped to start at or
  // after the Opening ends so the three phases stay contiguous). Forced plies
  // are transparent so inserting/removing them never moves the boundary.
  let lastHigh = -1;
  for (let index = records.length - 1; index >= openingEnd; index -= 1) {
    if (isForcedRecord(records[index])) continue;
    if (!isLowMaterial(records[index]?.fen)) { lastHigh = index; break; }
  }
  return Math.max(lastHigh + 1, openingEnd);
}

// The three phase ranges as half-open [start, end) ply indexes; a phase with
// start === end has no plies.
export function splitGamePhases(records) {
  const list = Array.isArray(records) ? records : [];
  const openingEnd = openingEndIndex(list);
  const endgameStart = endgameStartIndex(list, openingEnd);
  return {
    opening: { start: 0, end: openingEnd },
    middlegame: { start: openingEnd, end: endgameStart },
    endgame: { start: endgameStart, end: list.length }
  };
}

// Experimental grade for one side's moves inside one phase range, from the
// mean win-percent loss plus the classification-mix adjustments. Returns
// null when the side has no moves there, or when none of them carry a
// finite win-percent loss (missing engine output is never treated as zero).
export function gradePhaseForSide(records, phase, color) {
  const list = Array.isArray(records) ? records : [];
  const plies = [];
  for (let index = Math.max(0, phase.start); index < phase.end && index < list.length; index += 1) {
    if (list[index]?.color === color && !isForcedRecord(list[index])) plies.push(list[index]);
  }
  if (!plies.length) return null;
  const losses = plies
    .map((record) => parseOptionalFiniteNumber(record?.classification?.winDrop))
    .filter((loss) => loss !== null);
  if (!losses.length) return null;
  const meanLoss = losses.reduce((sum, loss) => sum + loss, 0) / losses.length;
  let level = PHASE_GRADE_LEVELS.findIndex((entry) => meanLoss <= entry.maxMeanLoss);
  if (level < 0) level = PHASE_GRADE_LEVELS.length - 1;
  const counts = plies.reduce((out, record) => {
    const type = record?.classification?.type;
    if (type) out[type] = (out[type] || 0) + 1;
    return out;
  }, {});
  const blunders = counts.blunder || 0;
  const heavyMistakes = (counts.mistake || 0) + (counts.miss || 0);
  const highlights = (counts.brilliant || 0) + (counts.great || 0);
  if (blunders >= 1) level = Math.min(PHASE_GRADE_LEVELS.length - 1, level + PHASE_GRADE_ADJUSTMENTS.blunderLevels);
  else if (heavyMistakes >= PHASE_GRADE_ADJUSTMENTS.heavyMistakeCount) {
    level = Math.min(PHASE_GRADE_LEVELS.length - 1, level + PHASE_GRADE_ADJUSTMENTS.heavyMistakeLevels);
  }
  if (highlights >= PHASE_GRADE_ADJUSTMENTS.highlightCount) {
    level = Math.max(0, level - PHASE_GRADE_ADJUSTMENTS.highlightLevels);
  }
  return {
    level,
    type: PHASE_GRADE_LEVELS[level].type,
    label: PHASE_GRADE_LEVELS[level].label,
    moveCount: plies.length,
    meanLoss
  };
}

// Phase ranges plus per-side grades, in summary-row order.
export function phaseGrades(records) {
  const split = splitGamePhases(records);
  return {
    opening: {
      start: split.opening.start,
      end: split.opening.end,
      grades: {
        w: gradePhaseForSide(records, split.opening, 'w'),
        b: gradePhaseForSide(records, split.opening, 'b')
      }
    },
    middlegame: {
      start: split.middlegame.start,
      end: split.middlegame.end,
      grades: {
        w: gradePhaseForSide(records, split.middlegame, 'w'),
        b: gradePhaseForSide(records, split.middlegame, 'b')
      }
    },
    endgame: {
      start: split.endgame.start,
      end: split.endgame.end,
      grades: {
        w: gradePhaseForSide(records, split.endgame, 'w'),
        b: gradePhaseForSide(records, split.endgame, 'b')
      }
    }
  };
}

function evalMateSide(evaluation, fallbackCp, color, fen = '') {
  const cp = Number.isFinite(evaluation?.rawCp) ? evaluation.rawCp : Number(fallbackCp);
  if (Number.isFinite(cp)) {
    if (cp >= 9000) return 'w';
    if (cp <= -9000) return 'b';
  }
  const rawMate = evaluation?.mate;
  if (rawMate !== undefined && rawMate !== null && Number.isFinite(Number(rawMate))) {
    const mateValue = Number(rawMate);
    if (mateValue === 0) {
      const turn = fen ? (String(fen).split(/\s+/)[1] === 'b' ? 'b' : 'w') : color;
      return turn === 'w' ? 'b' : 'w';
    }
    return mateValue > 0 ? 'w' : 'b';
  }
  const score = String(evaluation?.score || '').trim();
  const match = score.match(/^([+-]?)#?M\s*(-?\d+)$/i);
  if (match) {
    const rawDist = Number(match[2]);
    if (Number.isFinite(rawDist)) {
      if (rawDist === 0) {
        const turn = fen ? (String(fen).split(/\s+/)[1] === 'b' ? 'b' : 'w') : color;
        return turn === 'w' ? 'b' : 'w';
      }
      const mateValue = match[1] === '-' && rawDist > 0 ? -rawDist : rawDist;
      return mateValue > 0 ? 'w' : 'b';
    }
  }
  return null;
}

function hasMateFlip(record) {
  const color = record?.color === 'b' ? 'b' : 'w';
  const beforeMate = evalMateSide(record?.engineBefore, record?.classification?.beforeCp, color, record?.prevFen);
  const afterMate = evalMateSide(record?.engineAfter, record?.classification?.afterCp, color, record?.fen);
  return beforeMate !== afterMate;
}

// Key moments: the review's biggest win-chance swings plus notable
// brilliances/greats/misses/mistakes/blunders — one shared list for the
// summary's Key moments panel and the coach bar's Next button. A ply qualifies
// when its classification is one of KEY_MOMENTS.notableTypes or its win-chance
// swing (the mover's win-percent loss) reaches KEY_MOMENTS.minSwingWinPercent
// points. Garbage-time swings in already-decisive positions without a mate flip
// are filtered out so real turning points stay visible, and 'brilliant' moves
// reserve slots even at 0% win-drop. Ranked largest swing first (ties keep
// ply order), capped at KEY_MOMENTS.limit.
export function deriveKeyMoments(records) {
  const list = Array.isArray(records) ? records : [];
  const moments = [];
  list.forEach((record, index) => {
    if (isForcedRecord(record)) return;
    const type = record?.classification?.type || null;
    const decidedState = record?.classification?.decidedState;
    const isDecisive = decidedState === 'winning' || decidedState === 'lost';
    if (type !== 'brilliant' && isDecisive && !hasMateFlip(record)) return;
    const rawSwing = Number(record?.classification?.winDrop);
    const swing = Number.isFinite(rawSwing) ? rawSwing : null;
    const notable = KEY_MOMENTS.notableTypes.includes(type);
    if (!notable && (swing === null || swing < KEY_MOMENTS.minSwingWinPercent)) return;
    moments.push({
      index,
      color: record?.color || null,
      san: record?.san || '',
      moveNumber: moveNumberAt(list, index),
      type,
      swing
    });
  });
  const bySwingDesc = (left, right) => (right.swing ?? -1) - (left.swing ?? -1) || left.index - right.index;
  moments.sort(bySwingDesc);
  if (moments.length <= KEY_MOMENTS.limit) return moments;
  const brilliants = moments.filter((moment) => moment.type === 'brilliant').slice(0, KEY_MOMENTS.limit);
  const remainingSlots = Math.max(0, KEY_MOMENTS.limit - brilliants.length);
  const others = moments.filter((moment) => moment.type !== 'brilliant').slice(0, remainingSlots);
  return [...brilliants, ...others].sort(bySwingDesc);
}

const ICON_LABELS = Object.freeze({
  brilliant: 'Brilliant',
  great: 'Great',
  'only-move': 'Only move',
  best: 'Best',
  excellent: 'Excellent',
  good: 'Good',
  book: 'Book',
  forced: 'Only Legal Move',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
  miss: 'Miss',
  blunder: 'Blunder'
});

const SOUND_MOVE_TYPES = new Set(['brilliant', 'great', 'only-move', 'best', 'excellent', 'good', 'book']);

function clampNumber(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function round1(value) {
  return Math.round(value * 10) / 10;
}

/**
 * Shared deterministic mapping from an algorithmic accuracy / performance score
 * (0..100) plus error/highlight counts to an authentic Chess.com move-icon type.
 * Aggregate/score icons cap at 'great'; 'brilliant' is reserved strictly for
 * individual move classification.
 */
export function gradeMoveIconFromScore(score, {
  blunders = 0,
  mistakes = 0,
  misses = 0,
  brilliants = 0,
  greats = 0,
  onlyBook = false
} = {}) {
  const num = Number(score);
  if (!Number.isFinite(num)) return null;
  if (onlyBook && blunders === 0 && mistakes === 0 && misses === 0) {
    return { type: 'book', label: ICON_LABELS.book, score: round1(num) };
  }
  let type = 'blunder';
  if (num >= 89 && blunders === 0 && misses === 0 && (greats >= 1 || brilliants >= 1 || num >= 91)) {
    type = 'great';
  } else if (num >= 83 && blunders === 0) {
    type = 'best';
  } else if (num >= 76 && blunders <= 1) {
    type = 'excellent';
  } else if (num >= 67 && blunders <= 1) {
    type = 'good';
  } else if (num >= 57) {
    type = 'inaccuracy';
  } else if (misses >= 1 && blunders === 0 && num >= 42) {
    type = 'miss';
  } else if (num >= 45) {
    type = 'mistake';
  } else {
    type = 'blunder';
  }

  // Heavy blunder penalty caps overall/phase icon to avoid over-rewarding wild games.
  if (blunders >= 3 && ['great', 'best', 'excellent', 'good', 'inaccuracy'].includes(type)) {
    type = 'mistake';
  } else if (blunders >= 2 && ['great', 'best', 'excellent'].includes(type)) {
    type = 'inaccuracy';
  } else if (mistakes >= 3 && ['great', 'best'].includes(type)) {
    type = 'good';
  }

  return {
    type,
    label: ICON_LABELS[type] || type,
    score: round1(clampNumber(num, 0, 100))
  };
}

function summarizeMoveSlice(plies, explicitAccuracy = null) {
  const activePlies = (Array.isArray(plies) ? plies : []).filter((rec) => !isForcedRecord(rec));
  if (activePlies.length === 0) return null;
  // Null/missing values are unknown, never 0: a coerced 0 would drag the
  // accuracy average down and look like a flawless win-percent loss.
  const accValues = activePlies
    .map((rec) => parseOptionalFiniteNumber(rec?.classification?.accuracy))
    .filter((value) => value !== null);
  const lossValues = activePlies
    .map((rec) => parseOptionalFiniteNumber(rec?.classification?.winDrop))
    .filter((value) => value !== null);

  const meanLoss = lossValues.length
    ? lossValues.reduce((sum, v) => sum + v, 0) / lossValues.length
    : null;

  let derivedScore = parseOptionalFiniteNumber(explicitAccuracy);
  if (derivedScore === null && accValues.length > 0) {
    derivedScore = accValues.reduce((sum, v) => sum + v, 0) / accValues.length;
  }
  if (derivedScore === null && meanLoss !== null) {
    derivedScore = clampNumber(97 - meanLoss * 4.4, 14, 98);
  }
  if (derivedScore === null) {
    // Fallback strictly from move classification distribution if numeric fields are omitted
    const classified = activePlies.filter((rec) => rec?.classification?.type);
    if (!classified.length) return null;
    const weights = {
      brilliant: 98, great: 94, 'only-move': 90, best: 91, excellent: 84,
      good: 76, book: 88, forced: 90, inaccuracy: 61, mistake: 47, miss: 43, blunder: 22
    };
    derivedScore = classified.reduce((sum, rec) => sum + (weights[rec.classification.type] ?? 70), 0) / classified.length;
  }

  const counts = activePlies.reduce((out, rec) => {
    const type = rec?.classification?.type;
    if (type) out[type] = (out[type] || 0) + 1;
    return out;
  }, {});

  const onlyBook = activePlies.length > 0 && (counts.book || 0) === activePlies.length;
  const graded = gradeMoveIconFromScore(derivedScore, {
    blunders: counts.blunder || 0,
    mistakes: counts.mistake || 0,
    misses: counts.miss || 0,
    brilliants: counts.brilliant || 0,
    greats: counts.great || 0,
    onlyBook
  });
  if (!graded) return null;

  return {
    ...graded,
    moveCount: activePlies.length,
    meanLoss: meanLoss !== null ? round1(meanLoss) : null,
    blunders: counts.blunder || 0,
    mistakes: counts.mistake || 0,
    misses: counts.miss || 0,
    highlights: (counts.brilliant || 0) + (counts.great || 0)
  };
}

export function isTacticalRecord(record) {
  if (!record) return false;
  if (isForcedRecord(record)) return false;
  const san = String(record.san || '');
  const type = String(record.classification?.type || '');
  if (/[x+#=]/.test(san)) return true;
  if (['brilliant', 'great', 'only-move', 'miss', 'blunder'].includes(type)) return true;
  const winDrop = Number(record.classification?.winDrop);
  if (Number.isFinite(winDrop) && winDrop >= 6) return true;
  const beforeCp = Number(record.classification?.beforeCp);
  const afterCp = Number(record.classification?.afterCp);
  if (Number.isFinite(beforeCp) && Number.isFinite(afterCp) && Math.abs(afterCp - beforeCp) >= 120) {
    return true;
  }
  return false;
}

/**
 * Algorithmic Tactics classification for one side using a move icon.
 * Evaluates captures, checks, promotions, sharp swings, and tactical highlights/misses.
 */
export function gradeTacticsForSide(records, color) {
  const list = Array.isArray(records) ? records : [];
  const tactical = list.filter((rec) => rec?.color === color && isTacticalRecord(rec));
  if (!tactical.length) return null;

  const base = summarizeMoveSlice(tactical);
  if (!base) return null;

  const soundRatio = tactical.filter((rec) => SOUND_MOVE_TYPES.has(rec?.classification?.type)).length / tactical.length;
  const blended = clampNumber(base.score * 0.72 + (soundRatio * 100) * 0.28, 10, 99);
  const counts = tactical.reduce((out, rec) => {
    const type = rec?.classification?.type;
    if (type) out[type] = (out[type] || 0) + 1;
    return out;
  }, {});
  const refined = gradeMoveIconFromScore(blended, {
    blunders: counts.blunder || 0,
    mistakes: counts.mistake || 0,
    misses: counts.miss || 0,
    brilliants: counts.brilliant || 0,
    greats: counts.great || 0
  });
  return {
    ...base,
    ...refined
  };
}

/**
 * Algorithmic Overall Game Score using a move icon for one side.
 */
export function gradeOverallGameForSide(review, records, color) {
  const list = Array.isArray(records) ? records : (Array.isArray(review?.records) ? review.records : []);
  const own = list.filter((rec) => rec?.color === color && !isForcedRecord(rec));
  const explicitAcc = parseOptionalFiniteNumber(review?.summaries?.[color]?.accuracy);
  if (!own.length && explicitAcc === null) return null;
  if (!own.length) {
    const graded = gradeMoveIconFromScore(explicitAcc);
    return graded ? { ...graded, moveCount: 0, meanLoss: null, blunders: 0, mistakes: 0, misses: 0, highlights: 0 } : null;
  }
  return summarizeMoveSlice(own, explicitAcc);
}

/**
 * Complete move-icon classification summary for a reviewed game:
 * - overall (Overall Game Score move icon)
 * - opening, middlegame, endgame (Phase move icons)
 * - tactics (Tactics move icon)
 * Opening uses the book run if present, or moves 1..10 when a game leaves theory early,
 * so real opening play always gets an honest algorithmic move-icon classification.
 */
export function buildGameClassificationSummary(review, recordsInput = null) {
  const records = Array.isArray(recordsInput)
    ? recordsInput
    : Array.isArray(review?.records)
      ? review.records
      : [];
  const split = splitGamePhases(records);

  const openingEnd = split.opening.end > 0
    ? split.opening.end
    : (() => {
      let end = 0;
      while (end < records.length && moveNumberAt(records, end) <= 10) end += 1;
      return Math.min(end, split.endgame.start);
    })();
  const middleStart = openingEnd;
  const middleEnd = Math.max(middleStart, split.endgame.start);
  const endgameStart = split.endgame.start;
  const endgameEnd = split.endgame.end;

  const sliceFor = (start, end, color) => records
    .slice(Math.max(0, start), Math.max(0, end))
    .filter((rec) => rec?.color === color);

  return {
    overall: {
      grades: {
        w: gradeOverallGameForSide(review, records, 'w'),
        b: gradeOverallGameForSide(review, records, 'b')
      }
    },
    opening: {
      start: 0,
      end: openingEnd,
      grades: {
        w: summarizeMoveSlice(sliceFor(0, openingEnd, 'w')),
        b: summarizeMoveSlice(sliceFor(0, openingEnd, 'b'))
      }
    },
    middlegame: {
      start: middleStart,
      end: middleEnd,
      grades: {
        w: summarizeMoveSlice(sliceFor(middleStart, middleEnd, 'w')),
        b: summarizeMoveSlice(sliceFor(middleStart, middleEnd, 'b'))
      }
    },
    endgame: {
      start: endgameStart,
      end: endgameEnd,
      grades: {
        w: summarizeMoveSlice(sliceFor(endgameStart, endgameEnd, 'w')),
        b: summarizeMoveSlice(sliceFor(endgameStart, endgameEnd, 'b'))
      }
    },
    tactics: {
      grades: {
        w: gradeTacticsForSide(records, 'w'),
        b: gradeTacticsForSide(records, 'b')
      }
    }
  };
}
