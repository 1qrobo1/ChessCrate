// Pure helpers for the /audit 8x8 Blunder Heatmap.
// Aggregates per-square blunder frequency and average centipawn loss from the
// same blunder entries the Blunder Fix hub already builds (reviewed local
// games, background queue, starter pool, and mistake-drill handoffs).

import { Chess } from 'chess.js';
import { featuredColorOf } from './featured-side.js';

export const HEAT_FILES = Object.freeze(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']);
export const HEAT_RANKS = Object.freeze(['8', '7', '6', '5', '4', '3', '2', '1']);
export const BLUNDER_CP_LOSS_CAP = 1000;

export function finiteNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function clampBlunderCpLoss(value, cap = BLUNDER_CP_LOSS_CAP) {
  const num = finiteNumber(value);
  if (num === null) return null;
  if (num <= 0) return 0;
  return Math.min(cap, Math.round(num));
}

export function resolveBestMoveSan(fen, bestSan, bestUci) {
  const san = String(bestSan || '').trim();
  const uci = String(bestUci || '').trim().toLowerCase();
  const isRawUci = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(san.toLowerCase());
  if (san && !isRawUci && san !== '?') return san;
  const targetUci = /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)
    ? uci
    : (isRawUci ? san.toLowerCase() : '');
  if (fen && targetUci) {
    try {
      const chess = new Chess(fen);
      const move = chess.move({
        from: targetUci.slice(0, 2),
        to: targetUci.slice(2, 4),
        ...(targetUci[4] ? { promotion: targetUci[4] } : {})
      });
      if (move?.san) return move.san;
    } catch (_error) { /* ignore invalid FEN/UCI */ }
  }
  return san || uci || '—';
}

export function filterBlundersForPlayer(items = [], username = '') {
  const list = Array.isArray(items) ? items : [];
  const handle = String(username || '').trim().toLowerCase();
  if (!handle) return list;
  return list.filter((item) => {
    if (!item) return false;
    const explicitSide = featuredColorOf(item);
    if (explicitSide) {
      const side = (item.color || item.playerColor) === 'b' ? 'b' : 'w';
      return side === explicitSide;
    }
    let white = String(item.white || item.gameMeta?.white || '').trim().toLowerCase();
    let black = String(item.black || item.gameMeta?.black || '').trim().toLowerCase();
    if (!white && !black) {
      const match = /^(.+?)\s+vs\.?\s+(.+)$/i.exec(String(item.title || '').trim());
      if (match) {
        white = match[1].trim().toLowerCase();
        black = match[2].trim().toLowerCase();
      }
    }
    if (!white && !black) return true;
    const isWhite = white === handle;
    const isBlack = black === handle;
    if (!isWhite && !isBlack) return true;
    if (isWhite && isBlack) return true;
    const side = (item.color || item.playerColor) === 'b' ? 'b' : 'w';
    return isBlack ? side === 'b' : side === 'w';
  });
}

export function resolveBlunderSquares(item) {
  if (!item) return null;
  const uci = String(item.playedUci || '').toLowerCase();
  if (/^[a-h][1-8][a-h][1-8]/.test(uci)) {
    return { from: uci.slice(0, 2), to: uci.slice(2, 4) };
  }
  const san = String(item.playedSan || '').trim();
  const fen = item.fen || item.prevFen;
  if (san && san !== '?' && fen) {
    try {
      const chess = new Chess(fen);
      const move = chess.move(san);
      if (move) return { from: move.from, to: move.to };
    } catch (_error) { /* Unparseable SAN: leave the entry out of square stats. */ }
  }
  return null;
}

export function blunderCpLoss(item) {
  if (!item) return null;
  const direct = finiteNumber(item.centipawnLoss);
  if (direct !== null && direct > 0) return Math.round(direct);
  const before = finiteNumber(item.beforeCp);
  const after = finiteNumber(item.afterCp);
  if (before !== null && after !== null) {
    const sign = item.color === 'b' ? -1 : 1;
    const loss = Math.round((before - after) * sign);
    if (Number.isFinite(loss)) return Math.max(0, loss);
  }
  const gap = finiteNumber(item.gapCp);
  if (gap !== null && gap > 0) return Math.round(gap);
  return null;
}

export function heatLevelForCount(count, maxCount) {
  if (!count || count <= 0) return 0;
  if (maxCount <= 1) return 3;
  const ratio = count / maxCount;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  if (ratio < 1) return 4;
  return 5;
}

export function blunderSourceBadge(item) {
  const platform = String(item?.platform || '').toLowerCase();
  const haystack = `${item?.title || ''} ${item?.source || ''}`.toLowerCase();
  if (platform === 'demo' || haystack.includes('demo')) return { id: 'demo', label: 'Demo' };
  if (platform === 'starter') return { id: 'starter', label: 'Starter' };
  if (platform === 'lichess') return { id: 'lichess', label: 'Lichess' };
  if (platform === 'chesscom') return { id: 'chesscom', label: 'Chess.com' };
  if (platform === 'local' || platform === 'review' || platform === 'pgn') return { id: 'local', label: 'Local' };
  return { id: 'saved', label: 'Saved' };
}

export function buildBlunderHeatmap(items = [], { side = 'all', squareType = 'destination' } = {}) {
  const list = Array.isArray(items) ? items : [];
  const stats = new Map();
  const entries = [];
  let totalCpSum = 0;
  let totalCpCount = 0;

  for (const item of list) {
    if (!item) continue;
    const itemSide = item.color === 'b' ? 'b' : 'w';
    if (side !== 'all' && itemSide !== side) continue;
    const squares = resolveBlunderSquares(item);
    const square = squares ? (squareType === 'origin' ? squares.from : squares.to) : null;
    const cpLoss = clampBlunderCpLoss(blunderCpLoss(item));
    entries.push({ item, squares, square, cpLoss, side: itemSide });
    if (cpLoss !== null) {
      totalCpSum += cpLoss;
      totalCpCount += 1;
    }
    if (!square) continue;
    const current = stats.get(square) || { square, count: 0, cpSum: 0, cpCount: 0 };
    current.count += 1;
    if (cpLoss !== null) {
      current.cpSum += cpLoss;
      current.cpCount += 1;
    }
    stats.set(square, current);
  }

  let maxCount = 0;
  const squares = {};
  for (const [square, stat] of stats.entries()) {
    maxCount = Math.max(maxCount, stat.count);
    squares[square] = {
      square,
      count: stat.count,
      avgCp: stat.cpCount ? Math.round(stat.cpSum / stat.cpCount) : null,
      level: 0
    };
  }
  for (const stat of Object.values(squares)) {
    stat.level = heatLevelForCount(stat.count, maxCount);
  }

  const hotspots = Object.values(squares)
    .sort((a, b) => (b.count - a.count)
      || ((b.avgCp ?? 0) - (a.avgCp ?? 0))
      || a.square.localeCompare(b.square))
    .slice(0, 5);

  return {
    entries,
    squares,
    maxCount,
    hotspots,
    totalCount: entries.length,
    avgCp: totalCpCount ? Math.round(totalCpSum / totalCpCount) : null
  };
}
