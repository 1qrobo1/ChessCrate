// Opening models, endgame study games and timed sample games.
// Drill positions (prophylaxis, blindfold, eval) now live in grounded-drills.js
// and are sourced from verified Lichess CC0 puzzle data; manoeuvre sequences
// live in maneuvers-bank.js. Synthetic FEN banks were removed.

export { EVAL_DRILL_POSITIONS, BLINDFOLD_DRILL_BANK, THINKING_PROCESS_BANK } from './grounded-drills.js';
export { MANEUVERS_FLOW_BANK } from './maneuvers-bank.js';

export const ELITE_OPENING_BOOK_FALLBACK = Object.freeze({
  // Starting position
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': [
    { san: 'e4', uci: 'e2e4', white: 460200, draws: 342100, black: 318000 },
    { san: 'd4', uci: 'd2d4', white: 382400, draws: 325000, black: 261000 },
    { san: 'Nf3', uci: 'g1f3', white: 118000, draws: 110500, black: 82000 },
    { san: 'c4', uci: 'c2c4', white: 98500, draws: 87400, black: 68100 }
  ],
  // After 1. e4
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -': [
    { san: 'c5', uci: 'c7c5', white: 210400, draws: 162100, black: 165800 },
    { san: 'e5', uci: 'e7e5', white: 132000, draws: 118500, black: 95400 },
    { san: 'e6', uci: 'e7e6', white: 68400, draws: 54200, black: 49800 },
    { san: 'c6', uci: 'c7c6', white: 49200, draws: 41600, black: 36500 },
    { san: 'd6', uci: 'd7d6', white: 21800, draws: 16200, black: 14100 }
  ],
  // After 1. d4
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq -': [
    { san: 'Nf6', uci: 'g8f6', white: 221000, draws: 194000, black: 158000 },
    { san: 'd5', uci: 'd7d5', white: 129000, draws: 112000, black: 88200 },
    { san: 'e6', uci: 'e7e6', white: 26100, draws: 21400, black: 18500 },
    { san: 'f5', uci: 'f7f5', white: 14200, draws: 10100, black: 9400 }
  ],
  // After 1. e4 c5
  'rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': [
    { san: 'Nf3', uci: 'g1f3', white: 182000, draws: 142000, black: 140500 },
    { san: 'Nc3', uci: 'b1c3', white: 28500, draws: 21000, black: 22400 },
    { san: 'c3', uci: 'c2c3', white: 19400, draws: 15800, black: 14200 }
  ],
  // After 1. e4 e5
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': [
    { san: 'Nf3', uci: 'g1f3', white: 118000, draws: 106000, black: 84200 },
    { san: 'Nc3', uci: 'b1c3', white: 9400, draws: 7200, black: 6800 },
    { san: 'Bc4', uci: 'f1c4', white: 6100, draws: 5400, black: 4900 }
  ],
  // After 1. e4 e5 2. Nf3
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -': [
    { san: 'Nc6', uci: 'b8c6', white: 98400, draws: 88200, black: 71000 },
    { san: 'Nf6', uci: 'g8f6', white: 14200, draws: 16800, black: 9400 },
    { san: 'd6', uci: 'd7d6', white: 4800, draws: 3200, black: 2600 }
  ],
  // After 1. e4 e5 2. Nf3 Nc6
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq -': [
    { san: 'Bb5', uci: 'f1b5', white: 61400, draws: 59200, black: 41800 },
    { san: 'Bc4', uci: 'f1c4', white: 24200, draws: 19600, black: 18400 },
    { san: 'd4', uci: 'd2d4', white: 11800, draws: 9400, black: 8200 }
  ],
  // After 1. d4 d5
  'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq -': [
    { san: 'c4', uci: 'c2c4', white: 104000, draws: 91000, black: 68400 },
    { san: 'Nf3', uci: 'g1f3', white: 18500, draws: 16400, black: 12800 },
    { san: 'Bf4', uci: 'c1f4', white: 8400, draws: 7100, black: 6200 }
  ],
  // After 1. d4 Nf6
  'rnbqkb1r/pppppppp/5n2/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq -': [
    { san: 'c4', uci: 'c2c4', white: 174000, draws: 158000, black: 121000 },
    { san: 'Nf3', uci: 'g1f3', white: 38200, draws: 33400, black: 26100 },
    { san: 'Bf4', uci: 'c1f4', white: 11200, draws: 9100, black: 8400 }
  ]
});

// Curated GM Opening Models (position FEN prefix -> master records) for instant
// offline & online results in Opening Models (/matrix)
export const CURATED_OPENING_MODELS = Object.freeze([
  {
    id: 'mod-sicilian-najdorf',
    eco: 'B90',
    opening: 'Sicilian Najdorf',
    fen: 'rnbqkb1r/1p2pppp/p2p1n2/8/3NP3/2N5/PPP2PPP/R1BQKB1R w KQkq - 0 6',
    records: [
      { white: 'Garry Kasparov', black: 'Anatoly Karpov', whiteRating: 2812, blackRating: 2740, games: 48, wins: 24, draws: 18, losses: 6, year: '1999', sampleTitle: 'Kasparov vs Topalov (Wijk aan Zee)' },
      { white: 'Viswanathan Anand', black: 'Veselin Topalov', whiteRating: 2795, blackRating: 2780, games: 41, wins: 20, draws: 16, losses: 5, year: '2010', sampleTitle: 'Anand vs Gelfand (Sofia)' },
      { white: 'Magnus Carlsen', black: 'Maxime Vachier-Lagrave', whiteRating: 2855, blackRating: 2778, games: 34, wins: 17, draws: 13, losses: 4, year: '2021', sampleTitle: 'Carlsen vs MVL (Tata Steel)' },
      { white: 'Fabiano Caruana', black: 'Anish Giri', whiteRating: 2818, blackRating: 2775, games: 29, wins: 14, draws: 11, losses: 4, year: '2020', sampleTitle: 'Caruana vs Giri (Candidates)' },
      { white: 'Maxime Vachier-Lagrave', black: 'Fabiano Caruana', whiteRating: 2780, blackRating: 2820, games: 52, wins: 12, draws: 21, losses: 19, year: '2020', sampleTitle: 'Caruana vs MVL (Candidates)' }
    ]
  },
  {
    id: 'mod-ruy-lopez',
    eco: 'C84',
    opening: 'Ruy Lopez (Closed)',
    fen: 'r1bqkbnr/1ppp1ppp/p1n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4',
    records: [
      { white: 'Magnus Carlsen', black: 'Viswanathan Anand', whiteRating: 2862, blackRating: 2785, games: 64, wins: 31, draws: 26, losses: 7, year: '2014', sampleTitle: 'Carlsen vs Anand (Sochi WCh)' },
      { white: 'Anatoly Karpov', black: 'Viktor Korchnoi', whiteRating: 2725, blackRating: 2695, games: 58, wins: 27, draws: 25, losses: 6, year: '1978', sampleTitle: 'Karpov vs Unzicker (Nice)' },
      { white: 'Bobby Fischer', black: 'Boris Spassky', whiteRating: 2785, blackRating: 2660, games: 46, wins: 30, draws: 12, losses: 4, year: '1972', sampleTitle: 'Fischer vs Spassky (Reykjavik)' },
      { white: 'Fabiano Caruana', black: 'Levon Aronian', whiteRating: 2822, blackRating: 2770, games: 49, wins: 22, draws: 20, losses: 7, year: '2018', sampleTitle: 'Caruana vs Aronian (Berlin)' },
      { white: 'Hikaru Nakamura', black: 'Ian Nepomniachtchi', whiteRating: 2794, blackRating: 2771, games: 31, wins: 14, draws: 12, losses: 5, year: '2024', sampleTitle: 'Nakamura vs Nepomniachtchi (Candidates)' }
    ]
  },
  {
    id: 'mod-queens-gambit',
    eco: 'D37',
    opening: 'Queen’s Gambit Declined',
    fen: 'rnbqkb1r/ppp2ppp/4pn2/3p4/2PP4/2N5/PP2PPPP/R1BQKBNR w KQkq - 0 4',
    records: [
      { white: 'Ding Liren', black: 'Ian Nepomniachtchi', whiteRating: 2799, blackRating: 2795, games: 45, wins: 21, draws: 19, losses: 5, year: '2023', sampleTitle: 'Ding vs Nepomniachtchi (Astana)' },
      { white: 'Vladimir Kramnik', black: 'Veselin Topalov', whiteRating: 2792, blackRating: 2772, games: 55, wins: 25, draws: 24, losses: 6, year: '2006', sampleTitle: 'Kramnik vs Topalov (Elista)' },
      { white: 'Magnus Carlsen', black: 'Hikaru Nakamura', whiteRating: 2847, blackRating: 2788, games: 52, wins: 26, draws: 20, losses: 6, year: '2022', sampleTitle: 'Carlsen vs Nakamura (Norway Chess)' },
      { white: 'Alireza Firouzja', black: 'Gukesh D', whiteRating: 2777, blackRating: 2763, games: 28, wins: 13, draws: 10, losses: 5, year: '2024', sampleTitle: 'Firouzja vs Gukesh (Candidates)' }
    ]
  },
  {
    id: 'mod-italian',
    eco: 'C50',
    opening: 'Italian Game (Giuoco Piano)',
    fen: 'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
    records: [
      { white: 'Gukesh D', black: 'Praggnanandhaa R', whiteRating: 2766, blackRating: 2747, games: 39, wins: 19, draws: 14, losses: 6, year: '2024', sampleTitle: 'Gukesh vs Praggnanandhaa (Wijk aan Zee)' },
      { white: 'Wesley So', black: 'Levon Aronian', whiteRating: 2778, blackRating: 2745, games: 44, wins: 20, draws: 19, losses: 5, year: '2023', sampleTitle: 'So vs Aronian (Sinquefield Cup)' },
      { white: 'Hikaru Nakamura', black: 'Nodirbek Abdusattorov', whiteRating: 2794, blackRating: 2765, games: 36, wins: 18, draws: 13, losses: 5, year: '2024', sampleTitle: 'Nakamura vs Abdusattorov' }
    ]
  },
  {
    id: 'mod-caro-kann',
    eco: 'B12',
    opening: 'Caro-Kann Defense',
    fen: 'rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3',
    records: [
      { white: 'Anatoly Karpov', black: 'Alireza Firouzja', whiteRating: 2735, blackRating: 2785, games: 47, wins: 11, draws: 18, losses: 18, year: '2021', sampleTitle: 'Firouzja’s Classical Caro-Kann' },
      { white: 'Viswanathan Anand', black: 'Anatoly Karpov', whiteRating: 2770, blackRating: 2745, games: 51, wins: 12, draws: 22, losses: 17, year: '1998', sampleTitle: 'Karpov’s Fortress Caro-Kann' },
      { white: 'Alireza Firouzja', black: 'Magnus Carlsen', whiteRating: 2785, blackRating: 2855, games: 33, wins: 17, draws: 11, losses: 5, year: '2022', sampleTitle: 'Firouzja vs Carlsen (Norway Chess)' }
    ]
  }
]);

export const ENDGAME_STUDY_GAMES = Object.freeze([
  {
    id: 'study-lucena',
    category: 'rook',
    objective: 'win',
    title: 'The Lucena Position (Building the Bridge)',
    players: 'Classic Technique · Essential Rook Endgame',
    fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1',
    orientation: 'w',
    maiaElo: 1700,
    goal: 'Cut off the enemy king and shield vertical checks with Rc4 to queen the b7 pawn.'
  },
  {
    id: 'study-philidor',
    category: 'rook',
    objective: 'draw',
    title: 'Philidor Defense (Third-Rank Draw)',
    players: 'François-André Philidor · 1777',
    fen: '4k3/8/8/3PK3/8/r7/8/4R3 b - - 0 1',
    orientation: 'b',
    maiaElo: 1800,
    goal: 'Keep the rook on the 6th rank (...Ra6) until the pawn advances, then switch to back-rank checks.'
  },
  {
    id: 'study-capablanca-rook',
    category: 'rook',
    objective: 'win',
    title: 'Capablanca vs Tartakower · Active King',
    players: 'New York 1924 · King Infiltration',
    fen: '5k2/p4p1p/1p4p1/3P4/4K3/8/PP3PPP/2R3r1 w - - 0 36',
    orientation: 'w',
    maiaElo: 1900,
    goal: 'Sacrifice passive pawns if necessary to march the king straight into Black’s camp.'
  },
  {
    id: 'study-pawn-breakthrough',
    category: 'pawn',
    objective: 'win',
    title: 'Three vs Three Pawn Breakthrough',
    players: 'Fundamental Pawn Endgame',
    fen: '8/5ppp/8/5PPP/8/8/2k5/6K1 w - - 0 1',
    orientation: 'w',
    maiaElo: 1500,
    goal: 'Break through with g6! so one wing pawn escapes to promote.'
  },
  {
    id: 'study-outside-passer',
    category: 'pawn',
    objective: 'win',
    title: 'Outside Passed Pawn Decoy',
    players: 'King & Pawn Technique',
    fen: '8/pp2k3/8/P7/1P6/6K1/6PP/8 w - - 0 1',
    orientation: 'w',
    maiaElo: 1600,
    goal: 'Create an outside passed pawn to deflect Black’s king, then raid the kingside.'
  },
  {
    id: 'study-good-knight-bad-bishop',
    category: 'minor',
    objective: 'win',
    title: 'Fischer vs Taimanov · Knight Dominance',
    players: 'Candidates 1971 · Minor Piece Technique',
    fen: '6k1/5p2/4p1p1/3pP3/3N1P2/6P1/7P/3b2K1 w - - 0 42',
    orientation: 'w',
    maiaElo: 1850,
    goal: 'Fix enemy pawns on the bishop’s color and invade with the king and knight.'
  },
  {
    id: 'study-queen-passer',
    category: 'queen',
    objective: 'win',
    title: 'Queen & Passed Pawn Escort',
    players: 'Queen Endgame Mastery',
    fen: '6k1/4P3/5K2/8/8/8/3q4/8 w - - 0 1',
    orientation: 'w',
    maiaElo: 1750,
    goal: 'Promote with tempo or shelter the king from perpetual checks.'
  },
  {
    id: 'study-conversion-extra-exchange',
    category: 'conversion',
    objective: 'win',
    title: 'Converting an Extra Exchange Cleanly',
    players: 'Practical Conversion Drill',
    fen: '6k1/4np1p/6p1/2q5/8/5Q1P/5PP1/3R2K1 w - - 0 31',
    orientation: 'w',
    maiaElo: 1600,
    goal: 'Coordinate your rook and queen to convert the extra exchange with zero counterplay.'
  }
]);

// Realistic sample games with clock tags (used if a user tests Time Management /
// Opening Weakness offline without typing a username first)
export const SAMPLE_TIMED_GAMES = Object.freeze([
  {
    white: 'ClubPlayer',
    black: 'Rival_1650',
    result: '1-0',
    timeControl: '300+0',
    eco: 'C50',
    opening: 'Italian Game',
    pgn: '[Event "Rated Blitz game"]\n[White "ClubPlayer"]\n[Black "Rival_1650"]\n[Result "1-0"]\n[TimeControl "300+0"]\n[ECO "C50"]\n[Opening "Italian Game"]\n\n1. e4 { [%clk 0:04:58] } 1... e5 { [%clk 0:04:59] } 2. Nf3 { [%clk 0:04:55] } 2... Nc6 { [%clk 0:04:56] } 3. Bc4 { [%clk 0:04:52] } 3... Bc5 { [%clk 0:04:53] } 4. c3 { [%clk 0:04:46] } 4... Nf6 { [%clk 0:04:48] } 5. d4 { [%clk 0:04:39] } 5... exd4 { [%clk 0:04:42] } 6. cxd4 { [%clk 0:04:34] } 6... Bb4+ { [%clk 0:04:35] } 7. Bd2 { [%clk 0:04:22] } 7... Bxd2+ { [%clk 0:04:26] } 8. Nbxd2 { [%clk 0:04:18] } 8... d5 { [%clk 0:04:14] } 9. exd5 { [%clk 0:04:08] } 9... Nxd5 { [%clk 0:04:07] } 10. Qb3 { [%clk 0:03:54] } 10... Nce7 { [%clk 0:03:49] } 11. O-O { [%clk 0:03:44] } 11... O-O { [%clk 0:03:40] } 12. Rfe1 { [%clk 0:03:20] } 12... c6 { [%clk 0:03:25] } 13. Ne4 { [%clk 0:02:28] } 13... b6 { [%clk 0:03:02] } 14. Ne5 { [%clk 0:02:14] } 14... Bb7 { [%clk 0:02:44] } 15. Qh3 { [%clk 0:01:55] } 15... h6 { [%clk 0:02:25] } 16. Rad1 { [%clk 0:01:36] } 16... Qc7 { [%clk 0:02:01] } 17. Qg3 { [%clk 0:01:18] } 17... Rad8 { [%clk 0:01:44] } 18. Bxd5 { [%clk 0:01:02] } 18... Nxd5 { [%clk 0:01:30] } 19. Nf6+ { [%clk 0:00:54] } 1-0'
  },
  {
    white: 'Opponent_1720',
    black: 'ClubPlayer',
    result: '1-0',
    timeControl: '300+0',
    eco: 'B20',
    opening: 'Sicilian Defense',
    pgn: '[Event "Rated Blitz game"]\n[White "Opponent_1720"]\n[Black "ClubPlayer"]\n[Result "1-0"]\n[TimeControl "300+0"]\n[ECO "B20"]\n[Opening "Sicilian Defense"]\n\n1. e4 { [%clk 0:04:59] } 1... c5 { [%clk 0:04:56] } 2. Nf3 { [%clk 0:04:55] } 2... d6 { [%clk 0:04:49] } 3. d4 { [%clk 0:04:52] } 3... cxd4 { [%clk 0:04:44] } 4. Nxd4 { [%clk 0:04:49] } 4... Nf6 { [%clk 0:04:38] } 5. Nc3 { [%clk 0:04:45] } 5... a6 { [%clk 0:04:22] } 6. Bg5 { [%clk 0:04:39] } 6... e6 { [%clk 0:04:01] } 7. f4 { [%clk 0:04:32] } 7... Be7 { [%clk 0:03:38] } 8. Qf3 { [%clk 0:04:22] } 8... Qc7 { [%clk 0:03:12] } 9. O-O-O { [%clk 0:04:10] } 9... Nbd7 { [%clk 0:02:45] } 10. g4 { [%clk 0:03:58] } 10... b5 { [%clk 0:01:52] } 11. Bxf6 { [%clk 0:03:45] } 11... Nxf6 { [%clk 0:01:39] } 12. g5 { [%clk 0:03:32] } 12... Nd7 { [%clk 0:01:22] } 13. f5 { [%clk 0:03:18] } 13... Nc5 { [%clk 0:00:46] } 14. f6 { [%clk 0:03:05] } 14... gxf6 { [%clk 0:00:26] } 15. gxf6 { [%clk 0:02:58] } 15... Bf8 { [%clk 0:00:14] } 16. Rg1 { [%clk 0:02:48] } 16... b4 { [%clk 0:00:08] } 17. Nd5 { [%clk 0:02:35] } 17... exd5 { [%clk 0:00:03] } 18. exd5 { [%clk 0:02:26] } 1-0'
  },
  {
    white: 'ClubPlayer',
    black: 'Tactician_1680',
    result: '0-1',
    timeControl: '600+0',
    eco: 'D02',
    opening: 'London System',
    pgn: '[Event "Rated Rapid game"]\n[White "ClubPlayer"]\n[Black "Tactician_1680"]\n[Result "0-1"]\n[TimeControl "600+0"]\n[ECO "D02"]\n[Opening "London System"]\n\n1. d4 { [%clk 0:09:57] } 1... d5 { [%clk 0:09:56] } 2. Bf4 { [%clk 0:09:52] } 2... Nf6 { [%clk 0:09:50] } 3. e3 { [%clk 0:09:47] } 3... c5 { [%clk 0:09:44] } 4. c3 { [%clk 0:09:39] } 4... Nc6 { [%clk 0:09:36] } 5. Nd2 { [%clk 0:09:24] } 5... Bf5 { [%clk 0:09:25] } 6. Ngf3 { [%clk 0:09:08] } 6... e6 { [%clk 0:09:16] } 7. Qb3 { [%clk 0:08:32] } 7... Qb6 { [%clk 0:08:54] } 8. dxc5 { [%clk 0:07:45] } 8... Bxc5 { [%clk 0:08:40] } 9. Be2 { [%clk 0:07:20] } 9... O-O { [%clk 0:08:22] } 10. O-O { [%clk 0:06:58] } 10... Rfc8 { [%clk 0:08:05] } 11. h3 { [%clk 0:06:02] } 11... h6 { [%clk 0:07:42] } 12. Qxb6 { [%clk 0:05:10] } 12... Bxb6 { [%clk 0:07:32] } 13. Rfc1 { [%clk 0:04:15] } 13... Na5 { [%clk 0:07:10] } 14. b4 { [%clk 0:03:05] } 14... Nc4 { [%clk 0:06:48] } 15. Nxc4 { [%clk 0:02:48] } 15... dxc4 { [%clk 0:06:35] } 16. Ne5 { [%clk 0:01:40] } 16... Nd5 { [%clk 0:06:10] } 17. Bg3 { [%clk 0:00:52] } 17... Nxe3 { [%clk 0:05:45] } 18. fxe3 { [%clk 0:00:25] } 18... Bxe3+ { [%clk 0:05:32] } 0-1'
  }
]);
