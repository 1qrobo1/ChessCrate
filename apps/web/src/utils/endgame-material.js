import { Chess } from 'chess.js';

const PIECE_NAMES = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn' };
const PIECE_NAMES_PL = { q: 'Queens', r: 'Rooks', b: 'Bishops', n: 'Knights', p: 'Pawns' };
const PIECE_ORDER = ['q', 'r', 'b', 'n', 'p'];
const PIECE_GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };

export const ENDGAME_GROUP_DEFS = Object.freeze([
  {
    id: 'pawn',
    label: 'Pawn endgames',
    glyph: '♟',
    core: [
      'Pawn vs Bare King',
      'Pawn vs Pawn',
      '2 Pawns vs Bare King',
      '2 Pawns vs Pawn',
      '2 Pawns vs 2 Pawns',
    ],
  },
  {
    id: 'rook',
    label: 'Rook endgames',
    glyph: '♜',
    core: [
      'Rook vs Pawn',
      'Rook vs 2 Pawns',
      'Rook vs Rook',
      'Rook & Pawn vs Rook',
      'Rook & Pawn vs Rook & Pawn',
      'Rook & 2 Pawns vs Rook',
      'Rook & 2 Pawns vs Rook & Pawn',
    ],
  },
  {
    id: 'queen',
    label: 'Queen endgames',
    glyph: '♛',
    core: [
      'Queen vs Pawn',
      'Queen vs 2 Pawns',
      'Queen vs Queen',
      'Queen & Pawn vs Queen',
      'Queen & Pawn vs Queen & Pawn',
    ],
  },
  {
    id: 'knight',
    label: 'Knight endgames',
    glyph: '♞',
    core: [
      'Knight vs Pawn',
      'Knight vs 2 Pawns',
    ],
  },
  {
    id: 'bishop',
    label: 'Bishop endgames',
    glyph: '♝',
    core: [
      'Bishop & Pawn vs Bishop',
      'Bishop & 2 Pawns vs Bishop',
    ],
  },
  {
    id: 'conversion',
    label: 'Other & Mates',
    glyph: '♚',
    core: [],
  },
]);

function sideCode(counts) {
  const parts = [];
  for (const key of PIECE_ORDER) {
    if (counts[key] === 1) parts.push(key.toUpperCase());
    else if (counts[key] > 1) parts.push(`${counts[key]}${key.toUpperCase()}`);
  }
  return parts.length ? parts.join('+') : 'K';
}

function sideWords(counts) {
  const parts = [];
  for (const key of PIECE_ORDER) {
    if (counts[key] === 1) parts.push(PIECE_NAMES[key]);
    else if (counts[key] > 1) parts.push(`${counts[key]} ${PIECE_NAMES_PL[key]}`);
  }
  if (!parts.length) return 'Bare King';
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(', ')} & ${parts[parts.length - 1]}`;
}

export function formatMaterialIcons(materialLabel = '') {
  const sides = String(materialLabel).split(/\s+vs\s+/i);
  if (sides.length !== 2) return materialLabel;
  const renderSide = (text) => {
    const tokens = [];
    const cleaned = text.trim();
    if (/^bare king$/i.test(cleaned)) return '♚';
    const parts = cleaned.split(/\s*,\s*|\s*&\s*/).filter(Boolean);
    const hasPiece = parts.some((p) => /(queen|rook|bishop|knight)/i.test(p));
    if (!hasPiece) tokens.push('♚');
    for (const part of parts) {
      const m = part.match(/^(\d+)?\s*(queen|rook|bishop|knight|pawn)s?$/i);
      if (!m) continue;
      const count = m[1] ? Number(m[1]) : 1;
      const type = m[2].toLowerCase();
      const ch = type === 'knight' ? 'n' : type[0];
      const glyph = PIECE_GLYPH[ch] || '';
      if (count <= 3) tokens.push(glyph.repeat(count));
      else tokens.push(`${count}${glyph}`);
    }
    return tokens.join(' ') || cleaned;
  };
  return `${renderSide(sides[0])} vs ${renderSide(sides[1])}`;
}

export function classifyStudyGroup(study) {
  const explicit = String(study?.group || '').toLowerCase();
  if (['pawn', 'rook', 'queen', 'knight', 'bishop', 'conversion'].includes(explicit)) {
    return explicit;
  }
  const label = String(study?.materialLabel || '').toLowerCase();
  const cat = String(study?.category || '').toLowerCase();
  if (cat === 'conversion') return 'conversion';
  if (label.includes('queen')) return 'queen';
  if (label.includes('rook')) return 'rook';
  if (label.includes('knight') && !label.includes('bishop')) return 'knight';
  if (label.includes('bishop') && !label.includes('knight')) return 'bishop';
  if (label.includes('bishop') && label.includes('knight')) return 'conversion';
  if (label.includes('pawn') && !/(queen|rook|bishop|knight)/.test(label)) return 'pawn';
  if (cat === 'pawn' || cat === 'rook' || cat === 'queen') return cat;
  return 'conversion';
}

export function describeEndgameMaterial(fen) {
  let chess;
  try {
    chess = new Chess(fen);
  } catch (_err) {
    return {
      turn: String(fen || '').split(' ')[1] === 'b' ? 'b' : 'w',
      materialKey: 'Endgame',
      materialLabel: 'Endgame',
      exactSideLabel: 'Endgame',
      pieceCount: 0,
    };
  }
  const cnt = {
    w: { q: 0, r: 0, b: 0, n: 0, p: 0 },
    b: { q: 0, r: 0, b: 0, n: 0, p: 0 },
  };
  let pieceCount = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (!sq) continue;
      pieceCount++;
      if (sq.type !== 'k') cnt[sq.color][sq.type]++;
    }
  }
  const wCode = sideCode(cnt.w);
  const bCode = sideCode(cnt.b);
  const wWords = sideWords(cnt.w);
  const bWords = sideWords(cnt.b);

  // Piece-bearing side first so labels always read naturally ("Bishop vs 3 Pawns", "Knight vs 3 Pawns").
  const wPieces = cnt.w.q * 900 + cnt.w.r * 500 + cnt.w.b * 310 + cnt.w.n * 300;
  const bPieces = cnt.b.q * 900 + cnt.b.r * 500 + cnt.b.b * 310 + cnt.b.n * 300;
  const wFirst = wPieces !== bPieces
    ? wPieces > bPieces
    : (cnt.w.p !== cnt.b.p ? cnt.w.p > cnt.b.p : wCode <= bCode);

  const firstCode = wFirst ? wCode : bCode;
  const secondCode = wFirst ? bCode : wCode;
  const firstWords = wFirst ? wWords : bWords;
  const secondWords = wFirst ? bWords : wWords;

  return {
    turn: chess.turn(),
    materialKey: `${firstCode === 'K' ? 'K' : 'K+' + firstCode} vs ${secondCode === 'K' ? 'K' : 'K+' + secondCode}`,
    materialLabel: `${firstWords} vs ${secondWords}`,
    exactSideLabel: `${wWords} vs ${bWords}`,
    pieceCount,
  };
}

export function inferEndgameObjective(item) {
  const explicit = String(item?.objective || '').toLowerCase();
  if (['win', 'draw', 'mate', 'hold'].includes(explicit)) {
    return explicit === 'hold' ? 'draw' : explicit;
  }
  const meta = `${item?.players || ''} ${item?.title || ''}`.toLowerCase();
  const full = `${meta} ${item?.goal || ''}`.toLowerCase();

  // Respect explicit outcome markers in metadata ("· Win", "· Draw", "· Mate").
  if (/[·|—-]\s*win\b/.test(meta)) return 'win';
  if (/[·|—-]\s*draw\b/.test(meta)) return 'draw';
  if (/[·|—-]\s*(?:check)?mate\b/.test(meta)) return 'mate';

  // Strip negated/defensive warnings inside winning descriptions so phrases like
  // "avoid stalemate", "stop stalemate", "escaping perpetual checks", "shelter from
  // perpetual checks", or "beats stalemate" do not misclassify winning studies as draws.
  const scrubbed = full
    .replace(/\b(?:avoid|stop|prevent|escape|escaping|shelter(?:\s+\w+){0,3}\s+from|beats?|beware(?:\s+of)?|without)\s+(?:a\s+|an\s+|the\s+|black’s\s+|black's\s+|white’s\s+|white's\s+|any\s+)?(?:stalemate|perpetual(?:\s+checks?)?)\b/g, ' ')
    .replace(/\b(?:avoid|prevent|without)\s+(?:being\s+)?(?:check)?mated?\b/g, ' ');

  if (/\b(checkmate|ladder mate|box technique|corner checkmate|w-maneuver mate)\b/.test(meta)
    || (/\b(checkmate|mate)\b/.test(meta) && !/\b(draw|stalemate|fortress|hold|avoid|escape|escaping|perpetual)\b/.test(meta))) {
    return 'mate';
  }
  if (/\b(draw|stalemate|fortress|hold|philidor|vancura|wrong[- ]color|perpetual|short[- ]side)\b/.test(scrubbed)) {
    return 'draw';
  }
  if (/\b(checkmate|mate)\b/.test(scrubbed) && !/\bmating net\b/.test(scrubbed)) {
    return 'mate';
  }
  return 'win';
}

export function formatEndgamePrompt(turn, objective) {
  const side = turn === 'b' ? 'Black' : 'White';
  if (objective === 'draw') return `${side} to play for a draw`;
  if (objective === 'mate') return `${side} to play and checkmate`;
  if (objective === 'win') return `${side} to play and win`;
  return `${side} to play`;
}

export function formatStandardEval(evalText, turn = 'w') {
  const raw = String(evalText || '').trim();
  if (!raw) return '';
  if (/^[-+]?0(\.0+)?$/.test(raw)) return '0.0';
  if (/^M(\d+)$/i.test(raw)) {
    const n = raw.replace(/^M/i, '');
    return turn === 'b' ? `-M${n}` : `M${n}`;
  }
  const num = Number(raw);
  if (!Number.isFinite(num)) return raw;
  const whiteRel = turn === 'b' ? -num : num;
  if (Math.abs(whiteRel) < 0.05) return '0.0';
  return `${whiteRel > 0 ? '+' : ''}${whiteRel.toFixed(1)}`;
}

export function normalizeEndgameStudy(item) {
  const mat = item?.materialLabel && item?.turn
    ? {
        turn: item.turn,
        materialKey: item.materialKey || item.materialLabel,
        materialLabel: item.materialLabel,
        exactSideLabel: item.exactSideLabel || item.materialLabel,
        pieceCount: item.pieceCount || 0,
      }
    : describeEndgameMaterial(item?.fen);
  const objective = inferEndgameObjective(item);
  const promptLabel = item?.promptLabel || formatEndgamePrompt(mat.turn, objective);
  const group = classifyStudyGroup({ ...item, materialLabel: mat.materialLabel });
  return {
    ...item,
    group,
    category: item?.category || item?.type || (group === 'knight' || group === 'bishop' ? 'minor' : group),
    turn: mat.turn,
    materialKey: mat.materialKey,
    materialLabel: mat.materialLabel,
    exactSideLabel: mat.exactSideLabel,
    pieceCount: mat.pieceCount,
    objective,
    promptLabel,
  };
}

export function buildMaterialFilterOptions(studies = []) {
  const map = new Map();
  for (const s of studies) {
    const label = s.materialLabel || 'Endgame';
    const current = map.get(label) || { label, count: 0, draws: 0, wins: 0, mates: 0 };
    current.count += 1;
    if (s.objective === 'draw') current.draws += 1;
    else if (s.objective === 'mate') current.mates += 1;
    else current.wins += 1;
    map.set(label, current);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}

export function buildEndgameGroupTree(studies = []) {
  return ENDGAME_GROUP_DEFS.map((def) => {
    const items = studies.filter((s) => classifyStudyGroup(s) === def.id);
    const coreSet = new Set(def.core);
    const counts = new Map();
    for (const s of items) {
      const lbl = s.materialLabel || 'Endgame';
      counts.set(lbl, (counts.get(lbl) || 0) + 1);
    }
    const coreItems = def.core.map((label) => ({
      label,
      icons: formatMaterialIcons(label),
      count: counts.get(label) || 0,
    })).filter((entry) => entry.count > 0);
    const otherItems = [...counts.entries()]
      .filter(([label]) => !coreSet.has(label))
      .map(([label, count]) => ({
        label,
        icons: formatMaterialIcons(label),
        count,
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return {
      ...def,
      total: items.length,
      coreItems,
      otherItems,
      otherTotal: otherItems.reduce((sum, x) => sum + x.count, 0),
    };
  }).filter((g) => g.total > 0);
}
