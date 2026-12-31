// Pure helpers for ExplainMoreButton. Kept apart from the JSX component so
// Node unit tests can verify availability, context normalisation, prompts,
// and analysis handoffs without a browser.

import { Chess } from 'chess.js';
import { isAiExplainAvailable } from '../components/ai-explain-utils.js';
import { computeBoardFacts } from '../utils/grounded-commentary.js';
import { PIECE_LABELS, PIECE_VALUES, getAttackers } from '../utils/tactics.js';

function finiteOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function deriveRecentMoves(pgn, maxPlies = 8) {
  const text = String(pgn || '').trim();
  if (!text) return '';
  const body = text
    .replace(/^\[[^\]]*\]\s*$/gm, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b(1-0|0-1|1\/2-1\/2)\b|\*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!body) return '';
  const tokens = body.split(' ').filter((tok) => tok && !/^\d+\.+$/.test(tok));
  return tokens.slice(-maxPlies).join(' ');
}

function deriveBoardSummary(fen) {
  if (!fen) return null;
  const facts = computeBoardFacts(fen);
  if (!facts) return null;
  let chess;
  try { chess = new Chess(fen); } catch (_error) { return null; }
  const parts = String(facts.fen || fen).split(/\s+/);
  const castling = parts[2] || '-';
  const enPassant = parts[3] || '-';
  const hangingPieces = [];
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell || cell.type === 'k') continue;
      const enemy = cell.color === 'w' ? 'b' : 'w';
      const attackers = getAttackers(chess, cell.square, enemy);
      if (!attackers.length) continue;
      const defenders = getAttackers(chess, cell.square, cell.color);
      const pieceVal = PIECE_VALUES[cell.type] || 0;
      const minAttacker = attackers.reduce(
        (best, att) => ((PIECE_VALUES[att.piece.type] || 99) < (PIECE_VALUES[best.piece.type] || 99) ? att : best),
        attackers[0]
      );
      const minAttVal = PIECE_VALUES[minAttacker.piece.type] || 0;
      const undefended = defenders.length === 0;
      const lesserThreat = minAttVal < pieceVal;
      if (undefended || lesserThreat) {
        hangingPieces.push({
          color: cell.color === 'w' ? 'White' : 'Black',
          piece: PIECE_LABELS[cell.type] || cell.type,
          square: cell.square,
          reason: undefended ? 'undefended' : `attacked by ${PIECE_LABELS[minAttacker.piece.type] || minAttacker.piece.type}`
        });
      }
    }
  }
  const drawSubtype = facts.isStalemate
    ? 'stalemate'
    : (typeof chess.isThreefoldRepetition === 'function' && chess.isThreefoldRepetition())
      ? 'repetition'
      : (typeof chess.isInsufficientMaterial === 'function' && chess.isInsufficientMaterial())
        ? 'insufficient-material'
        : (typeof chess.isDrawByFiftyMoves === 'function' && chess.isDrawByFiftyMoves())
          ? 'fifty-move'
          : (facts.isDraw ? 'draw' : null);
  return {
    legalMoveCount: facts.legalMovesCount,
    checks: facts.checks,
    captures: facts.captures,
    inCheck: facts.inCheck,
    isCheckmate: facts.isCheckmate,
    isStalemate: facts.isStalemate,
    isDraw: facts.isDraw,
    drawSubtype,
    castling,
    enPassant,
    material: facts.material,
    hangingPieces: hangingPieces.slice(0, 8)
  };
}

function normalizeSyzygy(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const wdlBefore = raw.wdlBefore ? clean(raw.wdlBefore, 12).toUpperCase() : null;
  const wdlAfter = raw.wdlAfter ? clean(raw.wdlAfter, 12).toUpperCase() : null;
  const uniquePreserving = Boolean(raw.uniquePreserving);
  const reason = clean(raw.reason, 140);
  if (!wdlBefore && !wdlAfter && !uniquePreserving && !reason) return null;
  return { wdlBefore, wdlAfter, uniquePreserving, reason };
}

function clean(value, max = 300) {
  return String(value ?? '').trim().slice(0, max);
}

/**
 * Strict AI divide: the button is shown only when AI is enabled, Coach Chat
 * is on, and the selected provider has what it needs to answer.
 */
export function isExplainMoreAvailable(aiSettings, coachConfig = null) {
  if (!isAiExplainAvailable(aiSettings)) return false;
  const config = coachConfig && typeof coachConfig === 'object' ? coachConfig : { provider: 'local' };
  const provider = clean(config.provider || 'local', 24).toLowerCase();
  if (!provider || provider === 'local' || provider === 'builtin') return true;
  if (provider === 'cloud') return Boolean(clean(config.apiKey, 400));
  if (provider === 'ollama') return Boolean(clean(config.baseUrl, 300) && clean(config.model, 120));
  return false;
}

function formatMoveText(move, record = null) {
  if (move && typeof move === 'object') {
    const san = clean(move.san || move.label, 32);
    const uci = clean(move.uci, 8);
    const moveNumber = Number(move.moveNumber);
    const color = move.color === 'b' ? 'b' : move.color === 'w' ? 'w' : '';
    const prefix = Number.isFinite(moveNumber) && moveNumber > 0
      ? `${Math.round(moveNumber)}${color === 'b' ? '...' : '.'} `
      : '';
    const main = san || uci;
    if (!main) return '';
    return `${prefix}${main}${san && uci && san !== uci ? ` (${uci})` : ''}`;
  }
  const direct = clean(move, 80);
  if (direct) return direct;
  if (!record || typeof record !== 'object') return '';
  const san = clean(record.san, 32);
  const uci = clean(record.uci, 8);
  if (!san && !uci) return '';
  const moveNumber = Number(record.moveNumber);
  const color = record.color === 'b' ? '...' : '.';
  const prefix = Number.isFinite(moveNumber) && moveNumber > 0 ? `${Math.round(moveNumber)}${color} ` : '';
  return `${prefix}${san || uci}${san && uci && san !== uci ? ` (${uci})` : ''}`;
}

function formatLine(value) {
  if (!value) return '';
  if (Array.isArray(value)) {
    return value
      .map((part) => {
        if (typeof part === 'string') return clean(part, 24);
        if (part && typeof part === 'object') return clean(part.san || part.uci || part.label, 24);
        return '';
      })
      .filter(Boolean)
      .join(' ')
      .slice(0, 400);
  }
  if (typeof value === 'object') {
    return formatLine(value.pvSan || value.pv || value.line || value.bestMoveSan || value.bestMoveUci || '');
  }
  return clean(value, 400);
}

function normalizeThreat(raw) {
  if (!raw) return { threat: '', threatReply: '' };
  if (typeof raw === 'string') return { threat: clean(raw, 280), threatReply: '' };
  if (typeof raw !== 'object') return { threat: '', threatReply: '' };
  const reply = clean(raw.replySan || raw.reply || raw.bestReply || raw.replyUci, 60);
  const message = clean(raw.message || raw.summary || raw.text || raw.label, 280)
    || (reply ? `Opponent can play ${reply}.` : '');
  return { threat: message, threatReply: reply };
}

function normalizeOpening(raw, openingStats, headers) {
  const rawObject = raw && typeof raw === 'object' ? raw : {};
  const statsSource = openingStats && typeof openingStats === 'object' ? openingStats
    : rawObject && (rawObject.games !== undefined || rawObject.wins !== undefined || rawObject.losses !== undefined) ? rawObject : null;
  const name = (typeof raw === 'string' ? clean(raw, 160) : '')
    || clean(rawObject.name || rawObject.label, 160)
    || clean(headers && headers.Opening, 160)
    || clean(statsSource && statsSource.name, 160)
    || '';
  if (!statsSource) return { name: name || 'Unknown opening', games: null, wins: null, draws: null, losses: null, scorePct: null };
  const games = Number(statsSource.games);
  const wins = Number(statsSource.wins);
  const draws = Number(statsSource.draws);
  const losses = Number(statsSource.losses);
  const finite = (value) => (value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value)))
    ? Math.max(0, Math.round(Number(value)))
    : null;
  const cleanGames = finite(games);
  const cleanWins = finite(wins);
  const cleanDraws = finite(draws);
  const cleanLosses = finite(losses);
  const completed = (cleanWins || 0) + (cleanDraws || 0) + (cleanLosses || 0);
  const rawPct = statsSource.scorePct ?? statsSource.winRate;
  const explicitPct = rawPct !== null && rawPct !== undefined && rawPct !== '' && Number.isFinite(Number(rawPct)) ? Number(rawPct) : null;
  const scorePct = explicitPct !== null
    ? Math.max(0, Math.min(100, Math.round(explicitPct * 10) / 10))
    : completed > 0
      ? Math.round((((cleanWins || 0) + (cleanDraws || 0) * 0.5) / completed) * 1000) / 10
      : null;
  return {
    name: name || 'Unknown opening',
    games: cleanGames,
    wins: cleanWins,
    draws: cleanDraws,
    losses: cleanLosses,
    scorePct
  };
}

/**
 * Normalises any explain context supplied by a board, review, drill, or hub
 * into one stable, display-ready shape. Missing fields stay empty strings or
 * nulls so the Sheet can show honest fallbacks.
 */
export function normalizeExplainContext(input = {}) {
  const source = input && typeof input === 'object' ? input : {};
  const review = source.review && typeof source.review === 'object' ? source.review : {};
  const headers = { ...(review.headers || {}), ...(source.headers || {}) };
  const record = source.record || source.moveRecord || source.selectedRecord || null;
  const fen = clean(source.fen || source.positionFen || source.boardFen || (record && (record.fen || record.prevFen)) || '', 160);
  const playedMove = formatMoveText(source.playedMove ?? source.move, record);
  const bestMove = typeof (source.bestMove || '') === 'object'
    ? formatMoveText(source.bestMove)
    : clean(source.bestMove || source.bestMoveSan || (record && record.classification && (record.classification.bestMoveSan || record.classification.bestMove)) || '', 120);
  const engineSource = source.engine && typeof source.engine === 'object' ? source.engine : {};
  const engineLineCandidates = [
    source.stockfishPv,
    source.stockfishLine,
    source.enginePv,
    source.engineLine,
    source.pvSan,
    source.pv,
    source.topLine,
    engineSource.pvSan,
    engineSource.pv,
    engineSource.line,
    source.engineBefore && (source.engineBefore.pvSan || source.engineBefore.pv),
    record && record.engineBefore && (record.engineBefore.pvSan || record.engineBefore.pv)
  ];
  let engineLine = '';
  for (const candidate of engineLineCandidates) {
    engineLine = formatLine(candidate);
    if (engineLine) break;
  }
  if (!engineLine && bestMove) engineLine = bestMove;
  const depthValue = source.engineDepth ?? source.depth ?? engineSource.depth ?? (record && record.engineBefore && record.engineBefore.depth);
  const engineDepth = Number.isFinite(Number(depthValue)) && Number(depthValue) > 0 ? Math.round(Number(depthValue)) : null;
  const scoreValue = source.engineScore ?? source.score ?? engineSource.score;
  const engineScore = typeof scoreValue === 'string' && scoreValue.trim()
    ? clean(scoreValue, 24)
    : Number.isFinite(Number(scoreValue)) ? String(Number(scoreValue)) : '';
  const normalizedThreat = normalizeThreat(source.threat ?? source.opponentThreat ?? source.threatMessage ?? (record && record.threat));
  const opening = normalizeOpening(source.opening, source.openingStats, headers);
  const title = clean(source.title || source.gameTitle, 160)
    || [clean(headers.White, 80), clean(headers.Black, 80)].filter(Boolean).join(' vs ');
  const orientation = source.orientation === 'b' ? 'b' : 'w';
  const plyValue = source.ply ?? source.selectedPly ?? source.plyIndex;
  const ply = Number.isInteger(Number(plyValue)) && Number(plyValue) >= -1 ? Math.round(Number(plyValue)) : null;
  const pgn = clean(source.pgn || (record && source.includePgn ? review.pgn : ''), 20000);
  const classification = clean(source.classification || (record && record.classification && record.classification.type) || '', 32);
  const evalBefore = finiteOrNull(source.evalBefore ?? (record && record.classification && record.classification.beforeCp) ?? (record && record.engineBefore && record.engineBefore.rawCp));
  const evalAfter = finiteOrNull(source.evalAfter ?? (record && record.classification && record.classification.afterCp) ?? (record && record.engineAfter && record.engineAfter.rawCp));
  const mateBefore = finiteOrNull(source.mateBefore ?? (record && record.engineBefore && record.engineBefore.mate));
  const mateAfter = finiteOrNull(source.mateAfter ?? (record && record.engineAfter && record.engineAfter.mate));
  const winDrop = finiteOrNull(source.winDrop ?? (record && record.classification && record.classification.winDrop));
  const syzygy = normalizeSyzygy(source.syzygy || (record && record.classification && record.classification.syzygy) || (record && record.syzygy));
  const rawMotifs = source.motifs || source.themes || (record && (record.motifs || record.themes)) || [];
  const motifs = Array.isArray(rawMotifs)
    ? [...new Set(rawMotifs.map((m) => clean(m, 40)).filter(Boolean))].slice(0, 10)
    : [];
  const clockRaw = source.clock ?? (record && (record.clock ?? record.clk));
  const clock = clockRaw !== null && clockRaw !== undefined && String(clockRaw).trim() !== ''
    ? clean(clockRaw, 24)
    : null;
  const recentMoves = clean(source.recentMoves, 200) || deriveRecentMoves(pgn || (review && review.pgn) || '');
  const boardFacts = deriveBoardSummary(fen);
  return {
    fen,
    playedMove,
    bestMove,
    engineLine,
    engineDepth,
    engineScore,
    threat: normalizedThreat.threat,
    threatReply: normalizedThreat.threatReply,
    opening,
    headers: {
      White: clean(headers.White, 80),
      Black: clean(headers.Black, 80),
      WhiteElo: clean(headers.WhiteElo, 12),
      BlackElo: clean(headers.BlackElo, 12),
      Result: clean(headers.Result, 12),
      TimeControl: clean(headers.TimeControl, 24)
    },
    title,
    pgn,
    ply,
    orientation,
    classification,
    evalBefore,
    evalAfter,
    mateBefore,
    mateAfter,
    winDrop,
    syzygy,
    motifs,
    clock,
    recentMoves,
    boardFacts
  };
}

export function formatOpeningStats(opening) {
  if (!opening || typeof opening !== 'object') return '';
  const parts = [];
  const present = (value) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));
  if (present(opening.games) && Number(opening.games) > 0) {
    parts.push(`${Math.round(Number(opening.games))} game${Math.round(Number(opening.games)) === 1 ? '' : 's'}`);
  }
  const wins = present(opening.wins) ? Number(opening.wins) : null;
  const draws = present(opening.draws) ? Number(opening.draws) : null;
  const losses = present(opening.losses) ? Number(opening.losses) : null;
  if (wins !== null && draws !== null && losses !== null && (wins + draws + losses) > 0) {
    parts.push(`${wins}W ${draws}D ${losses}L`);
  }
  if (present(opening.scorePct)) parts.push(`${Math.round(Number(opening.scorePct))}% score`);
  return parts.join(' · ');
}

/**
 * Creates the context rows used by the Sheet. Each row has a stable key,
 * title, value, and optional helper text.
 */
export function buildExplainContextRows(contextInput = {}) {
  const context = normalizeExplainContext(contextInput);
  const headers = context.headers;
  const matchup = [headers.White, headers.Black].filter(Boolean).join(' vs ');
  const engineParts = [];
  if (context.engineLine) engineParts.push(context.engineLine);
  if (context.engineDepth) engineParts.push(`depth ${context.engineDepth}`);
  if (context.engineScore) engineParts.push(`eval ${context.engineScore}`);
  const openingStatsText = formatOpeningStats(context.opening);
  return [
    {
      key: 'position',
      label: 'Position',
      value: context.fen || 'No position is available yet.',
      helper: matchup || (context.title || '')
    },
    {
      key: 'move',
      label: 'Move played',
      value: context.playedMove || 'No move selected yet.',
      helper: context.bestMove ? `Best move: ${context.bestMove}` : ''
    },
    {
      key: 'engine',
      label: 'Stockfish 19 line',
      value: engineParts.join(' · ') || 'No engine line has been calculated for this position yet.',
      helper: ''
    },
    {
      key: 'threat',
      label: 'Opponent threat',
      value: context.threat || 'No clear threat was recorded for this position.',
      helper: context.threatReply && !context.threat.includes(context.threatReply) ? `Key reply: ${context.threatReply}` : ''
    },
    {
      key: 'opening',
      label: 'Opening',
      value: context.opening.name || 'Unknown opening',
      helper: openingStatsText || 'No saved results for this opening yet.'
    }
  ];
}

export function buildExplainFollowUpPrompt(contextInput = {}) {
  const context = normalizeExplainContext(contextInput);
  const parts = ['Help me understand this chess position.'];
  const headers = context.headers;
  if (headers.White || headers.Black) parts.push(`Game: ${headers.White || 'White'} vs ${headers.Black || 'Black'}.`);
  if (context.opening.name && context.opening.name !== 'Unknown opening') {
    const stats = formatOpeningStats(context.opening);
    parts.push(`Opening: ${context.opening.name}${stats ? ` (${stats})` : ''}.`);
  }
  if (context.playedMove) parts.push(`Move played: ${context.playedMove}${context.classification ? ` (${context.classification})` : ''}.`);
  if (context.bestMove) parts.push(`Best move: ${context.bestMove}.`);
  if (context.evalBefore !== null || context.evalAfter !== null || context.mateBefore !== null || context.mateAfter !== null) {
    const fmtEval = (cp, mate) => (mate !== null ? `M${mate}` : cp !== null ? `${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(2)}` : '?');
    parts.push(`Eval: ${fmtEval(context.evalBefore, context.mateBefore)} -> ${fmtEval(context.evalAfter, context.mateAfter)}${context.winDrop !== null ? ` (winDrop ${context.winDrop.toFixed(1)}%)` : ''}.`);
  } else if (context.winDrop !== null) {
    parts.push(`Win-chance drop: ${context.winDrop.toFixed(1)}%.`);
  }
  if (context.engineLine) parts.push(`Stockfish 19 line${context.engineDepth ? ` at depth ${context.engineDepth}` : ''}: ${context.engineLine}.`);
  if (context.threat) parts.push(`Opponent threat: ${context.threat}.`);
  if (context.syzygy) {
    const tb = context.syzygy;
    const tbText = tb.wdlBefore && tb.wdlAfter
      ? `${tb.wdlBefore} -> ${tb.wdlAfter}`
      : (tb.reason || (tb.uniquePreserving ? 'unique preserving move' : 'tablebase-verified'));
    parts.push(`Syzygy TB: ${tbText}.`);
  }
  if (context.motifs.length) parts.push(`Motifs: ${context.motifs.join(', ')}.`);
  if (context.clock) parts.push(`Clock: ${context.clock}.`);
  if (context.recentMoves) parts.push(`Recent moves: ${context.recentMoves}.`);
  if (context.boardFacts) {
    const bf = context.boardFacts;
    const flags = [
      `legal moves: ${bf.legalMoveCount}`,
      `castling: ${bf.castling}`,
      bf.enPassant !== '-' ? `ep: ${bf.enPassant}` : '',
      bf.inCheck ? 'in check' : '',
      bf.isCheckmate ? 'checkmate' : '',
      bf.drawSubtype ? `draw: ${bf.drawSubtype}` : ''
    ].filter(Boolean);
    parts.push(`Board facts (${flags.join(', ')}).`);
    if (bf.hangingPieces.length) {
      parts.push(`Hanging/threatened pieces: ${bf.hangingPieces.map((p) => `${p.color} ${p.piece}@${p.square} (${p.reason})`).join(', ')}.`);
    }
  }
  if (context.fen) parts.push(`Position (FEN): ${context.fen}.`);
  parts.push('Explain the key ideas in simple chess terms and give one practical next step.');
  return parts.join(' ');
}

export function buildAnalysisHandoff(contextInput = {}, { id = '' } = {}) {
  const context = normalizeExplainContext(contextInput);
  const handoff = {
    id: clean(id, 80) || `explain-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    orientation: context.orientation,
    source: 'explain-more'
  };
  if (context.fen) handoff.fen = context.fen;
  if (context.pgn) handoff.pgn = context.pgn;
  if (context.ply !== null) handoff.ply = context.ply;
  if (context.opening.name && context.opening.name !== 'Unknown opening') handoff.opening = context.opening.name;
  return handoff;
}
