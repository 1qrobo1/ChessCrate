import { Chess } from 'chess.js';
import { computeBoardFacts, oppositeColor } from './grounded-commentary.js';
import {
  PIECE_LABELS,
  PIECE_VALUES,
  attackedSquaresFrom,
  coordsOf,
  findKingSquare,
  getAttackers,
  squareAt
} from './tactics.js';

// ---------------------------------------------------------------------------
// Grounded Position Evaluator for Deterministic Coach Commentary
//
// Computes exact, board-verified positional features before and after a move
// so coach comments describe what *actually changed* on the board (pawn
// structure, king safety, outposts, open files, connected rooks, batteries,
// bishop pair, space, mobility, endgame traits, opening discipline, and
// engine evaluation swings) without ever inventing claims or exposing raw
// engine jargon ("centipawn", "cp loss") to players.
// ---------------------------------------------------------------------------

const FILES = 'abcdefgh';
const CORE_CENTER = new Set(['d4', 'e4', 'd5', 'e5']);
const EXTENDED_CENTER = new Set(['c3', 'd3', 'e3', 'f3', 'c4', 'd4', 'e4', 'f4', 'c5', 'd5', 'e5', 'f5', 'c6', 'd6', 'e6', 'f6']);
const FIANCHETTO_SQUARES = Object.freeze({ w: new Set(['b2', 'g2']), b: new Set(['b7', 'g7']) });
const PHASE_WEIGHT = Object.freeze({ p: 0, n: 1, b: 1, r: 2, q: 4, k: 0 });
const MAX_PHASE = 24;

function fileIndex(file) {
  return FILES.indexOf(file);
}

function isOppositeColoredBishops(facts) {
  if (!facts) return false;
  const wb = facts.pieces.filter((p) => p.color === 'w' && p.type === 'b');
  const bb = facts.pieces.filter((p) => p.color === 'b' && p.type === 'b');
  if (wb.length !== 1 || bb.length !== 1) return false;
  const squareParity = (sq) => {
    const c = coordsOf(sq);
    return c ? (c[0] + c[1]) % 2 : -1;
  };
  return squareParity(wb[0].square) !== squareParity(bb[0].square);
}

function computeGamePhase(facts) {
  if (!facts) return { phase: 'middlegame', phaseScore: 12 };
  let score = 0;
  for (const p of facts.pieces) {
    score += PHASE_WEIGHT[p.type] || 0;
  }
  const clamped = Math.min(MAX_PHASE, score);
  const nonPawnCount = facts.pieces.filter((p) => p.type !== 'k' && p.type !== 'p').length;
  if (clamped <= 8 || nonPawnCount <= 6) return { phase: 'endgame', phaseScore: clamped };
  if (facts.moveNumber <= 12 && clamped >= 18) return { phase: 'opening', phaseScore: clamped };
  return { phase: 'middlegame', phaseScore: clamped };
}

function pawnsByColor(facts, color) {
  return facts.pieces
    .filter((p) => p.color === color && p.type === 'p')
    .map((p) => ({ square: p.square, file: p.square[0], f: fileIndex(p.square[0]), rank: Number(p.square[1]) }));
}

function isProtectedByOwnPawn(chess, sq, color) {
  const c = coordsOf(sq);
  if (!c) return false;
  const [f, r] = c;
  const ownPawnRank = color === 'w' ? r - 1 : r + 1;
  for (const df of [-1, 1]) {
    const guardSq = squareAt(f + df, ownPawnRank);
    if (!guardSq) continue;
    const p = chess.get(guardSq);
    if (p && p.color === color && p.type === 'p') return true;
  }
  return false;
}

function isOutpostSquare(chess, facts, sq, color) {
  const c = coordsOf(sq);
  if (!c) return false;
  const [f, r] = c;
  const rank = r + 1;
  // Must be on opponent's half (ranks 4-6 for White, 3-5 for Black)
  if (color === 'w' && (rank < 4 || rank > 6)) return false;
  if (color === 'b' && (rank > 5 || rank < 3)) return false;
  // Must be protected by a friendly pawn
  if (!isProtectedByOwnPawn(chess, sq, color)) return false;
  // Must have no enemy pawns on adjacent files that can still advance to kick it
  const enemy = oppositeColor(color);
  const enemyPawns = pawnsByColor(facts, enemy);
  const canBeKicked = enemyPawns.some((ep) => {
    if (Math.abs(ep.f - f) !== 1) return false;
    return color === 'w' ? ep.rank > rank : ep.rank < rank;
  });
  return !canBeKicked;
}

function countSpaceControl(chess, color) {
  const seen = new Set();
  for (let r = 0; r < 8; r += 1) {
    for (let f = 0; f < 8; f += 1) {
      const sq = squareAt(f, r);
      const p = chess.get(sq);
      if (!p || p.color !== color || p.type === 'k') continue;
      for (const target of attackedSquaresFrom(chess, sq, p)) {
        const tc = coordsOf(target);
        if (!tc) continue;
        const targetRank = tc[1] + 1;
        // Space counts controlled squares in the opponent's half
        if (color === 'w' && targetRank >= 5) seen.add(target);
        if (color === 'b' && targetRank <= 4) seen.add(target);
      }
    }
  }
  return seen.size;
}

function computeMobility(chess, color) {
  let squares = 0;
  let coreControl = 0;
  for (let r = 0; r < 8; r += 1) {
    for (let f = 0; f < 8; f += 1) {
      const sq = squareAt(f, r);
      const p = chess.get(sq);
      if (!p || p.color !== color || p.type === 'k' || p.type === 'p') continue;
      const attacks = attackedSquaresFrom(chess, sq, p);
      for (const target of attacks) {
        const occ = chess.get(target);
        if (occ && occ.color === color) continue;
        squares += 1;
        if (CORE_CENTER.has(target)) coreControl += 1;
      }
    }
  }
  return { squares, coreControl };
}

function countDevelopedMinors(facts, color) {
  const homeRank = color === 'w' ? '1' : '8';
  return facts.pieces.filter((p) => p.color === color && ['n', 'b'].includes(p.type) && p.square[1] !== homeRank).length;
}

function areRooksConnected(chess, facts, color) {
  const rooks = facts.pieces.filter((p) => p.color === color && p.type === 'r');
  if (rooks.length < 2) return false;
  const [a, b] = rooks;
  const ca = coordsOf(a.square);
  const cb = coordsOf(b.square);
  if (!ca || !cb) return false;
  if (ca[0] !== cb[0] && ca[1] !== cb[1]) return false;
  const df = Math.sign(cb[0] - ca[0]);
  const dr = Math.sign(cb[1] - ca[1]);
  let nf = ca[0] + df;
  let nr = ca[1] + dr;
  while (nf !== cb[0] || nr !== cb[1]) {
    if (chess.get(squareAt(nf, nr))) return false;
    nf += df;
    nr += dr;
  }
  return true;
}

function detectConnectedPassedPawns(facts, color) {
  const passed = (facts.passedPawns[color] || []).map((sq) => ({ sq, f: fileIndex(sq[0]), r: Number(sq[1]) }));
  if (passed.length < 2) return null;
  for (let i = 0; i < passed.length; i += 1) {
    for (let j = i + 1; j < passed.length; j += 1) {
      if (Math.abs(passed[i].f - passed[j].f) === 1 && Math.abs(passed[i].r - passed[j].r) <= 2) {
        return [passed[i].sq, passed[j].sq];
      }
    }
  }
  return null;
}

function detectPawnMajority(facts, color) {
  const enemy = oppositeColor(color);
  const ownPawns = pawnsByColor(facts, color);
  const oppPawns = pawnsByColor(facts, enemy);
  const ownQ = ownPawns.filter((p) => p.f <= 2).length;
  const oppQ = oppPawns.filter((p) => p.f <= 2).length;
  const ownK = ownPawns.filter((p) => p.f >= 5).length;
  const oppK = oppPawns.filter((p) => p.f >= 5).length;
  if (ownQ > oppQ && ownQ >= 2) return 'queenside';
  if (ownK > oppK && ownK >= 2) return 'kingside';
  return null;
}

function isKingCastled(kingSq, color) {
  if (!kingSq) return false;
  const rank = color === 'w' ? '1' : '8';
  return kingSq[1] === rank && ['a', 'b', 'c', 'g', 'h'].includes(kingSq[0]);
}

function kingWing(kingSq) {
  if (!kingSq) return 'center';
  if (['a', 'b', 'c'].includes(kingSq[0])) return 'queenside';
  if (['f', 'g', 'h'].includes(kingSq[0])) return 'kingside';
  return 'center';
}

function detectBatteryOnMove(chess, move) {
  if (!move || !['b', 'r', 'q'].includes(move.piece)) return null;
  const color = move.color;
  const c = coordsOf(move.to);
  if (!c) return null;
  const [f, r] = c;
  const dirs = move.piece === 'b'
    ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
    : move.piece === 'r'
      ? [[-1, 0], [1, 0], [0, -1], [0, 1]]
      : [[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]];

  for (const [df, dr] of dirs) {
    let nf = f + df;
    let nr = r + dr;
    while (nf >= 0 && nf <= 7 && nr >= 0 && nr <= 7) {
      const sq = squareAt(nf, nr);
      const occ = chess.get(sq);
      if (occ) {
        if (occ.color === color && occ.type !== 'p' && occ.type !== 'k') {
          const isDiag = df !== 0 && dr !== 0;
          const compatible = isDiag
            ? (['b', 'q'].includes(move.piece) && ['b', 'q'].includes(occ.type))
            : (['r', 'q'].includes(move.piece) && ['r', 'q'].includes(occ.type));
          if (compatible && (move.piece === 'q' || occ.type === 'q')) {
            return {
              kind: isDiag ? 'diagonal' : 'file',
              partner: `${PIECE_LABELS[occ.type]} on ${sq}`,
              line: isDiag ? 'diagonal' : (df === 0 ? `${move.to[0]}-file` : `${move.to[1]} rank`)
            };
          }
        }
        break;
      }
      nf += df;
      nr += dr;
    }
  }
  return null;
}

function detectRookBehindPasser(chess, facts, move) {
  if (!move || move.piece !== 'r') return null;
  const file = move.to[0];
  const rRank = Number(move.to[1]);
  const color = move.color;
  const enemy = oppositeColor(color);
  const allPassers = [
    ...(facts.passedPawns[color] || []).map((sq) => ({ sq, owner: color })),
    ...(facts.passedPawns[enemy] || []).map((sq) => ({ sq, owner: enemy }))
  ];
  for (const passer of allPassers) {
    if (passer.sq[0] !== file) continue;
    const pRank = Number(passer.sq[1]);
    const isBehind = passer.owner === 'w' ? rRank < pRank : rRank > pRank;
    if (!isBehind) continue;
    const step = pRank > rRank ? 1 : -1;
    let clear = true;
    for (let r = rRank + step; r !== pRank; r += step) {
      if (chess.get(`${file}${r}`)) { clear = false; break; }
    }
    if (clear) {
      return { square: passer.sq, friendly: passer.owner === color, file };
    }
  }
  return null;
}

function detectKingLuftCreated(chessBefore, chessAfter, move, factsBefore, factsAfter) {
  if (!move || move.piece !== 'p') return false;
  const color = move.color;
  const kingSq = factsAfter.king[color]?.square;
  if (!isKingCastled(kingSq, color)) return false;
  const fromC = coordsOf(move.from);
  const toC = coordsOf(move.to);
  const kingC = coordsOf(kingSq);
  if (!fromC || !toC || !kingC) return false;
  if (Math.abs(fromC[0] - kingC[0]) > 1) return false;
  // Luft is a calm one-square pawn nudge (e.g. h3/g3/h6/g6), never f3/f6 or a two-square thrust like g4/h4.
  if (Math.abs(toC[1] - fromC[1]) !== 1) return false;
  if (move.from[0] === 'f') return false;
  const shieldBefore = factsBefore.king[color]?.pawnShield ?? 0;
  const escapesBefore = factsBefore.king[color]?.safeEscapeSquares ?? 0;
  const escapesAfter = factsAfter.king[color]?.safeEscapeSquares ?? 0;
  return shieldBefore >= 2 && escapesAfter > escapesBefore && escapesBefore <= 1;
}

function detectKingOpposition(factsAfter, color) {
  const enemy = oppositeColor(color);
  const myK = factsAfter.king[color]?.square;
  const opK = factsAfter.king[enemy]?.square;
  if (!myK || !opK) return false;
  const a = coordsOf(myK);
  const b = coordsOf(opK);
  if (!a || !b) return false;
  const df = Math.abs(a[0] - b[0]);
  const dr = Math.abs(a[1] - b[1]);
  return (df === 0 && dr === 2) || (dr === 0 && df === 2);
}

function detectTargetsWeakPawn(chessAfter, factsAfter, move) {
  if (!move) return null;
  const color = move.color;
  const enemy = oppositeColor(color);
  const movedPiece = chessAfter.get(move.to);
  if (!movedPiece || movedPiece.type === 'k') return null;
  const weakFiles = new Set([
    ...(factsAfter.isolatedPawns[enemy] || []),
    ...(factsAfter.doubledPawns[enemy] || [])
  ]);
  if (!weakFiles.size) return null;
  const attacked = attackedSquaresFrom(chessAfter, move.to, movedPiece);
  for (const sq of attacked) {
    const occ = chessAfter.get(sq);
    if (!occ || occ.color !== enemy || occ.type !== 'p') continue;
    if (weakFiles.has(sq[0])) {
      const kind = (factsAfter.isolatedPawns[enemy] || []).includes(sq[0]) ? 'isolated' : 'doubled';
      return { square: sq, file: sq[0], kind };
    }
  }
  return null;
}

function detectBadBishopTrade(chessBefore, move) {
  if (!move || move.piece !== 'b' || !move.captured) return false;
  const color = move.color;
  const bCoords = coordsOf(move.from);
  if (!bCoords) return false;
  const bColor = (bCoords[0] + bCoords[1]) % 2;
  let sameColorOwnPawns = 0;
  for (let r = 0; r < 8; r += 1) {
    for (let f = 0; f < 8; f += 1) {
      const p = chessBefore.get(squareAt(f, r));
      if (p && p.color === color && p.type === 'p' && (f + r) % 2 === bColor) {
        sameColorOwnPawns += 1;
      }
    }
  }
  return sameColorOwnPawns >= 4 && ['n', 'b'].includes(move.captured);
}

function detectBlocksOpenFile(chessBefore, chessAfter, move, factsBefore) {
  if (!move || !['n', 'b', 'p'].includes(move.piece)) return null;
  const file = move.to[0];
  if (!factsBefore.openFiles.includes(file)) return null;
  const enemy = oppositeColor(move.color);
  // Check whether an enemy rook or queen sits on the same file
  for (let r = 1; r <= 8; r += 1) {
    const occ = chessAfter.get(`${file}${r}`);
    if (occ && occ.color === enemy && ['r', 'q'].includes(occ.type)) {
      const defenders = getAttackers(chessAfter, move.to, move.color);
      if (defenders.length > 0 || move.piece === 'p') {
        return { file, piece: PIECE_LABELS[occ.type] };
      }
    }
  }
  return null;
}

function formatPawnDelta(cpDelta) {
  const pawns = (Math.abs(cpDelta) / 100).toFixed(1);
  return `${pawns} ${pawns === '1.0' ? 'pawn' : 'pawns'}`;
}

const MATE_PROXY_FLOOR = 9000;

export function classifyEvalShift({ beforeCp = null, afterCp = null, type = '' } = {}) {
  if (!Number.isFinite(beforeCp) || !Number.isFinite(afterCp)) return null;
  const drop = beforeCp - afterCp;
  const gain = afterCp - beforeCp;
  const beforeMateWin = beforeCp >= MATE_PROXY_FLOOR;
  const afterMateWin = afterCp >= MATE_PROXY_FLOOR;
  const beforeMateLoss = beforeCp <= -MATE_PROXY_FLOOR;
  const afterMateLoss = afterCp <= -MATE_PROXY_FLOOR;
  if (beforeMateWin && afterMateWin) return { code: 'keep-mate', label: 'keeps a forced checkmate', drop, gain };
  if (beforeMateWin && !afterMateWin) {
    if (afterCp >= 250) return { code: 'mate-to-winning', label: 'gives up a forced checkmate but stays ahead', drop, gain };
    if (afterCp <= -150) return { code: 'winning-to-lost', label: 'flips a forced win into a lost game', drop, gain };
    return { code: 'winning-to-equal', label: 'gives up a forced checkmate', drop, gain };
  }
  if (!beforeMateWin && afterMateWin) return { code: 'found-mate', label: 'finds a forced checkmate', drop, gain };
  if (beforeMateLoss && !afterMateLoss) {
    if (afterCp >= -50) return { code: 'saved-game', label: 'escapes a forced checkmate back to balance', drop, gain };
    if (afterCp <= -150) return { code: 'mate-to-losing', label: 'escapes the forced checkmate but remains under pressure', drop, gain };
    return { code: 'saved-game', label: 'escapes a forced checkmate', drop, gain };
  }
  if (!beforeMateLoss && afterMateLoss) return { code: 'allows-mate', label: 'walks into a forced checkmate', drop, gain };
  if (beforeCp >= 250 && afterCp >= 250) return { code: 'stay-winning', label: 'keeps a winning edge', drop, gain };
  if (beforeCp >= 250 && Math.abs(afterCp) < 100) return { code: 'winning-to-equal', label: 'gives back a winning advantage', drop, gain };
  if (beforeCp >= 250 && afterCp <= -150) return { code: 'winning-to-lost', label: 'flips a winning game into a lost one', drop, gain };
  if (beforeCp >= 80 && Math.abs(afterCp) < 60) return { code: 'edge-to-equal', label: 'lets a steady edge fade to equal', drop, gain };
  if (Math.abs(beforeCp) < 80 && afterCp >= 150) return { code: 'equal-to-winning', label: 'turns an equal game firmly in your favor', drop, gain };
  if (Math.abs(beforeCp) < 80 && afterCp <= -150) return { code: 'equal-to-losing', label: 'tips a balanced position against you', drop, gain };
  if (beforeCp <= -150 && afterCp >= -50) return { code: 'saved-game', label: 'drags a tough position back toward equality', drop, gain };
  if (beforeCp <= -250 && afterCp <= -250 && type === 'best') return { code: 'best-defense', label: 'puts up the toughest resistance available', drop, gain };
  if (drop >= 1500) return { code: 'eval-drop', label: 'drops a decisive advantage', drop, gain };
  if (gain >= 1500) return { code: 'eval-gain', label: 'gains a decisive advantage', drop, gain };
  if (drop >= 100) return { code: 'eval-drop', label: `drops ${formatPawnDelta(drop)}`, drop, gain };
  if (gain >= 100) return { code: 'eval-gain', label: `gains ${formatPawnDelta(gain)}`, drop, gain };
  return { code: 'steady', label: 'keeps the balance steady', drop, gain };
}

/**
 * Evaluates a single position's structural and positional facts.
 */
export function evaluatePositionSnapshot(fen) {
  let chess;
  try {
    chess = new Chess(String(fen || ''));
  } catch (_error) {
    return null;
  }
  const facts = computeBoardFacts(chess.fen());
  if (!facts) return null;
  const { phase, phaseScore } = computeGamePhase(facts);
  return {
    facts,
    phase,
    phaseScore,
    oppositeColoredBishops: isOppositeColoredBishops(facts),
    mobility: {
      w: computeMobility(chess, 'w'),
      b: computeMobility(chess, 'b')
    },
    space: {
      w: countSpaceControl(chess, 'w'),
      b: countSpaceControl(chess, 'b')
    },
    developed: {
      w: countDevelopedMinors(facts, 'w'),
      b: countDevelopedMinors(facts, 'b')
    },
    connectedRooks: {
      w: areRooksConnected(chess, facts, 'w'),
      b: areRooksConnected(chess, facts, 'b')
    },
    connectedPassed: {
      w: detectConnectedPassedPawns(facts, 'w'),
      b: detectConnectedPassedPawns(facts, 'b')
    },
    pawnMajority: {
      w: detectPawnMajority(facts, 'w'),
      b: detectPawnMajority(facts, 'b')
    }
  };
}

/**
 * Compares the real board state before and after a move to surface exact,
 * verifiable positional signals for deterministic coach commentary.
 */
export function comparePositions({
  chessBefore = null,
  chessAfter = null,
  move = null,
  beforeCp = null,
  afterCp = null,
  type = '',
  ply = 0,
  records = [],
  index = -1,
  bestUci = '',
  replyMove = null,
  mateBefore = null
} = {}) {
  if (!chessBefore || !chessAfter || !move) {
    return {
      phase: 'middlegame',
      evalShift: classifyEvalShift({ beforeCp, afterCp, type }),
      materialDelta: 0,
      mobilityDelta: 0,
      spaceDelta: 0,
      shieldDelta: 0,
      signals: {},
      summaryNotes: []
    };
  }

  const color = move.color === 'b' ? 'b' : 'w';
  const enemy = oppositeColor(color);
  const factsBefore = computeBoardFacts(chessBefore.fen());
  const factsAfter = computeBoardFacts(chessAfter.fen());
  if (!factsBefore || !factsAfter) {
    return {
      phase: 'middlegame',
      evalShift: classifyEvalShift({ beforeCp, afterCp, type }),
      materialDelta: 0,
      mobilityDelta: 0,
      spaceDelta: 0,
      shieldDelta: 0,
      signals: {},
      summaryNotes: []
    };
  }

  const { phase, phaseScore } = computeGamePhase(factsAfter);
  const sign = color === 'w' ? 1 : -1;
  const matBefore = factsBefore.material.diffWhite * sign;
  const matAfter = factsAfter.material.diffWhite * sign;
  const materialDelta = matAfter - matBefore;

  const mobBefore = computeMobility(chessBefore, color);
  const mobAfter = computeMobility(chessAfter, color);
  const mobilityDelta = mobAfter.squares - mobBefore.squares;
  const coreControlDelta = mobAfter.coreControl - mobBefore.coreControl;

  const spaceBefore = countSpaceControl(chessBefore, color);
  const spaceAfter = countSpaceControl(chessAfter, color);
  const spaceDelta = spaceAfter - spaceBefore;

  const shieldBefore = factsBefore.king[color]?.pawnShield ?? 0;
  const shieldAfter = factsAfter.king[color]?.pawnShield ?? 0;
  const shieldDelta = shieldAfter - shieldBefore;
  const enemyShieldBefore = factsBefore.king[enemy]?.pawnShield ?? 0;
  const enemyShieldAfter = factsAfter.king[enemy]?.pawnShield ?? 0;

  const myKingBefore = factsBefore.king[color]?.square;
  const myKingAfter = factsAfter.king[color]?.square;
  const enemyKingSq = factsAfter.king[enemy]?.square;

  const evalShift = classifyEvalShift({ beforeCp, afterCp, type });
  const moveNumber = Number(factsAfter.moveNumber) || Math.ceil((Number(ply) || 0) / 2) || 1;
  const devBefore = countDevelopedMinors(factsBefore, color);
  const devAfter = countDevelopedMinors(factsAfter, color);

  // Positional signal detections
  const bishopPairGained = !factsBefore.bishopPair[color] && factsAfter.bishopPair[color];
  const bishopPairLost = factsBefore.bishopPair[color] && !factsAfter.bishopPair[color];

  const knightOutpost = move.piece === 'n' && isOutpostSquare(chessAfter, factsAfter, move.to, color)
    ? { square: move.to }
    : null;

  const isRimFile = move.to && (move.to[0] === 'a' || move.to[0] === 'h');
  const knightOnRim = Boolean(move.piece === 'n' && isRimFile && !knightOutpost && !move.captured && !chessAfter.isCheck());

  const rookOpenFile = move.piece === 'r' && move.from && move.to && factsAfter.openFiles.includes(move.to[0]) && move.from[0] !== move.to[0]
    ? { file: move.to[0] }
    : null;

  const rookHalfOpenFile = move.piece === 'r'
    && move.from && move.to
    && !rookOpenFile
    && (factsAfter.halfOpenFiles[color] || []).includes(move.to[0])
    && move.from[0] !== move.to[0]
    ? { file: move.to[0] }
    : null;

  const connectedBefore = areRooksConnected(chessBefore, factsBefore, color);
  const connectedAfter = areRooksConnected(chessAfter, factsAfter, color);
  const connectedRooks = !connectedBefore && connectedAfter;

  const fianchetto = Boolean(
    move.piece === 'b'
    && FIANCHETTO_SQUARES[color].has(move.to)
    && move.from[1] === (color === 'w' ? '1' : '8')
  );

  const passersBefore = factsBefore.passedPawns[color] || [];
  const passersAfter = factsAfter.passedPawns[color] || [];
  const createsPassedPawn = passersAfter.length > passersBefore.length
    ? { square: passersAfter.find((sq) => !passersBefore.includes(sq)) || passersAfter[0] }
    : null;
  const connectedPassedPawns = detectConnectedPassedPawns(factsAfter, color);
  const rookBehindPasser = detectRookBehindPasser(chessAfter, factsAfter, move);

  const enemyPassersBefore = factsBefore.passedPawns[enemy] || [];
  const enemyPassersAfter = factsAfter.passedPawns[enemy] || [];
  const allowsPassedPawn = enemyPassersAfter.length > enemyPassersBefore.length
    ? { square: enemyPassersAfter.find((sq) => !enemyPassersBefore.includes(sq)) || enemyPassersAfter[0] }
    : null;

  const doubledBefore = factsBefore.doubledPawns[color] || [];
  const doubledAfter = factsAfter.doubledPawns[color] || [];
  const doublesOwnPawns = doubledAfter.length > doubledBefore.length
    ? { file: doubledAfter.find((f) => !doubledBefore.includes(f)) || doubledAfter[0] }
    : null;
  const repairsDoubledPawns = doubledAfter.length < doubledBefore.length
    ? { file: doubledBefore.find((f) => !doubledAfter.includes(f)) || doubledBefore[0] }
    : null;

  const isolatedBefore = factsBefore.isolatedPawns[color] || [];
  const isolatedAfter = factsAfter.isolatedPawns[color] || [];
  const isolatesOwnPawn = isolatedAfter.length > isolatedBefore.length
    ? { file: isolatedAfter.find((f) => !isolatedBefore.includes(f)) || isolatedAfter[0] }
    : null;

  const targetsWeakPawn = detectTargetsWeakPawn(chessAfter, factsAfter, move);

  const kingLuft = detectKingLuftCreated(chessBefore, chessAfter, move, factsBefore, factsAfter);
  const damagesKingShield = Boolean(
    !kingLuft
    && isKingCastled(myKingAfter, color)
    && shieldDelta < 0
    && (factsBefore.king[color]?.pawnShield ?? 0) >= 2
    && !move.captured
    && move.piece === 'p'
  );

  const kingStuckCenter = Boolean(
    phase !== 'endgame'
    && moveNumber >= 9
    && !isKingCastled(myKingAfter, color)
    && kingWing(myKingAfter) === 'center'
    && factsBefore.openFiles.some((f) => ['d', 'e', 'f'].includes(f))
  );

  const isDeveloping = Boolean(
    ['n', 'b'].includes(move.piece)
    && move.from[1] === (color === 'w' ? '1' : '8')
    && move.to[1] !== (color === 'w' ? '1' : '8')
  );
  const openingDevelopment = Boolean(phase === 'opening' && isDeveloping && devAfter > devBefore);

  // Repeat move in opening (moving the same piece twice before 3 minor pieces are out)
  let openingRepeatMove = false;
  if (phase === 'opening' && moveNumber <= 9 && !move.captured && Array.isArray(records) && index >= 2) {
    const prevOwn = records.slice(0, index).filter((r) => r && r.color === color);
    if (prevOwn.some((r) => r.uci && r.uci.slice(2, 4) === move.from) && devBefore < 3 && !move.flags.includes('k') && !move.flags.includes('q')) {
      openingRepeatMove = true;
    }
  }

  const earlyQueenWarning = Boolean(
    phase === 'opening'
    && move.piece === 'q'
    && moveNumber <= 7
    && devBefore < 2
    && !move.captured
  );

  const centralBreak = Boolean(
    move.piece === 'p'
    && ['c', 'd', 'e', 'f'].includes(move.to[0])
    && (factsAfter.openFiles.length > factsBefore.openFiles.length || Boolean(move.captured))
    && factsAfter.pieces.some((p) => p.color === enemy && p.type === 'p' && Math.abs(fileIndex(p.square[0]) - fileIndex(move.to[0])) === 1)
  );

  const centralizesPiece = Boolean(
    !isDeveloping
    && !move.captured
    && ['n', 'b', 'q', 'r'].includes(move.piece)
    && CORE_CENTER.has(move.to)
    && !CORE_CENTER.has(move.from)
  );

  const passiveRetreat = Boolean(
    ['n', 'b', 'q', 'r'].includes(move.piece)
    && !move.captured
    && (color === 'w' ? Number(move.to[1]) < Number(move.from[1]) : Number(move.to[1]) > Number(move.from[1]))
    && Number(move.to[1]) === (color === 'w' ? 1 : 8)
    && mobilityDelta <= -2
  );

  const spaceExpansion = Boolean(
    move.piece === 'p'
    && !damagesKingShield
    && !doublesOwnPawns
    && !isolatesOwnPawn
    && spaceDelta >= 2
    && EXTENDED_CENTER.has(move.to)
  );

  const mobilityBoost = mobilityDelta >= 4 && !move.captured;

  const pawnStorm = Boolean(
    phase !== 'endgame'
    && move.piece === 'p'
    && isKingCastled(enemyKingSq, enemy)
    && Math.abs(fileIndex(move.to[0]) - fileIndex(enemyKingSq[0])) <= 1
    && (color === 'w' ? Number(move.to[1]) >= 4 : Number(move.to[1]) <= 5)
    && (!isKingCastled(myKingAfter, color) || kingWing(myKingAfter) !== kingWing(enemyKingSq))
  );

  const attackingKingFile = Boolean(
    ['r', 'q'].includes(move.piece)
    && enemyKingSq
    && Math.abs(fileIndex(move.to[0]) - fileIndex(enemyKingSq[0])) <= 1
    && (factsAfter.openFiles.includes(move.to[0]) || (factsAfter.halfOpenFiles[color] || []).includes(move.to[0]) || enemyShieldAfter < enemyShieldBefore)
  );

  const oppositeBishopsEndgame = Boolean(phase === 'endgame' && isOppositeColoredBishops(factsAfter));
  const endgameSimplification = Boolean(
    phase !== 'opening'
    && move.captured
    && PIECE_VALUES[move.captured] >= 3
    && PIECE_VALUES[move.captured] === PIECE_VALUES[move.piece]
    && matAfter >= 2
    && (afterCp === null || afterCp >= 180)
  );
  const tradeMistakeBehind = Boolean(
    move.captured
    && PIECE_VALUES[move.captured] >= 3
    && PIECE_VALUES[move.captured] === PIECE_VALUES[move.piece]
    && matBefore <= -2
  );
  const endgameKingOpposition = Boolean(phase === 'endgame' && move.piece === 'k' && detectKingOpposition(factsAfter, color));
  const kingSafetyImproved = Boolean(
    move.piece === 'k'
    && !move.flags.includes('k')
    && !move.flags.includes('q')
    && (factsAfter.king[color]?.safeEscapeSquares ?? 0) > (factsBefore.king[color]?.safeEscapeSquares ?? 0)
    && chessBefore.inCheck()
  );

  const convertsMaterialEdge = Boolean(
    matAfter >= 3
    && (afterCp !== null && afterCp >= 280)
    && ['best', 'excellent', 'great'].includes(type)
  );

  const stalemateTrap = Boolean(
    chessAfter.isStalemate()
    && ((beforeCp !== null && beforeCp >= 250) || (Number.isFinite(mateBefore) && mateBefore > 0))
  );

  const isDrawAfter = Boolean(chessAfter.isDraw() && !chessAfter.isCheckmate());
  const drawByStalemate = Boolean(chessAfter.isStalemate());
  const drawByRepetition = Boolean(
    isDrawAfter && typeof chessAfter.isThreefoldRepetition === 'function' && chessAfter.isThreefoldRepetition()
  );
  const drawByInsufficientMaterial = Boolean(
    isDrawAfter && typeof chessAfter.isInsufficientMaterial === 'function' && chessAfter.isInsufficientMaterial()
  );
  const drawByFiftyMove = Boolean(
    isDrawAfter
    && !drawByStalemate
    && !drawByRepetition
    && !drawByInsufficientMaterial
    && typeof chessAfter.isDrawByFiftyMoves === 'function'
    && chessAfter.isDrawByFiftyMoves()
  );
  const drawOther = Boolean(
    isDrawAfter && !drawByStalemate && !drawByRepetition && !drawByInsufficientMaterial && !drawByFiftyMove
  );
  const drawType = drawByStalemate
    ? 'stalemate'
    : drawByRepetition
      ? 'repetition'
      : drawByInsufficientMaterial
        ? 'insufficient-material'
        : drawByFiftyMove
          ? 'fifty-move'
          : drawOther
            ? 'draw'
            : null;
  const allowsOutpost = Boolean(
    replyMove
    && replyMove.piece === 'n'
    && !replyMove.captured
    && isOutpostSquare(chessAfter, factsAfter, replyMove.to, enemy)
  );

  // Check if best move (which the player missed) would have created/pushed a passed pawn
  let missedPassedPawn = null;
  if (bestUci && bestUci.length >= 4 && bestUci.slice(0, 4) !== `${move.from}${move.to}`) {
    try {
      const sim = new Chess(chessBefore.fen());
      const bm = sim.move({ from: bestUci.slice(0, 2), to: bestUci.slice(2, 4), promotion: bestUci[4] || 'q' });
      if (bm && bm.piece === 'p') {
        const bf = computeBoardFacts(sim.fen());
        if (bf && (bf.passedPawns[color] || []).includes(bm.to) && !passersBefore.includes(bm.to)) {
          missedPassedPawn = { square: bm.to };
        }
      }
    } catch (_error) {
      missedPassedPawn = null;
    }
  }

  const badBishopTrade = detectBadBishopTrade(chessBefore, move);
  const blocksOpenFile = detectBlocksOpenFile(chessBefore, chessAfter, move, factsBefore);
  const batteryAlignment = detectBatteryOnMove(chessAfter, move);
  const pawnMajority = move.piece === 'p' ? detectPawnMajority(factsAfter, color) : null;
  const enemyChecksBefore = (() => {
    try {
      if (chessBefore.inCheck()) return 0;
      const parts = chessBefore.fen().split(' ');
      parts[1] = enemy;
      parts[3] = '-';
      const probe = new Chess(parts.join(' '));
      return probe.moves({ verbose: true }).filter((m) => m.san.includes('+') || m.san.includes('#')).length;
    } catch (_error) {
      return 0;
    }
  })();
  const enemyChecksAfter = (() => {
    try {
      return chessAfter.moves({ verbose: true }).filter((m) => m.san.includes('+') || m.san.includes('#')).length;
    } catch (_error) {
      return 0;
    }
  })();
  const prophylaxis = Boolean(
    !chessBefore.inCheck()
    && !move.captured
    && !chessAfter.isCheck()
    && ['best', 'great', 'only-move'].includes(type)
    && enemyChecksBefore >= 2
    && enemyChecksAfter < enemyChecksBefore
  );

  const signals = {
    bishopPairGained,
    bishopPairLost,
    knightOutpost,
    knightOnRim,
    rookOpenFile,
    rookHalfOpenFile,
    connectedRooks,
    fianchetto,
    createsPassedPawn,
    connectedPassedPawns,
    rookBehindPasser,
    allowsPassedPawn,
    missedPassedPawn,
    doublesOwnPawns,
    repairsDoubledPawns,
    isolatesOwnPawn,
    targetsWeakPawn,
    kingLuft,
    damagesKingShield,
    kingStuckCenter,
    openingDevelopment,
    openingRepeatMove,
    earlyQueenWarning,
    centralBreak,
    centralizesPiece,
    passiveRetreat,
    spaceExpansion,
    mobilityBoost,
    pawnStorm,
    attackingKingFile,
    oppositeBishopsEndgame,
    endgameSimplification,
    tradeMistakeBehind,
    endgameKingOpposition,
    kingSafetyImproved,
    convertsMaterialEdge,
    stalemateTrap,
    drawByRepetition,
    drawByStalemate,
    drawByInsufficientMaterial,
    drawByFiftyMove,
    drawOther,
    drawType,
    allowsOutpost,
    badBishopTrade,
    blocksOpenFile,
    batteryAlignment,
    pawnMajority,
    prophylaxis,
    givesCheck: chessAfter.isCheck(),
    coreControlDelta
  };

  // Build concise, board-verified positional notes suitable for appending to
  // coach follow-ups (strictly grounded in real counts and squares).
  const summaryNotes = [];
  if (bishopPairGained && factsAfter.bishopPair[color]) {
    summaryNotes.push('You now hold the bishop pair.');
  }
  if (createsPassedPawn) {
    summaryNotes.push(`Creates a passed pawn on ${createsPassedPawn.square}.`);
  }
  if (knightOutpost) {
    summaryNotes.push(`Lands a protected knight outpost on ${knightOutpost.square}.`);
  }
  if (rookOpenFile) {
    summaryNotes.push(`Claims the open ${rookOpenFile.file}-file.`);
  } else if (rookHalfOpenFile) {
    summaryNotes.push(`Lines up on the half-open ${rookHalfOpenFile.file}-file.`);
  }
  if (connectedRooks) {
    summaryNotes.push('Connects both rooks cleanly.');
  }
  if (damagesKingShield) {
    summaryNotes.push('Weakens the pawn shield around your king.');
  }
  if (doublesOwnPawns) {
    summaryNotes.push(`Doubles your pawns on the ${doublesOwnPawns.file}-file.`);
  }
  if (isolatesOwnPawn) {
    summaryNotes.push(`Leaves an isolated pawn on the ${isolatesOwnPawn.file}-file.`);
  }
  if (targetsWeakPawn) {
    summaryNotes.push(`Pressures the ${targetsWeakPawn.kind} pawn on ${targetsWeakPawn.square}.`);
  }
  if (mobilityDelta >= 4 && !move.captured) {
    summaryNotes.push('Opens up much freer piece activity.');
  } else if (spaceDelta >= 3 && !damagesKingShield) {
    summaryNotes.push('Expands your control of space in the opponent’s half.');
  }
  if (evalShift && ['winning-to-equal', 'winning-to-lost', 'equal-to-winning', 'saved-game', 'best-defense'].includes(evalShift.code)) {
    summaryNotes.push(`Overall shift: ${evalShift.label}.`);
  }

  return {
    phase,
    phaseScore,
    evalShift,
    materialBefore: matBefore,
    materialAfter: matAfter,
    materialDelta,
    mobilityDelta,
    spaceDelta,
    coreControlDelta,
    shieldDelta,
    factsBefore,
    factsAfter,
    signals,
    summaryNotes
  };
}

/**
 * Returns up to `maxSentences` concise positional sentences derived from a
 * `comparePositions()` report without repeating facts already in `existingText`.
 */
export function buildPositionalNote(report, existingText = '', maxSentences = 1) {
  if (!report || !Array.isArray(report.summaryNotes) || !report.summaryNotes.length) return '';
  const hay = String(existingText || '').toLowerCase();
  const picked = [];
  for (const note of report.summaryNotes) {
    const clean = String(note || '').trim();
    if (!clean) continue;
    const keyWords = clean.toLowerCase().split(/\s+/).filter((w) => w.length >= 5);
    const alreadyCovered = keyWords.length > 0 && keyWords.every((w) => hay.includes(w));
    if (alreadyCovered) continue;
    picked.push(clean);
    if (picked.length >= maxSentences) break;
  }
  return picked.join(' ');
}
