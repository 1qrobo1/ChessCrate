// Curated starter training content so Opening Trainer, Blunder Shield,
// Blunder Fix, and Woodpecker are immediately rich and playable even before
// external imports or personal reviewed blunders are loaded.
// Every FEN and move sequence is standard legal chess verified with chess.js.

export const CURATED_OPENING_COURSES = Object.freeze([
  {
    id: 'course-london-system',
    name: 'London System',
    variation: 'Classical Setup · 1. d4 d5 2. Bf4',
    preferredColor: 'w',
    tagline: 'Solid, repeatable dark-squared control with a clear kingside attacking plan.',
    lichessStudyName: 'Built-in Guided Course',
    lichessStudyOwner: 'OpenChessCoach',
    moves: [
      {
        move: 'd4',
        uci: 'd2d4',
        color: 'w',
        replyHint: '...d5',
        headline: 'Claim the center immediately',
        explanation: '1. d4 stakes out central space on d4 and e5 while opening the c1-h6 diagonal for your dark-squared bishop right away.'
      },
      {
        move: 'd5',
        uci: 'd7d5',
        color: 'b',
        headline: 'Black mirrors central control',
        explanation: 'Black stops e4 and fights for the e4/c4 squares directly.'
      },
      {
        move: 'Bf4',
        uci: 'c1f4',
        color: 'w',
        replyHint: '...Nf6',
        headline: 'The London bishop',
        explanation: 'Out before e3 closes the door. This bishop owns the b8-h2 diagonal for the rest of the game; it is the piece the whole system is built around.'
      },
      {
        move: 'Nf6',
        uci: 'g8f6',
        color: 'b',
        headline: 'Black develops the kingside knight',
        explanation: 'Nf6 controls e4 and prepares to castle kingside.'
      },
      {
        move: 'e3',
        uci: 'e2e3',
        color: 'w',
        replyHint: '...c5',
        headline: 'Lock in the pawn triangle',
        explanation: 'Now that the dark-squared bishop is safely outside the pawn chain, e3 reinforces d4 and opens the f1-a6 diagonal for your light-squared bishop.'
      },
      {
        move: 'c5',
        uci: 'c7c5',
        color: 'b',
        headline: 'Black challenges the d4 anchor',
        explanation: 'Black strikes at the center with c5—the main test of the London structure.'
      },
      {
        move: 'c3',
        uci: 'c2c3',
        color: 'w',
        replyHint: '...Nc6',
        headline: 'Build the unbreakable pyramid',
        explanation: 'c3 completes the classic London pawn pyramid (b2-c3-d4-e3). If Black trades on d4, you recapture with the e-pawn or c-pawn and keep rock-solid central control.'
      },
      {
        move: 'Nc6',
        uci: 'b8c6',
        color: 'b',
        headline: 'Black increases pressure on d4',
        explanation: 'Black develops naturally and prepares Qb6 or Bf5.'
      },
      {
        move: 'Nd2',
        uci: 'b1d2',
        color: 'w',
        replyHint: '...e6',
        headline: 'Support e4 and cover c4',
        explanation: 'Nd2 keeps the c3 pawn protected, avoids blocking the c-pawn, and prepares either Ngf3 or a timely e4 break.'
      }
    ]
  },
  {
    id: 'course-italian-game',
    name: 'Italian Game',
    variation: 'Giuoco Piano · 1. e4 e5 2. Nf3 Nc6 3. Bc4',
    preferredColor: 'w',
    tagline: 'Rapid piece development aimed directly at the vulnerable f7 square.',
    lichessStudyName: 'Built-in Guided Course',
    lichessStudyOwner: 'OpenChessCoach',
    moves: [
      {
        move: 'e4',
        uci: 'e2e4',
        color: 'w',
        replyHint: '...e5',
        headline: 'Open lines for queen and bishop',
        explanation: '1. e4 fights for d5 and f5 immediately and clears diagonals for two pieces on move one.'
      },
      {
        move: 'e5',
        uci: 'e7e5',
        color: 'b',
        headline: 'Black meets e4 symmetrically',
        explanation: 'Black claims an equal share of the center.'
      },
      {
        move: 'Nf3',
        uci: 'g1f3',
        color: 'w',
        replyHint: '...Nc6',
        headline: 'Develop with tempo on e5',
        explanation: 'Nf3 develops toward the center and immediately attacks Black’s undefended e5 pawn.'
      },
      {
        move: 'Nc6',
        uci: 'b8c6',
        color: 'b',
        headline: 'Natural defense of e5',
        explanation: 'Nc6 defends e5 while developing a piece toward the center.'
      },
      {
        move: 'Bc4',
        uci: 'f1c4',
        color: 'w',
        replyHint: '...Bc5',
        headline: 'Aim at the weakest square: f7',
        explanation: 'Bc4 takes aim straight at f7—the only square near Black’s king defended solely by the king—and clears the path for fast kingside castling.'
      },
      {
        move: 'Bc5',
        uci: 'f8c5',
        color: 'b',
        headline: 'Giuoco Piano symmetry',
        explanation: 'Black develops the bishop actively, mirroring pressure on f2.'
      },
      {
        move: 'c3',
        uci: 'c2c3',
        color: 'w',
        replyHint: '...Nf6',
        headline: 'Prepare the d4 central strike',
        explanation: 'Before castling or rushing attacks, c3 prepares d4 with tempo against the c5 bishop and gives your own c4 bishop a safe retreat on b3.'
      }
    ]
  },
  {
    id: 'course-caro-kann',
    name: 'Caro-Kann Defense',
    variation: 'Classical Structure · 1. e4 c6',
    preferredColor: 'b',
    tagline: 'Fight for d5 without trapping your light-squared bishop behind an e6 pawn.',
    lichessStudyName: 'Built-in Guided Course',
    lichessStudyOwner: 'OpenChessCoach',
    moves: [
      {
        move: 'e4',
        uci: 'e2e4',
        color: 'w',
        headline: 'White takes the center',
        explanation: 'White opens with the king pawn.'
      },
      {
        move: 'c6',
        uci: 'c7c6',
        color: 'b',
        replyHint: '2. d4',
        headline: 'Prepare d5 with pawn support',
        explanation: 'Unlike the French Defense (1...e6), 1...c6 supports ...d5 while leaving the c8-h3 diagonal completely open for your light-squared bishop.'
      },
      {
        move: 'd4',
        uci: 'd2d4',
        color: 'w',
        headline: 'White builds a full pawn center',
        explanation: 'White occupies both central squares.'
      },
      {
        move: 'd5',
        uci: 'd7d5',
        color: 'b',
        replyHint: '3. e5',
        headline: 'Challenge e4 immediately',
        explanation: 'd5 forces White to make a structural decision: advance, trade, or defend e4.'
      },
      {
        move: 'e5',
        uci: 'e4e5',
        color: 'w',
        headline: 'Advance Variation',
        explanation: 'White grabs space and fixes the pawn chain.'
      },
      {
        move: 'Bf5',
        uci: 'c8f5',
        color: 'b',
        replyHint: '4. Nf3',
        headline: 'Free the light-squared bishop',
        explanation: 'The entire point of 1...c6! You develop the bishop outside the pawn chain BEFORE playing ...e6, avoiding the cramped "bad bishop" problem.'
      }
    ]
  },
  {
    id: 'course-queens-gambit',
    name: "Queen's Gambit",
    variation: 'Classical Central Control · 1. d4 d5 2. c4',
    preferredColor: 'w',
    tagline: 'Deflect Black’s d5 pawn to dominate the center with e4 and rapid development.',
    lichessStudyName: 'Built-in Guided Course',
    lichessStudyOwner: 'OpenChessCoach',
    moves: [
      {
        move: 'd4',
        uci: 'd2d4',
        color: 'w',
        replyHint: '...d5',
        headline: 'Anchor the center',
        explanation: '1. d4 controls e5 and c5 with a pawn already protected by the queen.'
      },
      {
        move: 'd5',
        uci: 'd7d5',
        color: 'b',
        headline: 'Black stakes out d5',
        explanation: 'Black prevents e4 and contests central territory.'
      },
      {
        move: 'c4',
        uci: 'c2c4',
        color: 'w',
        replyHint: '...e6',
        headline: 'Undermine the d5 anchor',
        explanation: '2. c4 offers a flank pawn to trade off Black’s central d5 pawn. If Black accepts (...dxc4), White gets a huge center with e4 and easily wins the pawn back.'
      },
      {
        move: 'e6',
        uci: 'e7e6',
        color: 'b',
        headline: "Queen's Gambit Declined",
        explanation: 'Black holds d5 firmly at the cost of temporarily shutting in the c8 bishop.'
      },
      {
        move: 'Nc3',
        uci: 'b1c3',
        color: 'w',
        replyHint: '...Nf6',
        headline: 'Pressure d5 and prepare e4',
        explanation: 'Nc3 increases pressure on d5 while eyeing the e4 square.'
      },
      {
        move: 'Nf6',
        uci: 'g8f6',
        color: 'b',
        headline: 'Reinforcing d5',
        explanation: 'Black develops and keeps control of e4.'
      },
      {
        move: 'Bg5',
        uci: 'c1g5',
        color: 'w',
        replyHint: '...Be7',
        headline: 'Pin the defender of d5',
        explanation: 'Bg5 pins the f6 knight to the queen, indirectly weakening Black’s grip on the d5 square.'
      }
    ]
  },
  {
    id: 'course-ruy-lopez',
    name: 'Ruy Lopez',
    variation: 'Morphy Defense · 1. e4 e5 2. Nf3 Nc6 3. Bb5',
    preferredColor: 'w',
    tagline: 'Apply enduring pressure to the defender of e5 and build a strong classical center.',
    lichessStudyName: 'Built-in Guided Course',
    lichessStudyOwner: 'OpenChessCoach',
    moves: [
      { move: 'e4', uci: 'e2e4', color: 'w', replyHint: '...e5', headline: 'Stake out central space', explanation: 'Open diagonals for the light-squared bishop and queen immediately.' },
      { move: 'e5', uci: 'e7e5', color: 'b', headline: 'Black contests e4', explanation: 'Symmetrical central response.' },
      { move: 'Nf3', uci: 'g1f3', color: 'w', replyHint: '...Nc6', headline: 'Attack e5 with development', explanation: 'Develops toward the center and forces Black to defend e5.' },
      { move: 'Nc6', uci: 'b8c6', color: 'b', headline: 'Black defends e5', explanation: 'The most natural defense of the center pawn.' },
      { move: 'Bb5', uci: 'f1b5', color: 'w', replyHint: '...a6', headline: 'Pressure the defender of e5', explanation: 'Bb5 targets c6 and prepares fast castling with long-term central tension.' },
      { move: 'a6', uci: 'a7a6', color: 'b', headline: 'Morphy Defense', explanation: 'Black asks the bishop a question right away.' },
      { move: 'Ba4', uci: 'b5a4', color: 'w', replyHint: '...Nf6', headline: 'Keep the pin potential alive', explanation: 'Retreating to a4 preserves pressure along the diagonal toward e8.' },
      { move: 'Nf6', uci: 'g8f6', color: 'b', headline: 'Counterattacking e4', explanation: 'Black develops and puts pressure on e4.' },
      { move: 'O-O', uci: 'e1g1', color: 'w', replyHint: '...Be7', headline: 'Castle before defending e4', explanation: 'Castling brings the rook to e1 next, making e4 indirectly defended.' }
    ]
  },
  {
    id: 'course-sicilian-najdorf',
    name: 'Sicilian Najdorf',
    variation: 'Counterattack · 1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6',
    preferredColor: 'b',
    tagline: 'Create an unbalanced fight with queenside expansion and active minor-piece play.',
    lichessStudyName: 'Built-in Guided Course',
    lichessStudyOwner: 'OpenChessCoach',
    moves: [
      { move: 'e4', uci: 'e2e4', color: 'w', headline: 'White takes the center', explanation: 'King-pawn opening.' },
      { move: 'c5', uci: 'c7c5', color: 'b', replyHint: '2. Nf3', headline: 'Fight for d4 asymmetrically', explanation: 'Trading a wing pawn for a central d-pawn gives Black long-term central majority.' },
      { move: 'Nf3', uci: 'g1f3', color: 'w', headline: 'Preparing d4', explanation: 'White develops naturally to open the center.' },
      { move: 'd6', uci: 'd7d6', color: 'b', replyHint: '3. d4', headline: 'Control e5 first', explanation: 'd6 prevents e5 and prepares ...Nf6.' },
      { move: 'd4', uci: 'd2d4', color: 'w', headline: 'Open Sicilian', explanation: 'White opens central lines.' },
      { move: 'cxd4', uci: 'c5d4', color: 'b', replyHint: '4. Nxd4', headline: 'Trade flank pawn for center pawn', explanation: 'Opens the c-file for Black’s rook later.' },
      { move: 'Nxd4', uci: 'f3d4', color: 'w', headline: 'Centralized knight', explanation: 'White recaptures actively.' },
      { move: 'Nf6', uci: 'g8f6', color: 'b', replyHint: '5. Nc3', headline: 'Develop with tempo on e4', explanation: 'Forces White’s queenside knight to c3.' },
      { move: 'Nc3', uci: 'b1c3', color: 'w', headline: 'Defending e4', explanation: 'Natural development.' },
      { move: 'a6', uci: 'a7a6', color: 'b', replyHint: '6. Be3', headline: 'The Najdorf signature move', explanation: 'Takes away b5 from White’s pieces and prepares ...e5 or ...b5.' }
    ]
  },
  {
    id: 'course-french-defense',
    name: 'French Defense',
    variation: 'Advance Counterplay · 1. e4 e6 2. d4 d5 3. e5 c5',
    preferredColor: 'b',
    tagline: 'Strike directly at the base of White’s pawn chain with ...c5 and queenside pressure.',
    lichessStudyName: 'Built-in Guided Course',
    lichessStudyOwner: 'OpenChessCoach',
    moves: [
      { move: 'e4', uci: 'e2e4', color: 'w', headline: 'White opens e4', explanation: 'Claims central space.' },
      { move: 'e6', uci: 'e7e6', color: 'b', replyHint: '2. d4', headline: 'Prepare a rock-solid d5', explanation: 'e6 keeps f7 protected and supports ...d5.' },
      { move: 'd4', uci: 'd2d4', color: 'w', headline: 'Full pawn center', explanation: 'White occupies both central squares.' },
      { move: 'd5', uci: 'd7d5', color: 'b', replyHint: '3. e5', headline: 'Challenge e4 right away', explanation: 'Forces White to clarify the center.' },
      { move: 'e5', uci: 'e4e5', color: 'w', headline: 'Advance Variation', explanation: 'White grabs space and builds a d4-e5 chain.' },
      { move: 'c5', uci: 'c7c5', color: 'b', replyHint: '4. c3', headline: 'Attack the base on d4', explanation: 'The core French plan: immediately pressure d4 before White consolidates.' },
      { move: 'c3', uci: 'c2c3', color: 'w', headline: 'Reinforcing d4', explanation: 'White supports the chain.' },
      { move: 'Nc6', uci: 'b8c6', color: 'b', replyHint: '5. Nf3', headline: 'Add another attacker to d4', explanation: 'Develops with direct pressure on d4 and prepares ...Qb6.' }
    ]
  },
  {
    id: 'course-kings-indian',
    name: "King's Indian Defense",
    variation: 'Classical Break · 1. d4 Nf6 2. c4 g6 3. Nc3 Bg7 4. e4 d6',
    preferredColor: 'b',
    tagline: 'Invite a big White center, castle safely, and counterattack dynamically with ...e5.',
    lichessStudyName: 'Built-in Guided Course',
    lichessStudyOwner: 'OpenChessCoach',
    moves: [
      { move: 'd4', uci: 'd2d4', color: 'w', headline: 'Queen-pawn opening', explanation: 'White claims d4.' },
      { move: 'Nf6', uci: 'g8f6', color: 'b', replyHint: '2. c4', headline: 'Flexible piece control', explanation: 'Stops e4 for now and keeps pawn structure flexible.' },
      { move: 'c4', uci: 'c2c4', color: 'w', headline: 'Gaining queenside space', explanation: 'White expands on the c-file.' },
      { move: 'g6', uci: 'g7g6', color: 'b', replyHint: '3. Nc3', headline: 'Fianchetto the dark-squared bishop', explanation: 'Prepares ...Bg7 to fire down the a1-h8 diagonal.' },
      { move: 'Nc3', uci: 'b1c3', color: 'w', headline: 'Preparing e4', explanation: 'White readies a broad pawn center.' },
      { move: 'Bg7', uci: 'f8g7', color: 'b', replyHint: '4. e4', headline: 'The King’s Indian bishop', explanation: 'Clears the way for fast castling and targets d4.' },
      { move: 'e4', uci: 'e2e4', color: 'w', headline: 'Broad pawn center', explanation: 'White claims three central files.' },
      { move: 'd6', uci: 'd7d6', color: 'b', replyHint: '5. Nf3', headline: 'Stop e5 and prepare ...e5', explanation: 'Fixes e5 and opens the c8 bishop.' }
    ]
  },
  {
    id: 'course-vienna-gambit',
    name: 'Vienna Gambit',
    variation: 'Sharp 1. e4 e5 · 2. Nc3 Nf6 3. f4',
    preferredColor: 'w',
    tagline: 'Seize the center and open the f-file right away with an ambitious kingside thrust.',
    lichessStudyName: 'Built-in Guided Course',
    lichessStudyOwner: 'OpenChessCoach',
    moves: [
      { move: 'e4', uci: 'e2e4', color: 'w', replyHint: '...e5', headline: 'Claim the center', explanation: 'Opens lines for your bishop and queen.' },
      { move: 'e5', uci: 'e7e5', color: 'b', headline: 'Classical reply', explanation: 'Black mirrors in the center.' },
      { move: 'Nc3', uci: 'b1c3', color: 'w', replyHint: '...Nf6', headline: 'Guard e4 and keep f4 open', explanation: 'Unlike Nf3, Nc3 leaves the f-pawn free to advance.' },
      { move: 'Nf6', uci: 'g8f6', color: 'b', headline: 'Black develops kingside', explanation: 'Natural counterplay on e4.' },
      { move: 'f4', uci: 'f2f4', color: 'w', replyHint: '...d5', headline: 'Launch the Vienna Gambit', explanation: 'Challenges e5 immediately; taking ...exf4 lets White kick the knight with e5.' },
      { move: 'd5', uci: 'd7d5', color: 'b', headline: 'Black counterstrikes in the center', explanation: 'The principled response to a flank thrust.' },
      { move: 'fxe5', uci: 'f4e5', color: 'w', replyHint: '...Nxe4', headline: 'Open the f-file with tempo', explanation: 'Forces Black’s knight to move while opening your f-file for castling.' }
    ]
  },
  {
    id: 'course-scotch-game',
    name: 'Scotch Game',
    variation: 'Central Break · 1. e4 e5 2. Nf3 Nc6 3. d4',
    preferredColor: 'w',
    tagline: 'Break open the center on move three for fast, open piece activity.',
    lichessStudyName: 'Built-in Guided Course',
    lichessStudyOwner: 'OpenChessCoach',
    moves: [
      { move: 'e4', uci: 'e2e4', color: 'w', replyHint: '...e5', headline: 'Open the king pawn', explanation: 'Fights for central space right away.' },
      { move: 'e5', uci: 'e7e5', color: 'b', headline: 'Symmetrical center', explanation: 'Black claims e5.' },
      { move: 'Nf3', uci: 'g1f3', color: 'w', replyHint: '...Nc6', headline: 'Attack e5 immediately', explanation: 'Develops with tempo.' },
      { move: 'Nc6', uci: 'b8c6', color: 'b', headline: 'Defending e5', explanation: 'Natural knight development.' },
      { move: 'd4', uci: 'd2d4', color: 'w', replyHint: '...exd4', headline: 'Strike the center on move three', explanation: 'Forces Black to surrender the e5 stronghold.' },
      { move: 'exd4', uci: 'e5d4', color: 'b', headline: 'Black captures', explanation: 'Virtually forced to avoid losing a pawn.' },
      { move: 'Nxd4', uci: 'f3d4', color: 'w', replyHint: '...Bc5', headline: 'Dominate the center with active pieces', explanation: 'White enjoys open lines, easy development, and space.' }
    ]
  }
]);

export const STARTER_BLUNDER_SHIELD = Object.freeze([
  {
    puzzleKey: 'starter-shield-1',
    source: 'Blunder Shield · Open-file check',
    color: 'w',
    moveNumber: 14,
    prevFen: 'r3k2r/ppp2ppp/2n5/3q4/3P4/2P2N2/PP3PPP/R2Q1RK1 w kq - 0 14',
    san: 'Qb3',
    uci: 'd1b3',
    answerUci: 'f1e1',
    trapReason: 'Allows ...Qxb3 axb3 leaving weak doubled pawns, whereas Re1+ seizes the open e-file with check and keeps Black’s king stuck in the center.',
    safeReason: 'Re1+ develops the rook to the open e-file with check, forcing Black’s king to lose castling rights or block awkwardly.',
    classification: { type: 'blunder', bestMove: 'Re1+', bestMoveUci: 'f1e1', beforeCp: 120, afterCp: -15 }
  },
  {
    puzzleKey: 'starter-shield-2',
    source: 'Blunder Shield · Back-rank trap',
    color: 'w',
    moveNumber: 28,
    prevFen: '3r2k1/5ppp/8/8/8/5P2/5P1P/3R2K1 w - - 0 28',
    san: 'Rb1',
    uci: 'd1b1',
    answerUci: 'd1d8',
    trapReason: 'Rb1 abandons the d-file and hands Black instant counterplay—or drops the exchange after ...Rd1+.',
    safeReason: 'Rxd8# is an immediate back-rank checkmate! Always scan forcing captures and checks first.',
    classification: { type: 'blunder', bestMove: 'Rxd8#', bestMoveUci: 'd1d8', beforeCp: 10000, afterCp: -200 }
  },
  {
    puzzleKey: 'starter-shield-3',
    source: 'Blunder Shield · Undefended bishop',
    color: 'w',
    moveNumber: 8,
    prevFen: 'r1bq1rk1/pppp1ppp/2n5/4n3/2B1P3/5N2/PPP2PPP/RNBQ1RK1 w - - 0 8',
    san: 'Nxe5',
    uci: 'f3e5',
    answerUci: 'c4e2',
    trapReason: 'Nxe5 allows ...Nxe5 winning the undefended c4 bishop with tempo!',
    safeReason: 'Be2 rescues the bishop safely before White’s knight takes on e5 or develops.',
    classification: { type: 'blunder', bestMove: 'Be2', bestMoveUci: 'c4e2', beforeCp: 45, afterCp: -280 }
  },
  {
    puzzleKey: 'starter-shield-4',
    source: 'Blunder Shield · Opening pawn-grab trap',
    color: 'w',
    moveNumber: 4,
    prevFen: 'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 4',
    san: 'Nxe5',
    uci: 'f3e5',
    answerUci: 'f3d4',
    trapReason: 'Nxe5 walks into ...Qg5 attacking g2 and e5 simultaneously.',
    safeReason: 'Nxd4 eliminates the dangerous d4 knight cleanly and leaves White with a big central lead.',
    classification: { type: 'blunder', bestMove: 'Nxd4', bestMoveUci: 'f3d4', beforeCp: 185, afterCp: -320 }
  },
  {
    puzzleKey: 'starter-shield-5',
    source: 'Blunder Shield · Back-rank luft check',
    color: 'w',
    moveNumber: 22,
    prevFen: '2r3k1/pp3ppp/8/3p4/3R4/6P1/PP3P1P/6K1 w - - 0 22',
    san: 'Rxd5',
    uci: 'd4d5',
    answerUci: 'g1g2',
    trapReason: 'Rxd5? leaves the back rank undefended—Black replies ...Rc1+ and forces a painful rook endgame or mate threat.',
    safeReason: 'Kg2 creates luft for the king first, eliminating all back-rank danger before winning the d5 pawn.',
    classification: { type: 'blunder', bestMove: 'Kg2', bestMoveUci: 'g1g2', beforeCp: 160, afterCp: -190 }
  },
  {
    puzzleKey: 'starter-shield-6',
    source: 'Blunder Shield · Knight fork danger',
    color: 'w',
    moveNumber: 16,
    prevFen: '5rk1/pp3p1p/8/6p1/3p1n2/7P/PPP2PP1/2BR2K1 w - - 0 16',
    san: 'Rxd4',
    uci: 'd1d4',
    answerUci: 'c1f4',
    trapReason: 'Rxd4?? runs straight into ...Ne2+ forking your king and rook.',
    safeReason: 'Bxf4 removes the dangerous knight first and keeps your structure intact.',
    classification: { type: 'blunder', bestMove: 'Bxf4', bestMoveUci: 'c1f4', beforeCp: 110, afterCp: -480 }
  },
  {
    puzzleKey: 'starter-shield-7',
    source: 'Blunder Shield · Pinned rook defense',
    color: 'w',
    moveNumber: 20,
    prevFen: '3r2k1/5ppp/8/3q4/8/1B6/5PPP/3R2K1 w - - 0 20',
    san: 'Rb1',
    uci: 'd1b1',
    answerUci: 'b3d5',
    trapReason: 'Rb1 walks off the d-file and misses winning Black’s pinned queen.',
    safeReason: 'Bxd5 wins the queen because Black’s d8 rook is pinned to back-rank mate.',
    classification: { type: 'blunder', bestMove: 'Bxd5', bestMoveUci: 'b3d5', beforeCp: 850, afterCp: -320 }
  },
  {
    puzzleKey: 'starter-shield-8',
    source: 'Blunder Shield · Defending f2',
    color: 'b',
    moveNumber: 6,
    prevFen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 b kq - 0 6',
    san: 'Nxe4',
    uci: 'f6e4',
    answerUci: 'd7d6',
    trapReason: 'Nxe4?? simply drops a full knight to dxe4.',
    safeReason: 'd6 opens the light-squared bishop cleanly and keeps Black rock-solid.',
    classification: { type: 'blunder', bestMove: 'd6', bestMoveUci: 'd7d6', beforeCp: 15, afterCp: 320 }
  },
  {
    puzzleKey: 'starter-shield-9',
    source: 'Blunder Shield · Mate on g7',
    color: 'w',
    moveNumber: 19,
    prevFen: 'r4rk1/ppp2ppp/8/3q4/8/5Q2/PPP2PPP/4RRK1 w - - 0 19',
    san: 'Re4',
    uci: 'e1e4',
    answerUci: 'f3d5',
    trapReason: 'Re4 ignores the loose queen on d5 and gives Black time to consolidate.',
    safeReason: 'Qxd5 captures the undefended queen immediately.',
    classification: { type: 'blunder', bestMove: 'Qxd5', bestMoveUci: 'f3d5', beforeCp: 900, afterCp: 20 }
  },
  {
    puzzleKey: 'starter-shield-10',
    source: 'Blunder Shield · Skewer awareness',
    color: 'w',
    moveNumber: 32,
    prevFen: '4k2r/8/8/8/8/8/1R6/4K3 w - - 0 32',
    san: 'Rb7',
    uci: 'b2b7',
    answerUci: 'b2b8',
    trapReason: 'Rb7 lets Black castle or save the rook instead of winning it immediately.',
    safeReason: 'Rb8+ skewers the Black king and rook along the eighth rank.',
    classification: { type: 'blunder', bestMove: 'Rb8+', bestMoveUci: 'b2b8', beforeCp: 620, afterCp: 0 }
  }
]);

export const STARTER_BLUNDER_FIX = Object.freeze([
  {
    puzzleKey: 'starter-fix-1',
    source: 'Italian Trap · Starter Drill',
    color: 'w',
    moveNumber: 4,
    prevFen: 'r1bqkbnr/pppp1ppp/8/4p3/2BnP3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 4',
    fen: 'r1bqkbnr/pppp1ppp/8/4N3/2BnP3/8/PPPP1PPP/RNBQK2R b KQkq - 0 4',
    san: 'Nxe5',
    uci: 'f3e5',
    answerUci: 'f3d4',
    blunderReason: 'You allowed ...Qg5, attacking both g2 and your knight',
    classification: { type: 'blunder', bestMove: 'Nxd4', bestMoveUci: 'f3d4', beforeCp: 190, afterCp: -320, winDrop: 38 }
  },
  {
    puzzleKey: 'starter-fix-2',
    source: 'Knight Fork · Starter Drill',
    color: 'w',
    moveNumber: 16,
    prevFen: '5rk1/pp3p1p/8/6p1/3p1n2/7P/PPP2PP1/2BR2K1 w - - 0 16',
    fen: '5rk1/pp3p1p/8/6p1/3R1n2/7P/PPP2PP1/2B3K1 b - - 0 16',
    san: 'Rxd4',
    uci: 'd1d4',
    answerUci: 'c1f4',
    blunderReason: 'You allowed a fork (...Ne2+ splits your king and rook)',
    classification: { type: 'blunder', bestMove: 'Bxf4', bestMoveUci: 'c1f4', beforeCp: 110, afterCp: -480, winDrop: 46 }
  },
  {
    puzzleKey: 'starter-fix-3',
    source: 'Back-Rank Safety · Starter Drill',
    color: 'w',
    moveNumber: 24,
    prevFen: '3r2k1/pp3ppp/8/8/8/5N2/PP3PPP/3R2K1 w - - 0 24',
    fen: '3r2k1/pp3ppp/8/4N3/8/8/PP3PPP/3R2K1 b - - 1 24',
    san: 'Ne5',
    uci: 'f3e5',
    answerUci: 'd1d8',
    blunderReason: 'You walked into back-rank mate (...Rxd1#)',
    classification: { type: 'blunder', bestMove: 'Rxd8#', bestMoveUci: 'd1d8', beforeCp: 9900, afterCp: -9900, winDrop: 99 }
  },
  {
    puzzleKey: 'starter-fix-4',
    source: 'Hanging Piece · Starter Drill',
    color: 'b',
    moveNumber: 11,
    prevFen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 b kq - 0 6',
    fen: 'r1bqk2r/pppp1ppp/2n5/2b1p3/2B1n3/3P1N2/PPP2PPP/RNBQ1RK1 w kq - 0 7',
    san: 'Nxe4',
    uci: 'f6e4',
    answerUci: 'd7d6',
    blunderReason: 'You hung the knight on e4 (dxe4 wins a full piece)',
    classification: { type: 'blunder', bestMove: 'd6', bestMoveUci: 'd7d6', beforeCp: 15, afterCp: 320, winDrop: 31 }
  },
  {
    puzzleKey: 'starter-fix-5',
    source: 'Missed Pin Win · Starter Drill',
    color: 'w',
    moveNumber: 20,
    prevFen: '3r2k1/5ppp/8/3q4/8/1B6/5PPP/3R2K1 w - - 0 20',
    fen: '3r2k1/5ppp/8/3q4/8/1B6/5PPP/1R4K1 b - - 1 20',
    san: 'Rb1',
    uci: 'd1b1',
    answerUci: 'b3d5',
    blunderReason: 'You missed capturing the pinned queen on d5',
    classification: { type: 'miss', bestMove: 'Bxd5', bestMoveUci: 'b3d5', beforeCp: 850, afterCp: -280, winDrop: 62 }
  },
  {
    puzzleKey: 'starter-fix-6',
    source: 'Open File Initiative · Starter Drill',
    color: 'w',
    moveNumber: 14,
    prevFen: 'r3k2r/ppp2ppp/2n5/3q4/3P4/2P2N2/PP3PPP/R2Q1RK1 w kq - 0 14',
    fen: 'r3k2r/ppp2ppp/2n5/3q4/3P4/1QP2N2/PP3PPP/R4RK1 b kq - 1 14',
    san: 'Qb3',
    uci: 'd1b3',
    answerUci: 'f1e1',
    blunderReason: 'Trading queens on b3 ruined your pawn structure instead of checking the uncastled king',
    classification: { type: 'mistake', bestMove: 'Re1+', bestMoveUci: 'f1e1', beforeCp: 130, afterCp: -30, winDrop: 18 }
  },
  {
    puzzleKey: 'starter-fix-7',
    source: 'Eighth-Rank Skewer · Starter Drill',
    color: 'w',
    moveNumber: 31,
    prevFen: '4k2r/8/8/8/8/8/1R6/4K3 w - - 0 31',
    fen: '4k2r/1R6/8/8/8/8/8/4K3 b - - 1 31',
    san: 'Rb7',
    uci: 'b2b7',
    answerUci: 'b2b8',
    blunderReason: 'You missed the immediate king-and-rook skewer along the eighth rank',
    classification: { type: 'miss', bestMove: 'Rb8+', bestMoveUci: 'b2b8', beforeCp: 620, afterCp: 0, winDrop: 52 }
  },
  {
    puzzleKey: 'starter-fix-8',
    source: 'Rook Endgame Luft · Starter Drill',
    color: 'w',
    moveNumber: 22,
    prevFen: '2r3k1/pp3ppp/8/3p4/3R4/6P1/PP3P1P/6K1 w - - 0 22',
    fen: '2r3k1/pp3ppp/8/3R4/8/6P1/PP3P1P/6K1 b - - 0 22',
    san: 'Rxd5',
    uci: 'd4d5',
    answerUci: 'g1g2',
    blunderReason: 'Grabbing d5 left your back rank open to ...Rc1+',
    classification: { type: 'blunder', bestMove: 'Kg2', bestMoveUci: 'g1g2', beforeCp: 160, afterCp: -190, winDrop: 34 }
  },
  {
    puzzleKey: 'starter-fix-9',
    source: 'Loose Bishop Guard · Starter Drill',
    color: 'w',
    moveNumber: 8,
    prevFen: 'r1bq1rk1/pppp1ppp/2n5/4n3/2B1P3/5N2/PPP2PPP/RNBQ1RK1 w - - 0 8',
    fen: 'r1bq1rk1/pppp1ppp/2n5/4N3/2B1P3/8/PPP2PPP/RNBQ1RK1 b - - 0 8',
    san: 'Nxe5',
    uci: 'f3e5',
    answerUci: 'c4e2',
    blunderReason: 'Trading knights left your c4 bishop undefended to ...Nxe5',
    classification: { type: 'blunder', bestMove: 'Be2', bestMoveUci: 'c4e2', beforeCp: 45, afterCp: -280, winDrop: 32 }
  },
  {
    puzzleKey: 'starter-fix-10',
    source: 'Promotion Alertness · Starter Drill',
    color: 'w',
    moveNumber: 35,
    prevFen: '2r3k1/1P6/8/8/8/8/6K1/1R6 w - - 0 35',
    fen: '2r3k1/1P6/8/8/8/8/5K2/1R6 b - - 1 35',
    san: 'Kf2',
    uci: 'g2f2',
    answerUci: 'b7c8q',
    blunderReason: 'You missed capturing the rook with promotion on c8',
    classification: { type: 'miss', bestMove: 'bxc8=Q+', bestMoveUci: 'b7c8q', beforeCp: 950, afterCp: -50, winDrop: 75 }
  }
]);

export const STARTER_WOODPECKER_SET = Object.freeze([
  // --- Intuition Storm (Forks, Pins, Skewers, Sacrifices, Deflections) ---
  {
    puzzleKey: 'wp-fork-1',
    sourceId: 'wp-fork-1',
    source: 'Woodpecker Core · E-file Pin',
    color: 'w',
    prevFen: 'r1bqkb1r/pppp1ppp/2n5/4p3/2B1n3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 5',
    answerUci: 'f1e1',
    solution: ['f1e1', 'd7d5', 'c4d5'],
    themes: ['fork', 'pin', 'clubPlayer'],
    rating: 1350
  },
  {
    puzzleKey: 'wp-fork-5',
    sourceId: 'wp-fork-5',
    source: 'Woodpecker Core · Royal Fork',
    color: 'w',
    prevFen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',
    answerUci: 'd5c7',
    solution: ['d5c7', 'e8d7', 'c7a8'],
    themes: ['fork', 'knightFork'],
    rating: 1200
  },
  {
    puzzleKey: 'wp-deflection-6',
    sourceId: 'wp-deflection-6',
    source: 'Woodpecker Core · Pinned Queen Win',
    color: 'w',
    prevFen: '3r2k1/5ppp/8/3q4/8/1B6/5PPP/3R2K1 w - - 0 1',
    answerUci: 'b3d5',
    solution: ['b3d5'],
    themes: ['pin', 'capturingDefender', 'deflection'],
    rating: 1280
  },
  {
    puzzleKey: 'wp-skewer-4',
    sourceId: 'wp-skewer-4',
    source: 'Woodpecker Core · Back-Rank Skewer',
    color: 'w',
    prevFen: '4k2r/8/8/8/8/8/1R6/4K3 w - - 0 1',
    answerUci: 'b2b8',
    solution: ['b2b8', 'e8d7', 'b8h8'],
    themes: ['skewer', 'endgame'],
    rating: 1300
  },
  {
    puzzleKey: 'wp-discovered-7',
    sourceId: 'wp-discovered-7',
    source: 'Woodpecker Core · Discovered Queen Attack',
    color: 'w',
    prevFen: '4k3/3q4/8/8/1B6/8/8/3RK3 w - - 0 1',
    answerUci: 'd1d7',
    solution: ['d1d7'],
    themes: ['hanging', 'fork', 'pin'],
    rating: 1120
  },
  {
    puzzleKey: 'wp-sacrifice-8',
    sourceId: 'wp-sacrifice-8',
    source: 'Woodpecker Core · Rook Deflection Sacrifice',
    color: 'w',
    prevFen: 'r2r2k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1',
    answerUci: 'd1d8',
    solution: ['d1d8', 'a8d8', 'e1e8'],
    themes: ['sacrifice', 'deflection', 'backRankMate'],
    rating: 1260
  },

  // --- Mate Drill (Back Rank, Smothered, Arabian, Hook, Queen Mate) ---
  {
    puzzleKey: 'wp-backrank-2',
    sourceId: 'wp-backrank-2',
    source: 'Woodpecker Mate · Back Rank Mate',
    color: 'w',
    prevFen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1',
    answerUci: 'd1d8',
    solution: ['d1d8'],
    themes: ['backRankMate', 'mateIn1', 'mate'],
    rating: 1100
  },
  {
    puzzleKey: 'wp-smothered-3',
    sourceId: 'wp-smothered-3',
    source: 'Woodpecker Mate · Smothered Knight Mate',
    color: 'b',
    prevFen: 'r1b1kbnr/pppp1Npp/8/8/3nq3/8/PPPPBP1P/RNBQKR2 b Qkq - 1 7',
    answerUci: 'd4f3',
    solution: ['d4f3'],
    themes: ['smotheredMate', 'mateIn1', 'mate'],
    rating: 1250
  },
  {
    puzzleKey: 'wp-arabian-9',
    sourceId: 'wp-arabian-9',
    source: 'Woodpecker Mate · Arabian Mate',
    color: 'w',
    prevFen: '7k/8/5N2/8/8/8/R7/6K1 w - - 0 1',
    answerUci: 'a2a8',
    solution: ['a2a8'],
    themes: ['arabianMate', 'mateIn1', 'mate'],
    rating: 1180
  },
  {
    puzzleKey: 'wp-hook-10',
    sourceId: 'wp-hook-10',
    source: 'Woodpecker Mate · Queen & Bishop Battery',
    color: 'w',
    prevFen: '5rk1/5ppp/8/8/2B5/5Q2/5PPP/6K1 w - - 0 1',
    answerUci: 'f3f7',
    solution: ['f3f7', 'f8f7', 'c4f7'],
    themes: ['mate', 'sacrifice', 'pin'],
    rating: 1320
  },
  {
    puzzleKey: 'wp-queen-mate-11',
    sourceId: 'wp-queen-mate-11',
    source: 'Woodpecker Mate · Corner Queen Mate',
    color: 'w',
    prevFen: '6k1/5p1p/6p1/8/8/5Q2/5PPP/6K1 w - - 0 1',
    answerUci: 'f3a8',
    solution: ['f3a8', 'g8g7', 'a8f8'],
    themes: ['mate', 'backRankMate'],
    rating: 1240
  },
  {
    puzzleKey: 'wp-two-rook-mate-12',
    sourceId: 'wp-two-rook-mate-12',
    source: 'Woodpecker Mate · Ladder Checkmate',
    color: 'w',
    prevFen: '4k3/R7/8/8/8/8/1R6/4K3 w - - 0 1',
    answerUci: 'b2b8',
    solution: ['b2b8'],
    themes: ['mate', 'mateIn1', 'endgame'],
    rating: 980
  },

  // --- Quiet Moves (Zugzwang, Prophylaxis, Clearance, Positional Improvement) ---
  {
    puzzleKey: 'wp-quiet-13',
    sourceId: 'wp-quiet-13',
    source: 'Woodpecker Quiet · Opposition Key Square',
    color: 'w',
    prevFen: '4k3/8/8/4P3/4K3/8/8/8 w - - 0 1',
    answerUci: 'e4d5',
    solution: ['e4d5', 'e8d7', 'e5e6'],
    themes: ['quiet', 'positional', 'endgame', 'opposition'],
    rating: 1300
  },
  {
    puzzleKey: 'wp-quiet-14',
    sourceId: 'wp-quiet-14',
    source: 'Woodpecker Quiet · Prophylactic Luft',
    color: 'w',
    prevFen: '2r3k1/pp3ppp/8/3p4/3R4/6P1/PP3P1P/6K1 w - - 0 22',
    answerUci: 'g1g2',
    solution: ['g1g2'],
    themes: ['quiet', 'prophylaxis', 'defensive'],
    rating: 1360
  },
  {
    puzzleKey: 'wp-quiet-15',
    sourceId: 'wp-quiet-15',
    source: 'Woodpecker Quiet · Waiting Bishop Zugzwang',
    color: 'w',
    prevFen: '7k/7p/5K2/8/8/3B4/8/8 w - - 0 1',
    answerUci: 'd3c4',
    solution: ['d3c4', 'h7h5', 'f6g6'],
    themes: ['quiet', 'zugzwang', 'endgame'],
    rating: 1480
  },
  {
    puzzleKey: 'wp-quiet-16',
    sourceId: 'wp-quiet-16',
    source: 'Woodpecker Quiet · Quiet Outpost Jump',
    color: 'w',
    prevFen: '7k/7p/5K2/6N1/8/8/8/8 w - - 0 1',
    answerUci: 'g5f7',
    solution: ['g5f7', 'h8g8', 'f7h6'],
    themes: ['quiet', 'zugzwang', 'endgame'],
    rating: 1400
  },
  {
    puzzleKey: 'wp-quiet-17',
    sourceId: 'wp-quiet-17',
    source: 'Woodpecker Quiet · Seventh-Rank Infiltration',
    color: 'w',
    prevFen: 'r4rk1/pp3ppp/2p5/8/3N4/2P5/PP3PPP/R3R1K1 w - - 0 25',
    answerUci: 'e1e7',
    solution: ['e1e7'],
    themes: ['quiet', 'positional', 'clearance'],
    rating: 1380
  },
  {
    puzzleKey: 'wp-quiet-18',
    sourceId: 'wp-quiet-18',
    source: 'Woodpecker Quiet · Bishop Domination Diagonal',
    color: 'w',
    prevFen: '6k1/5p2/8/3r4/8/8/1B4PP/6K1 w - - 0 1',
    answerUci: 'b2f6',
    solution: ['b2f6', 'd5d1', 'g1f2'],
    themes: ['quiet', 'positional', 'endgame'],
    rating: 1450
  }
]);
