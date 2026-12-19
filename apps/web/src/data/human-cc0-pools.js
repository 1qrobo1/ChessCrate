// Verified Lichess CC0 puzzle pools.
// Rows come from the Lichess CC0 Puzzle Database offline snapshot
// (apps/api/data/offline-puzzles.json, 1,521 rows). Each selected puzzle keeps
// its Lichess puzzle id and game id (resolved through the public
// https://lichess.org/api/puzzle/{id} endpoint at build time). Every move line
// is validated with chess.js; Stockfish 19 evaluations were computed with the
// bundled stockfish-19-lite-single WASM (depth 12, re-checked at depth 10).
// Do not hand-edit engine numbers: apps/web/test/chess-truth.test.mjs re-checks
// legality, eval gaps, eval bands and quiet-move rules with chess.js + Stockfish 19.

export const LICHESS_CC0_POOL_SOURCE = 'Lichess CC0 Puzzle Database';

export const ENDGAME_TRAINER_BANK = Object.freeze([
  {
    "puzzleKey": "lichess-cc0-r5x1E",
    "puzzleId": "r5x1E",
    "gameId": "IiImmoZi",
    "sourceId": "r5x1E",
    "source": "Lichess CC0 · #r5x1E",
    "sourceUrl": "https://lichess.org/training/r5x1E",
    "category": "pawn",
    "color": "b",
    "moveNumber": 44,
    "prevFen": "8/2p5/1p3p2/2p1k3/P1P1P3/1P1K4/8/8 b - - 1 44",
    "answerUci": "e5f4",
    "solution": [
      "e5f4",
      "b3b4",
      "c5b4",
      "c4c5",
      "b4b3"
    ],
    "themes": [
      "crushing",
      "endgame",
      "long",
      "pawnEndgame"
    ],
    "rating": 2263
  },
  {
    "puzzleKey": "lichess-cc0-55s3f",
    "puzzleId": "55s3f",
    "gameId": "tTfCppDS",
    "sourceId": "55s3f",
    "source": "Lichess CC0 · #55s3f",
    "sourceUrl": "https://lichess.org/training/55s3f",
    "category": "pawn",
    "color": "b",
    "moveNumber": 49,
    "prevFen": "8/4K3/8/6k1/5p2/5P2/8/8 b - - 4 49",
    "answerUci": "g5h4",
    "solution": [
      "g5h4",
      "e7d6",
      "h4g3"
    ],
    "themes": [
      "crushing",
      "endgame",
      "pawnEndgame",
      "short"
    ],
    "rating": 918
  },
  {
    "puzzleKey": "lichess-cc0-L7u4T",
    "puzzleId": "L7u4T",
    "gameId": "DhEXVCpZ",
    "sourceId": "L7u4T",
    "source": "Lichess CC0 · #L7u4T",
    "sourceUrl": "https://lichess.org/training/L7u4T",
    "category": "pawn",
    "color": "b",
    "moveNumber": 46,
    "prevFen": "8/7p/6p1/6P1/5k1P/8/6K1/8 b - - 1 46",
    "answerUci": "f4g4",
    "solution": [
      "f4g4",
      "h4h5",
      "g4h5",
      "g2h3",
      "h5g5"
    ],
    "themes": [
      "crushing",
      "endgame",
      "long",
      "pawnEndgame"
    ],
    "rating": 1391
  },
  {
    "puzzleKey": "lichess-cc0-3N1f9",
    "puzzleId": "3N1f9",
    "gameId": "xUSnCXq1",
    "sourceId": "3N1f9",
    "source": "Lichess CC0 · #3N1f9",
    "sourceUrl": "https://lichess.org/training/3N1f9",
    "category": "pawn",
    "color": "b",
    "moveNumber": 42,
    "prevFen": "8/8/8/8/2k4K/p6P/P7/8 b - - 0 42",
    "answerUci": "c4c3",
    "solution": [
      "c4c3",
      "h4g4",
      "c3b2",
      "h3h4",
      "b2a2"
    ],
    "themes": [
      "crushing",
      "endgame",
      "long",
      "pawnEndgame"
    ],
    "rating": 799
  },
  {
    "puzzleKey": "lichess-cc0-v1h44",
    "puzzleId": "v1h44",
    "gameId": "54xppiM9",
    "sourceId": "v1h44",
    "source": "Lichess CC0 · #v1h44",
    "sourceUrl": "https://lichess.org/training/v1h44",
    "category": "pawn",
    "color": "b",
    "moveNumber": 48,
    "prevFen": "8/8/7K/8/5k1p/5P1P/8/8 b - - 3 48",
    "answerUci": "f4f3",
    "solution": [
      "f4f3",
      "h6g5",
      "f3g3"
    ],
    "themes": [
      "crushing",
      "endgame",
      "pawnEndgame",
      "short"
    ],
    "rating": 1161
  },
  {
    "puzzleKey": "lichess-cc0-bZSPU",
    "puzzleId": "bZSPU",
    "gameId": "4g65y7M7",
    "sourceId": "bZSPU",
    "source": "Lichess CC0 · #bZSPU",
    "sourceUrl": "https://lichess.org/training/bZSPU",
    "category": "pawn",
    "color": "b",
    "moveNumber": 33,
    "prevFen": "8/p6p/2k2p2/1p1p2p1/P2P2P1/1P1K1P1P/8/8 b - - 0 33",
    "answerUci": "c6b6",
    "solution": [
      "c6b6",
      "d3c2",
      "b6a5"
    ],
    "themes": [
      "crushing",
      "endgame",
      "pawnEndgame",
      "short"
    ],
    "rating": 2343
  },
  {
    "puzzleKey": "lichess-cc0-t6M0O",
    "puzzleId": "t6M0O",
    "gameId": "BdUVkc5O",
    "sourceId": "t6M0O",
    "source": "Lichess CC0 · #t6M0O",
    "sourceUrl": "https://lichess.org/training/t6M0O",
    "category": "rook",
    "color": "b",
    "moveNumber": 40,
    "prevFen": "8/7R/8/P7/K7/6k1/1P2r2p/8 b - - 1 40",
    "answerUci": "e2e4",
    "solution": [
      "e2e4",
      "a4b5",
      "e4h4"
    ],
    "themes": [
      "crushing",
      "endgame",
      "rookEndgame",
      "short"
    ],
    "rating": 1566
  },
  {
    "puzzleKey": "lichess-cc0-or8w5",
    "puzzleId": "or8w5",
    "gameId": "B9FQFGxj",
    "sourceId": "or8w5",
    "source": "Lichess CC0 · #or8w5",
    "sourceUrl": "https://lichess.org/training/or8w5",
    "category": "rook",
    "color": "b",
    "moveNumber": 43,
    "prevFen": "8/3r4/8/7p/1R2p1k1/4P1P1/6K1/8 b - - 1 43",
    "answerUci": "d7d2",
    "solution": [
      "d7d2",
      "g2f1",
      "g4f3"
    ],
    "themes": [
      "advantage",
      "endgame",
      "rookEndgame",
      "short"
    ],
    "rating": 1568
  },
  {
    "puzzleKey": "lichess-cc0-l4v4q",
    "puzzleId": "l4v4q",
    "gameId": "UPPVRSDp",
    "sourceId": "l4v4q",
    "source": "Lichess CC0 · #l4v4q",
    "sourceUrl": "https://lichess.org/training/l4v4q",
    "category": "rook",
    "color": "b",
    "moveNumber": 56,
    "prevFen": "8/8/5k2/2RK2p1/6P1/5P2/8/4r3 b - - 16 56",
    "answerUci": "e1e5",
    "solution": [
      "e1e5",
      "d5d4",
      "e5c5",
      "d4c5",
      "f6e5",
      "c5c6",
      "e5f4"
    ],
    "themes": [
      "crushing",
      "endgame",
      "rookEndgame",
      "veryLong"
    ],
    "rating": 1170
  },
  {
    "puzzleKey": "lichess-cc0-0018P",
    "puzzleId": "0018P",
    "gameId": "Xg1Gtfjr",
    "sourceId": "0018P",
    "source": "Lichess CC0 · #0018P",
    "sourceUrl": "https://lichess.org/training/0018P",
    "category": "rook",
    "color": "w",
    "moveNumber": 45,
    "prevFen": "5R2/1p6/p1p1k3/2P1r3/2K3p1/2P1p1P1/1P5P/8 w - - 2 45",
    "answerUci": "f8e8",
    "solution": [
      "f8e8",
      "e6f5",
      "e8e5",
      "f5e5",
      "c4d3",
      "e5d5",
      "d3e3",
      "a6a5",
      "e3f4",
      "d5c4",
      "f4g4"
    ],
    "themes": [
      "crushing",
      "endgame",
      "exposedKing",
      "rookEndgame",
      "veryLong"
    ],
    "rating": 1903
  },
  {
    "puzzleKey": "lichess-cc0-6Q8S4",
    "puzzleId": "6Q8S4",
    "gameId": "jfuQywYq",
    "sourceId": "6Q8S4",
    "source": "Lichess CC0 · #6Q8S4",
    "sourceUrl": "https://lichess.org/training/6Q8S4",
    "category": "rook",
    "color": "b",
    "moveNumber": 60,
    "prevFen": "R7/P6k/5p1P/r5pK/8/8/8/8 b - - 1 60",
    "answerUci": "a5a4",
    "solution": [
      "a5a4",
      "a8h8",
      "h7h8",
      "a7a8r",
      "a4a8"
    ],
    "themes": [
      "crushing",
      "endgame",
      "long",
      "rookEndgame"
    ],
    "rating": 1913
  },
  {
    "puzzleKey": "lichess-cc0-0VIC3",
    "puzzleId": "0VIC3",
    "gameId": "kCwmA6bh",
    "sourceId": "0VIC3",
    "source": "Lichess CC0 · #0VIC3",
    "sourceUrl": "https://lichess.org/training/0VIC3",
    "category": "rook",
    "color": "b",
    "moveNumber": 50,
    "prevFen": "8/6k1/6r1/7R/5KpP/8/8/8 b - - 0 50",
    "answerUci": "g4g3",
    "solution": [
      "g4g3",
      "h5b5",
      "g3g2"
    ],
    "themes": [
      "advancedPawn",
      "crushing",
      "endgame",
      "rookEndgame",
      "short"
    ],
    "rating": 1159
  },
  {
    "puzzleKey": "lichess-cc0-6E68K",
    "puzzleId": "6E68K",
    "gameId": "grGWcWPc",
    "sourceId": "6E68K",
    "source": "Lichess CC0 · #6E68K",
    "sourceUrl": "https://lichess.org/training/6E68K",
    "category": "minor",
    "color": "b",
    "moveNumber": 35,
    "prevFen": "5k2/1p3B1p/2p2K2/p7/P7/2P2P1P/1b6/8 b - - 0 35",
    "answerUci": "b2c3",
    "solution": [
      "b2c3",
      "f6e6",
      "b7b5",
      "f7g6",
      "h7g6"
    ],
    "themes": [
      "bishopEndgame",
      "crushing",
      "endgame",
      "long"
    ],
    "rating": 1953
  },
  {
    "puzzleKey": "lichess-cc0-40M87",
    "puzzleId": "40M87",
    "gameId": "YMsiHb1V",
    "sourceId": "40M87",
    "source": "Lichess CC0 · #40M87",
    "sourceUrl": "https://lichess.org/training/40M87",
    "category": "minor",
    "color": "b",
    "moveNumber": 39,
    "prevFen": "8/3b4/p2PB3/3P1k2/3K2p1/P4p2/6P1/8 b - - 1 39",
    "answerUci": "d7e6",
    "solution": [
      "d7e6",
      "g2f3",
      "g4g3",
      "d6d7",
      "e6d7"
    ],
    "themes": [
      "bishopEndgame",
      "crushing",
      "endgame",
      "long"
    ],
    "rating": 1645
  },
  {
    "puzzleKey": "lichess-cc0-HaozA",
    "puzzleId": "HaozA",
    "gameId": "rZvkU51u",
    "sourceId": "HaozA",
    "source": "Lichess CC0 · #HaozA",
    "sourceUrl": "https://lichess.org/training/HaozA",
    "category": "minor",
    "color": "b",
    "moveNumber": 47,
    "prevFen": "8/8/p2n2p1/7p/P1N2P1K/1P2k3/8/8 b - - 10 47",
    "answerUci": "d6c4",
    "solution": [
      "d6c4",
      "b3c4",
      "e3f4"
    ],
    "themes": [
      "crushing",
      "endgame",
      "knightEndgame",
      "short"
    ],
    "rating": 1822
  },
  {
    "puzzleKey": "lichess-cc0-29E0a",
    "puzzleId": "29E0a",
    "gameId": "3kzrbc3f",
    "sourceId": "29E0a",
    "source": "Lichess CC0 · #29E0a",
    "sourceUrl": "https://lichess.org/training/29E0a",
    "category": "minor",
    "color": "b",
    "moveNumber": 47,
    "prevFen": "8/8/8/2k5/p2p4/P5p1/4K1N1/8 b - - 1 47",
    "answerUci": "c5c4",
    "solution": [
      "c5c4",
      "e2f3",
      "c4b3",
      "f3g3",
      "b3a3"
    ],
    "themes": [
      "crushing",
      "endgame",
      "knightEndgame",
      "long"
    ],
    "rating": 2090
  },
  {
    "puzzleKey": "lichess-cc0-3rlP1",
    "puzzleId": "3rlP1",
    "gameId": "flQDOZC2",
    "sourceId": "3rlP1",
    "source": "Lichess CC0 · #3rlP1",
    "sourceUrl": "https://lichess.org/training/3rlP1",
    "category": "minor",
    "color": "b",
    "moveNumber": 38,
    "prevFen": "8/2p1N3/2P2p2/6p1/2K1k2p/7P/5P2/8 b - - 0 38",
    "answerUci": "g5g4",
    "solution": [
      "g5g4",
      "h3g4",
      "h4h3",
      "e7f5",
      "e4f3",
      "f5g3",
      "f3f2"
    ],
    "themes": [
      "crushing",
      "endgame",
      "knightEndgame",
      "veryLong"
    ],
    "rating": 2137
  },
  {
    "puzzleKey": "lichess-cc0-CLejI",
    "puzzleId": "CLejI",
    "gameId": "t2hE35H6",
    "sourceId": "CLejI",
    "source": "Lichess CC0 · #CLejI",
    "sourceUrl": "https://lichess.org/training/CLejI",
    "category": "minor",
    "color": "b",
    "moveNumber": 44,
    "prevFen": "5b2/8/5p2/3k3P/p2p2PB/5P2/1K6/8 b - - 2 44",
    "answerUci": "a4a3",
    "solution": [
      "a4a3",
      "b2b3",
      "d4d3"
    ],
    "themes": [
      "bishopEndgame",
      "crushing",
      "endgame",
      "short"
    ],
    "rating": 1969
  },
  {
    "puzzleKey": "lichess-cc0-70r5m",
    "puzzleId": "70r5m",
    "gameId": "ZcCRnDef",
    "sourceId": "70r5m",
    "source": "Lichess CC0 · #70r5m",
    "sourceUrl": "https://lichess.org/training/70r5m",
    "category": "queen",
    "color": "b",
    "moveNumber": 65,
    "prevFen": "8/8/p3q2p/3k4/1P1pQ1P1/P4P2/6K1/8 b - - 10 65",
    "answerUci": "e6e4",
    "solution": [
      "e6e4",
      "f3e4",
      "d5e4",
      "a3a4",
      "e4d5",
      "g2f3",
      "d5c4",
      "b4b5",
      "a6b5"
    ],
    "themes": [
      "crushing",
      "endgame",
      "queenEndgame",
      "veryLong"
    ],
    "rating": 2389
  },
  {
    "puzzleKey": "lichess-cc0-k9h6o",
    "puzzleId": "k9h6o",
    "gameId": "yvOoFFBY",
    "sourceId": "k9h6o",
    "source": "Lichess CC0 · #k9h6o",
    "sourceUrl": "https://lichess.org/training/k9h6o",
    "category": "queen",
    "color": "b",
    "moveNumber": 52,
    "prevFen": "8/8/6p1/P2k1p1p/2qQp2P/4P1P1/5K2/8 b - - 6 52",
    "answerUci": "c4d4",
    "solution": [
      "c4d4",
      "e3d4",
      "d5c6",
      "f2e1",
      "c6b5"
    ],
    "themes": [
      "crushing",
      "endgame",
      "long",
      "queenEndgame"
    ],
    "rating": 1936
  },
  {
    "puzzleKey": "lichess-cc0-6363V",
    "puzzleId": "6363V",
    "gameId": "xKQFS08c",
    "sourceId": "6363V",
    "source": "Lichess CC0 · #6363V",
    "sourceUrl": "https://lichess.org/training/6363V",
    "category": "queen",
    "color": "w",
    "moveNumber": 52,
    "prevFen": "8/5p1p/q4k2/P3p2p/8/1Q5P/6P1/7K w - - 7 52",
    "answerUci": "b3b6",
    "solution": [
      "b3b6",
      "a6b6",
      "a5b6"
    ],
    "themes": [
      "crushing",
      "endgame",
      "queenEndgame",
      "short"
    ],
    "rating": 1349
  },
  {
    "puzzleKey": "lichess-cc0-saZ6j",
    "puzzleId": "saZ6j",
    "gameId": "16A20c1j",
    "sourceId": "saZ6j",
    "source": "Lichess CC0 · #saZ6j",
    "sourceUrl": "https://lichess.org/training/saZ6j",
    "category": "queen",
    "color": "b",
    "moveNumber": 57,
    "prevFen": "Q7/8/6p1/8/5q1P/3K2k1/8/8 b - - 8 57",
    "answerUci": "f4f3",
    "solution": [
      "f4f3",
      "a8f3",
      "g3f3"
    ],
    "themes": [
      "crushing",
      "endgame",
      "queenEndgame",
      "short"
    ],
    "rating": 1602
  },
  {
    "puzzleKey": "lichess-cc0-d3040",
    "puzzleId": "d3040",
    "gameId": "3Ptyxf6v",
    "sourceId": "d3040",
    "source": "Lichess CC0 · #d3040",
    "sourceUrl": "https://lichess.org/training/d3040",
    "category": "queen",
    "color": "b",
    "moveNumber": 62,
    "prevFen": "8/8/5QK1/8/4k1p1/6P1/8/5q2 b - - 2 62",
    "answerUci": "f1f6",
    "solution": [
      "f1f6",
      "g6f6",
      "e4f3",
      "f6f5",
      "f3g3"
    ],
    "themes": [
      "crushing",
      "endgame",
      "long",
      "queenEndgame"
    ],
    "rating": 951
  },
  {
    "puzzleKey": "lichess-cc0-67j9S",
    "puzzleId": "67j9S",
    "gameId": "EwkSehdy",
    "sourceId": "67j9S",
    "source": "Lichess CC0 · #67j9S",
    "sourceUrl": "https://lichess.org/training/67j9S",
    "category": "queen",
    "color": "b",
    "moveNumber": 70,
    "prevFen": "6k1/8/8/PPK5/3P4/Q3P3/5q2/8 b - - 0 70",
    "answerUci": "f2f8",
    "solution": [
      "f2f8",
      "c5b6",
      "f8a3"
    ],
    "themes": [
      "crushing",
      "endgame",
      "queenEndgame",
      "short",
      "skewer"
    ],
    "rating": 1311
  }
]);

export const STARTER_CONVERSION_SET = Object.freeze([
  {
    "puzzleKey": "conversion-cc0-Q96RE",
    "puzzleId": "Q96RE",
    "gameId": "BJULzyJJ",
    "sourceId": "Q96RE",
    "source": "Lichess CC0 endgame #Q96RE",
    "sourceUrl": "https://lichess.org/training/Q96RE",
    "color": "b",
    "moveNumber": 55,
    "prevFen": "8/8/8/5p2/6R1/1P3k1K/P7/8 b - - 0 55",
    "answerUci": "f5g4",
    "bestSan": "fxg4+",
    "san": "Kf2",
    "uci": "f3f2",
    "playedSan": "Kf2",
    "classification": {
      "type": "conversion",
      "bestMove": "fxg4+",
      "bestMoveUci": "f5g4",
      "beforeCp": -721,
      "sfBestSan": "fxg4+",
      "sfPvUci": [
        "f5g4",
        "h3h4",
        "g4g3",
        "h4g5",
        "g3g2",
        "g5h6",
        "g2g1q"
      ],
      "themes": [
        "crushing",
        "endgame",
        "long"
      ]
    },
    "themes": [
      "crushing",
      "endgame",
      "long"
    ],
    "rating": 1470
  },
  {
    "puzzleKey": "conversion-cc0-0000D",
    "puzzleId": "0000D",
    "gameId": "F8M8OS71",
    "sourceId": "0000D",
    "source": "Lichess CC0 endgame #0000D",
    "sourceUrl": "https://lichess.org/training/0000D",
    "color": "b",
    "moveNumber": 27,
    "prevFen": "5rk1/1p3ppp/pq1Q1b2/8/8/1P3N2/P4PPP/3R2K1 b - - 3 27",
    "answerUci": "f8d8",
    "bestSan": "Rd8",
    "san": "Kh8",
    "uci": "g8h8",
    "playedSan": "Kh8",
    "classification": {
      "type": "conversion",
      "bestMove": "Rd8",
      "bestMoveUci": "f8d8",
      "beforeCp": -376,
      "sfBestSan": "Rd8",
      "sfPvUci": [
        "f8d8",
        "d6d8",
        "f6d8",
        "h2h3",
        "b6c7",
        "g2g3",
        "g7g5"
      ],
      "themes": [
        "advantage",
        "endgame",
        "short"
      ]
    },
    "themes": [
      "advantage",
      "endgame",
      "short"
    ],
    "rating": 1529
  },
  {
    "puzzleKey": "conversion-cc0-W9p0e",
    "puzzleId": "W9p0e",
    "gameId": "n3c4UIOC",
    "sourceId": "W9p0e",
    "source": "Lichess CC0 endgame #W9p0e",
    "sourceUrl": "https://lichess.org/training/W9p0e",
    "color": "b",
    "moveNumber": 62,
    "prevFen": "8/8/8/6N1/1k4P1/8/2p5/2K1n3 b - - 0 62",
    "answerUci": "b4b3",
    "bestSan": "Kb3",
    "san": "Ka5",
    "uci": "b4a5",
    "playedSan": "Ka5",
    "classification": {
      "type": "conversion",
      "bestMove": "Kb3",
      "bestMoveUci": "b4b3",
      "beforeCp": -489,
      "sfBestSan": "Kb3",
      "sfPvUci": [
        "b4b3",
        "g5e4",
        "e1d3",
        "c1d2",
        "c2c1q",
        "d2d3",
        "c1f4",
        "g4g5"
      ],
      "themes": [
        "crushing",
        "endgame",
        "knightEndgame",
        "short"
      ]
    },
    "themes": [
      "crushing",
      "endgame",
      "knightEndgame",
      "short"
    ],
    "rating": 1884
  },
  {
    "puzzleKey": "conversion-cc0-0VJpl",
    "puzzleId": "0VJpl",
    "gameId": "RV4WCQZz",
    "sourceId": "0VJpl",
    "source": "Lichess CC0 endgame #0VJpl",
    "sourceUrl": "https://lichess.org/training/0VJpl",
    "color": "w",
    "moveNumber": 36,
    "prevFen": "2b3k1/4qp1p/r5p1/3Q4/8/5N2/5PP1/R5K1 w - - 0 36",
    "answerUci": "a1a6",
    "bestSan": "Rxa6",
    "san": "Kh2",
    "uci": "g1h2",
    "playedSan": "Kh2",
    "classification": {
      "type": "conversion",
      "bestMove": "Rxa6",
      "bestMoveUci": "a1a6",
      "beforeCp": 504,
      "sfBestSan": "Rxa6",
      "sfPvUci": [
        "a1a6",
        "c8a6",
        "d5a8",
        "g8g7",
        "a8a6",
        "h7h6",
        "a6f1",
        "g7h7"
      ],
      "themes": [
        "advantage",
        "endgame",
        "fork",
        "long"
      ]
    },
    "themes": [
      "advantage",
      "endgame",
      "fork",
      "long"
    ],
    "rating": 1159
  },
  {
    "puzzleKey": "conversion-cc0-7X4c4",
    "puzzleId": "7X4c4",
    "gameId": "GKiTAMQr",
    "sourceId": "7X4c4",
    "source": "Lichess CC0 endgame #7X4c4",
    "sourceUrl": "https://lichess.org/training/7X4c4",
    "color": "b",
    "moveNumber": 39,
    "prevFen": "2r3k1/5p1p/6p1/4P3/4n3/4P2P/R1p1K1P1/2N5 b - - 2 39",
    "answerUci": "e4c3",
    "bestSan": "Nc3+",
    "san": "Kh8",
    "uci": "g8h8",
    "playedSan": "Kh8",
    "classification": {
      "type": "conversion",
      "bestMove": "Nc3+",
      "bestMoveUci": "e4c3",
      "beforeCp": -528,
      "sfBestSan": "Nc3+",
      "sfPvUci": [
        "e4c3",
        "e2d2",
        "c3a2",
        "c1a2",
        "g8f8",
        "e5e6",
        "f7e6"
      ],
      "themes": [
        "crushing",
        "endgame",
        "fork",
        "short"
      ]
    },
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "short"
    ],
    "rating": 852
  },
  {
    "puzzleKey": "conversion-cc0-p5p5w",
    "puzzleId": "p5p5w",
    "gameId": "uN6Lqa5F",
    "sourceId": "p5p5w",
    "source": "Lichess CC0 endgame #p5p5w",
    "sourceUrl": "https://lichess.org/training/p5p5w",
    "color": "b",
    "moveNumber": 25,
    "prevFen": "4r1k1/Q4p1p/4q1p1/8/1P6/P3R1P1/2P4P/6K1 b - - 0 25",
    "answerUci": "e6e3",
    "bestSan": "Qxe3+",
    "san": "Kh8",
    "uci": "g8h8",
    "playedSan": "Kh8",
    "classification": {
      "type": "conversion",
      "bestMove": "Qxe3+",
      "bestMoveUci": "e6e3",
      "beforeCp": -474,
      "sfBestSan": "Qxe3+",
      "sfPvUci": [
        "e6e3",
        "a7e3",
        "e8e3",
        "b4b5",
        "e3a3",
        "b5b6",
        "a3a1",
        "g1f2"
      ],
      "themes": [
        "crushing",
        "endgame",
        "short"
      ]
    },
    "themes": [
      "crushing",
      "endgame",
      "short"
    ],
    "rating": 582
  },
  {
    "puzzleKey": "conversion-cc0-O4a6e",
    "puzzleId": "O4a6e",
    "gameId": "28YKvO99",
    "sourceId": "O4a6e",
    "source": "Lichess CC0 endgame #O4a6e",
    "sourceUrl": "https://lichess.org/training/O4a6e",
    "color": "b",
    "moveNumber": 58,
    "prevFen": "6Q1/8/3k4/1K1P1p2/3q4/1P6/8/8 b - - 7 58",
    "answerUci": "d4d5",
    "bestSan": "Qxd5+",
    "san": "Kc7",
    "uci": "d6c7",
    "playedSan": "Kc7",
    "classification": {
      "type": "conversion",
      "bestMove": "Qxd5+",
      "bestMoveUci": "d4d5",
      "beforeCp": -341,
      "sfBestSan": "Qxd5+",
      "sfPvUci": [
        "d4d5",
        "g8d5",
        "d6d5",
        "b5b4",
        "d5d4",
        "b4b5"
      ],
      "themes": [
        "crushing",
        "endgame",
        "queenEndgame",
        "short"
      ]
    },
    "themes": [
      "crushing",
      "endgame",
      "queenEndgame",
      "short"
    ],
    "rating": 1608
  },
  {
    "puzzleKey": "conversion-cc0-I1J6i",
    "puzzleId": "I1J6i",
    "gameId": "f7wuVusQ",
    "sourceId": "I1J6i",
    "source": "Lichess CC0 endgame #I1J6i",
    "sourceUrl": "https://lichess.org/training/I1J6i",
    "color": "b",
    "moveNumber": 57,
    "prevFen": "8/8/7p/p1k3p1/P3K1P1/1P6/8/8 b - - 5 57",
    "answerUci": "c5b4",
    "bestSan": "Kb4",
    "san": "Kb6",
    "uci": "c5b6",
    "playedSan": "Kb6",
    "classification": {
      "type": "conversion",
      "bestMove": "Kb4",
      "bestMoveUci": "c5b4",
      "beforeCp": -330,
      "sfBestSan": "Kb4",
      "sfPvUci": [
        "c5b4",
        "e4f5",
        "b4b3",
        "f5g6",
        "b3a4",
        "g6h6",
        "a4b4",
        "h6g5"
      ],
      "themes": [
        "crushing",
        "endgame",
        "long",
        "pawnEndgame"
      ]
    },
    "themes": [
      "crushing",
      "endgame",
      "long",
      "pawnEndgame"
    ],
    "rating": 989
  }
]);

export const STARTER_BLUNDER_SHIELD = Object.freeze([
  {
    "puzzleKey": "shield-cc0-0VJ1a",
    "puzzleId": "0VJ1a",
    "gameId": "exfYYwKq",
    "sourceId": "0VJ1a",
    "source": "Lichess CC0 · #0VJ1a",
    "sourceUrl": "https://lichess.org/training/0VJ1a",
    "rating": 1993,
    "color": "b",
    "moveNumber": 17,
    "prevFen": "r2q2k1/pp1bp1bp/3p2p1/2pr2N1/3n1PB1/4B3/PP4PP/R2Q1RK1 b - - 1 17",
    "san": "Bb5",
    "uci": "d7b5",
    "answerUci": "d7g4",
    "bestSan": "Bxg4",
    "classification": {
      "type": "blunder",
      "bestMove": "Bxg4",
      "bestMoveUci": "d7g4",
      "beforeCp": -452,
      "afterCp": 454,
      "safeEvalCp": -452,
      "blunderEvalCp": 454,
      "gapCp": 906,
      "sfPvUci": [
        "d7g4",
        "d1g4",
        "d8c8",
        "f4f5",
        "d5f5",
        "g4h4"
      ]
    },
    "themes": [
      "advantage",
      "fork",
      "middlegame",
      "pin",
      "short"
    ]
  },
  {
    "puzzleKey": "shield-cc0-0VHBM",
    "puzzleId": "0VHBM",
    "gameId": "0cerD8sd",
    "sourceId": "0VHBM",
    "source": "Lichess CC0 · #0VHBM",
    "sourceUrl": "https://lichess.org/training/0VHBM",
    "rating": 1906,
    "color": "b",
    "moveNumber": 23,
    "prevFen": "r5k1/pb3pp1/4p2p/2p3r1/7q/1QP4P/PP3PP1/3RRBK1 b - - 2 23",
    "san": "Bxg2",
    "uci": "b7g2",
    "answerUci": "b7f3",
    "bestSan": "Bf3",
    "classification": {
      "type": "blunder",
      "bestMove": "Bf3",
      "bestMoveUci": "b7f3",
      "beforeCp": -340,
      "afterCp": 402,
      "safeEvalCp": -340,
      "blunderEvalCp": 402,
      "gapCp": 742,
      "sfPvUci": [
        "b7f3",
        "d1d3",
        "h4h3",
        "d3f3",
        "h3f3",
        "e1e6"
      ]
    },
    "themes": [
      "advantage",
      "master",
      "middlegame",
      "short"
    ]
  },
  {
    "puzzleKey": "shield-cc0-MttNw",
    "puzzleId": "MttNw",
    "gameId": "5zFazLjA",
    "sourceId": "MttNw",
    "source": "Lichess CC0 · #MttNw",
    "sourceUrl": "https://lichess.org/training/MttNw",
    "rating": 2133,
    "color": "w",
    "moveNumber": 13,
    "prevFen": "r2q1rk1/p2nbppp/2Q1b3/3p4/R7/2PP2P1/1P2PPBP/1NB1K2R w K - 0 13",
    "san": "Bxd5",
    "uci": "g2d5",
    "answerUci": "c1e3",
    "bestSan": "Be3",
    "classification": {
      "type": "blunder",
      "bestMove": "Be3",
      "bestMoveUci": "c1e3",
      "beforeCp": 209,
      "afterCp": -339,
      "safeEvalCp": 209,
      "blunderEvalCp": -339,
      "gapCp": 548,
      "sfPvUci": [
        "c1e3",
        "a8c8",
        "c6a6",
        "c8b8",
        "b2b4",
        "d7c5"
      ]
    },
    "themes": [
      "advantage",
      "opening",
      "short"
    ]
  },
  {
    "puzzleKey": "shield-cc0-002Ua",
    "puzzleId": "002Ua",
    "gameId": "06i3eMVp",
    "sourceId": "002Ua",
    "source": "Lichess CC0 · #002Ua",
    "sourceUrl": "https://lichess.org/training/002Ua",
    "rating": 1666,
    "color": "w",
    "moveNumber": 16,
    "prevFen": "r4rk1/pp3ppp/3p1q2/P1P1p3/2B5/2B2n2/2P2P1P/R2Q1RK1 w - - 0 16",
    "san": "Kh1",
    "uci": "g1h1",
    "answerUci": "g1g2",
    "bestSan": "Kg2",
    "classification": {
      "type": "blunder",
      "bestMove": "Kg2",
      "bestMoveUci": "g1g2",
      "beforeCp": 216,
      "afterCp": -602,
      "safeEvalCp": 216,
      "blunderEvalCp": -602,
      "gapCp": 818,
      "sfPvUci": [
        "g1g2",
        "f6g5",
        "g2f3",
        "g5f4",
        "f3g2",
        "f4c4"
      ]
    },
    "themes": [
      "crushing",
      "kingsideAttack",
      "middlegame",
      "short"
    ]
  },
  {
    "puzzleKey": "shield-cc0-2WC8O",
    "puzzleId": "2WC8O",
    "gameId": "9onkXJIo",
    "sourceId": "2WC8O",
    "source": "Lichess CC0 · #2WC8O",
    "sourceUrl": "https://lichess.org/training/2WC8O",
    "rating": 2030,
    "color": "w",
    "moveNumber": 20,
    "prevFen": "3r1rk1/1b2p1bp/pnq1p1p1/2pn4/2B2P2/4NN2/PPP1Q1PP/R1BR2K1 w - - 15 20",
    "san": "Bxa6",
    "uci": "c4a6",
    "answerUci": "e3d5",
    "bestSan": "Nxd5",
    "classification": {
      "type": "blunder",
      "bestMove": "Nxd5",
      "bestMoveUci": "e3d5",
      "beforeCp": 17,
      "afterCp": -379,
      "safeEvalCp": 17,
      "blunderEvalCp": -379,
      "gapCp": 396,
      "sfPvUci": [
        "e3d5",
        "e6d5",
        "c4a6",
        "b7a6",
        "e2a6"
      ]
    },
    "themes": [
      "crushing",
      "kingsideAttack",
      "master",
      "middlegame",
      "short"
    ]
  },
  {
    "puzzleKey": "shield-cc0-p7gsg",
    "puzzleId": "p7gsg",
    "gameId": "1SPEYoRa",
    "sourceId": "p7gsg",
    "source": "Lichess CC0 · #p7gsg",
    "sourceUrl": "https://lichess.org/training/p7gsg",
    "rating": 1512,
    "color": "w",
    "moveNumber": 16,
    "prevFen": "r2q1rk1/pp1nbppp/4b3/4B3/8/P2P2P1/3NPPBP/R2Q1RK1 w - - 1 16",
    "san": "Bxb7",
    "uci": "g2b7",
    "answerUci": "e5d4",
    "bestSan": "Bd4",
    "classification": {
      "type": "blunder",
      "bestMove": "Bd4",
      "bestMoveUci": "e5d4",
      "beforeCp": 139,
      "afterCp": -342,
      "safeEvalCp": 139,
      "blunderEvalCp": -342,
      "gapCp": 481,
      "sfPvUci": [
        "e5d4",
        "d7c5",
        "d4c5",
        "e7c5",
        "g2b7",
        "a8b8"
      ]
    },
    "themes": [
      "advantage",
      "opening",
      "short"
    ]
  },
  {
    "puzzleKey": "shield-cc0-2WFSb",
    "puzzleId": "2WFSb",
    "gameId": "TiDA2bD8",
    "sourceId": "2WFSb",
    "source": "Lichess CC0 · #2WFSb",
    "sourceUrl": "https://lichess.org/training/2WFSb",
    "rating": 1928,
    "color": "b",
    "moveNumber": 16,
    "prevFen": "r1b1r1k1/1p3ppp/p1nRp3/2p5/B1P5/P7/1P2NPPP/5RK1 b - - 1 16",
    "san": "Rd8",
    "uci": "e8d8",
    "answerUci": "e6e5",
    "bestSan": "e5",
    "classification": {
      "type": "blunder",
      "bestMove": "e5",
      "bestMoveUci": "e6e5",
      "beforeCp": -4,
      "afterCp": 531,
      "safeEvalCp": -4,
      "blunderEvalCp": 531,
      "gapCp": 535,
      "sfPvUci": [
        "e6e5",
        "a4c6",
        "b7c6",
        "d6c6",
        "a8b8",
        "e2c3"
      ]
    },
    "themes": [
      "advantage",
      "middlegame",
      "short"
    ]
  },
  {
    "puzzleKey": "shield-cc0-GuA5q",
    "puzzleId": "GuA5q",
    "gameId": "fv9tS459",
    "sourceId": "GuA5q",
    "source": "Lichess CC0 · #GuA5q",
    "sourceUrl": "https://lichess.org/training/GuA5q",
    "rating": 1319,
    "color": "w",
    "moveNumber": 16,
    "prevFen": "r1b2rk1/p1p1q1b1/1p1p3p/3P2p1/2PNn3/3Q3P/PP4P1/2K1RBNR w - - 2 16",
    "san": "Qxe4",
    "uci": "d3e4",
    "answerUci": "g1f3",
    "bestSan": "Ngf3",
    "classification": {
      "type": "blunder",
      "bestMove": "Ngf3",
      "bestMoveUci": "g1f3",
      "beforeCp": 194,
      "afterCp": -369,
      "safeEvalCp": 194,
      "blunderEvalCp": -369,
      "gapCp": 563,
      "sfPvUci": [
        "g1f3",
        "f8e8",
        "d3c2",
        "c8d7",
        "f1d3",
        "g7d4"
      ]
    },
    "themes": [
      "crushing",
      "opening",
      "short"
    ]
  },
  {
    "puzzleKey": "shield-cc0-001Fg",
    "puzzleId": "001Fg",
    "gameId": "y0QalMAw",
    "sourceId": "001Fg",
    "source": "Lichess CC0 · #001Fg",
    "sourceUrl": "https://lichess.org/training/001Fg",
    "rating": 1256,
    "color": "w",
    "moveNumber": 30,
    "prevFen": "2R2r1k/pQ4pp/5rp1/3B4/q2n4/7P/P4PP1/5RK1 w - - 3 30",
    "san": "Rc7",
    "uci": "c8c7",
    "answerUci": "f1e1",
    "bestSan": "Re1",
    "classification": {
      "type": "blunder",
      "bestMove": "Re1",
      "bestMoveUci": "f1e1",
      "beforeCp": 288,
      "afterCp": -565,
      "safeEvalCp": 288,
      "blunderEvalCp": -565,
      "gapCp": 853,
      "sfPvUci": [
        "f1e1",
        "d4e2",
        "g1h1",
        "a4d4",
        "b7b8",
        "d4f2"
      ]
    },
    "themes": [
      "advantage",
      "middlegame",
      "veryLong"
    ]
  },
  {
    "puzzleKey": "shield-cc0-BzDSS",
    "puzzleId": "BzDSS",
    "gameId": "E8RcI52f",
    "sourceId": "BzDSS",
    "source": "Lichess CC0 · #BzDSS",
    "sourceUrl": "https://lichess.org/training/BzDSS",
    "rating": 1718,
    "color": "w",
    "moveNumber": 16,
    "prevFen": "2rq1rk1/p2bbpp1/1p1p3p/4n3/2P1B3/4P1P1/PPQN1P1P/R1B2RK1 w - - 1 16",
    "san": "Nf3",
    "uci": "d2f3",
    "answerUci": "b2b3",
    "bestSan": "b3",
    "classification": {
      "type": "blunder",
      "bestMove": "b3",
      "bestMoveUci": "b2b3",
      "beforeCp": 124,
      "afterCp": -315,
      "safeEvalCp": 124,
      "blunderEvalCp": -315,
      "gapCp": 439,
      "sfPvUci": [
        "b2b3",
        "b6b5",
        "c1b2",
        "b5c4",
        "d2c4",
        "e5c4"
      ]
    },
    "themes": [
      "advantage",
      "opening",
      "short"
    ]
  },
  {
    "puzzleKey": "shield-cc0-EWuWu",
    "puzzleId": "EWuWu",
    "gameId": "91I728Y3",
    "sourceId": "EWuWu",
    "source": "Lichess CC0 · #EWuWu",
    "sourceUrl": "https://lichess.org/training/EWuWu",
    "rating": 1296,
    "color": "w",
    "moveNumber": 34,
    "prevFen": "4r3/pp1k2q1/2p4r/3p1p2/3P1N2/1P3B1P/P4Q1K/4R3 w - - 4 34",
    "san": "Nd3",
    "uci": "f4d3",
    "answerUci": "e1e8",
    "bestSan": "Rxe8",
    "classification": {
      "type": "blunder",
      "bestMove": "Rxe8",
      "bestMoveUci": "e1e8",
      "beforeCp": 159,
      "afterCp": -678,
      "safeEvalCp": 159,
      "blunderEvalCp": -678,
      "gapCp": 837,
      "sfPvUci": [
        "e1e8",
        "d7e8",
        "b3b4",
        "a7a6",
        "f2e3",
        "e8d7"
      ]
    },
    "themes": [
      "advantage",
      "attraction",
      "long",
      "middlegame",
      "sacrifice"
    ]
  },
  {
    "puzzleKey": "shield-cc0-0VGVn",
    "puzzleId": "0VGVn",
    "gameId": "8NiRDC7b",
    "sourceId": "0VGVn",
    "source": "Lichess CC0 · #0VGVn",
    "sourceUrl": "https://lichess.org/training/0VGVn",
    "rating": 2058,
    "color": "w",
    "moveNumber": 30,
    "prevFen": "4rr1k/1N4b1/p1NP3p/Q4p2/4p1p1/1B5q/PPP2PKP/3R1R2 w - - 1 30",
    "san": "Kg1",
    "uci": "g2g1",
    "answerUci": "g2h1",
    "bestSan": "Kh1",
    "classification": {
      "type": "blunder",
      "bestMove": "Kh1",
      "bestMoveUci": "g2h1",
      "beforeCp": 389,
      "afterCp": -52,
      "safeEvalCp": 389,
      "blunderEvalCp": -52,
      "gapCp": 441,
      "sfPvUci": [
        "g2h1",
        "f5f4",
        "c6e7",
        "g4g3",
        "f2g3",
        "f4g3"
      ]
    },
    "themes": [
      "crushing",
      "master",
      "middlegame",
      "quietMove",
      "short"
    ]
  }
]);

export const STARTER_BLUNDER_FIX = Object.freeze([
  {
    "puzzleKey": "fix-cc0-0VJ1a",
    "puzzleId": "0VJ1a",
    "gameId": "exfYYwKq",
    "sourceId": "0VJ1a",
    "source": "Lichess CC0 · #0VJ1a",
    "sourceUrl": "https://lichess.org/training/0VJ1a",
    "rating": 1993,
    "color": "b",
    "moveNumber": 17,
    "prevFen": "r2q2k1/pp1bp1bp/3p2p1/2pr2N1/3n1PB1/4B3/PP4PP/R2Q1RK1 b - - 1 17",
    "san": "Bb5",
    "uci": "d7b5",
    "answerUci": "d7g4",
    "bestSan": "Bxg4",
    "classification": {
      "type": "blunder",
      "bestMove": "Bxg4",
      "bestMoveUci": "d7g4",
      "beforeCp": -452,
      "afterCp": 454,
      "safeEvalCp": -452,
      "blunderEvalCp": 454,
      "gapCp": 906,
      "sfPvUci": [
        "d7g4",
        "d1g4",
        "d8c8",
        "f4f5",
        "d5f5",
        "g4h4"
      ],
      "winDrop": 91
    },
    "themes": [
      "advantage",
      "fork",
      "middlegame",
      "pin",
      "short"
    ],
    "fen": "r2q2k1/pp2p1bp/3p2p1/1bpr2N1/3n1PB1/4B3/PP4PP/R2Q1RK1 w - - 2 18"
  },
  {
    "puzzleKey": "fix-cc0-0VHBM",
    "puzzleId": "0VHBM",
    "gameId": "0cerD8sd",
    "sourceId": "0VHBM",
    "source": "Lichess CC0 · #0VHBM",
    "sourceUrl": "https://lichess.org/training/0VHBM",
    "rating": 1906,
    "color": "b",
    "moveNumber": 23,
    "prevFen": "r5k1/pb3pp1/4p2p/2p3r1/7q/1QP4P/PP3PP1/3RRBK1 b - - 2 23",
    "san": "Bxg2",
    "uci": "b7g2",
    "answerUci": "b7f3",
    "bestSan": "Bf3",
    "classification": {
      "type": "blunder",
      "bestMove": "Bf3",
      "bestMoveUci": "b7f3",
      "beforeCp": -340,
      "afterCp": 402,
      "safeEvalCp": -340,
      "blunderEvalCp": 402,
      "gapCp": 742,
      "sfPvUci": [
        "b7f3",
        "d1d3",
        "h4h3",
        "d3f3",
        "h3f3",
        "e1e6"
      ],
      "winDrop": 74
    },
    "themes": [
      "advantage",
      "master",
      "middlegame",
      "short"
    ],
    "fen": "r5k1/p4pp1/4p2p/2p3r1/7q/1QP4P/PP3Pb1/3RRBK1 w - - 0 24"
  },
  {
    "puzzleKey": "fix-cc0-MttNw",
    "puzzleId": "MttNw",
    "gameId": "5zFazLjA",
    "sourceId": "MttNw",
    "source": "Lichess CC0 · #MttNw",
    "sourceUrl": "https://lichess.org/training/MttNw",
    "rating": 2133,
    "color": "w",
    "moveNumber": 13,
    "prevFen": "r2q1rk1/p2nbppp/2Q1b3/3p4/R7/2PP2P1/1P2PPBP/1NB1K2R w K - 0 13",
    "san": "Bxd5",
    "uci": "g2d5",
    "answerUci": "c1e3",
    "bestSan": "Be3",
    "classification": {
      "type": "blunder",
      "bestMove": "Be3",
      "bestMoveUci": "c1e3",
      "beforeCp": 209,
      "afterCp": -339,
      "safeEvalCp": 209,
      "blunderEvalCp": -339,
      "gapCp": 548,
      "sfPvUci": [
        "c1e3",
        "a8c8",
        "c6a6",
        "c8b8",
        "b2b4",
        "d7c5"
      ],
      "winDrop": 55
    },
    "themes": [
      "advantage",
      "opening",
      "short"
    ],
    "fen": "r2q1rk1/p2nbppp/2Q1b3/3B4/R7/2PP2P1/1P2PP1P/1NB1K2R b K - 0 13"
  },
  {
    "puzzleKey": "fix-cc0-002Ua",
    "puzzleId": "002Ua",
    "gameId": "06i3eMVp",
    "sourceId": "002Ua",
    "source": "Lichess CC0 · #002Ua",
    "sourceUrl": "https://lichess.org/training/002Ua",
    "rating": 1666,
    "color": "w",
    "moveNumber": 16,
    "prevFen": "r4rk1/pp3ppp/3p1q2/P1P1p3/2B5/2B2n2/2P2P1P/R2Q1RK1 w - - 0 16",
    "san": "Kh1",
    "uci": "g1h1",
    "answerUci": "g1g2",
    "bestSan": "Kg2",
    "classification": {
      "type": "blunder",
      "bestMove": "Kg2",
      "bestMoveUci": "g1g2",
      "beforeCp": 216,
      "afterCp": -602,
      "safeEvalCp": 216,
      "blunderEvalCp": -602,
      "gapCp": 818,
      "sfPvUci": [
        "g1g2",
        "f6g5",
        "g2f3",
        "g5f4",
        "f3g2",
        "f4c4"
      ],
      "winDrop": 82
    },
    "themes": [
      "crushing",
      "kingsideAttack",
      "middlegame",
      "short"
    ],
    "fen": "r4rk1/pp3ppp/3p1q2/P1P1p3/2B5/2B2n2/2P2P1P/R2Q1R1K b - - 1 16"
  },
  {
    "puzzleKey": "fix-cc0-2WC8O",
    "puzzleId": "2WC8O",
    "gameId": "9onkXJIo",
    "sourceId": "2WC8O",
    "source": "Lichess CC0 · #2WC8O",
    "sourceUrl": "https://lichess.org/training/2WC8O",
    "rating": 2030,
    "color": "w",
    "moveNumber": 20,
    "prevFen": "3r1rk1/1b2p1bp/pnq1p1p1/2pn4/2B2P2/4NN2/PPP1Q1PP/R1BR2K1 w - - 15 20",
    "san": "Bxa6",
    "uci": "c4a6",
    "answerUci": "e3d5",
    "bestSan": "Nxd5",
    "classification": {
      "type": "blunder",
      "bestMove": "Nxd5",
      "bestMoveUci": "e3d5",
      "beforeCp": 17,
      "afterCp": -379,
      "safeEvalCp": 17,
      "blunderEvalCp": -379,
      "gapCp": 396,
      "sfPvUci": [
        "e3d5",
        "e6d5",
        "c4a6",
        "b7a6",
        "e2a6"
      ],
      "winDrop": 40
    },
    "themes": [
      "crushing",
      "kingsideAttack",
      "master",
      "middlegame",
      "short"
    ],
    "fen": "3r1rk1/1b2p1bp/Bnq1p1p1/2pn4/5P2/4NN2/PPP1Q1PP/R1BR2K1 b - - 0 20"
  },
  {
    "puzzleKey": "fix-cc0-p7gsg",
    "puzzleId": "p7gsg",
    "gameId": "1SPEYoRa",
    "sourceId": "p7gsg",
    "source": "Lichess CC0 · #p7gsg",
    "sourceUrl": "https://lichess.org/training/p7gsg",
    "rating": 1512,
    "color": "w",
    "moveNumber": 16,
    "prevFen": "r2q1rk1/pp1nbppp/4b3/4B3/8/P2P2P1/3NPPBP/R2Q1RK1 w - - 1 16",
    "san": "Bxb7",
    "uci": "g2b7",
    "answerUci": "e5d4",
    "bestSan": "Bd4",
    "classification": {
      "type": "blunder",
      "bestMove": "Bd4",
      "bestMoveUci": "e5d4",
      "beforeCp": 139,
      "afterCp": -342,
      "safeEvalCp": 139,
      "blunderEvalCp": -342,
      "gapCp": 481,
      "sfPvUci": [
        "e5d4",
        "d7c5",
        "d4c5",
        "e7c5",
        "g2b7",
        "a8b8"
      ],
      "winDrop": 48
    },
    "themes": [
      "advantage",
      "opening",
      "short"
    ],
    "fen": "r2q1rk1/pB1nbppp/4b3/4B3/8/P2P2P1/3NPP1P/R2Q1RK1 b - - 0 16"
  },
  {
    "puzzleKey": "fix-cc0-2WFSb",
    "puzzleId": "2WFSb",
    "gameId": "TiDA2bD8",
    "sourceId": "2WFSb",
    "source": "Lichess CC0 · #2WFSb",
    "sourceUrl": "https://lichess.org/training/2WFSb",
    "rating": 1928,
    "color": "b",
    "moveNumber": 16,
    "prevFen": "r1b1r1k1/1p3ppp/p1nRp3/2p5/B1P5/P7/1P2NPPP/5RK1 b - - 1 16",
    "san": "Rd8",
    "uci": "e8d8",
    "answerUci": "e6e5",
    "bestSan": "e5",
    "classification": {
      "type": "blunder",
      "bestMove": "e5",
      "bestMoveUci": "e6e5",
      "beforeCp": -4,
      "afterCp": 531,
      "safeEvalCp": -4,
      "blunderEvalCp": 531,
      "gapCp": 535,
      "sfPvUci": [
        "e6e5",
        "a4c6",
        "b7c6",
        "d6c6",
        "a8b8",
        "e2c3"
      ],
      "winDrop": 54
    },
    "themes": [
      "advantage",
      "middlegame",
      "short"
    ],
    "fen": "r1br2k1/1p3ppp/p1nRp3/2p5/B1P5/P7/1P2NPPP/5RK1 w - - 2 17"
  },
  {
    "puzzleKey": "fix-cc0-GuA5q",
    "puzzleId": "GuA5q",
    "gameId": "fv9tS459",
    "sourceId": "GuA5q",
    "source": "Lichess CC0 · #GuA5q",
    "sourceUrl": "https://lichess.org/training/GuA5q",
    "rating": 1319,
    "color": "w",
    "moveNumber": 16,
    "prevFen": "r1b2rk1/p1p1q1b1/1p1p3p/3P2p1/2PNn3/3Q3P/PP4P1/2K1RBNR w - - 2 16",
    "san": "Qxe4",
    "uci": "d3e4",
    "answerUci": "g1f3",
    "bestSan": "Ngf3",
    "classification": {
      "type": "blunder",
      "bestMove": "Ngf3",
      "bestMoveUci": "g1f3",
      "beforeCp": 194,
      "afterCp": -369,
      "safeEvalCp": 194,
      "blunderEvalCp": -369,
      "gapCp": 563,
      "sfPvUci": [
        "g1f3",
        "f8e8",
        "d3c2",
        "c8d7",
        "f1d3",
        "g7d4"
      ],
      "winDrop": 56
    },
    "themes": [
      "crushing",
      "opening",
      "short"
    ],
    "fen": "r1b2rk1/p1p1q1b1/1p1p3p/3P2p1/2PNQ3/7P/PP4P1/2K1RBNR b - - 0 16"
  },
  {
    "puzzleKey": "fix-cc0-001Fg",
    "puzzleId": "001Fg",
    "gameId": "y0QalMAw",
    "sourceId": "001Fg",
    "source": "Lichess CC0 · #001Fg",
    "sourceUrl": "https://lichess.org/training/001Fg",
    "rating": 1256,
    "color": "w",
    "moveNumber": 30,
    "prevFen": "2R2r1k/pQ4pp/5rp1/3B4/q2n4/7P/P4PP1/5RK1 w - - 3 30",
    "san": "Rc7",
    "uci": "c8c7",
    "answerUci": "f1e1",
    "bestSan": "Re1",
    "classification": {
      "type": "blunder",
      "bestMove": "Re1",
      "bestMoveUci": "f1e1",
      "beforeCp": 288,
      "afterCp": -565,
      "safeEvalCp": 288,
      "blunderEvalCp": -565,
      "gapCp": 853,
      "sfPvUci": [
        "f1e1",
        "d4e2",
        "g1h1",
        "a4d4",
        "b7b8",
        "d4f2"
      ],
      "winDrop": 85
    },
    "themes": [
      "advantage",
      "middlegame",
      "veryLong"
    ],
    "fen": "5r1k/pQR3pp/5rp1/3B4/q2n4/7P/P4PP1/5RK1 b - - 4 30"
  },
  {
    "puzzleKey": "fix-cc0-BzDSS",
    "puzzleId": "BzDSS",
    "gameId": "E8RcI52f",
    "sourceId": "BzDSS",
    "source": "Lichess CC0 · #BzDSS",
    "sourceUrl": "https://lichess.org/training/BzDSS",
    "rating": 1718,
    "color": "w",
    "moveNumber": 16,
    "prevFen": "2rq1rk1/p2bbpp1/1p1p3p/4n3/2P1B3/4P1P1/PPQN1P1P/R1B2RK1 w - - 1 16",
    "san": "Nf3",
    "uci": "d2f3",
    "answerUci": "b2b3",
    "bestSan": "b3",
    "classification": {
      "type": "blunder",
      "bestMove": "b3",
      "bestMoveUci": "b2b3",
      "beforeCp": 124,
      "afterCp": -315,
      "safeEvalCp": 124,
      "blunderEvalCp": -315,
      "gapCp": 439,
      "sfPvUci": [
        "b2b3",
        "b6b5",
        "c1b2",
        "b5c4",
        "d2c4",
        "e5c4"
      ],
      "winDrop": 44
    },
    "themes": [
      "advantage",
      "opening",
      "short"
    ],
    "fen": "2rq1rk1/p2bbpp1/1p1p3p/4n3/2P1B3/4PNP1/PPQ2P1P/R1B2RK1 b - - 2 16"
  },
  {
    "puzzleKey": "fix-cc0-EWuWu",
    "puzzleId": "EWuWu",
    "gameId": "91I728Y3",
    "sourceId": "EWuWu",
    "source": "Lichess CC0 · #EWuWu",
    "sourceUrl": "https://lichess.org/training/EWuWu",
    "rating": 1296,
    "color": "w",
    "moveNumber": 34,
    "prevFen": "4r3/pp1k2q1/2p4r/3p1p2/3P1N2/1P3B1P/P4Q1K/4R3 w - - 4 34",
    "san": "Nd3",
    "uci": "f4d3",
    "answerUci": "e1e8",
    "bestSan": "Rxe8",
    "classification": {
      "type": "blunder",
      "bestMove": "Rxe8",
      "bestMoveUci": "e1e8",
      "beforeCp": 159,
      "afterCp": -678,
      "safeEvalCp": 159,
      "blunderEvalCp": -678,
      "gapCp": 837,
      "sfPvUci": [
        "e1e8",
        "d7e8",
        "b3b4",
        "a7a6",
        "f2e3",
        "e8d7"
      ],
      "winDrop": 84
    },
    "themes": [
      "advantage",
      "attraction",
      "long",
      "middlegame",
      "sacrifice"
    ],
    "fen": "4r3/pp1k2q1/2p4r/3p1p2/3P4/1P1N1B1P/P4Q1K/4R3 b - - 5 34"
  },
  {
    "puzzleKey": "fix-cc0-0VGVn",
    "puzzleId": "0VGVn",
    "gameId": "8NiRDC7b",
    "sourceId": "0VGVn",
    "source": "Lichess CC0 · #0VGVn",
    "sourceUrl": "https://lichess.org/training/0VGVn",
    "rating": 2058,
    "color": "w",
    "moveNumber": 30,
    "prevFen": "4rr1k/1N4b1/p1NP3p/Q4p2/4p1p1/1B5q/PPP2PKP/3R1R2 w - - 1 30",
    "san": "Kg1",
    "uci": "g2g1",
    "answerUci": "g2h1",
    "bestSan": "Kh1",
    "classification": {
      "type": "blunder",
      "bestMove": "Kh1",
      "bestMoveUci": "g2h1",
      "beforeCp": 389,
      "afterCp": -52,
      "safeEvalCp": 389,
      "blunderEvalCp": -52,
      "gapCp": 441,
      "sfPvUci": [
        "g2h1",
        "f5f4",
        "c6e7",
        "g4g3",
        "f2g3",
        "f4g3"
      ],
      "winDrop": 44
    },
    "themes": [
      "crushing",
      "master",
      "middlegame",
      "quietMove",
      "short"
    ],
    "fen": "4rr1k/1N4b1/p1NP3p/Q4p2/4p1p1/1B5q/PPP2P1P/3R1RK1 b - - 2 30"
  }
]);

export const STARTER_WOODPECKER_SET = Object.freeze([
  {
    "puzzleKey": "lichess-cc0-Re1P3",
    "sourceId": "Re1P3",
    "sourceKey": "Re1P3",
    "puzzleId": "Re1P3",
    "gameId": "u3jIpET6",
    "sourceUrl": "https://lichess.org/training/Re1P3",
    "source": "Lichess CC0 · #Re1P3",
    "ply": 1,
    "moveNumber": 36,
    "color": "b",
    "san": "Nf4+",
    "uci": "d5f4",
    "answerUci": "d5f4",
    "solution": [
      "d5f4",
      "h5h4",
      "g7g5"
    ],
    "solutionLine": [
      {
        "uci": "d5f4",
        "san": "Nf4+",
        "from": "d5",
        "to": "f4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/p5p1/1p5p/3n3K/8/P4k2/2R2P2/8 b - - 1 36",
        "fenAfter": "8/p5p1/1p5p/7K/5n2/P4k2/2R2P2/8 w - - 2 37"
      },
      {
        "uci": "h5h4",
        "san": "Kh4",
        "from": "h5",
        "to": "h4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/p5p1/1p5p/7K/5n2/P4k2/2R2P2/8 w - - 2 37",
        "fenAfter": "8/p5p1/1p5p/8/5n1K/P4k2/2R2P2/8 b - - 3 37"
      },
      {
        "uci": "g7g5",
        "san": "g5#",
        "from": "g7",
        "to": "g5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/p5p1/1p5p/8/5n1K/P4k2/2R2P2/8 b - - 3 37",
        "fenAfter": "8/p7/1p5p/6p1/5n1K/P4k2/2R2P2/8 w - - 0 38"
      }
    ],
    "prevFen": "8/p5p1/1p5p/3n3K/8/P4k2/2R2P2/8 b - - 1 36",
    "themes": [
      "endgame",
      "mate",
      "mateIn2",
      "short"
    ],
    "rating": 1564,
    "classification": {
      "type": "tactic",
      "bestMove": "Nf4+",
      "bestMoveUci": "d5f4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-d6t7K",
    "sourceId": "d6t7K",
    "sourceKey": "d6t7K",
    "puzzleId": "d6t7K",
    "gameId": "AbFlMuaa",
    "sourceUrl": "https://lichess.org/training/d6t7K",
    "source": "Lichess CC0 · #d6t7K",
    "ply": 1,
    "moveNumber": 57,
    "color": "b",
    "san": "Qa6+",
    "uci": "b7a6",
    "answerUci": "b7a6",
    "solution": [
      "b7a6",
      "f6f7",
      "a6c4"
    ],
    "solutionLine": [
      {
        "uci": "b7a6",
        "san": "Qa6+",
        "from": "b7",
        "to": "a6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/1q5p/5K2/4B3/2R2P2/1p5P/1P3k2/8 b - - 21 57",
        "fenAfter": "8/7p/q4K2/4B3/2R2P2/1p5P/1P3k2/8 w - - 22 58"
      },
      {
        "uci": "f6f7",
        "san": "Kf7",
        "from": "f6",
        "to": "f7",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/7p/q4K2/4B3/2R2P2/1p5P/1P3k2/8 w - - 22 58",
        "fenAfter": "8/5K1p/q7/4B3/2R2P2/1p5P/1P3k2/8 b - - 23 58"
      },
      {
        "uci": "a6c4",
        "san": "Qxc4+",
        "from": "a6",
        "to": "c4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/5K1p/q7/4B3/2R2P2/1p5P/1P3k2/8 b - - 23 58",
        "fenAfter": "8/5K1p/8/4B3/2q2P2/1p5P/1P3k2/8 w - - 0 59"
      }
    ],
    "prevFen": "8/1q5p/5K2/4B3/2R2P2/1p5P/1P3k2/8 b - - 21 57",
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "short"
    ],
    "rating": 1664,
    "classification": {
      "type": "tactic",
      "bestMove": "Qa6+",
      "bestMoveUci": "b7a6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-f4O8b",
    "sourceId": "f4O8b",
    "sourceKey": "f4O8b",
    "puzzleId": "f4O8b",
    "gameId": "MqnTKe0i",
    "sourceUrl": "https://lichess.org/training/f4O8b",
    "source": "Lichess CC0 · #f4O8b",
    "ply": 1,
    "moveNumber": 39,
    "color": "b",
    "san": "h5+",
    "uci": "h6h5",
    "answerUci": "h6h5",
    "solution": [
      "h6h5",
      "g4h4",
      "d3h3"
    ],
    "solutionLine": [
      {
        "uci": "h6h5",
        "san": "h5+",
        "from": "h6",
        "to": "h5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/1R6/1p3k1p/2p1p3/5nK1/3r4/P4P2/6R1 b - - 8 39",
        "fenAfter": "8/1R6/1p3k2/2p1p2p/5nK1/3r4/P4P2/6R1 w - - 0 40"
      },
      {
        "uci": "g4h4",
        "san": "Kh4",
        "from": "g4",
        "to": "h4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/1R6/1p3k2/2p1p2p/5nK1/3r4/P4P2/6R1 w - - 0 40",
        "fenAfter": "8/1R6/1p3k2/2p1p2p/5n1K/3r4/P4P2/6R1 b - - 1 40"
      },
      {
        "uci": "d3h3",
        "san": "Rh3#",
        "from": "d3",
        "to": "h3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/1R6/1p3k2/2p1p2p/5n1K/3r4/P4P2/6R1 b - - 1 40",
        "fenAfter": "8/1R6/1p3k2/2p1p2p/5n1K/7r/P4P2/6R1 w - - 2 41"
      }
    ],
    "prevFen": "8/1R6/1p3k1p/2p1p3/5nK1/3r4/P4P2/6R1 b - - 8 39",
    "themes": [
      "endgame",
      "mate",
      "mateIn2",
      "short"
    ],
    "rating": 1233,
    "classification": {
      "type": "tactic",
      "bestMove": "h5+",
      "bestMoveUci": "h6h5",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-7U73M",
    "sourceId": "7U73M",
    "sourceKey": "7U73M",
    "puzzleId": "7U73M",
    "gameId": "fjsbsJdi",
    "sourceUrl": "https://lichess.org/training/7U73M",
    "source": "Lichess CC0 · #7U73M",
    "ply": 1,
    "moveNumber": 36,
    "color": "w",
    "san": "Qxa5+",
    "uci": "d5a5",
    "answerUci": "d5a5",
    "solution": [
      "d5a5",
      "a8b8",
      "d4c6",
      "b7c6",
      "d1d8",
      "c8d8",
      "a5d8"
    ],
    "solutionLine": [
      {
        "uci": "d5a5",
        "san": "Qxa5+",
        "from": "d5",
        "to": "a5",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "k1rr4/1p6/8/p2Q2P1/3N4/1P2q3/P5P1/1K1R4 w - - 1 36",
        "fenAfter": "k1rr4/1p6/8/Q5P1/3N4/1P2q3/P5P1/1K1R4 b - - 0 36"
      },
      {
        "uci": "a8b8",
        "san": "Kb8",
        "from": "a8",
        "to": "b8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "k1rr4/1p6/8/Q5P1/3N4/1P2q3/P5P1/1K1R4 b - - 0 36",
        "fenAfter": "1krr4/1p6/8/Q5P1/3N4/1P2q3/P5P1/1K1R4 w - - 1 37"
      },
      {
        "uci": "d4c6",
        "san": "Nc6+",
        "from": "d4",
        "to": "c6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "1krr4/1p6/8/Q5P1/3N4/1P2q3/P5P1/1K1R4 w - - 1 37",
        "fenAfter": "1krr4/1p6/2N5/Q5P1/8/1P2q3/P5P1/1K1R4 b - - 2 37"
      },
      {
        "uci": "b7c6",
        "san": "bxc6",
        "from": "b7",
        "to": "c6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "1krr4/1p6/2N5/Q5P1/8/1P2q3/P5P1/1K1R4 b - - 2 37",
        "fenAfter": "1krr4/8/2p5/Q5P1/8/1P2q3/P5P1/1K1R4 w - - 0 38"
      },
      {
        "uci": "d1d8",
        "san": "Rxd8",
        "from": "d1",
        "to": "d8",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "1krr4/8/2p5/Q5P1/8/1P2q3/P5P1/1K1R4 w - - 0 38",
        "fenAfter": "1krR4/8/2p5/Q5P1/8/1P2q3/P5P1/1K6 b - - 0 38"
      },
      {
        "uci": "c8d8",
        "san": "Rxd8",
        "from": "c8",
        "to": "d8",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "1krR4/8/2p5/Q5P1/8/1P2q3/P5P1/1K6 b - - 0 38",
        "fenAfter": "1k1r4/8/2p5/Q5P1/8/1P2q3/P5P1/1K6 w - - 0 39"
      },
      {
        "uci": "a5d8",
        "san": "Qxd8+",
        "from": "a5",
        "to": "d8",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "1k1r4/8/2p5/Q5P1/8/1P2q3/P5P1/1K6 w - - 0 39",
        "fenAfter": "1k1Q4/8/2p5/6P1/8/1P2q3/P5P1/1K6 b - - 0 39"
      }
    ],
    "prevFen": "k1rr4/1p6/8/p2Q2P1/3N4/1P2q3/P5P1/1K1R4 w - - 1 36",
    "themes": [
      "crushing",
      "discoveredAttack",
      "endgame",
      "veryLong"
    ],
    "rating": 1608,
    "classification": {
      "type": "tactic",
      "bestMove": "Qxa5+",
      "bestMoveUci": "d5a5",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-0VIUc",
    "sourceId": "0VIUc",
    "sourceKey": "0VIUc",
    "puzzleId": "0VIUc",
    "gameId": "rIEkO5Yr",
    "sourceUrl": "https://lichess.org/training/0VIUc",
    "source": "Lichess CC0 · #0VIUc",
    "ply": 1,
    "moveNumber": 25,
    "color": "b",
    "san": "Rh8+",
    "uci": "f8h8",
    "answerUci": "f8h8",
    "solution": [
      "f8h8",
      "h2g3",
      "h8h3"
    ],
    "solutionLine": [
      {
        "uci": "f8h8",
        "san": "Rh8+",
        "from": "f8",
        "to": "h8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "r1b2r2/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpB2/1BQ1P2K/1R4R1 b - - 2 25",
        "fenAfter": "r1b4r/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpB2/1BQ1P2K/1R4R1 w - - 3 26"
      },
      {
        "uci": "h2g3",
        "san": "Kg3",
        "from": "h2",
        "to": "g3",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "r1b4r/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpB2/1BQ1P2K/1R4R1 w - - 3 26",
        "fenAfter": "r1b4r/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpBK1/1BQ1P3/1R4R1 b - - 4 26"
      },
      {
        "uci": "h8h3",
        "san": "Rh3#",
        "from": "h8",
        "to": "h3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "r1b4r/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpBK1/1BQ1P3/1R4R1 b - - 4 26",
        "fenAfter": "r1b5/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpBKr/1BQ1P3/1R4R1 w - - 5 27"
      }
    ],
    "prevFen": "r1b2r2/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpB2/1BQ1P2K/1R4R1 b - - 2 25",
    "themes": [
      "hookMate",
      "mate",
      "mateIn2",
      "middlegame",
      "short"
    ],
    "rating": 1251,
    "classification": {
      "type": "tactic",
      "bestMove": "Rh8+",
      "bestMoveUci": "f8h8",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-g991q",
    "sourceId": "g991q",
    "sourceKey": "g991q",
    "puzzleId": "g991q",
    "gameId": "tEWwxw2b",
    "sourceUrl": "https://lichess.org/training/g991q",
    "source": "Lichess CC0 · #g991q",
    "ply": 1,
    "moveNumber": 53,
    "color": "w",
    "san": "Kc1",
    "uci": "d1c1",
    "answerUci": "d1c1",
    "solution": [
      "d1c1",
      "b2c2",
      "c1b1",
      "c2c6",
      "b8e8"
    ],
    "solutionLine": [
      {
        "uci": "d1c1",
        "san": "Kc1",
        "from": "d1",
        "to": "c1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "1R6/1P3p2/2B4p/8/6p1/1b2k1P1/1r6/3K4 w - - 3 53",
        "fenAfter": "1R6/1P3p2/2B4p/8/6p1/1b2k1P1/1r6/2K5 b - - 4 53"
      },
      {
        "uci": "b2c2",
        "san": "Rc2+",
        "from": "b2",
        "to": "c2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "1R6/1P3p2/2B4p/8/6p1/1b2k1P1/1r6/2K5 b - - 4 53",
        "fenAfter": "1R6/1P3p2/2B4p/8/6p1/1b2k1P1/2r5/2K5 w - - 5 54"
      },
      {
        "uci": "c1b1",
        "san": "Kb1",
        "from": "c1",
        "to": "b1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "1R6/1P3p2/2B4p/8/6p1/1b2k1P1/2r5/2K5 w - - 5 54",
        "fenAfter": "1R6/1P3p2/2B4p/8/6p1/1b2k1P1/2r5/1K6 b - - 6 54"
      },
      {
        "uci": "c2c6",
        "san": "Rxc6",
        "from": "c2",
        "to": "c6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "1R6/1P3p2/2B4p/8/6p1/1b2k1P1/2r5/1K6 b - - 6 54",
        "fenAfter": "1R6/1P3p2/2r4p/8/6p1/1b2k1P1/8/1K6 w - - 0 55"
      },
      {
        "uci": "b8e8",
        "san": "Re8+",
        "from": "b8",
        "to": "e8",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "1R6/1P3p2/2r4p/8/6p1/1b2k1P1/8/1K6 w - - 0 55",
        "fenAfter": "4R3/1P3p2/2r4p/8/6p1/1b2k1P1/8/1K6 b - - 1 55"
      }
    ],
    "prevFen": "1R6/1P3p2/2B4p/8/6p1/1b2k1P1/1r6/3K4 w - - 3 53",
    "themes": [
      "advantage",
      "endgame",
      "long",
      "sacrifice"
    ],
    "rating": 1443,
    "classification": {
      "type": "tactic",
      "bestMove": "Kc1",
      "bestMoveUci": "d1c1",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-0VIBW",
    "sourceId": "0VIBW",
    "sourceKey": "0VIBW",
    "puzzleId": "0VIBW",
    "gameId": "g16eQtak",
    "sourceUrl": "https://lichess.org/training/0VIBW",
    "source": "Lichess CC0 · #0VIBW",
    "ply": 1,
    "moveNumber": 22,
    "color": "w",
    "san": "Rxf6",
    "uci": "f1f6",
    "answerUci": "f1f6",
    "solution": [
      "f1f6",
      "f8f6",
      "h5e8",
      "f6f8",
      "e8e6"
    ],
    "solutionLine": [
      {
        "uci": "f1f6",
        "san": "Rxf6",
        "from": "f1",
        "to": "f6",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "4rrk1/pp4p1/1qp1bp2/3p3Q/7R/8/PPP3PP/5R1K w - - 0 22",
        "fenAfter": "4rrk1/pp4p1/1qp1bR2/3p3Q/7R/8/PPP3PP/7K b - - 0 22"
      },
      {
        "uci": "f8f6",
        "san": "Rxf6",
        "from": "f8",
        "to": "f6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "4rrk1/pp4p1/1qp1bR2/3p3Q/7R/8/PPP3PP/7K b - - 0 22",
        "fenAfter": "4r1k1/pp4p1/1qp1br2/3p3Q/7R/8/PPP3PP/7K w - - 0 23"
      },
      {
        "uci": "h5e8",
        "san": "Qxe8+",
        "from": "h5",
        "to": "e8",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "4r1k1/pp4p1/1qp1br2/3p3Q/7R/8/PPP3PP/7K w - - 0 23",
        "fenAfter": "4Q1k1/pp4p1/1qp1br2/3p4/7R/8/PPP3PP/7K b - - 0 23"
      },
      {
        "uci": "f6f8",
        "san": "Rf8",
        "from": "f6",
        "to": "f8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "4Q1k1/pp4p1/1qp1br2/3p4/7R/8/PPP3PP/7K b - - 0 23",
        "fenAfter": "4Qrk1/pp4p1/1qp1b3/3p4/7R/8/PPP3PP/7K w - - 1 24"
      },
      {
        "uci": "e8e6",
        "san": "Qxe6+",
        "from": "e8",
        "to": "e6",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "4Qrk1/pp4p1/1qp1b3/3p4/7R/8/PPP3PP/7K w - - 1 24",
        "fenAfter": "5rk1/pp4p1/1qp1Q3/3p4/7R/8/PPP3PP/7K b - - 0 24"
      }
    ],
    "prevFen": "4rrk1/pp4p1/1qp1bp2/3p3Q/7R/8/PPP3PP/5R1K w - - 0 22",
    "themes": [
      "crushing",
      "deflection",
      "kingsideAttack",
      "long",
      "middlegame"
    ],
    "rating": 2345,
    "classification": {
      "type": "tactic",
      "bestMove": "Rxf6",
      "bestMoveUci": "f1f6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-Q4z8g",
    "sourceId": "Q4z8g",
    "sourceKey": "Q4z8g",
    "puzzleId": "Q4z8g",
    "gameId": "RRspXpyH",
    "sourceUrl": "https://lichess.org/training/Q4z8g",
    "source": "Lichess CC0 · #Q4z8g",
    "ply": 1,
    "moveNumber": 38,
    "color": "b",
    "san": "Kb5",
    "uci": "c6b5",
    "answerUci": "c6b5",
    "solution": [
      "c6b5",
      "a4b6",
      "b5b6"
    ],
    "solutionLine": [
      {
        "uci": "c6b5",
        "san": "Kb5",
        "from": "c6",
        "to": "b5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/5p1p/2k5/8/N7/2P2KP1/p1r2P1P/R7 b - - 1 38",
        "fenAfter": "8/5p1p/8/1k6/N7/2P2KP1/p1r2P1P/R7 w - - 2 39"
      },
      {
        "uci": "a4b6",
        "san": "Nb6",
        "from": "a4",
        "to": "b6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/5p1p/8/1k6/N7/2P2KP1/p1r2P1P/R7 w - - 2 39",
        "fenAfter": "8/5p1p/1N6/1k6/8/2P2KP1/p1r2P1P/R7 b - - 3 39"
      },
      {
        "uci": "b5b6",
        "san": "Kxb6",
        "from": "b5",
        "to": "b6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/5p1p/1N6/1k6/8/2P2KP1/p1r2P1P/R7 b - - 3 39",
        "fenAfter": "8/5p1p/1k6/8/8/2P2KP1/p1r2P1P/R7 w - - 0 40"
      }
    ],
    "prevFen": "8/5p1p/2k5/8/N7/2P2KP1/p1r2P1P/R7 b - - 1 38",
    "themes": [
      "advantage",
      "endgame",
      "short",
      "trappedPiece"
    ],
    "rating": 1488,
    "classification": {
      "type": "tactic",
      "bestMove": "Kb5",
      "bestMoveUci": "c6b5",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-BRpdh",
    "sourceId": "BRpdh",
    "sourceKey": "BRpdh",
    "puzzleId": "BRpdh",
    "gameId": "3RlwDGX2",
    "sourceUrl": "https://lichess.org/training/BRpdh",
    "source": "Lichess CC0 · #BRpdh",
    "ply": 1,
    "moveNumber": 35,
    "color": "b",
    "san": "Qb6+",
    "uci": "d8b6",
    "answerUci": "d8b6",
    "solution": [
      "d8b6",
      "g1f1",
      "c6g2",
      "f1g2",
      "b6d6"
    ],
    "solutionLine": [
      {
        "uci": "d8b6",
        "san": "Qb6+",
        "from": "d8",
        "to": "b6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3q2k1/3P1p1p/2bQ2p1/8/5P2/2N5/7P/6K1 b - - 2 35",
        "fenAfter": "6k1/3P1p1p/1qbQ2p1/8/5P2/2N5/7P/6K1 w - - 3 36"
      },
      {
        "uci": "g1f1",
        "san": "Kf1",
        "from": "g1",
        "to": "f1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "6k1/3P1p1p/1qbQ2p1/8/5P2/2N5/7P/6K1 w - - 3 36",
        "fenAfter": "6k1/3P1p1p/1qbQ2p1/8/5P2/2N5/7P/5K2 b - - 4 36"
      },
      {
        "uci": "c6g2",
        "san": "Bg2+",
        "from": "c6",
        "to": "g2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6k1/3P1p1p/1qbQ2p1/8/5P2/2N5/7P/5K2 b - - 4 36",
        "fenAfter": "6k1/3P1p1p/1q1Q2p1/8/5P2/2N5/6bP/5K2 w - - 5 37"
      },
      {
        "uci": "f1g2",
        "san": "Kxg2",
        "from": "f1",
        "to": "g2",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "6k1/3P1p1p/1q1Q2p1/8/5P2/2N5/6bP/5K2 w - - 5 37",
        "fenAfter": "6k1/3P1p1p/1q1Q2p1/8/5P2/2N5/6KP/8 b - - 0 37"
      },
      {
        "uci": "b6d6",
        "san": "Qxd6",
        "from": "b6",
        "to": "d6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6k1/3P1p1p/1q1Q2p1/8/5P2/2N5/6KP/8 b - - 0 37",
        "fenAfter": "6k1/3P1p1p/3q2p1/8/5P2/2N5/6KP/8 w - - 0 38"
      }
    ],
    "prevFen": "3q2k1/3P1p1p/2bQ2p1/8/5P2/2N5/7P/6K1 b - - 2 35",
    "themes": [
      "crushing",
      "discoveredAttack",
      "endgame",
      "long"
    ],
    "rating": 1711,
    "classification": {
      "type": "tactic",
      "bestMove": "Qb6+",
      "bestMoveUci": "d8b6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-q6S8i",
    "sourceId": "q6S8i",
    "sourceKey": "q6S8i",
    "puzzleId": "q6S8i",
    "gameId": "v2DLlQNq",
    "sourceUrl": "https://lichess.org/training/q6S8i",
    "source": "Lichess CC0 · #q6S8i",
    "ply": 1,
    "moveNumber": 35,
    "color": "b",
    "san": "Nb6",
    "uci": "d7b6",
    "answerUci": "d7b6",
    "solution": [
      "d7b6",
      "b4b5",
      "b6c4",
      "a5b4",
      "c4d6"
    ],
    "solutionLine": [
      {
        "uci": "d7b6",
        "san": "Nb6",
        "from": "d7",
        "to": "b6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/1k1n1p2/p2B1p2/K2p2p1/PP1P3p/5P1P/6P1/8 b - - 0 35",
        "fenAfter": "8/1k3p2/pn1B1p2/K2p2p1/PP1P3p/5P1P/6P1/8 w - - 1 36"
      },
      {
        "uci": "b4b5",
        "san": "b5",
        "from": "b4",
        "to": "b5",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/1k3p2/pn1B1p2/K2p2p1/PP1P3p/5P1P/6P1/8 w - - 1 36",
        "fenAfter": "8/1k3p2/pn1B1p2/KP1p2p1/P2P3p/5P1P/6P1/8 b - - 0 36"
      },
      {
        "uci": "b6c4",
        "san": "Nc4+",
        "from": "b6",
        "to": "c4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/1k3p2/pn1B1p2/KP1p2p1/P2P3p/5P1P/6P1/8 b - - 0 36",
        "fenAfter": "8/1k3p2/p2B1p2/KP1p2p1/P1nP3p/5P1P/6P1/8 w - - 1 37"
      },
      {
        "uci": "a5b4",
        "san": "Kb4",
        "from": "a5",
        "to": "b4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/1k3p2/p2B1p2/KP1p2p1/P1nP3p/5P1P/6P1/8 w - - 1 37",
        "fenAfter": "8/1k3p2/p2B1p2/1P1p2p1/PKnP3p/5P1P/6P1/8 b - - 2 37"
      },
      {
        "uci": "c4d6",
        "san": "Nxd6",
        "from": "c4",
        "to": "d6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/1k3p2/p2B1p2/1P1p2p1/PKnP3p/5P1P/6P1/8 b - - 2 37",
        "fenAfter": "8/1k3p2/p2n1p2/1P1p2p1/PK1P3p/5P1P/6P1/8 w - - 0 38"
      }
    ],
    "prevFen": "8/1k1n1p2/p2B1p2/K2p2p1/PP1P3p/5P1P/6P1/8 b - - 0 35",
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "long"
    ],
    "rating": 1975,
    "classification": {
      "type": "tactic",
      "bestMove": "Nb6",
      "bestMoveUci": "d7b6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-003eP",
    "sourceId": "003eP",
    "sourceKey": "003eP",
    "puzzleId": "003eP",
    "gameId": "n9vCFmKh",
    "sourceUrl": "https://lichess.org/training/003eP",
    "source": "Lichess CC0 · #003eP",
    "ply": 1,
    "moveNumber": 37,
    "color": "w",
    "san": "Rh8+",
    "uci": "h1h8",
    "answerUci": "h1h8",
    "solution": [
      "h1h8",
      "g8f7",
      "h8h7",
      "f7e8",
      "h7e7"
    ],
    "solutionLine": [
      {
        "uci": "h1h8",
        "san": "Rh8+",
        "from": "h1",
        "to": "h8",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "6k1/r1b1q3/2p3p1/2Pp4/1P2p1n1/2B1P3/NQ6/2K4R w - - 2 37",
        "fenAfter": "6kR/r1b1q3/2p3p1/2Pp4/1P2p1n1/2B1P3/NQ6/2K5 b - - 3 37"
      },
      {
        "uci": "g8f7",
        "san": "Kf7",
        "from": "g8",
        "to": "f7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6kR/r1b1q3/2p3p1/2Pp4/1P2p1n1/2B1P3/NQ6/2K5 b - - 3 37",
        "fenAfter": "7R/r1b1qk2/2p3p1/2Pp4/1P2p1n1/2B1P3/NQ6/2K5 w - - 4 38"
      },
      {
        "uci": "h8h7",
        "san": "Rh7+",
        "from": "h8",
        "to": "h7",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "7R/r1b1qk2/2p3p1/2Pp4/1P2p1n1/2B1P3/NQ6/2K5 w - - 4 38",
        "fenAfter": "8/r1b1qk1R/2p3p1/2Pp4/1P2p1n1/2B1P3/NQ6/2K5 b - - 5 38"
      },
      {
        "uci": "f7e8",
        "san": "Ke8",
        "from": "f7",
        "to": "e8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/r1b1qk1R/2p3p1/2Pp4/1P2p1n1/2B1P3/NQ6/2K5 b - - 5 38",
        "fenAfter": "4k3/r1b1q2R/2p3p1/2Pp4/1P2p1n1/2B1P3/NQ6/2K5 w - - 6 39"
      },
      {
        "uci": "h7e7",
        "san": "Rxe7+",
        "from": "h7",
        "to": "e7",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "4k3/r1b1q2R/2p3p1/2Pp4/1P2p1n1/2B1P3/NQ6/2K5 w - - 6 39",
        "fenAfter": "4k3/r1b1R3/2p3p1/2Pp4/1P2p1n1/2B1P3/NQ6/2K5 b - - 0 39"
      }
    ],
    "prevFen": "6k1/r1b1q3/2p3p1/2Pp4/1P2p1n1/2B1P3/NQ6/2K4R w - - 2 37",
    "themes": [
      "crushing",
      "exposedKing",
      "long",
      "middlegame",
      "skewer"
    ],
    "rating": 1156,
    "classification": {
      "type": "tactic",
      "bestMove": "Rh8+",
      "bestMoveUci": "h1h8",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-7Sj9v",
    "sourceId": "7Sj9v",
    "sourceKey": "7Sj9v",
    "puzzleId": "7Sj9v",
    "gameId": "BCmCuI6y",
    "sourceUrl": "https://lichess.org/training/7Sj9v",
    "source": "Lichess CC0 · #7Sj9v",
    "ply": 1,
    "moveNumber": 42,
    "color": "b",
    "san": "Kb6",
    "uci": "c5b6",
    "answerUci": "c5b6",
    "solution": [
      "c5b6",
      "a7c7",
      "b6c7"
    ],
    "solutionLine": [
      {
        "uci": "c5b6",
        "san": "Kb6",
        "from": "c5",
        "to": "b6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/R1p4p/5K2/2k5/P3b3/4PnP1/2P4P/8 b - - 4 42",
        "fenAfter": "8/R1p4p/1k3K2/8/P3b3/4PnP1/2P4P/8 w - - 5 43"
      },
      {
        "uci": "a7c7",
        "san": "Rxc7",
        "from": "a7",
        "to": "c7",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/R1p4p/1k3K2/8/P3b3/4PnP1/2P4P/8 w - - 5 43",
        "fenAfter": "8/2R4p/1k3K2/8/P3b3/4PnP1/2P4P/8 b - - 0 43"
      },
      {
        "uci": "b6c7",
        "san": "Kxc7",
        "from": "b6",
        "to": "c7",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/2R4p/1k3K2/8/P3b3/4PnP1/2P4P/8 b - - 0 43",
        "fenAfter": "8/2k4p/5K2/8/P3b3/4PnP1/2P4P/8 w - - 0 44"
      }
    ],
    "prevFen": "8/R1p4p/5K2/2k5/P3b3/4PnP1/2P4P/8 b - - 4 42",
    "themes": [
      "advantage",
      "endgame",
      "short",
      "trappedPiece"
    ],
    "rating": 1757,
    "classification": {
      "type": "tactic",
      "bestMove": "Kb6",
      "bestMoveUci": "c5b6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-6LuU6",
    "sourceId": "6LuU6",
    "sourceKey": "6LuU6",
    "puzzleId": "6LuU6",
    "gameId": "3kY0Y96a",
    "sourceUrl": "https://lichess.org/training/6LuU6",
    "source": "Lichess CC0 · #6LuU6",
    "ply": 1,
    "moveNumber": 37,
    "color": "b",
    "san": "Bh2+",
    "uci": "d6h2",
    "answerUci": "d6h2",
    "solution": [
      "d6h2",
      "g1h2",
      "f6c6"
    ],
    "solutionLine": [
      {
        "uci": "d6h2",
        "san": "Bh2+",
        "from": "d6",
        "to": "h2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "5n1k/8/2Qb1q2/2n2p2/4p3/4P2P/6P1/R1R3K1 b - - 2 37",
        "fenAfter": "5n1k/8/2Q2q2/2n2p2/4p3/4P2P/6Pb/R1R3K1 w - - 3 38"
      },
      {
        "uci": "g1h2",
        "san": "Kxh2",
        "from": "g1",
        "to": "h2",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "5n1k/8/2Q2q2/2n2p2/4p3/4P2P/6Pb/R1R3K1 w - - 3 38",
        "fenAfter": "5n1k/8/2Q2q2/2n2p2/4p3/4P2P/6PK/R1R5 b - - 0 38"
      },
      {
        "uci": "f6c6",
        "san": "Qxc6",
        "from": "f6",
        "to": "c6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "5n1k/8/2Q2q2/2n2p2/4p3/4P2P/6PK/R1R5 b - - 0 38",
        "fenAfter": "5n1k/8/2q5/2n2p2/4p3/4P2P/6PK/R1R5 w - - 0 39"
      }
    ],
    "prevFen": "5n1k/8/2Qb1q2/2n2p2/4p3/4P2P/6P1/R1R3K1 b - - 2 37",
    "themes": [
      "crushing",
      "discoveredAttack",
      "middlegame",
      "short"
    ],
    "rating": 1265,
    "classification": {
      "type": "tactic",
      "bestMove": "Bh2+",
      "bestMoveUci": "d6h2",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-EA2Rd",
    "sourceId": "EA2Rd",
    "sourceKey": "EA2Rd",
    "puzzleId": "EA2Rd",
    "gameId": "K2l3P10D",
    "sourceUrl": "https://lichess.org/training/EA2Rd",
    "source": "Lichess CC0 · #EA2Rd",
    "ply": 1,
    "moveNumber": 21,
    "color": "b",
    "san": "Rxe2",
    "uci": "e8e2",
    "answerUci": "e8e2",
    "solution": [
      "e8e2",
      "d1e2",
      "b7a6",
      "e2a6",
      "a8a6"
    ],
    "solutionLine": [
      {
        "uci": "e8e2",
        "san": "Rxe2",
        "from": "e8",
        "to": "e2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "r3r1k1/1b3pp1/3P1p1p/p1P5/P6q/5P1P/4B1P1/R2Q1K1R b - - 0 21",
        "fenAfter": "r5k1/1b3pp1/3P1p1p/p1P5/P6q/5P1P/4r1P1/R2Q1K1R w - - 0 22"
      },
      {
        "uci": "d1e2",
        "san": "Qxe2",
        "from": "d1",
        "to": "e2",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "r5k1/1b3pp1/3P1p1p/p1P5/P6q/5P1P/4r1P1/R2Q1K1R w - - 0 22",
        "fenAfter": "r5k1/1b3pp1/3P1p1p/p1P5/P6q/5P1P/4Q1P1/R4K1R b - - 0 22"
      },
      {
        "uci": "b7a6",
        "san": "Ba6",
        "from": "b7",
        "to": "a6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "r5k1/1b3pp1/3P1p1p/p1P5/P6q/5P1P/4Q1P1/R4K1R b - - 0 22",
        "fenAfter": "r5k1/5pp1/b2P1p1p/p1P5/P6q/5P1P/4Q1P1/R4K1R w - - 1 23"
      },
      {
        "uci": "e2a6",
        "san": "Qxa6",
        "from": "e2",
        "to": "a6",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "r5k1/5pp1/b2P1p1p/p1P5/P6q/5P1P/4Q1P1/R4K1R w - - 1 23",
        "fenAfter": "r5k1/5pp1/Q2P1p1p/p1P5/P6q/5P1P/6P1/R4K1R b - - 0 23"
      },
      {
        "uci": "a8a6",
        "san": "Rxa6",
        "from": "a8",
        "to": "a6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "r5k1/5pp1/Q2P1p1p/p1P5/P6q/5P1P/6P1/R4K1R b - - 0 23",
        "fenAfter": "6k1/5pp1/r2P1p1p/p1P5/P6q/5P1P/6P1/R4K1R w - - 0 24"
      }
    ],
    "prevFen": "r3r1k1/1b3pp1/3P1p1p/p1P5/P6q/5P1P/4B1P1/R2Q1K1R b - - 0 21",
    "themes": [
      "crushing",
      "long",
      "middlegame",
      "pin",
      "sacrifice"
    ],
    "rating": 1425,
    "classification": {
      "type": "tactic",
      "bestMove": "Rxe2",
      "bestMoveUci": "e8e2",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2WEWa",
    "sourceId": "2WEWa",
    "sourceKey": "2WEWa",
    "puzzleId": "2WEWa",
    "gameId": "0P5HXT6N",
    "sourceUrl": "https://lichess.org/training/2WEWa",
    "source": "Lichess CC0 · #2WEWa",
    "ply": 1,
    "moveNumber": 49,
    "color": "w",
    "san": "Rg6+",
    "uci": "g2g6",
    "answerUci": "g2g6",
    "solution": [
      "g2g6",
      "h6h7",
      "g6e6",
      "h7g8",
      "e6b6"
    ],
    "solutionLine": [
      {
        "uci": "g2g6",
        "san": "Rg6+",
        "from": "g2",
        "to": "g6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/1r2p2k/4P2p/p2p1b2/2pB3K/6RP/8 w - - 0 49",
        "fenAfter": "8/8/1r2p1Rk/4P2p/p2p1b2/2pB3K/7P/8 b - - 1 49"
      },
      {
        "uci": "h6h7",
        "san": "Kh7",
        "from": "h6",
        "to": "h7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/1r2p1Rk/4P2p/p2p1b2/2pB3K/7P/8 b - - 1 49",
        "fenAfter": "8/7k/1r2p1R1/4P2p/p2p1b2/2pB3K/7P/8 w - - 2 50"
      },
      {
        "uci": "g6e6",
        "san": "Rxe6+",
        "from": "g6",
        "to": "e6",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/7k/1r2p1R1/4P2p/p2p1b2/2pB3K/7P/8 w - - 2 50",
        "fenAfter": "8/7k/1r2R3/4P2p/p2p1b2/2pB3K/7P/8 b - - 0 50"
      },
      {
        "uci": "h7g8",
        "san": "Kg8",
        "from": "h7",
        "to": "g8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/7k/1r2R3/4P2p/p2p1b2/2pB3K/7P/8 b - - 0 50",
        "fenAfter": "6k1/8/1r2R3/4P2p/p2p1b2/2pB3K/7P/8 w - - 1 51"
      },
      {
        "uci": "e6b6",
        "san": "Rxb6",
        "from": "e6",
        "to": "b6",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "6k1/8/1r2R3/4P2p/p2p1b2/2pB3K/7P/8 w - - 1 51",
        "fenAfter": "6k1/8/1R6/4P2p/p2p1b2/2pB3K/7P/8 b - - 0 51"
      }
    ],
    "prevFen": "8/8/1r2p2k/4P2p/p2p1b2/2pB3K/6RP/8 w - - 0 49",
    "themes": [
      "advantage",
      "discoveredAttack",
      "discoveredCheck",
      "endgame",
      "long"
    ],
    "rating": 1160,
    "classification": {
      "type": "tactic",
      "bestMove": "Rg6+",
      "bestMoveUci": "g2g6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-84P1l",
    "sourceId": "84P1l",
    "sourceKey": "84P1l",
    "puzzleId": "84P1l",
    "gameId": "ntBNBGCo",
    "sourceUrl": "https://lichess.org/training/84P1l",
    "source": "Lichess CC0 · #84P1l",
    "ply": 1,
    "moveNumber": 45,
    "color": "b",
    "san": "Kg6",
    "uci": "h7g6",
    "answerUci": "h7g6",
    "solution": [
      "h7g6",
      "f5f6",
      "g7f6"
    ],
    "solutionLine": [
      {
        "uci": "h7g6",
        "san": "Kg6",
        "from": "h7",
        "to": "g6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r4/1p4bk/p1p4p/2P1PR2/1P3P2/P2p4/3B2K1/8 b - - 4 45",
        "fenAfter": "3r4/1p4b1/p1p3kp/2P1PR2/1P3P2/P2p4/3B2K1/8 w - - 5 46"
      },
      {
        "uci": "f5f6",
        "san": "Rf6+",
        "from": "f5",
        "to": "f6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3r4/1p4b1/p1p3kp/2P1PR2/1P3P2/P2p4/3B2K1/8 w - - 5 46",
        "fenAfter": "3r4/1p4b1/p1p2Rkp/2P1P3/1P3P2/P2p4/3B2K1/8 b - - 6 46"
      },
      {
        "uci": "g7f6",
        "san": "Bxf6",
        "from": "g7",
        "to": "f6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "3r4/1p4b1/p1p2Rkp/2P1P3/1P3P2/P2p4/3B2K1/8 b - - 6 46",
        "fenAfter": "3r4/1p6/p1p2bkp/2P1P3/1P3P2/P2p4/3B2K1/8 w - - 0 47"
      }
    ],
    "prevFen": "3r4/1p4bk/p1p4p/2P1PR2/1P3P2/P2p4/3B2K1/8 b - - 4 45",
    "themes": [
      "crushing",
      "endgame",
      "short",
      "trappedPiece"
    ],
    "rating": 1680,
    "classification": {
      "type": "tactic",
      "bestMove": "Kg6",
      "bestMoveUci": "h7g6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-C40Q1",
    "sourceId": "C40Q1",
    "sourceKey": "C40Q1",
    "puzzleId": "C40Q1",
    "gameId": "nKZtjMjb",
    "sourceUrl": "https://lichess.org/training/C40Q1",
    "source": "Lichess CC0 · #C40Q1",
    "ply": 1,
    "moveNumber": 63,
    "color": "b",
    "san": "Qc7+",
    "uci": "e5c7",
    "answerUci": "e5c7",
    "solution": [
      "e5c7",
      "d8e8",
      "c7d7"
    ],
    "solutionLine": [
      {
        "uci": "e5c7",
        "san": "Qc7+",
        "from": "e5",
        "to": "c7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3K1Q2/8/2k5/4q3/2P5/4B3/8/8 b - - 2 63",
        "fenAfter": "3K1Q2/2q5/2k5/8/2P5/4B3/8/8 w - - 3 64"
      },
      {
        "uci": "d8e8",
        "san": "Ke8",
        "from": "d8",
        "to": "e8",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3K1Q2/2q5/2k5/8/2P5/4B3/8/8 w - - 3 64",
        "fenAfter": "4KQ2/2q5/2k5/8/2P5/4B3/8/8 b - - 4 64"
      },
      {
        "uci": "c7d7",
        "san": "Qd7#",
        "from": "c7",
        "to": "d7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "4KQ2/2q5/2k5/8/2P5/4B3/8/8 b - - 4 64",
        "fenAfter": "4KQ2/3q4/2k5/8/2P5/4B3/8/8 w - - 5 65"
      }
    ],
    "prevFen": "3K1Q2/8/2k5/4q3/2P5/4B3/8/8 b - - 2 63",
    "themes": [
      "endgame",
      "mate",
      "mateIn2",
      "short"
    ],
    "rating": 1624,
    "classification": {
      "type": "tactic",
      "bestMove": "Qc7+",
      "bestMoveUci": "e5c7",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-un4hi",
    "sourceId": "un4hi",
    "sourceKey": "un4hi",
    "puzzleId": "un4hi",
    "gameId": "lmBYiOms",
    "sourceUrl": "https://lichess.org/training/un4hi",
    "source": "Lichess CC0 · #un4hi",
    "ply": 1,
    "moveNumber": 59,
    "color": "b",
    "san": "Kxc3",
    "uci": "c4c3",
    "answerUci": "c4c3",
    "solution": [
      "c4c3",
      "b4a2",
      "c3b3",
      "c1d2",
      "b3a2"
    ],
    "solutionLine": [
      {
        "uci": "c4c3",
        "san": "Kxc3",
        "from": "c4",
        "to": "c3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/8/6b1/6P1/1Nk5/p1P5/8/2K5 b - - 6 59",
        "fenAfter": "8/8/6b1/6P1/1N6/p1k5/8/2K5 w - - 0 60"
      },
      {
        "uci": "b4a2",
        "san": "Na2+",
        "from": "b4",
        "to": "a2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/6b1/6P1/1N6/p1k5/8/2K5 w - - 0 60",
        "fenAfter": "8/8/6b1/6P1/8/p1k5/N7/2K5 b - - 1 60"
      },
      {
        "uci": "c3b3",
        "san": "Kb3",
        "from": "c3",
        "to": "b3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/6b1/6P1/8/p1k5/N7/2K5 b - - 1 60",
        "fenAfter": "8/8/6b1/6P1/8/pk6/N7/2K5 w - - 2 61"
      },
      {
        "uci": "c1d2",
        "san": "Kd2",
        "from": "c1",
        "to": "d2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/6b1/6P1/8/pk6/N7/2K5 w - - 2 61",
        "fenAfter": "8/8/6b1/6P1/8/pk6/N2K4/8 b - - 3 61"
      },
      {
        "uci": "b3a2",
        "san": "Kxa2",
        "from": "b3",
        "to": "a2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/8/6b1/6P1/8/pk6/N2K4/8 b - - 3 61",
        "fenAfter": "8/8/6b1/6P1/8/p7/k2K4/8 w - - 0 62"
      }
    ],
    "prevFen": "8/8/6b1/6P1/1Nk5/p1P5/8/2K5 b - - 6 59",
    "themes": [
      "crushing",
      "endgame",
      "long",
      "trappedPiece"
    ],
    "rating": 1228,
    "classification": {
      "type": "tactic",
      "bestMove": "Kxc3",
      "bestMoveUci": "c4c3",
      "winDrop": 0
    }
  }
]);

export const MATE_DRILL_POOL = Object.freeze([
  {
    "puzzleKey": "lichess-cc0-0VI9w",
    "sourceId": "0VI9w",
    "sourceKey": "0VI9w",
    "puzzleId": "0VI9w",
    "gameId": "bF87thGF",
    "sourceUrl": "https://lichess.org/training/0VI9w",
    "source": "Lichess CC0 · #0VI9w",
    "ply": 1,
    "moveNumber": 35,
    "color": "b",
    "san": "Qg1#",
    "uci": "f2g1",
    "answerUci": "f2g1",
    "solution": [
      "f2g1"
    ],
    "solutionLine": [
      {
        "uci": "f2g1",
        "san": "Qg1#",
        "from": "f2",
        "to": "g1",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/p1Q2pkp/1p3np1/2b5/8/5QPP/P4qBK/8 b - - 1 35",
        "fenAfter": "8/p1Q2pkp/1p3np1/2b5/8/5QPP/P5BK/6q1 w - - 2 36"
      }
    ],
    "prevFen": "8/p1Q2pkp/1p3np1/2b5/8/5QPP/P4qBK/8 b - - 1 35",
    "themes": [
      "endgame",
      "mate",
      "mateIn1",
      "oneMove"
    ],
    "rating": 923,
    "mateIn": 1,
    "classification": {
      "type": "tactic",
      "bestMove": "Qg1#",
      "bestMoveUci": "f2g1",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2WCf7",
    "sourceId": "2WCf7",
    "sourceKey": "2WCf7",
    "puzzleId": "2WCf7",
    "gameId": "u7jtQn0n",
    "sourceUrl": "https://lichess.org/training/2WCf7",
    "source": "Lichess CC0 · #2WCf7",
    "ply": 1,
    "moveNumber": 31,
    "color": "w",
    "san": "Rxg7#",
    "uci": "e7g7",
    "answerUci": "e7g7",
    "solution": [
      "e7g7"
    ],
    "solutionLine": [
      {
        "uci": "e7g7",
        "san": "Rxg7#",
        "from": "e7",
        "to": "g7",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "2R4r/p3R1pk/7p/3qB3/b7/8/PP3PPP/6K1 w - - 2 31",
        "fenAfter": "2R4r/p5Rk/7p/3qB3/b7/8/PP3PPP/6K1 b - - 0 31"
      }
    ],
    "prevFen": "2R4r/p3R1pk/7p/3qB3/b7/8/PP3PPP/6K1 w - - 2 31",
    "themes": [
      "endgame",
      "epauletteMate",
      "mate",
      "mateIn1",
      "oneMove",
      "operaMate"
    ],
    "rating": 1102,
    "mateIn": 1,
    "classification": {
      "type": "tactic",
      "bestMove": "Rxg7#",
      "bestMoveUci": "e7g7",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-001wb",
    "sourceId": "001wb",
    "sourceKey": "001wb",
    "puzzleId": "001wb",
    "gameId": "hNzYRMWP",
    "sourceUrl": "https://lichess.org/training/001wb",
    "source": "Lichess CC0 · #001wb",
    "ply": 1,
    "moveNumber": 17,
    "color": "b",
    "san": "Qh5#",
    "uci": "g6h5",
    "answerUci": "g6h5",
    "solution": [
      "g6h5"
    ],
    "solutionLine": [
      {
        "uci": "g6h5",
        "san": "Qh5#",
        "from": "g6",
        "to": "h5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "r3k2r/pb1p1ppp/1b4q1/1Q2P3/8/2NP1PP1/PP4P1/R1B2R1K b kq - 0 17",
        "fenAfter": "r3k2r/pb1p1ppp/1b6/1Q2P2q/8/2NP1PP1/PP4P1/R1B2R1K w kq - 1 18"
      }
    ],
    "prevFen": "r3k2r/pb1p1ppp/1b4q1/1Q2P3/8/2NP1PP1/PP4P1/R1B2R1K b kq - 0 17",
    "themes": [
      "mate",
      "mateIn1",
      "middlegame",
      "oneMove"
    ],
    "rating": 1149,
    "mateIn": 1,
    "classification": {
      "type": "tactic",
      "bestMove": "Qh5#",
      "bestMoveUci": "g6h5",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2I8H2",
    "sourceId": "2I8H2",
    "sourceKey": "2I8H2",
    "puzzleId": "2I8H2",
    "gameId": "jlPuLvGD",
    "sourceUrl": "https://lichess.org/training/2I8H2",
    "source": "Lichess CC0 · #2I8H2",
    "ply": 1,
    "moveNumber": 38,
    "color": "b",
    "san": "Ra4#",
    "uci": "f4a4",
    "answerUci": "f4a4",
    "solution": [
      "f4a4"
    ],
    "solutionLine": [
      {
        "uci": "f4a4",
        "san": "Ra4#",
        "from": "f4",
        "to": "a4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/p2b2k1/6p1/Kp4R1/5r2/P2P4/1P5R/8 b - - 3 38",
        "fenAfter": "8/p2b2k1/6p1/Kp4R1/r7/P2P4/1P5R/8 w - - 4 39"
      }
    ],
    "prevFen": "8/p2b2k1/6p1/Kp4R1/5r2/P2P4/1P5R/8 b - - 3 38",
    "themes": [
      "endgame",
      "mate",
      "mateIn1",
      "oneMove"
    ],
    "rating": 903,
    "mateIn": 1,
    "classification": {
      "type": "tactic",
      "bestMove": "Ra4#",
      "bestMoveUci": "f4a4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-d154v",
    "sourceId": "d154v",
    "sourceKey": "d154v",
    "puzzleId": "d154v",
    "gameId": "TYnTVAeT",
    "sourceUrl": "https://lichess.org/training/d154v",
    "source": "Lichess CC0 · #d154v",
    "ply": 1,
    "moveNumber": 38,
    "color": "b",
    "san": "Nc2#",
    "uci": "b4c2",
    "answerUci": "b4c2",
    "solution": [
      "b4c2"
    ],
    "solutionLine": [
      {
        "uci": "b4c2",
        "san": "Nc2#",
        "from": "b4",
        "to": "c2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "2k5/1r1r4/4Q2p/3pN1p1/1n4P1/7P/P4P2/K7 b - - 2 38",
        "fenAfter": "2k5/1r1r4/4Q2p/3pN1p1/6P1/7P/P1n2P2/K7 w - - 3 39"
      }
    ],
    "prevFen": "2k5/1r1r4/4Q2p/3pN1p1/1n4P1/7P/P4P2/K7 b - - 2 38",
    "themes": [
      "endgame",
      "mate",
      "mateIn1",
      "oneMove"
    ],
    "rating": 871,
    "mateIn": 1,
    "classification": {
      "type": "tactic",
      "bestMove": "Nc2#",
      "bestMoveUci": "b4c2",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2WEiu",
    "sourceId": "2WEiu",
    "sourceKey": "2WEiu",
    "puzzleId": "2WEiu",
    "gameId": "DPnqGBj4",
    "sourceUrl": "https://lichess.org/training/2WEiu",
    "source": "Lichess CC0 · #2WEiu",
    "ply": 1,
    "moveNumber": 17,
    "color": "b",
    "san": "Bxc2#",
    "uci": "f5c2",
    "answerUci": "f5c2",
    "solution": [
      "f5c2"
    ],
    "solutionLine": [
      {
        "uci": "f5c2",
        "san": "Bxc2#",
        "from": "f5",
        "to": "c2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "N4kr1/pp1n3p/8/2bP1b2/2Bn4/4Q3/PPPPNqPP/R1BKR3 b - - 4 17",
        "fenAfter": "N4kr1/pp1n3p/8/2bP4/2Bn4/4Q3/PPbPNqPP/R1BKR3 w - - 0 18"
      }
    ],
    "prevFen": "N4kr1/pp1n3p/8/2bP1b2/2Bn4/4Q3/PPPPNqPP/R1BKR3 b - - 4 17",
    "themes": [
      "mate",
      "mateIn1",
      "middlegame",
      "oneMove"
    ],
    "rating": 1146,
    "mateIn": 1,
    "classification": {
      "type": "tactic",
      "bestMove": "Bxc2#",
      "bestMoveUci": "f5c2",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-B3P5t",
    "sourceId": "B3P5t",
    "sourceKey": "B3P5t",
    "puzzleId": "B3P5t",
    "gameId": "4FaACpCf",
    "sourceUrl": "https://lichess.org/training/B3P5t",
    "source": "Lichess CC0 · #B3P5t",
    "ply": 1,
    "moveNumber": 45,
    "color": "b",
    "san": "Rf1#",
    "uci": "f8f1",
    "answerUci": "f8f1",
    "solution": [
      "f8f1"
    ],
    "solutionLine": [
      {
        "uci": "f8f1",
        "san": "Rf1#",
        "from": "f8",
        "to": "f1",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "1k3r2/3R4/7p/6p1/2R1N3/3P2b1/r5P1/3K4 b - - 4 45",
        "fenAfter": "1k6/3R4/7p/6p1/2R1N3/3P2b1/r5P1/3K1r2 w - - 5 46"
      }
    ],
    "prevFen": "1k3r2/3R4/7p/6p1/2R1N3/3P2b1/r5P1/3K4 b - - 4 45",
    "themes": [
      "endgame",
      "mate",
      "mateIn1",
      "oneMove"
    ],
    "rating": 892,
    "mateIn": 1,
    "classification": {
      "type": "tactic",
      "bestMove": "Rf1#",
      "bestMoveUci": "f8f1",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-i0V3f",
    "sourceId": "i0V3f",
    "sourceKey": "i0V3f",
    "puzzleId": "i0V3f",
    "gameId": "8TXINbc6",
    "sourceUrl": "https://lichess.org/training/i0V3f",
    "source": "Lichess CC0 · #i0V3f",
    "ply": 1,
    "moveNumber": 45,
    "color": "b",
    "san": "Qd2#",
    "uci": "h2d2",
    "answerUci": "h2d2",
    "solution": [
      "h2d2"
    ],
    "solutionLine": [
      {
        "uci": "h2d2",
        "san": "Qd2#",
        "from": "h2",
        "to": "d2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "5k2/8/1p1r1p1p/5P2/8/Q7/P6q/1BK2R2 b - - 1 45",
        "fenAfter": "5k2/8/1p1r1p1p/5P2/8/Q7/P2q4/1BK2R2 w - - 2 46"
      }
    ],
    "prevFen": "5k2/8/1p1r1p1p/5P2/8/Q7/P6q/1BK2R2 b - - 1 45",
    "themes": [
      "endgame",
      "mate",
      "mateIn1",
      "oneMove"
    ],
    "rating": 768,
    "mateIn": 1,
    "classification": {
      "type": "tactic",
      "bestMove": "Qd2#",
      "bestMoveUci": "h2d2",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-0VIUc",
    "sourceId": "0VIUc",
    "sourceKey": "0VIUc",
    "puzzleId": "0VIUc",
    "gameId": "rIEkO5Yr",
    "sourceUrl": "https://lichess.org/training/0VIUc",
    "source": "Lichess CC0 · #0VIUc",
    "ply": 1,
    "moveNumber": 25,
    "color": "b",
    "san": "Rh8+",
    "uci": "f8h8",
    "answerUci": "f8h8",
    "solution": [
      "f8h8",
      "h2g3",
      "h8h3"
    ],
    "solutionLine": [
      {
        "uci": "f8h8",
        "san": "Rh8+",
        "from": "f8",
        "to": "h8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "r1b2r2/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpB2/1BQ1P2K/1R4R1 b - - 2 25",
        "fenAfter": "r1b4r/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpB2/1BQ1P2K/1R4R1 w - - 3 26"
      },
      {
        "uci": "h2g3",
        "san": "Kg3",
        "from": "h2",
        "to": "g3",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "r1b4r/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpB2/1BQ1P2K/1R4R1 w - - 3 26",
        "fenAfter": "r1b4r/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpBK1/1BQ1P3/1R4R1 b - - 4 26"
      },
      {
        "uci": "h8h3",
        "san": "Rh3#",
        "from": "h8",
        "to": "h3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "r1b4r/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpBK1/1BQ1P3/1R4R1 b - - 4 26",
        "fenAfter": "r1b5/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpBKr/1BQ1P3/1R4R1 w - - 5 27"
      }
    ],
    "prevFen": "r1b2r2/1pq2kb1/p1p3p1/4p3/1P2NnP1/P1NPpB2/1BQ1P2K/1R4R1 b - - 2 25",
    "themes": [
      "hookMate",
      "mate",
      "mateIn2",
      "middlegame",
      "short"
    ],
    "rating": 1251,
    "mateIn": 2,
    "classification": {
      "type": "tactic",
      "bestMove": "Rh8+",
      "bestMoveUci": "f8h8",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2WEkx",
    "sourceId": "2WEkx",
    "sourceKey": "2WEkx",
    "puzzleId": "2WEkx",
    "gameId": "EPBMQf70",
    "sourceUrl": "https://lichess.org/training/2WEkx",
    "source": "Lichess CC0 · #2WEkx",
    "ply": 1,
    "moveNumber": 48,
    "color": "w",
    "san": "Ra8+",
    "uci": "a2a8",
    "answerUci": "a2a8",
    "solution": [
      "a2a8",
      "f6f8",
      "a8f8"
    ],
    "solutionLine": [
      {
        "uci": "a2a8",
        "san": "Ra8+",
        "from": "a2",
        "to": "a8",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "7k/7p/5r1P/1K6/1pp5/2qB4/R1P5/7R w - - 0 48",
        "fenAfter": "R6k/7p/5r1P/1K6/1pp5/2qB4/2P5/7R b - - 1 48"
      },
      {
        "uci": "f6f8",
        "san": "Rf8",
        "from": "f6",
        "to": "f8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "R6k/7p/5r1P/1K6/1pp5/2qB4/2P5/7R b - - 1 48",
        "fenAfter": "R4r1k/7p/7P/1K6/1pp5/2qB4/2P5/7R w - - 2 49"
      },
      {
        "uci": "a8f8",
        "san": "Rxf8#",
        "from": "a8",
        "to": "f8",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "R4r1k/7p/7P/1K6/1pp5/2qB4/2P5/7R w - - 2 49",
        "fenAfter": "5R1k/7p/7P/1K6/1pp5/2qB4/2P5/7R b - - 0 49"
      }
    ],
    "prevFen": "7k/7p/5r1P/1K6/1pp5/2qB4/R1P5/7R w - - 0 48",
    "themes": [
      "endgame",
      "mate",
      "mateIn2",
      "short"
    ],
    "rating": 1061,
    "mateIn": 2,
    "classification": {
      "type": "tactic",
      "bestMove": "Ra8+",
      "bestMoveUci": "a2a8",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-wAJN9",
    "sourceId": "wAJN9",
    "sourceKey": "wAJN9",
    "puzzleId": "wAJN9",
    "gameId": "A7V6U7NO",
    "sourceUrl": "https://lichess.org/training/wAJN9",
    "source": "Lichess CC0 · #wAJN9",
    "ply": 1,
    "moveNumber": 36,
    "color": "b",
    "san": "Rb1+",
    "uci": "b2b1",
    "answerUci": "b2b1",
    "solution": [
      "b2b1",
      "d6d1",
      "b1d1"
    ],
    "solutionLine": [
      {
        "uci": "b2b1",
        "san": "Rb1+",
        "from": "b2",
        "to": "b1",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/7p/3R4/5p2/2B5/1P2k2P/1r4P1/5K2 b - - 0 36",
        "fenAfter": "8/7p/3R4/5p2/2B5/1P2k2P/6P1/1r3K2 w - - 1 37"
      },
      {
        "uci": "d6d1",
        "san": "Rd1",
        "from": "d6",
        "to": "d1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/7p/3R4/5p2/2B5/1P2k2P/6P1/1r3K2 w - - 1 37",
        "fenAfter": "8/7p/8/5p2/2B5/1P2k2P/6P1/1r1R1K2 b - - 2 37"
      },
      {
        "uci": "b1d1",
        "san": "Rxd1#",
        "from": "b1",
        "to": "d1",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/7p/8/5p2/2B5/1P2k2P/6P1/1r1R1K2 b - - 2 37",
        "fenAfter": "8/7p/8/5p2/2B5/1P2k2P/6P1/3r1K2 w - - 0 38"
      }
    ],
    "prevFen": "8/7p/3R4/5p2/2B5/1P2k2P/1r4P1/5K2 b - - 0 36",
    "themes": [
      "endgame",
      "mate",
      "mateIn2",
      "short"
    ],
    "rating": 975,
    "mateIn": 2,
    "classification": {
      "type": "tactic",
      "bestMove": "Rb1+",
      "bestMoveUci": "b2b1",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2WDz9",
    "sourceId": "2WDz9",
    "sourceKey": "2WDz9",
    "puzzleId": "2WDz9",
    "gameId": "17kKk1pt",
    "sourceUrl": "https://lichess.org/training/2WDz9",
    "source": "Lichess CC0 · #2WDz9",
    "ply": 1,
    "moveNumber": 29,
    "color": "b",
    "san": "Qxf2+",
    "uci": "b6f2",
    "answerUci": "b6f2",
    "solution": [
      "b6f2",
      "g1h2",
      "f2g2"
    ],
    "solutionLine": [
      {
        "uci": "b6f2",
        "san": "Qxf2+",
        "from": "b6",
        "to": "f2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6k1/pp4p1/1q3pNp/5Q2/1nP5/PP1p1N1P/4rPP1/3R2K1 b - - 0 29",
        "fenAfter": "6k1/pp4p1/5pNp/5Q2/1nP5/PP1p1N1P/4rqP1/3R2K1 w - - 0 30"
      },
      {
        "uci": "g1h2",
        "san": "Kh2",
        "from": "g1",
        "to": "h2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "6k1/pp4p1/5pNp/5Q2/1nP5/PP1p1N1P/4rqP1/3R2K1 w - - 0 30",
        "fenAfter": "6k1/pp4p1/5pNp/5Q2/1nP5/PP1p1N1P/4rqPK/3R4 b - - 1 30"
      },
      {
        "uci": "f2g2",
        "san": "Qxg2#",
        "from": "f2",
        "to": "g2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6k1/pp4p1/5pNp/5Q2/1nP5/PP1p1N1P/4rqPK/3R4 b - - 1 30",
        "fenAfter": "6k1/pp4p1/5pNp/5Q2/1nP5/PP1p1N1P/4r1qK/3R4 w - - 0 31"
      }
    ],
    "prevFen": "6k1/pp4p1/1q3pNp/5Q2/1nP5/PP1p1N1P/4rPP1/3R2K1 b - - 0 29",
    "themes": [
      "kingsideAttack",
      "mate",
      "mateIn2",
      "middlegame",
      "short"
    ],
    "rating": 784,
    "mateIn": 2,
    "classification": {
      "type": "tactic",
      "bestMove": "Qxf2+",
      "bestMoveUci": "b6f2",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-G3477",
    "sourceId": "G3477",
    "sourceKey": "G3477",
    "puzzleId": "G3477",
    "gameId": "n1w9ptds",
    "sourceUrl": "https://lichess.org/training/G3477",
    "source": "Lichess CC0 · #G3477",
    "ply": 1,
    "moveNumber": 39,
    "color": "b",
    "san": "Rc1+",
    "uci": "c7c1",
    "answerUci": "c7c1",
    "solution": [
      "c7c1",
      "d3d1",
      "c1d1"
    ],
    "solutionLine": [
      {
        "uci": "c7c1",
        "san": "Rc1+",
        "from": "c7",
        "to": "c1",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/2r5/1p4p1/p5p1/P2N4/1P1RP2k/5P1P/6K1 b - - 2 39",
        "fenAfter": "8/8/1p4p1/p5p1/P2N4/1P1RP2k/5P1P/2r3K1 w - - 3 40"
      },
      {
        "uci": "d3d1",
        "san": "Rd1",
        "from": "d3",
        "to": "d1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/1p4p1/p5p1/P2N4/1P1RP2k/5P1P/2r3K1 w - - 3 40",
        "fenAfter": "8/8/1p4p1/p5p1/P2N4/1P2P2k/5P1P/2rR2K1 b - - 4 40"
      },
      {
        "uci": "c1d1",
        "san": "Rxd1#",
        "from": "c1",
        "to": "d1",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/8/1p4p1/p5p1/P2N4/1P2P2k/5P1P/2rR2K1 b - - 4 40",
        "fenAfter": "8/8/1p4p1/p5p1/P2N4/1P2P2k/5P1P/3r2K1 w - - 0 41"
      }
    ],
    "prevFen": "8/2r5/1p4p1/p5p1/P2N4/1P1RP2k/5P1P/6K1 b - - 2 39",
    "themes": [
      "endgame",
      "mate",
      "mateIn2",
      "short"
    ],
    "rating": 458,
    "mateIn": 2,
    "classification": {
      "type": "tactic",
      "bestMove": "Rc1+",
      "bestMoveUci": "c7c1",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-1CO9F",
    "sourceId": "1CO9F",
    "sourceKey": "1CO9F",
    "puzzleId": "1CO9F",
    "gameId": "J6H32z3z",
    "sourceUrl": "https://lichess.org/training/1CO9F",
    "source": "Lichess CC0 · #1CO9F",
    "ply": 1,
    "moveNumber": 43,
    "color": "b",
    "san": "Qg6+",
    "uci": "d6g6",
    "answerUci": "d6g6",
    "solution": [
      "d6g6",
      "g4h4",
      "g6g5"
    ],
    "solutionLine": [
      {
        "uci": "d6g6",
        "san": "Qg6+",
        "from": "d6",
        "to": "g6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/6k1/3q3p/4p3/6K1/5Q1P/6P1/8 b - - 1 43",
        "fenAfter": "8/6k1/6qp/4p3/6K1/5Q1P/6P1/8 w - - 2 44"
      },
      {
        "uci": "g4h4",
        "san": "Kh4",
        "from": "g4",
        "to": "h4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/6k1/6qp/4p3/6K1/5Q1P/6P1/8 w - - 2 44",
        "fenAfter": "8/6k1/6qp/4p3/7K/5Q1P/6P1/8 b - - 3 44"
      },
      {
        "uci": "g6g5",
        "san": "Qg5#",
        "from": "g6",
        "to": "g5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/6k1/6qp/4p3/7K/5Q1P/6P1/8 b - - 3 44",
        "fenAfter": "8/6k1/7p/4p1q1/7K/5Q1P/6P1/8 w - - 4 45"
      }
    ],
    "prevFen": "8/6k1/3q3p/4p3/6K1/5Q1P/6P1/8 b - - 1 43",
    "themes": [
      "endgame",
      "mate",
      "mateIn2",
      "queenEndgame",
      "short"
    ],
    "rating": 1581,
    "mateIn": 2,
    "classification": {
      "type": "tactic",
      "bestMove": "Qg6+",
      "bestMoveUci": "d6g6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-5M22f",
    "sourceId": "5M22f",
    "sourceKey": "5M22f",
    "puzzleId": "5M22f",
    "gameId": "REh920no",
    "sourceUrl": "https://lichess.org/training/5M22f",
    "source": "Lichess CC0 · #5M22f",
    "ply": 1,
    "moveNumber": 31,
    "color": "b",
    "san": "Bd8+",
    "uci": "b6d8",
    "answerUci": "b6d8",
    "solution": [
      "b6d8",
      "f8e7",
      "d8e7"
    ],
    "solutionLine": [
      {
        "uci": "b6d8",
        "san": "Bd8+",
        "from": "b6",
        "to": "d8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "5B2/p7/1b2k1p1/7p/5p1K/P1R4P/6P1/8 b - - 0 31",
        "fenAfter": "3b1B2/p7/4k1p1/7p/5p1K/P1R4P/6P1/8 w - - 1 32"
      },
      {
        "uci": "f8e7",
        "san": "Be7",
        "from": "f8",
        "to": "e7",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3b1B2/p7/4k1p1/7p/5p1K/P1R4P/6P1/8 w - - 1 32",
        "fenAfter": "3b4/p3B3/4k1p1/7p/5p1K/P1R4P/6P1/8 b - - 2 32"
      },
      {
        "uci": "d8e7",
        "san": "Bxe7#",
        "from": "d8",
        "to": "e7",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "3b4/p3B3/4k1p1/7p/5p1K/P1R4P/6P1/8 b - - 2 32",
        "fenAfter": "8/p3b3/4k1p1/7p/5p1K/P1R4P/6P1/8 w - - 0 33"
      }
    ],
    "prevFen": "5B2/p7/1b2k1p1/7p/5p1K/P1R4P/6P1/8 b - - 0 31",
    "themes": [
      "endgame",
      "mate",
      "mateIn2",
      "short"
    ],
    "rating": 1609,
    "mateIn": 2,
    "classification": {
      "type": "tactic",
      "bestMove": "Bd8+",
      "bestMoveUci": "b6d8",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-K1N3q",
    "sourceId": "K1N3q",
    "sourceKey": "K1N3q",
    "puzzleId": "K1N3q",
    "gameId": "PGIhMyc4",
    "sourceUrl": "https://lichess.org/training/K1N3q",
    "source": "Lichess CC0 · #K1N3q",
    "ply": 1,
    "moveNumber": 38,
    "color": "b",
    "san": "Rc1+",
    "uci": "c8c1",
    "answerUci": "c8c1",
    "solution": [
      "c8c1",
      "f2f1",
      "c1f1"
    ],
    "solutionLine": [
      {
        "uci": "c8c1",
        "san": "Rc1+",
        "from": "c8",
        "to": "c1",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "2r5/8/Rp2k1p1/1P2P3/3P2P1/4n3/5R1P/7K b - - 2 38",
        "fenAfter": "8/8/Rp2k1p1/1P2P3/3P2P1/4n3/5R1P/2r4K w - - 3 39"
      },
      {
        "uci": "f2f1",
        "san": "Rf1",
        "from": "f2",
        "to": "f1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/Rp2k1p1/1P2P3/3P2P1/4n3/5R1P/2r4K w - - 3 39",
        "fenAfter": "8/8/Rp2k1p1/1P2P3/3P2P1/4n3/7P/2r2R1K b - - 4 39"
      },
      {
        "uci": "c1f1",
        "san": "Rxf1#",
        "from": "c1",
        "to": "f1",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/8/Rp2k1p1/1P2P3/3P2P1/4n3/7P/2r2R1K b - - 4 39",
        "fenAfter": "8/8/Rp2k1p1/1P2P3/3P2P1/4n3/7P/5r1K w - - 0 40"
      }
    ],
    "prevFen": "2r5/8/Rp2k1p1/1P2P3/3P2P1/4n3/5R1P/7K b - - 2 38",
    "themes": [
      "endgame",
      "mate",
      "mateIn2",
      "short"
    ],
    "rating": 863,
    "mateIn": 2,
    "classification": {
      "type": "tactic",
      "bestMove": "Rc1+",
      "bestMoveUci": "c8c1",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2WEOb",
    "sourceId": "2WEOb",
    "sourceKey": "2WEOb",
    "puzzleId": "2WEOb",
    "gameId": "SUE6OsNH",
    "sourceUrl": "https://lichess.org/training/2WEOb",
    "source": "Lichess CC0 · #2WEOb",
    "ply": 1,
    "moveNumber": 31,
    "color": "w",
    "san": "h7+",
    "uci": "h6h7",
    "answerUci": "h6h7",
    "solution": [
      "h6h7",
      "g8g7",
      "h5h6",
      "g7h8",
      "g5f6"
    ],
    "solutionLine": [
      {
        "uci": "h6h7",
        "san": "h7+",
        "from": "h6",
        "to": "h7",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "r4rk1/pp3p2/2p3pP/4p1BQ/1PP1b3/P2q4/5K2/b7 w - - 0 31",
        "fenAfter": "r4rk1/pp3p1P/2p3p1/4p1BQ/1PP1b3/P2q4/5K2/b7 b - - 0 31"
      },
      {
        "uci": "g8g7",
        "san": "Kg7",
        "from": "g8",
        "to": "g7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "r4rk1/pp3p1P/2p3p1/4p1BQ/1PP1b3/P2q4/5K2/b7 b - - 0 31",
        "fenAfter": "r4r2/pp3pkP/2p3p1/4p1BQ/1PP1b3/P2q4/5K2/b7 w - - 1 32"
      },
      {
        "uci": "h5h6",
        "san": "Qh6+",
        "from": "h5",
        "to": "h6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "r4r2/pp3pkP/2p3p1/4p1BQ/1PP1b3/P2q4/5K2/b7 w - - 1 32",
        "fenAfter": "r4r2/pp3pkP/2p3pQ/4p1B1/1PP1b3/P2q4/5K2/b7 b - - 2 32"
      },
      {
        "uci": "g7h8",
        "san": "Kh8",
        "from": "g7",
        "to": "h8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "r4r2/pp3pkP/2p3pQ/4p1B1/1PP1b3/P2q4/5K2/b7 b - - 2 32",
        "fenAfter": "r4r1k/pp3p1P/2p3pQ/4p1B1/1PP1b3/P2q4/5K2/b7 w - - 3 33"
      },
      {
        "uci": "g5f6",
        "san": "Bf6#",
        "from": "g5",
        "to": "f6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "r4r1k/pp3p1P/2p3pQ/4p1B1/1PP1b3/P2q4/5K2/b7 w - - 3 33",
        "fenAfter": "r4r1k/pp3p1P/2p2BpQ/4p3/1PP1b3/P2q4/5K2/b7 b - - 4 33"
      }
    ],
    "prevFen": "r4rk1/pp3p2/2p3pP/4p1BQ/1PP1b3/P2q4/5K2/b7 w - - 0 31",
    "themes": [
      "advancedPawn",
      "long",
      "mate",
      "mateIn3",
      "middlegame"
    ],
    "rating": 1056,
    "mateIn": 3,
    "classification": {
      "type": "tactic",
      "bestMove": "h7+",
      "bestMoveUci": "h6h7",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-q635f",
    "sourceId": "q635f",
    "sourceKey": "q635f",
    "puzzleId": "q635f",
    "gameId": "kUdNhAHq",
    "sourceUrl": "https://lichess.org/training/q635f",
    "source": "Lichess CC0 · #q635f",
    "ply": 1,
    "moveNumber": 42,
    "color": "b",
    "san": "g5+",
    "uci": "g7g5",
    "answerUci": "g7g5",
    "solution": [
      "g7g5",
      "f4g5",
      "h6g5",
      "h4h5",
      "b3h3"
    ],
    "solutionLine": [
      {
        "uci": "g7g5",
        "san": "g5+",
        "from": "g7",
        "to": "g5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3RQ3/6p1/2p2k1p/2p2p2/5P1K/1q5P/8/8 b - - 3 42",
        "fenAfter": "3RQ3/8/2p2k1p/2p2pp1/5P1K/1q5P/8/8 w - - 0 43"
      },
      {
        "uci": "f4g5",
        "san": "fxg5+",
        "from": "f4",
        "to": "g5",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "3RQ3/8/2p2k1p/2p2pp1/5P1K/1q5P/8/8 w - - 0 43",
        "fenAfter": "3RQ3/8/2p2k1p/2p2pP1/7K/1q5P/8/8 b - - 0 43"
      },
      {
        "uci": "h6g5",
        "san": "hxg5+",
        "from": "h6",
        "to": "g5",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "3RQ3/8/2p2k1p/2p2pP1/7K/1q5P/8/8 b - - 0 43",
        "fenAfter": "3RQ3/8/2p2k2/2p2pp1/7K/1q5P/8/8 w - - 0 44"
      },
      {
        "uci": "h4h5",
        "san": "Kh5",
        "from": "h4",
        "to": "h5",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3RQ3/8/2p2k2/2p2pp1/7K/1q5P/8/8 w - - 0 44",
        "fenAfter": "3RQ3/8/2p2k2/2p2ppK/8/1q5P/8/8 b - - 1 44"
      },
      {
        "uci": "b3h3",
        "san": "Qxh3#",
        "from": "b3",
        "to": "h3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "3RQ3/8/2p2k2/2p2ppK/8/1q5P/8/8 b - - 1 44",
        "fenAfter": "3RQ3/8/2p2k2/2p2ppK/8/7q/8/8 w - - 0 45"
      }
    ],
    "prevFen": "3RQ3/6p1/2p2k1p/2p2p2/5P1K/1q5P/8/8 b - - 3 42",
    "themes": [
      "endgame",
      "long",
      "mate",
      "mateIn3"
    ],
    "rating": 1186,
    "mateIn": 3,
    "classification": {
      "type": "tactic",
      "bestMove": "g5+",
      "bestMoveUci": "g7g5",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-0VJg8",
    "sourceId": "0VJg8",
    "sourceKey": "0VJg8",
    "puzzleId": "0VJg8",
    "gameId": "pB4Xkm66",
    "sourceUrl": "https://lichess.org/training/0VJg8",
    "source": "Lichess CC0 · #0VJg8",
    "ply": 1,
    "moveNumber": 23,
    "color": "b",
    "san": "Ne2+",
    "uci": "d4e2",
    "answerUci": "d4e2",
    "solution": [
      "d4e2",
      "g1h1",
      "h8h2",
      "h1h2",
      "d8h8"
    ],
    "solutionLine": [
      {
        "uci": "d4e2",
        "san": "Ne2+",
        "from": "d4",
        "to": "e2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r3r/p3kp2/2p3p1/2N1P3/3n2p1/PP6/2P2PPP/3R1RK1 b - - 0 23",
        "fenAfter": "3r3r/p3kp2/2p3p1/2N1P3/6p1/PP6/2P1nPPP/3R1RK1 w - - 1 24"
      },
      {
        "uci": "g1h1",
        "san": "Kh1",
        "from": "g1",
        "to": "h1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3r3r/p3kp2/2p3p1/2N1P3/6p1/PP6/2P1nPPP/3R1RK1 w - - 1 24",
        "fenAfter": "3r3r/p3kp2/2p3p1/2N1P3/6p1/PP6/2P1nPPP/3R1R1K b - - 2 24"
      },
      {
        "uci": "h8h2",
        "san": "Rxh2+",
        "from": "h8",
        "to": "h2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "3r3r/p3kp2/2p3p1/2N1P3/6p1/PP6/2P1nPPP/3R1R1K b - - 2 24",
        "fenAfter": "3r4/p3kp2/2p3p1/2N1P3/6p1/PP6/2P1nPPr/3R1R1K w - - 0 25"
      },
      {
        "uci": "h1h2",
        "san": "Kxh2",
        "from": "h1",
        "to": "h2",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "3r4/p3kp2/2p3p1/2N1P3/6p1/PP6/2P1nPPr/3R1R1K w - - 0 25",
        "fenAfter": "3r4/p3kp2/2p3p1/2N1P3/6p1/PP6/2P1nPPK/3R1R2 b - - 0 25"
      },
      {
        "uci": "d8h8",
        "san": "Rh8#",
        "from": "d8",
        "to": "h8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r4/p3kp2/2p3p1/2N1P3/6p1/PP6/2P1nPPK/3R1R2 b - - 0 25",
        "fenAfter": "7r/p3kp2/2p3p1/2N1P3/6p1/PP6/2P1nPPK/3R1R2 w - - 1 26"
      }
    ],
    "prevFen": "3r3r/p3kp2/2p3p1/2N1P3/3n2p1/PP6/2P2PPP/3R1RK1 b - - 0 23",
    "themes": [
      "anastasiaMate",
      "attraction",
      "endgame",
      "kingsideAttack",
      "long",
      "mate",
      "mateIn3",
      "sacrifice"
    ],
    "rating": 1608,
    "mateIn": 3,
    "classification": {
      "type": "tactic",
      "bestMove": "Ne2+",
      "bestMoveUci": "d4e2",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2WCuo",
    "sourceId": "2WCuo",
    "sourceKey": "2WCuo",
    "puzzleId": "2WCuo",
    "gameId": "YcPvtngi",
    "sourceUrl": "https://lichess.org/training/2WCuo",
    "source": "Lichess CC0 · #2WCuo",
    "ply": 1,
    "moveNumber": 49,
    "color": "b",
    "san": "b2+",
    "uci": "b3b2",
    "answerUci": "b3b2",
    "solution": [
      "b3b2",
      "a1a2",
      "b2b1q",
      "a2a3",
      "b1b3"
    ],
    "solutionLine": [
      {
        "uci": "b3b2",
        "san": "b2+",
        "from": "b3",
        "to": "b2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3Q4/8/5p1p/5Pp1/4P1P1/1p5P/p1k5/K7 b - - 0 49",
        "fenAfter": "3Q4/8/5p1p/5Pp1/4P1P1/7P/ppk5/K7 w - - 0 50"
      },
      {
        "uci": "a1a2",
        "san": "Kxa2",
        "from": "a1",
        "to": "a2",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "3Q4/8/5p1p/5Pp1/4P1P1/7P/ppk5/K7 w - - 0 50",
        "fenAfter": "3Q4/8/5p1p/5Pp1/4P1P1/7P/Kpk5/8 b - - 0 50"
      },
      {
        "uci": "b2b1q",
        "san": "b1=Q+",
        "from": "b2",
        "to": "b1",
        "promotion": "q",
        "color": "b",
        "captured": false,
        "fenBefore": "3Q4/8/5p1p/5Pp1/4P1P1/7P/Kpk5/8 b - - 0 50",
        "fenAfter": "3Q4/8/5p1p/5Pp1/4P1P1/7P/K1k5/1q6 w - - 0 51"
      },
      {
        "uci": "a2a3",
        "san": "Ka3",
        "from": "a2",
        "to": "a3",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3Q4/8/5p1p/5Pp1/4P1P1/7P/K1k5/1q6 w - - 0 51",
        "fenAfter": "3Q4/8/5p1p/5Pp1/4P1P1/K6P/2k5/1q6 b - - 1 51"
      },
      {
        "uci": "b1b3",
        "san": "Qb3#",
        "from": "b1",
        "to": "b3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3Q4/8/5p1p/5Pp1/4P1P1/K6P/2k5/1q6 b - - 1 51",
        "fenAfter": "3Q4/8/5p1p/5Pp1/4P1P1/Kq5P/2k5/8 w - - 2 52"
      }
    ],
    "prevFen": "3Q4/8/5p1p/5Pp1/4P1P1/1p5P/p1k5/K7 b - - 0 49",
    "themes": [
      "advancedPawn",
      "endgame",
      "exposedKing",
      "long",
      "mate",
      "mateIn3",
      "promotion",
      "queenEndgame"
    ],
    "rating": 1097,
    "mateIn": 3,
    "classification": {
      "type": "tactic",
      "bestMove": "b2+",
      "bestMoveUci": "b3b2",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-n603Q",
    "sourceId": "n603Q",
    "sourceKey": "n603Q",
    "puzzleId": "n603Q",
    "gameId": "IPywFVDZ",
    "sourceUrl": "https://lichess.org/training/n603Q",
    "source": "Lichess CC0 · #n603Q",
    "ply": 1,
    "moveNumber": 35,
    "color": "b",
    "san": "Qa4+",
    "uci": "a5a4",
    "answerUci": "a5a4",
    "solution": [
      "a5a4",
      "c2b2",
      "a4b3",
      "b2a1",
      "d8a8",
      "f2a2",
      "b3a2"
    ],
    "solutionLine": [
      {
        "uci": "a5a4",
        "san": "Qa4+",
        "from": "a5",
        "to": "a4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r2k1/6p1/4p2p/q1P5/2p2P2/2P3Q1/2K2R1P/1R6 b - - 4 35",
        "fenAfter": "3r2k1/6p1/4p2p/2P5/q1p2P2/2P3Q1/2K2R1P/1R6 w - - 5 36"
      },
      {
        "uci": "c2b2",
        "san": "Kb2",
        "from": "c2",
        "to": "b2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3r2k1/6p1/4p2p/2P5/q1p2P2/2P3Q1/2K2R1P/1R6 w - - 5 36",
        "fenAfter": "3r2k1/6p1/4p2p/2P5/q1p2P2/2P3Q1/1K3R1P/1R6 b - - 6 36"
      },
      {
        "uci": "a4b3",
        "san": "Qb3+",
        "from": "a4",
        "to": "b3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r2k1/6p1/4p2p/2P5/q1p2P2/2P3Q1/1K3R1P/1R6 b - - 6 36",
        "fenAfter": "3r2k1/6p1/4p2p/2P5/2p2P2/1qP3Q1/1K3R1P/1R6 w - - 7 37"
      },
      {
        "uci": "b2a1",
        "san": "Ka1",
        "from": "b2",
        "to": "a1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3r2k1/6p1/4p2p/2P5/2p2P2/1qP3Q1/1K3R1P/1R6 w - - 7 37",
        "fenAfter": "3r2k1/6p1/4p2p/2P5/2p2P2/1qP3Q1/5R1P/KR6 b - - 8 37"
      },
      {
        "uci": "d8a8",
        "san": "Ra8+",
        "from": "d8",
        "to": "a8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r2k1/6p1/4p2p/2P5/2p2P2/1qP3Q1/5R1P/KR6 b - - 8 37",
        "fenAfter": "r5k1/6p1/4p2p/2P5/2p2P2/1qP3Q1/5R1P/KR6 w - - 9 38"
      },
      {
        "uci": "f2a2",
        "san": "Ra2",
        "from": "f2",
        "to": "a2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "r5k1/6p1/4p2p/2P5/2p2P2/1qP3Q1/5R1P/KR6 w - - 9 38",
        "fenAfter": "r5k1/6p1/4p2p/2P5/2p2P2/1qP3Q1/R6P/KR6 b - - 10 38"
      },
      {
        "uci": "b3a2",
        "san": "Qxa2#",
        "from": "b3",
        "to": "a2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "r5k1/6p1/4p2p/2P5/2p2P2/1qP3Q1/R6P/KR6 b - - 10 38",
        "fenAfter": "r5k1/6p1/4p2p/2P5/2p2P2/2P3Q1/q6P/KR6 w - - 0 39"
      }
    ],
    "prevFen": "3r2k1/6p1/4p2p/q1P5/2p2P2/2P3Q1/2K2R1P/1R6 b - - 4 35",
    "themes": [
      "endgame",
      "mate",
      "mateIn4",
      "veryLong"
    ],
    "rating": 2024,
    "mateIn": 4,
    "classification": {
      "type": "tactic",
      "bestMove": "Qa4+",
      "bestMoveUci": "a5a4",
      "winDrop": 0
    }
  }
]);

export const QUIET_MOVE_DRILL_POOL = Object.freeze([
  {
    "puzzleKey": "lichess-cc0-8Z4R8",
    "sourceId": "8Z4R8",
    "sourceKey": "8Z4R8",
    "puzzleId": "8Z4R8",
    "gameId": "fSjswDmS",
    "sourceUrl": "https://lichess.org/training/8Z4R8",
    "source": "Lichess CC0 · #8Z4R8",
    "ply": 1,
    "moveNumber": 43,
    "color": "b",
    "san": "d3",
    "uci": "d4d3",
    "answerUci": "d4d3",
    "solution": [
      "d4d3",
      "h5h6",
      "e6e5",
      "h6h7",
      "f8d8",
      "h7e7",
      "e5f4"
    ],
    "solutionLine": [
      {
        "uci": "d4d3",
        "san": "d3",
        "from": "d4",
        "to": "d3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "5r2/8/4k3/4P1PR/3p4/8/7P/6K1 b - - 0 43",
        "fenAfter": "5r2/8/4k3/4P1PR/8/3p4/7P/6K1 w - - 0 44"
      },
      {
        "uci": "h5h6",
        "san": "Rh6+",
        "from": "h5",
        "to": "h6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "5r2/8/4k3/4P1PR/8/3p4/7P/6K1 w - - 0 44",
        "fenAfter": "5r2/8/4k2R/4P1P1/8/3p4/7P/6K1 b - - 1 44"
      },
      {
        "uci": "e6e5",
        "san": "Kxe5",
        "from": "e6",
        "to": "e5",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "5r2/8/4k2R/4P1P1/8/3p4/7P/6K1 b - - 1 44",
        "fenAfter": "5r2/8/7R/4k1P1/8/3p4/7P/6K1 w - - 0 45"
      },
      {
        "uci": "h6h7",
        "san": "Rh7",
        "from": "h6",
        "to": "h7",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "5r2/8/7R/4k1P1/8/3p4/7P/6K1 w - - 0 45",
        "fenAfter": "5r2/7R/8/4k1P1/8/3p4/7P/6K1 b - - 1 45"
      },
      {
        "uci": "f8d8",
        "san": "Rd8",
        "from": "f8",
        "to": "d8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "5r2/7R/8/4k1P1/8/3p4/7P/6K1 b - - 1 45",
        "fenAfter": "3r4/7R/8/4k1P1/8/3p4/7P/6K1 w - - 2 46"
      },
      {
        "uci": "h7e7",
        "san": "Re7+",
        "from": "h7",
        "to": "e7",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3r4/7R/8/4k1P1/8/3p4/7P/6K1 w - - 2 46",
        "fenAfter": "3r4/4R3/8/4k1P1/8/3p4/7P/6K1 b - - 3 46"
      },
      {
        "uci": "e5f4",
        "san": "Kf4",
        "from": "e5",
        "to": "f4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r4/4R3/8/4k1P1/8/3p4/7P/6K1 b - - 3 46",
        "fenAfter": "3r4/4R3/8/6P1/5k2/3p4/7P/6K1 w - - 4 47"
      }
    ],
    "prevFen": "5r2/8/4k3/4P1PR/3p4/8/7P/6K1 b - - 0 43",
    "themes": [
      "crushing",
      "endgame",
      "quietMove",
      "rookEndgame",
      "veryLong"
    ],
    "rating": 2625,
    "classification": {
      "type": "quiet",
      "bestMove": "d3",
      "bestMoveUci": "d4d3",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-jOACJ",
    "sourceId": "jOACJ",
    "sourceKey": "jOACJ",
    "puzzleId": "jOACJ",
    "gameId": "E02Q2O7G",
    "sourceUrl": "https://lichess.org/training/jOACJ",
    "source": "Lichess CC0 · #jOACJ",
    "ply": 1,
    "moveNumber": 47,
    "color": "b",
    "san": "R5d6",
    "uci": "d5d6",
    "answerUci": "d5d6",
    "solution": [
      "d5d6",
      "c3c6",
      "d6d1",
      "g1g2",
      "d8f8",
      "f3f4",
      "g5f4"
    ],
    "solutionLine": [
      {
        "uci": "d5d6",
        "san": "R5d6",
        "from": "d5",
        "to": "d6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r2k1/5q2/1Q2p2p/3r2p1/P5P1/2R1BP2/1P5P/6K1 b - - 6 47",
        "fenAfter": "3r2k1/5q2/1Q1rp2p/6p1/P5P1/2R1BP2/1P5P/6K1 w - - 7 48"
      },
      {
        "uci": "c3c6",
        "san": "Rc6",
        "from": "c3",
        "to": "c6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3r2k1/5q2/1Q1rp2p/6p1/P5P1/2R1BP2/1P5P/6K1 w - - 7 48",
        "fenAfter": "3r2k1/5q2/1QRrp2p/6p1/P5P1/4BP2/1P5P/6K1 b - - 8 48"
      },
      {
        "uci": "d6d1",
        "san": "Rd1+",
        "from": "d6",
        "to": "d1",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r2k1/5q2/1QRrp2p/6p1/P5P1/4BP2/1P5P/6K1 b - - 8 48",
        "fenAfter": "3r2k1/5q2/1QR1p2p/6p1/P5P1/4BP2/1P5P/3r2K1 w - - 9 49"
      },
      {
        "uci": "g1g2",
        "san": "Kg2",
        "from": "g1",
        "to": "g2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3r2k1/5q2/1QR1p2p/6p1/P5P1/4BP2/1P5P/3r2K1 w - - 9 49",
        "fenAfter": "3r2k1/5q2/1QR1p2p/6p1/P5P1/4BP2/1P4KP/3r4 b - - 10 49"
      },
      {
        "uci": "d8f8",
        "san": "Rf8",
        "from": "d8",
        "to": "f8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r2k1/5q2/1QR1p2p/6p1/P5P1/4BP2/1P4KP/3r4 b - - 10 49",
        "fenAfter": "5rk1/5q2/1QR1p2p/6p1/P5P1/4BP2/1P4KP/3r4 w - - 11 50"
      },
      {
        "uci": "f3f4",
        "san": "f4",
        "from": "f3",
        "to": "f4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "5rk1/5q2/1QR1p2p/6p1/P5P1/4BP2/1P4KP/3r4 w - - 11 50",
        "fenAfter": "5rk1/5q2/1QR1p2p/6p1/P4PP1/4B3/1P4KP/3r4 b - - 0 50"
      },
      {
        "uci": "g5f4",
        "san": "gxf4",
        "from": "g5",
        "to": "f4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "5rk1/5q2/1QR1p2p/6p1/P4PP1/4B3/1P4KP/3r4 b - - 0 50",
        "fenAfter": "5rk1/5q2/1QR1p2p/8/P4pP1/4B3/1P4KP/3r4 w - - 0 51"
      }
    ],
    "prevFen": "3r2k1/5q2/1Q2p2p/3r2p1/P5P1/2R1BP2/1P5P/6K1 b - - 6 47",
    "themes": [
      "crushing",
      "endgame",
      "quietMove",
      "veryLong"
    ],
    "rating": 2847,
    "classification": {
      "type": "quiet",
      "bestMove": "R5d6",
      "bestMoveUci": "d5d6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-21b9a",
    "sourceId": "21b9a",
    "sourceKey": "21b9a",
    "puzzleId": "21b9a",
    "gameId": "HkYz9TvJ",
    "sourceUrl": "https://lichess.org/training/21b9a",
    "source": "Lichess CC0 · #21b9a",
    "ply": 1,
    "moveNumber": 45,
    "color": "b",
    "san": "f6",
    "uci": "f7f6",
    "answerUci": "f7f6",
    "solution": [
      "f7f6",
      "d6d3",
      "f5f4"
    ],
    "solutionLine": [
      {
        "uci": "f7f6",
        "san": "f6",
        "from": "f7",
        "to": "f6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/5p2/3Q3p/5q1k/5B2/1p6/3K4/8 b - - 1 45",
        "fenAfter": "8/8/3Q1p1p/5q1k/5B2/1p6/3K4/8 w - - 0 46"
      },
      {
        "uci": "d6d3",
        "san": "Qd3",
        "from": "d6",
        "to": "d3",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/3Q1p1p/5q1k/5B2/1p6/3K4/8 w - - 0 46",
        "fenAfter": "8/8/5p1p/5q1k/5B2/1p1Q4/3K4/8 b - - 1 46"
      },
      {
        "uci": "f5f4",
        "san": "Qxf4+",
        "from": "f5",
        "to": "f4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/8/5p1p/5q1k/5B2/1p1Q4/3K4/8 b - - 1 46",
        "fenAfter": "8/8/5p1p/7k/5q2/1p1Q4/3K4/8 w - - 0 47"
      }
    ],
    "prevFen": "8/5p2/3Q3p/5q1k/5B2/1p6/3K4/8 b - - 1 45",
    "themes": [
      "crushing",
      "endgame",
      "quietMove",
      "short"
    ],
    "rating": 2696,
    "classification": {
      "type": "quiet",
      "bestMove": "f6",
      "bestMoveUci": "f7f6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-6x75y",
    "sourceId": "6x75y",
    "sourceKey": "6x75y",
    "puzzleId": "6x75y",
    "gameId": "HkxwMD9I",
    "sourceUrl": "https://lichess.org/training/6x75y",
    "source": "Lichess CC0 · #6x75y",
    "ply": 1,
    "moveNumber": 53,
    "color": "b",
    "san": "Nh7",
    "uci": "f8h7",
    "answerUci": "f8h7",
    "solution": [
      "f8h7",
      "f7g6",
      "c4c3"
    ],
    "solutionLine": [
      {
        "uci": "f8h7",
        "san": "Nh7",
        "from": "f8",
        "to": "h7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "5n2/5K2/7P/8/2p5/1k6/p4P2/B7 b - - 0 53",
        "fenAfter": "8/5K1n/7P/8/2p5/1k6/p4P2/B7 w - - 1 54"
      },
      {
        "uci": "f7g6",
        "san": "Kg6",
        "from": "f7",
        "to": "g6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/5K1n/7P/8/2p5/1k6/p4P2/B7 w - - 1 54",
        "fenAfter": "8/7n/6KP/8/2p5/1k6/p4P2/B7 b - - 2 54"
      },
      {
        "uci": "c4c3",
        "san": "c3",
        "from": "c4",
        "to": "c3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/7n/6KP/8/2p5/1k6/p4P2/B7 b - - 2 54",
        "fenAfter": "8/7n/6KP/8/8/1kp5/p4P2/B7 w - - 0 55"
      }
    ],
    "prevFen": "5n2/5K2/7P/8/2p5/1k6/p4P2/B7 b - - 0 53",
    "themes": [
      "crushing",
      "endgame",
      "quietMove",
      "short"
    ],
    "rating": 2226,
    "classification": {
      "type": "quiet",
      "bestMove": "Nh7",
      "bestMoveUci": "f8h7",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-D7g7T",
    "sourceId": "D7g7T",
    "sourceKey": "D7g7T",
    "puzzleId": "D7g7T",
    "gameId": "v3l7m64o",
    "sourceUrl": "https://lichess.org/training/D7g7T",
    "source": "Lichess CC0 · #D7g7T",
    "ply": 1,
    "moveNumber": 50,
    "color": "b",
    "san": "b4",
    "uci": "b5b4",
    "answerUci": "b5b4",
    "solution": [
      "b5b4",
      "f2e2",
      "d4c3"
    ],
    "solutionLine": [
      {
        "uci": "b5b4",
        "san": "b4",
        "from": "b5",
        "to": "b4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/8/1p6/3k4/1P6/P4K2/8 b - - 4 50",
        "fenAfter": "8/8/8/8/1p1k4/1P6/P4K2/8 w - - 0 51"
      },
      {
        "uci": "f2e2",
        "san": "Ke2",
        "from": "f2",
        "to": "e2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/8/8/1p1k4/1P6/P4K2/8 w - - 0 51",
        "fenAfter": "8/8/8/8/1p1k4/1P6/P3K3/8 b - - 1 51"
      },
      {
        "uci": "d4c3",
        "san": "Kc3",
        "from": "d4",
        "to": "c3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/8/8/1p1k4/1P6/P3K3/8 b - - 1 51",
        "fenAfter": "8/8/8/8/1p6/1Pk5/P3K3/8 w - - 2 52"
      }
    ],
    "prevFen": "8/8/8/1p6/3k4/1P6/P4K2/8 b - - 4 50",
    "themes": [
      "crushing",
      "endgame",
      "pawnEndgame",
      "quietMove",
      "short"
    ],
    "rating": 2062,
    "classification": {
      "type": "quiet",
      "bestMove": "b4",
      "bestMoveUci": "b5b4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-0VImC",
    "sourceId": "0VImC",
    "sourceKey": "0VImC",
    "puzzleId": "0VImC",
    "gameId": "mxaIEOx7",
    "sourceUrl": "https://lichess.org/training/0VImC",
    "source": "Lichess CC0 · #0VImC",
    "ply": 1,
    "moveNumber": 41,
    "color": "w",
    "san": "f4",
    "uci": "f2f4",
    "answerUci": "f2f4",
    "solution": [
      "f2f4",
      "d3d2",
      "g2g4"
    ],
    "solutionLine": [
      {
        "uci": "f2f4",
        "san": "f4",
        "from": "f2",
        "to": "f4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/5pp1/4p3/4Pk2/8/3pK2P/5PP1/8 w - - 3 41",
        "fenAfter": "8/5pp1/4p3/4Pk2/5P2/3pK2P/6P1/8 b - - 0 41"
      },
      {
        "uci": "d3d2",
        "san": "d2",
        "from": "d3",
        "to": "d2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/5pp1/4p3/4Pk2/5P2/3pK2P/6P1/8 b - - 0 41",
        "fenAfter": "8/5pp1/4p3/4Pk2/5P2/4K2P/3p2P1/8 w - - 0 42"
      },
      {
        "uci": "g2g4",
        "san": "g4+",
        "from": "g2",
        "to": "g4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/5pp1/4p3/4Pk2/5P2/4K2P/3p2P1/8 w - - 0 42",
        "fenAfter": "8/5pp1/4p3/4Pk2/5PP1/4K2P/3p4/8 b - - 0 42"
      }
    ],
    "prevFen": "8/5pp1/4p3/4Pk2/8/3pK2P/5PP1/8 w - - 3 41",
    "themes": [
      "crushing",
      "endgame",
      "master",
      "pawnEndgame",
      "quietMove",
      "short"
    ],
    "rating": 2302,
    "classification": {
      "type": "quiet",
      "bestMove": "f4",
      "bestMoveUci": "f2f4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-J9F7z",
    "sourceId": "J9F7z",
    "sourceKey": "J9F7z",
    "puzzleId": "J9F7z",
    "gameId": "CbcZJqpW",
    "sourceUrl": "https://lichess.org/training/J9F7z",
    "source": "Lichess CC0 · #J9F7z",
    "ply": 1,
    "moveNumber": 50,
    "color": "b",
    "san": "Bc7",
    "uci": "f4c7",
    "answerUci": "f4c7",
    "solution": [
      "f4c7",
      "b3b4",
      "a5b4",
      "a4a5",
      "c7a5"
    ],
    "solutionLine": [
      {
        "uci": "f4c7",
        "san": "Bc7",
        "from": "f4",
        "to": "c7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/2P4p/p6k/P1P2b2/1P6/5p2/1K3B2 b - - 0 50",
        "fenAfter": "8/2b5/2P4p/p6k/P1P5/1P6/5p2/1K3B2 w - - 1 51"
      },
      {
        "uci": "b3b4",
        "san": "b4",
        "from": "b3",
        "to": "b4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/2b5/2P4p/p6k/P1P5/1P6/5p2/1K3B2 w - - 1 51",
        "fenAfter": "8/2b5/2P4p/p6k/PPP5/8/5p2/1K3B2 b - - 0 51"
      },
      {
        "uci": "a5b4",
        "san": "axb4",
        "from": "a5",
        "to": "b4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/2b5/2P4p/p6k/PPP5/8/5p2/1K3B2 b - - 0 51",
        "fenAfter": "8/2b5/2P4p/7k/PpP5/8/5p2/1K3B2 w - - 0 52"
      },
      {
        "uci": "a4a5",
        "san": "a5",
        "from": "a4",
        "to": "a5",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/2b5/2P4p/7k/PpP5/8/5p2/1K3B2 w - - 0 52",
        "fenAfter": "8/2b5/2P4p/P6k/1pP5/8/5p2/1K3B2 b - - 0 52"
      },
      {
        "uci": "c7a5",
        "san": "Bxa5",
        "from": "c7",
        "to": "a5",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/2b5/2P4p/P6k/1pP5/8/5p2/1K3B2 b - - 0 52",
        "fenAfter": "8/8/2P4p/b6k/1pP5/8/5p2/1K3B2 w - - 0 53"
      }
    ],
    "prevFen": "8/8/2P4p/p6k/P1P2b2/1P6/5p2/1K3B2 b - - 0 50",
    "themes": [
      "bishopEndgame",
      "crushing",
      "endgame",
      "long",
      "quietMove"
    ],
    "rating": 2599,
    "classification": {
      "type": "quiet",
      "bestMove": "Bc7",
      "bestMoveUci": "f4c7",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-u8y3Z",
    "sourceId": "u8y3Z",
    "sourceKey": "u8y3Z",
    "puzzleId": "u8y3Z",
    "gameId": "2LPhBWWt",
    "sourceUrl": "https://lichess.org/training/u8y3Z",
    "source": "Lichess CC0 · #u8y3Z",
    "ply": 1,
    "moveNumber": 27,
    "color": "b",
    "san": "Bg4",
    "uci": "f5g4",
    "answerUci": "f5g4",
    "solution": [
      "f5g4",
      "g2f1",
      "e7e3",
      "f2e3",
      "e8e3",
      "e1f2",
      "e3e2",
      "f1e2",
      "b5e2"
    ],
    "solutionLine": [
      {
        "uci": "f5g4",
        "san": "Bg4",
        "from": "f5",
        "to": "g4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "4r1k1/4r1p1/p1p2p2/1q1p1b1p/3P3P/P1B1P3/1P1N1PQ1/2R1K1R1 b - - 1 27",
        "fenAfter": "4r1k1/4r1p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N1PQ1/2R1K1R1 w - - 2 28"
      },
      {
        "uci": "g2f1",
        "san": "Qf1",
        "from": "g2",
        "to": "f1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "4r1k1/4r1p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N1PQ1/2R1K1R1 w - - 2 28",
        "fenAfter": "4r1k1/4r1p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N1P2/2R1KQR1 b - - 3 28"
      },
      {
        "uci": "e7e3",
        "san": "Rxe3+",
        "from": "e7",
        "to": "e3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "4r1k1/4r1p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N1P2/2R1KQR1 b - - 3 28",
        "fenAfter": "4r1k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N1P2/2R1KQR1 w - - 0 29"
      },
      {
        "uci": "f2e3",
        "san": "fxe3",
        "from": "f2",
        "to": "e3",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "4r1k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N1P2/2R1KQR1 w - - 0 29",
        "fenAfter": "4r1k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N4/2R1KQR1 b - - 0 29"
      },
      {
        "uci": "e8e3",
        "san": "Rxe3+",
        "from": "e8",
        "to": "e3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "4r1k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N4/2R1KQR1 b - - 0 29",
        "fenAfter": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N4/2R1KQR1 w - - 0 30"
      },
      {
        "uci": "e1f2",
        "san": "Kf2",
        "from": "e1",
        "to": "f2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N4/2R1KQR1 w - - 0 30",
        "fenAfter": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N1K2/2R2QR1 b - - 1 30"
      },
      {
        "uci": "e3e2",
        "san": "Re2+",
        "from": "e3",
        "to": "e2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N1K2/2R2QR1 b - - 1 30",
        "fenAfter": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B5/1P1NrK2/2R2QR1 w - - 2 31"
      },
      {
        "uci": "f1e2",
        "san": "Qxe2",
        "from": "f1",
        "to": "e2",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B5/1P1NrK2/2R2QR1 w - - 2 31",
        "fenAfter": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B5/1P1NQK2/2R3R1 b - - 0 31"
      },
      {
        "uci": "b5e2",
        "san": "Qxe2+",
        "from": "b5",
        "to": "e2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B5/1P1NQK2/2R3R1 b - - 0 31",
        "fenAfter": "6k1/6p1/p1p2p2/3p3p/3P2bP/P1B5/1P1NqK2/2R3R1 w - - 0 32"
      }
    ],
    "prevFen": "4r1k1/4r1p1/p1p2p2/1q1p1b1p/3P3P/P1B1P3/1P1N1PQ1/2R1K1R1 b - - 1 27",
    "themes": [
      "crushing",
      "middlegame",
      "quietMove",
      "sacrifice",
      "veryLong"
    ],
    "rating": 2365,
    "classification": {
      "type": "quiet",
      "bestMove": "Bg4",
      "bestMoveUci": "f5g4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-1HhuU",
    "sourceId": "1HhuU",
    "sourceKey": "1HhuU",
    "puzzleId": "1HhuU",
    "gameId": "L7x0t3d3",
    "sourceUrl": "https://lichess.org/training/1HhuU",
    "source": "Lichess CC0 · #1HhuU",
    "ply": 1,
    "moveNumber": 47,
    "color": "b",
    "san": "d2",
    "uci": "d3d2",
    "answerUci": "d3d2",
    "solution": [
      "d3d2",
      "c1d1",
      "a5c5",
      "g5g4",
      "c5d5",
      "f4f5",
      "g6f5"
    ],
    "solutionLine": [
      {
        "uci": "d3d2",
        "san": "d2",
        "from": "d3",
        "to": "d2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/5k2/6p1/r1B3K1/5P2/3p4/8/2R5 b - - 0 47",
        "fenAfter": "8/5k2/6p1/r1B3K1/5P2/8/3p4/2R5 w - - 0 48"
      },
      {
        "uci": "c1d1",
        "san": "Rd1",
        "from": "c1",
        "to": "d1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/5k2/6p1/r1B3K1/5P2/8/3p4/2R5 w - - 0 48",
        "fenAfter": "8/5k2/6p1/r1B3K1/5P2/8/3p4/3R4 b - - 1 48"
      },
      {
        "uci": "a5c5",
        "san": "Rxc5+",
        "from": "a5",
        "to": "c5",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/5k2/6p1/r1B3K1/5P2/8/3p4/3R4 b - - 1 48",
        "fenAfter": "8/5k2/6p1/2r3K1/5P2/8/3p4/3R4 w - - 0 49"
      },
      {
        "uci": "g5g4",
        "san": "Kg4",
        "from": "g5",
        "to": "g4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/5k2/6p1/2r3K1/5P2/8/3p4/3R4 w - - 0 49",
        "fenAfter": "8/5k2/6p1/2r5/5PK1/8/3p4/3R4 b - - 1 49"
      },
      {
        "uci": "c5d5",
        "san": "Rd5",
        "from": "c5",
        "to": "d5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/5k2/6p1/2r5/5PK1/8/3p4/3R4 b - - 1 49",
        "fenAfter": "8/5k2/6p1/3r4/5PK1/8/3p4/3R4 w - - 2 50"
      },
      {
        "uci": "f4f5",
        "san": "f5",
        "from": "f4",
        "to": "f5",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/5k2/6p1/3r4/5PK1/8/3p4/3R4 w - - 2 50",
        "fenAfter": "8/5k2/6p1/3r1P2/6K1/8/3p4/3R4 b - - 0 50"
      },
      {
        "uci": "g6f5",
        "san": "gxf5+",
        "from": "g6",
        "to": "f5",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/5k2/6p1/3r1P2/6K1/8/3p4/3R4 b - - 0 50",
        "fenAfter": "8/5k2/8/3r1p2/6K1/8/3p4/3R4 w - - 0 51"
      }
    ],
    "prevFen": "8/5k2/6p1/r1B3K1/5P2/3p4/8/2R5 b - - 0 47",
    "themes": [
      "advancedPawn",
      "crushing",
      "endgame",
      "quietMove",
      "veryLong"
    ],
    "rating": 1734,
    "classification": {
      "type": "quiet",
      "bestMove": "d2",
      "bestMoveUci": "d3d2",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-8n16k",
    "sourceId": "8n16k",
    "sourceKey": "8n16k",
    "puzzleId": "8n16k",
    "gameId": "ikgfqRV0",
    "sourceUrl": "https://lichess.org/training/8n16k",
    "source": "Lichess CC0 · #8n16k",
    "ply": 1,
    "moveNumber": 46,
    "color": "b",
    "san": "Nc5",
    "uci": "d3c5",
    "answerUci": "d3c5",
    "solution": [
      "d3c5",
      "g2f2",
      "c4c3",
      "f2e2",
      "b8d8",
      "e5e6",
      "h8g8",
      "g3g4",
      "d8d2"
    ],
    "solutionLine": [
      {
        "uci": "d3c5",
        "san": "Nc5",
        "from": "d3",
        "to": "c5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "1r5k/2R5/1p6/1P2P3/2p2P1P/P2n2P1/6K1/8 b - - 1 46",
        "fenAfter": "1r5k/2R5/1p6/1Pn1P3/2p2P1P/P5P1/6K1/8 w - - 2 47"
      },
      {
        "uci": "g2f2",
        "san": "Kf2",
        "from": "g2",
        "to": "f2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "1r5k/2R5/1p6/1Pn1P3/2p2P1P/P5P1/6K1/8 w - - 2 47",
        "fenAfter": "1r5k/2R5/1p6/1Pn1P3/2p2P1P/P5P1/5K2/8 b - - 3 47"
      },
      {
        "uci": "c4c3",
        "san": "c3",
        "from": "c4",
        "to": "c3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "1r5k/2R5/1p6/1Pn1P3/2p2P1P/P5P1/5K2/8 b - - 3 47",
        "fenAfter": "1r5k/2R5/1p6/1Pn1P3/5P1P/P1p3P1/5K2/8 w - - 0 48"
      },
      {
        "uci": "f2e2",
        "san": "Ke2",
        "from": "f2",
        "to": "e2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "1r5k/2R5/1p6/1Pn1P3/5P1P/P1p3P1/5K2/8 w - - 0 48",
        "fenAfter": "1r5k/2R5/1p6/1Pn1P3/5P1P/P1p3P1/4K3/8 b - - 1 48"
      },
      {
        "uci": "b8d8",
        "san": "Rd8",
        "from": "b8",
        "to": "d8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "1r5k/2R5/1p6/1Pn1P3/5P1P/P1p3P1/4K3/8 b - - 1 48",
        "fenAfter": "3r3k/2R5/1p6/1Pn1P3/5P1P/P1p3P1/4K3/8 w - - 2 49"
      },
      {
        "uci": "e5e6",
        "san": "e6",
        "from": "e5",
        "to": "e6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3r3k/2R5/1p6/1Pn1P3/5P1P/P1p3P1/4K3/8 w - - 2 49",
        "fenAfter": "3r3k/2R5/1p2P3/1Pn5/5P1P/P1p3P1/4K3/8 b - - 0 49"
      },
      {
        "uci": "h8g8",
        "san": "Kg8",
        "from": "h8",
        "to": "g8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r3k/2R5/1p2P3/1Pn5/5P1P/P1p3P1/4K3/8 b - - 0 49",
        "fenAfter": "3r2k1/2R5/1p2P3/1Pn5/5P1P/P1p3P1/4K3/8 w - - 1 50"
      },
      {
        "uci": "g3g4",
        "san": "g4",
        "from": "g3",
        "to": "g4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3r2k1/2R5/1p2P3/1Pn5/5P1P/P1p3P1/4K3/8 w - - 1 50",
        "fenAfter": "3r2k1/2R5/1p2P3/1Pn5/5PPP/P1p5/4K3/8 b - - 0 50"
      },
      {
        "uci": "d8d2",
        "san": "Rd2+",
        "from": "d8",
        "to": "d2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3r2k1/2R5/1p2P3/1Pn5/5PPP/P1p5/4K3/8 b - - 0 50",
        "fenAfter": "6k1/2R5/1p2P3/1Pn5/5PPP/P1p5/3rK3/8 w - - 1 51"
      }
    ],
    "prevFen": "1r5k/2R5/1p6/1P2P3/2p2P1P/P2n2P1/6K1/8 b - - 1 46",
    "themes": [
      "crushing",
      "endgame",
      "quietMove",
      "veryLong"
    ],
    "rating": 2418,
    "classification": {
      "type": "quiet",
      "bestMove": "Nc5",
      "bestMoveUci": "d3c5",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-7ZXS3",
    "sourceId": "7ZXS3",
    "sourceKey": "7ZXS3",
    "puzzleId": "7ZXS3",
    "gameId": "1PikfmxP",
    "sourceUrl": "https://lichess.org/training/7ZXS3",
    "source": "Lichess CC0 · #7ZXS3",
    "ply": 1,
    "moveNumber": 39,
    "color": "b",
    "san": "a3",
    "uci": "a4a3",
    "answerUci": "a4a3",
    "solution": [
      "a4a3",
      "h6h7",
      "d6f7",
      "h7h8r",
      "f7h8"
    ],
    "solutionLine": [
      {
        "uci": "a4a3",
        "san": "a3",
        "from": "a4",
        "to": "a3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/3k2B1/3n3P/8/p7/1p4P1/5P2/6K1 b - - 0 39",
        "fenAfter": "8/3k2B1/3n3P/8/8/pp4P1/5P2/6K1 w - - 0 40"
      },
      {
        "uci": "h6h7",
        "san": "h7",
        "from": "h6",
        "to": "h7",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/3k2B1/3n3P/8/8/pp4P1/5P2/6K1 w - - 0 40",
        "fenAfter": "8/3k2BP/3n4/8/8/pp4P1/5P2/6K1 b - - 0 40"
      },
      {
        "uci": "d6f7",
        "san": "Nf7",
        "from": "d6",
        "to": "f7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/3k2BP/3n4/8/8/pp4P1/5P2/6K1 b - - 0 40",
        "fenAfter": "8/3k1nBP/8/8/8/pp4P1/5P2/6K1 w - - 1 41"
      },
      {
        "uci": "h7h8r",
        "san": "h8=R",
        "from": "h7",
        "to": "h8",
        "promotion": "r",
        "color": "w",
        "captured": false,
        "fenBefore": "8/3k1nBP/8/8/8/pp4P1/5P2/6K1 w - - 1 41",
        "fenAfter": "7R/3k1nB1/8/8/8/pp4P1/5P2/6K1 b - - 0 41"
      },
      {
        "uci": "f7h8",
        "san": "Nxh8",
        "from": "f7",
        "to": "h8",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "7R/3k1nB1/8/8/8/pp4P1/5P2/6K1 b - - 0 41",
        "fenAfter": "7n/3k2B1/8/8/8/pp4P1/5P2/6K1 w - - 0 42"
      }
    ],
    "prevFen": "8/3k2B1/3n3P/8/p7/1p4P1/5P2/6K1 b - - 0 39",
    "themes": [
      "crushing",
      "endgame",
      "long",
      "quietMove"
    ],
    "rating": 1830,
    "classification": {
      "type": "quiet",
      "bestMove": "a3",
      "bestMoveUci": "a4a3",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-O3c7i",
    "sourceId": "O3c7i",
    "sourceKey": "O3c7i",
    "puzzleId": "O3c7i",
    "gameId": "DvQFYNR3",
    "sourceUrl": "https://lichess.org/training/O3c7i",
    "source": "Lichess CC0 · #O3c7i",
    "ply": 1,
    "moveNumber": 39,
    "color": "b",
    "san": "Nh3",
    "uci": "f4h3",
    "answerUci": "f4h3",
    "solution": [
      "f4h3",
      "e8g8",
      "g7g8"
    ],
    "solutionLine": [
      {
        "uci": "f4h3",
        "san": "Nh3",
        "from": "f4",
        "to": "h3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "4Q3/P4pk1/3b2p1/2n4p/2P2n2/8/5r1P/R6K b - - 0 39",
        "fenAfter": "4Q3/P4pk1/3b2p1/2n4p/2P5/7n/5r1P/R6K w - - 1 40"
      },
      {
        "uci": "e8g8",
        "san": "Qg8+",
        "from": "e8",
        "to": "g8",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "4Q3/P4pk1/3b2p1/2n4p/2P5/7n/5r1P/R6K w - - 1 40",
        "fenAfter": "6Q1/P4pk1/3b2p1/2n4p/2P5/7n/5r1P/R6K b - - 2 40"
      },
      {
        "uci": "g7g8",
        "san": "Kxg8",
        "from": "g7",
        "to": "g8",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6Q1/P4pk1/3b2p1/2n4p/2P5/7n/5r1P/R6K b - - 2 40",
        "fenAfter": "6k1/P4p2/3b2p1/2n4p/2P5/7n/5r1P/R6K w - - 0 41"
      }
    ],
    "prevFen": "4Q3/P4pk1/3b2p1/2n4p/2P2n2/8/5r1P/R6K b - - 0 39",
    "themes": [
      "crushing",
      "endgame",
      "quietMove",
      "short"
    ],
    "rating": 1874,
    "classification": {
      "type": "quiet",
      "bestMove": "Nh3",
      "bestMoveUci": "f4h3",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2WCnw",
    "sourceId": "2WCnw",
    "sourceKey": "2WCnw",
    "puzzleId": "2WCnw",
    "gameId": "sPjDAWCZ",
    "sourceUrl": "https://lichess.org/training/2WCnw",
    "source": "Lichess CC0 · #2WCnw",
    "ply": 1,
    "moveNumber": 32,
    "color": "w",
    "san": "Ree7",
    "uci": "e2e7",
    "answerUci": "e2e7",
    "solution": [
      "e2e7",
      "a2g2",
      "h4g2"
    ],
    "solutionLine": [
      {
        "uci": "e2e7",
        "san": "Ree7",
        "from": "e2",
        "to": "e7",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3r2k1/R7/p2p2pp/3b1p2/7N/6PP/r3R1PK/8 w - - 2 32",
        "fenAfter": "3r2k1/R3R3/p2p2pp/3b1p2/7N/6PP/r5PK/8 b - - 3 32"
      },
      {
        "uci": "a2g2",
        "san": "Rxg2+",
        "from": "a2",
        "to": "g2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "3r2k1/R3R3/p2p2pp/3b1p2/7N/6PP/r5PK/8 b - - 3 32",
        "fenAfter": "3r2k1/R3R3/p2p2pp/3b1p2/7N/6PP/6rK/8 w - - 0 33"
      },
      {
        "uci": "h4g2",
        "san": "Nxg2",
        "from": "h4",
        "to": "g2",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "3r2k1/R3R3/p2p2pp/3b1p2/7N/6PP/6rK/8 w - - 0 33",
        "fenAfter": "3r2k1/R3R3/p2p2pp/3b1p2/8/6PP/6NK/8 b - - 0 33"
      }
    ],
    "prevFen": "3r2k1/R7/p2p2pp/3b1p2/7N/6PP/r3R1PK/8 w - - 2 32",
    "themes": [
      "crushing",
      "endgame",
      "quietMove",
      "short"
    ],
    "rating": 1528,
    "classification": {
      "type": "quiet",
      "bestMove": "Ree7",
      "bestMoveUci": "e2e7",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-002mG",
    "sourceId": "002mG",
    "sourceKey": "002mG",
    "puzzleId": "002mG",
    "gameId": "age2hanq",
    "sourceUrl": "https://lichess.org/training/002mG",
    "source": "Lichess CC0 · #002mG",
    "ply": 1,
    "moveNumber": 36,
    "color": "b",
    "san": "Re8",
    "uci": "f8e8",
    "answerUci": "f8e8",
    "solution": [
      "f8e8",
      "c6e8",
      "e5e8"
    ],
    "solutionLine": [
      {
        "uci": "f8e8",
        "san": "Re8",
        "from": "f8",
        "to": "e8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "5r1k/B1p3pp/2Qb1p2/3Pq3/P6P/8/2P2K2/3R1R2 b - - 2 36",
        "fenAfter": "4r2k/B1p3pp/2Qb1p2/3Pq3/P6P/8/2P2K2/3R1R2 w - - 3 37"
      },
      {
        "uci": "c6e8",
        "san": "Qxe8+",
        "from": "c6",
        "to": "e8",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "4r2k/B1p3pp/2Qb1p2/3Pq3/P6P/8/2P2K2/3R1R2 w - - 3 37",
        "fenAfter": "4Q2k/B1p3pp/3b1p2/3Pq3/P6P/8/2P2K2/3R1R2 b - - 0 37"
      },
      {
        "uci": "e5e8",
        "san": "Qxe8",
        "from": "e5",
        "to": "e8",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "4Q2k/B1p3pp/3b1p2/3Pq3/P6P/8/2P2K2/3R1R2 b - - 0 37",
        "fenAfter": "4q2k/B1p3pp/3b1p2/3P4/P6P/8/2P2K2/3R1R2 w - - 0 38"
      }
    ],
    "prevFen": "5r1k/B1p3pp/2Qb1p2/3Pq3/P6P/8/2P2K2/3R1R2 b - - 2 36",
    "themes": [
      "advantage",
      "middlegame",
      "quietMove",
      "short"
    ],
    "rating": 2377,
    "classification": {
      "type": "quiet",
      "bestMove": "Re8",
      "bestMoveUci": "f8e8",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-0VGVn",
    "sourceId": "0VGVn",
    "sourceKey": "0VGVn",
    "puzzleId": "0VGVn",
    "gameId": "8NiRDC7b",
    "sourceUrl": "https://lichess.org/training/0VGVn",
    "source": "Lichess CC0 · #0VGVn",
    "ply": 1,
    "moveNumber": 30,
    "color": "b",
    "san": "f4",
    "uci": "f5f4",
    "answerUci": "f5f4",
    "solution": [
      "f5f4",
      "a5h5",
      "h3h5"
    ],
    "solutionLine": [
      {
        "uci": "f5f4",
        "san": "f4",
        "from": "f5",
        "to": "f4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "4rr1k/1N4b1/p1NP3p/Q4p2/4p1p1/1B5q/PPP2P1P/3R1RK1 b - - 2 30",
        "fenAfter": "4rr1k/1N4b1/p1NP3p/Q7/4ppp1/1B5q/PPP2P1P/3R1RK1 w - - 0 31"
      },
      {
        "uci": "a5h5",
        "san": "Qh5",
        "from": "a5",
        "to": "h5",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "4rr1k/1N4b1/p1NP3p/Q7/4ppp1/1B5q/PPP2P1P/3R1RK1 w - - 0 31",
        "fenAfter": "4rr1k/1N4b1/p1NP3p/7Q/4ppp1/1B5q/PPP2P1P/3R1RK1 b - - 1 31"
      },
      {
        "uci": "h3h5",
        "san": "Qxh5",
        "from": "h3",
        "to": "h5",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "4rr1k/1N4b1/p1NP3p/7Q/4ppp1/1B5q/PPP2P1P/3R1RK1 b - - 1 31",
        "fenAfter": "4rr1k/1N4b1/p1NP3p/7q/4ppp1/1B6/PPP2P1P/3R1RK1 w - - 0 32"
      }
    ],
    "prevFen": "4rr1k/1N4b1/p1NP3p/Q4p2/4p1p1/1B5q/PPP2P1P/3R1RK1 b - - 2 30",
    "themes": [
      "crushing",
      "master",
      "middlegame",
      "quietMove",
      "short"
    ],
    "rating": 2058,
    "classification": {
      "type": "quiet",
      "bestMove": "f4",
      "bestMoveUci": "f5f4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-09R70",
    "sourceId": "09R70",
    "sourceKey": "09R70",
    "puzzleId": "09R70",
    "gameId": "1i6b0Mzs",
    "sourceUrl": "https://lichess.org/training/09R70",
    "source": "Lichess CC0 · #09R70",
    "ply": 1,
    "moveNumber": 54,
    "color": "b",
    "san": "Bb6",
    "uci": "d4b6",
    "answerUci": "d4b6",
    "solution": [
      "d4b6",
      "e2h2",
      "f4g3",
      "h2c2",
      "h4h3"
    ],
    "solutionLine": [
      {
        "uci": "d4b6",
        "san": "Bb6",
        "from": "d4",
        "to": "b6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/P7/1P2p1p1/K2b1k1p/8/4R3/8 b - - 3 54",
        "fenAfter": "8/8/Pb6/1P2p1p1/K4k1p/8/4R3/8 w - - 4 55"
      },
      {
        "uci": "e2h2",
        "san": "Rh2",
        "from": "e2",
        "to": "h2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/Pb6/1P2p1p1/K4k1p/8/4R3/8 w - - 4 55",
        "fenAfter": "8/8/Pb6/1P2p1p1/K4k1p/8/7R/8 b - - 5 55"
      },
      {
        "uci": "f4g3",
        "san": "Kg3",
        "from": "f4",
        "to": "g3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/Pb6/1P2p1p1/K4k1p/8/7R/8 b - - 5 55",
        "fenAfter": "8/8/Pb6/1P2p1p1/K6p/6k1/7R/8 w - - 6 56"
      },
      {
        "uci": "h2c2",
        "san": "Rc2",
        "from": "h2",
        "to": "c2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/Pb6/1P2p1p1/K6p/6k1/7R/8 w - - 6 56",
        "fenAfter": "8/8/Pb6/1P2p1p1/K6p/6k1/2R5/8 b - - 7 56"
      },
      {
        "uci": "h4h3",
        "san": "h3",
        "from": "h4",
        "to": "h3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/Pb6/1P2p1p1/K6p/6k1/2R5/8 b - - 7 56",
        "fenAfter": "8/8/Pb6/1P2p1p1/K7/6kp/2R5/8 w - - 0 57"
      }
    ],
    "prevFen": "8/8/P7/1P2p1p1/K2b1k1p/8/4R3/8 b - - 3 54",
    "themes": [
      "crushing",
      "endgame",
      "long",
      "quietMove"
    ],
    "rating": 2411,
    "classification": {
      "type": "quiet",
      "bestMove": "Bb6",
      "bestMoveUci": "d4b6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-SbQad",
    "sourceId": "SbQad",
    "sourceKey": "SbQad",
    "puzzleId": "SbQad",
    "gameId": "kaGPdt4K",
    "sourceUrl": "https://lichess.org/training/SbQad",
    "source": "Lichess CC0 · #SbQad",
    "ply": 1,
    "moveNumber": 49,
    "color": "b",
    "san": "Nc4",
    "uci": "b2c4",
    "answerUci": "b2c4",
    "solution": [
      "b2c4",
      "e5f4",
      "a5a4",
      "f4c1",
      "a4a3",
      "c1a3",
      "c4a3"
    ],
    "solutionLine": [
      {
        "uci": "b2c4",
        "san": "Nc4",
        "from": "b2",
        "to": "c4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/K1k5/p1p1B3/4P3/2P2P2/1n6/8 b - - 1 49",
        "fenAfter": "8/8/K1k5/p1p1B3/2n1P3/2P2P2/8/8 w - - 2 50"
      },
      {
        "uci": "e5f4",
        "san": "Bf4",
        "from": "e5",
        "to": "f4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/K1k5/p1p1B3/2n1P3/2P2P2/8/8 w - - 2 50",
        "fenAfter": "8/8/K1k5/p1p5/2n1PB2/2P2P2/8/8 b - - 3 50"
      },
      {
        "uci": "a5a4",
        "san": "a4",
        "from": "a5",
        "to": "a4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/K1k5/p1p5/2n1PB2/2P2P2/8/8 b - - 3 50",
        "fenAfter": "8/8/K1k5/2p5/p1n1PB2/2P2P2/8/8 w - - 0 51"
      },
      {
        "uci": "f4c1",
        "san": "Bc1",
        "from": "f4",
        "to": "c1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/K1k5/2p5/p1n1PB2/2P2P2/8/8 w - - 0 51",
        "fenAfter": "8/8/K1k5/2p5/p1n1P3/2P2P2/8/2B5 b - - 1 51"
      },
      {
        "uci": "a4a3",
        "san": "a3",
        "from": "a4",
        "to": "a3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/K1k5/2p5/p1n1P3/2P2P2/8/2B5 b - - 1 51",
        "fenAfter": "8/8/K1k5/2p5/2n1P3/p1P2P2/8/2B5 w - - 0 52"
      },
      {
        "uci": "c1a3",
        "san": "Bxa3",
        "from": "c1",
        "to": "a3",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/8/K1k5/2p5/2n1P3/p1P2P2/8/2B5 w - - 0 52",
        "fenAfter": "8/8/K1k5/2p5/2n1P3/B1P2P2/8/8 b - - 0 52"
      },
      {
        "uci": "c4a3",
        "san": "Nxa3",
        "from": "c4",
        "to": "a3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/8/K1k5/2p5/2n1P3/B1P2P2/8/8 b - - 0 52",
        "fenAfter": "8/8/K1k5/2p5/4P3/n1P2P2/8/8 w - - 0 53"
      }
    ],
    "prevFen": "8/8/K1k5/p1p1B3/4P3/2P2P2/1n6/8 b - - 1 49",
    "themes": [
      "crushing",
      "endgame",
      "quietMove",
      "veryLong"
    ],
    "rating": 2130,
    "classification": {
      "type": "quiet",
      "bestMove": "Nc4",
      "bestMoveUci": "b2c4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-OF09g",
    "sourceId": "OF09g",
    "sourceKey": "OF09g",
    "puzzleId": "OF09g",
    "gameId": "jrXojKqp",
    "sourceUrl": "https://lichess.org/training/OF09g",
    "source": "Lichess CC0 · #OF09g",
    "ply": 1,
    "moveNumber": 55,
    "color": "b",
    "san": "Kc2",
    "uci": "d3c2",
    "answerUci": "d3c2",
    "solution": [
      "d3c2",
      "a2a4",
      "d5d4",
      "e1f2",
      "d4d3"
    ],
    "solutionLine": [
      {
        "uci": "d3c2",
        "san": "Kc2",
        "from": "d3",
        "to": "c2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/8/3p4/8/3k4/P7/4K3 b - - 4 55",
        "fenAfter": "8/8/8/3p4/8/8/P1k5/4K3 w - - 5 56"
      },
      {
        "uci": "a2a4",
        "san": "a4",
        "from": "a2",
        "to": "a4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/8/3p4/8/8/P1k5/4K3 w - - 5 56",
        "fenAfter": "8/8/8/3p4/P7/8/2k5/4K3 b - - 0 56"
      },
      {
        "uci": "d5d4",
        "san": "d4",
        "from": "d5",
        "to": "d4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/8/3p4/P7/8/2k5/4K3 b - - 0 56",
        "fenAfter": "8/8/8/8/P2p4/8/2k5/4K3 w - - 0 57"
      },
      {
        "uci": "e1f2",
        "san": "Kf2",
        "from": "e1",
        "to": "f2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/8/8/P2p4/8/2k5/4K3 w - - 0 57",
        "fenAfter": "8/8/8/8/P2p4/8/2k2K2/8 b - - 1 57"
      },
      {
        "uci": "d4d3",
        "san": "d3",
        "from": "d4",
        "to": "d3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/8/8/P2p4/8/2k2K2/8 b - - 1 57",
        "fenAfter": "8/8/8/8/P7/3p4/2k2K2/8 w - - 0 58"
      }
    ],
    "prevFen": "8/8/8/3p4/8/3k4/P7/4K3 b - - 4 55",
    "themes": [
      "crushing",
      "endgame",
      "long",
      "pawnEndgame",
      "quietMove"
    ],
    "rating": 1510,
    "classification": {
      "type": "quiet",
      "bestMove": "Kc2",
      "bestMoveUci": "d3c2",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-Igsvm",
    "sourceId": "Igsvm",
    "sourceKey": "Igsvm",
    "puzzleId": "Igsvm",
    "gameId": "GLeQncwu",
    "sourceUrl": "https://lichess.org/training/Igsvm",
    "source": "Lichess CC0 · #Igsvm",
    "ply": 1,
    "moveNumber": 39,
    "color": "b",
    "san": "Kd4",
    "uci": "e5d4",
    "answerUci": "e5d4",
    "solution": [
      "e5d4",
      "c3c5",
      "e4d3",
      "c5c2",
      "d3c2"
    ],
    "solutionLine": [
      {
        "uci": "e5d4",
        "san": "Kd4",
        "from": "e5",
        "to": "d4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/6p1/2p5/4k1P1/1P2b2P/2R3K1/2p5/8 b - - 1 39",
        "fenAfter": "8/6p1/2p5/6P1/1P1kb2P/2R3K1/2p5/8 w - - 2 40"
      },
      {
        "uci": "c3c5",
        "san": "Rc5",
        "from": "c3",
        "to": "c5",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/6p1/2p5/6P1/1P1kb2P/2R3K1/2p5/8 w - - 2 40",
        "fenAfter": "8/6p1/2p5/2R3P1/1P1kb2P/6K1/2p5/8 b - - 3 40"
      },
      {
        "uci": "e4d3",
        "san": "Bd3",
        "from": "e4",
        "to": "d3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/6p1/2p5/2R3P1/1P1kb2P/6K1/2p5/8 b - - 3 40",
        "fenAfter": "8/6p1/2p5/2R3P1/1P1k3P/3b2K1/2p5/8 w - - 4 41"
      },
      {
        "uci": "c5c2",
        "san": "Rxc2",
        "from": "c5",
        "to": "c2",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/6p1/2p5/2R3P1/1P1k3P/3b2K1/2p5/8 w - - 4 41",
        "fenAfter": "8/6p1/2p5/6P1/1P1k3P/3b2K1/2R5/8 b - - 0 41"
      },
      {
        "uci": "d3c2",
        "san": "Bxc2",
        "from": "d3",
        "to": "c2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/6p1/2p5/6P1/1P1k3P/3b2K1/2R5/8 b - - 0 41",
        "fenAfter": "8/6p1/2p5/6P1/1P1k3P/6K1/2b5/8 w - - 0 42"
      }
    ],
    "prevFen": "8/6p1/2p5/4k1P1/1P2b2P/2R3K1/2p5/8 b - - 1 39",
    "themes": [
      "crushing",
      "endgame",
      "long",
      "quietMove"
    ],
    "rating": 2250,
    "classification": {
      "type": "quiet",
      "bestMove": "Kd4",
      "bestMoveUci": "e5d4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-7e5Re",
    "sourceId": "7e5Re",
    "sourceKey": "7e5Re",
    "puzzleId": "7e5Re",
    "gameId": "nVgzbwnJ",
    "sourceUrl": "https://lichess.org/training/7e5Re",
    "source": "Lichess CC0 · #7e5Re",
    "ply": 1,
    "moveNumber": 72,
    "color": "b",
    "san": "c5",
    "uci": "c6c5",
    "answerUci": "c6c5",
    "solution": [
      "c6c5",
      "b4c5",
      "b5b4",
      "f3f4",
      "e5f4",
      "g5f4",
      "b4b3"
    ],
    "solutionLine": [
      {
        "uci": "c6c5",
        "san": "c5",
        "from": "c6",
        "to": "c5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/2p1k3/1p2p1K1/1P2P3/5P2/8/8 b - - 7 72",
        "fenAfter": "8/8/4k3/1pp1p1K1/1P2P3/5P2/8/8 w - - 0 73"
      },
      {
        "uci": "b4c5",
        "san": "bxc5",
        "from": "b4",
        "to": "c5",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/8/4k3/1pp1p1K1/1P2P3/5P2/8/8 w - - 0 73",
        "fenAfter": "8/8/4k3/1pP1p1K1/4P3/5P2/8/8 b - - 0 73"
      },
      {
        "uci": "b5b4",
        "san": "b4",
        "from": "b5",
        "to": "b4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/4k3/1pP1p1K1/4P3/5P2/8/8 b - - 0 73",
        "fenAfter": "8/8/4k3/2P1p1K1/1p2P3/5P2/8/8 w - - 0 74"
      },
      {
        "uci": "f3f4",
        "san": "f4",
        "from": "f3",
        "to": "f4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/4k3/2P1p1K1/1p2P3/5P2/8/8 w - - 0 74",
        "fenAfter": "8/8/4k3/2P1p1K1/1p2PP2/8/8/8 b - - 0 74"
      },
      {
        "uci": "e5f4",
        "san": "exf4",
        "from": "e5",
        "to": "f4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/8/4k3/2P1p1K1/1p2PP2/8/8/8 b - - 0 74",
        "fenAfter": "8/8/4k3/2P3K1/1p2Pp2/8/8/8 w - - 0 75"
      },
      {
        "uci": "g5f4",
        "san": "Kxf4",
        "from": "g5",
        "to": "f4",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/8/4k3/2P3K1/1p2Pp2/8/8/8 w - - 0 75",
        "fenAfter": "8/8/4k3/2P5/1p2PK2/8/8/8 b - - 0 75"
      },
      {
        "uci": "b4b3",
        "san": "b3",
        "from": "b4",
        "to": "b3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/4k3/2P5/1p2PK2/8/8/8 b - - 0 75",
        "fenAfter": "8/8/4k3/2P5/4PK2/1p6/8/8 w - - 0 76"
      }
    ],
    "prevFen": "8/8/2p1k3/1p2p1K1/1P2P3/5P2/8/8 b - - 7 72",
    "themes": [
      "crushing",
      "endgame",
      "pawnEndgame",
      "quietMove",
      "veryLong"
    ],
    "rating": 1790,
    "classification": {
      "type": "quiet",
      "bestMove": "c5",
      "bestMoveUci": "c6c5",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-J8B8K",
    "sourceId": "J8B8K",
    "sourceKey": "J8B8K",
    "puzzleId": "J8B8K",
    "gameId": "6KuYyi4g",
    "sourceUrl": "https://lichess.org/training/J8B8K",
    "source": "Lichess CC0 · #J8B8K",
    "ply": 1,
    "moveNumber": 37,
    "color": "w",
    "san": "Ra1",
    "uci": "b1a1",
    "answerUci": "b1a1",
    "solution": [
      "b1a1",
      "c7b7",
      "e4e8"
    ],
    "solutionLine": [
      {
        "uci": "b1a1",
        "san": "Ra1",
        "from": "b1",
        "to": "a1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "1k6/2qr4/1p5p/6p1/4Q3/7P/6P1/1R5K w - - 5 37",
        "fenAfter": "1k6/2qr4/1p5p/6p1/4Q3/7P/6P1/R6K b - - 6 37"
      },
      {
        "uci": "c7b7",
        "san": "Qb7",
        "from": "c7",
        "to": "b7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "1k6/2qr4/1p5p/6p1/4Q3/7P/6P1/R6K b - - 6 37",
        "fenAfter": "1k6/1q1r4/1p5p/6p1/4Q3/7P/6P1/R6K w - - 7 38"
      },
      {
        "uci": "e4e8",
        "san": "Qe8+",
        "from": "e4",
        "to": "e8",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "1k6/1q1r4/1p5p/6p1/4Q3/7P/6P1/R6K w - - 7 38",
        "fenAfter": "1k2Q3/1q1r4/1p5p/6p1/8/7P/6P1/R6K b - - 8 38"
      }
    ],
    "prevFen": "1k6/2qr4/1p5p/6p1/4Q3/7P/6P1/1R5K w - - 5 37",
    "themes": [
      "advantage",
      "endgame",
      "quietMove",
      "short"
    ],
    "rating": 1856,
    "classification": {
      "type": "quiet",
      "bestMove": "Ra1",
      "bestMoveUci": "b1a1",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2X0S9",
    "sourceId": "2X0S9",
    "sourceKey": "2X0S9",
    "puzzleId": "2X0S9",
    "gameId": "G38vs1G9",
    "sourceUrl": "https://lichess.org/training/2X0S9",
    "source": "Lichess CC0 · #2X0S9",
    "ply": 1,
    "moveNumber": 37,
    "color": "b",
    "san": "Kd6",
    "uci": "e6d6",
    "answerUci": "e6d6",
    "solution": [
      "e6d6",
      "f3e3",
      "d6c5",
      "b5b6",
      "a7b6",
      "a5a6",
      "c5c6",
      "e3d4",
      "b6b5",
      "a6a7",
      "c6b7",
      "a7a8q",
      "b7a8"
    ],
    "solutionLine": [
      {
        "uci": "e6d6",
        "san": "Kd6",
        "from": "e6",
        "to": "d6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/p4p2/4k2p/PP1p3P/5P2/5K2/8/8 b - - 0 37",
        "fenAfter": "8/p4p2/3k3p/PP1p3P/5P2/5K2/8/8 w - - 1 38"
      },
      {
        "uci": "f3e3",
        "san": "Ke3",
        "from": "f3",
        "to": "e3",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/p4p2/3k3p/PP1p3P/5P2/5K2/8/8 w - - 1 38",
        "fenAfter": "8/p4p2/3k3p/PP1p3P/5P2/4K3/8/8 b - - 2 38"
      },
      {
        "uci": "d6c5",
        "san": "Kc5",
        "from": "d6",
        "to": "c5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/p4p2/3k3p/PP1p3P/5P2/4K3/8/8 b - - 2 38",
        "fenAfter": "8/p4p2/7p/PPkp3P/5P2/4K3/8/8 w - - 3 39"
      },
      {
        "uci": "b5b6",
        "san": "b6",
        "from": "b5",
        "to": "b6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/p4p2/7p/PPkp3P/5P2/4K3/8/8 w - - 3 39",
        "fenAfter": "8/p4p2/1P5p/P1kp3P/5P2/4K3/8/8 b - - 0 39"
      },
      {
        "uci": "a7b6",
        "san": "axb6",
        "from": "a7",
        "to": "b6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/p4p2/1P5p/P1kp3P/5P2/4K3/8/8 b - - 0 39",
        "fenAfter": "8/5p2/1p5p/P1kp3P/5P2/4K3/8/8 w - - 0 40"
      },
      {
        "uci": "a5a6",
        "san": "a6",
        "from": "a5",
        "to": "a6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/5p2/1p5p/P1kp3P/5P2/4K3/8/8 w - - 0 40",
        "fenAfter": "8/5p2/Pp5p/2kp3P/5P2/4K3/8/8 b - - 0 40"
      },
      {
        "uci": "c5c6",
        "san": "Kc6",
        "from": "c5",
        "to": "c6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/5p2/Pp5p/2kp3P/5P2/4K3/8/8 b - - 0 40",
        "fenAfter": "8/5p2/Ppk4p/3p3P/5P2/4K3/8/8 w - - 1 41"
      },
      {
        "uci": "e3d4",
        "san": "Kd4",
        "from": "e3",
        "to": "d4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/5p2/Ppk4p/3p3P/5P2/4K3/8/8 w - - 1 41",
        "fenAfter": "8/5p2/Ppk4p/3p3P/3K1P2/8/8/8 b - - 2 41"
      },
      {
        "uci": "b6b5",
        "san": "b5",
        "from": "b6",
        "to": "b5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/5p2/Ppk4p/3p3P/3K1P2/8/8/8 b - - 2 41",
        "fenAfter": "8/5p2/P1k4p/1p1p3P/3K1P2/8/8/8 w - - 0 42"
      },
      {
        "uci": "a6a7",
        "san": "a7",
        "from": "a6",
        "to": "a7",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/5p2/P1k4p/1p1p3P/3K1P2/8/8/8 w - - 0 42",
        "fenAfter": "8/P4p2/2k4p/1p1p3P/3K1P2/8/8/8 b - - 0 42"
      },
      {
        "uci": "c6b7",
        "san": "Kb7",
        "from": "c6",
        "to": "b7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/P4p2/2k4p/1p1p3P/3K1P2/8/8/8 b - - 0 42",
        "fenAfter": "8/Pk3p2/7p/1p1p3P/3K1P2/8/8/8 w - - 1 43"
      },
      {
        "uci": "a7a8q",
        "san": "a8=Q+",
        "from": "a7",
        "to": "a8",
        "promotion": "q",
        "color": "w",
        "captured": false,
        "fenBefore": "8/Pk3p2/7p/1p1p3P/3K1P2/8/8/8 w - - 1 43",
        "fenAfter": "Q7/1k3p2/7p/1p1p3P/3K1P2/8/8/8 b - - 0 43"
      },
      {
        "uci": "b7a8",
        "san": "Kxa8",
        "from": "b7",
        "to": "a8",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "Q7/1k3p2/7p/1p1p3P/3K1P2/8/8/8 b - - 0 43",
        "fenAfter": "k7/5p2/7p/1p1p3P/3K1P2/8/8/8 w - - 0 44"
      }
    ],
    "prevFen": "8/p4p2/4k2p/PP1p3P/5P2/5K2/8/8 b - - 0 37",
    "themes": [
      "crushing",
      "endgame",
      "pawnEndgame",
      "quietMove",
      "veryLong"
    ],
    "rating": 1877,
    "classification": {
      "type": "quiet",
      "bestMove": "Kd6",
      "bestMoveUci": "e6d6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-JGMz2",
    "sourceId": "JGMz2",
    "sourceKey": "JGMz2",
    "puzzleId": "JGMz2",
    "gameId": "qWDilYA2",
    "sourceUrl": "https://lichess.org/training/JGMz2",
    "source": "Lichess CC0 · #JGMz2",
    "ply": 1,
    "moveNumber": 38,
    "color": "b",
    "san": "a4",
    "uci": "a5a4",
    "answerUci": "a5a4",
    "solution": [
      "a5a4",
      "f6f7",
      "e8f7"
    ],
    "solutionLine": [
      {
        "uci": "a5a4",
        "san": "a4",
        "from": "a5",
        "to": "a4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "4b3/1p6/2k2P2/p5N1/8/6P1/5K1P/8 b - - 1 38",
        "fenAfter": "4b3/1p6/2k2P2/6N1/p7/6P1/5K1P/8 w - - 0 39"
      },
      {
        "uci": "f6f7",
        "san": "f7",
        "from": "f6",
        "to": "f7",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "4b3/1p6/2k2P2/6N1/p7/6P1/5K1P/8 w - - 0 39",
        "fenAfter": "4b3/1p3P2/2k5/6N1/p7/6P1/5K1P/8 b - - 0 39"
      },
      {
        "uci": "e8f7",
        "san": "Bxf7",
        "from": "e8",
        "to": "f7",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "4b3/1p3P2/2k5/6N1/p7/6P1/5K1P/8 b - - 0 39",
        "fenAfter": "8/1p3b2/2k5/6N1/p7/6P1/5K1P/8 w - - 0 40"
      }
    ],
    "prevFen": "4b3/1p6/2k2P2/p5N1/8/6P1/5K1P/8 b - - 1 38",
    "themes": [
      "advantage",
      "endgame",
      "quietMove",
      "short"
    ],
    "rating": 1199,
    "classification": {
      "type": "quiet",
      "bestMove": "a4",
      "bestMoveUci": "a5a4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-CONRv",
    "sourceId": "CONRv",
    "sourceKey": "CONRv",
    "puzzleId": "CONRv",
    "gameId": "384U2D1o",
    "sourceUrl": "https://lichess.org/training/CONRv",
    "source": "Lichess CC0 · #CONRv",
    "ply": 1,
    "moveNumber": 54,
    "color": "b",
    "san": "Kd3",
    "uci": "d4d3",
    "answerUci": "d4d3",
    "solution": [
      "d4d3",
      "f4f5",
      "f8g7",
      "f5e6",
      "g7e5"
    ],
    "solutionLine": [
      {
        "uci": "d4d3",
        "san": "Kd3",
        "from": "d4",
        "to": "d3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "5b2/8/3p3p/3P3B/3k1K1P/4p1P1/8/8 b - - 3 54",
        "fenAfter": "5b2/8/3p3p/3P3B/5K1P/3kp1P1/8/8 w - - 4 55"
      },
      {
        "uci": "f4f5",
        "san": "Kf5",
        "from": "f4",
        "to": "f5",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "5b2/8/3p3p/3P3B/5K1P/3kp1P1/8/8 w - - 4 55",
        "fenAfter": "5b2/8/3p3p/3P1K1B/7P/3kp1P1/8/8 b - - 5 55"
      },
      {
        "uci": "f8g7",
        "san": "Bg7",
        "from": "f8",
        "to": "g7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "5b2/8/3p3p/3P1K1B/7P/3kp1P1/8/8 b - - 5 55",
        "fenAfter": "8/6b1/3p3p/3P1K1B/7P/3kp1P1/8/8 w - - 6 56"
      },
      {
        "uci": "f5e6",
        "san": "Ke6",
        "from": "f5",
        "to": "e6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/6b1/3p3p/3P1K1B/7P/3kp1P1/8/8 w - - 6 56",
        "fenAfter": "8/6b1/3pK2p/3P3B/7P/3kp1P1/8/8 b - - 7 56"
      },
      {
        "uci": "g7e5",
        "san": "Be5",
        "from": "g7",
        "to": "e5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/6b1/3pK2p/3P3B/7P/3kp1P1/8/8 b - - 7 56",
        "fenAfter": "8/8/3pK2p/3Pb2B/7P/3kp1P1/8/8 w - - 8 57"
      }
    ],
    "prevFen": "5b2/8/3p3p/3P3B/3k1K1P/4p1P1/8/8 b - - 3 54",
    "themes": [
      "bishopEndgame",
      "crushing",
      "endgame",
      "long",
      "quietMove"
    ],
    "rating": 2666,
    "classification": {
      "type": "quiet",
      "bestMove": "Kd3",
      "bestMoveUci": "d4d3",
      "winDrop": 0
    }
  }
]);

export const INTUITION_STORM_POOL = Object.freeze([
  {
    "puzzleKey": "lichess-cc0-f7e3M",
    "sourceId": "f7e3M",
    "sourceKey": "f7e3M",
    "puzzleId": "f7e3M",
    "gameId": "9R577tLd",
    "sourceUrl": "https://lichess.org/training/f7e3M",
    "source": "Lichess CC0 · #f7e3M",
    "ply": 1,
    "moveNumber": 52,
    "color": "w",
    "san": "Rd8+",
    "uci": "d2d8",
    "answerUci": "d2d8",
    "solution": [
      "d2d8",
      "g8g7",
      "e3c1"
    ],
    "solutionLine": [
      {
        "uci": "d2d8",
        "san": "Rd8+",
        "from": "d2",
        "to": "d8",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "6k1/5p1p/6p1/4q3/4P3/2P1Q2P/3R2K1/2r5 w - - 3 52",
        "fenAfter": "3R2k1/5p1p/6p1/4q3/4P3/2P1Q2P/6K1/2r5 b - - 4 52"
      },
      {
        "uci": "g8g7",
        "san": "Kg7",
        "from": "g8",
        "to": "g7",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3R2k1/5p1p/6p1/4q3/4P3/2P1Q2P/6K1/2r5 b - - 4 52",
        "fenAfter": "3R4/5pkp/6p1/4q3/4P3/2P1Q2P/6K1/2r5 w - - 5 53"
      },
      {
        "uci": "e3c1",
        "san": "Qxc1",
        "from": "e3",
        "to": "c1",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "3R4/5pkp/6p1/4q3/4P3/2P1Q2P/6K1/2r5 w - - 5 53",
        "fenAfter": "3R4/5pkp/6p1/4q3/4P3/2P4P/6K1/2Q5 b - - 0 53"
      }
    ],
    "prevFen": "6k1/5p1p/6p1/4q3/4P3/2P1Q2P/3R2K1/2r5 w - - 3 52",
    "themes": [
      "advantage",
      "discoveredAttack",
      "endgame",
      "short"
    ],
    "rating": 1187,
    "classification": {
      "type": "tactic",
      "bestMove": "Rd8+",
      "bestMoveUci": "d2d8",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-3Mgjs",
    "sourceId": "3Mgjs",
    "sourceKey": "3Mgjs",
    "puzzleId": "3Mgjs",
    "gameId": "4n69l9To",
    "sourceUrl": "https://lichess.org/training/3Mgjs",
    "source": "Lichess CC0 · #3Mgjs",
    "ply": 1,
    "moveNumber": 52,
    "color": "b",
    "san": "Rxc4+",
    "uci": "c2c4",
    "answerUci": "c2c4",
    "solution": [
      "c2c4",
      "g4g3",
      "c4c3",
      "g3h2",
      "c3a3"
    ],
    "solutionLine": [
      {
        "uci": "c2c4",
        "san": "Rxc4+",
        "from": "c2",
        "to": "c4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/1b6/3P1k2/1P3P2/2P3K1/B6P/p1r5/R7 b - - 0 52",
        "fenAfter": "8/1b6/3P1k2/1P3P2/2r3K1/B6P/p7/R7 w - - 0 53"
      },
      {
        "uci": "g4g3",
        "san": "Kg3",
        "from": "g4",
        "to": "g3",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/1b6/3P1k2/1P3P2/2r3K1/B6P/p7/R7 w - - 0 53",
        "fenAfter": "8/1b6/3P1k2/1P3P2/2r5/B5KP/p7/R7 b - - 1 53"
      },
      {
        "uci": "c4c3",
        "san": "Rc3+",
        "from": "c4",
        "to": "c3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/1b6/3P1k2/1P3P2/2r5/B5KP/p7/R7 b - - 1 53",
        "fenAfter": "8/1b6/3P1k2/1P3P2/8/B1r3KP/p7/R7 w - - 2 54"
      },
      {
        "uci": "g3h2",
        "san": "Kh2",
        "from": "g3",
        "to": "h2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/1b6/3P1k2/1P3P2/8/B1r3KP/p7/R7 w - - 2 54",
        "fenAfter": "8/1b6/3P1k2/1P3P2/8/B1r4P/p6K/R7 b - - 3 54"
      },
      {
        "uci": "c3a3",
        "san": "Rxa3",
        "from": "c3",
        "to": "a3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/1b6/3P1k2/1P3P2/8/B1r4P/p6K/R7 b - - 3 54",
        "fenAfter": "8/1b6/3P1k2/1P3P2/8/r6P/p6K/R7 w - - 0 55"
      }
    ],
    "prevFen": "8/1b6/3P1k2/1P3P2/2P3K1/B6P/p1r5/R7 b - - 0 52",
    "themes": [
      "advantage",
      "endgame",
      "fork",
      "long"
    ],
    "rating": 1905,
    "classification": {
      "type": "tactic",
      "bestMove": "Rxc4+",
      "bestMoveUci": "c2c4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2WEKO",
    "sourceId": "2WEKO",
    "sourceKey": "2WEKO",
    "puzzleId": "2WEKO",
    "gameId": "SzRbteVe",
    "sourceUrl": "https://lichess.org/training/2WEKO",
    "source": "Lichess CC0 · #2WEKO",
    "ply": 1,
    "moveNumber": 47,
    "color": "b",
    "san": "Bc1",
    "uci": "e3c1",
    "answerUci": "e3c1",
    "solution": [
      "e3c1",
      "e5b8",
      "b2b8"
    ],
    "solutionLine": [
      {
        "uci": "e3c1",
        "san": "Bc1",
        "from": "e3",
        "to": "c1",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "1r4k1/p4p1p/8/4Q3/8/K1P1bBP1/Pr5P/8 b - - 3 47",
        "fenAfter": "1r4k1/p4p1p/8/4Q3/8/K1P2BP1/Pr5P/2b5 w - - 4 48"
      },
      {
        "uci": "e5b8",
        "san": "Qxb8+",
        "from": "e5",
        "to": "b8",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "1r4k1/p4p1p/8/4Q3/8/K1P2BP1/Pr5P/2b5 w - - 4 48",
        "fenAfter": "1Q4k1/p4p1p/8/8/8/K1P2BP1/Pr5P/2b5 b - - 0 48"
      },
      {
        "uci": "b2b8",
        "san": "Rxb8+",
        "from": "b2",
        "to": "b8",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "1Q4k1/p4p1p/8/8/8/K1P2BP1/Pr5P/2b5 b - - 0 48",
        "fenAfter": "1r4k1/p4p1p/8/8/8/K1P2BP1/P6P/2b5 w - - 0 49"
      }
    ],
    "prevFen": "1r4k1/p4p1p/8/4Q3/8/K1P1bBP1/Pr5P/8 b - - 3 47",
    "themes": [
      "advantage",
      "discoveredAttack",
      "discoveredCheck",
      "endgame",
      "quietMove",
      "short"
    ],
    "rating": 1556,
    "classification": {
      "type": "tactic",
      "bestMove": "Bc1",
      "bestMoveUci": "e3c1",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2WE6S",
    "sourceId": "2WE6S",
    "sourceKey": "2WE6S",
    "puzzleId": "2WE6S",
    "gameId": "1SJWLrFe",
    "sourceUrl": "https://lichess.org/training/2WE6S",
    "source": "Lichess CC0 · #2WE6S",
    "ply": 1,
    "moveNumber": 25,
    "color": "w",
    "san": "Qxc8+",
    "uci": "c7c8",
    "answerUci": "c7c8",
    "solution": [
      "c7c8",
      "e6c8",
      "e1e8"
    ],
    "solutionLine": [
      {
        "uci": "c7c8",
        "san": "Qxc8+",
        "from": "c7",
        "to": "c8",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "2r3k1/p1Q2ppp/1p2b3/8/1P6/P5Pq/2P2P1P/4R1K1 w - - 3 25",
        "fenAfter": "2Q3k1/p4ppp/1p2b3/8/1P6/P5Pq/2P2P1P/4R1K1 b - - 0 25"
      },
      {
        "uci": "e6c8",
        "san": "Bxc8",
        "from": "e6",
        "to": "c8",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "2Q3k1/p4ppp/1p2b3/8/1P6/P5Pq/2P2P1P/4R1K1 b - - 0 25",
        "fenAfter": "2b3k1/p4ppp/1p6/8/1P6/P5Pq/2P2P1P/4R1K1 w - - 0 26"
      },
      {
        "uci": "e1e8",
        "san": "Re8#",
        "from": "e1",
        "to": "e8",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "2b3k1/p4ppp/1p6/8/1P6/P5Pq/2P2P1P/4R1K1 w - - 0 26",
        "fenAfter": "2b1R1k1/p4ppp/1p6/8/1P6/P5Pq/2P2P1P/6K1 b - - 1 26"
      }
    ],
    "prevFen": "2r3k1/p1Q2ppp/1p2b3/8/1P6/P5Pq/2P2P1P/4R1K1 w - - 3 25",
    "themes": [
      "backRankMate",
      "endgame",
      "mate",
      "mateIn2",
      "sacrifice",
      "short"
    ],
    "rating": 909,
    "classification": {
      "type": "tactic",
      "bestMove": "Qxc8+",
      "bestMoveUci": "c7c8",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-0VHwG",
    "sourceId": "0VHwG",
    "sourceKey": "0VHwG",
    "puzzleId": "0VHwG",
    "gameId": "erHx7l2H",
    "sourceUrl": "https://lichess.org/training/0VHwG",
    "source": "Lichess CC0 · #0VHwG",
    "ply": 1,
    "moveNumber": 33,
    "color": "b",
    "san": "d3+",
    "uci": "d4d3",
    "answerUci": "d4d3",
    "solution": [
      "d4d3",
      "e4e3",
      "b6e3",
      "e1e3",
      "d3d2",
      "c1d1",
      "c3e3"
    ],
    "solutionLine": [
      {
        "uci": "d4d3",
        "san": "d3+",
        "from": "d4",
        "to": "d3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6k1/5pbp/1q4p1/p3P3/Pp1pQP2/1Pr3P1/2P4P/2R1R1K1 b - - 4 33",
        "fenAfter": "6k1/5pbp/1q4p1/p3P3/Pp2QP2/1Prp2P1/2P4P/2R1R1K1 w - - 0 34"
      },
      {
        "uci": "e4e3",
        "san": "Qe3",
        "from": "e4",
        "to": "e3",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "6k1/5pbp/1q4p1/p3P3/Pp2QP2/1Prp2P1/2P4P/2R1R1K1 w - - 0 34",
        "fenAfter": "6k1/5pbp/1q4p1/p3P3/Pp3P2/1PrpQ1P1/2P4P/2R1R1K1 b - - 1 34"
      },
      {
        "uci": "b6e3",
        "san": "Qxe3+",
        "from": "b6",
        "to": "e3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6k1/5pbp/1q4p1/p3P3/Pp3P2/1PrpQ1P1/2P4P/2R1R1K1 b - - 1 34",
        "fenAfter": "6k1/5pbp/6p1/p3P3/Pp3P2/1Prpq1P1/2P4P/2R1R1K1 w - - 0 35"
      },
      {
        "uci": "e1e3",
        "san": "Rxe3",
        "from": "e1",
        "to": "e3",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "6k1/5pbp/6p1/p3P3/Pp3P2/1Prpq1P1/2P4P/2R1R1K1 w - - 0 35",
        "fenAfter": "6k1/5pbp/6p1/p3P3/Pp3P2/1PrpR1P1/2P4P/2R3K1 b - - 0 35"
      },
      {
        "uci": "d3d2",
        "san": "d2",
        "from": "d3",
        "to": "d2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6k1/5pbp/6p1/p3P3/Pp3P2/1PrpR1P1/2P4P/2R3K1 b - - 0 35",
        "fenAfter": "6k1/5pbp/6p1/p3P3/Pp3P2/1Pr1R1P1/2Pp3P/2R3K1 w - - 0 36"
      },
      {
        "uci": "c1d1",
        "san": "Rd1",
        "from": "c1",
        "to": "d1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "6k1/5pbp/6p1/p3P3/Pp3P2/1Pr1R1P1/2Pp3P/2R3K1 w - - 0 36",
        "fenAfter": "6k1/5pbp/6p1/p3P3/Pp3P2/1Pr1R1P1/2Pp3P/3R2K1 b - - 1 36"
      },
      {
        "uci": "c3e3",
        "san": "Rxe3",
        "from": "c3",
        "to": "e3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6k1/5pbp/6p1/p3P3/Pp3P2/1Pr1R1P1/2Pp3P/3R2K1 b - - 1 36",
        "fenAfter": "6k1/5pbp/6p1/p3P3/Pp3P2/1P2r1P1/2Pp3P/3R2K1 w - - 0 37"
      }
    ],
    "prevFen": "6k1/5pbp/1q4p1/p3P3/Pp1pQP2/1Pr3P1/2P4P/2R1R1K1 b - - 4 33",
    "themes": [
      "advancedPawn",
      "advantage",
      "discoveredAttack",
      "discoveredCheck",
      "endgame",
      "kingsideAttack",
      "veryLong"
    ],
    "rating": 1497,
    "classification": {
      "type": "tactic",
      "bestMove": "d3+",
      "bestMoveUci": "d4d3",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-5SPCp",
    "sourceId": "5SPCp",
    "sourceKey": "5SPCp",
    "puzzleId": "5SPCp",
    "gameId": "f6bvDGbb",
    "sourceUrl": "https://lichess.org/training/5SPCp",
    "source": "Lichess CC0 · #5SPCp",
    "ply": 1,
    "moveNumber": 46,
    "color": "b",
    "san": "Re8",
    "uci": "c8e8",
    "answerUci": "c8e8",
    "solution": [
      "c8e8",
      "g2f3",
      "e8e7",
      "d5e7",
      "c4c3"
    ],
    "solutionLine": [
      {
        "uci": "c8e8",
        "san": "Re8",
        "from": "c8",
        "to": "e8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "2r5/1k2P3/1P6/3N4/2p5/1p4P1/1P4K1/8 b - - 0 46",
        "fenAfter": "4r3/1k2P3/1P6/3N4/2p5/1p4P1/1P4K1/8 w - - 1 47"
      },
      {
        "uci": "g2f3",
        "san": "Kf3",
        "from": "g2",
        "to": "f3",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "4r3/1k2P3/1P6/3N4/2p5/1p4P1/1P4K1/8 w - - 1 47",
        "fenAfter": "4r3/1k2P3/1P6/3N4/2p5/1p3KP1/1P6/8 b - - 2 47"
      },
      {
        "uci": "e8e7",
        "san": "Rxe7",
        "from": "e8",
        "to": "e7",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "4r3/1k2P3/1P6/3N4/2p5/1p3KP1/1P6/8 b - - 2 47",
        "fenAfter": "8/1k2r3/1P6/3N4/2p5/1p3KP1/1P6/8 w - - 0 48"
      },
      {
        "uci": "d5e7",
        "san": "Nxe7",
        "from": "d5",
        "to": "e7",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/1k2r3/1P6/3N4/2p5/1p3KP1/1P6/8 w - - 0 48",
        "fenAfter": "8/1k2N3/1P6/8/2p5/1p3KP1/1P6/8 b - - 0 48"
      },
      {
        "uci": "c4c3",
        "san": "c3",
        "from": "c4",
        "to": "c3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/1k2N3/1P6/8/2p5/1p3KP1/1P6/8 b - - 0 48",
        "fenAfter": "8/1k2N3/1P6/8/8/1pp2KP1/1P6/8 w - - 0 49"
      }
    ],
    "prevFen": "2r5/1k2P3/1P6/3N4/2p5/1p4P1/1P4K1/8 b - - 0 46",
    "themes": [
      "crushing",
      "endgame",
      "long",
      "sacrifice"
    ],
    "rating": 2451,
    "classification": {
      "type": "tactic",
      "bestMove": "Re8",
      "bestMoveUci": "c8e8",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-4v4K8",
    "sourceId": "4v4K8",
    "sourceKey": "4v4K8",
    "puzzleId": "4v4K8",
    "gameId": "BEbuvs9y",
    "sourceUrl": "https://lichess.org/training/4v4K8",
    "source": "Lichess CC0 · #4v4K8",
    "ply": 1,
    "moveNumber": 43,
    "color": "b",
    "san": "Bd4+",
    "uci": "g7d4",
    "answerUci": "g7d4",
    "solution": [
      "g7d4",
      "g1g2",
      "d4a7"
    ],
    "solutionLine": [
      {
        "uci": "g7d4",
        "san": "Bd4+",
        "from": "g7",
        "to": "d4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3n4/R5b1/2k4p/8/1P3P2/P6P/8/6K1 b - - 3 43",
        "fenAfter": "3n4/R7/2k4p/8/1P1b1P2/P6P/8/6K1 w - - 4 44"
      },
      {
        "uci": "g1g2",
        "san": "Kg2",
        "from": "g1",
        "to": "g2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3n4/R7/2k4p/8/1P1b1P2/P6P/8/6K1 w - - 4 44",
        "fenAfter": "3n4/R7/2k4p/8/1P1b1P2/P6P/6K1/8 b - - 5 44"
      },
      {
        "uci": "d4a7",
        "san": "Bxa7",
        "from": "d4",
        "to": "a7",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "3n4/R7/2k4p/8/1P1b1P2/P6P/6K1/8 b - - 5 44",
        "fenAfter": "3n4/b7/2k4p/8/1P3P2/P6P/6K1/8 w - - 0 45"
      }
    ],
    "prevFen": "3n4/R5b1/2k4p/8/1P3P2/P6P/8/6K1 b - - 3 43",
    "themes": [
      "advantage",
      "endgame",
      "fork",
      "short"
    ],
    "rating": 745,
    "classification": {
      "type": "tactic",
      "bestMove": "Bd4+",
      "bestMoveUci": "g7d4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-50W4S",
    "sourceId": "50W4S",
    "sourceKey": "50W4S",
    "puzzleId": "50W4S",
    "gameId": "EExfdJCO",
    "sourceUrl": "https://lichess.org/training/50W4S",
    "source": "Lichess CC0 · #50W4S",
    "ply": 1,
    "moveNumber": 46,
    "color": "b",
    "san": "Bd6+",
    "uci": "a3d6",
    "answerUci": "a3d6",
    "solution": [
      "a3d6",
      "h2g1",
      "d6c7"
    ],
    "solutionLine": [
      {
        "uci": "a3d6",
        "san": "Bd6+",
        "from": "a3",
        "to": "d6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6k1/2R4p/6p1/3P1n2/4p1B1/b6P/7K/8 b - - 3 46",
        "fenAfter": "6k1/2R4p/3b2p1/3P1n2/4p1B1/7P/7K/8 w - - 4 47"
      },
      {
        "uci": "h2g1",
        "san": "Kg1",
        "from": "h2",
        "to": "g1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "6k1/2R4p/3b2p1/3P1n2/4p1B1/7P/7K/8 w - - 4 47",
        "fenAfter": "6k1/2R4p/3b2p1/3P1n2/4p1B1/7P/8/6K1 b - - 5 47"
      },
      {
        "uci": "d6c7",
        "san": "Bxc7",
        "from": "d6",
        "to": "c7",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6k1/2R4p/3b2p1/3P1n2/4p1B1/7P/8/6K1 b - - 5 47",
        "fenAfter": "6k1/2b4p/6p1/3P1n2/4p1B1/7P/8/6K1 w - - 0 48"
      }
    ],
    "prevFen": "6k1/2R4p/6p1/3P1n2/4p1B1/b6P/7K/8 b - - 3 46",
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "short"
    ],
    "rating": 1021,
    "classification": {
      "type": "tactic",
      "bestMove": "Bd6+",
      "bestMoveUci": "a3d6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-0VGtZ",
    "sourceId": "0VGtZ",
    "sourceKey": "0VGtZ",
    "puzzleId": "0VGtZ",
    "gameId": "0Jpgkcw4",
    "sourceUrl": "https://lichess.org/training/0VGtZ",
    "source": "Lichess CC0 · #0VGtZ",
    "ply": 1,
    "moveNumber": 27,
    "color": "w",
    "san": "Bxg7",
    "uci": "b2g7",
    "answerUci": "b2g7",
    "solution": [
      "b2g7",
      "f7g7",
      "g6e6",
      "g8h8",
      "e6c4"
    ],
    "solutionLine": [
      {
        "uci": "b2g7",
        "san": "Bxg7",
        "from": "b2",
        "to": "g7",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "3q2k1/1p3rp1/pb1p2Q1/8/1Pr5/8/1B3PPP/R4RK1 w - - 1 27",
        "fenAfter": "3q2k1/1p3rB1/pb1p2Q1/8/1Pr5/8/5PPP/R4RK1 b - - 0 27"
      },
      {
        "uci": "f7g7",
        "san": "Rxg7",
        "from": "f7",
        "to": "g7",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "3q2k1/1p3rB1/pb1p2Q1/8/1Pr5/8/5PPP/R4RK1 b - - 0 27",
        "fenAfter": "3q2k1/1p4r1/pb1p2Q1/8/1Pr5/8/5PPP/R4RK1 w - - 0 28"
      },
      {
        "uci": "g6e6",
        "san": "Qe6+",
        "from": "g6",
        "to": "e6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3q2k1/1p4r1/pb1p2Q1/8/1Pr5/8/5PPP/R4RK1 w - - 0 28",
        "fenAfter": "3q2k1/1p4r1/pb1pQ3/8/1Pr5/8/5PPP/R4RK1 b - - 1 28"
      },
      {
        "uci": "g8h8",
        "san": "Kh8",
        "from": "g8",
        "to": "h8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "3q2k1/1p4r1/pb1pQ3/8/1Pr5/8/5PPP/R4RK1 b - - 1 28",
        "fenAfter": "3q3k/1p4r1/pb1pQ3/8/1Pr5/8/5PPP/R4RK1 w - - 2 29"
      },
      {
        "uci": "e6c4",
        "san": "Qxc4",
        "from": "e6",
        "to": "c4",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "3q3k/1p4r1/pb1pQ3/8/1Pr5/8/5PPP/R4RK1 w - - 2 29",
        "fenAfter": "3q3k/1p4r1/pb1p4/8/1PQ5/8/5PPP/R4RK1 b - - 0 29"
      }
    ],
    "prevFen": "3q2k1/1p3rp1/pb1p2Q1/8/1Pr5/8/1B3PPP/R4RK1 w - - 1 27",
    "themes": [
      "advantage",
      "fork",
      "long",
      "middlegame",
      "sacrifice"
    ],
    "rating": 1824,
    "classification": {
      "type": "tactic",
      "bestMove": "Bxg7",
      "bestMoveUci": "b2g7",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-7U73M",
    "sourceId": "7U73M",
    "sourceKey": "7U73M",
    "puzzleId": "7U73M",
    "gameId": "fjsbsJdi",
    "sourceUrl": "https://lichess.org/training/7U73M",
    "source": "Lichess CC0 · #7U73M",
    "ply": 1,
    "moveNumber": 36,
    "color": "w",
    "san": "Qxa5+",
    "uci": "d5a5",
    "answerUci": "d5a5",
    "solution": [
      "d5a5",
      "a8b8",
      "d4c6",
      "b7c6",
      "d1d8",
      "c8d8",
      "a5d8"
    ],
    "solutionLine": [
      {
        "uci": "d5a5",
        "san": "Qxa5+",
        "from": "d5",
        "to": "a5",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "k1rr4/1p6/8/p2Q2P1/3N4/1P2q3/P5P1/1K1R4 w - - 1 36",
        "fenAfter": "k1rr4/1p6/8/Q5P1/3N4/1P2q3/P5P1/1K1R4 b - - 0 36"
      },
      {
        "uci": "a8b8",
        "san": "Kb8",
        "from": "a8",
        "to": "b8",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "k1rr4/1p6/8/Q5P1/3N4/1P2q3/P5P1/1K1R4 b - - 0 36",
        "fenAfter": "1krr4/1p6/8/Q5P1/3N4/1P2q3/P5P1/1K1R4 w - - 1 37"
      },
      {
        "uci": "d4c6",
        "san": "Nc6+",
        "from": "d4",
        "to": "c6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "1krr4/1p6/8/Q5P1/3N4/1P2q3/P5P1/1K1R4 w - - 1 37",
        "fenAfter": "1krr4/1p6/2N5/Q5P1/8/1P2q3/P5P1/1K1R4 b - - 2 37"
      },
      {
        "uci": "b7c6",
        "san": "bxc6",
        "from": "b7",
        "to": "c6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "1krr4/1p6/2N5/Q5P1/8/1P2q3/P5P1/1K1R4 b - - 2 37",
        "fenAfter": "1krr4/8/2p5/Q5P1/8/1P2q3/P5P1/1K1R4 w - - 0 38"
      },
      {
        "uci": "d1d8",
        "san": "Rxd8",
        "from": "d1",
        "to": "d8",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "1krr4/8/2p5/Q5P1/8/1P2q3/P5P1/1K1R4 w - - 0 38",
        "fenAfter": "1krR4/8/2p5/Q5P1/8/1P2q3/P5P1/1K6 b - - 0 38"
      },
      {
        "uci": "c8d8",
        "san": "Rxd8",
        "from": "c8",
        "to": "d8",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "1krR4/8/2p5/Q5P1/8/1P2q3/P5P1/1K6 b - - 0 38",
        "fenAfter": "1k1r4/8/2p5/Q5P1/8/1P2q3/P5P1/1K6 w - - 0 39"
      },
      {
        "uci": "a5d8",
        "san": "Qxd8+",
        "from": "a5",
        "to": "d8",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "1k1r4/8/2p5/Q5P1/8/1P2q3/P5P1/1K6 w - - 0 39",
        "fenAfter": "1k1Q4/8/2p5/6P1/8/1P2q3/P5P1/1K6 b - - 0 39"
      }
    ],
    "prevFen": "k1rr4/1p6/8/p2Q2P1/3N4/1P2q3/P5P1/1K1R4 w - - 1 36",
    "themes": [
      "crushing",
      "discoveredAttack",
      "endgame",
      "veryLong"
    ],
    "rating": 1608,
    "classification": {
      "type": "tactic",
      "bestMove": "Qxa5+",
      "bestMoveUci": "d5a5",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-7H2IS",
    "sourceId": "7H2IS",
    "sourceKey": "7H2IS",
    "puzzleId": "7H2IS",
    "gameId": "q8F8PnhB",
    "sourceUrl": "https://lichess.org/training/7H2IS",
    "source": "Lichess CC0 · #7H2IS",
    "ply": 1,
    "moveNumber": 37,
    "color": "b",
    "san": "Ba4+",
    "uci": "d7a4",
    "answerUci": "d7a4",
    "solution": [
      "d7a4",
      "b3a4",
      "d8d1"
    ],
    "solutionLine": [
      {
        "uci": "d7a4",
        "san": "Ba4+",
        "from": "d7",
        "to": "a4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "1k1r4/1r1b1p2/4p1p1/8/1PB2P2/1KR5/6P1/3R4 b - - 5 37",
        "fenAfter": "1k1r4/1r3p2/4p1p1/8/bPB2P2/1KR5/6P1/3R4 w - - 6 38"
      },
      {
        "uci": "b3a4",
        "san": "Kxa4",
        "from": "b3",
        "to": "a4",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "1k1r4/1r3p2/4p1p1/8/bPB2P2/1KR5/6P1/3R4 w - - 6 38",
        "fenAfter": "1k1r4/1r3p2/4p1p1/8/KPB2P2/2R5/6P1/3R4 b - - 0 38"
      },
      {
        "uci": "d8d1",
        "san": "Rxd1",
        "from": "d8",
        "to": "d1",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "1k1r4/1r3p2/4p1p1/8/KPB2P2/2R5/6P1/3R4 b - - 0 38",
        "fenAfter": "1k6/1r3p2/4p1p1/8/KPB2P2/2R5/6P1/3r4 w - - 0 39"
      }
    ],
    "prevFen": "1k1r4/1r1b1p2/4p1p1/8/1PB2P2/1KR5/6P1/3R4 b - - 5 37",
    "themes": [
      "crushing",
      "discoveredAttack",
      "endgame",
      "short"
    ],
    "rating": 1021,
    "classification": {
      "type": "tactic",
      "bestMove": "Ba4+",
      "bestMoveUci": "d7a4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-6I23W",
    "sourceId": "6I23W",
    "sourceKey": "6I23W",
    "puzzleId": "6I23W",
    "gameId": "k0i1yNmc",
    "sourceUrl": "https://lichess.org/training/6I23W",
    "source": "Lichess CC0 · #6I23W",
    "ply": 1,
    "moveNumber": 45,
    "color": "b",
    "san": "Qg6+",
    "uci": "e6g6",
    "answerUci": "e6g6",
    "solution": [
      "e6g6",
      "g1f1",
      "g6b1"
    ],
    "solutionLine": [
      {
        "uci": "e6g6",
        "san": "Qg6+",
        "from": "e6",
        "to": "g6",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/1p1k4/4q3/P2p4/P2P3r/2P2Q2/5P2/1R4K1 b - - 1 45",
        "fenAfter": "8/1p1k4/6q1/P2p4/P2P3r/2P2Q2/5P2/1R4K1 w - - 2 46"
      },
      {
        "uci": "g1f1",
        "san": "Kf1",
        "from": "g1",
        "to": "f1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/1p1k4/6q1/P2p4/P2P3r/2P2Q2/5P2/1R4K1 w - - 2 46",
        "fenAfter": "8/1p1k4/6q1/P2p4/P2P3r/2P2Q2/5P2/1R3K2 b - - 3 46"
      },
      {
        "uci": "g6b1",
        "san": "Qxb1+",
        "from": "g6",
        "to": "b1",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/1p1k4/6q1/P2p4/P2P3r/2P2Q2/5P2/1R3K2 b - - 3 46",
        "fenAfter": "8/1p1k4/8/P2p4/P2P3r/2P2Q2/5P2/1q3K2 w - - 0 47"
      }
    ],
    "prevFen": "8/1p1k4/4q3/P2p4/P2P3r/2P2Q2/5P2/1R4K1 b - - 1 45",
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "short"
    ],
    "rating": 1547,
    "classification": {
      "type": "tactic",
      "bestMove": "Qg6+",
      "bestMoveUci": "e6g6",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-k00a4",
    "sourceId": "k00a4",
    "sourceKey": "k00a4",
    "puzzleId": "k00a4",
    "gameId": "aopNhhy5",
    "sourceUrl": "https://lichess.org/training/k00a4",
    "source": "Lichess CC0 · #k00a4",
    "ply": 1,
    "moveNumber": 33,
    "color": "b",
    "san": "Bd4+",
    "uci": "e5d4",
    "answerUci": "e5d4",
    "solution": [
      "e5d4",
      "f2f1",
      "e8e1",
      "f1e1",
      "d4c5"
    ],
    "solutionLine": [
      {
        "uci": "e5d4",
        "san": "Bd4+",
        "from": "e5",
        "to": "d4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "4r1k1/p7/2p4p/2N1b1p1/1P4P1/P7/5K1P/4R3 b - - 3 33",
        "fenAfter": "4r1k1/p7/2p4p/2N3p1/1P1b2P1/P7/5K1P/4R3 w - - 4 34"
      },
      {
        "uci": "f2f1",
        "san": "Kf1",
        "from": "f2",
        "to": "f1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "4r1k1/p7/2p4p/2N3p1/1P1b2P1/P7/5K1P/4R3 w - - 4 34",
        "fenAfter": "4r1k1/p7/2p4p/2N3p1/1P1b2P1/P7/7P/4RK2 b - - 5 34"
      },
      {
        "uci": "e8e1",
        "san": "Rxe1+",
        "from": "e8",
        "to": "e1",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "4r1k1/p7/2p4p/2N3p1/1P1b2P1/P7/7P/4RK2 b - - 5 34",
        "fenAfter": "6k1/p7/2p4p/2N3p1/1P1b2P1/P7/7P/4rK2 w - - 0 35"
      },
      {
        "uci": "f1e1",
        "san": "Kxe1",
        "from": "f1",
        "to": "e1",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "6k1/p7/2p4p/2N3p1/1P1b2P1/P7/7P/4rK2 w - - 0 35",
        "fenAfter": "6k1/p7/2p4p/2N3p1/1P1b2P1/P7/7P/4K3 b - - 0 35"
      },
      {
        "uci": "d4c5",
        "san": "Bxc5",
        "from": "d4",
        "to": "c5",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6k1/p7/2p4p/2N3p1/1P1b2P1/P7/7P/4K3 b - - 0 35",
        "fenAfter": "6k1/p7/2p4p/2b3p1/1P4P1/P7/7P/4K3 w - - 0 36"
      }
    ],
    "prevFen": "4r1k1/p7/2p4p/2N1b1p1/1P4P1/P7/5K1P/4R3 b - - 3 33",
    "themes": [
      "crushing",
      "discoveredAttack",
      "endgame",
      "exposedKing",
      "long"
    ],
    "rating": 2126,
    "classification": {
      "type": "tactic",
      "bestMove": "Bd4+",
      "bestMoveUci": "e5d4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-4GbbG",
    "sourceId": "4GbbG",
    "sourceKey": "4GbbG",
    "puzzleId": "4GbbG",
    "gameId": "CvfibVC0",
    "sourceUrl": "https://lichess.org/training/4GbbG",
    "source": "Lichess CC0 · #4GbbG",
    "ply": 1,
    "moveNumber": 46,
    "color": "b",
    "san": "Rxd4",
    "uci": "d2d4",
    "answerUci": "d2d4",
    "solution": [
      "d2d4",
      "e3d4",
      "b3b2",
      "a6b6",
      "a4a3"
    ],
    "solutionLine": [
      {
        "uci": "d2d4",
        "san": "Rxd4",
        "from": "d2",
        "to": "d4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/5p1k/R7/8/p2B2P1/1p2P2K/3r3P/8 b - - 6 46",
        "fenAfter": "8/5p1k/R7/8/p2r2P1/1p2P2K/7P/8 w - - 0 47"
      },
      {
        "uci": "e3d4",
        "san": "exd4",
        "from": "e3",
        "to": "d4",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/5p1k/R7/8/p2r2P1/1p2P2K/7P/8 w - - 0 47",
        "fenAfter": "8/5p1k/R7/8/p2P2P1/1p5K/7P/8 b - - 0 47"
      },
      {
        "uci": "b3b2",
        "san": "b2",
        "from": "b3",
        "to": "b2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/5p1k/R7/8/p2P2P1/1p5K/7P/8 b - - 0 47",
        "fenAfter": "8/5p1k/R7/8/p2P2P1/7K/1p5P/8 w - - 0 48"
      },
      {
        "uci": "a6b6",
        "san": "Rb6",
        "from": "a6",
        "to": "b6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/5p1k/R7/8/p2P2P1/7K/1p5P/8 w - - 0 48",
        "fenAfter": "8/5p1k/1R6/8/p2P2P1/7K/1p5P/8 b - - 1 48"
      },
      {
        "uci": "a4a3",
        "san": "a3",
        "from": "a4",
        "to": "a3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/5p1k/1R6/8/p2P2P1/7K/1p5P/8 b - - 1 48",
        "fenAfter": "8/5p1k/1R6/8/3P2P1/p6K/1p5P/8 w - - 0 49"
      }
    ],
    "prevFen": "8/5p1k/R7/8/p2B2P1/1p2P2K/3r3P/8 b - - 6 46",
    "themes": [
      "advancedPawn",
      "advantage",
      "endgame",
      "long",
      "sacrifice"
    ],
    "rating": 1920,
    "classification": {
      "type": "tactic",
      "bestMove": "Rxd4",
      "bestMoveUci": "d2d4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-HteaE",
    "sourceId": "HteaE",
    "sourceKey": "HteaE",
    "puzzleId": "HteaE",
    "gameId": "TqOgULqH",
    "sourceUrl": "https://lichess.org/training/HteaE",
    "source": "Lichess CC0 · #HteaE",
    "ply": 1,
    "moveNumber": 42,
    "color": "b",
    "san": "Rxc7",
    "uci": "c8c7",
    "answerUci": "c8c7",
    "solution": [
      "c8c7",
      "b6c7",
      "e5e4",
      "f3e4",
      "f4f3",
      "d1g1",
      "e2e1",
      "g1e1",
      "f3f2"
    ],
    "solutionLine": [
      {
        "uci": "c8c7",
        "san": "Rxc7",
        "from": "c8",
        "to": "c7",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "2r3k1/2R5/1B6/4p2p/5p1P/P4P2/1P2r1p1/1K1R4 b - - 1 42",
        "fenAfter": "6k1/2r5/1B6/4p2p/5p1P/P4P2/1P2r1p1/1K1R4 w - - 0 43"
      },
      {
        "uci": "b6c7",
        "san": "Bxc7",
        "from": "b6",
        "to": "c7",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "6k1/2r5/1B6/4p2p/5p1P/P4P2/1P2r1p1/1K1R4 w - - 0 43",
        "fenAfter": "6k1/2B5/8/4p2p/5p1P/P4P2/1P2r1p1/1K1R4 b - - 0 43"
      },
      {
        "uci": "e5e4",
        "san": "e4",
        "from": "e5",
        "to": "e4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6k1/2B5/8/4p2p/5p1P/P4P2/1P2r1p1/1K1R4 b - - 0 43",
        "fenAfter": "6k1/2B5/8/7p/4pp1P/P4P2/1P2r1p1/1K1R4 w - - 0 44"
      },
      {
        "uci": "f3e4",
        "san": "fxe4",
        "from": "f3",
        "to": "e4",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "6k1/2B5/8/7p/4pp1P/P4P2/1P2r1p1/1K1R4 w - - 0 44",
        "fenAfter": "6k1/2B5/8/7p/4Pp1P/P7/1P2r1p1/1K1R4 b - - 0 44"
      },
      {
        "uci": "f4f3",
        "san": "f3",
        "from": "f4",
        "to": "f3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6k1/2B5/8/7p/4Pp1P/P7/1P2r1p1/1K1R4 b - - 0 44",
        "fenAfter": "6k1/2B5/8/7p/4P2P/P4p2/1P2r1p1/1K1R4 w - - 0 45"
      },
      {
        "uci": "d1g1",
        "san": "Rg1",
        "from": "d1",
        "to": "g1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "6k1/2B5/8/7p/4P2P/P4p2/1P2r1p1/1K1R4 w - - 0 45",
        "fenAfter": "6k1/2B5/8/7p/4P2P/P4p2/1P2r1p1/1K4R1 b - - 1 45"
      },
      {
        "uci": "e2e1",
        "san": "Re1+",
        "from": "e2",
        "to": "e1",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6k1/2B5/8/7p/4P2P/P4p2/1P2r1p1/1K4R1 b - - 1 45",
        "fenAfter": "6k1/2B5/8/7p/4P2P/P4p2/1P4p1/1K2r1R1 w - - 2 46"
      },
      {
        "uci": "g1e1",
        "san": "Rxe1",
        "from": "g1",
        "to": "e1",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "6k1/2B5/8/7p/4P2P/P4p2/1P4p1/1K2r1R1 w - - 2 46",
        "fenAfter": "6k1/2B5/8/7p/4P2P/P4p2/1P4p1/1K2R3 b - - 0 46"
      },
      {
        "uci": "f3f2",
        "san": "f2",
        "from": "f3",
        "to": "f2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6k1/2B5/8/7p/4P2P/P4p2/1P4p1/1K2R3 b - - 0 46",
        "fenAfter": "6k1/2B5/8/7p/4P2P/P7/1P3pp1/1K2R3 w - - 0 47"
      }
    ],
    "prevFen": "2r3k1/2R5/1B6/4p2p/5p1P/P4P2/1P2r1p1/1K1R4 b - - 1 42",
    "themes": [
      "advancedPawn",
      "crushing",
      "endgame",
      "sacrifice",
      "veryLong"
    ],
    "rating": 2689,
    "classification": {
      "type": "tactic",
      "bestMove": "Rxc7",
      "bestMoveUci": "c8c7",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-u8y3Z",
    "sourceId": "u8y3Z",
    "sourceKey": "u8y3Z",
    "puzzleId": "u8y3Z",
    "gameId": "2LPhBWWt",
    "sourceUrl": "https://lichess.org/training/u8y3Z",
    "source": "Lichess CC0 · #u8y3Z",
    "ply": 1,
    "moveNumber": 27,
    "color": "b",
    "san": "Bg4",
    "uci": "f5g4",
    "answerUci": "f5g4",
    "solution": [
      "f5g4",
      "g2f1",
      "e7e3",
      "f2e3",
      "e8e3",
      "e1f2",
      "e3e2",
      "f1e2",
      "b5e2"
    ],
    "solutionLine": [
      {
        "uci": "f5g4",
        "san": "Bg4",
        "from": "f5",
        "to": "g4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "4r1k1/4r1p1/p1p2p2/1q1p1b1p/3P3P/P1B1P3/1P1N1PQ1/2R1K1R1 b - - 1 27",
        "fenAfter": "4r1k1/4r1p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N1PQ1/2R1K1R1 w - - 2 28"
      },
      {
        "uci": "g2f1",
        "san": "Qf1",
        "from": "g2",
        "to": "f1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "4r1k1/4r1p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N1PQ1/2R1K1R1 w - - 2 28",
        "fenAfter": "4r1k1/4r1p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N1P2/2R1KQR1 b - - 3 28"
      },
      {
        "uci": "e7e3",
        "san": "Rxe3+",
        "from": "e7",
        "to": "e3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "4r1k1/4r1p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N1P2/2R1KQR1 b - - 3 28",
        "fenAfter": "4r1k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N1P2/2R1KQR1 w - - 0 29"
      },
      {
        "uci": "f2e3",
        "san": "fxe3",
        "from": "f2",
        "to": "e3",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "4r1k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N1P2/2R1KQR1 w - - 0 29",
        "fenAfter": "4r1k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N4/2R1KQR1 b - - 0 29"
      },
      {
        "uci": "e8e3",
        "san": "Rxe3+",
        "from": "e8",
        "to": "e3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "4r1k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1P3/1P1N4/2R1KQR1 b - - 0 29",
        "fenAfter": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N4/2R1KQR1 w - - 0 30"
      },
      {
        "uci": "e1f2",
        "san": "Kf2",
        "from": "e1",
        "to": "f2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N4/2R1KQR1 w - - 0 30",
        "fenAfter": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N1K2/2R2QR1 b - - 1 30"
      },
      {
        "uci": "e3e2",
        "san": "Re2+",
        "from": "e3",
        "to": "e2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B1r3/1P1N1K2/2R2QR1 b - - 1 30",
        "fenAfter": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B5/1P1NrK2/2R2QR1 w - - 2 31"
      },
      {
        "uci": "f1e2",
        "san": "Qxe2",
        "from": "f1",
        "to": "e2",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B5/1P1NrK2/2R2QR1 w - - 2 31",
        "fenAfter": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B5/1P1NQK2/2R3R1 b - - 0 31"
      },
      {
        "uci": "b5e2",
        "san": "Qxe2+",
        "from": "b5",
        "to": "e2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6k1/6p1/p1p2p2/1q1p3p/3P2bP/P1B5/1P1NQK2/2R3R1 b - - 0 31",
        "fenAfter": "6k1/6p1/p1p2p2/3p3p/3P2bP/P1B5/1P1NqK2/2R3R1 w - - 0 32"
      }
    ],
    "prevFen": "4r1k1/4r1p1/p1p2p2/1q1p1b1p/3P3P/P1B1P3/1P1N1PQ1/2R1K1R1 b - - 1 27",
    "themes": [
      "crushing",
      "middlegame",
      "quietMove",
      "sacrifice",
      "veryLong"
    ],
    "rating": 2365,
    "classification": {
      "type": "tactic",
      "bestMove": "Bg4",
      "bestMoveUci": "f5g4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-I4Q5r",
    "sourceId": "I4Q5r",
    "sourceKey": "I4Q5r",
    "puzzleId": "I4Q5r",
    "gameId": "f1RoV80b",
    "sourceUrl": "https://lichess.org/training/I4Q5r",
    "source": "Lichess CC0 · #I4Q5r",
    "ply": 1,
    "moveNumber": 47,
    "color": "b",
    "san": "Ne4+",
    "uci": "g5e4",
    "answerUci": "g5e4",
    "solution": [
      "g5e4",
      "f2e3",
      "e4c5"
    ],
    "solutionLine": [
      {
        "uci": "g5e4",
        "san": "Ne4+",
        "from": "g5",
        "to": "e4",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "4k3/5p2/8/2R3n1/2P5/2P5/P4K2/8 b - - 4 47",
        "fenAfter": "4k3/5p2/8/2R5/2P1n3/2P5/P4K2/8 w - - 5 48"
      },
      {
        "uci": "f2e3",
        "san": "Ke3",
        "from": "f2",
        "to": "e3",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "4k3/5p2/8/2R5/2P1n3/2P5/P4K2/8 w - - 5 48",
        "fenAfter": "4k3/5p2/8/2R5/2P1n3/2P1K3/P7/8 b - - 6 48"
      },
      {
        "uci": "e4c5",
        "san": "Nxc5",
        "from": "e4",
        "to": "c5",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "4k3/5p2/8/2R5/2P1n3/2P1K3/P7/8 b - - 6 48",
        "fenAfter": "4k3/5p2/8/2n5/2P5/2P1K3/P7/8 w - - 0 49"
      }
    ],
    "prevFen": "4k3/5p2/8/2R3n1/2P5/2P5/P4K2/8 b - - 4 47",
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "short"
    ],
    "rating": 659,
    "classification": {
      "type": "tactic",
      "bestMove": "Ne4+",
      "bestMoveUci": "g5e4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-hNZpT",
    "sourceId": "hNZpT",
    "sourceKey": "hNZpT",
    "puzzleId": "hNZpT",
    "gameId": "GsJbNxXj",
    "sourceUrl": "https://lichess.org/training/hNZpT",
    "source": "Lichess CC0 · #hNZpT",
    "ply": 1,
    "moveNumber": 51,
    "color": "b",
    "san": "Rxd5+",
    "uci": "d3d5",
    "answerUci": "d3d5",
    "solution": [
      "d3d5",
      "c5d5",
      "h4h3"
    ],
    "solutionLine": [
      {
        "uci": "d3d5",
        "san": "Rxd5+",
        "from": "d3",
        "to": "d5",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/2k5/8/2KB4/P6p/3r4/6p1/4R3 b - - 2 51",
        "fenAfter": "8/2k5/8/2Kr4/P6p/8/6p1/4R3 w - - 0 52"
      },
      {
        "uci": "c5d5",
        "san": "Kxd5",
        "from": "c5",
        "to": "d5",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/2k5/8/2Kr4/P6p/8/6p1/4R3 w - - 0 52",
        "fenAfter": "8/2k5/8/3K4/P6p/8/6p1/4R3 b - - 0 52"
      },
      {
        "uci": "h4h3",
        "san": "h3",
        "from": "h4",
        "to": "h3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/2k5/8/3K4/P6p/8/6p1/4R3 b - - 0 52",
        "fenAfter": "8/2k5/8/3K4/P7/7p/6p1/4R3 w - - 0 53"
      }
    ],
    "prevFen": "8/2k5/8/2KB4/P6p/3r4/6p1/4R3 b - - 2 51",
    "themes": [
      "crushing",
      "endgame",
      "sacrifice",
      "short"
    ],
    "rating": 1920,
    "classification": {
      "type": "tactic",
      "bestMove": "Rxd5+",
      "bestMoveUci": "d3d5",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2WDq5",
    "sourceId": "2WDq5",
    "sourceKey": "2WDq5",
    "puzzleId": "2WDq5",
    "gameId": "7DGKlaJb",
    "sourceUrl": "https://lichess.org/training/2WDq5",
    "source": "Lichess CC0 · #2WDq5",
    "ply": 1,
    "moveNumber": 46,
    "color": "b",
    "san": "Rxg4",
    "uci": "g8g4",
    "answerUci": "g8g4",
    "solution": [
      "g8g4",
      "g3g4",
      "f5g4"
    ],
    "solutionLine": [
      {
        "uci": "g8g4",
        "san": "Rxg4",
        "from": "g8",
        "to": "g4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6r1/8/4k2q/1p1p1p2/1P1PpPP1/2P3Q1/2R3K1/8 b - f3 0 46",
        "fenAfter": "8/8/4k2q/1p1p1p2/1P1PpPr1/2P3Q1/2R3K1/8 w - - 0 47"
      },
      {
        "uci": "g3g4",
        "san": "Qxg4",
        "from": "g3",
        "to": "g4",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/8/4k2q/1p1p1p2/1P1PpPr1/2P3Q1/2R3K1/8 w - - 0 47",
        "fenAfter": "8/8/4k2q/1p1p1p2/1P1PpPQ1/2P5/2R3K1/8 b - - 0 47"
      },
      {
        "uci": "f5g4",
        "san": "fxg4",
        "from": "f5",
        "to": "g4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/8/4k2q/1p1p1p2/1P1PpPQ1/2P5/2R3K1/8 b - - 0 47",
        "fenAfter": "8/8/4k2q/1p1p4/1P1PpPp1/2P5/2R3K1/8 w - - 0 48"
      }
    ],
    "prevFen": "6r1/8/4k2q/1p1p1p2/1P1PpPP1/2P3Q1/2R3K1/8 b - f3 0 46",
    "themes": [
      "crushing",
      "endgame",
      "pin",
      "short"
    ],
    "rating": 1248,
    "classification": {
      "type": "tactic",
      "bestMove": "Rxg4",
      "bestMoveUci": "g8g4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-001m3",
    "sourceId": "001m3",
    "sourceKey": "001m3",
    "puzzleId": "001m3",
    "gameId": "LELOz22f",
    "sourceUrl": "https://lichess.org/training/001m3",
    "source": "Lichess CC0 · #001m3",
    "ply": 1,
    "moveNumber": 38,
    "color": "b",
    "san": "Rh1+",
    "uci": "h8h1",
    "answerUci": "h8h1",
    "solution": [
      "h8h1",
      "f1e2",
      "h1a1"
    ],
    "solutionLine": [
      {
        "uci": "h8h1",
        "san": "Rh1+",
        "from": "h8",
        "to": "h1",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "7r/6k1/2b1Rp2/8/P1N3p1/5nP1/5P2/Q4K2 b - - 0 38",
        "fenAfter": "8/6k1/2b1Rp2/8/P1N3p1/5nP1/5P2/Q4K1r w - - 1 39"
      },
      {
        "uci": "f1e2",
        "san": "Ke2",
        "from": "f1",
        "to": "e2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/6k1/2b1Rp2/8/P1N3p1/5nP1/5P2/Q4K1r w - - 1 39",
        "fenAfter": "8/6k1/2b1Rp2/8/P1N3p1/5nP1/4KP2/Q6r b - - 2 39"
      },
      {
        "uci": "h1a1",
        "san": "Rxa1",
        "from": "h1",
        "to": "a1",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/6k1/2b1Rp2/8/P1N3p1/5nP1/4KP2/Q6r b - - 2 39",
        "fenAfter": "8/6k1/2b1Rp2/8/P1N3p1/5nP1/4KP2/r7 w - - 0 40"
      }
    ],
    "prevFen": "7r/6k1/2b1Rp2/8/P1N3p1/5nP1/5P2/Q4K2 b - - 0 38",
    "themes": [
      "advantage",
      "endgame",
      "short",
      "skewer"
    ],
    "rating": 1455,
    "classification": {
      "type": "tactic",
      "bestMove": "Rh1+",
      "bestMoveUci": "h8h1",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-000Pw",
    "sourceId": "000Pw",
    "sourceKey": "000Pw",
    "puzzleId": "000Pw",
    "gameId": "au2lCK5o",
    "sourceUrl": "https://lichess.org/training/000Pw",
    "source": "Lichess CC0 · #000Pw",
    "ply": 1,
    "moveNumber": 37,
    "color": "b",
    "san": "Ne2+",
    "uci": "d4e2",
    "answerUci": "d4e2",
    "solution": [
      "d4e2",
      "g1f1",
      "e2c3"
    ],
    "solutionLine": [
      {
        "uci": "d4e2",
        "san": "Ne2+",
        "from": "d4",
        "to": "e2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "6k1/5p1p/4p3/4q3/3n4/2Q3P1/PP1N1P1P/6K1 b - - 3 37",
        "fenAfter": "6k1/5p1p/4p3/4q3/8/2Q3P1/PP1NnP1P/6K1 w - - 4 38"
      },
      {
        "uci": "g1f1",
        "san": "Kf1",
        "from": "g1",
        "to": "f1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "6k1/5p1p/4p3/4q3/8/2Q3P1/PP1NnP1P/6K1 w - - 4 38",
        "fenAfter": "6k1/5p1p/4p3/4q3/8/2Q3P1/PP1NnP1P/5K2 b - - 5 38"
      },
      {
        "uci": "e2c3",
        "san": "Nxc3",
        "from": "e2",
        "to": "c3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "6k1/5p1p/4p3/4q3/8/2Q3P1/PP1NnP1P/5K2 b - - 5 38",
        "fenAfter": "6k1/5p1p/4p3/4q3/8/2n3P1/PP1N1P1P/5K2 w - - 0 39"
      }
    ],
    "prevFen": "6k1/5p1p/4p3/4q3/3n4/2Q3P1/PP1N1P1P/6K1 b - - 3 37",
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "short"
    ],
    "rating": 1530,
    "classification": {
      "type": "tactic",
      "bestMove": "Ne2+",
      "bestMoveUci": "d4e2",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-PlZ5B",
    "sourceId": "PlZ5B",
    "sourceKey": "PlZ5B",
    "puzzleId": "PlZ5B",
    "gameId": "7qUEEP18",
    "sourceUrl": "https://lichess.org/training/PlZ5B",
    "source": "Lichess CC0 · #PlZ5B",
    "ply": 1,
    "moveNumber": 11,
    "color": "b",
    "san": "Qd5+",
    "uci": "a5d5",
    "answerUci": "a5d5",
    "solution": [
      "a5d5",
      "d2e1",
      "d5c4"
    ],
    "solutionLine": [
      {
        "uci": "a5d5",
        "san": "Qd5+",
        "from": "a5",
        "to": "d5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "r1b2rk1/pppn1ppp/3p4/q7/2N5/2P2N2/P2KPPPP/R2Q1B1R b - - 2 11",
        "fenAfter": "r1b2rk1/pppn1ppp/3p4/3q4/2N5/2P2N2/P2KPPPP/R2Q1B1R w - - 3 12"
      },
      {
        "uci": "d2e1",
        "san": "Ke1",
        "from": "d2",
        "to": "e1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "r1b2rk1/pppn1ppp/3p4/3q4/2N5/2P2N2/P2KPPPP/R2Q1B1R w - - 3 12",
        "fenAfter": "r1b2rk1/pppn1ppp/3p4/3q4/2N5/2P2N2/P3PPPP/R2QKB1R b - - 4 12"
      },
      {
        "uci": "d5c4",
        "san": "Qxc4",
        "from": "d5",
        "to": "c4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "r1b2rk1/pppn1ppp/3p4/3q4/2N5/2P2N2/P3PPPP/R2QKB1R b - - 4 12",
        "fenAfter": "r1b2rk1/pppn1ppp/3p4/8/2q5/2P2N2/P3PPPP/R2QKB1R w - - 0 13"
      }
    ],
    "prevFen": "r1b2rk1/pppn1ppp/3p4/q7/2N5/2P2N2/P2KPPPP/R2Q1B1R b - - 2 11",
    "themes": [
      "advantage",
      "fork",
      "opening",
      "short"
    ],
    "rating": 1121,
    "classification": {
      "type": "tactic",
      "bestMove": "Qd5+",
      "bestMoveUci": "a5d5",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-001XA",
    "sourceId": "001XA",
    "sourceKey": "001XA",
    "puzzleId": "001XA",
    "gameId": "KZRiN695",
    "sourceUrl": "https://lichess.org/training/001XA",
    "source": "Lichess CC0 · #001XA",
    "ply": 1,
    "moveNumber": 24,
    "color": "w",
    "san": "Rxb7",
    "uci": "b1b7",
    "answerUci": "b1b7",
    "solution": [
      "b1b7",
      "c7b7",
      "e4f6",
      "e7f6",
      "g2b7"
    ],
    "solutionLine": [
      {
        "uci": "b1b7",
        "san": "Rxb7",
        "from": "b1",
        "to": "b7",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "2r2rk1/pbq1bppp/8/8/2p1N3/P1Bn2P1/2Q2PBP/1R3RK1 w - - 4 24",
        "fenAfter": "2r2rk1/pRq1bppp/8/8/2p1N3/P1Bn2P1/2Q2PBP/5RK1 b - - 0 24"
      },
      {
        "uci": "c7b7",
        "san": "Qxb7",
        "from": "c7",
        "to": "b7",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "2r2rk1/pRq1bppp/8/8/2p1N3/P1Bn2P1/2Q2PBP/5RK1 b - - 0 24",
        "fenAfter": "2r2rk1/pq2bppp/8/8/2p1N3/P1Bn2P1/2Q2PBP/5RK1 w - - 0 25"
      },
      {
        "uci": "e4f6",
        "san": "Nf6+",
        "from": "e4",
        "to": "f6",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "2r2rk1/pq2bppp/8/8/2p1N3/P1Bn2P1/2Q2PBP/5RK1 w - - 0 25",
        "fenAfter": "2r2rk1/pq2bppp/5N2/8/2p5/P1Bn2P1/2Q2PBP/5RK1 b - - 1 25"
      },
      {
        "uci": "e7f6",
        "san": "Bxf6",
        "from": "e7",
        "to": "f6",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "2r2rk1/pq2bppp/5N2/8/2p5/P1Bn2P1/2Q2PBP/5RK1 b - - 1 25",
        "fenAfter": "2r2rk1/pq3ppp/5b2/8/2p5/P1Bn2P1/2Q2PBP/5RK1 w - - 0 26"
      },
      {
        "uci": "g2b7",
        "san": "Bxb7",
        "from": "g2",
        "to": "b7",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "2r2rk1/pq3ppp/5b2/8/2p5/P1Bn2P1/2Q2PBP/5RK1 w - - 0 26",
        "fenAfter": "2r2rk1/pB3ppp/5b2/8/2p5/P1Bn2P1/2Q2P1P/5RK1 b - - 0 26"
      }
    ],
    "prevFen": "2r2rk1/pbq1bppp/8/8/2p1N3/P1Bn2P1/2Q2PBP/1R3RK1 w - - 4 24",
    "themes": [
      "crushing",
      "discoveredAttack",
      "long",
      "master",
      "middlegame",
      "sacrifice"
    ],
    "rating": 1687,
    "classification": {
      "type": "tactic",
      "bestMove": "Rxb7",
      "bestMoveUci": "b1b7",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-dYOmG",
    "sourceId": "dYOmG",
    "sourceKey": "dYOmG",
    "puzzleId": "dYOmG",
    "gameId": "96BItImc",
    "sourceUrl": "https://lichess.org/training/dYOmG",
    "source": "Lichess CC0 · #dYOmG",
    "ply": 1,
    "moveNumber": 44,
    "color": "b",
    "san": "Rxb4",
    "uci": "b1b4",
    "answerUci": "b1b4",
    "solution": [
      "b1b4",
      "c3b4",
      "a4a3"
    ],
    "solutionLine": [
      {
        "uci": "b1b4",
        "san": "Rxb4",
        "from": "b1",
        "to": "b4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/3B4/5k2/1p4p1/pB6/2P4P/4K3/1r6 b - - 7 44",
        "fenAfter": "8/3B4/5k2/1p4p1/pr6/2P4P/4K3/8 w - - 0 45"
      },
      {
        "uci": "c3b4",
        "san": "cxb4",
        "from": "c3",
        "to": "b4",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/3B4/5k2/1p4p1/pr6/2P4P/4K3/8 w - - 0 45",
        "fenAfter": "8/3B4/5k2/1p4p1/pP6/7P/4K3/8 b - - 0 45"
      },
      {
        "uci": "a4a3",
        "san": "a3",
        "from": "a4",
        "to": "a3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/3B4/5k2/1p4p1/pP6/7P/4K3/8 b - - 0 45",
        "fenAfter": "8/3B4/5k2/1p4p1/1P6/p6P/4K3/8 w - - 0 46"
      }
    ],
    "prevFen": "8/3B4/5k2/1p4p1/pB6/2P4P/4K3/1r6 b - - 7 44",
    "themes": [
      "crushing",
      "endgame",
      "sacrifice",
      "short"
    ],
    "rating": 1503,
    "classification": {
      "type": "tactic",
      "bestMove": "Rxb4",
      "bestMoveUci": "b1b4",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2h9At",
    "sourceId": "2h9At",
    "sourceKey": "2h9At",
    "puzzleId": "2h9At",
    "gameId": "7if9bCAf",
    "sourceUrl": "https://lichess.org/training/2h9At",
    "source": "Lichess CC0 · #2h9At",
    "ply": 1,
    "moveNumber": 34,
    "color": "b",
    "san": "Rxh3+",
    "uci": "d3h3",
    "answerUci": "d3h3",
    "solution": [
      "d3h3",
      "g2h3",
      "h6h3",
      "h1g1",
      "h3g4"
    ],
    "solutionLine": [
      {
        "uci": "d3h3",
        "san": "Rxh3+",
        "from": "d3",
        "to": "h3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "3r3k/7p/1Q3p1q/8/2P3R1/P2r3P/6P1/5R1K b - - 0 34",
        "fenAfter": "3r3k/7p/1Q3p1q/8/2P3R1/P6r/6P1/5R1K w - - 0 35"
      },
      {
        "uci": "g2h3",
        "san": "gxh3",
        "from": "g2",
        "to": "h3",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "3r3k/7p/1Q3p1q/8/2P3R1/P6r/6P1/5R1K w - - 0 35",
        "fenAfter": "3r3k/7p/1Q3p1q/8/2P3R1/P6P/8/5R1K b - - 0 35"
      },
      {
        "uci": "h6h3",
        "san": "Qxh3+",
        "from": "h6",
        "to": "h3",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "3r3k/7p/1Q3p1q/8/2P3R1/P6P/8/5R1K b - - 0 35",
        "fenAfter": "3r3k/7p/1Q3p2/8/2P3R1/P6q/8/5R1K w - - 0 36"
      },
      {
        "uci": "h1g1",
        "san": "Kg1",
        "from": "h1",
        "to": "g1",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "3r3k/7p/1Q3p2/8/2P3R1/P6q/8/5R1K w - - 0 36",
        "fenAfter": "3r3k/7p/1Q3p2/8/2P3R1/P6q/8/5RK1 b - - 1 36"
      },
      {
        "uci": "h3g4",
        "san": "Qxg4+",
        "from": "h3",
        "to": "g4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "3r3k/7p/1Q3p2/8/2P3R1/P6q/8/5RK1 b - - 1 36",
        "fenAfter": "3r3k/7p/1Q3p2/8/2P3q1/P7/8/5RK1 w - - 0 37"
      }
    ],
    "prevFen": "3r3k/7p/1Q3p1q/8/2P3R1/P2r3P/6P1/5R1K b - - 0 34",
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "long",
      "sacrifice"
    ],
    "rating": 1272,
    "classification": {
      "type": "tactic",
      "bestMove": "Rxh3+",
      "bestMoveUci": "d3h3",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-uN1G7",
    "sourceId": "uN1G7",
    "sourceKey": "uN1G7",
    "puzzleId": "uN1G7",
    "gameId": "BY54pkPC",
    "sourceUrl": "https://lichess.org/training/uN1G7",
    "source": "Lichess CC0 · #uN1G7",
    "ply": 1,
    "moveNumber": 45,
    "color": "b",
    "san": "Rh1+",
    "uci": "h2h1",
    "answerUci": "h2h1",
    "solution": [
      "h2h1",
      "f1e2",
      "h1d1",
      "e2d1",
      "h3h2"
    ],
    "solutionLine": [
      {
        "uci": "h2h1",
        "san": "Rh1+",
        "from": "h2",
        "to": "h1",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/4k3/5p2/8/4P3/5P1p/5B1r/3B1K2 b - - 1 45",
        "fenAfter": "8/4k3/5p2/8/4P3/5P1p/5B2/3B1K1r w - - 2 46"
      },
      {
        "uci": "f1e2",
        "san": "Ke2",
        "from": "f1",
        "to": "e2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/4k3/5p2/8/4P3/5P1p/5B2/3B1K1r w - - 2 46",
        "fenAfter": "8/4k3/5p2/8/4P3/5P1p/4KB2/3B3r b - - 3 46"
      },
      {
        "uci": "h1d1",
        "san": "Rxd1",
        "from": "h1",
        "to": "d1",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/4k3/5p2/8/4P3/5P1p/4KB2/3B3r b - - 3 46",
        "fenAfter": "8/4k3/5p2/8/4P3/5P1p/4KB2/3r4 w - - 0 47"
      },
      {
        "uci": "e2d1",
        "san": "Kxd1",
        "from": "e2",
        "to": "d1",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/4k3/5p2/8/4P3/5P1p/4KB2/3r4 w - - 0 47",
        "fenAfter": "8/4k3/5p2/8/4P3/5P1p/5B2/3K4 b - - 0 47"
      },
      {
        "uci": "h3h2",
        "san": "h2",
        "from": "h3",
        "to": "h2",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/4k3/5p2/8/4P3/5P1p/5B2/3K4 b - - 0 47",
        "fenAfter": "8/4k3/5p2/8/4P3/5P2/5B1p/3K4 w - - 0 48"
      }
    ],
    "prevFen": "8/4k3/5p2/8/4P3/5P1p/5B1r/3B1K2 b - - 1 45",
    "themes": [
      "advancedPawn",
      "crushing",
      "endgame",
      "long",
      "sacrifice"
    ],
    "rating": 1599,
    "classification": {
      "type": "tactic",
      "bestMove": "Rh1+",
      "bestMoveUci": "h2h1",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-2V61O",
    "sourceId": "2V61O",
    "sourceKey": "2V61O",
    "puzzleId": "2V61O",
    "gameId": "EBHSFZ9L",
    "sourceUrl": "https://lichess.org/training/2V61O",
    "source": "Lichess CC0 · #2V61O",
    "ply": 1,
    "moveNumber": 35,
    "color": "b",
    "san": "Nd3+",
    "uci": "c5d3",
    "answerUci": "c5d3",
    "solution": [
      "c5d3",
      "f2e2",
      "d3c1",
      "e2d2",
      "c1a2"
    ],
    "solutionLine": [
      {
        "uci": "c5d3",
        "san": "Nd3+",
        "from": "c5",
        "to": "d3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "2k5/8/2p5/p1n5/3p2P1/1P3P2/P3pK2/2R5 b - - 1 35",
        "fenAfter": "2k5/8/2p5/p7/3p2P1/1P1n1P2/P3pK2/2R5 w - - 2 36"
      },
      {
        "uci": "f2e2",
        "san": "Kxe2",
        "from": "f2",
        "to": "e2",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "2k5/8/2p5/p7/3p2P1/1P1n1P2/P3pK2/2R5 w - - 2 36",
        "fenAfter": "2k5/8/2p5/p7/3p2P1/1P1n1P2/P3K3/2R5 b - - 0 36"
      },
      {
        "uci": "d3c1",
        "san": "Nxc1+",
        "from": "d3",
        "to": "c1",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "2k5/8/2p5/p7/3p2P1/1P1n1P2/P3K3/2R5 b - - 0 36",
        "fenAfter": "2k5/8/2p5/p7/3p2P1/1P3P2/P3K3/2n5 w - - 0 37"
      },
      {
        "uci": "e2d2",
        "san": "Kd2",
        "from": "e2",
        "to": "d2",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "2k5/8/2p5/p7/3p2P1/1P3P2/P3K3/2n5 w - - 0 37",
        "fenAfter": "2k5/8/2p5/p7/3p2P1/1P3P2/P2K4/2n5 b - - 1 37"
      },
      {
        "uci": "c1a2",
        "san": "Nxa2",
        "from": "c1",
        "to": "a2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "2k5/8/2p5/p7/3p2P1/1P3P2/P2K4/2n5 b - - 1 37",
        "fenAfter": "2k5/8/2p5/p7/3p2P1/1P3P2/n2K4/8 w - - 0 38"
      }
    ],
    "prevFen": "2k5/8/2p5/p1n5/3p2P1/1P3P2/P3pK2/2R5 b - - 1 35",
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "long"
    ],
    "rating": 1216,
    "classification": {
      "type": "tactic",
      "bestMove": "Nd3+",
      "bestMoveUci": "c5d3",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-w7u93",
    "sourceId": "w7u93",
    "sourceKey": "w7u93",
    "puzzleId": "w7u93",
    "gameId": "2kEGjo4s",
    "sourceUrl": "https://lichess.org/training/w7u93",
    "source": "Lichess CC0 · #w7u93",
    "ply": 1,
    "moveNumber": 47,
    "color": "b",
    "san": "Ne3+",
    "uci": "d5e3",
    "answerUci": "d5e3",
    "solution": [
      "d5e3",
      "f2e3",
      "e6c4"
    ],
    "solutionLine": [
      {
        "uci": "d5e3",
        "san": "Ne3+",
        "from": "d5",
        "to": "e3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/6k1/2p1q1p1/3n3p/2Q5/P4PB1/5PKP/8 b - - 1 47",
        "fenAfter": "8/6k1/2p1q1p1/7p/2Q5/P3nPB1/5PKP/8 w - - 2 48"
      },
      {
        "uci": "f2e3",
        "san": "fxe3",
        "from": "f2",
        "to": "e3",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/6k1/2p1q1p1/7p/2Q5/P3nPB1/5PKP/8 w - - 2 48",
        "fenAfter": "8/6k1/2p1q1p1/7p/2Q5/P3PPB1/6KP/8 b - - 0 48"
      },
      {
        "uci": "e6c4",
        "san": "Qxc4",
        "from": "e6",
        "to": "c4",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/6k1/2p1q1p1/7p/2Q5/P3PPB1/6KP/8 b - - 0 48",
        "fenAfter": "8/6k1/2p3p1/7p/2q5/P3PPB1/6KP/8 w - - 0 49"
      }
    ],
    "prevFen": "8/6k1/2p1q1p1/3n3p/2Q5/P4PB1/5PKP/8 b - - 1 47",
    "themes": [
      "crushing",
      "discoveredAttack",
      "endgame",
      "short"
    ],
    "rating": 1404,
    "classification": {
      "type": "tactic",
      "bestMove": "Ne3+",
      "bestMoveUci": "d5e3",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-i597D",
    "sourceId": "i597D",
    "sourceKey": "i597D",
    "puzzleId": "i597D",
    "gameId": "kOFYdZg5",
    "sourceUrl": "https://lichess.org/training/i597D",
    "source": "Lichess CC0 · #i597D",
    "ply": 1,
    "moveNumber": 45,
    "color": "b",
    "san": "Nc3+",
    "uci": "a4c3",
    "answerUci": "a4c3",
    "solution": [
      "a4c3",
      "b5b4",
      "c3e2"
    ],
    "solutionLine": [
      {
        "uci": "a4c3",
        "san": "Nc3+",
        "from": "a4",
        "to": "c3",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/8/5k2/1K6/n4p2/8/P3B3/8 b - - 1 45",
        "fenAfter": "8/8/5k2/1K6/5p2/2n5/P3B3/8 w - - 2 46"
      },
      {
        "uci": "b5b4",
        "san": "Kb4",
        "from": "b5",
        "to": "b4",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/8/5k2/1K6/5p2/2n5/P3B3/8 w - - 2 46",
        "fenAfter": "8/8/5k2/8/1K3p2/2n5/P3B3/8 b - - 3 46"
      },
      {
        "uci": "c3e2",
        "san": "Nxe2",
        "from": "c3",
        "to": "e2",
        "promotion": null,
        "color": "b",
        "captured": true,
        "fenBefore": "8/8/5k2/8/1K3p2/2n5/P3B3/8 b - - 3 46",
        "fenAfter": "8/8/5k2/8/1K3p2/8/P3n3/8 w - - 0 47"
      }
    ],
    "prevFen": "8/8/5k2/1K6/n4p2/8/P3B3/8 b - - 1 45",
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "short"
    ],
    "rating": 739,
    "classification": {
      "type": "tactic",
      "bestMove": "Nc3+",
      "bestMoveUci": "a4c3",
      "winDrop": 0
    }
  },
  {
    "puzzleKey": "lichess-cc0-001xl",
    "sourceId": "001xl",
    "sourceKey": "001xl",
    "puzzleId": "001xl",
    "gameId": "bEQkfPQD",
    "sourceUrl": "https://lichess.org/training/001xl",
    "source": "Lichess CC0 · #001xl",
    "ply": 1,
    "moveNumber": 41,
    "color": "w",
    "san": "Rf7+",
    "uci": "e7f7",
    "answerUci": "e7f7",
    "solution": [
      "e7f7",
      "f6e5",
      "f7f4"
    ],
    "solutionLine": [
      {
        "uci": "e7f7",
        "san": "Rf7+",
        "from": "e7",
        "to": "f7",
        "promotion": null,
        "color": "w",
        "captured": false,
        "fenBefore": "8/4R3/p4kpp/3B4/5q2/8/5P1P/6K1 w - - 6 41",
        "fenAfter": "8/5R2/p4kpp/3B4/5q2/8/5P1P/6K1 b - - 7 41"
      },
      {
        "uci": "f6e5",
        "san": "Ke5",
        "from": "f6",
        "to": "e5",
        "promotion": null,
        "color": "b",
        "captured": false,
        "fenBefore": "8/5R2/p4kpp/3B4/5q2/8/5P1P/6K1 b - - 7 41",
        "fenAfter": "8/5R2/p5pp/3Bk3/5q2/8/5P1P/6K1 w - - 8 42"
      },
      {
        "uci": "f7f4",
        "san": "Rxf4",
        "from": "f7",
        "to": "f4",
        "promotion": null,
        "color": "w",
        "captured": true,
        "fenBefore": "8/5R2/p5pp/3Bk3/5q2/8/5P1P/6K1 w - - 8 42",
        "fenAfter": "8/8/p5pp/3Bk3/5R2/8/5P1P/6K1 b - - 0 42"
      }
    ],
    "prevFen": "8/4R3/p4kpp/3B4/5q2/8/5P1P/6K1 w - - 6 41",
    "themes": [
      "advantage",
      "endgame",
      "master",
      "masterVsMaster",
      "short",
      "skewer",
      "superGM"
    ],
    "rating": 1299,
    "classification": {
      "type": "tactic",
      "bestMove": "Rf7+",
      "bestMoveUci": "e7f7",
      "winDrop": 0
    }
  }
]);
