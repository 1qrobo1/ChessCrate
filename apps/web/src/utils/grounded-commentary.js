import { Chess } from 'chess.js';
import { cpToEvalSymbol, extractForcingMoves, flipFenTurn, formatEvalScore } from './drill-engines.js';

// Grounded, deterministic chess commentary. Every statement emitted by this
// module is derived from the real board (chess.js) or an explicit Stockfish 19
// evaluation passed in by the caller. No static positional claims live here.

const PIECE_VALUES = Object.freeze({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 });
const PIECE_NAMES = Object.freeze({ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' });
const FILES = Object.freeze(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
const PHASE_TAGS = new Set(['opening', 'middlegame', 'endgame']);
const TACTICAL_THEMES = Object.freeze({
  fork: 'fork',
  pin: 'pin',
  skewer: 'skewer',
  discoveredAttack: 'discovered attack',
  doubleCheck: 'double check',
  sacrifice: 'sacrifice',
  deflection: 'deflection',
  attraction: 'attraction',
  clearance: 'clearance',
  interference: 'interference',
  hangingPiece: 'hanging piece',
  trappedPiece: 'trapped piece',
  promotion: 'promotion',
  backRankMate: 'back-rank mate',
  smotheredMate: 'smothered mate',
  quietMove: 'quiet move',
  defensiveMove: 'defensive move',
  zugzwang: 'zugzwang',
  capturingDefender: 'removing the defender',
  mateIn1: 'mate in 1',
  mateIn2: 'mate in 2',
  mateIn3: 'mate in 3',
  mateIn4: 'mate in 4'
});

export function sideName(color) {
  return color === 'b' ? 'Black' : 'White';
}

export function oppositeColor(color) {
  return color === 'b' ? 'w' : 'b';
}

export function isValidFen(fen) {
  try {
    new Chess(String(fen || ''));
    return true;
  } catch (_error) {
    return false;
  }
}

function fileIndex(file) {
  return FILES.indexOf(file);
}

function kingEscapeSquares(chess, color, kingSquare) {
  if (!kingSquare) return 0;
  const enemy = oppositeColor(color);
  const file = fileIndex(kingSquare[0]);
  const rank = Number(kingSquare[1]);
  let safe = 0;
  for (let df = -1; df <= 1; df += 1) {
    for (let dr = -1; dr <= 1; dr += 1) {
      if (df === 0 && dr === 0) continue;
      const f = file + df;
      const r = rank + dr;
      if (f < 0 || f > 7 || r < 1 || r > 8) continue;
      const square = `${FILES[f]}${r}`;
      const occupant = chess.get(square);
      if (occupant && occupant.color === color) continue;
      let attacked = false;
      try { attacked = chess.isAttacked(square, enemy); } catch (_error) { attacked = false; }
      if (!attacked) safe += 1;
    }
  }
  return safe;
}

export function computeBoardFacts(fen) {
  let chess;
  try {
    chess = new Chess(String(fen || ''));
  } catch (_error) {
    return null;
  }
  const pieces = [];
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell) continue;
      pieces.push({ square: cell.square, type: cell.type, color: cell.color });
    }
  }
  const counts = { w: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0, k: 0 } };
  const pawns = { w: [], b: [] };
  const material = { w: 0, b: 0 };
  for (const piece of pieces) {
    counts[piece.color][piece.type] += 1;
    if (piece.type !== 'k') material[piece.color] += PIECE_VALUES[piece.type] || 0;
    if (piece.type === 'p') {
      pawns[piece.color].push({
        square: piece.square,
        file: piece.square[0],
        rank: Number(piece.square[1])
      });
    }
  }
  const hasPawnOnFile = (color, file) => pawns[color].some((p) => p.file === file);
  const passedPawns = { w: [], b: [] };
  for (const color of ['w', 'b']) {
    const enemy = oppositeColor(color);
    for (const pawn of pawns[color]) {
      const f = fileIndex(pawn.file);
      const blocked = pawns[enemy].some((ep) => {
        if (Math.abs(fileIndex(ep.file) - f) > 1) return false;
        return color === 'w' ? ep.rank > pawn.rank : ep.rank < pawn.rank;
      });
      if (!blocked) passedPawns[color].push(pawn.square);
    }
  }
  const doubledPawns = { w: [], b: [] };
  const isolatedPawns = { w: [], b: [] };
  for (const color of ['w', 'b']) {
    for (let f = 0; f < 8; f += 1) {
      const file = FILES[f];
      const count = pawns[color].filter((p) => p.file === file).length;
      if (count >= 2) doubledPawns[color].push(file);
      if (count > 0) {
        const adjacent = [f - 1, f + 1].filter((idx) => idx >= 0 && idx < 8).map((idx) => FILES[idx]);
        if (!adjacent.some((adj) => hasPawnOnFile(color, adj))) isolatedPawns[color].push(file);
      }
    }
  }
  const openFiles = FILES.filter((file) => !hasPawnOnFile('w', file) && !hasPawnOnFile('b', file));
  const halfOpenFiles = {
    w: FILES.filter((file) => !hasPawnOnFile('w', file) && hasPawnOnFile('b', file)),
    b: FILES.filter((file) => !hasPawnOnFile('b', file) && hasPawnOnFile('w', file))
  };
  const hanging = { w: [], b: [] };
  for (const piece of pieces) {
    if (piece.type === 'k' || piece.type === 'p') continue;
    const enemy = oppositeColor(piece.color);
    let attacked = false;
    let defended = false;
    try {
      attacked = chess.isAttacked(piece.square, enemy);
      defended = chess.isAttacked(piece.square, piece.color);
    } catch (_error) {
      attacked = false;
      defended = false;
    }
    if (attacked && !defended) {
      hanging[piece.color].push({ square: piece.square, type: piece.type, value: PIECE_VALUES[piece.type] || 0 });
    }
  }
  for (const color of ['w', 'b']) hanging[color].sort((a, b) => b.value - a.value);
  const king = {};
  for (const color of ['w', 'b']) {
    const kingPiece = pieces.find((piece) => piece.type === 'k' && piece.color === color);
    const square = kingPiece?.square || null;
    let pawnShield = 0;
    if (square) {
      const f = fileIndex(square[0]);
      const r = Number(square[1]);
      const shieldRank = color === 'w' ? r + 1 : r - 1;
      for (let df = -1; df <= 1; df += 1) {
        const file = FILES[f + df];
        if (!file || shieldRank < 1 || shieldRank > 8) continue;
        const piece = chess.get(`${file}${shieldRank}`);
        if (piece && piece.color === color && piece.type === 'p') pawnShield += 1;
      }
    }
    king[color] = {
      square,
      pawnShield,
      safeEscapeSquares: kingEscapeSquares(chess, color, square)
    };
  }
  let legalMoves = [];
  try { legalMoves = chess.moves({ verbose: true }); } catch (_error) { legalMoves = []; }
  const checks = legalMoves.filter((m) => String(m.san || '').includes('+') || String(m.san || '').includes('#')).length;
  const captures = legalMoves.filter((m) => Boolean(m.captured)).length;
  const quietMoves = legalMoves.length - checks - captures;
  const bishopSquareColors = (color) => {
    const colors = new Set();
    for (const p of pieces) {
      if (p.color === color && p.type === 'b') {
        colors.add((fileIndex(p.square[0]) + Number(p.square[1]) - 1) % 2);
      }
    }
    return colors.size;
  };
  const bishopPair = {
    w: bishopSquareColors('w') === 2 && bishopSquareColors('b') < 2,
    b: bishopSquareColors('b') === 2 && bishopSquareColors('w') < 2
  };
  let inCheck = false;
  let isCheckmate = false;
  let isStalemate = false;
  let isDraw = false;
  let isGameOver = false;
  try {
    inCheck = chess.inCheck();
    isCheckmate = chess.isCheckmate();
    isStalemate = chess.isStalemate();
    isDraw = chess.isDraw();
    isGameOver = chess.isGameOver();
  } catch (_error) { /* keep defaults */ }
  const diffWhite = material.w - material.b;
  return {
    fen: chess.fen(),
    turn: chess.turn(),
    moveNumber: Number(String(fen || '').split(/\s+/)[5]) || 1,
    pieces,
    counts,
    material: { w: material.w, b: material.b, diffWhite, unequal: diffWhite !== 0 },
    bishops: { w: counts.w.b, b: counts.b.b },
    bishopPair,
    passedPawns,
    doubledPawns,
    isolatedPawns,
    openFiles,
    halfOpenFiles,
    hanging,
    king,
    checks,
    captures,
    quietMoves,
    legalMovesCount: legalMoves.length,
    inCheck,
    isCheckmate,
    isStalemate,
    isDraw,
    isGameOver
  };
}

function describeCreditedSide(text, fallbackColor) {
  if (/\bWhite\b/.test(text)) return 'w';
  if (/\bBlack\b/.test(text)) return 'b';
  if (/\byour\b|\byou\b|\byour\s+opponent/i.test(text) && fallbackColor) return fallbackColor;
  return null;
}

// Pre-submission hints must not state who is winning or leak the answer.
export function describePreSubmissionChecks(fen, { playerColor = null } = {}) {
  const facts = computeBoardFacts(fen);
  if (!facts) return ['Check material balance, king safety, hanging pieces and open files.'];
  const checks = [];
  checks.push(facts.material.unequal
    ? 'Count the material on both sides — the totals are not level.'
    : 'Count the material on both sides.');
  checks.push(`Check king safety: White has ${facts.king.w.pawnShield} pawn${facts.king.w.pawnShield === 1 ? '' : 's'} shielding the king, Black has ${facts.king.b.pawnShield}.`);
  if (facts.openFiles.length) {
    checks.push(`Check open files: the ${facts.openFiles.join(', ')}-file${facts.openFiles.length === 1 ? ' is' : 's are'} open.`);
  }
  checks.push(`Check for undefended pieces on the board.`);
  checks.push(`Scan forcing moves: ${facts.checks} check${facts.checks === 1 ? '' : 's'} and ${facts.captures} capture${facts.captures === 1 ? '' : 's'} are available.`);
  return checks.slice(0, 4);
}

export function formatPvSan(fen, pvUci = []) {
  const out = [];
  if (!isValidFen(fen)) return out;
  const chess = new Chess(fen);
  for (const raw of Array.isArray(pvUci) ? pvUci : []) {
    const uci = String(raw || '').toLowerCase();
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) break;
    let move;
    try {
      move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), ...(uci[4] ? { promotion: uci[4] } : {}) });
    } catch (_error) {
      move = null;
    }
    if (!move) break;
    out.push(move.san);
  }
  return out;
}

export function formatThemes(themes = [], limit = 3) {
  const seen = new Set();
  for (const raw of Array.isArray(themes) ? themes : []) {
    const key = String(raw || '');
    const label = TACTICAL_THEMES[key];
    if (label && !seen.has(label)) seen.add(label);
    if (seen.size >= limit) break;
  }
  return [...seen];
}

function joinFacts(sentences) {
  const unique = [];
  for (const sentence of sentences) {
    const clean = String(sentence || '').replace(/\s+/g, ' ').trim();
    if (clean && !unique.includes(clean)) unique.push(clean);
  }
  return unique;
}

export function buildGroundedCommentary({
  fenBefore = '',
  fenAfter = '',
  move = null,
  evalBefore = null,
  evalAfter = null,
  mate = null,
  playerColor = null,
  themes = []
} = {}) {
  const before = fenBefore ? computeBoardFacts(fenBefore) : null;
  const after = fenAfter ? computeBoardFacts(fenAfter) : (before ? computeBoardFacts(before.fen) : null);
  const moverColor = move?.color === 'b' || move?.color === 'w'
    ? move.color
    : (playerColor === 'b' || playerColor === 'w'
      ? playerColor
      : (after?.turn ? oppositeColor(after.turn) : 'w'));
  const san = String(move?.san || '').trim();
  const headlineParts = [];
  const detailParts = [];

  if (after?.isCheckmate) {
    headlineParts.push(san ? `${san} is checkmate.` : 'The position is checkmate.');
  } else if (after?.inCheck) {
    headlineParts.push(san ? `${san} gives check.` : `${sideName(moverColor)} gives check.`);
  } else if (san) {
    headlineParts.push(`${san} is played.`);
  }
  if (move?.captured) {
    detailParts.push(`It captures the ${PIECE_NAMES[move.captured] || 'piece'} on ${move.to || 'its destination'}.`);
  }
  if (move?.promotion) {
    detailParts.push(`The pawn promotes to a ${PIECE_NAMES[move.promotion] || 'piece'}.`);
  }
  if (after) {
    if (after.material.diffWhite > 0) detailParts.push(`White leads by ${after.material.diffWhite} point${after.material.diffWhite === 1 ? '' : 's'} of material.`);
    else if (after.material.diffWhite < 0) detailParts.push(`Black leads by ${-after.material.diffWhite} point${after.material.diffWhite === -1 ? '' : 's'} of material.`);
    else detailParts.push('Material is level.');
    if (after.bishopPair[moverColor]) detailParts.push(`${sideName(moverColor)} has the bishop pair.`);
    const passed = after.passedPawns[moverColor] || [];
    if (passed.length) detailParts.push(`Passed pawn${passed.length === 1 ? '' : 's'} for ${sideName(moverColor)}: ${passed.join(', ')}.`);
    const doubled = after.doubledPawns[moverColor] || [];
    if (doubled.length) detailParts.push(`Doubled pawns for ${sideName(moverColor)} on the ${doubled.join(', ')} file${doubled.length === 1 ? '' : 's'}.`);
    const isolated = after.isolatedPawns[moverColor] || [];
    if (isolated.length) detailParts.push(`Isolated pawns for ${sideName(moverColor)} on the ${isolated.join(', ')} file${isolated.length === 1 ? '' : 's'}.`);
    if (after.openFiles.length) detailParts.push(`Open file${after.openFiles.length === 1 ? '' : 's'}: ${after.openFiles.join(', ')}.`);
  }
  if (mate !== null && mate !== undefined && Number.isFinite(Number(mate)) && Number(mate) !== 0) {
    const n = Number(mate);
    detailParts.push(`Stockfish 19 reports mate in ${Math.abs(n)} for ${n > 0 ? 'White' : 'Black'}.`);
  } else if (evalAfter !== null && evalAfter !== undefined && Number.isFinite(Number(evalAfter))) {
    detailParts.push(`Stockfish 19 evaluates the position at ${formatEvalScore(Number(evalAfter), null)} (${cpToEvalSymbol(Number(evalAfter), null)}).`);
  }
  const themeLabels = formatThemes(themes, 3);
  if (themeLabels.length) detailParts.push(`Lichess puzzle tags: ${themeLabels.join(', ')}.`);

  const headline = headlineParts[0] || `${sideName(moverColor)} to move.`;
  const detail = joinFacts(detailParts).slice(0, 4).join(' ');
  return {
    headline,
    detail: detail || 'Position updated on the board.',
    facts: { before, after }
  };
}

// Blindfold pre-submission hint: forcing-move counts only, never the move or square.
export function buildBlindfoldHint(exercise = {}) {
  let finalFen = '';
  if (exercise?.pgn) {
    try {
      const chess = new Chess();
      chess.loadPgn(String(exercise.pgn));
      finalFen = chess.fen();
    } catch (_error) {
      finalFen = '';
    }
  }
  const facts = finalFen ? computeBoardFacts(finalFen) : null;
  if (!facts) return 'Replay the PGN from the start, then look for the most forcing move.';
  const side = sideName(facts.turn);
  const bits = [];
  if (facts.inCheck) bits.push(`The ${side.toLowerCase()} king is in check.`);
  else bits.push(`${side} to move after the PGN moves.`);
  bits.push(`${facts.checks} checking move${facts.checks === 1 ? '' : 's'} and ${facts.captures} capture${facts.captures === 1 ? '' : 's'} are available from the final position.`);
  if (facts.material.unequal) bits.push('Material is uneven — count it before choosing.');
  return bits.join(' ');
}

// Prophylaxis pre-submission hints: check what the opponent could threaten.
export function buildProphylaxisHints(position = {}) {
  const fen = position?.fen;
  if (!isValidFen(fen)) return ['Scan the opponent’s checks, captures and threats before choosing your move.'];
  let forcing = [];
  try {
    forcing = extractForcingMoves(flipFenTurn(fen));
  } catch (_error) {
    forcing = [];
  }
  const checks = forcing.filter((m) => m.category === 'check').length;
  const captures = forcing.filter((m) => m.category === 'capture').length;
  const threats = forcing.filter((m) => m.category === 'threat').length;
  return [
    'Check what your opponent would threaten if they could move again.',
    `Scan their forcing replies: ${checks} checking move${checks === 1 ? '' : 's'}, ${captures} capture${captures === 1 ? '' : 's'}, ${threats} direct threat${threats === 1 ? '' : 's'}.`
  ];
}

export function buildEvalDrillHints(position = {}) {
  return describePreSubmissionChecks(position?.fen, { playerColor: position?.playerColor || null });
}

function hasAnyOutpost(facts, side = null) {
  if (!facts || !Array.isArray(facts.pieces)) return false;
  const sides = side ? [side] : ['w', 'b'];
  const pawnsByColor = { w: [], b: [] };
  for (const piece of facts.pieces) {
    if (piece.type === 'p') {
      pawnsByColor[piece.color].push({ f: fileIndex(piece.square[0]), r: Number(piece.square[1]) });
    }
  }
  for (const color of sides) {
    const enemy = oppositeColor(color);
    for (const piece of facts.pieces) {
      if (piece.color !== color || piece.type !== 'n') continue;
      const f = fileIndex(piece.square[0]);
      const r = Number(piece.square[1]);
      const inTerritory = color === 'w' ? (r >= 4 && r <= 6) : (r >= 3 && r <= 5);
      if (!inTerritory) continue;
      const pawnSupportRank = color === 'w' ? r - 1 : r + 1;
      const defendedByPawn = pawnsByColor[color].some(
        (p) => Math.abs(p.f - f) === 1 && p.r === pawnSupportRank
      );
      if (!defendedByPawn) continue;
      const kickableByEnemyPawn = pawnsByColor[enemy].some((ep) => (
        Math.abs(ep.f - f) === 1 && (color === 'w' ? ep.r > r : ep.r < r)
      ));
      if (!kickableByEnemyPawn) return true;
    }
  }
  return false;
}

// Rewrite unverified positional claims in free-form feedback so every emitted
// sentence matches the real board position(s). Returns the cleaned text.
export function sanitizeFeedbackClaims(text, { fenBefore = '', fenAfter = '', move = null } = {}) {
  let value = String(text || '');
  if (!value) return '';
  const after = fenAfter ? computeBoardFacts(fenAfter) : (fenBefore ? computeBoardFacts(fenBefore) : null);
  value = value.replace(/\bmating nets?\b/gi, (match) => (match.toLowerCase().endsWith('s') ? 'forced mates' : 'forced mate'));

  const moverColor = move?.color === 'w' || move?.color === 'b' ? move.color : null;

  if (after && /\bbishop pair\b/i.test(value)) {
    value = value.replace(/\b(?:the\s+)?bishop pair\b/gi, (match, offset, full) => {
      const windowText = full.slice(Math.max(0, offset - 28), offset + match.length + 24);
      const credited = describeCreditedSide(windowText, moverColor);
      if (credited && after.bishopPair[credited]) return match;
      if (!credited && after.bishopPair.w !== after.bishopPair.b) return match;
      return 'active bishops';
    });
  }

  if (after && /\bpassed pawns?\b/i.test(value)) {
    const movedSquarePassed = Boolean(
      move?.piece === 'p' && moverColor && move?.to && after.passedPawns[moverColor]?.includes(move.to)
    );
    if (!movedSquarePassed) {
      value = value.replace(/\bpassed pawns?\b/gi, (match, offset, full) => {
        const windowText = full.slice(Math.max(0, offset - 28), offset + match.length + 24);
        const credited = describeCreditedSide(windowText, moverColor);
        if (credited && (after.passedPawns[credited] || []).length > 0) return match;
        if (!credited) {
          const wHas = after.passedPawns.w.length > 0;
          const bHas = after.passedPawns.b.length > 0;
          if (wHas !== bHas) return match;
          if (!wHas && !bHas) return /s$/i.test(match) ? 'pawns' : 'pawn';
        }
        return /s$/i.test(match) ? 'pawns' : 'pawn';
      });
    }
  }

  if (after && /\bisolated pawns?\b/i.test(value)) {
    value = value.replace(/\bisolated pawns?\b/gi, (match, offset, full) => {
      const windowText = full.slice(Math.max(0, offset - 28), offset + match.length + 24);
      const credited = describeCreditedSide(windowText, moverColor);
      if (credited && (after.isolatedPawns[credited] || []).length > 0) return match;
      if (!credited && (after.isolatedPawns.w.length > 0 || after.isolatedPawns.b.length > 0)) return match;
      return /s$/i.test(match) ? 'pawns' : 'pawn';
    });
  }

  if (after && /\bdoubled pawns?\b/i.test(value)) {
    value = value.replace(/\bdoubled pawns?\b/gi, (match, offset, full) => {
      const windowText = full.slice(Math.max(0, offset - 28), offset + match.length + 24);
      const credited = describeCreditedSide(windowText, moverColor);
      if (credited && (after.doubledPawns[credited] || []).length > 0) return match;
      if (!credited && (after.doubledPawns.w.length > 0 || after.doubledPawns.b.length > 0)) return match;
      return /s$/i.test(match) ? 'pawns' : 'pawn';
    });
  }

  if (after && /\bopen ([a-h]-)?files?\b/i.test(value)) {
    value = value.replace(/\bopen (?:([a-h])-)?files?\b/gi, (match, fileLetter) => {
      if (fileLetter) {
        return after.openFiles.includes(fileLetter.toLowerCase()) ? match : `${fileLetter}-file`;
      }
      return after.openFiles.length > 0 ? match : (/s$/i.test(match) ? 'files' : 'file');
    });
  }

  if (after && /\boutposts?\b/i.test(value)) {
    value = value.replace(/\b(?:knight\s+)?outposts?\b/gi, (match, offset, full) => {
      const windowText = full.slice(Math.max(0, offset - 28), offset + match.length + 24);
      const credited = describeCreditedSide(windowText, moverColor);
      if (hasAnyOutpost(after, credited)) return match;
      return /s$/i.test(match) ? 'active squares' : 'active square';
    });
  }

  if (after && /\b(king shield|pawn shelter)\b/i.test(value)) {
    value = value.replace(/\b(solid|intact|strong|safe)\s+(king shield|pawn shelter)\b/gi, (match, _adj, noun, offset, full) => {
      const windowText = full.slice(Math.max(0, offset - 28), offset + match.length + 24);
      const credited = describeCreditedSide(windowText, moverColor);
      const side = credited || moverColor || after.turn;
      const shield = after.king?.[side]?.pawnShield ?? 0;
      if (shield >= 2) return match;
      return noun;
    });
  }

  return value.replace(/\s+/g, ' ').trim();
}

export { PHASE_TAGS };
