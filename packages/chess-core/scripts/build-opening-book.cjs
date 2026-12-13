'use strict';

/**
 * Deterministic generator for:
 *   - packages/chess-core/src/eco-catalog.json  (3,865 CC0 ECO entries with precomputed FEN keys)
 *   - packages/chess-core/src/book-edges.json   (Polyglot-style fenBefore -> uci[] sound book edges)
 *
 * Source: apps/api/data/offline-eco.json (Lichess CC0-1.0 Chess Openings ECO Database)
 * plus curated universal mainstream opening theory extensions, with non-master
 * joke/trap ECO deviations pruned from `book-edges.json` (while retained in
 * `eco-catalog.json` so opening-name identification still names them accurately).
 */

const fs = require('fs');
const path = require('path');
const { Chess } = require('chess.js');

const REPO_ROOT = path.resolve(__dirname, '../../..');
const OFFLINE_ECO_PATH = path.join(REPO_ROOT, 'apps/api/data/offline-eco.json');
const OUT_CATALOG_PATH = path.join(REPO_ROOT, 'packages/chess-core/src/eco-catalog.json');
const OUT_EDGES_PATH = path.join(REPO_ROOT, 'packages/chess-core/src/book-edges.json');

// Unsound / joke / trap ECO deviations excluded from `book` classification
// (kept in `eco-catalog.json` so identifyOpening still names them properly).
const DUBIOUS_ECO_PREFIXES = [
  // Joke / non-master first moves
  'f3',
  'h4',
  'a4',
  'h3',
  'Na3',
  'Nh3',
  // King's Pawn dubious sidelines & amateur traps
  'e4 g5',
  'e4 f5',
  'e4 e5 Qh5',
  'e4 e5 Qf3',
  'e4 e5 c3',
  'e4 e5 b3',
  'e4 e5 Nf3 Bc5',
  'e4 e5 Nf3 Qf6',
  'e4 e5 Nf3 f6',
  'e4 e5 Bc4 c6',
  'e4 e5 f4 exf4 d4',
  'e4 e5 Nf3 Nf6 Nxe5 Nxe4',
  'e4 e5 Nf3 Nc6 Bc4 h6',
  'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5',
  'e4 e5 Bc4 Nf6 Nf3 Nc6 Ng5 d5 exd5 Nxd5',
  // Caro-Kann / Alekhine / Scandinavian / Englund dubious sidelines
  'e4 c6 Bc4',
  'e4 c6 Nf3 d5 d4',
  'e4 c6 d4 d5 Nf3',
  'e4 c6 d4 d5 Bd3',
  'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng5',
  'e4 c6 Nf3 d5 d3 dxe4 dxe4 Qxd1 Kxd1',
  'e4 Nf6 Bc4',
  'e4 d5 Nf3',
  'd4 e5 e3',
  'd4 e5 Nf3',
  'd4 e5 dxe5 Nc6 Nf3 f6'
];

// Canonical sound mainstream opening theory extensions (A00-E99) where the
// Lichess ECO naming list stops early. Because lookup uses `(fenBefore, uci)`
// Polyglot edges, canonical move orders automatically cover transpositions
// (e.g., `d4 d5 Bf4 c6 e3` makes `1. d4 c6 2. Bf4 d5 3. e3` book WITHOUT
// falsely marking `1. d4 c6 2. Bf4` as book).
const MAINSTREAM_THEORY_LINES = [
  // --- Colle System & Colle-Zukertort (canonical move orders) ---
  'd4 d5 e3 e6 Bd3 Nf6 Nd2 c5 c3 Nc6 f4',
  'd4 d5 e3 Nf6 Bd3 e6 Nd2 c5 c3 Nc6 f4',
  'd4 d5 e3 Nf6 Nd2 e6 Bd3 c5 c3 Nc6',
  'd4 d5 e3 Nf6 Nf3 e6 Bd3 c5 c3 Nc6 Nbd2 Bd6 O-O O-O',
  'd4 d5 e3 c5',
  'd4 d5 e3 e6 c4 Nf6 Nc3 Be7 Nf3 O-O',
  'd4 d5 Nf3 Nf6 e3 e6 Bd3 c5 c3 Nc6 Nbd2 Bd6 O-O O-O',
  'd4 d5 Nf3 Nf6 e3 c5 c3 Nc6 Nbd2 e6 Bd3',
  'd4 Nf6 e3 d5 Bd3 e6 Nd2 c5 c3 Nc6',
  'd4 Nf6 e3 e6 Bd3 d5 Nd2 c5 c3 Nc6',
  'd4 Nf6 e3 g6 Bd3 Bg7 f4 d6 Nf3 O-O O-O',
  'd4 Nf6 e3 c5 Nf3 d5 c3 Nc6 Nbd2 e6',
  'd4 Nf6 Nd2 d5 e3 e6 Bd3 c5 c3 Nc6',
  'd4 c5 e3 cxd4 exd4 d5 c3 Nc6 Nf3 Nf6',
  'd4 c5 c3 cxd4 cxd4 d5 Nc3 Nc6 Nf3 Nf6',
  'd4 d5 c3 Nf6 Bf4 e6 e3 c5 Nd2 Nc6',

  // --- London System & Jobava London (canonical move orders) ---
  'd4 d5 Bf4 Bf5 e3 e6 Nf3 Nf6 c4 c6 Nc3 Nbd7',
  'd4 d5 Bf4 Bf5 Nf3 Nf6 e3 e6 c4 c6 Nc3 Nbd7',
  'd4 d5 Bf4 c6 e3 Bf5 Nf3 e6 c4 Nf6 Nc3 Nbd7',
  'd4 d5 Bf4 c6 Nf3 Bf5 e3 e6 c4 Nf6 Nc3 Nbd7',
  'd4 d5 Bf4 c6 e3 Nf6 Nf3 Bf5 c4 e6 Nc3 Nbd7',
  'd4 d5 Bf4 e6 e3 Nf6 Nf3 c5 c3 Nc6 Nbd2 Bd6',
  'd4 d5 Bf4 e6 Nf3 Nf6 e3 c5 c3 Nc6 Nbd2 Bd6',
  'd4 d5 Bf4 Nc6 e3 Nf6 Nf3 Bg4 c4 e6',
  'd4 d5 Bf4 Nf6 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6',
  'd4 d5 Nf3 Nf6 Bf4 e6 e3 c5 c3 Nc6 Nbd2 Bd6',
  'd4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 c3 Qb6 Qb3 c4',
  'd4 d5 Nf3 Nf6 Bf4 Bf5 e3 e6 c4 c6 Nc3 Nbd7',
  'd4 Nf6 Bf4 d5 e3 e6 Nf3 c5 c3 Nc6 Nbd2 Bd6',
  'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 c5 c3',
  'd4 c6 Nf3 d5 e3 Bg4 c4 e6 Nc3 Nf6',
  'd4 c6 g3 d5 Bg2 Nf6 Nf3 Bf5 O-O e6',
  'd4 e6 Bf4 c5 e3 Nf6 Nf3 Nc6 c3',

  // --- Slav & Semi-Slav (including 1. d4 c6 2. c4 d5) ---
  'd4 c6 c4 d5 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O',
  'd4 c6 c4 d5 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5',
  'd4 c6 c4 d5 cxd5 cxd5 Nc3 Nc6 Nf3 Nf6 Bf4 Bf5 e3 e6',
  'd4 c6 c4 d5 g3 Nf6 Bg2 Bf5 Nf3 e6 O-O',
  'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O',
  'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5',
  'd4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Nf3 Nc6 Bf4 Bf5 e3 e6',
  'd4 d5 c4 c6 Nc3 e6 Nf3 Nf6 cxd5 cxd5 Bf4 Nc6',
  'd4 d5 c4 Nf6 Nf3 e6 Nc3 Be7 Bg5 O-O e3 Nbd7',
  'c4 c6 Nc3 d5 d4 Nf6 Nf3 e6 e3 Nbd7',
  'c4 c6 d4 d5 Nf3 Nf6 Nc3 e6 e3 Nbd7',

  // --- Caro-Kann (all major variations & canonical move orders) ---
  'd4 c6 e4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Qb6',
  'd4 c6 e4 d5 e5 c5 c3 Nc6 Nf3 Bg4 Be2 e6 O-O',
  'd4 c6 e4 d5 e5 c5 Nf3 Nc6 c3 Bg4 Be2 e6 O-O',
  'd4 c6 e4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7',
  'd4 c6 e4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4',
  'e4 c6 d4 d5 e5 Bf5 Bd3 Bxd3 Qxd3 e6',
  'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Qb6 Nc3',
  'e4 c6 d4 d5 e5 Bf5 h4 h5 c4 e6 Nc3 Ne7',
  'e4 c6 d4 d5 e5 c5 c3 Nc6 Nf3 Bg4 Be2 e6 O-O',
  'e4 c6 d4 d5 e5 c5 Nf3 Nc6 c3 Bg4 Be2 e6 O-O',
  'e4 c6 d4 d5 e5 c5 Nf3 cxd4 Nxd4 Nc6',
  'e4 c6 d4 d5 e5 c5 c4 e6 Nf3 Nc6',
  'e4 c6 d4 d5 e5 c5 dxc5 Nc6 Nf3 Bg4 Bb5 e6',
  'e4 c6 d4 d5 e5 c5 dxc5 Nc6 Bf4 e6 Nf3 Bxc5',
  'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3',
  'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 Nf3 e6',
  'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6 exf6 c3 Bd6 Bd3 O-O',
  'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Nf3 Ngf6 Nxf6 Nxf6 Bc4 Bf5',
  'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3',
  'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 h3 g6 Nf3 Bg7 O-O O-O',
  'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Be7 cxd5 Nxd5',
  'e4 c6 d4 d5 exd5 cxd5 c4 e6 Nc3 Nf6 Nf3 Be7 cxd5 Nxd5',
  'e4 c6 d4 d5 f3 e6 Nc3 Bb4 Bf4 Nf6',
  'e4 c6 d4 d5 f3 dxe4 fxe4 e5 Nf3 Bg4 Bc4',
  'e4 c6 Nc3 d5 Nf3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6',
  'e4 c6 Nc3 d5 Nf3 dxe4 Nxe4 Bg4 h3 Bxf3',
  'e4 c6 Nc3 d5 Nf3 Bg4 h3 Bxf3 Qxf3 e6 d4 Nf6',
  'e4 c6 Nc3 d5 d4 dxe4 Nxe4 Bf5 Ng3 Bg6 Nf3 Nd7',
  'e4 c6 Nf3 d5 exd5 cxd5 d4 Nc6 c3 Bg4 Bf4 e6',
  'e4 c6 Nf3 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6',
  'e4 c6 d3 d5 Nc3 e6 Nf3 Nf6 g3',
  'e4 c6 f4 d5 e5',
  'e4 c6 c4 d5 cxd5 cxd5 exd5 Qxd5 Nc3 Qa5 d4',
  'e4 c6 c4 d5 cxd5 cxd5 exd5 Nf6 Nc3 Nxd5 Nf3 Nc6',
  'Nf3 c6 e4 d5 Nc3 Bg4 h3 Bxf3 Qxf3 e6',
  'Nf3 c6 g3 d5 Bg2 Bf5 O-O e6 d3 Nf6',

  // --- Italian, Four Knights, Three Knights, Two Knights, Bishop's, Scotch, Vienna, Petrov, Philidor, Ruy Lopez ---
  'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6',
  'e4 e5 Nf3 Nc6 Bc4 Bc5 O-O Nf6 d3 d6 c3 O-O Re1 a6',
  'e4 e5 Nf3 Nc6 Bc4 Bc5 d3 Nf6 c3 d6 O-O O-O',
  'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O',
  'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5 c6 dxc6 bxc6 Be2 h6',
  'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Nxe4 Re1 d5 Bxd5 Qxd5 Nc3',
  'e4 e5 Nf3 Nc6 Nc3 Nf6 Bc4 Bc5 d3 d6 O-O O-O',
  'e4 e5 Nf3 Nc6 Nc3 Nf6 Bc4 Bc5 d3 O-O O-O d6',
  'e4 e5 Nf3 Nc6 Nc3 Nf6 Bc4 Nxe4 Nxe4 d5 Bd3 dxe4 Bxe4',
  'e4 e5 Nf3 Nc6 Nc3 Bc5 Bc4 Nf6 d3 O-O O-O d6',
  'e4 e5 Nf3 Nc6 Nc3 Bc5 Bc4 d6 d3 Nf6 O-O O-O',
  'e4 e5 Nf3 Nc6 Nc3 d6 d4 exd4 Nxd4 Nf6 Bb5 Bd7',
  'e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6 Bg5 Bxc3 bxc3',
  'e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3 d5',
  'e4 e5 Nf3 Nc6 d3 Nf6 Be2 d5 Nbd2 Bc5 O-O O-O',
  'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nc3 Bb4 Nxc6 bxc6 Bd3 d5',
  'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7',
  'e4 e5 Nf3 Nc6 d4 d6 dxe5 dxe5 Qxd8 Nxd8 Nxe5',
  'e4 e5 Nf3 Nc6 c3 Nf6 d4 exd4 e5 Nd5 cxd4 Bb4 Bd2',
  'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3',
  'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8 Kxd8',
  'e4 e5 Nf3 Nf6 Nc3 Nc6 Bc4 Bc5 d3 d6 O-O O-O',
  'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7 c4',
  'e4 e5 Nf3 Nf6 d4 Nxe4 dxe5 d5 Nbd2 Nc6 Bd3',
  'e4 e5 Nf3 Nf6 d3 Nc6 Be2 d5 Nbd2 Bc5 O-O O-O',
  'e4 e5 Nf3 d6 Nc3 Nf6 d4 exd4 Nxd4 Be7 Be2 O-O O-O',
  'e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Be2 O-O O-O',
  'e4 e5 Bc4 Nf6 Nf3 Nc6 d3 Bc5 c3 d6 O-O O-O',
  'e4 e5 Bc4 Nf6 Nf3 Nc6 d3 d5 exd5 Nxd5 O-O Be7',
  'e4 e5 Bc4 Nf6 d3 Bc5 Nf3 Nc6 c3 d6 O-O O-O',
  'e4 e5 Bc4 Nf6 d3 Nc6 Nf3 Bc5 c3 d6 O-O O-O',
  'e4 e5 Bc4 Nf6 d3 d5 exd5 Nxd5 Nf3 Nc6 O-O',
  'e4 e5 Bc4 Nc6 Nf3 Nf6 d3 Bc5 c3 d6 O-O O-O',
  'e4 e5 Bc4 Nc6 d3 Bc5 Nf3 d6 c3 Nf6 O-O O-O',
  'e4 e5 Bc4 Bc5 Nf3 Nc6 c3 Nf6 d3 d6 O-O O-O',
  'e4 e5 Nc3 Nf6 Nf3 Nc6 Bc4 Bc5 d3 d6 O-O O-O',
  'e4 e5 Nc3 Nf6 Bc4 Nxe4 Qh5 Nd6 Bb3 Nc6 Nb5 g6 Qf3 f5 Qd5 Qe7 Nxc7 Kd8 Nxa8',
  'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Bc5 d4 Bb4',
  'e4 e5 Nc3 Bc5 Nf3 Nc6 Bc4 Nf6 d3 d6 O-O O-O',
  'e4 e5 Nc3 Bc5 Bc4 Nf6 d3 d6 Nf3 Nc6 O-O O-O',
  'e4 e5 Nc3 Nc6 Nf3 Nf6 Bb5 Bb4 O-O O-O d3 d6',

  // --- Sicilian Defence ---
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7',
  'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bg5 e6 Qd2 a6 O-O-O Bd7',
  'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5',
  'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e6 Nc3 Qc7 Be3 a6 Qd2 Nf6',
  'e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7 Re1 Nf6 c3 O-O d4 cxd4 cxd4',
  'e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 Nc3 Qc7 Bd3 Nf6 O-O Nc6',
  'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 Bc4 Nb6 Bb5',
  'e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 e6 Be2 Nc6 O-O',
  'e4 c5 c3 Nc6 d4 cxd4 cxd4 d5 exd5 Qxd5 Nf3 e5 Nc3 Bb4',
  'e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 Be3 e5 Qd2 Nge7',
  'e4 c5 Bc4 Nc6 Nf3 e6 O-O Nf6 Re1 d5 exd5 Nxd5',
  'e4 c5 Bc4 e6 Nc3 Nc6 Nf3 Nf6 O-O d5 exd5 exd5',
  'e4 c5 c4 Nc6 Nf3 g6 d4 cxd4 Nxd4 Bg7 Be3 Nf6 Nc3',

  // --- French Defence ---
  'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3 bxc3 Ne7 Qg4 O-O Bd3',
  'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O Nf3 c5',
  'e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6 Ne2 cxd4 cxd4',
  'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4 Nbd2 Na5',
  'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O Re1 Bg4',
  'e4 e6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Nf3 Ngf6 Nxf6 Nxf6 Bd3',

  // --- Scandinavian, Pirc, Modern, Alekhine ---
  'e4 d5 e5 Bf5 d4 e6 Nf3 c5 c3 Nc6 Be2',
  'e4 d5 e5 c5 d4 Nc6 c3 Bf5 Nf3 e6',
  'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 Bf5 Bc4 e6 Bd2 c6',
  'e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 a6 g3 Bg4 Bg2',
  'e4 d5 exd5 Qxd5 Nc3 Qe5 Be2 c6 Nf3 Qc7 d4',
  'e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 Be2 Bg7 O-O O-O c4 Nb6',
  'e4 d6 Bc4 Nf6 Nc3 g6 Nf3 Bg7 O-O O-O d4',
  'e4 d6 Nf3 Nf6 Nc3 g6 d4 Bg7 Bc4 O-O O-O c6',
  'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6',
  'e4 g6 d4 Bg7 Nc3 d6 Nf3 Nf6 Be2 O-O O-O c6',
  'e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7 c4 Nb6',
  'e4 Nf6 Nc3 d5 exd5 Nxd5 Nxd5 Qxd5 d4',
  'e4 Nf6 Nc3 Nc6 d4 d5 e5 Ne4',

  // --- Queen's Gambit, Indian Defences, Catalan, English, Réti, Flank ---
  'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6',
  'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 c6 Bd3 Nbd7 Qc2 O-O',
  'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6 Qe2 b5 Bb3',
  'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7',
  'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5 Be3 Qa5',
  'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6',
  'd4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3 Qxc3 b6 Bg5 Bb7',
  'd4 Nf6 c4 e6 g3 d5 Bg2 Be7 Nf3 O-O O-O dxc4 Qc2 a6 Qxc4 b5',
  'd4 Nf6 c4 e6 Nf3 b6 g3 Ba6 b3 Bb4 Bd2 Be7 Bg2 c6 O-O d5',
  'd4 Nf6 c4 c5 d5 e6 Nc3 exd5 cxd5 d6 e4 g6 Nf3 Bg7 Be2 O-O',
  'd4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6 Nc3 Qe8',
  'd4 e5 dxe5 Nc6 Nf3 Qe7',
  'd4 e5 e4 Nc6 Nf3 exd4 Nxd4 Bc5',
  'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 Bb4 Bg2 O-O O-O e4 Ng5 Bxc3 bxc3',
  'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 Nf6 O-O O-O d4 cxd4 Nxd4',
  'Nf3 d5 g3 Nf6 Bg2 c6 O-O Bf5 d3 e6 Nbd2 h6 e4',
  'Nf3 Nc6 d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7',
  'g3 e5 Bg2 d5 d3 Nf6 Nf3 Nc6 O-O Be7',
  'e3 d5 d4 Nf6 Bd3 e6 Nd2 c5 c3 Nc6',
  'd3 d5 Nf3 Nf6 g3 g6 Bg2 Bg7 O-O O-O',
  'b3 e5 Bb2 Nc6 e3 Nf6 Bb5 Bd6 Na3 O-O'
];

function fenKey(fen) {
  const parts = String(fen || '').split(' ');
  return parts.length >= 3 ? `${parts[0]} ${parts[1]} ${parts[2]}` : '';
}

function truncateAtDubious(moves, dubiousLists) {
  let limit = moves.length;
  for (const dub of dubiousLists) {
    if (dub.length <= limit && dub.every((m, idx) => moves[idx] === m)) {
      limit = Math.min(limit, dub.length - 1);
    }
  }
  return limit;
}

function addEdges(moves, limit, edgeMap) {
  const board = new Chess();
  const len = Math.min(moves.length, limit);
  for (let i = 0; i < len; i += 1) {
    const fb = fenKey(board.fen());
    let played = null;
    try { played = board.move(moves[i]); } catch { played = null; }
    if (!played) break;
    const uci = `${played.from}${played.to}${played.promotion || ''}`;
    if (!edgeMap.has(fb)) edgeMap.set(fb, new Set());
    edgeMap.get(fb).add(uci);
  }
}

function main() {
  const t0 = Date.now();
  const raw = JSON.parse(fs.readFileSync(OFFLINE_ECO_PATH, 'utf8'));
  const dubiousLists = DUBIOUS_ECO_PREFIXES.map((s) => s.split(' ').filter(Boolean));
  const edgeMap = new Map();
  const catalog = [];

  for (const [eco, name, pgn] of raw.entries) {
    const cleanMoves = String(pgn || '').replace(/\d+\.\s*/g, '').replace(/\s+/g, ' ').trim();
    const moves = cleanMoves.split(' ').filter(Boolean);
    const board = new Chess();
    let ok = true;
    for (const san of moves) {
      try { if (!board.move(san)) { ok = false; break; } } catch { ok = false; break; }
    }
    const endFenKey = ok ? fenKey(board.fen()) : '';
    catalog.push([String(eco).trim(), String(name).trim(), cleanMoves, endFenKey]);

    const limit = truncateAtDubious(moves, dubiousLists);
    if (limit > 0) addEdges(moves, limit, edgeMap);
  }

  for (const line of MAINSTREAM_THEORY_LINES) {
    const moves = line.split(' ').filter(Boolean);
    addEdges(moves, moves.length, edgeMap);
  }

  const compactEdges = {};
  let totalEdges = 0;
  for (const [fb, uciSet] of edgeMap) {
    const list = [...uciSet].sort();
    compactEdges[fb] = list.join(',');
    totalEdges += list.length;
  }

  fs.writeFileSync(OUT_CATALOG_PATH, JSON.stringify(catalog));
  fs.writeFileSync(OUT_EDGES_PATH, JSON.stringify(compactEdges));
  console.log(
    `Built eco-catalog.json (${catalog.length} entries, ${Math.round(fs.statSync(OUT_CATALOG_PATH).size / 1024)} KB) ` +
    `and book-edges.json (${Object.keys(compactEdges).length} FENs, ${totalEdges} edges, ${Math.round(fs.statSync(OUT_EDGES_PATH).size / 1024)} KB) ` +
    `in ${Date.now() - t0} ms`
  );
}

main();
