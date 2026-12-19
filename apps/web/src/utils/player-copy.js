import { Chess } from 'chess.js';

// Human-friendly, deterministic chess copy. Every number comes from a real
// Stockfish 19 evaluation or a chess.js replay of the line; raw engine units
// ("centipawns", "cp loss") never reach player-facing text.

const PIECE_NAMES = Object.freeze({ p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' });
const PIECE_VALUES = Object.freeze({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 });
const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

export function formatPawns(cp) {
  const value = Number(cp);
  if (!Number.isFinite(value)) return '0.0';
  return (Math.abs(value) / 100).toFixed(1);
}

export function formatSignedPawns(cp) {
  const value = Number(cp);
  if (!Number.isFinite(value)) return '0.0';
  const pawns = (value / 100).toFixed(1);
  return `${value > 0 ? '+' : ''}${pawns}`;
}

export function pawnUnit(cp) {
  return Math.abs(Number(cp)) === 100 ? 'pawn' : 'pawns';
}

export function classifyEvalDrop(dropCp) {
  const drop = Math.abs(Number(dropCp) || 0);
  if (drop >= 250) return 'blunder';
  if (drop >= 100) return 'mistake';
  return 'inaccuracy';
}

export function severityLabel(severity) {
  if (severity === 'blunder') return 'Blunder';
  if (severity === 'mistake') return 'Mistake';
  return 'Inaccuracy';
}

export function playerEvalFromWhite(cp, playerColor = 'w') {
  const value = Number(cp);
  if (!Number.isFinite(value)) return null;
  return playerColor === 'b' ? -value : value;
}

export function evalDropForPlayer({ beforeCp = null, afterCp = null, playerColor = 'w' } = {}) {
  const before = Number(beforeCp);
  const after = Number(afterCp);
  if (!Number.isFinite(before) || !Number.isFinite(after)) return null;
  const drop = playerColor === 'b' ? after - before : before - after;
  return Math.max(0, drop);
}

export function describeEvalDrop({ dropCp = null, beforeCp = null, afterCp = null, playerColor = 'w' } = {}) {
  const explicitDrop = Number(dropCp);
  const drop = Number.isFinite(explicitDrop) && explicitDrop > 0
    ? Math.abs(explicitDrop)
    : evalDropForPlayer({ beforeCp, afterCp, playerColor });
  if (drop !== null && drop > 0) {
    return `drops ${formatPawns(drop)} ${pawnUnit(drop)}`;
  }
  return 'gives up the advantage';
}

// Engine scores arrive as "+4.5" / "-5.5" (White-perspective, from analyzePosition)
// or "#M3" / "#M-3" / "+M3" / "-M3" for forced mates.
function parseScore(raw) {
  const text = String(raw ?? '').trim();
  if (!text) return null;
  const hashMate = text.match(/^#M(-?\d+)$/i);
  if (hashMate) {
    const n = Number(hashMate[1]);
    if (!Number.isFinite(n) || n === 0) return null;
    return { kind: 'mate', whiteScore: n };
  }
  const mate = text.match(/^([+-])?M(\d+)$/i);
  if (mate) {
    const n = Number(mate[2]);
    if (!Number.isFinite(n) || n === 0) return null;
    return { kind: 'mate', whiteScore: mate[1] === '-' ? -n : n };
  }
  const num = Number(text.replace(/^\+/, ''));
  if (!Number.isFinite(num)) return null;
  return { kind: 'pawns', whiteScore: num };
}

export function describeSafeMove({ san = '', safeEvalCp = null, playerColor = 'w', mate = null } = {}) {
  const move = String(san || '').trim();
  const prefix = move ? `${move} ` : '';
  const mateValue = Number(mate);
  if (mate !== null && mate !== undefined && Number.isFinite(mateValue) && mateValue !== 0) {
    const mateForPlayer = playerColor === 'b' ? -mateValue : mateValue;
    return mateForPlayer > 0
      ? `${prefix}keeps mate in ${mateForPlayer}`
      : `${prefix}keeps the position safe`;
  }
  const evalForPlayer = playerEvalFromWhite(safeEvalCp, playerColor);
  if (evalForPlayer === null) return `${prefix}keeps the position safe`;
  if (evalForPlayer >= 150) return `${prefix}keeps your ${formatSignedPawns(evalForPlayer)} edge`;
  if (evalForPlayer <= -150) return `${prefix}keeps the position at ${formatSignedPawns(evalForPlayer)}`;
  return `${prefix}keeps the position level`;
}

function materialFor(chess, color) {
  let total = 0;
  for (const row of chess.board()) {
    for (const piece of row) {
      if (!piece || piece.type === 'k') continue;
      const value = PIECE_VALUES[piece.type] || 0;
      total += piece.color === color ? value : -value;
    }
  }
  return total;
}

export function describeConsequence({
  fenBefore = '',
  playedUci = '',
  playedSan = '',
  pvUci = [],
  playerColor = 'w',
  dropCp = null,
  beforeCp = null,
  afterCp = null,
  score = null
} = {}) {
  const color = playerColor === 'b' ? 'b' : 'w';
  const opponent = color === 'b' ? 'w' : 'b';
  const uci = String(playedUci || '').toLowerCase();
  const pv = (Array.isArray(pvUci) ? pvUci : [])
    .map((move) => String(move || '').toLowerCase())
    .filter((move) => UCI_RE.test(move));
  const explicitDrop = Number(dropCp);
  const drop = Number.isFinite(explicitDrop) && explicitDrop > 0
    ? Math.abs(explicitDrop)
    : evalDropForPlayer({ beforeCp, afterCp, playerColor: color });
  const fallbackText = drop !== null && drop > 0
    ? `drops ${formatPawns(drop)} ${pawnUnit(drop)}`
    : 'gives up the advantage';
  let chess;
  try {
    chess = new Chess(String(fenBefore || ''));
  } catch (_error) {
    return { text: fallbackText, lineSan: [], materialLoss: 0, mateIn: null, captured: null };
  }
  const materialBefore = materialFor(chess, color);
  const lineSan = [];
  let played = null;
  if (UCI_RE.test(uci)) {
    try {
      played = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci[4] ? { promotion: uci[4] } : {})
      });
    } catch (_error) {
      played = null;
    }
  }
  if (!played) {
    return { text: fallbackText, lineSan: [], materialLoss: 0, mateIn: null, captured: null };
  }
  lineSan.push(played.san);
  const refutation = pv[0] === uci ? pv.slice(1) : pv;
  const capturedByOpponent = [];
  let wonMax = played.captured ? (PIECE_VALUES[played.captured] || 0) : 0;
  let plies = 0;
  let peakMaterialLoss = 0;
  for (const moveUci of refutation) {
    let move = null;
    try {
      move = chess.move({
        from: moveUci.slice(0, 2),
        to: moveUci.slice(2, 4),
        ...(moveUci[4] ? { promotion: moveUci[4] } : {})
      });
    } catch (_error) {
      move = null;
    }
    if (!move) break;
    lineSan.push(move.san);
    plies += 1;
    if (move.color === opponent && move.captured) {
      capturedByOpponent.push({ type: move.captured, value: PIECE_VALUES[move.captured] || 0, san: move.san });
    } else if (move.color === color && move.captured) {
      wonMax = Math.max(wonMax, PIECE_VALUES[move.captured] || 0);
    }
    peakMaterialLoss = Math.max(peakMaterialLoss, materialBefore - materialFor(chess, color));
    if (chess.isCheckmate()) break;
  }
  const materialAfter = materialFor(chess, color);
  const materialLoss = Math.max(0, materialBefore - materialAfter);
  const biggest = capturedByOpponent.sort((a, b) => b.value - a.value)[0] || null;
  if (chess.isCheckmate()) {
    const winner = chess.turn() === 'w' ? 'b' : 'w';
    const mateMoves = Math.max(1, Math.ceil(plies / 2));
    const text = winner === opponent ? `allows mate in ${mateMoves}` : `misses mate in ${mateMoves}`;
    return { text, lineSan, materialLoss, mateIn: mateMoves, captured: null };
  }
  const parsedScore = parseScore(score);
  if (parsedScore?.kind === 'mate') {
    const mateForPlayer = color === 'w' ? parsedScore.whiteScore : -parsedScore.whiteScore;
    const mateMoves = Math.abs(mateForPlayer);
    if (mateMoves > 0) {
      const text = mateForPlayer < 0 ? `allows mate in ${mateMoves}` : `misses mate in ${mateMoves}`;
      return { text, lineSan, materialLoss, mateIn: mateMoves, captured: null };
    }
  }
  const pawns = drop !== null && drop > 0 ? drop : (materialLoss > 0 ? materialLoss * 100 : null);
  const pawnText = pawns !== null ? `${formatPawns(pawns)} ${pawnUnit(pawns)}` : '';
  // Claim "loses a <piece>" only when the material is really gone: a net loss of a
  // minor piece or more, or a piece sac that the player never recaptured in kind.
  // An equal trade (e.g. knight for bishop) falls through to the pawn wording.
  const compensated = biggest ? wonMax >= biggest.value : true;
  const pieceLoss = Boolean(biggest) && biggest.value >= 2
    && (materialLoss >= 2 || (peakMaterialLoss >= 2 && materialLoss > 0 && !compensated));
  if (pieceLoss) {
    return {
      text: `loses a ${PIECE_NAMES[biggest.type]}${pawnText ? ` (drops ${pawnText})` : ''}`,
      lineSan,
      materialLoss,
      mateIn: null,
      captured: biggest
    };
  }
  if (pawnText) {
    const firstReply = lineSan[1] || '';
    const replyPhrase = firstReply && firstReply !== playedSan ? ` after ${firstReply}` : '';
    return {
      text: `drops ${pawnText}${replyPhrase}`,
      lineSan,
      materialLoss,
      mateIn: null,
      captured: biggest
    };
  }
  if (materialLoss > 0) {
    return {
      text: `loses ${formatPawns(materialLoss * 100)} ${pawnUnit(materialLoss * 100)} of material`,
      lineSan,
      materialLoss,
      mateIn: null,
      captured: biggest
    };
  }
  return { text: 'gives up the advantage', lineSan, materialLoss, mateIn: null, captured: null };
}

// `score` is a formatted engine evaluation. With `playerColor` it is
// White-perspective ("+4.5", "#M3", "#M-3" — the analyzePosition format);
// without it we keep the legacy side-to-move convention (positive favors the
// opponent, "+M3"). Returns '' when the score does not show a loss for the player.
export function describeEngineScoreForPlayer(score, playerColor = null) {
  const parsed = parseScore(score);
  if (!parsed) return '';
  const whitePerspective = playerColor === 'w' || playerColor === 'b';
  const value = whitePerspective
    ? (playerColor === 'w' ? parsed.whiteScore : -parsed.whiteScore)
    : parsed.whiteScore;
  if (parsed.kind === 'mate') {
    const n = Math.abs(value);
    if (!n) return '';
    const allows = whitePerspective ? value < 0 : value > 0;
    return allows ? `allows mate in ${n}` : `misses mate in ${n}`;
  }
  const losing = whitePerspective ? value < 0 : value > 0;
  if (losing) {
    const cp = Math.abs(value) * 100;
    return `drops ${formatPawns(cp)} ${pawnUnit(cp)}`;
  }
  return '';
}

export function formatSourceAttribution(source = {}) {
  const isObject = source && typeof source === 'object';
  const raw = String(isObject ? (source.source || source.label || '') : (source || '')).trim();
  const explicitId = isObject ? String(source.sourceId || source.puzzleId || '').trim() : '';
  const explicitUrl = isObject ? String(source.sourceUrl || source.url || '').trim() : '';
  const puzzleMatch = raw.match(/Lichess CC0 puzzle #([A-Za-z0-9]+)/i);
  if (puzzleMatch) {
    const id = explicitId || puzzleMatch[1];
    return {
      label: `Lichess puzzle #${id}`,
      caption: `Source: Lichess puzzle #${id}`,
      url: explicitUrl || `https://lichess.org/training/${id}`,
      isLichess: true
    };
  }
  if (/Lichess CC0/i.test(raw) || /^Lichess\s*#/i.test(raw)) {
    const id = explicitId || (raw.match(/#([A-Za-z0-9]+)/) || [])[1] || '';
    const label = id ? `Lichess #${id}` : 'Lichess';
    return {
      label,
      caption: `Source: ${label}`,
      url: explicitUrl || (id ? `https://lichess.org/training/${id}` : ''),
      isLichess: true
    };
  }
  const label = raw || 'Saved puzzle';
  return {
    label,
    caption: raw ? `Source: ${raw}` : '',
    url: explicitUrl,
    isLichess: false
  };
}
