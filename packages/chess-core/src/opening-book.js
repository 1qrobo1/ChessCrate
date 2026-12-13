'use strict';

const { Chess } = require('chess.js');
const ECO_CATALOG = require('./eco-catalog.json');
const BOOK_EDGES_RAW = require('./book-edges.json');

function normalizeSanToken(san) {
  return String(san || '').replace(/[+#?!]+/g, '').trim();
}

function fenPositionKey(fen) {
  if (typeof fen !== 'string' || !fen) return '';
  const parts = fen.split(' ');
  if (parts.length < 3) return '';
  return `${parts[0]} ${parts[1]} ${parts[2]}`;
}

let cachedEdgeMap = null;
let cachedCatalogIndex = null;

function getBookEdgeMap() {
  if (cachedEdgeMap) return cachedEdgeMap;
  const map = new Map();
  const keys = Object.keys(BOOK_EDGES_RAW);
  for (let i = 0; i < keys.length; i += 1) {
    const k = keys[i];
    const moves = String(BOOK_EDGES_RAW[k] || '').split(',').filter(Boolean);
    map.set(k, new Set(moves));
  }
  cachedEdgeMap = map;
  return map;
}

function getOpeningCatalogIndex() {
  if (cachedCatalogIndex) return cachedCatalogIndex;
  const bySeq = new Map();
  const byFen = new Map();

  for (let i = 0; i < ECO_CATALOG.length; i += 1) {
    const [eco, name, movesStr, endFenKey] = ECO_CATALOG[i];
    const moves = String(movesStr || '').split(' ').filter(Boolean);
    if (!moves.length) continue;
    const normSeq = moves.map(normalizeSanToken).join(' ');
    const entry = { eco, name, ply: moves.length };
    if (!bySeq.has(normSeq)) bySeq.set(normSeq, entry);
    if (endFenKey) {
      const prev = byFen.get(endFenKey);
      if (!prev || entry.ply > prev.ply) byFen.set(endFenKey, entry);
    }
  }

  cachedCatalogIndex = { bySeq, byFen };
  return cachedCatalogIndex;
}

function resolveMoveEdgeParts(records, index) {
  const rec = records[index];
  if (!rec) return null;
  if (rec.prevFen && rec.uci && rec.uci.length >= 4) {
    const fb = fenPositionKey(rec.prevFen);
    if (fb) return { fb, uci: rec.uci.toLowerCase() };
  }
  // Fallback for synthetic fixtures that supply only SAN without prevFen/uci.
  const board = new Chess();
  for (let i = 0; i < index; i += 1) {
    try {
      if (!board.move(records[i]?.san)) return null;
    } catch (_err) {
      return null;
    }
  }
  const fb = fenPositionKey(board.fen());
  try {
    const played = board.move(rec.san);
    if (!played) return null;
    return { fb, uci: `${played.from}${played.to}${played.promotion || ''}` };
  } catch (_err) {
    return null;
  }
}

/**
 * Polyglot-style `(fenBefore, uci)` opening book check over the curated CC0
 * ECO catalog + mainstream theory extensions. Automatically handles all
 * move-order transpositions (including transposing back into book after a
 * sideline) while excluding unsound trap/joke lines.
 */
function isExtendedBookMove(records, index, centipawnLoss, bookConfig = null) {
  if (!Array.isArray(records) || index < 0 || index >= records.length) return false;
  const maxPly = bookConfig ? (bookConfig.theoryMaxPly ?? bookConfig.maxPly ?? 16) : 16;
  const maxCpl = bookConfig ? (bookConfig.theoryMaxCentipawnLoss ?? bookConfig.maxCentipawnLoss ?? 150) : 150;
  if (index >= maxPly || centipawnLoss > maxCpl) return false;
  const edge = resolveMoveEdgeParts(records, index);
  if (!edge) return false;
  const allowed = getBookEdgeMap().get(edge.fb);
  return Boolean(allowed && allowed.has(edge.uci));
}

/**
 * Identifies the deepest matching ECO opening up to `upToIndex` (or the end of
 * `records`), checking both exact move-order prefixes and FEN transpositions
 * across all 3,865 CC0 ECO entries.
 */
function identifyOpening(records, upToIndex = null) {
  if (!Array.isArray(records) || records.length === 0) return null;
  const { bySeq, byFen } = getOpeningCatalogIndex();
  const limit = upToIndex === null || upToIndex === undefined
    ? Math.min(records.length - 1, 35)
    : Math.min(records.length - 1, Math.max(0, Number(upToIndex)), 35);

  let best = null;
  let seqAcc = '';
  let replayBoard = null;

  for (let i = 0; i <= limit; i += 1) {
    const rec = records[i];
    const san = normalizeSanToken(rec?.san);
    if (!san) break;
    seqAcc = i === 0 ? san : `${seqAcc} ${san}`;

    const seqHit = bySeq.get(seqAcc);
    if (seqHit) {
      best = { eco: seqHit.eco, name: seqHit.name, ply: i + 1, matchedBy: 'sequence' };
    }

    let fenStr = rec?.fen || '';
    if (!fenStr) {
      if (!replayBoard) {
        replayBoard = new Chess();
        for (let k = 0; k < i; k += 1) {
          try { if (!replayBoard.move(records[k]?.san)) { replayBoard = null; break; } } catch (_e) { replayBoard = null; break; }
        }
      }
      if (replayBoard) {
        try {
          if (replayBoard.move(rec.san)) fenStr = replayBoard.fen();
          else replayBoard = null;
        } catch (_e) {
          replayBoard = null;
        }
      }
    }

    if (fenStr) {
      const fenHit = byFen.get(fenPositionKey(fenStr));
      if (fenHit && (!best || (i + 1) > best.ply)) {
        best = { eco: fenHit.eco, name: fenHit.name, ply: i + 1, matchedBy: 'transposition' };
      }
    }
  }

  return best;
}

function identifyOpeningFromFen(fen) {
  const key = fenPositionKey(fen);
  if (!key) return null;
  const hit = getOpeningCatalogIndex().byFen.get(key);
  return hit ? { eco: hit.eco, name: hit.name, ply: hit.ply, matchedBy: 'transposition' } : null;
}

module.exports = {
  ECO_CATALOG,
  getBookEdgeMap,
  isExtendedBookMove,
  identifyOpening,
  identifyOpeningFromFen
};
