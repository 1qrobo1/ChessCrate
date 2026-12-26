'use strict';

const { Chess } = require('chess.js');

// Forced ("Only Legal Move") detection is asked for repeatedly across the
// classifier, rating and every DNA report pass. Parsing a FEN with chess.js is
// ~0.1 ms, so scanning 100+ games without memoisation stalls the main thread.
// Cache the legal-move count per FEN (bounded) and the verdict per record.
const FEN_COUNT_CACHE_LIMIT = 10000;
const fenLegalCountCache = new Map();
const recordForcedCache = new WeakMap();

function legalMoveCountFromFen(prevFen) {
  if (typeof prevFen !== 'string' || !prevFen) return null;
  if (fenLegalCountCache.has(prevFen)) return fenLegalCountCache.get(prevFen);
  let count = null;
  try {
    count = new Chess(prevFen).moves().length;
  } catch (_error) {
    count = null;
  }
  if (fenLegalCountCache.size >= FEN_COUNT_CACHE_LIMIT) fenLegalCountCache.clear();
  fenLegalCountCache.set(prevFen, count);
  return count;
}

// A ply is "forced" (Chess.com "Only Legal Move") when the pre-move position
// has exactly one legal move, or the review pipeline derived it as such
// (engineBefore.forcedMoveDerived / record.forcedMoveDerived). Forced plies are
// neutral: they never affect accuracy, ACPL, Game Rating, or drills.
function isForcedMove(record, before = null, legalMoveCount = null) {
  if (!record || typeof record !== 'object') return false;
  if (record.isForced === true
    || record.forcedMoveDerived === true
    || record.engineBefore?.forcedMoveDerived === true
    || record.classification?.forcedMoveDerived === true
    || record.classification?.type === 'forced'
    || record.classification?.baseType === 'forced'
    || before?.forcedMoveDerived === true) {
    return true;
  }
  if (legalMoveCount !== null && legalMoveCount !== undefined && Number.isFinite(Number(legalMoveCount))) {
    return Number(legalMoveCount) === 1;
  }
  const prevFen = record.prevFen;
  const cached = recordForcedCache.get(record);
  if (cached && cached.prevFen === prevFen) return cached.result;
  const result = legalMoveCountFromFen(prevFen) === 1;
  recordForcedCache.set(record, { prevFen, result });
  return result;
}

module.exports = { isForcedMove, legalMoveCountFromFen };
