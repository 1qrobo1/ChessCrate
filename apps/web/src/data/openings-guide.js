// Featured Opening Dossier data: Opening Directory cards and per-opening
// dossiers. Variation lines come from the bundled CC0 Lichess ECO catalog
// (@openchesscoach/core). Model games are real historical master scores.
// All moves are replayed with chess.js when this module loads.

import { Chess } from 'chess.js';
import core from '@openchesscoach/core';
import { OPENING_MODEL_GAMES } from './opening-model-games.js';

const { ECO_CATALOG = [] } = core;

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const OPENING_STYLE_OPTIONS = Object.freeze([
  'Solid',
  'Sharp',
  'Strategic',
  'Hypermodern',
  'Gambit'
]);

export const OPENING_COLOR_OPTIONS = Object.freeze([
  { id: 'all', label: 'All' },
  { id: 'white', label: 'White' },
  { id: 'black', label: 'Black' }
]);

export const STRATEGY_OVERLAY_TYPES = Object.freeze([
  { id: 'white', label: 'White’s Typical Pawn Breaks' },
  { id: 'black', label: 'Black’s Typical Pawn Breaks' },
  { id: 'key', label: 'Key Structure & Squares' }
]);

const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function prettyLine(sans) {
  let out = '';
  sans.forEach((san, index) => {
    if (index % 2 === 0) out += `${index / 2 + 1}. ${san} `;
    else out += `${san} `;
  });
  return out.trim();
}

export function parseSanLine(lineSan, startFen = START_FEN) {
  const tokens = String(lineSan || '')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\([^()]*\)/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const chess = new Chess(startFen);
  const moves = [];
  const positions = [chess.fen()];
  for (const token of tokens) {
    if (/^\d+\.(\.\.)?$/.test(token) || /^(\*|1-0|0-1|1\/2-1\/2)$/.test(token)) continue;
    let sanToken = token;
    const inline = token.match(/^\d+\.(\.\.)?(.+)$/);
    if (inline) sanToken = inline[2];
    if (/^\d+\.\.\.$/.test(sanToken) || !sanToken) continue;
    const played = chess.move(sanToken);
    if (!played) throw new Error(`Illegal move "${sanToken}" in line: ${lineSan}`);
    moves.push({
      san: played.san,
      uci: `${played.from}${played.to}${played.promotion || ''}`,
      from: played.from,
      to: played.to,
      promotion: played.promotion || '',
      color: played.color,
      piece: played.piece,
      captured: played.captured || '',
      fenBefore: positions[positions.length - 1],
      fenAfter: chess.fen()
    });
    positions.push(chess.fen());
  }
  return { moves, positions, finalFen: chess.fen() };
}

function pgnToMoves(pgn) {
  try {
    const chess = new Chess();
    chess.loadPgn(String(pgn || ''));
    const history = chess.history({ verbose: true });
    if (!history.length) return null;
    const replay = new Chess();
    const moves = [];
    const positions = [replay.fen()];
    for (const move of history) {
      const played = replay.move({
        from: move.from,
        to: move.to,
        ...(move.promotion ? { promotion: move.promotion } : {})
      });
      if (!played) return null;
      moves.push({
        san: played.san,
        uci: `${played.from}${played.to}${played.promotion || ''}`,
        from: played.from,
        to: played.to,
        promotion: played.promotion || '',
        color: played.color
      });
      positions.push(replay.fen());
    }
    return { moves, positions, headers: chess.getHeaders() };
  } catch (_error) {
    return null;
  }
}

function inEcoRanges(eco, ranges = []) {
  const code = String(eco || '').toUpperCase();
  if (!code) return false;
  return ranges.some((range) => code >= range.start && code <= range.end);
}

function resolveVariation(variationDef) {
  const prefix = variationDef.movesPrefix;
  const exact = ECO_CATALOG.find((row) => row[0] === variationDef.eco && row[2] === prefix);
  const byPrefix = ECO_CATALOG.find((row) => row[0] === variationDef.eco && row[2].startsWith(prefix));
  const hit = exact || byPrefix;
  if (!hit) throw new Error(`ECO line not found for variation ${variationDef.id} (${variationDef.eco})`);
  const parsed = parseSanLine(hit[2]);
  return {
    id: variationDef.id,
    name: variationDef.name,
    eco: hit[0],
    ecoName: hit[1],
    lineSan: prettyLine(parsed.moves.map((move) => move.san)),
    movesSan: parsed.moves.map((move) => move.san),
    movesUci: parsed.moves.map((move) => move.uci),
    moves: parsed.moves,
    positions: parsed.positions,
    finalFen: parsed.finalFen
  };
}

function materialFor(chess, color) {
  let total = 0;
  for (const row of chess.board()) {
    for (const sq of row) {
      if (sq && sq.color === color) total += PIECE_VALUES[sq.type] || 0;
    }
  }
  return total;
}

function buildTrap(trapDef) {
  const parsed = parseSanLine(trapDef.movesSan);
  const start = new Chess();
  const startW = materialFor(start, 'w');
  const startB = materialFor(start, 'b');
  const end = new Chess(parsed.finalFen);
  const gainWhite = (materialFor(end, 'w') - startW) - (materialFor(end, 'b') - startB);
  const materialGain = trapDef.winningSide === 'w' ? gainWhite : -gainWhite;
  return {
    id: trapDef.id,
    title: trapDef.title,
    winningSide: trapDef.winningSide,
    movesSan: trapDef.movesSan,
    lesson: trapDef.lesson,
    movesSanList: parsed.moves.map((move) => move.san),
    movesUci: parsed.moves.map((move) => move.uci),
    moves: parsed.moves,
    positions: parsed.positions,
    finalFen: parsed.finalFen,
    isCheckmate: end.isCheckmate(),
    materialGain
  };
}

const OPENING_DEFS = [
  {
    slug: 'sicilian',
    name: 'Sicilian Defense',
    color: 'black',
    styles: ['Sharp', 'Strategic'],
    complexity: 'High',
    goodFor: ['Blitz', 'Rapid', 'Classical'],
    startingMoves: '1. e4 c5',
    startingMovesSan: ['e4', 'c5'],
    ecoRanges: [{ start: 'B20', end: 'B99' }],
    ecoRange: 'B20–B99',
    familyRe: '^Sicilian Defense',
    matchNames: ['Sicilian'],
    notablePlayers: ['Bobby Fischer', 'Garry Kasparov', 'Magnus Carlsen'],
    tags: ['open game', 'asymmetric', 'counterattack', 'najdorf', 'dragon'],
    variations: [
      { id: 'najdorf', name: 'Najdorf Variation', eco: 'B90', movesPrefix: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6' },
      { id: 'dragon-yugoslav', name: 'Dragon, Yugoslav Attack', eco: 'B76', movesPrefix: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6' },
      { id: 'sveshnikov', name: 'Sveshnikov Variation', eco: 'B33', movesPrefix: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5' },
      { id: 'alapin', name: 'Alapin Variation', eco: 'B22', movesPrefix: 'e4 c5 c3' },
      { id: 'closed-fianchetto', name: 'Closed, Fianchetto', eco: 'B24', movesPrefix: 'e4 c5 Nc3 Nc6 g3' }
    ],
    strategy: {
      variationId: 'najdorf',
      whitePawnBreaks: [
        { from: 'b2', to: 'b4' },
        { from: 'f2', to: 'f4' },
        { from: 'e4', to: 'e5' }
      ],
      blackPawnBreaks: [
        { from: 'b7', to: 'b5' },
        { from: 'd6', to: 'd5' },
        { from: 'e7', to: 'e5' }
      ],
      keySquares: ['d5', 'c6', 'e4', 'b4'],
      keyArrows: [
        { from: 'c3', to: 'd5' },
        { from: 'd4', to: 'f5' },
        { from: 'c1', to: 'e3' }
      ]
    },
    traps: [
      {
        id: 'magnus-smith',
        title: 'Magnus Smith Trap',
        winningSide: 'w',
        movesSan: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 Nc6 6. Bc4 g6 7. Nxc6 bxc6 8. e5 dxe5 9. Bxf7+ Kxf7 10. Qxd8',
        lesson: 'After 6...g6, 7.Nxc6 opens the b-file and 8.e5 hits the f6 knight; 8...dxe5? 9.Bxf7+! drags the king away from the queen on d8.'
      },
      {
        id: 'dragon-bb5',
        title: 'Dragon Bb5+ Trap',
        winningSide: 'w',
        movesSan: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 g6 6. Be3 Ng4 7. Bb5+ Bd7 8. Qxg4 Bxb5 9. Ndxb5',
        lesson: '6...Ng4? walks into 7.Bb5+; after 7...Bd7 8.Qxg4 the knight on g4 falls and 9.Ndxb5 restores the bishop.'
      },
      {
        id: 'siberian',
        title: 'Siberian Trap',
        winningSide: 'b',
        movesSan: '1. e4 c5 2. d4 cxd4 3. c3 dxc3 4. Nxc3 Nc6 5. Nf3 e6 6. Bc4 Qc7 7. O-O Nf6 8. Qe2 Ng4 9. h3 Nd4 10. Nxd4 Qh2#',
        lesson: '9.h3? kicks the knight but leaves h2 guarded only by the f3 knight; 9...Nd4! deflects it and 10...Qh2 is mate.'
      }
    ],
    relatedSlugs: ['french', 'caro-kann', 'alekhine', 'scandinavian']
  },
  {
    slug: 'french',
    name: 'French Defense',
    color: 'black',
    styles: ['Solid', 'Strategic'],
    complexity: 'Medium',
    goodFor: ['Rapid', 'Classical'],
    startingMoves: '1. e4 e6',
    startingMovesSan: ['e4', 'e6'],
    ecoRanges: [{ start: 'C00', end: 'C19' }],
    ecoRange: 'C00–C19',
    familyRe: '^French Defense',
    matchNames: ['French'],
    notablePlayers: ['Mikhail Botvinnik', 'Tigran Petrosian', 'Wolfgang Uhlmann'],
    tags: ['solid', 'pawn chains', 'counterattack', 'winawer'],
    variations: [
      { id: 'winawer', name: 'Winawer Variation', eco: 'C15', movesPrefix: 'e4 e6 d4 d5 Nc3 Bb4' },
      { id: 'advance', name: 'Advance Variation', eco: 'C02', movesPrefix: 'e4 e6 d4 d5 e5 c5 c3 Nc6' },
      { id: 'tarrasch', name: 'Tarrasch Variation', eco: 'C03', movesPrefix: 'e4 e6 d4 d5 Nd2' },
      { id: 'classical', name: 'Classical Variation', eco: 'C11', movesPrefix: 'e4 e6 d4 d5 Nc3 Nf6' },
      { id: 'exchange', name: 'Exchange Variation', eco: 'C01', movesPrefix: 'e4 e6 d4 d5 exd5 exd5 Nf3' }
    ],
    strategy: {
      variationId: 'advance',
      whitePawnBreaks: [
        { from: 'c3', to: 'c4' },
        { from: 'f2', to: 'f4' },
        { from: 'b2', to: 'b4' }
      ],
      blackPawnBreaks: [
        { from: 'c5', to: 'c4' },
        { from: 'f7', to: 'f6' },
        { from: 'g7', to: 'g5' }
      ],
      keySquares: ['d4', 'e5', 'c4', 'f6'],
      keyArrows: [
        { from: 'c1', to: 'd2' },
        { from: 'f1', to: 'd3' },
        { from: 'g1', to: 'f3' }
      ]
    },
    traps: [
      {
        id: 'bb5-queen-trap',
        title: 'Advance Bb5+ Queen Trap',
        winningSide: 'w',
        movesSan: '1. e4 e6 2. d4 d5 3. e5 c5 4. c3 Nc6 5. Nf3 Qb6 6. Bd3 cxd4 7. cxd4 Nxd4 8. Nxd4 Qxd4 9. Bb5+ Bd7 10. Bxd7+ Kxd7 11. Qxd4+',
        lesson: 'After 6...cxd4 7.cxd4 Nxd4? 8.Nxd4 Qxd4?? walks into 9.Bb5+; the check blocks the d-file and 11.Qxd4 wins the queen.'
      },
      {
        id: 'qe4-double-attack',
        title: 'Qe4 Double Attack',
        winningSide: 'w',
        movesSan: '1. e4 e6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nd7 5. Nf3 Ngf6 6. Nxf6+ Nxf6 7. Bd3 Be7 8. Qe2 O-O 9. Bg5 b6 10. Bxf6 Bxf6 11. Qe4 g6 12. Qxa8 c5 13. Qxa7',
        lesson: 'In the Rubinstein, 9...b6?? is too slow: 10.Bxf6 Bxf6 11.Qe4! hits h7 and the a8 rook at the same time.'
      }
    ],
    relatedSlugs: ['caro-kann', 'sicilian', 'alekhine', 'pirc-modern']
  },
  {
    slug: 'caro-kann',
    name: 'Caro-Kann Defense',
    color: 'black',
    styles: ['Solid', 'Strategic'],
    complexity: 'Low',
    goodFor: ['Blitz', 'Rapid', 'Classical'],
    startingMoves: '1. e4 c6',
    startingMovesSan: ['e4', 'c6'],
    ecoRanges: [{ start: 'B10', end: 'B19' }],
    ecoRange: 'B10–B19',
    familyRe: '^Caro-Kann Defense',
    matchNames: ['Caro-Kann'],
    notablePlayers: ['Anatoly Karpov', 'Péter Lékó', 'Magnus Carlsen'],
    tags: ['solid', 'classical', 'endgame-friendly', 'advance'],
    variations: [
      { id: 'classical', name: 'Classical Variation', eco: 'B18', movesPrefix: 'e4 c6 d4 d5 Nd2 dxe4 Nxe4 Bf5' },
      { id: 'advance', name: 'Advance Variation', eco: 'B12', movesPrefix: 'e4 c6 d4 d5 e5 Bf5 Nf3' },
      { id: 'exchange', name: 'Exchange Variation', eco: 'B13', movesPrefix: 'e4 c6 d4 d5 exd5 cxd5 Nf3 Nc6' },
      { id: 'botvinnik-carls', name: 'Botvinnik-Carls Defense', eco: 'B12', movesPrefix: 'e4 c6 d4 d5 e5 c5' },
      { id: 'two-knights', name: 'Two Knights Attack', eco: 'B10', movesPrefix: 'e4 c6 Nc3 d5 Nf3' }
    ],
    strategy: {
      variationId: 'advance',
      whitePawnBreaks: [
        { from: 'c2', to: 'c4' },
        { from: 'b2', to: 'b4' },
        { from: 'g2', to: 'g4' }
      ],
      blackPawnBreaks: [
        { from: 'c6', to: 'c5' },
        { from: 'f7', to: 'f6' },
        { from: 'e7', to: 'e6' }
      ],
      keySquares: ['c4', 'e5', 'f5', 'd4'],
      keyArrows: [
        { from: 'f1', to: 'd3' },
        { from: 'c1', to: 'f4' },
        { from: 'b1', to: 'd2' }
      ]
    },
    traps: [
      {
        id: 'smothered-mate',
        title: 'Six-Move Smothered Mate',
        winningSide: 'w',
        movesSan: '1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Nd7 5. Qe2 Ngf6 6. Nd6#',
        lesson: 'The e7 pawn is pinned by Qe2; 5...Ngf6?? smothers the king and 6.Nd6 is mate.'
      },
      {
        id: 'hillbilly-attack',
        title: 'Hillbilly Attack Trap',
        winningSide: 'w',
        movesSan: '1. e4 c6 2. Bc4 d5 3. Bb3 dxe4 4. Qh5 Nd7 5. Qxf7#',
        lesson: '4.Qh5 hits f7; 4...Nd7?? blocks the king escape on d7 and 5.Qxf7 is mate because the bishop on b3 guards f7.'
      }
    ],
    relatedSlugs: ['french', 'sicilian', 'scandinavian', 'alekhine']
  },
  {
    slug: 'italian',
    name: 'Italian Game',
    color: 'white',
    styles: ['Strategic', 'Sharp'],
    complexity: 'Low',
    goodFor: ['Blitz', 'Rapid', 'Classical'],
    startingMoves: '1. e4 e5 2. Nf3 Nc6 3. Bc4',
    startingMovesSan: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'],
    ecoRanges: [{ start: 'C50', end: 'C59' }],
    ecoRange: 'C50–C59',
    familyRe: '^Italian Game',
    matchNames: ['Italian Game', 'Giuoco Piano'],
    notablePlayers: ['Gioachino Greco', 'Adolf Anderssen', 'Gukesh D'],
    tags: ['open game', 'development', 'attacking', 'evans gambit'],
    variations: [
      { id: 'giuoco-piano', name: 'Giuoco Piano', eco: 'C50', movesPrefix: 'e4 e5 Nf3 Nc6 Bc4 Bc5' },
      { id: 'giuoco-pianissimo', name: 'Giuoco Pianissimo', eco: 'C50', movesPrefix: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5' },
      { id: 'evans-gambit', name: 'Evans Gambit', eco: 'C51', movesPrefix: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4' },
      { id: 'two-knights', name: 'Two Knights Defense', eco: 'C55', movesPrefix: 'e4 e5 Nf3 Nc6 Bc4 Nf6' },
      { id: 'classical', name: 'Classical Variation', eco: 'C53', movesPrefix: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3' }
    ],
    strategy: {
      variationId: 'giuoco-piano',
      whitePawnBreaks: [
        { from: 'd2', to: 'd4' },
        { from: 'c2', to: 'c3' },
        { from: 'b2', to: 'b4' }
      ],
      blackPawnBreaks: [
        { from: 'd7', to: 'd5' },
        { from: 'f7', to: 'f5' },
        { from: 'b7', to: 'b5' }
      ],
      keySquares: ['d4', 'e5', 'f7', 'd5'],
      keyArrows: [
        { from: 'f1', to: 'c4' },
        { from: 'b1', to: 'c3' },
        { from: 'c1', to: 'g5' }
      ]
    },
    traps: [
      {
        id: 'blackburne-shilling',
        title: 'Blackburne Shilling Trap',
        winningSide: 'b',
        movesSan: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Nd4 4. Nxe5 Qg5 5. Nxf7 Qxg2 6. Rf1 Qxe4+ 7. Be2 Nf3#',
        lesson: '3...Nd4 invites 4.Nxe5; after 4...Qg5 the queen forks g2 and e5, and 6.Rf1 Qxe4+ 7.Be2 Nf3 is mate.'
      },
      {
        id: 'evergreen-evans',
        title: 'Evans Gambit d3 Trap',
        winningSide: 'w',
        movesSan: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4 Bxb4 5. c3 Ba5 6. d4 exd4 7. O-O d3 8. Qb3 Qf6 9. e5 Qg6 10. Re1 Nge7 11. Ba3 b5 12. Qxb5 Rb8 13. Qa4 Bb6 14. Nbd2 Bb7 15. Ne4 Qf5 16. Bxd3 Qh5 17. Nf6+ gxf6 18. exf6 Rg8 19. Rad1 Qxf3 20. Rxe7+ Nxe7 21. Qxd7+ Kxd7 22. Bf5+ Ke8 23. Bd7+ Kf8 24. Bxe7#',
        lesson: 'After 7...d3? the king is stuck in the centre; the Evergreen combination finishes with 17.Nf6+! and a mate on e7.'
      }
    ],
    relatedSlugs: ['ruy-lopez', 'queens-gambit', 'london', 'slav']
  },
  {
    slug: 'ruy-lopez',
    name: 'Ruy Lopez',
    color: 'white',
    styles: ['Strategic', 'Solid'],
    complexity: 'High',
    goodFor: ['Rapid', 'Classical'],
    startingMoves: '1. e4 e5 2. Nf3 Nc6 3. Bb5',
    startingMovesSan: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    ecoRanges: [{ start: 'C60', end: 'C99' }],
    ecoRange: 'C60–C99',
    familyRe: '^Ruy Lopez',
    matchNames: ['Ruy Lopez', 'Spanish Game'],
    notablePlayers: ['José Raúl Capablanca', 'Bobby Fischer', 'Magnus Carlsen'],
    tags: ['open game', 'positional pressure', 'berlin', 'marshall'],
    variations: [
      { id: 'closed', name: 'Closed', eco: 'C84', movesPrefix: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7' },
      { id: 'berlin', name: 'Berlin Defense', eco: 'C65', movesPrefix: 'e4 e5 Nf3 Nc6 Bb5 Nf6' },
      { id: 'marshall', name: 'Marshall Attack', eco: 'C89', movesPrefix: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5' },
      { id: 'breyer', name: 'Breyer Defense', eco: 'C94', movesPrefix: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Nb8' },
      { id: 'exchange', name: 'Exchange Variation', eco: 'C68', movesPrefix: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6' }
    ],
    strategy: {
      variationId: 'closed',
      whitePawnBreaks: [
        { from: 'c2', to: 'c3' },
        { from: 'd2', to: 'd4' },
        { from: 'b2', to: 'b3' }
      ],
      blackPawnBreaks: [
        { from: 'b7', to: 'b5' },
        { from: 'd7', to: 'd6' },
        { from: 'g7', to: 'g6' }
      ],
      keySquares: ['d5', 'c6', 'e5', 'b5'],
      keyArrows: [
        { from: 'b1', to: 'c3' },
        { from: 'd2', to: 'd4' },
        { from: 'c1', to: 'e3' }
      ]
    },
    traps: [
      {
        id: 'noahs-ark',
        title: 'Noah’s Ark Trap',
        winningSide: 'b',
        movesSan: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 d6 5. d4 b5 6. Bb3 Nxd4 7. Nxd4 exd4 8. Qxd4 c5 9. Qd5 Be6 10. Qc6+ Bd7 11. Qd5 c4 12. Nc3 cxb3 13. axb3',
        lesson: 'After 8.Qxd4? c5 the queen is chased by ...c5 and ...Be6; 11...c4 traps the bishop on b3, and 12.Nc3 cxb3 13.axb3 leaves Black two points ahead.'
      },
      {
        id: 'fishing-pole',
        title: 'Fishing Pole Trap',
        winningSide: 'b',
        movesSan: '1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. O-O Ng4 5. h3 h5 6. hxg4 hxg4 7. Ne1 Qh4 8. g3 Qh1#',
        lesson: '6.hxg4?? opens the h-file on White’s own king; 6...hxg4 7.Ne1 Qh4 8.g3 Qh1 is mate.'
      }
    ],
    relatedSlugs: ['italian', 'queens-gambit', 'french', 'london']
  },
  {
    slug: 'queens-gambit',
    name: 'Queen’s Gambit',
    color: 'white',
    styles: ['Strategic', 'Solid'],
    complexity: 'Medium',
    goodFor: ['Rapid', 'Classical'],
    startingMoves: '1. d4 d5 2. c4',
    startingMovesSan: ['d4', 'd5', 'c4'],
    ecoRanges: [{ start: 'D06', end: 'D69' }],
    ecoRange: 'D06–D69',
    familyRe: "^Queen's Gambit",
    matchNames: ["Queen's Gambit", 'Queen’s Gambit'],
    notablePlayers: ['José Raúl Capablanca', 'Bobby Fischer', 'Garry Kasparov'],
    tags: ['closed game', 'center', 'minority attack', 'orthodox'],
    variations: [
      { id: 'orthodox', name: 'Orthodox Defense', eco: 'D60', movesPrefix: 'd4 Nf6 c4 e6 Nf3 d5 Nc3 Be7 Bg5 O-O e3 Nbd7' },
      { id: 'exchange', name: 'Exchange Variation', eco: 'D35', movesPrefix: 'd4 Nf6 c4 e6 Nc3 d5 cxd5' },
      { id: 'qga', name: 'Queen’s Gambit Accepted', eco: 'D23', movesPrefix: 'd4 d5 c4 dxc4 Nf3 Nf6' },
      { id: 'tarrasch', name: 'Tarrasch Defense', eco: 'D32', movesPrefix: 'd4 d5 c4 e6 Nc3 c5 cxd5 exd5 Nf3 Nc6 Bg5 Be7' }
    ],
    strategy: {
      variationId: 'orthodox',
      whitePawnBreaks: [
        { from: 'b2', to: 'b4' },
        { from: 'c4', to: 'c5' },
        { from: 'e3', to: 'e4' }
      ],
      blackPawnBreaks: [
        { from: 'c7', to: 'c5' },
        { from: 'e6', to: 'e5' },
        { from: 'b7', to: 'b5' }
      ],
      keySquares: ['d5', 'e4', 'c5', 'f5'],
      keyArrows: [
        { from: 'f1', to: 'd3' },
        { from: 'c1', to: 'f4' },
        { from: 'a1', to: 'c1' }
      ]
    },
    traps: [
      {
        id: 'elephant-trap',
        title: 'Elephant Trap',
        winningSide: 'b',
        movesSan: '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Nbd7 5. cxd5 exd5 6. Nxd5 Nxd5 7. Bxd8 Bb4+ 8. Qd2 Bxd2+ 9. Kxd2 Kxd8',
        lesson: '6.Nxd5?? assumes the f6 knight is pinned; 6...Nxd5 7.Bxd8 Bb4+ trades queens and leaves Black a piece up.'
      },
      {
        id: 'rubinstein-trap',
        title: 'Rubinstein Trap',
        winningSide: 'w',
        movesSan: '1. d4 d5 2. Nf3 Nf6 3. c4 e6 4. Bg5 Nbd7 5. e3 Be7 6. Nc3 O-O 7. Rc1 Re8 8. Qc2 a6 9. cxd5 exd5 10. Bd3 c6 11. O-O Ne4 12. Bf4 f5 13. Nxd5 cxd5 14. Bc7 Qxc7 15. Qxc7',
        lesson: '12...f5? leaves d5 guarded only by the c6 pawn; 13.Nxd5 cxd5 14.Bc7 traps the queen, and 14...Qxc7 15.Qxc7 wins queen for bishop.'
      },
      {
        id: 'qga-long-diagonal',
        title: 'Long Diagonal Trap',
        winningSide: 'w',
        movesSan: '1. d4 d5 2. c4 dxc4 3. e3 b5 4. a4 c6 5. axb5 cxb5 6. Qf3 Nc6 7. Qxc6+',
        lesson: 'Holding the c4 pawn with 3...b5 weakens the long diagonal; 4.a4 c6 5.axb5 cxb5 6.Qf3 hits b7 and 7.Qxc6+ wins the knight.'
      }
    ],
    relatedSlugs: ['slav', 'london', 'kings-indian', 'ruy-lopez']
  },
  {
    slug: 'london',
    name: 'London System',
    color: 'white',
    styles: ['Solid', 'Strategic'],
    complexity: 'Low',
    goodFor: ['Blitz', 'Rapid', 'Classical'],
    startingMoves: '1. d4 d5 2. Nf3 Nf6 3. Bf4',
    startingMovesSan: ['d4', 'd5', 'Nf3', 'Nf6', 'Bf4'],
    ecoRanges: [{ start: 'A45', end: 'A48' }, { start: 'D00', end: 'D02' }],
    ecoRange: 'A45–A48 · D00–D02',
    familyRe: 'London System',
    matchNames: ['London System', 'London'],
    notablePlayers: ['Akiba Rubinstein', 'Gata Kamsky', 'Magnus Carlsen'],
    tags: ['closed game', 'system', 'easy setup', 'bishop f4'],
    variations: [
      { id: 'main-line', name: 'London System', eco: 'D02', movesPrefix: 'd4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 Nbd2' },
      { id: 'vs-kings-indian', name: 'vs King’s Indian Setup', eco: 'A48', movesPrefix: 'd4 Nf6 Nf3 g6 Bf4 Bg7 e3 d6 Be2 O-O' },
      { id: 'vs-e6', name: 'vs 1...e6', eco: 'A46', movesPrefix: 'd4 Nf6 Nf3 e6 Bf4' },
      { id: 'accelerated', name: 'Accelerated London', eco: 'D00', movesPrefix: 'd4 d5 Bf4' }
    ],
    strategy: {
      variationId: 'main-line',
      whitePawnBreaks: [
        { from: 'c2', to: 'c4' },
        { from: 'e3', to: 'e4' },
        { from: 'b2', to: 'b4' }
      ],
      blackPawnBreaks: [
        { from: 'c5', to: 'c4' },
        { from: 'e7', to: 'e5' },
        { from: 'b7', to: 'b5' }
      ],
      keySquares: ['d5', 'e4', 'f5', 'c4'],
      keyArrows: [
        { from: 'f1', to: 'e2' },
        { from: 'd2', to: 'b3' },
        { from: 'f4', to: 'g3' }
      ]
    },
    traps: [
      {
        id: 'qxb2-trap',
        title: 'Qxb2 Trap',
        winningSide: 'w',
        movesSan: '1. d4 d5 2. Bf4 c5 3. e3 Qb6 4. Nc3 Qxb2 5. Nxd5 Nf6 6. Rb1 Qxa2 7. Nc7+ Kd8 8. Nxa8',
        lesson: '4...Qxb2?? leaves d5 undefended; 5.Nxd5 Nf6 6.Rb1 Qxa2 7.Nc7+ forks king and rook, and 8.Nxa8 wins the rook.'
      },
      {
        id: 'h-file-trap',
        title: 'h-File Trap',
        winningSide: 'w',
        movesSan: '1. d4 d5 2. Bf4 Nf6 3. e3 e6 4. Nd2 c5 5. c3 Nc6 6. Ngf3 Bd6 7. Bg3 O-O 8. Bd3 Bxg3 9. hxg3 b6 10. Ne5 Nxe5 11. dxe5 Nd7 12. Bxh7+ Kh8 13. Bd3+ Kg8 14. Rh8+ Kxh8 15. Qh5+ Kg8 16. Qh7#',
        lesson: '8...Bxg3 9.hxg3 opens the h-file; 9...b6? 10.Ne5! wins the f6 knight and 11...Nd7?? allows 12.Bxh7+!, 14.Rh8+! and mate on h7.'
      }
    ],
    relatedSlugs: ['queens-gambit', 'slav', 'kings-indian', 'italian']
  },
  {
    slug: 'kings-indian',
    name: 'King’s Indian Defense',
    color: 'black',
    styles: ['Hypermodern', 'Sharp'],
    complexity: 'High',
    goodFor: ['Rapid', 'Classical'],
    startingMoves: '1. d4 Nf6 2. c4 g6',
    startingMovesSan: ['d4', 'Nf6', 'c4', 'g6'],
    ecoRanges: [{ start: 'E60', end: 'E99' }],
    ecoRange: 'E60–E99',
    familyRe: "^King's Indian Defense",
    matchNames: ["King's Indian", 'King’s Indian'],
    notablePlayers: ['Bobby Fischer', 'Garry Kasparov', 'Tigran Petrosian'],
    tags: ['hypermodern', 'kingside attack', 'fianchetto', 'sharp'],
    variations: [
      { id: 'orthodox', name: 'Orthodox Variation', eco: 'E92', movesPrefix: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5' },
      { id: 'saemisch', name: 'Sämisch Variation', eco: 'E80', movesPrefix: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3' },
      { id: 'fianchetto', name: 'Fianchetto Variation', eco: 'E60', movesPrefix: 'd4 Nf6 c4 g6 Nf3 Bg7 g3' },
      { id: 'averbakh', name: 'Averbakh Variation', eco: 'E73', movesPrefix: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Be2 O-O Bg5' },
      { id: 'four-pawns', name: 'Four Pawns Attack', eco: 'E76', movesPrefix: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4' }
    ],
    strategy: {
      variationId: 'orthodox',
      whitePawnBreaks: [
        { from: 'd4', to: 'd5' },
        { from: 'c4', to: 'c5' },
        { from: 'b2', to: 'b4' }
      ],
      blackPawnBreaks: [
        { from: 'c7', to: 'c5' },
        { from: 'a7', to: 'a5' },
        { from: 'b7', to: 'b5' }
      ],
      keySquares: ['d5', 'e4', 'c5', 'f4'],
      keyArrows: [
        { from: 'c1', to: 'e3' },
        { from: 'f1', to: 'e2' },
        { from: 'h2', to: 'h3' }
      ]
    },
    traps: [
      {
        id: 'averbakh-pin',
        title: 'Averbakh Pin',
        winningSide: 'w',
        movesSan: '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Be2 O-O 6. Bg5 e5 7. dxe5 dxe5 8. Qxd8 Rxd8 9. Nd5 Nxd5 10. Bxd8 Nb6 11. Bxc7',
        lesson: '6...e5? trades queens but leaves the f6 knight pinned to the d8 rook; 9.Nd5 wins the exchange.'
      },
      {
        id: 'exchange-trap',
        title: 'Exchange Trap',
        winningSide: 'b',
        movesSan: '1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6 5. Nf3 O-O 6. Be2 e5 7. dxe5 dxe5 8. Qxd8 Rxd8 9. Nxe5 Nxe4 10. Nxf7 Bxc3+ 11. bxc3 Kxf7',
        lesson: '10.Nxf7?? grabs a second pawn but 10...Bxc3+ 11.bxc3 Kxf7 leaves Black a piece up for a pawn.'
      }
    ],
    relatedSlugs: ['queens-gambit', 'slav', 'london', 'pirc-modern']
  },
  {
    slug: 'scandinavian',
    name: 'Scandinavian Defense',
    color: 'black',
    styles: ['Solid'],
    complexity: 'Low',
    goodFor: ['Blitz', 'Rapid'],
    startingMoves: '1. e4 d5',
    startingMovesSan: ['e4', 'd5'],
    ecoRanges: [{ start: 'B01', end: 'B01' }],
    ecoRange: 'B01',
    familyRe: '^Scandinavian Defense',
    matchNames: ['Scandinavian', 'Center Counter'],
    notablePlayers: ['Paul Morphy', 'Joseph Henry Blackburne', 'Viswanathan Anand'],
    tags: ['open game', 'queen sortie', 'easy to learn', 'practical'],
    variations: [
      { id: 'main-line', name: 'Main Line', eco: 'B01', movesPrefix: 'e4 d5 exd5 Qxd5 Nc3 Qa5' },
      { id: 'modern', name: 'Modern Variation', eco: 'B01', movesPrefix: 'e4 d5 exd5 Nf6' },
      { id: 'mieses-kotrc', name: 'Mieses-Kotrč Variation', eco: 'B01', movesPrefix: 'e4 d5 exd5 Qxd5' },
      { id: 'gubinsky-melts', name: 'Gubinsky-Melts Defense', eco: 'B01', movesPrefix: 'e4 d5 exd5 Qxd5 Nc3 Qd6' },
      { id: 'modern-gipslis', name: 'Modern, Gipslis Variation', eco: 'B01', movesPrefix: 'e4 d5 exd5 Nf6 d4 Nxd5 Nf3 Bg4' }
    ],
    strategy: {
      variationId: 'main-line',
      whitePawnBreaks: [
        { from: 'd2', to: 'd4' },
        { from: 'f2', to: 'f4' },
        { from: 'b2', to: 'b4' }
      ],
      blackPawnBreaks: [
        { from: 'c7', to: 'c5' },
        { from: 'e7', to: 'e5' },
        { from: 'f7', to: 'f5' }
      ],
      keySquares: ['d4', 'e4', 'c4', 'f4'],
      keyArrows: [
        { from: 'c3', to: 'd5' },
        { from: 'f1', to: 'c4' },
        { from: 'g1', to: 'f3' }
      ]
    },
    traps: [
      {
        id: 'qa5-discovered',
        title: 'Qa5 Discovered Attack',
        winningSide: 'w',
        movesSan: '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 Nf6 5. Nf3 c6 6. Bc4 Bf5 7. Bd2 e6 8. Nd5 cxd5 9. Bxa5',
        lesson: 'After 7.Bd2 the bishop lines up with the queen on a5; 8.Nd5! opens the diagonal and 8...cxd5 9.Bxa5 wins the queen for a knight.'
      },
      {
        id: 'queen-sac-trap',
        title: 'Knight Sacrifice Trap',
        winningSide: 'w',
        movesSan: '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 Nf6 5. Nf3 Bg4 6. h3 Bh5 7. g4 Nxg4 8. hxg4 Bxg4 9. b4 Qxb4 10. Bd2 Qxd4 11. Nxd4 Bxd1 12. Ndb5 Bxc2 13. Nxc7+ Kd7 14. Nxa8',
        lesson: '7...Nxg4? gives a knight for two pawns; after 9.b4 Qxb4 10.Bd2 the queen is chased, queens come off with 11.Nxd4, and 13.Nxc7+ Kd7 14.Nxa8 wins the rook.'
      }
    ],
    relatedSlugs: ['caro-kann', 'french', 'alekhine', 'sicilian']
  },
  {
    slug: 'alekhine',
    name: 'Alekhine Defense',
    color: 'black',
    styles: ['Hypermodern', 'Sharp'],
    complexity: 'Medium',
    goodFor: ['Blitz', 'Rapid'],
    startingMoves: '1. e4 Nf6',
    startingMovesSan: ['e4', 'Nf6'],
    ecoRanges: [{ start: 'B02', end: 'B05' }],
    ecoRange: 'B02–B05',
    familyRe: '^Alekhine Defense',
    matchNames: ['Alekhine'],
    notablePlayers: ['Alexander Alekhine', 'Max Euwe', 'Magnus Carlsen'],
    tags: ['hypermodern', 'knight sortie', 'provocation', 'surprise'],
    variations: [
      { id: 'modern', name: 'Modern Variation', eco: 'B04', movesPrefix: 'e4 Nf6 e5 Nd5 d4 d6 Nf3' },
      { id: 'exchange', name: 'Exchange Variation', eco: 'B03', movesPrefix: 'e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 exd6' },
      { id: 'four-pawns', name: 'Four Pawns Attack', eco: 'B03', movesPrefix: 'e4 Nf6 e5 Nd5 d4 d6 c4 Nb6 f4' },
      { id: 'two-pawns', name: 'Two Pawns Attack', eco: 'B02', movesPrefix: 'e4 Nf6 e5 Nd5 c4' },
      { id: 'brooklyn', name: 'Brooklyn Variation', eco: 'B02', movesPrefix: 'e4 Nf6 e5 Ng8' }
    ],
    strategy: {
      variationId: 'modern',
      whitePawnBreaks: [
        { from: 'c2', to: 'c4' },
        { from: 'e5', to: 'e6' },
        { from: 'b2', to: 'b4' }
      ],
      blackPawnBreaks: [
        { from: 'c7', to: 'c5' },
        { from: 'e7', to: 'e6' },
        { from: 'b7', to: 'b5' }
      ],
      keySquares: ['d5', 'e5', 'c4', 'd4'],
      keyArrows: [
        { from: 'c1', to: 'f4' },
        { from: 'f1', to: 'e2' },
        { from: 'b1', to: 'c3' }
      ]
    },
    traps: [
      {
        id: 'f3-knight-trap',
        title: 'Knight Trap after f3',
        winningSide: 'w',
        movesSan: '1. e4 Nf6 2. e5 Ne4 3. d4 d6 4. f3 Nf6 5. exf6 exf6',
        lesson: 'After 2...Ne4 3.d4 d6 4.f3 the knight lacks squares; 4...Nf6? 5.exf6 wins a knight for a pawn because the e5 pawn hits f6.'
      },
      {
        id: 'modern-queen-blunder',
        title: 'Bxg5 Queen Trap',
        winningSide: 'w',
        movesSan: '1. e4 Nf6 2. e5 Nd5 3. d4 d6 4. Nf3 Bg4 5. Be2 e6 6. Ng5 Bxe2 7. Qxe2 Qxg5 8. Bxg5',
        lesson: 'After 5.Be2 e6 6.Ng5 Bxe2 7.Qxe2 Qxg5?? 8.Bxg5! wins the queen because the c1 bishop watches g5 along the d2-e3-f4 diagonal.'
      }
    ],
    relatedSlugs: ['scandinavian', 'caro-kann', 'french', 'pirc-modern']
  },
  {
    slug: 'slav',
    name: 'Slav Defense',
    color: 'black',
    styles: ['Solid', 'Strategic'],
    complexity: 'Medium',
    goodFor: ['Rapid', 'Classical'],
    startingMoves: '1. d4 d5 2. c4 c6',
    startingMovesSan: ['d4', 'd5', 'c4', 'c6'],
    ecoRanges: [{ start: 'D10', end: 'D19' }, { start: 'D43', end: 'D49' }],
    ecoRange: 'D10–D19 · D43–D49',
    familyRe: '^(Slav|Semi-Slav) Defense',
    matchNames: ['Slav'],
    notablePlayers: ['Efim Bogoljubow', 'Vladimir Kramnik', 'Viswanathan Anand'],
    tags: ['closed game', 'solid', 'c6 support', 'semi-slav'],
    variations: [
      { id: 'main-line', name: 'Main Line (Czech Variation)', eco: 'D17', movesPrefix: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5' },
      { id: 'exchange', name: 'Exchange Variation', eco: 'D13', movesPrefix: 'd4 d5 c4 c6 Nf3 Nf6 cxd5 cxd5' },
      { id: 'modern-line', name: 'Modern Line', eco: 'D11', movesPrefix: 'd4 d5 c4 c6 Nf3 Nf6 g3 Bg4 Bg2 e6 O-O' },
      { id: 'meran', name: 'Semi-Slav: Meran Variation', eco: 'D47', movesPrefix: 'd4 d5 c4 c6 Nc3 Nf6 e3 e6 Nf3 Nbd7 Bd3 dxc4 Bxc4 b5' },
      { id: 'botvinnik', name: 'Semi-Slav: Botvinnik Variation', eco: 'D44', movesPrefix: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 dxc4 e4' }
    ],
    strategy: {
      variationId: 'main-line',
      whitePawnBreaks: [
        { from: 'b2', to: 'b4' },
        { from: 'e2', to: 'e4' },
        { from: 'a4', to: 'a5' }
      ],
      blackPawnBreaks: [
        { from: 'b7', to: 'b5' },
        { from: 'e7', to: 'e6' },
        { from: 'c6', to: 'c5' }
      ],
      keySquares: ['d5', 'c4', 'e4', 'b5'],
      keyArrows: [
        { from: 'f1', to: 'd3' },
        { from: 'c1', to: 'f4' },
        { from: 'f3', to: 'e5' }
      ]
    },
    traps: [
      {
        id: 'exchange-qb3',
        title: 'Exchange Slav Qb3 Trap',
        winningSide: 'w',
        movesSan: '1. d4 d5 2. c4 c6 3. Nc3 Bf5 4. cxd5 cxd5 5. Qb3 Qb6 6. Qxb6 axb6 7. Nxd5 Nc6 8. Nc7+ Kd7 9. Nxa8',
        lesson: 'With the bishop on f5, b7 and d5 lose their cover; 4.cxd5 cxd5 5.Qb3 hits both and 8.Nc7+ forks king and rook.'
      },
      {
        id: 'cambridge-fork',
        title: 'Cambridge Springs Fork',
        winningSide: 'b',
        movesSan: '1. d4 d5 2. c4 c6 3. Nc3 Nf6 4. Nf3 e6 5. Bg5 Nbd7 6. e3 Qa5 7. Bd3 dxc4 8. Bxc4 Ne4 9. Qc2 Nxg5 10. Nxg5 Qxg5',
        lesson: '8...Ne4 forks the pinned c3 knight and the g5 bishop; 9.Qc2 Nxg5 10.Nxg5 Qxg5 wins a piece.'
      }
    ],
    relatedSlugs: ['queens-gambit', 'london', 'kings-indian', 'caro-kann']
  },
  {
    slug: 'pirc-modern',
    name: 'Pirc / Modern Defense',
    color: 'black',
    styles: ['Hypermodern', 'Sharp'],
    complexity: 'Medium',
    goodFor: ['Blitz', 'Rapid'],
    startingMoves: '1. e4 d6 (or 1… g6)',
    startingMovesSan: ['e4', 'd6'],
    ecoRanges: [{ start: 'B06', end: 'B09' }],
    ecoRange: 'B06–B09',
    familyRe: '^(Pirc|Modern) Defense',
    matchNames: ['Pirc', 'Modern Defense'],
    notablePlayers: ['Vasja Pirc', 'Bobby Fischer', 'Boris Spassky'],
    tags: ['hypermodern', 'flexible', 'fianchetto', 'counterattack'],
    variations: [
      { id: 'pirc-classical', name: 'Pirc: Classical Variation', eco: 'B08', movesPrefix: 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2' },
      { id: 'pirc-austrian', name: 'Pirc: Austrian Attack', eco: 'B09', movesPrefix: 'e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O' },
      { id: 'pirc-150', name: 'Pirc: 150 Attack', eco: 'B07', movesPrefix: 'e4 d6 d4 Nf6 Nc3 g6 Be3 c6 Qd2' },
      { id: 'modern-defense', name: 'Modern Defense', eco: 'B06', movesPrefix: 'e4 g6 d4 Bg7' },
      { id: 'modern-three-pawns', name: 'Modern: Three Pawns Attack', eco: 'B06', movesPrefix: 'e4 g6 d4 Bg7 f4' }
    ],
    strategy: {
      variationId: 'pirc-classical',
      whitePawnBreaks: [
        { from: 'e4', to: 'e5' },
        { from: 'd4', to: 'd5' },
        { from: 'b2', to: 'b4' }
      ],
      blackPawnBreaks: [
        { from: 'c7', to: 'c5' },
        { from: 'e7', to: 'e5' },
        { from: 'b7', to: 'b5' }
      ],
      keySquares: ['d5', 'e5', 'c5', 'f4'],
      keyArrows: [
        { from: 'c1', to: 'e3' },
        { from: 'f1', to: 'e2' },
        { from: 'f3', to: 'g5' }
      ]
    },
    traps: [
      {
        id: 'kholmov',
        title: 'Kholmov Trap',
        winningSide: 'w',
        movesSan: '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Bc4 Bg7 5. Qe2 O-O 6. e5 dxe5 7. dxe5 Nd5 8. Bxd5 Qxd5 9. Nxd5',
        lesson: '7...Nd5?? walks into 8.Bxd5 Qxd5 9.Nxd5; bishop and knight both hit d5 so Black loses the queen.'
      },
      {
        id: 'pirc-nxe4',
        title: 'Nxe4 Trap',
        winningSide: 'w',
        movesSan: '1. e4 d6 2. Nf3 Nf6 3. c3 Nxe4 4. Qa4+ c6 5. Qxe4',
        lesson: '3...Nxe4? grabs a pawn but 4.Qa4+ checks along the open d7 diagonal and forks the loose knight on e4; 5.Qxe4 wins a piece.'
      }
    ],
    relatedSlugs: ['kings-indian', 'alekhine', 'french', 'caro-kann']
  }
];

function buildOpening(def) {
  const modelGames = OPENING_MODEL_GAMES[def.slug] || [];
  const variations = def.variations.map(resolveVariation);
  const strategyVariation = variations.find((variation) => variation.id === def.strategy.variationId) || variations[0];
  const traps = def.traps.map(buildTrap);
  const family = new RegExp(def.familyRe, 'i');
  const variationCount = ECO_CATALOG.filter((row) => inEcoRanges(row[0], def.ecoRanges) && family.test(row[1])).length;
  return {
    slug: def.slug,
    name: def.name,
    color: def.color,
    styles: [...def.styles],
    complexity: def.complexity,
    goodFor: [...def.goodFor],
    startingMoves: def.startingMoves,
    startingMovesSan: [...def.startingMovesSan],
    ecoRanges: def.ecoRanges.map((range) => ({ ...range })),
    ecoRange: def.ecoRange,
    ecoStart: def.ecoRanges[0].start,
    notablePlayers: [...def.notablePlayers],
    tags: [...def.tags],
    matchNames: [...(def.matchNames || [])],
    variationCount,
    variations,
    strategy: {
      variationId: strategyVariation.id,
      strategyFen: strategyVariation.finalFen,
      whitePawnBreaks: def.strategy.whitePawnBreaks.map((breakItem) => ({ ...breakItem })),
      blackPawnBreaks: def.strategy.blackPawnBreaks.map((breakItem) => ({ ...breakItem })),
      keySquares: [...def.strategy.keySquares],
      keyArrows: def.strategy.keyArrows.map((arrow) => ({ ...arrow }))
    },
    traps,
    modelGames: modelGames.map((game) => ({ ...game })),
    relatedSlugs: [...def.relatedSlugs]
  };
}

// Building the featured dossiers replays every variation with chess.js. Keep
// that work off the module-evaluation path so routes that only import a helper
// (e.g. /openings' trainer tab) do not pay for the guide until it is shown.
let featuredOpeningsCache = null;
let bySlugCache = null;

function buildFeaturedOpenings() {
  if (!featuredOpeningsCache) {
    featuredOpeningsCache = Object.freeze(OPENING_DEFS.map(buildOpening));
  }
  return featuredOpeningsCache;
}

function getBySlug() {
  if (!bySlugCache) {
    bySlugCache = Object.freeze(Object.fromEntries(buildFeaturedOpenings().map((opening) => [opening.slug, opening])));
  }
  return bySlugCache;
}

export const FEATURED_OPENINGS = new Proxy([], {
  get(_target, prop) {
    const list = buildFeaturedOpenings();
    const value = Reflect.get(list, prop, list);
    return typeof value === 'function' ? value.bind(list) : value;
  },
  has(_target, prop) { return prop in buildFeaturedOpenings(); },
  ownKeys() { return Reflect.ownKeys(buildFeaturedOpenings()); },
  getOwnPropertyDescriptor(_target, prop) {
    const list = buildFeaturedOpenings();
    if (prop === 'length') return { value: list.length, writable: true, enumerable: false, configurable: false };
    const descriptor = Reflect.getOwnPropertyDescriptor(list, prop);
    return descriptor ? { ...descriptor, configurable: true } : undefined;
  }
});

export function getFeaturedOpening(slug) {
  const key = String(slug || '').trim().toLowerCase();
  return getBySlug()[key] || null;
}

export function filterFeaturedOpenings({ color = 'all', style = 'all', query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return buildFeaturedOpenings().filter((opening) => {
    if (color && color !== 'all' && opening.color !== color) return false;
    if (style && style !== 'all' && !opening.styles.includes(style)) return false;
    if (!q) return true;
    const haystack = [
      opening.name,
      opening.startingMoves,
      opening.ecoRange,
      opening.ecoStart,
      opening.styles.join(' '),
      opening.tags.join(' '),
      opening.variations.map((variation) => `${variation.name} ${variation.eco} ${variation.lineSan}`).join(' ')
    ].join(' ').toLowerCase();
    return haystack.includes(q);
  });
}

export function relatedOpenings(slug) {
  const opening = getFeaturedOpening(slug);
  if (!opening) return [];
  const list = opening.relatedSlugs.map((relatedSlug) => getBySlug()[relatedSlug]).filter(Boolean);
  // Guarantee 3-4 related cards even if a slug list is short.
  if (list.length < 3) {
    for (const candidate of buildFeaturedOpenings()) {
      if (list.length >= 4) break;
      if (candidate.slug !== opening.slug && !list.includes(candidate)) list.push(candidate);
    }
  }
  return list.slice(0, 4).map((related) => ({
    slug: related.slug,
    name: related.name,
    color: related.color,
    styles: [...related.styles],
    ecoRange: related.ecoRange,
    startingMoves: related.startingMoves,
    variationPreview: related.variations[0]?.lineSan || '',
    variationName: related.variations[0]?.name || ''
  }));
}

export function openingMatchesEco(opening, eco, openingName = '') {
  if (!opening) return false;
  if (eco && inEcoRanges(eco, opening.ecoRanges)) return true;
  const text = String(openingName || '').toLowerCase();
  if (!text) return false;
  const names = [opening.name, ...(opening.matchNames || [])].map((value) => String(value).toLowerCase());
  return names.some((name) => name && (text.includes(name) || name.includes(text)));
}

export function openingPgnToMoves(pgn) {
  return pgnToMoves(pgn);
}

export function summarizeOpeningMovesForSquares(strategy) {
  // Returns a flat list of labelled squares for a strategy overlay (used in
  // tests and screen-reader summaries).
  if (!strategy) return [];
  const squares = new Set(strategy.keySquares || []);
  for (const arrow of strategy.keyArrows || []) {
    squares.add(arrow.from);
    squares.add(arrow.to);
  }
  return [...squares];
}
