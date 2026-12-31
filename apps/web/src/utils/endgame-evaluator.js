import { Chess } from 'chess.js';
import {
  MAX_SYZYGY_PIECES,
  countPiecesFromFen,
  evaluateSyzygyOverride,
  probeSyzygyPosition,
  strictWdlTier
} from '@openchesscoach/core';

function tierLabel(tier) {
  if (tier === 1) return 'WIN';
  if (tier === -1) return 'LOSS';
  return 'DRAW';
}

function normalizeUci(uci) {
  return String(uci || '').trim().toLowerCase();
}

function findBestPreservingMove(tbResponse, targetTier) {
  if (!tbResponse || !Array.isArray(tbResponse.moves)) return null;
  let best = null;
  let bestTier = -Infinity;
  for (const mv of tbResponse.moves) {
    const uci = normalizeUci(mv?.uci);
    if (!uci || typeof mv?.category !== 'string') continue;
    const afterTier = -strictWdlTier(mv.category);
    if (afterTier > bestTier) {
      bestTier = afterTier;
      best = { uci, afterTier };
    }
    if (afterTier >= targetTier) {
      return { uci, afterTier };
    }
  }
  return best;
}

/**
 * Evaluates a player's endgame move using Syzygy 7-piece tablebases when
 * available (`<= 7` pieces and online/cached), gracefully falling back to
 * exact solution UCI comparison whenever offline, rate-limited, or `> 7` pieces.
 * Never throws.
 */
export async function gradeEndgameMove({
  fenBefore,
  playedUci,
  solutionUci = '',
  objective = 'win',
  syzygyOptions = null,
  signal = null,
  skipSyzygy = false
} = {}) {
  const normPlayed = normalizeUci(playedUci);
  const normSolution = normalizeUci(solutionUci);
  const exactMatch = Boolean(normPlayed && normSolution && normPlayed === normSolution);
  const pieceCount = countPiecesFromFen(fenBefore);
  const syzygyEligible = !skipSyzygy && pieceCount <= MAX_SYZYGY_PIECES;

  if (syzygyEligible) {
    try {
      const tb = await probeSyzygyPosition(fenBefore, {
        ...(syzygyOptions && typeof syzygyOptions === 'object' ? syzygyOptions : {}),
        ...(signal ? { signal } : {})
      });
      if (tb && typeof tb.category === 'string' && Array.isArray(tb.moves)) {
        const beforeTier = strictWdlTier(tb.category);
        const matchEntry = tb.moves.find((mv) => normalizeUci(mv?.uci) === normPlayed);
        if (matchEntry && typeof matchEntry.category === 'string') {
          const afterTier = -strictWdlTier(matchEntry.category);
          const override = evaluateSyzygyOverride(tb, normPlayed);
          const wdlBefore = tierLabel(beforeTier);
          const wdlAfter = tierLabel(afterTier);
          const wdlDrop = (beforeTier === 1 && afterTier <= 0) || (beforeTier === 0 && afterTier === -1);
          const bestEntry = findBestPreservingMove(tb, beforeTier);

          let correct = exactMatch;
          let reason = '';
          if (objective === 'draw') {
            correct = exactMatch || afterTier >= Math.min(0, beforeTier);
            if (correct && !exactMatch) {
              reason = afterTier > 0
                ? `Tablebase verified: also wins (${wdlAfter}).`
                : `Tablebase verified: preserves the ${wdlAfter}.`;
            } else if (wdlDrop) {
              reason = `Tablebase WDL drop: ${wdlBefore} → ${wdlAfter}.`;
            }
          } else if (objective === 'mate') {
            correct = exactMatch || afterTier === 1;
            if (correct && !exactMatch) {
              reason = `Tablebase verified: keeps a forced ${wdlAfter}.`;
            } else if (wdlDrop) {
              reason = `Tablebase WDL drop: ${wdlBefore} → ${wdlAfter}.`;
            }
          } else {
            correct = exactMatch || (beforeTier === 1 ? afterTier === 1 : afterTier >= beforeTier);
            if (correct && !exactMatch) {
              reason = `Tablebase verified: alternative move preserves ${wdlAfter}.`;
            } else if (wdlDrop) {
              reason = `Tablebase WDL drop: ${wdlBefore} → ${wdlAfter}.`;
            }
          }

          return {
            correct,
            exactMatch,
            source: 'syzygy',
            offlineFallback: false,
            wdlBefore,
            wdlAfter,
            wdlDrop,
            uniquePreserving: Boolean(override?.uniquePreserving),
            override,
            bestUci: bestEntry?.uci || normSolution || '',
            reason
          };
        }
      }
    } catch (_err) {
      // Degrade gracefully to exact UCI matching.
    }
  }

  return {
    correct: exactMatch,
    exactMatch,
    source: 'exact-uci',
    offlineFallback: syzygyEligible,
    wdlBefore: null,
    wdlAfter: null,
    wdlDrop: false,
    uniquePreserving: false,
    override: null,
    bestUci: normSolution,
    reason: ''
  };
}

/**
 * Checks whether a played move in a <= 7-piece position dropped a Syzygy WDL
 * tier (`WIN -> DRAW`, `WIN -> LOSS`, or `DRAW -> LOSS`). Always resolves to
 * `null` cleanly when offline, > 7 pieces, or when the move preserves WDL.
 */
export async function checkSyzygyWdlDrop({
  fenBefore,
  playedUci,
  syzygyOptions = null,
  signal = null
} = {}) {
  if (countPiecesFromFen(fenBefore) > MAX_SYZYGY_PIECES) return null;
  const normPlayed = normalizeUci(playedUci);
  if (!normPlayed) return null;
  try {
    const tb = await probeSyzygyPosition(fenBefore, {
      ...(syzygyOptions && typeof syzygyOptions === 'object' ? syzygyOptions : {}),
      ...(signal ? { signal } : {})
    });
    if (!tb || typeof tb.category !== 'string' || !Array.isArray(tb.moves)) return null;
    const override = evaluateSyzygyOverride(tb, normPlayed);
    if (!override || override.type !== 'blunder') return null;
    const beforeTier = strictWdlTier(tb.category);
    const best = findBestPreservingMove(tb, beforeTier);
    return {
      wdlBefore: override.wdlBefore,
      wdlAfter: override.wdlAfter,
      reason: override.reason,
      bestUci: best?.uci && best.uci !== normPlayed ? best.uci : ''
    };
  } catch (_err) {
    return null;
  }
}

/**
 * Chooses the tablebase-optimal defensive reply for `fen` (`<= 7` pieces).
 * Returns `null` cleanly when offline, rate-limited, or `> 7` pieces.
 */
export async function pickSyzygyBestDefense(fen, { syzygyOptions = null, signal = null } = {}) {
  if (countPiecesFromFen(fen) > MAX_SYZYGY_PIECES) return null;
  try {
    const tb = await probeSyzygyPosition(fen, {
      ...(syzygyOptions && typeof syzygyOptions === 'object' ? syzygyOptions : {}),
      ...(signal ? { signal } : {})
    });
    if (!tb || !Array.isArray(tb.moves) || !tb.moves.length) return null;
    const best = findBestPreservingMove(tb, 1);
    if (!best?.uci) return null;
    const chess = new Chess(fen);
    const played = chess.move({
      from: best.uci.slice(0, 2),
      to: best.uci.slice(2, 4),
      ...(best.uci[4] ? { promotion: best.uci[4] } : {})
    });
    if (!played) return null;
    return {
      san: played.san,
      fen: chess.fen(),
      uci: best.uci,
      source: 'syzygy',
      wdl: tierLabel(best.afterTier)
    };
  } catch (_err) {
    return null;
  }
}

function squareCoords(sq) {
  return { file: sq.charCodeAt(0) - 97, rank: Number(sq[1]) - 1 };
}

function boardPieces(chess) {
  const kings = { w: null, b: null };
  const rooks = { w: [], b: [] };
  const pawns = { w: [], b: [] };
  const others = { w: [], b: [] };
  const board = chess.board();
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const piece = board[r][c];
      if (!piece) continue;
      const entry = { ...piece, file: c, rank: 7 - r };
      if (piece.type === 'k') kings[piece.color] = entry;
      else if (piece.type === 'r') rooks[piece.color].push(entry);
      else if (piece.type === 'p') pawns[piece.color].push(entry);
      else others[piece.color].push(entry);
    }
  }
  return { kings, rooks, pawns, others };
}

/**
 * Deterministic board-state principle checks for core endgame techniques:
 * opposition / distant opposition, rule of the square & key squares (K+P),
 * rook cutting off the enemy king, Lucena 4th-rank bridge, and Philidor
 * 3rd/6th-rank defense. Pure, synchronous, never throws.
 */
export function detectEndgameCheckpoints(fen) {
  const motifs = [];
  const hints = [];
  let chess;
  try {
    chess = new Chess(fen);
  } catch (_err) {
    return { motifs, hints, primaryHint: '' };
  }

  const turn = chess.turn();
  const { kings, rooks, pawns, others } = boardPieces(chess);
  const wk = kings.w;
  const bk = kings.b;
  if (!wk || !bk) return { motifs, hints, primaryHint: '' };

  const df = Math.abs(wk.file - bk.file);
  const dr = Math.abs(wk.rank - bk.rank);

  // 1. Direct & distant opposition (same file or rank, odd empty-square gap)
  if ((df === 0 && dr > 1) || (dr === 0 && df > 1)) {
    const gap = Math.max(df, dr) - 1;
    if (gap % 2 === 1) {
      const kind = gap === 1 ? 'direct-opposition' : 'distant-opposition';
      motifs.push(kind);
      const axis = df === 0 ? 'file' : 'rank';
      hints.push(
        gap === 1
          ? `Direct opposition along the ${axis}: whoever moves first must yield ground.`
          : `Distant opposition (${gap} empty squares along the ${axis}): keep an odd gap as the kings approach.`
      );
    }
  }

  // 2. K+P vs K: Rule of the square & key squares
  const noPieces = rooks.w.length === 0 && rooks.b.length === 0 && others.w.length === 0 && others.b.length === 0;
  if (noPieces && pawns.w.length + pawns.b.length === 1) {
    const pawnColor = pawns.w.length === 1 ? 'w' : 'b';
    const defColor = pawnColor === 'w' ? 'b' : 'w';
    const pawn = pawns[pawnColor][0];
    const defK = kings[defColor];
    const atkK = kings[pawnColor];
    const promoRank = pawnColor === 'w' ? 7 : 0;
    const stepsToPromo = pawnColor === 'w'
      ? Math.max(1, (promoRank - pawn.rank) - (pawn.rank === 1 ? 1 : 0))
      : Math.max(1, pawn.rank - (pawn.rank === 6 ? 1 : 0));
    const effectiveDefSteps = Math.max(
      Math.abs(defK.file - pawn.file),
      Math.abs(defK.rank - promoRank)
    ) - (turn === defColor ? 1 : 0);

    if (effectiveDefSteps <= stepsToPromo) {
      motifs.push('rule-of-square-caught');
      hints.push(`Rule of the square: ${defColor === 'w' ? 'White' : 'Black'}'s king can step inside the square and catch the ${pawn.square} pawn.`);
    } else {
      motifs.push('rule-of-square-outside');
      hints.push(`Rule of the square: ${defColor === 'w' ? 'White' : 'Black'}'s king is outside the square of the ${pawn.square} pawn.`);
    }

    const relativeRank = pawnColor === 'w' ? pawn.rank + 1 : 8 - pawn.rank;
    const atkRelativeRank = pawnColor === 'w' ? atkK.rank + 1 : 8 - atkK.rank;
    if (pawn.file !== 0 && pawn.file !== 7) {
      const ahead = pawnColor === 'w' ? atkK.rank >= pawn.rank + 1 : atkK.rank <= pawn.rank - 1;
      if (ahead && atkRelativeRank >= relativeRank + (relativeRank >= 5 ? 1 : 2) && Math.abs(atkK.file - pawn.file) <= 1) {
        motifs.push('key-squares');
        hints.push(`Key squares controlled: the attacking king stands ahead of the ${pawn.square} pawn.`);
      }
    }
  }

  // 3. Rook endgames: Lucena 4th-rank bridge, Philidor 3rd/6th-rank defense, cutting off the king
  for (const side of ['w', 'b']) {
    const opp = side === 'w' ? 'b' : 'w';
    if (rooks[side].length === 1 && pawns[side].length >= 1 && pawns[opp].length === 0) {
      const atkR = rooks[side][0];
      const atkK = kings[side];
      const defK = kings[opp];
      const pawn = pawns[side][0];
      const pawnRelRank = side === 'w' ? pawn.rank + 1 : 8 - pawn.rank;
      const atkRookRelRank = side === 'w' ? atkR.rank + 1 : 8 - atkR.rank;

      // Cutting off the enemy king along a file (applies in both R+P vs R and R+P vs K)
      const fileBetween = (atkR.file > pawn.file && defK.file > atkR.file)
        || (atkR.file < pawn.file && defK.file < atkR.file);
      if (fileBetween) {
        motifs.push('rook-cut-off');
        hints.push(`Rook cutoff: the rook on the ${String.fromCharCode(97 + atkR.file)}-file cuts off the defending king from the passed pawn.`);
      }

      if (rooks[opp].length === 1) {
        const defR = rooks[opp][0];
        const defRookRelRank = opp === 'w' ? defR.rank + 1 : 8 - defR.rank;

        // Lucena bridge: pawn on 7th, attacking rook on 4th rank shielding vertical checks
        if (pawnRelRank === 7 && atkRookRelRank === 4) {
          motifs.push('lucena-bridge');
          hints.push(`Lucena bridge ready: the rook on the 4th rank (${atkR.square}) shields checks along the ${String.fromCharCode(97 + pawn.file)}-file.`);
        } else if (pawnRelRank === 7 && Math.abs(atkK.file - pawn.file) <= 1 && (side === 'w' ? atkK.rank === 7 : atkK.rank === 0)) {
          motifs.push('lucena-setup');
          hints.push('Lucena setup: lift your rook to the 4th rank (the bridge) before walking the king out from in front of the pawn.');
        }

        // Philidor defense: defending rook on its 6th rank (3rd rank from defender's side) vs pawn <= 5th rank
        const pawnAdvFromDef = opp === 'w' ? pawn.rank + 1 : 8 - pawn.rank;
        if (defRookRelRank === 3 && pawnAdvFromDef <= 5) {
          motifs.push('philidor-third-rank');
          hints.push(`Philidor 3rd/6th-rank defense: hold the rook along rank ${defR.rank + 1} until the pawn advances, then switch to back-rank checks.`);
        }
      }
    }
  }

  return {
    motifs,
    hints,
    primaryHint: hints[0] || ''
  };
}

/**
 * Combines deterministic board-state technique checkpoints with an optional
 * study `keyPrinciple` to deliver specific endgame coaching copy.
 */
export function buildTechniqueHint(fen, { objective = 'win', keyPrinciple = '', playedSan = '' } = {}) {
  const checkpoint = detectEndgameCheckpoints(fen);
  const parts = [];
  if (checkpoint.primaryHint) parts.push(checkpoint.primaryHint);
  if (keyPrinciple && !parts.some((p) => p === keyPrinciple)) parts.push(keyPrinciple);
  if (!parts.length) {
    if (objective === 'draw') parts.push('Keep your king active and aim for opposition, cutoff prevention, or a fortress.');
    else if (objective === 'mate') parts.push('Shrink the enemy king’s box systematically while avoiding stalemate.');
    else parts.push('Activate your king first and keep enemy counterplay restricted.');
  }
  const prefix = playedSan ? `After ${playedSan}: ` : '';
  return `${prefix}${parts.join(' ')}`;
}
