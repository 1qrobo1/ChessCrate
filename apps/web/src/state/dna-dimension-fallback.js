// Single-game fallback scoring for the five Chess DNA dimensions.
// Used when a review sample is too small for the full report's minimums
// (fewer than five games or forty moves). Kept in its own module so the
// offline calibration script can score single sides without importing the
// benchmark data that `dna-elo.js` loads.

import { isForcedMove } from '@openchesscoach/core';
import { parseClockComments } from '../utils/chess.js';
import { toBoardColor } from '../utils/featured-side.js';

const ERROR_TYPES = new Set(['inaccuracy', 'mistake', 'blunder', 'miss']);

function isForcedRecord(record) {
  return record?.classification?.type === 'forced' || isForcedMove(record);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function resolvePlayerColor(item) {
  const explicit = toBoardColor(item?.userColor) || toBoardColor(item?.playerColor) || toBoardColor(item?.featuredSide);
  if (explicit === 'w' || explicit === 'b') return explicit;
  const username = String(item?.username || '').trim().toLowerCase();
  const headers = item?.review?.headers || item?.headers || {};
  if (username) {
    if (String(headers.White || '').trim().toLowerCase() === username) return 'w';
    if (String(headers.Black || '').trim().toLowerCase() === username) return 'b';
  }
  return 'w';
}

function outcomeForColor(result, color) {
  const clean = String(result || '').trim();
  if (clean === '1-0') return color === 'w' ? 'win' : 'loss';
  if (clean === '0-1') return color === 'w' ? 'loss' : 'win';
  if (clean === '1/2-1/2' || clean === '\u00bd-\u00bd') return 'draw';
  return null;
}

function parseClockValues(pgn) {
  return parseClockComments(pgn || '').map((clk) => {
    const parts = String(clk || '').split(':').map(Number);
    return parts.length && parts.every(Number.isFinite) ? parts.reduce((a, b) => a * 60 + b, 0) : null;
  });
}

function parseBaseTimeSeconds(rawTc, clocks) {
  const text = String(rawTc || '').trim();
  const match = text.match(/^(\d+)(?:\+(\d+))?$/);
  if (match) {
    const base = Number(match[1]);
    if (Number.isFinite(base) && base >= 10) return base;
  }
  const firstValid = clocks.find((c) => Number.isFinite(c) && c >= 10);
  return Number.isFinite(firstValid) ? firstValid : null;
}

export function fallbackDimensionScore(dimensionId, reviewedItems) {
  const moves = [];
  let openingMoves = 0;
  let openingErrors = 0;
  let totalBlunders = 0;
  let tacticalMoves = 0;
  let tacticalHits = 0;
  let winningGames = 0;
  let winningScore = 0;
  let clockGames = 0;
  let pressureMoves = 0;
  let pressureErrors = 0;
  let calmMoves = 0;
  let calmErrors = 0;
  let timeForfeits = 0;

  for (const item of reviewedItems) {
    const color = resolvePlayerColor(item);
    const records = Array.isArray(item?.review?.records) ? item.review.records.filter(Boolean) : [];
    const own = records.filter((rec) => rec.color === color && !isForcedRecord(rec));
    if (!own.length) continue;

    const headers = item?.review?.headers || {};
    const outcome = outcomeForColor(headers.Result, color);
    const sign = color === 'w' ? 1 : -1;
    let reachedWinning = false;

    const clocks = parseClockValues(item?.review?.pgn || '');
    const baseTc = parseBaseTimeSeconds(headers.TimeControl, clocks);
    const hasClocks = Number.isFinite(baseTc) && baseTc >= 10 && clocks.length >= Math.min(records.length, 4) && clocks.some(Number.isFinite);
    if (hasClocks) clockGames += 1;

    if (outcome === 'loss' && /time|timeout|flag/i.test(String(headers.Termination || ''))) {
      timeForfeits += 1;
    }

    for (let i = 0; i < own.length; i += 1) {
      const rec = own[i];
      moves.push(rec);
      const type = rec?.classification?.type || '';
      const isErr = ERROR_TYPES.has(type);
      const ply = Number.isFinite(Number(rec.ply)) ? Number(rec.ply) : i * 2;

      if (ply < 20) {
        openingMoves += 1;
        if (isErr) openingErrors += 1;
      }
      if (type === 'blunder') totalBlunders += 1;

      const beforeCp = Number(rec?.classification?.beforeCp);
      const afterCp = Number(rec?.classification?.afterCp);
      if ((Number.isFinite(beforeCp) && beforeCp * sign >= 200) || (Number.isFinite(afterCp) && afterCp * sign >= 200)) {
        reachedWinning = true;
      }

      const critical = (Number.isFinite(beforeCp) && Math.abs(beforeCp) >= 220)
        || /[x+#]/.test(String(rec.san || ''))
        || ['brilliant', 'great', 'miss', 'blunder'].includes(type);
      const bestUci = rec?.classification?.bestMoveUci || rec?.engineBefore?.bestMoveUci || '';
      if (critical && rec.uci && bestUci) {
        tacticalMoves += 1;
        if (rec.uci === bestUci || ['best', 'brilliant', 'great', 'excellent'].includes(type)) {
          tacticalHits += 1;
        }
      }

      if (hasClocks && Number.isFinite(clocks[ply])) {
        const sec = clocks[ply];
        if (sec <= Math.min(60, baseTc * 0.2)) {
          pressureMoves += 1;
          if (isErr) pressureErrors += 1;
        } else {
          calmMoves += 1;
          if (isErr) calmErrors += 1;
        }
      }
    }

    if (reachedWinning && outcome) {
      winningGames += 1;
      winningScore += outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0;
    }
  }

  switch (dimensionId) {
    case 'opening': {
      if (!openingMoves) return null;
      const errPer100 = (openingErrors / openingMoves) * 100;
      const score = clamp(Math.round(96 - errPer100 * 3.4), 18, 98);
      return {
        score,
        moves: openingMoves,
        games: reviewedItems.length,
        detail: `${openingErrors} opening error${openingErrors === 1 ? '' : 's'} across ${openingMoves} opening moves (${errPer100.toFixed(1)} per 100).`
      };
    }
    case 'blunders': {
      if (!moves.length) return null;
      const per100 = (totalBlunders / moves.length) * 100;
      const score = clamp(Math.round(95 - per100 * 5.2), 15, 98);
      return {
        score,
        moves: moves.length,
        games: reviewedItems.length,
        detail: `${totalBlunders} blunder${totalBlunders === 1 ? '' : 's'} in ${moves.length} moves (${per100.toFixed(1)} per 100).`
      };
    }
    case 'tactics': {
      if (!tacticalMoves) return null;
      const share = tacticalHits / tacticalMoves;
      const score = clamp(Math.round(25 + share * 73), 18, 98);
      return {
        score,
        moves: tacticalMoves,
        games: reviewedItems.length,
        detail: `${tacticalHits} of ${tacticalMoves} tactical decisions found the strong line (${Math.round(share * 100)}%).`
      };
    }
    case 'conversion': {
      if (!winningGames) return null;
      const share = winningScore / winningGames;
      const score = clamp(Math.round(25 + share * 72), 20, 98);
      return {
        score,
        moves: winningGames,
        games: winningGames,
        detail: `Converted ${Math.round(share * 100)}% of ${winningGames} game${winningGames === 1 ? '' : 's'} where you reached a winning advantage.`
      };
    }
    case 'clock': {
      if (!clockGames) return null;
      if (pressureMoves >= 2 && calmMoves >= 2) {
        const gap = (pressureErrors / pressureMoves) - (calmErrors / calmMoves);
        const forfeitPenalty = (timeForfeits / clockGames) * 28;
        const score = clamp(Math.round(80 - gap * 170 - forfeitPenalty), 18, 96);
        return {
          score,
          moves: pressureMoves + calmMoves,
          games: clockGames,
          detail: `${Math.round((pressureErrors / pressureMoves) * 100)}% errors under time pressure vs ${Math.round((calmErrors / calmMoves) * 100)}% with time.`
        };
      }
      if (calmMoves >= 4) {
        const calmErrRate = calmErrors / calmMoves;
        const forfeitPenalty = (timeForfeits / clockGames) * 35;
        const score = clamp(Math.round(84 - calmErrRate * 65 - forfeitPenalty), 25, 94);
        return {
          score,
          moves: calmMoves + pressureMoves,
          games: clockGames,
          detail: `${pressureMoves === 0 ? 'Stayed out of time trouble' : `${pressureMoves} low-clock move${pressureMoves === 1 ? '' : 's'}`} across ${clockGames} timed game${clockGames === 1 ? '' : 's'}.`
        };
      }
      return null;
    }
    default:
      return null;
  }
}
