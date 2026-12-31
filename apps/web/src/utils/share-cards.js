// Pure HTML5 Canvas 2D shareable PNG card renderer + cross-platform export.
// Zero DOM-screenshot dependencies, 100% offline, retina-crisp (1200x630 logical).

import { semanticColor } from '../state/semantic-colors.js';

export const SHARE_CARD_WIDTH = 1200;
export const SHARE_CARD_HEIGHT = 630;
export const DEFAULT_CARD_DPR = 2;

const CARD_BG_TOP = '#0c1411';
const CARD_BG_BOTTOM = '#090e0c';
const CARD_SURFACE = '#141f1b';
const CARD_SURFACE_ALT = '#1a2823';
const CARD_BORDER = 'rgba(134, 239, 172, 0.16)';
const CARD_TEXT = '#f2f7f4';
const CARD_MUTED = '#9ab0a5';
const CARD_DIM = '#6d8378';
const CARD_ACCENT = '#34d399';
const CARD_ACCENT_SOFT = 'rgba(52, 211, 153, 0.16)';
const BOARD_LIGHT = '#dbe5dc';
const BOARD_DARK = '#4d7360';
const SQUARE_HIGHLIGHT = 'rgba(250, 204, 21, 0.42)';
const ARROW_COLOR = 'rgba(52, 211, 153, 0.92)';

const CLASSIFICATION_BADGES = Object.freeze({
  brilliant: { label: 'Brilliant', symbol: '!!' },
  great: { label: 'Great', symbol: '!' },
  'only-move': { label: 'Only Move', symbol: '!' },
  best: { label: 'Best', symbol: '★' },
  excellent: { label: 'Excellent', symbol: '✓' },
  good: { label: 'Good', symbol: '•' },
  book: { label: 'Book', symbol: '📖' },
  inaccuracy: { label: 'Inaccuracy', symbol: '?!' },
  mistake: { label: 'Mistake', symbol: '?' },
  miss: { label: 'Miss', symbol: '×' },
  blunder: { label: 'Blunder', symbol: '??' },
  forced: { label: 'Forced', symbol: '→' }
});

function tierColor(tier) {
  return semanticColor(tier, 'forest-club', 'bg') || CARD_ACCENT;
}

function tierTextColor(tier) {
  return semanticColor(tier, 'forest-club', 'text') || CARD_TEXT;
}

function cleanText(value, max = 120) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function finiteOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function formatEvalShort(cp, mate = null) {
  const m = finiteOrNull(mate);
  if (m !== null && m !== 0) return m > 0 ? `M${Math.abs(Math.round(m))}` : `-M${Math.abs(Math.round(m))}`;
  const c = finiteOrNull(cp);
  if (c === null) return '—';
  const pawns = c / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

export function buildShareFilename(type = 'card', date = new Date()) {
  const safeType = String(type || 'card').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'card';
  const d = date instanceof Date && Number.isFinite(date.getTime()) ? date : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `chesscrate-${safeType}-${y}-${m}-${day}.png`;
}

/**
 * Clamp and normalize a game evaluation curve into [-1, 1] values suitable for
 * Canvas sparkline plotting. Drops invalid points safely.
 */
export function clampEvalSparkline(values, maxCp = 800) {
  const cap = Number.isFinite(Number(maxCp)) && Number(maxCp) > 0 ? Number(maxCp) : 800;
  const list = Array.isArray(values) ? values : [];
  const out = [];
  for (const raw of list) {
    const val = finiteOrNull(raw);
    if (val === null) continue;
    out.push(Math.max(-1, Math.min(1, val / cap)));
  }
  return out;
}

/**
 * Parse a FEN piece-placement field into an 8x8 matrix (rank 8 at index 0).
 */
export function parseFenGrid(fen) {
  const raw = String(fen || '').trim();
  const parts = raw.split(/\s+/);
  const placement = parts[0] || '';
  const turn = parts[1] === 'b' ? 'b' : 'w';
  const ranks = placement.split('/');
  const grid = [];
  if (ranks.length !== 8) {
    return { valid: false, turn, grid: Array.from({ length: 8 }, () => Array(8).fill(null)) };
  }
  for (let r = 0; r < 8; r += 1) {
    const row = [];
    for (const ch of ranks[r]) {
      if (ch >= '1' && ch <= '8') {
        for (let k = 0; k < Number(ch); k += 1) row.push(null);
      } else if (/[pnbrqkPNBRQK]/.test(ch)) {
        row.push({ color: ch === ch.toUpperCase() ? 'w' : 'b', type: ch.toLowerCase() });
      }
    }
    if (row.length !== 8) {
      return { valid: false, turn, grid: Array.from({ length: 8 }, () => Array(8).fill(null)) };
    }
    grid.push(row);
  }
  return { valid: true, turn, grid };
}

function squareToRowCol(sq, flipped = false) {
  const clean = String(sq || '').trim().toLowerCase();
  if (!/^[a-h][1-8]$/.test(clean)) return null;
  const file = clean.charCodeAt(0) - 97;
  const rank = Number(clean[1]) - 1;
  return flipped ? { row: rank, col: 7 - file } : { row: 7 - rank, col: file };
}

export function normalizeGameReviewCardData(data = {}) {
  const counts = data?.counts && typeof data.counts === 'object' ? data.counts : {};
  const result = cleanText(data?.result, 12) || '*';
  const prettyResult = result === '1/2-1/2' ? '½-½' : result;
  return {
    white: cleanText(data?.white, 48) || 'White',
    black: cleanText(data?.black, 48) || 'Black',
    whiteRating: finiteOrNull(data?.whiteRating),
    blackRating: finiteOrNull(data?.blackRating),
    result: prettyResult,
    opening: cleanText(data?.opening, 64) || 'Analyzed Game',
    eco: cleanText(data?.eco, 12),
    whiteAccuracy: finiteOrNull(data?.whiteAccuracy),
    blackAccuracy: finiteOrNull(data?.blackAccuracy),
    whiteGameRating: finiteOrNull(data?.whiteGameRating),
    blackGameRating: finiteOrNull(data?.blackGameRating),
    counts: {
      brilliant: Math.max(0, Math.round(Number(counts.brilliant) || 0)),
      great: Math.max(0, Math.round(Number(counts.great) || 0)),
      best: Math.max(0, Math.round(Number(counts.best) || 0)),
      inaccuracy: Math.max(0, Math.round(Number(counts.inaccuracy) || 0)),
      mistake: Math.max(0, Math.round(Number(counts.mistake) || 0)),
      blunder: Math.max(0, Math.round(Number(counts.blunder) || 0))
    },
    evalCurve: clampEvalSparkline(data?.evalCurve)
  };
}

export function normalizeMoveSpotlightCardData(data = {}) {
  const type = cleanText(data?.classification || data?.type, 24).toLowerCase() || 'best';
  const badgeInfo = CLASSIFICATION_BADGES[type] || CLASSIFICATION_BADGES.best;
  const uci = cleanText(data?.uci, 8).toLowerCase();
  const from = cleanText(data?.from, 2).toLowerCase() || (/^[a-h][1-8]/.test(uci) ? uci.slice(0, 2) : '');
  const to = cleanText(data?.to, 2).toLowerCase() || (/^[a-h][1-8][a-h][1-8]/.test(uci) ? uci.slice(2, 4) : '');
  return {
    fen: cleanText(data?.fen, 120) || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    orientation: data?.orientation === 'b' ? 'b' : 'w',
    from,
    to,
    san: cleanText(data?.san, 24) || '—',
    moveNumber: finiteOrNull(data?.moveNumber),
    color: data?.color === 'b' ? 'b' : 'w',
    type,
    badgeLabel: cleanText(data?.badgeLabel, 24) || badgeInfo.label,
    symbol: badgeInfo.symbol,
    evalBefore: formatEvalShort(data?.beforeCp, data?.mateBefore),
    evalAfter: formatEvalShort(data?.afterCp, data?.mateAfter),
    note: cleanText(data?.note || data?.headline, 160) || '',
    players: cleanText(data?.players, 72) || '',
    opening: cleanText(data?.opening, 64) || ''
  };
}

export function normalizeChessDnaCardData(data = {}) {
  const rawPillars = Array.isArray(data?.pillars) ? data.pillars : [];
  const pillars = rawPillars.slice(0, 5).map((p) => {
    const score = finiteOrNull(p?.score);
    const elo = finiteOrNull(p?.elo);
    return {
      id: cleanText(p?.id, 24),
      label: cleanText(p?.label || p?.displayLabel || p?.id, 24),
      score: score === null ? null : Math.max(0, Math.min(100, Math.round(score))),
      elo: elo === null ? null : Math.round(elo),
      band: cleanText(p?.band, 20).toLowerCase() || 'steady'
    };
  });
  return {
    playerName: cleanText(data?.playerName, 48) || 'ChessCrate Player',
    estimatedElo: finiteOrNull(data?.estimatedElo),
    gamesAnalyzed: Math.max(0, Math.round(Number(data?.gamesAnalyzed) || 0)),
    strongest: cleanText(data?.strongest, 36) || '',
    focusNext: cleanText(data?.focusNext, 36) || '',
    pillars
  };
}

export function normalizeTrainingMilestoneCardData(data = {}) {
  return {
    kind: cleanText(data?.kind, 32) || 'milestone',
    title: cleanText(data?.title, 64) || 'Training Milestone',
    subtitle: cleanText(data?.subtitle, 96) || '',
    primaryStatLabel: cleanText(data?.primaryStatLabel, 28) || 'Solved',
    primaryStatValue: cleanText(data?.primaryStatValue, 24) || '0',
    secondaryStatLabel: cleanText(data?.secondaryStatLabel, 28) || '',
    secondaryStatValue: cleanText(data?.secondaryStatValue, 24) || '',
    syzygyVerified: Boolean(data?.syzygyVerified)
  };
}

/* ── Canvas drawing primitives ────────────────────────────────────────────── */

function createCanvasElement(width = SHARE_CARD_WIDTH, height = SHARE_CARD_HEIGHT, dpr = DEFAULT_CARD_DPR) {
  const scaledW = Math.round(width * dpr);
  const scaledH = Math.round(height * dpr);
  let canvas;
  if (typeof OffscreenCanvas !== 'undefined' && typeof document === 'undefined') {
    canvas = new OffscreenCanvas(scaledW, scaledH);
  } else if (typeof document !== 'undefined') {
    canvas = document.createElement('canvas');
    canvas.width = scaledW;
    canvas.height = scaledH;
  } else {
    throw new Error('Canvas 2D is not available in this environment.');
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is not available.');
  ctx.scale(dpr, dpr);
  return { canvas, ctx };
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCardFrame(ctx, eyebrow, footerNote = '') {
  const bg = ctx.createLinearGradient(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);
  bg.addColorStop(0, CARD_BG_TOP);
  bg.addColorStop(1, CARD_BG_BOTTOM);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  // Subtle emerald radial glow top-right
  const glow = ctx.createRadialGradient(1040, 80, 20, 1040, 80, 420);
  glow.addColorStop(0, 'rgba(52, 211, 153, 0.14)');
  glow.addColorStop(1, 'rgba(52, 211, 153, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  // Outer frame
  roundRect(ctx, 24, 24, SHARE_CARD_WIDTH - 48, SHARE_CARD_HEIGHT - 48, 22);
  ctx.strokeStyle = CARD_BORDER;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Eyebrow
  ctx.font = '600 16px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.fillStyle = CARD_ACCENT;
  ctx.fillText(String(eyebrow || 'CHESSCRATE').toUpperCase(), 60, 74);

  // Subtle footer brand
  ctx.font = '600 16px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.fillStyle = CARD_DIM;
  if (footerNote) ctx.fillText(footerNote, 60, 578);
  const brand = 'chesscrate';
  const brandW = ctx.measureText(brand).width;
  ctx.fillStyle = CARD_MUTED;
  ctx.fillText(brand, SHARE_CARD_WIDTH - 60 - brandW, 578);
}

function fitText(ctx, text, maxWidth) {
  let out = String(text || '');
  if (ctx.measureText(out).width <= maxWidth) return out;
  while (out.length > 3 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

// Geometric vector-style chess pieces rendered purely on Canvas 2D so cards
// never depend on missing system Unicode/emoji glyphs.
function drawVectorPiece(ctx, piece, cx, cy, size) {
  const isWhite = piece.color === 'w';
  const fill = isWhite ? '#f8faf9' : '#18221e';
  const stroke = isWhite ? '#1b2822' : '#d5e4dc';
  const s = size * 0.38;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(1.6, size * 0.036);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawBase = () => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.72, s * 0.85);
    ctx.lineTo(s * 0.72, s * 0.85);
    ctx.lineTo(s * 0.56, s * 0.58);
    ctx.lineTo(-s * 0.56, s * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  if (piece.type === 'p') {
    ctx.beginPath();
    ctx.arc(0, -s * 0.34, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.24, -s * 0.02);
    ctx.lineTo(s * 0.24, -s * 0.02);
    ctx.lineTo(s * 0.44, s * 0.58);
    ctx.lineTo(-s * 0.44, s * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawBase();
  } else if (piece.type === 'r') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.52, -s * 0.72);
    ctx.lineTo(-s * 0.28, -s * 0.72);
    ctx.lineTo(-s * 0.28, -s * 0.48);
    ctx.lineTo(-s * 0.12, -s * 0.48);
    ctx.lineTo(-s * 0.12, -s * 0.72);
    ctx.lineTo(s * 0.12, -s * 0.72);
    ctx.lineTo(s * 0.12, -s * 0.48);
    ctx.lineTo(s * 0.28, -s * 0.48);
    ctx.lineTo(s * 0.28, -s * 0.72);
    ctx.lineTo(s * 0.52, -s * 0.72);
    ctx.lineTo(s * 0.52, -s * 0.3);
    ctx.lineTo(s * 0.38, -s * 0.16);
    ctx.lineTo(s * 0.42, s * 0.58);
    ctx.lineTo(-s * 0.42, s * 0.58);
    ctx.lineTo(-s * 0.38, -s * 0.16);
    ctx.lineTo(-s * 0.52, -s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawBase();
  } else if (piece.type === 'n') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, s * 0.58);
    ctx.lineTo(-s * 0.42, s * 0.05);
    ctx.lineTo(-s * 0.62, -s * 0.18);
    ctx.lineTo(-s * 0.18, -s * 0.68);
    ctx.lineTo(s * 0.06, -s * 0.82);
    ctx.lineTo(s * 0.16, -s * 0.54);
    ctx.lineTo(s * 0.48, -s * 0.12);
    ctx.lineTo(s * 0.46, s * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawBase();
  } else if (piece.type === 'b') {
    ctx.beginPath();
    ctx.arc(0, -s * 0.74, s * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.6);
    ctx.quadraticCurveTo(s * 0.46, -s * 0.12, s * 0.28, s * 0.28);
    ctx.lineTo(s * 0.4, s * 0.58);
    ctx.lineTo(-s * 0.4, s * 0.58);
    ctx.lineTo(-s * 0.28, s * 0.28);
    ctx.quadraticCurveTo(-s * 0.46, -s * 0.12, 0, -s * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.12, -s * 0.16);
    ctx.lineTo(s * 0.14, s * 0.04);
    ctx.stroke();
    drawBase();
  } else if (piece.type === 'q') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.66, -s * 0.46);
    ctx.lineTo(-s * 0.34, s * 0.1);
    ctx.lineTo(-s * 0.22, -s * 0.62);
    ctx.lineTo(0, s * 0.04);
    ctx.lineTo(s * 0.22, -s * 0.62);
    ctx.lineTo(s * 0.34, s * 0.1);
    ctx.lineTo(s * 0.66, -s * 0.46);
    ctx.lineTo(s * 0.48, s * 0.58);
    ctx.lineTo(-s * 0.48, s * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    for (const [bx, by] of [[-0.66, -0.5], [-0.22, -0.68], [0.22, -0.68], [0.66, -0.5]]) {
      ctx.beginPath();
      ctx.arc(s * bx, s * by, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    drawBase();
  } else if (piece.type === 'k') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.9);
    ctx.lineTo(0, -s * 0.52);
    ctx.moveTo(-s * 0.18, -s * 0.72);
    ctx.lineTo(s * 0.18, -s * 0.72);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s * 0.54, -s * 0.12);
    ctx.quadraticCurveTo(-s * 0.58, -s * 0.52, -s * 0.18, -s * 0.44);
    ctx.quadraticCurveTo(0, -s * 0.62, s * 0.18, -s * 0.44);
    ctx.quadraticCurveTo(s * 0.58, -s * 0.52, s * 0.54, -s * 0.12);
    ctx.lineTo(s * 0.44, s * 0.58);
    ctx.lineTo(-s * 0.44, s * 0.58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    drawBase();
  }

  ctx.restore();
}

function drawMoveArrow(ctx, fromSq, toSq, x, y, sqSize, flipped) {
  const fromRC = squareToRowCol(fromSq, flipped);
  const toRC = squareToRowCol(toSq, flipped);
  if (!fromRC || !toRC) return;
  const x1 = x + (fromRC.col + 0.5) * sqSize;
  const y1 = y + (fromRC.row + 0.5) * sqSize;
  const x2 = x + (toRC.col + 0.5) * sqSize;
  const y2 = y + (toRC.row + 0.5) * sqSize;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < sqSize * 0.3) return;
  const ux = dx / len;
  const uy = dy / len;
  const head = sqSize * 0.32;
  const shaftEndX = x2 - ux * head * 0.75;
  const shaftEndY = y2 - uy * head * 0.75;

  ctx.save();
  ctx.strokeStyle = ARROW_COLOR;
  ctx.fillStyle = ARROW_COLOR;
  ctx.lineWidth = Math.max(5, sqSize * 0.14);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(shaftEndX - uy * head * 0.58, shaftEndY + ux * head * 0.58);
  ctx.lineTo(shaftEndX + uy * head * 0.58, shaftEndY - ux * head * 0.58);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* ── 4 Pure-Canvas Card Builders ──────────────────────────────────────────── */

export function renderGameReviewCard(rawData, { dpr = DEFAULT_CARD_DPR } = {}) {
  const data = normalizeGameReviewCardData(rawData);
  const { canvas, ctx } = createCanvasElement(SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT, dpr);
  drawCardFrame(ctx, 'Game Review', `${data.opening}${data.eco ? ` · ${data.eco}` : ''}`);

  // Matchup header
  ctx.font = '700 38px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.fillStyle = CARD_TEXT;
  const whiteLabel = `${data.white}${data.whiteRating ? ` (${Math.round(data.whiteRating)})` : ''}`;
  const blackLabel = `${data.black}${data.blackRating ? ` (${Math.round(data.blackRating)})` : ''}`;
  ctx.fillText(fitText(ctx, `${whiteLabel} vs ${blackLabel}`, 880), 60, 128);

  // Result pill
  roundRect(ctx, 990, 92, 150, 48, 24);
  ctx.fillStyle = CARD_ACCENT_SOFT;
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
  ctx.stroke();
  ctx.font = '700 22px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = CARD_ACCENT;
  const resW = ctx.measureText(data.result).width;
  ctx.fillText(data.result, 990 + (150 - resW) / 2, 124);

  // Accuracy & Game Rating cards
  const drawSideTile = (x, label, acc, rating) => {
    roundRect(ctx, x, 168, 520, 150, 16);
    ctx.fillStyle = CARD_SURFACE;
    ctx.fill();
    ctx.strokeStyle = CARD_BORDER;
    ctx.stroke();

    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = CARD_MUTED;
    ctx.fillText(fitText(ctx, label, 480), x + 28, 206);

    ctx.font = '700 58px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = CARD_TEXT;
    ctx.fillText(acc !== null ? `${acc.toFixed(1)}%` : '—', x + 28, 278);

    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = CARD_DIM;
    ctx.fillText('Accuracy', x + 28, 302);

    ctx.font = '700 34px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = CARD_ACCENT;
    ctx.fillText(rating !== null ? `${Math.round(rating)}` : '—', x + 320, 268);
    ctx.font = '600 14px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = CARD_DIM;
    ctx.fillText('Est. Game Rating', x + 320, 294);
  };
  drawSideTile(60, `WHITE · ${data.white}`, data.whiteAccuracy, data.whiteGameRating);
  drawSideTile(620, `BLACK · ${data.black}`, data.blackAccuracy, data.blackGameRating);

  // Move classification tally strip
  const tallies = [
    ['brilliant', '!!', 'Brilliant', data.counts.brilliant],
    ['great', '!', 'Great', data.counts.great],
    ['best', '★', 'Best', data.counts.best],
    ['inaccuracy', '?!', 'Inacc.', data.counts.inaccuracy],
    ['mistake', '?', 'Mistake', data.counts.mistake],
    ['blunder', '??', 'Blunder', data.counts.blunder]
  ];
  const pillW = 168;
  tallies.forEach(([tier, sym, label, count], idx) => {
    const px = 60 + idx * (pillW + 14.4);
    roundRect(ctx, px, 344, pillW, 74, 14);
    ctx.fillStyle = CARD_SURFACE_ALT;
    ctx.fill();
    ctx.fillStyle = tierColor(tier);
    ctx.font = '700 20px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillText(`${sym} ${count}`, px + 18, 379);
    ctx.fillStyle = CARD_MUTED;
    ctx.font = '600 13px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillText(label, px + 18, 402);
  });

  // Mini eval-advantage sparkline
  roundRect(ctx, 60, 442, 1080, 102, 14);
  ctx.fillStyle = CARD_SURFACE;
  ctx.fill();
  ctx.strokeStyle = CARD_BORDER;
  ctx.stroke();

  const midY = 493;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(84, midY);
  ctx.lineTo(1116, midY);
  ctx.stroke();

  if (data.evalCurve.length >= 2) {
    const stepX = (1116 - 84) / Math.max(1, data.evalCurve.length - 1);
    ctx.beginPath();
    ctx.moveTo(84, midY);
    data.evalCurve.forEach((v, idx) => {
      ctx.lineTo(84 + idx * stepX, midY - v * 36);
    });
    ctx.lineTo(84 + (data.evalCurve.length - 1) * stepX, midY);
    ctx.closePath();
    ctx.fillStyle = 'rgba(52, 211, 153, 0.22)';
    ctx.fill();

    ctx.beginPath();
    data.evalCurve.forEach((v, idx) => {
      const px = 84 + idx * stepX;
      const py = midY - v * 36;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = CARD_ACCENT;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  } else {
    ctx.font = '600 14px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = CARD_DIM;
    ctx.fillText('Evaluation advantage curve', 84, midY + 5);
  }

  return {
    canvas,
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    filename: buildShareFilename('review'),
    caption: `${data.white} vs ${data.black} (${data.result}) — reviewed on ChessCrate`
  };
}

export function renderMoveSpotlightCard(rawData, { dpr = DEFAULT_CARD_DPR } = {}) {
  const data = normalizeMoveSpotlightCardData(rawData);
  const { canvas, ctx } = createCanvasElement(SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT, dpr);
  drawCardFrame(ctx, 'Move Spotlight', data.opening || data.players || '');

  // Draw crisp 8x8 board on left
  const boardSize = 440;
  const bx = 60;
  const by = 104;
  const sq = boardSize / 8;
  const flipped = data.orientation === 'b';
  const parsed = parseFenGrid(data.fen);
  const fromRC = squareToRowCol(data.from, flipped);
  const toRC = squareToRowCol(data.to, flipped);

  roundRect(ctx, bx - 6, by - 6, boardSize + 12, boardSize + 12, 12);
  ctx.fillStyle = CARD_SURFACE;
  ctx.fill();

  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const sx = bx + c * sq;
      const sy = by + r * sq;
      const isLight = (r + c) % 2 === 0;
      ctx.fillStyle = isLight ? BOARD_LIGHT : BOARD_DARK;
      ctx.fillRect(sx, sy, sq, sq);
      if ((fromRC && fromRC.row === r && fromRC.col === c) || (toRC && toRC.row === r && toRC.col === c)) {
        ctx.fillStyle = SQUARE_HIGHLIGHT;
        ctx.fillRect(sx, sy, sq, sq);
      }
      const gridRow = flipped ? 7 - r : r;
      const gridCol = flipped ? 7 - c : c;
      const piece = parsed.grid[gridRow]?.[gridCol];
      if (piece) drawVectorPiece(ctx, piece, sx + sq / 2, sy + sq / 2, sq);
    }
  }
  if (data.from && data.to) drawMoveArrow(ctx, data.from, data.to, bx, by, sq, flipped);

  // Right side panel
  const rx = 556;
  const accent = tierColor(data.type);
  roundRect(ctx, rx, 114, 210, 44, 22);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.font = '700 18px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#09110d';
  ctx.fillText(`${data.symbol} ${data.badgeLabel}`, rx + 22, 143);

  const movePrefix = data.moveNumber !== null ? `${Math.round(data.moveNumber)}${data.color === 'b' ? '...' : '.'} ` : '';
  ctx.font = '700 68px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = CARD_TEXT;
  ctx.fillText(fitText(ctx, `${movePrefix}${data.san}`, 580), rx, 240);

  roundRect(ctx, rx, 276, 560, 86, 14);
  ctx.fillStyle = CARD_SURFACE;
  ctx.fill();
  ctx.strokeStyle = CARD_BORDER;
  ctx.stroke();
  ctx.font = '600 15px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.fillStyle = CARD_MUTED;
  ctx.fillText('Evaluation shift', rx + 24, 308);
  ctx.font = '700 30px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = tierTextColor(data.type);
  ctx.fillText(`${data.evalBefore}  →  ${data.evalAfter}`, rx + 24, 344);

  if (data.note) {
    ctx.font = '500 22px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = CARD_TEXT;
    const words = data.note.split(' ');
    let line = '';
    let ly = 416;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > 560 && line) {
        ctx.fillText(line, rx, ly);
        line = word;
        ly += 32;
        if (ly > 500) break;
      } else {
        line = test;
      }
    }
    if (line && ly <= 500) ctx.fillText(line, rx, ly);
  }

  return {
    canvas,
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    filename: buildShareFilename('move'),
    caption: `${movePrefix}${data.san} (${data.badgeLabel}) — ChessCrate Move Spotlight`
  };
}

export function renderChessDnaCard(rawData, { dpr = DEFAULT_CARD_DPR } = {}) {
  const data = normalizeChessDnaCardData(rawData);
  const { canvas, ctx } = createCanvasElement(SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT, dpr);
  drawCardFrame(ctx, 'Chess DNA Profile', `${data.gamesAnalyzed} game${data.gamesAnalyzed === 1 ? '' : 's'} analyzed`);

  ctx.font = '700 44px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.fillStyle = CARD_TEXT;
  ctx.fillText(fitText(ctx, data.playerName, 760), 60, 134);

  // Est. Elo badge
  roundRect(ctx, 900, 88, 240, 82, 16);
  ctx.fillStyle = CARD_SURFACE;
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.4)';
  ctx.stroke();
  ctx.font = '600 13px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.fillStyle = CARD_MUTED;
  ctx.fillText('EST. DNA RATING', 926, 118);
  ctx.font = '700 38px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = CARD_ACCENT;
  ctx.fillText(data.estimatedElo !== null ? `${Math.round(data.estimatedElo)}` : '—', 926, 156);

  // 5-pillar horizontal bars
  const startY = 216;
  const rowH = 58;
  data.pillars.forEach((p, idx) => {
    const ry = startY + idx * rowH;
    ctx.font = '600 20px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = CARD_TEXT;
    ctx.fillText(fitText(ctx, p.label, 210), 60, ry + 26);

    roundRect(ctx, 290, ry + 8, 690, 22, 11);
    ctx.fillStyle = CARD_SURFACE_ALT;
    ctx.fill();

    const pct = p.score !== null ? Math.max(4, Math.min(100, p.score)) : 0;
    if (pct > 0) {
      const barTier = p.band === 'strength' ? 'best' : p.band === 'weakness' ? 'blunder' : p.band === 'watch' ? 'inaccuracy' : 'great';
      roundRect(ctx, 290, ry + 8, Math.round((690 * pct) / 100), 22, 11);
      ctx.fillStyle = tierColor(barTier);
      ctx.fill();
    }

    ctx.font = '700 20px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = CARD_TEXT;
    const rightVal = p.elo !== null ? `${p.elo} Elo` : (p.score !== null ? `${p.score}/100` : '—');
    ctx.fillText(rightVal, 1006, ry + 26);
  });

  // Strongest & focus-next pills
  if (data.strongest) {
    roundRect(ctx, 60, 504, 520, 48, 12);
    ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
    ctx.fill();
    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = CARD_ACCENT;
    ctx.fillText(fitText(ctx, `Strongest: ${data.strongest}`, 480), 82, 534);
  }
  if (data.focusNext) {
    roundRect(ctx, 620, 504, 520, 48, 12);
    ctx.fillStyle = CARD_SURFACE;
    ctx.fill();
    ctx.font = '600 16px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = tierTextColor('inaccuracy');
    ctx.fillText(fitText(ctx, `Focus next: ${data.focusNext}`, 480), 642, 534);
  }

  return {
    canvas,
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    filename: buildShareFilename('dna'),
    caption: `${data.playerName} Chess DNA Profile — ChessCrate`
  };
}

export function renderTrainingMilestoneCard(rawData, { dpr = DEFAULT_CARD_DPR } = {}) {
  const data = normalizeTrainingMilestoneCardData(rawData);
  const { canvas, ctx } = createCanvasElement(SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT, dpr);
  drawCardFrame(ctx, 'Training Milestone', data.syzygyVerified ? 'Syzygy-Verified Endgame' : 'ChessCrate Training');

  if (data.syzygyVerified) {
    roundRect(ctx, 880, 52, 260, 38, 19);
    ctx.fillStyle = CARD_ACCENT_SOFT;
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
    ctx.stroke();
    ctx.font = '700 14px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = CARD_ACCENT;
    ctx.fillText('SYZYGY-VERIFIED', 928, 76);
  }

  ctx.font = '700 50px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.fillStyle = CARD_TEXT;
  ctx.fillText(fitText(ctx, data.title, 1080), 60, 178);

  if (data.subtitle) {
    ctx.font = '500 24px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = CARD_MUTED;
    ctx.fillText(fitText(ctx, data.subtitle, 1080), 60, 224);
  }

  roundRect(ctx, 60, 290, 520, 190, 18);
  ctx.fillStyle = CARD_SURFACE;
  ctx.fill();
  ctx.strokeStyle = CARD_BORDER;
  ctx.stroke();
  ctx.font = '600 18px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
  ctx.fillStyle = CARD_MUTED;
  ctx.fillText(data.primaryStatLabel.toUpperCase(), 96, 338);
  ctx.font = '700 76px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillStyle = CARD_ACCENT;
  ctx.fillText(data.primaryStatValue, 96, 434);

  if (data.secondaryStatLabel || data.secondaryStatValue) {
    roundRect(ctx, 620, 290, 520, 190, 18);
    ctx.fillStyle = CARD_SURFACE;
    ctx.fill();
    ctx.strokeStyle = CARD_BORDER;
    ctx.stroke();
    ctx.font = '600 18px "Plus Jakarta Sans", system-ui, -apple-system, sans-serif';
    ctx.fillStyle = CARD_MUTED;
    ctx.fillText((data.secondaryStatLabel || 'DETAIL').toUpperCase(), 656, 338);
    ctx.font = '700 76px "IBM Plex Mono", ui-monospace, monospace';
    ctx.fillStyle = CARD_TEXT;
    ctx.fillText(data.secondaryStatValue || '—', 656, 434);
  }

  return {
    canvas,
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    filename: buildShareFilename(data.kind),
    caption: `${data.title} — ${data.primaryStatValue} ${data.primaryStatLabel} on ChessCrate`
  };
}

/* ── Cross-platform Share / Clipboard / Download utility ──────────────────── */

function canvasToPngBlob(canvas) {
  if (!canvas) return Promise.reject(new Error('No canvas supplied'));
  if (typeof canvas.convertToBlob === 'function') {
    return canvas.convertToBlob({ type: 'image/png' });
  }
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode PNG blob.'));
      }, 'image/png');
    } catch (error) {
      reject(error);
    }
  });
}

export function canNativeShareFiles(nav = typeof navigator !== 'undefined' ? navigator : null) {
  if (!nav || typeof nav.canShare !== 'function' || typeof nav.share !== 'function' || typeof File === 'undefined') {
    return false;
  }
  try {
    const probe = new File([new Uint8Array([137, 80, 78, 71])], 'probe.png', { type: 'image/png' });
    return Boolean(nav.canShare({ files: [probe] }));
  } catch (_error) {
    return false;
  }
}

/**
 * Copy, share, or download a rendered Canvas share card.
 *
 * Safari/WebKit invariant: when copying, `navigator.clipboard.write` is called
 * synchronously with `new ClipboardItem({ 'image/png': blobPromise })` — NO
 * `await` happens before `clipboard.write` so the user-gesture token survives.
 */
export async function exportShareCard(rendered, {
  mode = 'auto',
  filename = '',
  caption = '',
  nav = typeof navigator !== 'undefined' ? navigator : null,
  doc = typeof document !== 'undefined' ? document : null,
  urlApi = typeof URL !== 'undefined' ? URL : null,
  ClipboardItemCtor = typeof ClipboardItem !== 'undefined' ? ClipboardItem : null
} = {}) {
  const canvas = rendered?.canvas || rendered;
  const outName = filename || rendered?.filename || buildShareFilename('card');
  const outCaption = caption || rendered?.caption || 'ChessCrate';
  if (!canvas) return { ok: false, method: 'none', status: 'Unavailable' };

  const blobPromise = canvasToPngBlob(canvas);

  // 1. Explicit copy or ClipboardItem promise-passing (Safari-safe, zero await before write!)
  if (mode === 'copy') {
    if (nav?.clipboard?.write && ClipboardItemCtor) {
      try {
        const item = new ClipboardItemCtor({ 'image/png': blobPromise });
        await nav.clipboard.write([item]);
        return { ok: true, method: 'clipboard', status: 'Copied' };
      } catch (_error) {
        // Fall through to download fallback
      }
    }
    mode = 'download';
  }

  // 2. Native mobile share sheet (Android Chrome / iOS Safari)
  if ((mode === 'share' || mode === 'auto') && nav?.canShare && nav?.share && typeof File !== 'undefined') {
    try {
      const blob = await blobPromise;
      const file = new File([blob], outName, { type: 'image/png' });
      if (nav.canShare({ files: [file] })) {
        await nav.share({ files: [file], title: 'ChessCrate', text: outCaption });
        return { ok: true, method: 'share', status: 'Shared' };
      }
    } catch (error) {
      if (error?.name === 'AbortError') return { ok: false, method: 'share', status: 'Cancelled' };
      // Fall through to download
    }
  }

  // 3. Reliable PNG download fallback with immediate revokeObjectURL cleanup
  if (doc?.createElement && urlApi?.createObjectURL) {
    try {
      const blob = await blobPromise;
      const objectUrl = urlApi.createObjectURL(blob);
      const link = doc.createElement('a');
      link.href = objectUrl;
      link.download = outName;
      if (doc.body?.appendChild) doc.body.appendChild(link);
      link.click?.();
      link.remove?.();
      if (urlApi.revokeObjectURL) urlApi.revokeObjectURL(objectUrl);
      return { ok: true, method: 'download', status: 'Saved PNG' };
    } catch (_error) {
      return { ok: false, method: 'download', status: 'Unavailable' };
    }
  }

  return { ok: false, method: 'none', status: 'Unavailable' };
}
