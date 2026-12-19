// Grounded, human-sourced drill positions with Stockfish 19 reference data.
// Positions come from real games in the Lichess CC0 puzzle database (see
// source.puzzleId / source.gameId / source.url on every item). Evaluations,
// best moves and principal variations were computed with Stockfish 19 Lite
// (WASM) at depth 12 and chosen to stay stable at depth 10; they are
// re-verified by apps/web/test/chess-truth.test.mjs.
//
// EVAL_DRILL_POSITIONS: White-perspective sfEvalCp / sfMate, matching `symbol`
// (cpToEvalSymbol bands). Titles are factual phase labels only.
// BLINDFOLD_DRILL_BANK: PGNs from real Lichess CC0 games; baseFen is the
// starting position before the PGN moves (the Peek flash shows baseFen).
// THINKING_PROCESS_BANK: prophylactic positions (lastMoveSan is the real game
// move that created the position) with Stockfish 19 best move / PV.

export const EVAL_DRILL_POSITIONS = Object.freeze([
  {
    "id": "eval-2WEkx-after",
    "fen": "7k/7p/5r1P/1K6/1pp5/2qB4/R1P5/7R w - - 0 48",
    "playerColor": "w",
    "title": "Endgame position · Starter",
    "sfEvalCp": 0,
    "sfMate": 2,
    "symbol": "+-",
    "sfBestSan": "Ra8+",
    "sfBestUci": "a2a8",
    "sfPvUci": [
      "a2a8",
      "f6f8",
      "a8f8"
    ],
    "sfPvSan": [
      "Ra8+",
      "Rf8",
      "Rxf8#"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #2WEkx · game EPBMQf70",
      "puzzleId": "2WEkx",
      "gameId": "EPBMQf70",
      "url": "https://lichess.org/training/2WEkx"
    },
    "rating": 1061,
    "themes": [
      "endgame",
      "mate",
      "mateIn2",
      "short"
    ]
  },
  {
    "id": "eval-2WEmx-before",
    "fen": "3r2k1/1p2bq2/p1p3pB/4PB2/8/1bP1P2Q/1P3P2/2K3R1 w - - 0 26",
    "playerColor": "w",
    "title": "Middlegame position · Club",
    "sfEvalCp": 457,
    "sfMate": null,
    "symbol": "+-",
    "sfBestSan": "e4",
    "sfBestUci": "e3e4",
    "sfPvUci": [
      "e3e4",
      "a6a5",
      "h6e3",
      "f7c4",
      "g1g6",
      "g8f7"
    ],
    "sfPvSan": [
      "e4",
      "a5",
      "Be3",
      "Qc4",
      "Rxg6+",
      "Kf7"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #2WEmx · game 4v0oxuKR",
      "puzzleId": "2WEmx",
      "gameId": "4v0oxuKR",
      "url": "https://lichess.org/training/2WEmx"
    },
    "rating": 1335,
    "themes": [
      "crushing",
      "hangingPiece",
      "middlegame",
      "short"
    ]
  },
  {
    "id": "eval-M4q59-before",
    "fen": "1k1r4/5R1p/b3p2p/4P3/1n3P2/p2P3P/B1K3P1/4N3 w - - 1 31",
    "playerColor": "w",
    "title": "Endgame position · Expert",
    "sfEvalCp": 157,
    "sfMate": null,
    "symbol": "±",
    "sfBestSan": "Kb3",
    "sfBestUci": "c2b3",
    "sfPvUci": [
      "c2b3",
      "b4d3",
      "e1d3",
      "d8d3",
      "b3b4"
    ],
    "sfPvSan": [
      "Kb3",
      "Nxd3",
      "Nxd3",
      "Rxd3+",
      "Kb4"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #M4q59 · game mgyMVejO",
      "puzzleId": "M4q59",
      "gameId": "mgyMVejO",
      "url": "https://lichess.org/training/M4q59"
    },
    "rating": 2112,
    "themes": [
      "crushing",
      "endgame",
      "short"
    ]
  },
  {
    "id": "eval-b7F42-before",
    "fen": "3r2k1/5p1p/6p1/5q2/3b4/1Q5P/P2B1PP1/3R2K1 w - - 4 33",
    "playerColor": "w",
    "title": "Endgame position · Tournament",
    "sfEvalCp": 155,
    "sfMate": null,
    "symbol": "±",
    "sfBestSan": "Be3",
    "sfBestUci": "d2e3",
    "sfPvUci": [
      "d2e3",
      "f5f6",
      "d1d4",
      "d8d4",
      "e3d4",
      "f6d4",
      "g2g3",
      "h7h5"
    ],
    "sfPvSan": [
      "Be3",
      "Qf6",
      "Rxd4",
      "Rxd4",
      "Bxd4",
      "Qxd4",
      "g3",
      "h5"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #b7F42 · game 9lDfCCJY",
      "puzzleId": "b7F42",
      "gameId": "9lDfCCJY",
      "url": "https://lichess.org/training/b7F42"
    },
    "rating": 1844,
    "themes": [
      "advantage",
      "discoveredAttack",
      "endgame",
      "long"
    ]
  },
  {
    "id": "eval-bcJEU-before",
    "fen": "r1bqk2r/ppp1bppp/2n5/4B3/4P3/2NP3P/PPP3P1/R2QKB1R w KQkq - 1 10",
    "playerColor": "w",
    "title": "Opening position · Expert",
    "sfEvalCp": 56,
    "sfMate": null,
    "symbol": "⩲",
    "sfBestSan": "Bf4",
    "sfBestUci": "e5f4",
    "sfPvUci": [
      "e5f4",
      "c8e6",
      "g2g3",
      "c6d4",
      "f1g2",
      "d8d7",
      "c3d5",
      "e6d5"
    ],
    "sfPvSan": [
      "Bf4",
      "Be6",
      "g3",
      "Nd4",
      "Bg2",
      "Qd7",
      "Nd5",
      "Bxd5"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #bcJEU · game F6c6Eq1H",
      "puzzleId": "bcJEU",
      "gameId": "F6c6Eq1H",
      "url": "https://lichess.org/training/bcJEU"
    },
    "rating": 2735,
    "themes": [
      "opening"
    ]
  },
  {
    "id": "eval-RXWeD-before",
    "fen": "7k/1Q4p1/5p1p/1P6/8/7P/2r1q1P1/3R3K w - - 3 34",
    "playerColor": "w",
    "title": "Endgame position · Tournament",
    "sfEvalCp": 62,
    "sfMate": null,
    "symbol": "⩲",
    "sfBestSan": "Rb1",
    "sfBestUci": "d1b1",
    "sfPvUci": [
      "d1b1",
      "e2e3",
      "b7a8",
      "h8h7",
      "a8f3",
      "c2c1",
      "b1c1",
      "e3c1"
    ],
    "sfPvSan": [
      "Rb1",
      "Qe3",
      "Qa8+",
      "Kh7",
      "Qf3",
      "Rc1+",
      "Rxc1",
      "Qxc1+"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #RXWeD · game b0u80i3G",
      "puzzleId": "RXWeD",
      "gameId": "b0u80i3G",
      "url": "https://lichess.org/training/RXWeD"
    },
    "rating": 1827,
    "themes": [
      "crushing",
      "endgame",
      "short"
    ]
  },
  {
    "id": "eval-yFge1-before",
    "fen": "8/5k1N/5p2/p2K1P2/7P/8/P7/b7 w - - 3 44",
    "playerColor": "w",
    "title": "Endgame position · Starter",
    "sfEvalCp": -8,
    "sfMate": null,
    "symbol": "=",
    "sfBestSan": "Ng5+",
    "sfBestUci": "h7g5",
    "sfPvUci": [
      "h7g5",
      "f6g5",
      "h4g5",
      "a1c3",
      "d5c5",
      "c3b4",
      "c5c6"
    ],
    "sfPvSan": [
      "Ng5+",
      "fxg5",
      "hxg5",
      "Bc3",
      "Kc5",
      "Bb4+",
      "Kc6"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #yFge1 · game LmCiuV9C",
      "puzzleId": "yFge1",
      "gameId": "LmCiuV9C",
      "url": "https://lichess.org/training/yFge1"
    },
    "rating": 1056,
    "themes": [
      "crushing",
      "endgame",
      "short",
      "trappedPiece"
    ]
  },
  {
    "id": "eval-y4p4I-before",
    "fen": "8/8/4k1P1/7R/5K1p/8/P7/6r1 w - - 3 57",
    "playerColor": "w",
    "title": "Endgame position · Club",
    "sfEvalCp": 10,
    "sfMate": null,
    "symbol": "=",
    "sfBestSan": "g7",
    "sfBestUci": "g6g7",
    "sfPvUci": [
      "g6g7",
      "g1g7",
      "h5e5",
      "e6f6",
      "e5f5",
      "f6e6",
      "f5b5",
      "g7g1"
    ],
    "sfPvSan": [
      "g7",
      "Rxg7",
      "Re5+",
      "Kf6",
      "Rf5+",
      "Ke6",
      "Rb5",
      "Rg1"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #y4p4I · game VPXzkiRB",
      "puzzleId": "y4p4I",
      "gameId": "VPXzkiRB",
      "url": "https://lichess.org/training/y4p4I"
    },
    "rating": 1334,
    "themes": [
      "crushing",
      "endgame",
      "rookEndgame",
      "short"
    ]
  },
  {
    "id": "eval-un4hi-before",
    "fen": "8/8/6b1/6P1/1Nk5/p1P5/3K4/8 w - - 5 59",
    "playerColor": "w",
    "title": "Endgame position · Starter",
    "sfEvalCp": -62,
    "sfMate": null,
    "symbol": "⩱",
    "sfBestSan": "Na2",
    "sfBestUci": "b4a2",
    "sfPvUci": [
      "b4a2",
      "g6b1",
      "a2c1",
      "b1h7",
      "c1a2",
      "h7f5",
      "a2c1",
      "f5b1"
    ],
    "sfPvSan": [
      "Na2",
      "Bb1",
      "Nc1",
      "Bh7",
      "Na2",
      "Bf5",
      "Nc1",
      "Bb1"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #un4hi · game lmBYiOms",
      "puzzleId": "un4hi",
      "gameId": "lmBYiOms",
      "url": "https://lichess.org/training/un4hi"
    },
    "rating": 1228,
    "themes": [
      "crushing",
      "endgame",
      "long",
      "trappedPiece"
    ]
  },
  {
    "id": "eval-0VGtZ-before",
    "fen": "2rq2k1/1p3rp1/pb1p2Q1/8/1P6/8/1B3PPP/R4RK1 b - - 0 26",
    "playerColor": "b",
    "title": "Middlegame position · Tournament",
    "sfEvalCp": -65,
    "sfMate": null,
    "symbol": "⩱",
    "sfBestSan": "Qe7",
    "sfBestUci": "d8e7",
    "sfPvUci": [
      "d8e7",
      "g6g4",
      "c8c2",
      "b2d4",
      "c2c4",
      "a1d1",
      "c4b4",
      "g4c8"
    ],
    "sfPvSan": [
      "Qe7",
      "Qg4",
      "Rc2",
      "Bd4",
      "Rc4",
      "Rad1",
      "Rxb4",
      "Qc8+"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #0VGtZ · game 0Jpgkcw4",
      "puzzleId": "0VGtZ",
      "gameId": "0Jpgkcw4",
      "url": "https://lichess.org/training/0VGtZ"
    },
    "rating": 1824,
    "themes": [
      "advantage",
      "fork",
      "long",
      "middlegame",
      "sacrifice"
    ]
  },
  {
    "id": "eval-Qwr3N-after",
    "fen": "8/8/n7/P1p3p1/1PP2p2/3N1k1P/3K4/8 b - - 0 57",
    "playerColor": "b",
    "title": "Endgame position · Expert",
    "sfEvalCp": -182,
    "sfMate": null,
    "symbol": "∓",
    "sfBestSan": "cxb4",
    "sfBestUci": "c5b4",
    "sfPvUci": [
      "c5b4",
      "c4c5",
      "f3g3",
      "c5c6",
      "f4f3",
      "d3c5",
      "a6c5",
      "c6c7"
    ],
    "sfPvSan": [
      "cxb4",
      "c5",
      "Kg3",
      "c6",
      "f3",
      "Nc5",
      "Nxc5",
      "c7"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #Qwr3N · game XrRfveXW",
      "puzzleId": "Qwr3N",
      "gameId": "XrRfveXW",
      "url": "https://lichess.org/training/Qwr3N"
    },
    "rating": 2591,
    "themes": [
      "crushing",
      "endgame",
      "knightEndgame",
      "short"
    ]
  },
  {
    "id": "eval-I674c-after",
    "fen": "8/8/1P4k1/3K4/6n1/8/7b/5R2 b - - 0 64",
    "playerColor": "b",
    "title": "Endgame position · Starter",
    "sfEvalCp": -174,
    "sfMate": null,
    "symbol": "∓",
    "sfBestSan": "Ne3+",
    "sfBestUci": "g4e3",
    "sfPvUci": [
      "g4e3",
      "d5c6",
      "e3f1",
      "c6b7",
      "f1e3",
      "b7a8",
      "e3d5",
      "b6b7"
    ],
    "sfPvSan": [
      "Ne3+",
      "Kc6",
      "Nxf1",
      "Kb7",
      "Ne3",
      "Ka8",
      "Nd5",
      "b7"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #I674c · game pcKYoo6H",
      "puzzleId": "I674c",
      "gameId": "pcKYoo6H",
      "url": "https://lichess.org/training/I674c"
    },
    "rating": 677,
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "short"
    ]
  },
  {
    "id": "eval-IEl1z-after",
    "fen": "6k1/R1R3p1/7p/3N3n/6KP/1r6/6P1/4r3 b - - 9 37",
    "playerColor": "b",
    "title": "Endgame position · Expert",
    "sfEvalCp": 0,
    "sfMate": -2,
    "symbol": "-+",
    "sfBestSan": "Rg3+",
    "sfBestUci": "b3g3",
    "sfPvUci": [
      "b3g3",
      "g4h5",
      "e1e5"
    ],
    "sfPvSan": [
      "Rg3+",
      "Kxh5",
      "Re5#"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #IEl1z · game AYjKDG0z",
      "puzzleId": "IEl1z",
      "gameId": "AYjKDG0z",
      "url": "https://lichess.org/training/IEl1z"
    },
    "rating": 2085,
    "themes": [
      "endgame",
      "mate",
      "mateIn2",
      "sacrifice",
      "short"
    ]
  },
  {
    "id": "eval-v6eOn-after",
    "fen": "2r3k1/5p1p/6p1/P4n2/1N1b1P2/5Q2/5P1P/6K1 b - - 2 32",
    "playerColor": "b",
    "title": "Endgame position · Starter",
    "sfEvalCp": -620,
    "sfMate": null,
    "symbol": "-+",
    "sfBestSan": "Rc1+",
    "sfBestUci": "c8c1",
    "sfPvUci": [
      "c8c1",
      "g1g2",
      "f5h4",
      "g2h3",
      "h4f3",
      "a5a6",
      "f7f5",
      "b4d5"
    ],
    "sfPvSan": [
      "Rc1+",
      "Kg2",
      "Nh4+",
      "Kh3",
      "Nxf3",
      "a6",
      "f5",
      "Nd5"
    ],
    "sfDepth": 10,
    "source": {
      "label": "Lichess CC0 puzzle #v6eOn · game 158F9J2O",
      "puzzleId": "v6eOn",
      "gameId": "158F9J2O",
      "url": "https://lichess.org/training/v6eOn"
    },
    "rating": 898,
    "themes": [
      "crushing",
      "endgame",
      "fork",
      "long"
    ]
  }
]);

export const BLINDFOLD_DRILL_BANK = Object.freeze([
  {
    "id": "bf-cc0-003IM",
    "title": "Endgame position · IamthechampionCN vs Phutressniak",
    "difficulty": "Starter",
    "pgn": "[Event \"Lichess Blitz game\"]\n[Site \"https://lichess.org/7CNJ1GaI\"]\n[White \"IamthechampionCN\"]\n[Black \"Phutressniak\"]\n[Result \"*\"]\n\n1. e4 c6 2. Nf3 d5 3. d3 Bg4 4. h3 Bxf3 5. Qxf3 e6 6. g3 Nd7 7. Bg2 Ngf6 8. O-O Bd6 9. Nd2 O-O 10. d4 e5 11. exd5 exd4 12. Nc4 Ne5 13. Nxe5 Bxe5 14. dxc6 bxc6 15. Qxc6 Rc8 16. Qa4 Qc7 17. Re1 Rfe8 18. Bg5 Re6 19. f4 Bd6 20. Rxe6 fxe6 21. Kh2 Qxc2 22. Qxd4 Be7 23. Re1 Kf7 24. Qe5 Rc6 25. Re2 Qc4 26. Bxc6 Qxc6 27. Bxf6 Bxf6 28. Qe3 a6 29. Rd2 h5 30. Qe2 h4 31. g4 Qa4 32. b3 Qxf4+ 33. Kh1 Qg3 34. Qg2 *",
    "baseFen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "sideToMove": "b",
    "bestSan": "Qe1+",
    "bestUci": "g3e1",
    "bestEvalCp": -592,
    "bestMate": null,
    "bestPvUci": [
      "g3e1",
      "g2g1",
      "e1d2",
      "g1b1",
      "d2d5",
      "h1g1"
    ],
    "plies": 67,
    "source": {
      "label": "Lichess CC0 game · IamthechampionCN vs Phutressniak (puzzle #003IM)",
      "puzzleId": "003IM",
      "gameId": "7CNJ1GaI",
      "url": "https://lichess.org/training/003IM",
      "gameUrl": "https://lichess.org/7CNJ1GaI"
    },
    "rating": 1096,
    "themes": [
      "crushing",
      "deflection",
      "endgame",
      "master",
      "short"
    ]
  },
  {
    "id": "bf-cc0-J2gV1",
    "title": "Endgame position · Chesssifi vs dane4ka_krasava",
    "difficulty": "Expert",
    "pgn": "[Event \"Lichess Rapid game\"]\n[Site \"https://lichess.org/TbELzz9i\"]\n[White \"Chesssifi\"]\n[Black \"dane4ka_krasava\"]\n[Result \"*\"]\n\n1. d4 e6 2. c4 d5 3. Nc3 Bb4 4. a3 Bxc3+ 5. bxc3 Nc6 6. Nf3 h6 7. Qc2 Nf6 8. cxd5 exd5 9. Bf4 O-O 10. e3 a6 11. Bd3 Bg4 12. Ne5 Nxe5 13. Bxe5 Ne4 14. Bxe4 dxe4 15. Qxe4 Qg5 16. h4 Qf5 17. Qxf5 Bxf5 18. Bxc7 Rac8 19. Ba5 b6 20. Bb4 Rfe8 21. Kd2 b5 22. f3 Be6 23. a4 Bc4 24. axb5 Bxb5 25. e4 f5 26. exf5 Re2+ 27. Kd1 Rxg2 28. f4 *",
    "baseFen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "sideToMove": "b",
    "bestSan": "Re8",
    "bestUci": "c8e8",
    "bestEvalCp": -194,
    "bestMate": null,
    "bestPvUci": [
      "c8e8",
      "f5f6",
      "e8e2",
      "d4d5",
      "e2b2",
      "d1c1"
    ],
    "plies": 55,
    "source": {
      "label": "Lichess CC0 game · Chesssifi vs dane4ka_krasava (puzzle #J2gV1)",
      "puzzleId": "J2gV1",
      "gameId": "TbELzz9i",
      "url": "https://lichess.org/training/J2gV1",
      "gameUrl": "https://lichess.org/TbELzz9i"
    },
    "rating": 2044,
    "themes": [
      "advantage",
      "endgame",
      "quietMove",
      "short"
    ]
  },
  {
    "id": "bf-cc0-3nw81",
    "title": "Endgame position · huseynliteymur1992 vs mehdisey63",
    "difficulty": "Expert",
    "pgn": "[Event \"Lichess Rapid game\"]\n[Site \"https://lichess.org/JqeG4j9M\"]\n[White \"huseynliteymur1992\"]\n[Black \"mehdisey63\"]\n[Result \"*\"]\n\n1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. Nf3 O-O 6. e3 c6 7. c5 Nbd7 8. Bd3 b6 9. b4 bxc5 10. bxc5 a5 11. a4 Ba6 12. O-O Bxd3 13. Qxd3 h6 14. Bh4 Ne8 15. Bxe7 Qxe7 16. Rfe1 e5 17. dxe5 Nxe5 18. Nxe5 Qxe5 19. Qd4 Qxd4 20. exd4 Nf6 21. Rab1 Rab8 22. Rb6 Rfc8 23. Re7 Kf8 24. Ra7 Re8 25. g3 Rxb6 26. cxb6 Rb8 27. b7 Ke7 28. Nb1 Ne8 29. Nd2 Nd6 30. Rxa5 Rxb7 31. Nf3 Ne4 32. Ne5 Rc7 33. Ra8 f6 34. Ra7 Rxa7 35. Nxc6+ Kd6 36. Nxa7 Nc3 37. a5 *",
    "baseFen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "sideToMove": "b",
    "bestSan": "Kc7",
    "bestUci": "d6c7",
    "bestEvalCp": -262,
    "bestMate": null,
    "bestPvUci": [
      "d6c7",
      "g1g2",
      "c7b7",
      "g2f3",
      "b7a7",
      "f3g4"
    ],
    "plies": 73,
    "source": {
      "label": "Lichess CC0 game · huseynliteymur1992 vs mehdisey63 (puzzle #3nw81)",
      "puzzleId": "3nw81",
      "gameId": "JqeG4j9M",
      "url": "https://lichess.org/training/3nw81",
      "gameUrl": "https://lichess.org/JqeG4j9M"
    },
    "rating": 2345,
    "themes": [
      "crushing",
      "endgame",
      "knightEndgame",
      "long"
    ]
  },
  {
    "id": "bf-cc0-2WEql",
    "title": "Middlegame position · typhpigeat vs PredatorGuy",
    "difficulty": "Tournament",
    "pgn": "[Event \"Lichess Rapid game\"]\n[Site \"https://lichess.org/I88e2KnX\"]\n[White \"typhpigeat\"]\n[Black \"PredatorGuy\"]\n[Result \"*\"]\n\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. O-O Nh6 5. d3 Nd4 6. Nxd4 Bxd4 7. c3 Bc5 8. b4 Bb6 9. a4 a5 10. b5 Qf6 11. Nd2 O-O 12. Nf3 c6 13. Bg5 Qg6 14. Qd2 d5 15. exd5 cxd5 16. Bxd5 Bg4 17. Nxe5 Qh5 18. Bxh6 Qxe5 19. Bxb7 Rad8 20. Bf4 Qf5 21. Be4 Qh5 22. d4 f5 23. Bc6 h6 24. h3 Be2 25. Rfe1 Bc4 26. Qe3 g5 27. Be5 f4 28. Qf3 Qg6 29. Be4 Qe8 30. Bc6 Qe6 31. Qg4 Qg6 32. Be4 Qf7 33. f3 *",
    "baseFen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "sideToMove": "b",
    "bestSan": "Be6",
    "bestUci": "c4e6",
    "bestEvalCp": -284,
    "bestMate": null,
    "bestPvUci": [
      "c4e6",
      "e5c7",
      "e6g4",
      "c7b6",
      "g4f5",
      "b6a5"
    ],
    "plies": 65,
    "source": {
      "label": "Lichess CC0 game · typhpigeat vs PredatorGuy (puzzle #2WEql)",
      "puzzleId": "2WEql",
      "gameId": "I88e2KnX",
      "url": "https://lichess.org/training/2WEql",
      "gameUrl": "https://lichess.org/I88e2KnX"
    },
    "rating": 1664,
    "themes": [
      "advantage",
      "middlegame",
      "short",
      "trappedPiece"
    ]
  },
  {
    "id": "bf-cc0-gEPSX",
    "title": "Opening position · rahmathidayat vs yarbalash",
    "difficulty": "Expert",
    "pgn": "[Event \"Lichess Blitz game\"]\n[Site \"https://lichess.org/D8w0VLdO\"]\n[White \"rahmathidayat\"]\n[Black \"yarbalash\"]\n[Result \"*\"]\n\n1. e4 d6 2. Nf3 Bg4 3. Bc4 Nf6 4. Nc3 Nc6 5. O-O Nd4 6. e5 Nxf3+ 7. gxf3 Bh5 8. exf6 gxf6 9. Qe2 Rg8+ 10. Kh1 Qd7 11. Ne4 *",
    "baseFen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "sideToMove": "b",
    "bestSan": "Qf5",
    "bestUci": "d7f5",
    "bestEvalCp": -793,
    "bestMate": null,
    "bestPvUci": [
      "d7f5",
      "e4f6",
      "f5f6",
      "c4d5",
      "c7c6",
      "f1g1"
    ],
    "plies": 21,
    "source": {
      "label": "Lichess CC0 game · rahmathidayat vs yarbalash (puzzle #gEPSX)",
      "puzzleId": "gEPSX",
      "gameId": "D8w0VLdO",
      "url": "https://lichess.org/training/gEPSX",
      "gameUrl": "https://lichess.org/D8w0VLdO"
    },
    "rating": 2555,
    "themes": [
      "crushing",
      "defensiveMove",
      "long",
      "opening"
    ]
  },
  {
    "id": "bf-cc0-V2SB0",
    "title": "Opening position · marianpiticut29 vs dr_s_strange",
    "difficulty": "Starter",
    "pgn": "[Event \"Lichess Rapid game\"]\n[Site \"https://lichess.org/oqveLjLp\"]\n[White \"marianpiticut29\"]\n[Black \"dr_s_strange\"]\n[Result \"*\"]\n\n1. Nf3 c6 2. c4 d5 3. e3 Bg4 4. h3 Bh5 5. Qb3 Bxf3 6. Qxb7 Bxg2 7. Bxg2 Nd7 8. Qxc6 e6 9. cxd5 exd5 10. Qxd5 Ngf6 11. Qg5 Rc8 12. Nc3 Be7 13. Qxg7 *",
    "baseFen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "sideToMove": "b",
    "bestSan": "Rg8",
    "bestUci": "h8g8",
    "bestEvalCp": -338,
    "bestMate": null,
    "bestPvUci": [
      "h8g8",
      "g7h6",
      "g8g2",
      "d2d4",
      "d8a5",
      "h6f4"
    ],
    "plies": 25,
    "source": {
      "label": "Lichess CC0 game · marianpiticut29 vs dr_s_strange (puzzle #V2SB0)",
      "puzzleId": "V2SB0",
      "gameId": "oqveLjLp",
      "url": "https://lichess.org/training/V2SB0",
      "gameUrl": "https://lichess.org/oqveLjLp"
    },
    "rating": 1294,
    "themes": [
      "advantage",
      "opening",
      "short"
    ]
  },
  {
    "id": "bf-cc0-6zIYF",
    "title": "Opening position · Mr_HarryPotter vs mathav",
    "difficulty": "Tournament",
    "pgn": "[Event \"Lichess Rapid game\"]\n[Site \"https://lichess.org/8KbHcLhA\"]\n[White \"Mr_HarryPotter\"]\n[Black \"mathav\"]\n[Result \"*\"]\n\n1. f4 Nf6 2. Nf3 b6 3. b3 Bb7 4. e3 d5 5. Bb2 e6 6. Bb5+ Nbd7 7. O-O Be7 8. Ne5 O-O 9. Nxd7 Nxd7 10. d3 *",
    "baseFen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "sideToMove": "b",
    "bestSan": "c6",
    "bestUci": "c7c6",
    "bestEvalCp": -563,
    "bestMate": null,
    "bestPvUci": [
      "c7c6",
      "d1g4",
      "d7f6",
      "g4g3",
      "c6b5",
      "f4f5"
    ],
    "plies": 19,
    "source": {
      "label": "Lichess CC0 game · Mr_HarryPotter vs mathav (puzzle #6zIYF)",
      "puzzleId": "6zIYF",
      "gameId": "8KbHcLhA",
      "url": "https://lichess.org/training/6zIYF",
      "gameUrl": "https://lichess.org/8KbHcLhA"
    },
    "rating": 1692,
    "themes": [
      "crushing",
      "opening",
      "short"
    ]
  },
  {
    "id": "bf-cc0-I0z9q",
    "title": "Endgame position · Twiny79 vs Ingglorioso",
    "difficulty": "Club",
    "pgn": "[Event \"Lichess Rapid game\"]\n[Site \"https://lichess.org/tz2XMDfk\"]\n[White \"Twiny79\"]\n[Black \"Ingglorioso\"]\n[Result \"*\"]\n\n1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 a6 5. Nc3 Nc6 6. Be2 Nf6 7. h3 e6 8. g4 Be7 9. g5 Nd7 10. Bc4 Bxg5 11. Nxe6 fxe6 12. Qh5+ g6 13. Qxg5 Qxg5 14. Bxg5 O-O 15. Bxe6+ Kg7 16. O-O-O Nde5 17. Bxc8 Raxc8 18. f4 Nf3 19. Rxd6 Nxg5 20. fxg5 Rf7 21. h4 Rcc7 22. Nd5 Rcd7 23. Rxd7 Rxd7 24. c3 Ne5 25. Rd1 Nf3 26. Nf6 Rxd1+ 27. Kxd1 Nxh4 28. Ke2 h6 29. e5 hxg5 30. c4 Kf7 31. b4 Ke6 32. Ng4 Nf5 33. Kd3 Ne7 34. a4 Nc6 35. b5 axb5 36. axb5 *",
    "baseFen": "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
    "sideToMove": "b",
    "bestSan": "Nxe5+",
    "bestUci": "c6e5",
    "bestEvalCp": -88,
    "bestMate": null,
    "bestPvUci": [
      "c6e5",
      "g4e5",
      "e6e5",
      "c4c5",
      "e5d5",
      "c5c6"
    ],
    "plies": 71,
    "source": {
      "label": "Lichess CC0 game · Twiny79 vs Ingglorioso (puzzle #I0z9q)",
      "puzzleId": "I0z9q",
      "gameId": "tz2XMDfk",
      "url": "https://lichess.org/training/I0z9q",
      "gameUrl": "https://lichess.org/tz2XMDfk"
    },
    "rating": 1615,
    "themes": [
      "crushing",
      "endgame",
      "knightEndgame",
      "veryLong"
    ]
  }
]);

export const THINKING_PROCESS_BANK = Object.freeze([
  {
    "id": "prophylaxis-l8C02",
    "title": "Endgame position · Club",
    "fen": "4r2k/p2R2p1/1p5p/8/1P1Q1P2/P5PK/4q3/8 b - - 12 55",
    "lastMoveSan": "Kh3",
    "lastMoveUci": "g2h3",
    "playerColor": "b",
    "sfBestSan": "Qh5+",
    "sfBestUci": "e2h5",
    "sfEvalCp": -527,
    "sfMate": null,
    "sfPvUci": [
      "e2h5",
      "h3g2",
      "e8e2",
      "d4f2",
      "e2f2",
      "g2f2",
      "a7a5",
      "d7d8"
    ],
    "sfPvSan": [
      "Qh5+",
      "Kg2",
      "Re2+",
      "Qf2",
      "Rxf2+",
      "Kxf2",
      "a5",
      "Rd8+"
    ],
    "sfDepth": 10,
    "forcingCount": 8,
    "source": {
      "label": "Lichess CC0 puzzle #l8C02 · game AnfDf3b8",
      "puzzleId": "l8C02",
      "gameId": "AnfDf3b8",
      "url": "https://lichess.org/training/l8C02"
    },
    "rating": 1497,
    "themes": [
      "crushing",
      "endgame",
      "short"
    ]
  },
  {
    "id": "prophylaxis-WZaq9",
    "title": "Endgame position · Tournament",
    "fen": "5k2/2p2p2/1p1p3R/p2P3P/P1B2P1K/1P6/8/6r1 b - - 0 38",
    "lastMoveSan": "Rxh6",
    "lastMoveUci": "f6h6",
    "playerColor": "b",
    "sfBestSan": "Kg7",
    "sfBestUci": "f8g7",
    "sfEvalCp": -100,
    "sfMate": null,
    "sfPvUci": [
      "f8g7",
      "h6e6",
      "f7e6",
      "d5e6",
      "g7f6",
      "c4d5",
      "c7c6",
      "e6e7"
    ],
    "sfPvSan": [
      "Kg7",
      "Re6",
      "fxe6",
      "dxe6",
      "Kf6",
      "Bd5",
      "c6",
      "e7"
    ],
    "sfDepth": 10,
    "forcingCount": 3,
    "source": {
      "label": "Lichess CC0 puzzle #WZaq9 · game OxOxbdtM",
      "puzzleId": "WZaq9",
      "gameId": "OxOxbdtM",
      "url": "https://lichess.org/training/WZaq9"
    },
    "rating": 1738,
    "themes": [
      "advantage",
      "endgame",
      "long",
      "trappedPiece"
    ]
  },
  {
    "id": "prophylaxis-4xkqM",
    "title": "Endgame position · Tournament",
    "fen": "5Q2/3k4/3P4/pK6/P6p/8/q7/8 b - - 7 50",
    "lastMoveSan": "Kb5",
    "lastMoveUci": "c4b5",
    "playerColor": "b",
    "sfBestSan": "Qd5+",
    "sfBestUci": "a2d5",
    "sfEvalCp": -656,
    "sfMate": null,
    "sfPvUci": [
      "a2d5",
      "b5b6",
      "d5d6",
      "f8d6",
      "d7d6",
      "b6a5",
      "d6c5",
      "a5a6"
    ],
    "sfPvSan": [
      "Qd5+",
      "Kb6",
      "Qxd6+",
      "Qxd6+",
      "Kxd6",
      "Kxa5",
      "Kc5",
      "Ka6"
    ],
    "sfDepth": 10,
    "forcingCount": 10,
    "source": {
      "label": "Lichess CC0 puzzle #4xkqM · game IAlFWgxj",
      "puzzleId": "4xkqM",
      "gameId": "IAlFWgxj",
      "url": "https://lichess.org/training/4xkqM"
    },
    "rating": 1710,
    "themes": [
      "crushing",
      "endgame",
      "long",
      "queenEndgame"
    ]
  },
  {
    "id": "prophylaxis-r5a4x",
    "title": "Middlegame position · Club",
    "fen": "3r1kbQ/p5r1/5p2/1B4b1/8/1P6/P1P2P2/1K2R3 b - - 0 35",
    "lastMoveSan": "Bxb5",
    "lastMoveUci": "c4b5",
    "playerColor": "b",
    "sfBestSan": "Rh7",
    "sfBestUci": "g7h7",
    "sfEvalCp": -377,
    "sfMate": null,
    "sfPvUci": [
      "g7h7",
      "e1h1",
      "h7h8",
      "h1h8",
      "d8d1",
      "b1b2",
      "g5c1",
      "b2c3"
    ],
    "sfPvSan": [
      "Rh7",
      "Rh1",
      "Rxh8",
      "Rxh8",
      "Rd1+",
      "Kb2",
      "Bc1+",
      "Kc3"
    ],
    "sfDepth": 10,
    "forcingCount": 5,
    "source": {
      "label": "Lichess CC0 puzzle #r5a4x · game ug5a81O9",
      "puzzleId": "r5a4x",
      "gameId": "ug5a81O9",
      "url": "https://lichess.org/training/r5a4x"
    },
    "rating": 1325,
    "themes": [
      "advantage",
      "middlegame",
      "short",
      "trappedPiece"
    ]
  },
  {
    "id": "prophylaxis-19o30",
    "title": "Endgame position · Club",
    "fen": "8/1R5P/8/5K2/8/2k5/1p6/7r b - - 7 71",
    "lastMoveSan": "Rb7",
    "lastMoveUci": "b8b7",
    "playerColor": "b",
    "sfBestSan": "Rxh7",
    "sfBestUci": "h1h7",
    "sfEvalCp": -475,
    "sfMate": null,
    "sfPvUci": [
      "h1h7",
      "b7b2",
      "c3b2",
      "f5f4",
      "h7d7",
      "f4f5"
    ],
    "sfPvSan": [
      "Rxh7",
      "Rxb2",
      "Kxb2",
      "Kf4",
      "Rd7",
      "Kf5"
    ],
    "sfDepth": 10,
    "forcingCount": 7,
    "source": {
      "label": "Lichess CC0 puzzle #19o30 · game pVDLvGlr",
      "puzzleId": "19o30",
      "gameId": "pVDLvGlr",
      "url": "https://lichess.org/training/19o30"
    },
    "rating": 1566,
    "themes": [
      "crushing",
      "endgame",
      "rookEndgame",
      "short"
    ]
  },
  {
    "id": "prophylaxis-HOMHp",
    "title": "Endgame position · Tournament",
    "fen": "8/1r3p1R/4p1p1/2k3P1/1p2K3/8/4B3/8 b - - 0 51",
    "lastMoveSan": "Rxh7",
    "lastMoveUci": "h1h7",
    "playerColor": "b",
    "sfBestSan": "f5+",
    "sfBestUci": "f7f5",
    "sfEvalCp": -227,
    "sfMate": null,
    "sfPvUci": [
      "f7f5",
      "g5f6",
      "b7h7",
      "e4e5",
      "h7d7",
      "e2f3",
      "b4b3",
      "f3e4"
    ],
    "sfPvSan": [
      "f5+",
      "gxf6",
      "Rxh7",
      "Ke5",
      "Rd7",
      "Bf3",
      "b3",
      "Be4"
    ],
    "sfDepth": 10,
    "forcingCount": 2,
    "source": {
      "label": "Lichess CC0 puzzle #HOMHp · game RcfbUwhg",
      "puzzleId": "HOMHp",
      "gameId": "RcfbUwhg",
      "url": "https://lichess.org/training/HOMHp"
    },
    "rating": 1867,
    "themes": [
      "crushing",
      "discoveredAttack",
      "endgame",
      "short"
    ]
  },
  {
    "id": "prophylaxis-izZbx",
    "title": "Endgame position · Tournament",
    "fen": "7k/5R2/3p2Q1/p1p4p/4P1P1/3P2K1/1r6/3q1B2 b - - 2 40",
    "lastMoveSan": "Kg3",
    "lastMoveUci": "h2g3",
    "playerColor": "b",
    "sfBestSan": "Qe1+",
    "sfBestUci": "d1e1",
    "sfEvalCp": -688,
    "sfMate": null,
    "sfPvUci": [
      "d1e1",
      "g3f4",
      "b2f2",
      "f4g5",
      "e1e3",
      "f7f4",
      "e3f4",
      "g5h4"
    ],
    "sfPvSan": [
      "Qe1+",
      "Kf4",
      "Rf2+",
      "Kg5",
      "Qe3+",
      "Rf4",
      "Qxf4+",
      "Kh4"
    ],
    "sfDepth": 10,
    "forcingCount": 13,
    "source": {
      "label": "Lichess CC0 puzzle #izZbx · game f5q50U4R",
      "puzzleId": "izZbx",
      "gameId": "f5q50U4R",
      "url": "https://lichess.org/training/izZbx"
    },
    "rating": 1886,
    "themes": [
      "crushing",
      "endgame",
      "long"
    ]
  },
  {
    "id": "prophylaxis-R729e",
    "title": "Endgame position · Tournament",
    "fen": "8/p4n2/4k3/1p4P1/5p1P/1P1K1P2/P7/8 w - - 1 42",
    "lastMoveSan": "Ke6",
    "lastMoveUci": "d5e6",
    "playerColor": "w",
    "sfBestSan": "Ke4",
    "sfBestUci": "d3e4",
    "sfEvalCp": 157,
    "sfMate": null,
    "sfPvUci": [
      "d3e4",
      "a7a5",
      "e4f4",
      "f7d6"
    ],
    "sfPvSan": [
      "Ke4",
      "a5",
      "Kxf4",
      "Nd6"
    ],
    "sfDepth": 10,
    "forcingCount": 2,
    "source": {
      "label": "Lichess CC0 puzzle #R729e · game XoqdZRoA",
      "puzzleId": "R729e",
      "gameId": "XoqdZRoA",
      "url": "https://lichess.org/training/R729e"
    },
    "rating": 1828,
    "themes": [
      "crushing",
      "endgame",
      "knightEndgame",
      "short"
    ]
  }
]);
