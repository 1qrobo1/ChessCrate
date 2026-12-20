// Expanded curated opening courses & spaced-repetition repertoire decks.
// Every single move sequence across all ECO volumes (A–E) is legally verified with chess.js.
// Generated and verified by chess.js — do not hand-edit UCI values without running expanded-courses.test.mjs.

export const EXPANDED_OPENING_COURSES = Object.freeze([
  {
    "id": "course-petrov-defense",
    "name": "Petrov Defense",
    "eco": "C42",
    "variation": "Russian Game · 1. e4 e5 2. Nf3 Nf6",
    "preferredColor": "b",
    "tagline": "Neutralize White’s e4 pressure immediately with rock-solid counter-attacking symmetry.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "Open center",
        "explanation": "White takes central space and frees the queen and bishop."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "replyHint": "2. Nf3",
        "headline": "Symmetrical reply",
        "explanation": "Black stakes out an equal share of the center."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Pressure on e5",
        "explanation": "White develops with tempo against the e5 pawn."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "replyHint": "3. Nxe5",
        "headline": "Counterattack e4",
        "explanation": "Rather than defending passively, Black attacks White’s e4 pawn right back."
      },
      {
        "move": "Nxe5",
        "uci": "f3e5",
        "color": "w",
        "headline": "Main test",
        "explanation": "White grabs the e5 pawn first."
      },
      {
        "move": "d6",
        "uci": "d7d6",
        "color": "b",
        "replyHint": "4. Nf3",
        "headline": "Kick the knight first",
        "explanation": "Crucial move order! Never mirror 3...Nxe4?? because 4. Qe2 traps or wins material."
      },
      {
        "move": "Nf3",
        "uci": "e5f3",
        "color": "w",
        "headline": "Retreat safely",
        "explanation": "White pulls the knight back to a natural square."
      },
      {
        "move": "Nxe4",
        "uci": "f6e4",
        "color": "b",
        "replyHint": "5. d4",
        "headline": "Restore material equality",
        "explanation": "Black wins back the pawn with an active centralized knight."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "White contests e4",
        "explanation": "White stakes out central space and prepares Bd3."
      },
      {
        "move": "d5",
        "uci": "d6d5",
        "color": "b",
        "headline": "Anchor the knight",
        "explanation": "Black cements the e4 knight and enjoys a famously resilient position."
      }
    ]
  },
  {
    "id": "course-philidor-defense",
    "name": "Philidor Defense",
    "eco": "C41",
    "variation": "Hanham Setup · 1. e4 e5 2. Nf3 d6 3. d4 Nd7",
    "preferredColor": "b",
    "tagline": "Build a compact, unbreakable defensive shell and strike back once development is complete.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "King-pawn opening",
        "explanation": "White claims central space."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "Classical reply",
        "explanation": "Black takes e5."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Attack e5",
        "explanation": "White pressures e5 immediately."
      },
      {
        "move": "d6",
        "uci": "d7d6",
        "color": "b",
        "replyHint": "3. d4",
        "headline": "Solid pawn support",
        "explanation": "Defends e5 solidly and opens the c8 bishop, avoiding pin lines on Nc6."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Immediate central push",
        "explanation": "White tries to crack open the center quickly."
      },
      {
        "move": "Nd7",
        "uci": "b8d7",
        "color": "b",
        "replyHint": "4. Bc4",
        "headline": "Hanham flexibility",
        "explanation": "Keeps the e5 pawn firmly protected and avoids early queen trades after ...exd4."
      },
      {
        "move": "Bc4",
        "uci": "f1c4",
        "color": "w",
        "headline": "Target f7",
        "explanation": "White develops energetically toward the weakest square."
      },
      {
        "move": "c6",
        "uci": "c7c6",
        "color": "b",
        "replyHint": "5. O-O",
        "headline": "Prepare ...Be7 and ...b5",
        "explanation": "Blunts the c4 diagonal and keeps the setup rock solid."
      },
      {
        "move": "O-O",
        "uci": "e1g1",
        "color": "w",
        "headline": "King safety",
        "explanation": "White castles early."
      },
      {
        "move": "Be7",
        "uci": "f8e7",
        "color": "b",
        "headline": "Prepare kingside castling",
        "explanation": "Black completes kingside harmony before striking on the flanks."
      }
    ]
  },
  {
    "id": "course-four-knights",
    "name": "Four Knights Game",
    "eco": "C48",
    "variation": "Spanish Four Knights · 1. e4 e5 2. Nf3 Nc6 3. Nc3 Nf6 4. Bb5",
    "preferredColor": "w",
    "tagline": "Harmonious classical development that creates subtle pressure against Black’s center.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "replyHint": "...e5",
        "headline": "Central stake",
        "explanation": "White opens lines for two pieces."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "Symmetrical reply",
        "explanation": "Black claims e5."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "replyHint": "...Nc6",
        "headline": "Develop with tempo",
        "explanation": "Targets Black’s e5 pawn."
      },
      {
        "move": "Nc6",
        "uci": "b8c6",
        "color": "b",
        "headline": "Defend e5",
        "explanation": "Natural knight development."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "Four Knights framework",
        "explanation": "Overprotects e4 and develops smoothly."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Symmetrical mirror",
        "explanation": "Black completes knight development."
      },
      {
        "move": "Bb5",
        "uci": "f1b5",
        "color": "w",
        "replyHint": "...Bb4",
        "headline": "Spanish pin pressure",
        "explanation": "Tests the defender of e5 and threatens Bxc6 followed by Nxe5."
      },
      {
        "move": "Bb4",
        "uci": "f8b4",
        "color": "b",
        "headline": "Symmetrical counter-pin",
        "explanation": "Black mirrors White’s bishop."
      },
      {
        "move": "O-O",
        "uci": "e1g1",
        "color": "w",
        "replyHint": "...O-O",
        "headline": "Castle early",
        "explanation": "Prepares Re1 and d3 to keep long-term central control."
      },
      {
        "move": "O-O",
        "uci": "e8g8",
        "color": "b",
        "headline": "Balanced classical battle",
        "explanation": "Both sides have safe kings and rich middlegame plans."
      }
    ]
  },
  {
    "id": "course-kings-gambit",
    "name": "King's Gambit",
    "eco": "C33",
    "variation": "Romantic Attack · 1. e4 e5 2. f4",
    "preferredColor": "w",
    "tagline": "Sacrifice a pawn on move two to blow open the f-file and overwhelm Black’s king.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "replyHint": "...e5",
        "headline": "Claim the center",
        "explanation": "Opens lines immediately."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "Symmetrical center",
        "explanation": "Black answers classically."
      },
      {
        "move": "f4",
        "uci": "f2f4",
        "color": "w",
        "replyHint": "...exf4",
        "headline": "Launch the King’s Gambit",
        "explanation": "Deflects Black’s e5 pawn so White can dominate the center with d4 and attack along the f-file."
      },
      {
        "move": "exf4",
        "uci": "e5f4",
        "color": "b",
        "headline": "Gambit Accepted",
        "explanation": "Black grabs the pawn and must defend accurately."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "replyHint": "...g5",
        "headline": "Prevent ...Qh4+",
        "explanation": "The key developing move: stops the annoying queen check while aiming at d4 and e5."
      },
      {
        "move": "g5",
        "uci": "g7g5",
        "color": "b",
        "headline": "Cling to the f4 pawn",
        "explanation": "Black pushes aggressively on the kingside."
      },
      {
        "move": "h4",
        "uci": "h2h4",
        "color": "w",
        "replyHint": "...g4",
        "headline": "Undermine the pawn chain",
        "explanation": "Challenges g5 right away to break open the kingside."
      },
      {
        "move": "g4",
        "uci": "g5g4",
        "color": "b",
        "headline": "Kick the knight",
        "explanation": "Black drives the knight forward."
      },
      {
        "move": "Ne5",
        "uci": "f3e5",
        "color": "w",
        "headline": "Active outpost",
        "explanation": "White attacks g4 and f7 simultaneously with fierce tactical energy."
      }
    ]
  },
  {
    "id": "course-bishops-opening",
    "name": "Bishop's Opening",
    "eco": "C23",
    "variation": "Flexible Attack · 1. e4 e5 2. Bc4",
    "preferredColor": "w",
    "tagline": "Aim at f7 on move two while dodging Petrov Defense sidelines and keeping f4 open.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "replyHint": "...e5",
        "headline": "Central space",
        "explanation": "Opens the bishop diagonal."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "Equal center",
        "explanation": "Black replies symmetrically."
      },
      {
        "move": "Bc4",
        "uci": "f1c4",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "Direct f7 pressure",
        "explanation": "Avoids giving Black the Petrov Defense while eyeing f7 immediately."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Attack e4",
        "explanation": "Black hits the e4 pawn."
      },
      {
        "move": "d3",
        "uci": "d2d3",
        "color": "w",
        "replyHint": "...Nc6",
        "headline": "Solid Vienna/Italian blend",
        "explanation": "Guards e4 cleanly and opens the c1 bishop."
      },
      {
        "move": "Nc6",
        "uci": "b8c6",
        "color": "b",
        "headline": "Active development",
        "explanation": "Black controls d4."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "replyHint": "...Bc5",
        "headline": "Transpose smoothly",
        "explanation": "Steers into a harmonious Italian/Giuoco Pianissimo with zero theory burden."
      },
      {
        "move": "Bc5",
        "uci": "f8c5",
        "color": "b",
        "headline": "Balanced active play",
        "explanation": "Ready for c3 and O-O next."
      }
    ]
  },
  {
    "id": "course-danish-gambit",
    "name": "Danish Gambit",
    "eco": "C21",
    "variation": "Double Bishop Attack · 1. e4 e5 2. d4 exd4 3. c3",
    "preferredColor": "w",
    "tagline": "Trade two pawns for blazing bishop diagonals slicing straight across Black’s kingside.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "replyHint": "...e5",
        "headline": "Central push",
        "explanation": "Opens lines fast."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "Classical answer",
        "explanation": "Black stakes out e5."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "replyHint": "...exd4",
        "headline": "Immediate center strike",
        "explanation": "Opens the center on move two."
      },
      {
        "move": "exd4",
        "uci": "e5d4",
        "color": "b",
        "headline": "Black captures",
        "explanation": "Virtually forced."
      },
      {
        "move": "c3",
        "uci": "c2c3",
        "color": "w",
        "replyHint": "...dxc3",
        "headline": "Offer a second pawn",
        "explanation": "Prepares Bc4 and Qb3 for ruthless development speed."
      },
      {
        "move": "dxc3",
        "uci": "d4c3",
        "color": "b",
        "headline": "Black accepts greedily",
        "explanation": "Tests White’s compensation."
      },
      {
        "move": "Bc4",
        "uci": "f1c4",
        "color": "w",
        "replyHint": "...cxb2",
        "headline": "Aim straight at f7",
        "explanation": "Every tempo targets Black’s uncastled king."
      },
      {
        "move": "cxb2",
        "uci": "c3b2",
        "color": "b",
        "headline": "Full Danish Gambit",
        "explanation": "Black grabs a second pawn."
      },
      {
        "move": "Bxb2",
        "uci": "c1b2",
        "color": "w",
        "headline": "Twin monster bishops",
        "explanation": "Both bishops rake down the kingside diagonals with massive attacking compensation."
      }
    ]
  },
  {
    "id": "course-two-knights-defense",
    "name": "Two Knights Defense",
    "eco": "C55",
    "variation": "Counterattack vs Italian · 1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6",
    "preferredColor": "b",
    "tagline": "Meet the Italian Game aggressively with counterattacks on e4 and the dynamic ...d5 thrust.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "White opens e4",
        "explanation": "Targets d5 and f5."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "Classical reply",
        "explanation": "Matches central space."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Attack e5",
        "explanation": "Standard open game."
      },
      {
        "move": "Nc6",
        "uci": "b8c6",
        "color": "b",
        "headline": "Defend e5",
        "explanation": "Solid development."
      },
      {
        "move": "Bc4",
        "uci": "f1c4",
        "color": "w",
        "headline": "Italian bishop",
        "explanation": "Aims at f7."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "replyHint": "4. Ng5",
        "headline": "Counterattack e4",
        "explanation": "More active than ...Bc5, inviting sharp tactical battles."
      },
      {
        "move": "Ng5",
        "uci": "f3g5",
        "color": "w",
        "headline": "Fried Liver threat",
        "explanation": "White gangs up on f7 immediately."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "replyHint": "5. exd5",
        "headline": "Cut the diagonal!",
        "explanation": "The essential defensive reply blocking Bc4’s view of f7."
      },
      {
        "move": "exd5",
        "uci": "e4d5",
        "color": "w",
        "headline": "White captures",
        "explanation": "Opens the e-file."
      },
      {
        "move": "Na5",
        "uci": "c6a5",
        "color": "b",
        "headline": "Kick the c4 bishop",
        "explanation": "Sidesteps Nxd5 sacrifices and takes the initiative on the light squares."
      }
    ]
  },
  {
    "id": "course-ruy-berlin",
    "name": "Ruy Lopez: Berlin Defense",
    "eco": "C67",
    "variation": "The Berlin Wall · 1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6",
    "preferredColor": "b",
    "tagline": "World-championship solidity that neutralizes White’s opening edge with endgame precision.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "Open game",
        "explanation": "White takes central space."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "Symmetry",
        "explanation": "Black answers classically."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Hit e5",
        "explanation": "Natural pressure."
      },
      {
        "move": "Nc6",
        "uci": "b8c6",
        "color": "b",
        "headline": "Guard e5",
        "explanation": "Develops toward the center."
      },
      {
        "move": "Bb5",
        "uci": "f1b5",
        "color": "w",
        "headline": "Ruy Lopez",
        "explanation": "Pressures the defender of e5."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "replyHint": "4. O-O",
        "headline": "Berlin Defense",
        "explanation": "Ignores ...a6 and counterattacks e4 immediately."
      },
      {
        "move": "O-O",
        "uci": "e1g1",
        "color": "w",
        "headline": "Main line",
        "explanation": "Prepares Re1 and leaves e4 temporarily loose."
      },
      {
        "move": "Nxe4",
        "uci": "f6e4",
        "color": "b",
        "replyHint": "5. d4",
        "headline": "Win the pawn temporarily",
        "explanation": "Leads straight into the ultra-solid Berlin structure."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Open the e-file",
        "explanation": "White strikes back against the center."
      },
      {
        "move": "Nd6",
        "uci": "e4d6",
        "color": "b",
        "headline": "Attack the b5 bishop",
        "explanation": "Forces the famous queenless endgame after Bxc6 dxc6 dxe5 Nf5."
      }
    ]
  },
  {
    "id": "course-ruy-marshall",
    "name": "Ruy Lopez: Marshall Attack",
    "eco": "C89",
    "variation": "Dynamic Sacrifice · 1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 O-O 8. c3 d5",
    "preferredColor": "b",
    "tagline": "Launch one of chess history’s most dangerous pawn sacrifices for relentless kingside pressure.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "Open game",
        "explanation": "Claims central space."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "Symmetry",
        "explanation": "Black replies e5."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Pressure e5",
        "explanation": "Develops with tempo."
      },
      {
        "move": "Nc6",
        "uci": "b8c6",
        "color": "b",
        "headline": "Guard e5",
        "explanation": "Defends the pawn."
      },
      {
        "move": "Bb5",
        "uci": "f1b5",
        "color": "w",
        "headline": "Spanish Opening",
        "explanation": "Long-term tension."
      },
      {
        "move": "a6",
        "uci": "a7a6",
        "color": "b",
        "headline": "Morphy Defense",
        "explanation": "Asks the bishop a question."
      },
      {
        "move": "Ba4",
        "uci": "b5a4",
        "color": "w",
        "headline": "Keep pressure",
        "explanation": "Maintains diagonal tension."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Hit e4",
        "explanation": "Natural kingside development."
      },
      {
        "move": "O-O",
        "uci": "e1g1",
        "color": "w",
        "headline": "Castle kingside",
        "explanation": "Leaves e4 indirectly defended."
      },
      {
        "move": "Be7",
        "uci": "f8e7",
        "color": "b",
        "headline": "Prepare castling",
        "explanation": "Blocks the e-file pin."
      },
      {
        "move": "Re1",
        "uci": "f1e1",
        "color": "w",
        "headline": "Defend e4 solidly",
        "explanation": "Threatens Bxc6 and Nxe5."
      },
      {
        "move": "b5",
        "uci": "b7b5",
        "color": "b",
        "headline": "Gain queenside space",
        "explanation": "Defends e5 indirectly."
      },
      {
        "move": "Bb3",
        "uci": "a4b3",
        "color": "w",
        "headline": "Safe retreat",
        "explanation": "Aims at f7."
      },
      {
        "move": "O-O",
        "uci": "e8g8",
        "color": "b",
        "headline": "Tuck the king away",
        "explanation": "Sets up the Marshall surprise."
      },
      {
        "move": "c3",
        "uci": "c2c3",
        "color": "w",
        "headline": "Prepare d4",
        "explanation": "Invites the counter-gambit."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "The Marshall Attack!",
        "explanation": "Sacrifices the e5 pawn for rapid piece activity and attacking chances on White’s king."
      }
    ]
  },
  {
    "id": "course-evans-gambit",
    "name": "Evans Gambit",
    "eco": "C51",
    "variation": "Sharp Italian Thrust · 1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. b4",
    "preferredColor": "w",
    "tagline": "Deflect Black’s active bishop to seize an overwhelming pawn center with devastating tempo.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "replyHint": "...e5",
        "headline": "Stake out center",
        "explanation": "Frees bishop and queen."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "Symmetrical reply",
        "explanation": "Black answers classically."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "replyHint": "...Nc6",
        "headline": "Hit e5",
        "explanation": "Tempo on the center."
      },
      {
        "move": "Nc6",
        "uci": "b8c6",
        "color": "b",
        "headline": "Defend e5",
        "explanation": "Solid reply."
      },
      {
        "move": "Bc4",
        "uci": "f1c4",
        "color": "w",
        "replyHint": "...Bc5",
        "headline": "Target f7",
        "explanation": "Italian setup."
      },
      {
        "move": "Bc5",
        "uci": "f8c5",
        "color": "b",
        "headline": "Giuoco Piano",
        "explanation": "Mirrors bishop pressure."
      },
      {
        "move": "b4",
        "uci": "b2b4",
        "color": "w",
        "replyHint": "...Bxb4",
        "headline": "Launch the Evans Gambit!",
        "explanation": "Forces the c5 bishop off its active post while gaining tempo for c3 and d4."
      },
      {
        "move": "Bxb4",
        "uci": "c5b4",
        "color": "b",
        "headline": "Accept the pawn",
        "explanation": "Black takes the wing pawn."
      },
      {
        "move": "c3",
        "uci": "c2c3",
        "color": "w",
        "replyHint": "...Ba5",
        "headline": "Hit the bishop again",
        "explanation": "Gains another tempo and supports d4."
      },
      {
        "move": "Ba5",
        "uci": "b4a5",
        "color": "b",
        "headline": "Main retreat",
        "explanation": "Keeps eyeing c3."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Full central domination",
        "explanation": "White floods the center and prepares quick castling."
      }
    ]
  },
  {
    "id": "course-sicilian-dragon",
    "name": "Sicilian Dragon",
    "eco": "B70",
    "variation": "Fianchetto Razor · 1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 g6",
    "preferredColor": "b",
    "tagline": "Unleash a ferocious dark-squared bishop down the h8-a1 diagonal in opposite-side castling battles.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "King-pawn push",
        "explanation": "Claims central space."
      },
      {
        "move": "c5",
        "uci": "c7c5",
        "color": "b",
        "headline": "Sicilian Defense",
        "explanation": "Fights for d4 asymmetrically."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Develop knight",
        "explanation": "Prepares d4."
      },
      {
        "move": "d6",
        "uci": "d7d6",
        "color": "b",
        "headline": "Control e5",
        "explanation": "Supports ...Nf6."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Open Sicilian",
        "explanation": "Opens the c-file."
      },
      {
        "move": "cxd4",
        "uci": "c5d4",
        "color": "b",
        "headline": "Trade wing for center pawn",
        "explanation": "Gives Black a 2-to-1 central pawn majority."
      },
      {
        "move": "Nxd4",
        "uci": "f3d4",
        "color": "w",
        "headline": "Recapture",
        "explanation": "Centralizes knight."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Attack e4",
        "explanation": "Forces Nc3."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Defend e4",
        "explanation": "Prepares setup against the Dragon."
      },
      {
        "move": "g6",
        "uci": "g7g6",
        "color": "b",
        "headline": "The Dragon fianchetto",
        "explanation": "Prepares ...Bg7 firing straight down the long diagonal at b2 and a1."
      }
    ]
  },
  {
    "id": "course-sicilian-sveshnikov",
    "name": "Sicilian Sveshnikov",
    "eco": "B33",
    "variation": "Dynamic Central Fight · 1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 e5",
    "preferredColor": "b",
    "tagline": "Accept a backward d6 pawn in exchange for tremendous piece activity and rapid central play.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "King-pawn push",
        "explanation": "White opens the center."
      },
      {
        "move": "c5",
        "uci": "c7c5",
        "color": "b",
        "headline": "Sicilian",
        "explanation": "Asymmetric counterplay."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Prepare d4",
        "explanation": "Natural development."
      },
      {
        "move": "Nc6",
        "uci": "b8c6",
        "color": "b",
        "headline": "Control d4",
        "explanation": "Flexible knight move."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Open Sicilian",
        "explanation": "White opens the center."
      },
      {
        "move": "cxd4",
        "uci": "c5d4",
        "color": "b",
        "headline": "Capture",
        "explanation": "Opens the c-file."
      },
      {
        "move": "Nxd4",
        "uci": "f3d4",
        "color": "w",
        "headline": "Active knight",
        "explanation": "Centralized piece."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Hit e4",
        "explanation": "Develops with tempo."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Guard e4",
        "explanation": "Completes knights."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "The Sveshnikov shock!",
        "explanation": "Kicks the d4 knight immediately, trading the d5 square for blazing piece dynamism."
      }
    ]
  },
  {
    "id": "course-sicilian-taimanov",
    "name": "Sicilian Taimanov",
    "eco": "B47",
    "variation": "Flexible Queenside Control · 1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 Nc6",
    "preferredColor": "b",
    "tagline": "Keep pawn structure ultra-flexible with ...e6, ...Nc6, and ...Qc7 for adaptable counterplay.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "Open center",
        "explanation": "White takes e4."
      },
      {
        "move": "c5",
        "uci": "c7c5",
        "color": "b",
        "headline": "Sicilian",
        "explanation": "Challenges d4."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Prepare d4",
        "explanation": "Standard move."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "headline": "Control d5 and f5",
        "explanation": "Prepares ...a6 and ...Qc7 without committing the d-pawn."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Open Sicilian",
        "explanation": "Opens the center."
      },
      {
        "move": "cxd4",
        "uci": "c5d4",
        "color": "b",
        "headline": "Trade pawns",
        "explanation": "Opens c-file."
      },
      {
        "move": "Nxd4",
        "uci": "f3d4",
        "color": "w",
        "headline": "Centralized knight",
        "explanation": "White recaptures."
      },
      {
        "move": "Nc6",
        "uci": "b8c6",
        "color": "b",
        "headline": "Taimanov setup",
        "explanation": "Maintains flexibility to play ...Qc7, ...Nf6, and ...a6."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Develop knight",
        "explanation": "Main response."
      },
      {
        "move": "Qc7",
        "uci": "d8c7",
        "color": "b",
        "headline": "Guard e5 and eye c-file",
        "explanation": "Prevents tactical shots and controls the center smoothly."
      }
    ]
  },
  {
    "id": "course-closed-sicilian",
    "name": "Closed Sicilian",
    "eco": "B25",
    "variation": "Kingside Fianchetto · 1. e4 c5 2. Nc3 Nc6 3. g3",
    "preferredColor": "w",
    "tagline": "Steer away from chaotic pawn trades into a rich positional kingside attack with Bg2 and f4.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "replyHint": "...c5",
        "headline": "King-pawn opening",
        "explanation": "Claims e4."
      },
      {
        "move": "c5",
        "uci": "c7c5",
        "color": "b",
        "headline": "Sicilian",
        "explanation": "Asymmetric fight."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "replyHint": "...Nc6",
        "headline": "Closed Sicilian sign",
        "explanation": "Delays d4 to develop harmoniously."
      },
      {
        "move": "Nc6",
        "uci": "b8c6",
        "color": "b",
        "headline": "Control d4",
        "explanation": "Logical development."
      },
      {
        "move": "g3",
        "uci": "g2g3",
        "color": "w",
        "replyHint": "...g6",
        "headline": "Prepare kingside fianchetto",
        "explanation": "Aims to lock down d5 with Bg2."
      },
      {
        "move": "g6",
        "uci": "g7g6",
        "color": "b",
        "headline": "Symmetrical fianchetto",
        "explanation": "Popular response."
      },
      {
        "move": "Bg2",
        "uci": "f1g2",
        "color": "w",
        "replyHint": "...Bg7",
        "headline": "Long-diagonal pressure",
        "explanation": "Guards e4 and eyes b7."
      },
      {
        "move": "Bg7",
        "uci": "f8g7",
        "color": "b",
        "headline": "Mirrors bishop",
        "explanation": "Completes fianchetto."
      },
      {
        "move": "d3",
        "uci": "d2d3",
        "color": "w",
        "headline": "Solid pawn structure",
        "explanation": "Prepares Be3, Qd2, and a slow kingside roll with f4."
      }
    ]
  },
  {
    "id": "course-caro-kann-classical",
    "name": "Caro-Kann: Classical",
    "eco": "B19",
    "variation": "Solid Bishop Plan · 1. e4 c6 2. d4 d5 3. Nc3 dxe4 4. Nxe4 Bf5",
    "preferredColor": "b",
    "tagline": "Eliminate White’s center tension cleanly and park your light-squared bishop safely outside.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "Central start",
        "explanation": "White grabs e4."
      },
      {
        "move": "c6",
        "uci": "c7c6",
        "color": "b",
        "headline": "Caro-Kann",
        "explanation": "Prepares ...d5 keeping c8 open."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Full center",
        "explanation": "White builds two-pawn center."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Challenge e4",
        "explanation": "Attacks the center immediately."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Classical defense",
        "explanation": "Defends e4 actively."
      },
      {
        "move": "dxe4",
        "uci": "d5e4",
        "color": "b",
        "headline": "Release tension",
        "explanation": "Clears the d-file."
      },
      {
        "move": "Nxe4",
        "uci": "c3e4",
        "color": "w",
        "headline": "Central knight",
        "explanation": "White recaptures."
      },
      {
        "move": "Bf5",
        "uci": "c8f5",
        "color": "b",
        "replyHint": "5. Ng3",
        "headline": "Trademark bishop move",
        "explanation": "Attacks the e4 knight while escaping the pawn chain."
      },
      {
        "move": "Ng3",
        "uci": "e4g3",
        "color": "w",
        "headline": "Chase the bishop",
        "explanation": "Main line test."
      },
      {
        "move": "Bg6",
        "uci": "f5g6",
        "color": "b",
        "headline": "Safe haven on g6",
        "explanation": "Controls e4/d3 and prepares ...Nd7 and ...e6."
      }
    ]
  },
  {
    "id": "course-french-winawer",
    "name": "French Winawer",
    "eco": "C18",
    "variation": "Sharp Pin Counterplay · 1. e4 e6 2. d4 d5 3. Nc3 Bb4",
    "preferredColor": "b",
    "tagline": "Pin White’s knight to shatter their queenside structure and fight directly for d4.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "King-pawn push",
        "explanation": "White opens e4."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "headline": "French Defense",
        "explanation": "Prepares solid ...d5."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Two-pawn center",
        "explanation": "White takes space."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Immediate strike",
        "explanation": "Challenges e4."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Classical move",
        "explanation": "Supports e4."
      },
      {
        "move": "Bb4",
        "uci": "f8b4",
        "color": "b",
        "replyHint": "4. e5",
        "headline": "The Winawer pin!",
        "explanation": "Indirectly undermines e4 by pinning its defender."
      },
      {
        "move": "e5",
        "uci": "e4e5",
        "color": "w",
        "headline": "Gain space",
        "explanation": "Main response."
      },
      {
        "move": "c5",
        "uci": "c7c5",
        "color": "b",
        "replyHint": "5. a3",
        "headline": "Attack the chain base",
        "explanation": "Strikes d4 immediately."
      },
      {
        "move": "a3",
        "uci": "a2a3",
        "color": "w",
        "headline": "Force bishop decision",
        "explanation": "White challenges the pin."
      },
      {
        "move": "Bxc3+",
        "uci": "b4c3",
        "color": "b",
        "headline": "Shatter queenside pawns",
        "explanation": "Doubles White’s c-pawns while steering into an unbalanced tactical battle."
      }
    ]
  },
  {
    "id": "course-french-tarrasch",
    "name": "French Tarrasch",
    "eco": "C03",
    "variation": "Flexible White Setup · 1. e4 e6 2. d4 d5 3. Nd2",
    "preferredColor": "w",
    "tagline": "Sidestep the Winawer pin completely while maintaining a harmonious attacking center.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "replyHint": "...e6",
        "headline": "Open game",
        "explanation": "Stakes central space."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "headline": "French Defense",
        "explanation": "Solid preparation."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "replyHint": "...d5",
        "headline": "Full center",
        "explanation": "Claims d4 and e4."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Strike e4",
        "explanation": "Black challenges immediately."
      },
      {
        "move": "Nd2",
        "uci": "b1d2",
        "color": "w",
        "replyHint": "...c5",
        "headline": "The Tarrasch dodge",
        "explanation": "Supports e4 without allowing ...Bb4 pins, keeping c3 free to reinforce d4."
      },
      {
        "move": "c5",
        "uci": "c7c5",
        "color": "b",
        "headline": "Hit the center",
        "explanation": "Active counterstrike."
      },
      {
        "move": "exd5",
        "uci": "e4d5",
        "color": "w",
        "replyHint": "...exd5",
        "headline": "Clarify the pawn structure",
        "explanation": "Avoids tangled closed lines."
      },
      {
        "move": "exd5",
        "uci": "e6d5",
        "color": "b",
        "headline": "IQP structure arises",
        "explanation": "Black accepts an isolated d-pawn."
      },
      {
        "move": "Ngf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Piece pressure on d4/d5",
        "explanation": "Develops cleanly toward the isolated pawn."
      }
    ]
  },
  {
    "id": "course-scandinavian-defense",
    "name": "Scandinavian Defense",
    "eco": "B01",
    "variation": "Immediate Strike · 1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5",
    "preferredColor": "b",
    "tagline": "Force White out of comfort zones on move one into a super-solid Caro-Kann-like setup.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "White opens e4",
        "explanation": "Claims central space."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "replyHint": "2. exd5",
        "headline": "Immediate counter-strike",
        "explanation": "Forces White to resolve central tension on move one."
      },
      {
        "move": "exd5",
        "uci": "e4d5",
        "color": "w",
        "headline": "Virtually forced",
        "explanation": "Main test."
      },
      {
        "move": "Qxd5",
        "uci": "d8d5",
        "color": "b",
        "replyHint": "3. Nc3",
        "headline": "Recapture actively",
        "explanation": "Centralizes queen briefly to win space."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Gain tempo on queen",
        "explanation": "Develops while attacking."
      },
      {
        "move": "Qa5",
        "uci": "d5a5",
        "color": "b",
        "replyHint": "4. d4",
        "headline": "Classic retreat",
        "explanation": "Pins the c3 knight lightly and stays safe outside pawn attacks."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Take center",
        "explanation": "White expands."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Develop kingside",
        "explanation": "Controls d5 and e4."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Smooth development",
        "explanation": "White completes knights."
      },
      {
        "move": "Bf5",
        "uci": "c8f5",
        "color": "b",
        "headline": "Outside the pawn chain!",
        "explanation": "Just like the Caro-Kann, Black’s light-squared bishop escapes before ...e6."
      }
    ]
  },
  {
    "id": "course-pirc-defense",
    "name": "Pirc Defense",
    "eco": "B07",
    "variation": "Hypermodern Counter · 1. e4 d6 2. d4 Nf6 3. Nc3 g6",
    "preferredColor": "b",
    "tagline": "Invite White’s broad pawn center and dismantle it later with ...Bg7, ...O-O, and ...e5 or ...c5.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "White claims e4",
        "explanation": "Opens lines."
      },
      {
        "move": "d6",
        "uci": "d7d6",
        "color": "b",
        "headline": "Control e5",
        "explanation": "Flexible hypermodern start."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Broad center",
        "explanation": "White accepts the challenge."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Hit e4 immediately",
        "explanation": "Forces White to defend."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Guard e4",
        "explanation": "Natural response."
      },
      {
        "move": "g6",
        "uci": "g7g6",
        "color": "b",
        "replyHint": "4. Nf3",
        "headline": "Prepare fianchetto",
        "explanation": "Aims the dark-squared bishop at d4."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Classical system",
        "explanation": "Safe development."
      },
      {
        "move": "Bg7",
        "uci": "f8g7",
        "color": "b",
        "headline": "Castle-ready bishop",
        "explanation": "Pressures the center from afar."
      },
      {
        "move": "Be2",
        "uci": "f1e2",
        "color": "w",
        "headline": "Prepare castling",
        "explanation": "Solid setup."
      },
      {
        "move": "O-O",
        "uci": "e8g8",
        "color": "b",
        "headline": "Safe king first",
        "explanation": "Black prepares ...c5 or ...e5 counterplay."
      }
    ]
  },
  {
    "id": "course-modern-defense",
    "name": "Modern Defense",
    "eco": "B06",
    "variation": "Robatsch Fianchetto · 1. e4 g6 2. d4 Bg7",
    "preferredColor": "b",
    "tagline": "Delay committing any central pawns so you can counterattack White’s exact setup flexibly.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "King-pawn push",
        "explanation": "White opens e4."
      },
      {
        "move": "g6",
        "uci": "g7g6",
        "color": "b",
        "headline": "Ultra-flexible start",
        "explanation": "Prepares ...Bg7 without revealing knight placement yet."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Claim the center",
        "explanation": "White builds a classical duo."
      },
      {
        "move": "Bg7",
        "uci": "f8g7",
        "color": "b",
        "replyHint": "3. Nc3",
        "headline": "Unleash the sniper bishop",
        "explanation": "Immediately targets d4 and b2."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Develop and support e4",
        "explanation": "Standard setup."
      },
      {
        "move": "d6",
        "uci": "d7d6",
        "color": "b",
        "replyHint": "4. Nf3",
        "headline": "Control e5",
        "explanation": "Opens the c8 bishop and prepares ...a6 or ...c6."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Classical line",
        "explanation": "Solid development."
      },
      {
        "move": "a6",
        "uci": "a7a6",
        "color": "b",
        "headline": "Flexible expansion",
        "explanation": "Prepares ...b5 and ...Bb7 queenside counterplay."
      }
    ]
  },
  {
    "id": "course-alekhine-defense",
    "name": "Alekhine Defense",
    "eco": "B03",
    "variation": "Provocative Counter · 1. e4 Nf6 2. e5 Nd5",
    "preferredColor": "b",
    "tagline": "Lure White’s pawns too far forward, then surround and undermine the overextended center.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "King-pawn start",
        "explanation": "White grabs e4."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Provoke e5!",
        "explanation": "Attacks e4 immediately, tempting White to overextend."
      },
      {
        "move": "e5",
        "uci": "e4e5",
        "color": "w",
        "headline": "Chase the knight",
        "explanation": "Main critical response."
      },
      {
        "move": "Nd5",
        "uci": "f6d5",
        "color": "b",
        "headline": "Central pivot",
        "explanation": "Prepares to attack the forward pawns."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Broad pawn center",
        "explanation": "White builds space."
      },
      {
        "move": "d6",
        "uci": "d7d6",
        "color": "b",
        "headline": "Strike immediately!",
        "explanation": "Pressures e5 and opens diagonals for ...Bg4 or ...Bf5."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Support e5",
        "explanation": "Modern defense."
      },
      {
        "move": "Bg4",
        "uci": "c8g4",
        "color": "b",
        "headline": "Pin the defender",
        "explanation": "Puts immediate pressure on White’s central grip."
      }
    ]
  },
  {
    "id": "course-slav-defense",
    "name": "Slav Defense",
    "eco": "D15",
    "variation": "Solid Triangle · 1. d4 d5 2. c4 c6",
    "preferredColor": "b",
    "tagline": "Meet the Queen’s Gambit head-on without ever trapping your light-squared bishop.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Queen-pawn start",
        "explanation": "White anchors d4."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Claim d5",
        "explanation": "Prevents e4."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "headline": "Queen’s Gambit",
        "explanation": "Pressures d5."
      },
      {
        "move": "c6",
        "uci": "c7c6",
        "color": "b",
        "replyHint": "3. Nf3",
        "headline": "The Slav wall",
        "explanation": "Supports d5 solidly while leaving the c8 bishop totally free."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Natural development",
        "explanation": "Guards d4 and stops ...e5."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Develop kingside",
        "explanation": "Controls e4."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Pressure d5",
        "explanation": "Main line."
      },
      {
        "move": "dxc4",
        "uci": "d5c4",
        "color": "b",
        "replyHint": "4. a4",
        "headline": "Release tension cleanly",
        "explanation": "Threatens ...b5 to hold the pawn and prepares ...Bf5."
      },
      {
        "move": "a4",
        "uci": "a2a4",
        "color": "w",
        "headline": "Stop ...b5",
        "explanation": "White clamps down queenside."
      },
      {
        "move": "Bf5",
        "uci": "c8f5",
        "color": "b",
        "headline": "Bishop escapes outside!",
        "explanation": "Reaches an ideal diagonal before ...e6."
      }
    ]
  },
  {
    "id": "course-semi-slav",
    "name": "Semi-Slav Defense",
    "eco": "D45",
    "variation": "Iron Triangle · 1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 e6",
    "preferredColor": "b",
    "tagline": "Combine Slav solidity with Queen’s Gambit Declined bite for fierce counterattacking chances.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Anchor d4",
        "explanation": "Classical start."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Stake out d5",
        "explanation": "Prevents e4."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "headline": "Queen’s Gambit",
        "explanation": "Undermines d5."
      },
      {
        "move": "c6",
        "uci": "c7c6",
        "color": "b",
        "headline": "Slav support",
        "explanation": "Keeps the triangle ready."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Develop knight",
        "explanation": "Standard move."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Guard d5",
        "explanation": "Develops actively."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Increase pressure",
        "explanation": "Main test."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "headline": "Complete the iron triangle",
        "explanation": "Unlocks ...dxc4 followed by ...b5 or ...Nbd7 and ...c5 counterplay."
      }
    ]
  },
  {
    "id": "course-qga",
    "name": "Queen's Gambit Accepted",
    "eco": "D20",
    "variation": "Active Counterplay · 1. d4 d5 2. c4 dxc4",
    "preferredColor": "b",
    "tagline": "Eliminate White’s central grip early and strike back cleanly with ...c5 and active minor pieces.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Anchor d4",
        "explanation": "White opens d4."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Equal center",
        "explanation": "Black claims d5."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "headline": "Queen’s Gambit",
        "explanation": "Offers the flank pawn."
      },
      {
        "move": "dxc4",
        "uci": "d5c4",
        "color": "b",
        "replyHint": "3. Nf3",
        "headline": "Accept temporarily",
        "explanation": "Don’t try to cling to c4—use the open lines for fast development!"
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Prevent ...e5",
        "explanation": "Most precise move order."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Control e4",
        "explanation": "Natural development."
      },
      {
        "move": "e3",
        "uci": "e2e3",
        "color": "w",
        "headline": "Recover the c4 pawn",
        "explanation": "Opens the f1 bishop."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "headline": "Open the dark-squared bishop",
        "explanation": "Prepares ...c5 and ...a6 for effortless equality."
      },
      {
        "move": "Bxc4",
        "uci": "f1c4",
        "color": "w",
        "headline": "Material restored",
        "explanation": "Clean open position."
      },
      {
        "move": "c5",
        "uci": "c7c5",
        "color": "b",
        "headline": "Challenge White’s center",
        "explanation": "The signature QGA strike."
      }
    ]
  },
  {
    "id": "course-catalan",
    "name": "Catalan Opening",
    "eco": "E04",
    "variation": "Long-Diagonal Squeeze · 1. d4 Nf6 2. c4 e6 3. g3",
    "preferredColor": "w",
    "tagline": "Fianchetto on g2 to exert relentless positional pressure down the h1-a8 diagonal.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "Control e5",
        "explanation": "Solid queen-pawn start."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Flexible reply",
        "explanation": "Prevents e4."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "replyHint": "...e6",
        "headline": "Queenside space",
        "explanation": "Expands on the c-file."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "headline": "Support d5",
        "explanation": "Classic QGD/Nimzo move order."
      },
      {
        "move": "g3",
        "uci": "g2g3",
        "color": "w",
        "replyHint": "...d5",
        "headline": "The Catalan signature",
        "explanation": "Prepares Bg2 slicing right through Black’s queenside."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Claim the center",
        "explanation": "Challenges c4."
      },
      {
        "move": "Bg2",
        "uci": "f1g2",
        "color": "w",
        "replyHint": "...Be7",
        "headline": "Pressure d5 and b7",
        "explanation": "White’s prized positional piece."
      },
      {
        "move": "Be7",
        "uci": "f8e7",
        "color": "b",
        "headline": "Solid kingside",
        "explanation": "Prepares castling."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Natural development",
        "explanation": "Prepares O-O and Qc2 to dominate the dark and light squares alike."
      }
    ]
  },
  {
    "id": "course-jobava-london",
    "name": "Jobava London",
    "eco": "D01",
    "variation": "Dynamic Bf4 + Nc3 · 1. d4 d5 2. Bf4 Nf6 3. Nc3",
    "preferredColor": "w",
    "tagline": "Supercharge the London System with Nc3 targeting c7 and fast attacking ideas on e4.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "replyHint": "...d5",
        "headline": "Claim the center",
        "explanation": "Opens c1 immediately."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Black matches center",
        "explanation": "Stops e4."
      },
      {
        "move": "Bf4",
        "uci": "c1f4",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "Outside bishop",
        "explanation": "Owns the h2-b8 diagonal."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Develop kingside",
        "explanation": "Covers e4."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "replyHint": "...c6",
        "headline": "The Jobava twist!",
        "explanation": "Eyes Nb5 threatening Nxc7+ against careless play and backs up e4."
      },
      {
        "move": "c6",
        "uci": "c7c6",
        "color": "b",
        "headline": "Guard b5 and c7",
        "explanation": "Solid response."
      },
      {
        "move": "e3",
        "uci": "e2e3",
        "color": "w",
        "headline": "Complete the flexible base",
        "explanation": "Prepares Nf3, h4, or Bd3 depending on Black’s setup."
      },
      {
        "move": "Bf5",
        "uci": "c8f5",
        "color": "b",
        "headline": "Active counter-bishop",
        "explanation": "Popular response."
      },
      {
        "move": "f3",
        "uci": "f2f3",
        "color": "w",
        "headline": "Prepare a fiery g4-h4 push",
        "explanation": "Gives White real attacking ambition right out of the opening."
      }
    ]
  },
  {
    "id": "course-torre-attack",
    "name": "Torre Attack",
    "eco": "A48",
    "variation": "Pin Pressure · 1. d4 Nf6 2. Nf3 e6 3. Bg5",
    "preferredColor": "w",
    "tagline": "Simple, sturdy development with an active Bg5 pin and easy attacking plans.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "Queen-pawn start",
        "explanation": "Controls e5."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Flexible defense",
        "explanation": "Covers e4."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "replyHint": "...e6",
        "headline": "Solid development",
        "explanation": "Supports d4."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "headline": "Prepares ...d5 or ...Be7",
        "explanation": "Solid choice."
      },
      {
        "move": "Bg5",
        "uci": "c1g5",
        "color": "w",
        "replyHint": "...Be7",
        "headline": "The Torre pin",
        "explanation": "Unleashes the dark-squared bishop before e3 shuts it in."
      },
      {
        "move": "Be7",
        "uci": "f8e7",
        "color": "b",
        "headline": "Break the pin",
        "explanation": "Prepares castling."
      },
      {
        "move": "e3",
        "uci": "e2e3",
        "color": "w",
        "headline": "Rock-solid triangle",
        "explanation": "Guards d4 and opens the f1 bishop."
      },
      {
        "move": "O-O",
        "uci": "e8g8",
        "color": "b",
        "headline": "Safe king",
        "explanation": "Black castles early."
      },
      {
        "move": "Nbd2",
        "uci": "b1d2",
        "color": "w",
        "headline": "Support c3 and e4",
        "explanation": "Prepares Bd3, O-O, and a timely central break."
      }
    ]
  },
  {
    "id": "course-colle-system",
    "name": "Colle System",
    "eco": "D05",
    "variation": "Coiled Spring · 1. d4 d5 2. Nf3 Nf6 3. e3",
    "preferredColor": "w",
    "tagline": "Develop compactly behind d4 and explode straight through the center with the e4 break.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "replyHint": "...d5",
        "headline": "Anchor the center",
        "explanation": "Classic start."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Match center",
        "explanation": "Stops e4 for now."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "Guard e5",
        "explanation": "Solid move."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Mirror knights",
        "explanation": "Controls e4."
      },
      {
        "move": "e3",
        "uci": "e2e3",
        "color": "w",
        "replyHint": "...e6",
        "headline": "Colle foundation",
        "explanation": "Opens f1 so the bishop lands cleanly on d3."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "headline": "Solid reply",
        "explanation": "Prepares ...c5 and ...Be7."
      },
      {
        "move": "Bd3",
        "uci": "f1d3",
        "color": "w",
        "replyHint": "...c5",
        "headline": "Aim at h7 and e4",
        "explanation": "The powerhouse Colle bishop."
      },
      {
        "move": "c5",
        "uci": "c7c5",
        "color": "b",
        "headline": "Test d4",
        "explanation": "Main counterplay."
      },
      {
        "move": "c3",
        "uci": "c2c3",
        "color": "w",
        "headline": "Reinforce d4",
        "explanation": "Completes the pyramid preparing Nbd2, O-O, and e4!"
      }
    ]
  },
  {
    "id": "course-trompowsky",
    "name": "Trompowsky Attack",
    "eco": "A45",
    "variation": "Anti-Indian Strike · 1. d4 Nf6 2. Bg5",
    "preferredColor": "w",
    "tagline": "Cut straight through Nimzo/KID/Grünfeld prep on move two by threatening to damage Black’s kingside.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "Central start",
        "explanation": "Stakes space."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Indian setup",
        "explanation": "Stops e4."
      },
      {
        "move": "Bg5",
        "uci": "c1g5",
        "color": "w",
        "replyHint": "...Ne4",
        "headline": "The Trompowsky surprise!",
        "explanation": "Immediately asks Black what they’re doing about Bxf6 doubling their pawns."
      },
      {
        "move": "Ne4",
        "uci": "f6e4",
        "color": "b",
        "headline": "Most aggressive reply",
        "explanation": "Hits the bishop and threatens ...Nxg5."
      },
      {
        "move": "Bf4",
        "uci": "g5f4",
        "color": "w",
        "replyHint": "...d5",
        "headline": "Active retreat",
        "explanation": "Keeps the bishop pair idea alive while guarding d2/e3."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Claim center",
        "explanation": "Fights for space."
      },
      {
        "move": "f3",
        "uci": "f2f3",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "Kick the knight away",
        "explanation": "Gains tempo and supports e4."
      },
      {
        "move": "Nf6",
        "uci": "e4f6",
        "color": "b",
        "headline": "Knight steps back",
        "explanation": "Balanced battle with fresh original positions."
      }
    ]
  },
  {
    "id": "course-nimzo-indian",
    "name": "Nimzo-Indian Defense",
    "eco": "E20",
    "variation": "Control Over e4 · 1. d4 Nf6 2. c4 e6 3. Nc3 Bb4",
    "preferredColor": "b",
    "tagline": "Stop White’s e4 push with piece pressure instead of pawn clashes—trusted by every World Champion.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Queen-pawn opening",
        "explanation": "Claims d4."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Flexible control",
        "explanation": "Watches e4."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "headline": "Queenside expansion",
        "explanation": "Contests d5."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "headline": "Unleash the dark bishop",
        "explanation": "Prepares ...Bb4 or ...d5."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Prepares e4",
        "explanation": "Invites the Nimzo pin."
      },
      {
        "move": "Bb4",
        "uci": "f8b4",
        "color": "b",
        "replyHint": "4. e3",
        "headline": "The Nimzo-Indian pin!",
        "explanation": "Neutralizes e4 indirectly and threatens doubled c-pawns."
      },
      {
        "move": "e3",
        "uci": "e2e3",
        "color": "w",
        "headline": "Rubinstein main line",
        "explanation": "Develops calmly."
      },
      {
        "move": "O-O",
        "uci": "e8g8",
        "color": "b",
        "replyHint": "5. Bd3",
        "headline": "Castle immediately",
        "explanation": "King safety first while keeping complete flexibility."
      },
      {
        "move": "Bd3",
        "uci": "f1d3",
        "color": "w",
        "headline": "Aim at kingside",
        "explanation": "Develops actively."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Strike the center",
        "explanation": "Challenges c4 now that castling is complete."
      }
    ]
  },
  {
    "id": "course-queens-indian",
    "name": "Queen's Indian Defense",
    "eco": "E15",
    "variation": "Diagonal Lock · 1. d4 Nf6 2. c4 e6 3. Nf3 b6",
    "preferredColor": "b",
    "tagline": "Fight for the crucial e4 square by fianchettoing your light-squared bishop onto b7.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Queen-pawn start",
        "explanation": "White anchors d4."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Control e4",
        "explanation": "Flexible start."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "headline": "Queenside space",
        "explanation": "Expands c-file."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "headline": "Open f8 bishop",
        "explanation": "Prepares Indian setup."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Prevents ...Bb4 pin issues",
        "explanation": "Side-steps the Nimzo."
      },
      {
        "move": "b6",
        "uci": "b7b6",
        "color": "b",
        "replyHint": "4. g3",
        "headline": "Queen’s Indian fianchetto",
        "explanation": "Prepares ...Bb7 to clamp down on e4 forever."
      },
      {
        "move": "g3",
        "uci": "g2g3",
        "color": "w",
        "headline": "Fianchetto battle",
        "explanation": "Main test for control of the long diagonal."
      },
      {
        "move": "Bb7",
        "uci": "c8b7",
        "color": "b",
        "headline": "Complete the grip",
        "explanation": "Eyes e4 and g2."
      },
      {
        "move": "Bg2",
        "uci": "f1g2",
        "color": "w",
        "headline": "Opposing sniper",
        "explanation": "Contests the h1-a8 diagonal."
      },
      {
        "move": "Be7",
        "uci": "f8e7",
        "color": "b",
        "headline": "Prepare castling",
        "explanation": "Super-solid classical Indian position."
      }
    ]
  },
  {
    "id": "course-grunfeld-defense",
    "name": "Grünfeld Defense",
    "eco": "D85",
    "variation": "Dynamic Center Assault · 1. d4 Nf6 2. c4 g6 3. Nc3 d5",
    "preferredColor": "b",
    "tagline": "Let White build a massive pawn center only to shred it with ...Bg7, ...c5, and piece pressure.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "White opens d4",
        "explanation": "Central stake."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Flexible control",
        "explanation": "Prevents e4."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "headline": "Queenside expansion",
        "explanation": "Takes space."
      },
      {
        "move": "g6",
        "uci": "g7g6",
        "color": "b",
        "headline": "Prepare dark-squared fianchetto",
        "explanation": "Aims at d4."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Build toward e4",
        "explanation": "Invites the Grünfeld strike."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "replyHint": "4. cxd5",
        "headline": "The Grünfeld counter-blow!",
        "explanation": "Offers the center right back to trigger intense pressure against d4."
      },
      {
        "move": "cxd5",
        "uci": "c4d5",
        "color": "w",
        "headline": "Exchange Variation",
        "explanation": "Most critical test."
      },
      {
        "move": "Nxd5",
        "uci": "f6d5",
        "color": "b",
        "headline": "Trade or provoke e4",
        "explanation": "Active piece play."
      },
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "headline": "Huge center",
        "explanation": "White takes three files."
      },
      {
        "move": "Nxc3",
        "uci": "d5c3",
        "color": "b",
        "headline": "Shatter support",
        "explanation": "After bxc3 Bg7 Black attacks d4 mercilessly with ...c5 and ...Nc6."
      }
    ]
  },
  {
    "id": "course-modern-benoni",
    "name": "Modern Benoni",
    "eco": "A70",
    "variation": "Asymmetrical Counter · 1. d4 Nf6 2. c4 c5 3. d5 e6",
    "preferredColor": "b",
    "tagline": "Create razor-sharp pawn-majority imbalances where every move counts on both wings.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Queen-pawn start",
        "explanation": "Claims d4."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Indian setup",
        "explanation": "Stops e4."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "headline": "Gain space",
        "explanation": "Expands c-file."
      },
      {
        "move": "c5",
        "uci": "c7c5",
        "color": "b",
        "headline": "Challenge d4 immediately",
        "explanation": "Forces White to make a structural commitment."
      },
      {
        "move": "d5",
        "uci": "d4d5",
        "color": "w",
        "headline": "Grab space",
        "explanation": "Critical reply."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "replyHint": "4. Nc3",
        "headline": "Undermine the wedge",
        "explanation": "Sets up a queenside pawn majority after ...exd5."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "headline": "Support d5",
        "explanation": "Standard development."
      },
      {
        "move": "exd5",
        "uci": "e6d5",
        "color": "b",
        "headline": "Clarify the imbalance",
        "explanation": "Black opens the e-file."
      },
      {
        "move": "cxd5",
        "uci": "c4d5",
        "color": "w",
        "headline": "White recaptures",
        "explanation": "Fixes the Benoni structure."
      },
      {
        "move": "d6",
        "uci": "d7d6",
        "color": "b",
        "headline": "Seal e5",
        "explanation": "Opens c8 and prepares ...g6, ...Bg7, and ...b5 expansion!"
      }
    ]
  },
  {
    "id": "course-benko-gambit",
    "name": "Benko Gambit",
    "eco": "A57",
    "variation": "Long-Term Pressure · 1. d4 Nf6 2. c4 c5 3. d5 b5",
    "preferredColor": "b",
    "tagline": "Sacrifice a pawn for permanent open a- and b-files dominating White’s queenside into the endgame.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Queen-pawn start",
        "explanation": "Claims d4."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Indian control",
        "explanation": "Covers e4."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "headline": "Space grab",
        "explanation": "Expands queenside."
      },
      {
        "move": "c5",
        "uci": "c7c5",
        "color": "b",
        "headline": "Strike d4",
        "explanation": "Invites d5."
      },
      {
        "move": "d5",
        "uci": "d4d5",
        "color": "w",
        "headline": "Claim space",
        "explanation": "Main move."
      },
      {
        "move": "b5",
        "uci": "b7b5",
        "color": "b",
        "replyHint": "4. cxb5",
        "headline": "The Benko Gambit!",
        "explanation": "Sacrifices a wing pawn for relentless pressure down the a- and b-files."
      },
      {
        "move": "cxb5",
        "uci": "c4b5",
        "color": "w",
        "headline": "Accept the pawn",
        "explanation": "Most testing line."
      },
      {
        "move": "a6",
        "uci": "a7a6",
        "color": "b",
        "headline": "Open both wing files!",
        "explanation": "If bxa6 Black regains long-term queenside initiative with ...g6 and ...Bg7."
      },
      {
        "move": "bxa6",
        "uci": "b5a6",
        "color": "w",
        "headline": "Second capture",
        "explanation": "Leads to classic Benko compensation."
      },
      {
        "move": "Bxa6",
        "uci": "c8a6",
        "color": "b",
        "headline": "Raking diagonal",
        "explanation": "Targets f1 and prepares ...d6 and ...Rfb8/Qa5."
      }
    ]
  },
  {
    "id": "course-bogo-indian",
    "name": "Bogo-Indian Defense",
    "eco": "E11",
    "variation": "Solid Check · 1. d4 Nf6 2. c4 e6 3. Nf3 Bb4+",
    "preferredColor": "b",
    "tagline": "A calm, reliable sibling to the Nimzo-Indian that fights for light squares effortlessly.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Queen-pawn start",
        "explanation": "Claims d4."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Stops e4",
        "explanation": "Flexible move."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "headline": "Expands queenside",
        "explanation": "Standard QG/Indian."
      },
      {
        "move": "e6",
        "uci": "e7e6",
        "color": "b",
        "headline": "Prepares ...Bb4+",
        "explanation": "Opens f8 bishop."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "headline": "Avoids Nimzo Nc3 pin",
        "explanation": "Common anti-Nimzo move."
      },
      {
        "move": "Bb4+",
        "uci": "f8b4",
        "color": "b",
        "replyHint": "4. Bd2",
        "headline": "Check with tempo!",
        "explanation": "Forces White to block and trade or bend their setup."
      },
      {
        "move": "Bd2",
        "uci": "c1d2",
        "color": "w",
        "headline": "Most common block",
        "explanation": "Offers bishop trade."
      },
      {
        "move": "Qe7",
        "uci": "d8e7",
        "color": "b",
        "headline": "Keep control of e4",
        "explanation": "Defends b4 so trading isn’t forced badly and supports ...e5 later."
      }
    ]
  },
  {
    "id": "course-dutch-defense",
    "name": "Dutch Defense",
    "eco": "A87",
    "variation": "Leningrad Attack · 1. d4 f5",
    "preferredColor": "b",
    "tagline": "Fight for e4 aggressively on move one and steer into dynamic kingside attacking battles.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "headline": "Queen-pawn opening",
        "explanation": "Claims d4."
      },
      {
        "move": "f5",
        "uci": "f7f5",
        "color": "b",
        "replyHint": "2. c4",
        "headline": "The Dutch strike!",
        "explanation": "Seizes e4 right away and signals serious winning ambition."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "headline": "Gain queenside space",
        "explanation": "Normal reply."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Double control of e4",
        "explanation": "Natural development."
      },
      {
        "move": "g3",
        "uci": "g2g3",
        "color": "w",
        "headline": "Fianchetto anti-Dutch",
        "explanation": "Most principled test."
      },
      {
        "move": "g6",
        "uci": "g7g6",
        "color": "b",
        "replyHint": "4. Bg2",
        "headline": "Leningrad Dutch",
        "explanation": "Combines the Dutch f5 pawn with a King’s Indian bishop!"
      },
      {
        "move": "Bg2",
        "uci": "f1g2",
        "color": "w",
        "headline": "Pressure long diagonal",
        "explanation": "White eyes b7 and e4."
      },
      {
        "move": "Bg7",
        "uci": "f8g7",
        "color": "b",
        "headline": "Ready to castle",
        "explanation": "Sets up ...d6 and ...e5 counterplay."
      }
    ]
  },
  {
    "id": "course-english-opening",
    "name": "English Opening",
    "eco": "A20",
    "variation": "Reversed Sicilian · 1. c4 e5 2. Nc3 Nf6 3. g3",
    "preferredColor": "w",
    "tagline": "Control d5 from the flank and unleash an extra-tempo Dragon setup against 1...e5.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "replyHint": "...e5",
        "headline": "Claim d5 from the flank",
        "explanation": "Flexible opening that dodges forced d4/e4 theory."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "Reversed Sicilian",
        "explanation": "Black stakes out e5."
      },
      {
        "move": "Nc3",
        "uci": "b1c3",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "Reinforce d5",
        "explanation": "Develops toward the center."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Develop kingside",
        "explanation": "Controls d5 and e4."
      },
      {
        "move": "g3",
        "uci": "g2g3",
        "color": "w",
        "replyHint": "...d5",
        "headline": "Prepare Bg2",
        "explanation": "Turns the bishop into a long-diagonal powerhouse."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Open the center",
        "explanation": "Critical response."
      },
      {
        "move": "cxd5",
        "uci": "c4d5",
        "color": "w",
        "replyHint": "...Nxd5",
        "headline": "Trade wing for center pawn",
        "explanation": "Opens the c-file."
      },
      {
        "move": "Nxd5",
        "uci": "f6d5",
        "color": "b",
        "headline": "Black recaptures",
        "explanation": "Central knight."
      },
      {
        "move": "Bg2",
        "uci": "f1g2",
        "color": "w",
        "headline": "Hit the knight with tempo!",
        "explanation": "Pins down d5 and gives White crisp positional pressure."
      }
    ]
  },
  {
    "id": "course-reti-opening",
    "name": "Réti Opening",
    "eco": "A09",
    "variation": "Hypermodern Control · 1. Nf3 d5 2. c4",
    "preferredColor": "w",
    "tagline": "Control the center from afar with pieces and flank fianchettoes before committing central pawns.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "replyHint": "...d5",
        "headline": "Ultra-flexible start",
        "explanation": "Develops a knight while guarding e5 and d4."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Black occupies center",
        "explanation": "Natural response."
      },
      {
        "move": "c4",
        "uci": "c2c4",
        "color": "w",
        "replyHint": "...d4",
        "headline": "Hit d5 from the flank!",
        "explanation": "Invites Black to resolve the center early."
      },
      {
        "move": "d4",
        "uci": "d5d4",
        "color": "b",
        "headline": "Grab space",
        "explanation": "Ambitious reply."
      },
      {
        "move": "e3",
        "uci": "e2e3",
        "color": "w",
        "replyHint": "...Nc6",
        "headline": "Undermine the d4 wedge",
        "explanation": "Prepares quick development and open diagonals."
      },
      {
        "move": "Nc6",
        "uci": "b8c6",
        "color": "b",
        "headline": "Defend d4",
        "explanation": "Logical move."
      },
      {
        "move": "exd4",
        "uci": "e3d4",
        "color": "w",
        "replyHint": "...Nxd4",
        "headline": "Clear the e-file",
        "explanation": "Breaks open lines."
      },
      {
        "move": "Nxd4",
        "uci": "c6d4",
        "color": "b",
        "headline": "Black captures",
        "explanation": "Active knight."
      },
      {
        "move": "Nxd4",
        "uci": "f3d4",
        "color": "w",
        "replyHint": "...Qxd4",
        "headline": "Trade knights",
        "explanation": "White recaptures cleanly and prepares d3, Be3, and easy development."
      },
      {
        "move": "Qxd4",
        "uci": "d8d4",
        "color": "b",
        "headline": "Early queen exposure",
        "explanation": "Exposing the queen early invites White to play Nc3 next, developing with tempo."
      }
    ]
  },
  {
    "id": "course-kings-indian-attack",
    "name": "King's Indian Attack",
    "eco": "A07",
    "variation": "Universal System · 1. Nf3 d5 2. g3 Nf6 3. Bg2",
    "preferredColor": "w",
    "tagline": "Play a smooth, repeatable setup against virtually anything and launch a devastating e4-e5 kingside attack.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "replyHint": "...d5",
        "headline": "Flexible start",
        "explanation": "Guards e5 and d4."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Center pawn",
        "explanation": "Black occupies d5."
      },
      {
        "move": "g3",
        "uci": "g2g3",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "Fianchetto prep",
        "explanation": "Builds the KIA shell."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Natural development",
        "explanation": "Stops e4 briefly."
      },
      {
        "move": "Bg2",
        "uci": "f1g2",
        "color": "w",
        "replyHint": "...c6",
        "headline": "Safe bishop home",
        "explanation": "Fires down the long diagonal."
      },
      {
        "move": "c6",
        "uci": "c7c6",
        "color": "b",
        "headline": "Solid pawn chain",
        "explanation": "Black guards d5."
      },
      {
        "move": "O-O",
        "uci": "e1g1",
        "color": "w",
        "replyHint": "...Bg4",
        "headline": "Castle early",
        "explanation": "King safety first."
      },
      {
        "move": "Bg4",
        "uci": "c8g4",
        "color": "b",
        "headline": "Active bishop",
        "explanation": "Develops outside."
      },
      {
        "move": "d3",
        "uci": "d2d3",
        "color": "w",
        "headline": "Prepare Nbd2 and e4!",
        "explanation": "Launches the classic KIA central surge."
      }
    ]
  },
  {
    "id": "course-birds-opening",
    "name": "Bird's Opening",
    "eco": "A02",
    "variation": "Reversed Dutch · 1. f4",
    "preferredColor": "w",
    "tagline": "Take immediate control over e5 with a flank fianchetto and aggressive kingside attack.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "f4",
        "uci": "f2f4",
        "color": "w",
        "replyHint": "...d5",
        "headline": "Clamp down on e5",
        "explanation": "Starts a reversed Dutch with an extra tempo."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Classical reply",
        "explanation": "Black takes d5."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "Double control of e5",
        "explanation": "Prevents ...e5 counterplay."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Develop kingside",
        "explanation": "Controls e4."
      },
      {
        "move": "e3",
        "uci": "e2e3",
        "color": "w",
        "replyHint": "...g6",
        "headline": "Solid support",
        "explanation": "Prepares b3 and Bb2 or Be2."
      },
      {
        "move": "g6",
        "uci": "g7g6",
        "color": "b",
        "headline": "Fianchetto reply",
        "explanation": "Popular setup."
      },
      {
        "move": "b3",
        "uci": "b2b3",
        "color": "w",
        "replyHint": "...Bg7",
        "headline": "Aim at e5 from b2!",
        "explanation": "Twin control of e5 from both flanks."
      },
      {
        "move": "Bg7",
        "uci": "f8g7",
        "color": "b",
        "headline": "Opposing bishop",
        "explanation": "Long-diagonal duel."
      },
      {
        "move": "Bb2",
        "uci": "c1b2",
        "color": "w",
        "headline": "Harmonious Bird setup",
        "explanation": "Easy castling and Ne5 outpost plans ahead."
      }
    ]
  },
  {
    "id": "course-larsen-attack",
    "name": "Nimzowitsch-Larsen Attack",
    "eco": "A01",
    "variation": "Hypermodern Sniper · 1. b3",
    "preferredColor": "w",
    "tagline": "Aim a surprise sniper bishop straight at Black’s kingside from b2 with ultra-fresh middlegames.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "b3",
        "uci": "b2b3",
        "color": "w",
        "replyHint": "...e5",
        "headline": "Prepare the b2 sniper",
        "explanation": "Fresh hypermodern start targeting e5 and g7."
      },
      {
        "move": "e5",
        "uci": "e7e5",
        "color": "b",
        "headline": "Claim center",
        "explanation": "Most popular reply."
      },
      {
        "move": "Bb2",
        "uci": "c1b2",
        "color": "w",
        "replyHint": "...Nc6",
        "headline": "Attack e5 immediately!",
        "explanation": "Pressures the center on move two."
      },
      {
        "move": "Nc6",
        "uci": "b8c6",
        "color": "b",
        "headline": "Defend e5",
        "explanation": "Natural knight move."
      },
      {
        "move": "e3",
        "uci": "e2e3",
        "color": "w",
        "replyHint": "...d5",
        "headline": "Keep diagonals open",
        "explanation": "Prepares Bb5 pin or Nf3."
      },
      {
        "move": "d5",
        "uci": "d7d5",
        "color": "b",
        "headline": "Full pawn center",
        "explanation": "Ambitious reply."
      },
      {
        "move": "Bb5",
        "uci": "f1b5",
        "color": "w",
        "replyHint": "...Bd6",
        "headline": "Pin the defender of e5!",
        "explanation": "Threatens Bxe5 right away."
      },
      {
        "move": "Bd6",
        "uci": "f8d6",
        "color": "b",
        "headline": "Guard e5 solidly",
        "explanation": "Natural defense."
      },
      {
        "move": "f4",
        "uci": "f2f4",
        "color": "w",
        "headline": "Crack open the long diagonal!",
        "explanation": "Energetic flank strike highlighting the b2 bishop."
      }
    ]
  },
  {
    "id": "course-sicilian-alapin",
    "name": "Anti-Sicilian: Alapin",
    "eco": "B22",
    "variation": "Classical 2. c3 Center · 1. e4 c5 2. c3",
    "preferredColor": "w",
    "tagline": "Sidestep mountain-high Open Sicilian theory by building a textbook pawn center with c3 and d4.",
    "lichessStudyName": "Built-in Guided Course",
    "lichessStudyOwner": "ChessCrate",
    "moves": [
      {
        "move": "e4",
        "uci": "e2e4",
        "color": "w",
        "replyHint": "...c5",
        "headline": "Claim the center",
        "explanation": "King-pawn start."
      },
      {
        "move": "c5",
        "uci": "c7c5",
        "color": "b",
        "headline": "Sicilian Defense",
        "explanation": "Black fights asymmetrically."
      },
      {
        "move": "c3",
        "uci": "c2c3",
        "color": "w",
        "replyHint": "...Nf6",
        "headline": "The Alapin move",
        "explanation": "Prepares an unchallenged d4 pawn center while sidestepping Najdorf/Dragon theory."
      },
      {
        "move": "Nf6",
        "uci": "g8f6",
        "color": "b",
        "headline": "Best test vs Alapin",
        "explanation": "Black attacks e4 immediately."
      },
      {
        "move": "e5",
        "uci": "e4e5",
        "color": "w",
        "replyHint": "...Nd5",
        "headline": "Kick the knight with space",
        "explanation": "Gains a central wedge and tempo."
      },
      {
        "move": "Nd5",
        "uci": "f6d5",
        "color": "b",
        "headline": "Central outpost",
        "explanation": "Black steps forward."
      },
      {
        "move": "d4",
        "uci": "d2d4",
        "color": "w",
        "replyHint": "...cxd4",
        "headline": "Claim the center",
        "explanation": "Builds strong central presence."
      },
      {
        "move": "cxd4",
        "uci": "c5d4",
        "color": "b",
        "headline": "Black opens the c-file",
        "explanation": "Standard trade."
      },
      {
        "move": "Nf3",
        "uci": "g1f3",
        "color": "w",
        "replyHint": "...d6",
        "headline": "Develop smoothly before recapturing",
        "explanation": "Keeps development tempo."
      },
      {
        "move": "d6",
        "uci": "d7d6",
        "color": "b",
        "headline": "Challenge e5",
        "explanation": "Natural reply."
      },
      {
        "move": "Bc4",
        "uci": "f1c4",
        "color": "w",
        "headline": "Active pressure on d5",
        "explanation": "Classic Alapin piece play."
      }
    ]
  }
]);

export const EXPANDED_LISTUDY_DECKS = Object.freeze([
  {
    "id": "listudy-petrov",
    "title": "Petrov Defense — Counterattacking Symmetry",
    "side": "b",
    "eco": "C42",
    "description": "Neutralize 1.e4 with rock-solid counterattacks against White’s e4 pawn.",
    "chapters": [
      {
        "id": "petrov-classical",
        "name": "Classical 3.Nxe5 d6",
        "pgn": "[Event \"Petrov Classical\"]\n1. e4 e5 2. Nf3 Nf6 3. Nxe5 d6 {Kick the knight before capturing on e4.} 4. Nf3 Nxe4 5. d4 d5 6. Bd3 Nc6 7. O-O Be7"
      },
      {
        "id": "petrov-nimzowitsch",
        "name": "Against 3.d4 Modern",
        "pgn": "[Event \"Petrov vs 3.d4\"]\n1. e4 e5 2. Nf3 Nf6 3. d4 Nxe4 4. Bd3 d5 5. Nxe5 Nd7 6. Nxd7 Bxd7 7. O-O Qh4"
      }
    ]
  },
  {
    "id": "listudy-philidor",
    "title": "Philidor Defense — Hanham Fortress",
    "side": "b",
    "eco": "C41",
    "description": "Compact defensive structure with counterplay via ...c6, ...Be7, and ...b5.",
    "chapters": [
      {
        "id": "philidor-hanham",
        "name": "Hanham 3...Nd7 Setup",
        "pgn": "[Event \"Philidor Hanham\"]\n1. e4 e5 2. Nf3 d6 3. d4 Nd7 4. Bc4 c6 5. O-O Be7 6. dxe5 dxe5 7. Ng5 Nh6"
      },
      {
        "id": "philidor-antoshin",
        "name": "Antoshin 3...exd4 Line",
        "pgn": "[Event \"Philidor Antoshin\"]\n1. e4 e5 2. Nf3 d6 3. d4 exd4 4. Nxd4 Nf6 5. Nc3 Be7 6. Bf4 O-O 7. Qd2 d5"
      }
    ]
  },
  {
    "id": "listudy-four-knights",
    "title": "Four Knights Game — Spanish Harmony",
    "side": "w",
    "eco": "C48",
    "description": "Clean classical development turning symmetry into lasting pressure.",
    "chapters": [
      {
        "id": "four-knights-rubinstein",
        "name": "Spanish 4.Bb5 Bb4",
        "pgn": "[Event \"Four Knights Spanish\"]\n1. e4 e5 2. Nf3 Nc6 3. Nc3 Nf6 4. Bb5 Bb4 5. O-O O-O 6. d3 d6 7. Bg5 Bxc3 8. bxc3"
      },
      {
        "id": "four-knights-scotch",
        "name": "Scotch Four Knights 4.d4",
        "pgn": "[Event \"Scotch Four Knights\"]\n1. e4 e5 2. Nf3 Nc6 3. Nc3 Nf6 4. d4 exd4 5. Nxd4 Bb4 6. Nxc6 bxc6 7. Bd3 d5"
      }
    ]
  },
  {
    "id": "listudy-kings-gambit",
    "title": "King's Gambit — Open f-File Attack",
    "side": "w",
    "eco": "C33",
    "description": "Classic romantic sacrifice blasting open Black’s kingside from move two.",
    "chapters": [
      {
        "id": "kg-accepted",
        "name": "Accepted 3.Nf3 Main Line",
        "pgn": "[Event \"Kings Gambit Accepted\"]\n1. e4 e5 2. f4 exf4 3. Nf3 g5 4. h4 g4 5. Ne5 Nf6 6. Bc4 d5 7. exd5"
      },
      {
        "id": "kg-declined",
        "name": "Declined 2...Bc5 / 2...d5",
        "pgn": "[Event \"Falkbeer Countergambit\"]\n1. e4 e5 2. f4 d5 3. exd5 e4 4. d3 Nf6 5. dxe4 Nxe4 6. Nf3 Bc5 7. Qe2"
      }
    ]
  },
  {
    "id": "listudy-bishops-opening",
    "title": "Bishop's Opening — Dodge the Petrov",
    "side": "w",
    "eco": "C23",
    "description": "Flexible Italian/Vienna blend targeting f7 right away.",
    "chapters": [
      {
        "id": "bishops-berlin",
        "name": "Against 2...Nf6",
        "pgn": "[Event \"Bishops vs Nf6\"]\n1. e4 e5 2. Bc4 Nf6 3. d3 c6 4. Nf3 d5 5. Bb3 Bd6 6. Nc3 dxe4 7. Ng5"
      },
      {
        "id": "bishops-classical",
        "name": "Against 2...Bc5",
        "pgn": "[Event \"Bishops Classical\"]\n1. e4 e5 2. Bc4 Bc5 3. Nf3 Nc6 4. c3 Nf6 5. d3 d6 6. O-O O-O 7. Re1"
      }
    ]
  },
  {
    "id": "listudy-two-knights",
    "title": "Two Knights Defense — Anti-Italian Counter",
    "side": "b",
    "eco": "C55",
    "description": "Tactical counterplay against 3.Bc4 including the refutation of Ng5.",
    "chapters": [
      {
        "id": "two-knights-ng5",
        "name": "Facing 4.Ng5 with 4...d5!",
        "pgn": "[Event \"Two Knights vs Ng5\"]\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. Ng5 d5 5. exd5 Na5 6. Bb5+ c6 7. dxc6 bxc6"
      },
      {
        "id": "two-knights-d3",
        "name": "Positional 4.d3 Setup",
        "pgn": "[Event \"Two Knights vs d3\"]\n1. e4 e5 2. Nf3 Nc6 3. Bc4 Nf6 4. d3 Bc5 5. c3 d6 6. O-O a6 7. Bb3 Ba7"
      }
    ]
  },
  {
    "id": "listudy-danish-gambit",
    "title": "Danish Gambit — Twin Bishop Blitz",
    "side": "w",
    "eco": "C21",
    "description": "Explosive development speed with bishops sweeping both kingside diagonals.",
    "chapters": [
      {
        "id": "danish-double",
        "name": "Double Pawn Acceptance",
        "pgn": "[Event \"Danish Gambit Accepted\"]\n1. e4 e5 2. d4 exd4 3. c3 dxc3 4. Bc4 cxb2 5. Bxb2 d5 6. Bxd5 Nf6 7. Bxf7+"
      },
      {
        "id": "danish-declined",
        "name": "Schlechter 5...d5 Defense",
        "pgn": "[Event \"Danish Schlechter\"]\n1. e4 e5 2. d4 exd4 3. c3 d5 4. exd5 Qxd5 5. cxd4 Nc6 6. Nf3 Bg4 7. Be2"
      }
    ]
  },
  {
    "id": "listudy-ruy-berlin",
    "title": "Ruy Lopez: Berlin Wall Defense",
    "side": "b",
    "eco": "C67",
    "description": "Ultra-reliable answer to the Ruy Lopez built for endgame mastery.",
    "chapters": [
      {
        "id": "berlin-endgame",
        "name": "Berlin Queenless Endgame",
        "pgn": "[Event \"Berlin Endgame\"]\n1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. O-O Nxe4 5. d4 Nd6 6. Bxc6 dxc6 7. dxe5 Nf5"
      },
      {
        "id": "berlin-rio",
        "name": "Rio de Janeiro 4...Nxe4 5.Re1",
        "pgn": "[Event \"Berlin vs d3\"]\n1. e4 e5 2. Nf3 Nc6 3. Bb5 Nf6 4. d3 Bc5 5. c3 O-O 6. O-O Re8 7. Nbd2 Bf8"
      }
    ]
  },
  {
    "id": "listudy-ruy-marshall",
    "title": "Ruy Lopez: Marshall Attack",
    "side": "b",
    "eco": "C89",
    "description": "Relentless kingside initiative against White’s main-line Ruy Lopez.",
    "chapters": [
      {
        "id": "marshall-main",
        "name": "Marshall 8...d5 Sacrifice",
        "pgn": "[Event \"Marshall Attack\"]\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 O-O 8. c3 d5"
      },
      {
        "id": "marshall-anti",
        "name": "Against 8.a4 Anti-Marshall",
        "pgn": "[Event \"Anti-Marshall 8.a4\"]\n1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 O-O 8. a4 Bb7"
      }
    ]
  },
  {
    "id": "listudy-sicilian-dragon",
    "title": "Sicilian Dragon — Yugoslav Counterattack",
    "side": "b",
    "eco": "B70",
    "description": "Sharpest fianchetto battle in chess with opposite-side castling races.",
    "chapters": [
      {
        "id": "dragon-yugoslav",
        "name": "Yugoslav Attack 9.Bc4",
        "pgn": "[Event \"Dragon Yugoslav\"]\n1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 g6 6. Be3 Bg7 7. f3 O-O 8. Qd2 Nc6"
      },
      {
        "id": "dragon-classical",
        "name": "Classical 6.Be2 Line",
        "pgn": "[Event \"Dragon Classical\"]\n1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 g6 6. Be2 Bg7 7. O-O O-O 8. Nb3 Nc6"
      }
    ]
  },
  {
    "id": "listudy-sicilian-sveshnikov",
    "title": "Sicilian Sveshnikov — Dynamic 5...e5",
    "side": "b",
    "eco": "B33",
    "description": "Trade positional perfection for ferocious piece activity and central initiative.",
    "chapters": [
      {
        "id": "sveshnikov-ndb5",
        "name": "Main Line 6.Ndb5 d6",
        "pgn": "[Event \"Sveshnikov Main\"]\n1. e4 c5 2. Nf3 Nc6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 e5 6. Ndb5 d6 7. Bg5 a6 8. Na3 b5"
      },
      {
        "id": "sveshnikov-kalashnikov",
        "name": "Rossolimo Check 3.Bb5",
        "pgn": "[Event \"Anti-Sveshnikov Rossolimo\"]\n1. e4 c5 2. Nf3 Nc6 3. Bb5 g6 4. O-O Bg7 5. Re1 Nf6 6. c3 O-O 7. d4 d5"
      }
    ]
  },
  {
    "id": "listudy-sicilian-taimanov",
    "title": "Sicilian Taimanov — Flexible ...e6 & ...Qc7",
    "side": "b",
    "eco": "B47",
    "description": "Adaptable queenside control keeping every piece actively coordinated.",
    "chapters": [
      {
        "id": "taimanov-english",
        "name": "Facing English Attack 6.Be3",
        "pgn": "[Event \"Taimanov English\"]\n1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 Nc6 5. Nc3 Qc7 6. Be3 a6 7. Qd2 Nf6"
      },
      {
        "id": "taimanov-be2",
        "name": "Classical 6.Be2 Line",
        "pgn": "[Event \"Taimanov Classical\"]\n1. e4 c5 2. Nf3 e6 3. d4 cxd4 4. Nxd4 Nc6 5. Nc3 Qc7 6. Be2 a6 7. O-O Nf6"
      }
    ]
  },
  {
    "id": "listudy-closed-sicilian",
    "title": "Closed Sicilian — Kingside Attacking Shell",
    "side": "w",
    "eco": "B25",
    "description": "Steer Sicilians into smooth positional rolls with g3, Bg2, d3, and f4.",
    "chapters": [
      {
        "id": "closed-sic-fianchetto",
        "name": "Main Line vs 2...Nc6",
        "pgn": "[Event \"Closed Sicilian\"]\n1. e4 c5 2. Nc3 Nc6 3. g3 g6 4. Bg2 Bg7 5. d3 d6 6. Be3 e5 7. Qd2"
      },
      {
        "id": "closed-sic-grandprix",
        "name": "Grand Prix Attack 3.f4",
        "pgn": "[Event \"Grand Prix Attack\"]\n1. e4 c5 2. Nc3 Nc6 3. f4 g6 4. Nf3 Bg7 5. Bb5 Nd4 6. O-O Nxb5 7. Nxb5"
      }
    ]
  },
  {
    "id": "listudy-french-tarrasch",
    "title": "French Tarrasch — Clean 3.Nd2 Repertoire",
    "side": "w",
    "eco": "C03",
    "description": "Dodge Winawer pins while seizing healthy central control against the French.",
    "chapters": [
      {
        "id": "tarrasch-c5",
        "name": "Open Tarrasch 3...c5",
        "pgn": "[Event \"French Tarrasch c5\"]\n1. e4 e6 2. d4 d5 3. Nd2 c5 4. exd5 exd5 5. Ngf3 Nc6 6. Bb5 Bd6 7. O-O"
      },
      {
        "id": "tarrasch-nf6",
        "name": "Closed 3...Nf6 4.e5",
        "pgn": "[Event \"French Tarrasch Nf6\"]\n1. e4 e6 2. d4 d5 3. Nd2 Nf6 4. e5 Nfd7 5. Bd3 c5 6. c3 Nc6 7. Ne2"
      }
    ]
  },
  {
    "id": "listudy-scandinavian",
    "title": "Scandinavian Defense — 2...Qxd5 3...Qa5",
    "side": "b",
    "eco": "B01",
    "description": "Direct central clash leading to harmonious Caro-Kann-style light-square play.",
    "chapters": [
      {
        "id": "scandi-qa5",
        "name": "Classical 3...Qa5 Setup",
        "pgn": "[Event \"Scandinavian Qa5\"]\n1. e4 d5 2. exd5 Qxd5 3. Nc3 Qa5 4. d4 Nf6 5. Nf3 Bf5 6. Bc4 e6 7. Bd2 c6"
      },
      {
        "id": "scandi-qd6",
        "name": "Modern 3...Qd6 Line",
        "pgn": "[Event \"Scandinavian Qd6\"]\n1. e4 d5 2. exd5 Qxd5 3. Nc3 Qd6 4. d4 Nf6 5. Nf3 a6 6. g3 Bg4 7. Bg2 Nc6"
      }
    ]
  },
  {
    "id": "listudy-pirc",
    "title": "Pirc Defense — Hypermodern Counterplay",
    "side": "b",
    "eco": "B07",
    "description": "Challenge White’s classic center from the dark-squared long diagonal.",
    "chapters": [
      {
        "id": "pirc-classical",
        "name": "Classical 4.Nf3 Setup",
        "pgn": "[Event \"Pirc Classical\"]\n1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Nf3 Bg7 5. Be2 O-O 6. O-O c6 7. a4 a5"
      },
      {
        "id": "pirc-austrian",
        "name": "Facing Austrian Attack 4.f4",
        "pgn": "[Event \"Pirc Austrian\"]\n1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. f4 Bg7 5. Nf3 O-O 6. Bd3 Na6 7. O-O c5"
      }
    ]
  },
  {
    "id": "listudy-modern",
    "title": "Modern Defense — Flexible Counter-Strike",
    "side": "b",
    "eco": "B06",
    "description": "Withhold central pawns to strike White’s chosen setup at the exact right moment.",
    "chapters": [
      {
        "id": "modern-gurgenidze",
        "name": "Against 3.Nc3 Setup",
        "pgn": "[Event \"Modern Defense\"]\n1. e4 g6 2. d4 Bg7 3. Nc3 d6 4. Nf3 a6 5. a4 b6 6. Bc4 e6 7. O-O Ne7"
      },
      {
        "id": "modern-hippo",
        "name": "Solid ...d6 + ...Nd7",
        "pgn": "[Event \"Modern vs f4\"]\n1. e4 g6 2. d4 Bg7 3. c3 d6 4. Nf3 Nd7 5. Bc4 e6 6. O-O Ne7 7. Re1 h6"
      }
    ]
  },
  {
    "id": "listudy-alekhine",
    "title": "Alekhine Defense — Provoke & Surround",
    "side": "b",
    "eco": "B03",
    "description": "Lure White’s pawns forward and dismantle their overextended center.",
    "chapters": [
      {
        "id": "alekhine-modern",
        "name": "Modern 4.Nf3 Bg4",
        "pgn": "[Event \"Alekhine Modern\"]\n1. e4 Nf6 2. e5 Nd5 3. d4 d6 4. Nf3 Bg4 5. Be2 e6 6. O-O Be7 7. c4 Nb6"
      },
      {
        "id": "alekhine-four-pawns",
        "name": "Countering Four Pawns Attack",
        "pgn": "[Event \"Alekhine Four Pawns\"]\n1. e4 Nf6 2. e5 Nd5 3. d4 d6 4. c4 Nb6 5. f4 dxe5 6. fxe5 Nc6 7. Be3 Bf5"
      }
    ]
  },
  {
    "id": "listudy-slav",
    "title": "Slav & Semi-Slav — Solid d5 Triangle",
    "side": "b",
    "eco": "D15",
    "description": "Rock-solid defense to 1.d4 with active c8 bishop development.",
    "chapters": [
      {
        "id": "slav-bf5",
        "name": "Main Line 4...dxc4 5.a4 Bf5",
        "pgn": "[Event \"Slav Main\"]\n1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 dxc4 5. a4 Bf5 6. e3 e6 7. Bxc4 Bb4"
      },
      {
        "id": "semislav-meran",
        "name": "Semi-Slav Meran Prep",
        "pgn": "[Event \"Semi-Slav\"]\n1. d4 d5 2. c4 c6 3. Nf3 Nf6 4. Nc3 e6 5. e3 Nbd7 6. Bd3 dxc4 7. Bxc4 b5"
      }
    ]
  },
  {
    "id": "listudy-qga",
    "title": "Queen's Gambit Accepted — Active Equality",
    "side": "b",
    "eco": "D20",
    "description": "Open lines immediately against 2.c4 and strike back with ...c5.",
    "chapters": [
      {
        "id": "qga-main",
        "name": "Main Line 3.Nf3 Nf6",
        "pgn": "[Event \"QGA Main\"]\n1. d4 d5 2. c4 dxc4 3. Nf3 Nf6 4. e3 e6 5. Bxc4 c5 6. O-O a6 7. Qe2 b5"
      },
      {
        "id": "qga-e4",
        "name": "Against 3.e4 Central Push",
        "pgn": "[Event \"QGA vs e4\"]\n1. d4 d5 2. c4 dxc4 3. e4 e5 4. Nf3 exd4 5. Bxc4 Nc6 6. O-O Be6 7. Bxe6 fxe6"
      }
    ]
  },
  {
    "id": "listudy-catalan-white",
    "title": "Catalan Opening — Long-Diagonal Squeeze",
    "side": "w",
    "eco": "E04",
    "description": "Apply permanent positional pressure with Bg2 slicing through Black’s queenside.",
    "chapters": [
      {
        "id": "catalan-open",
        "name": "Open Catalan 4...dxc4",
        "pgn": "[Event \"Open Catalan\"]\n1. d4 Nf6 2. c4 e6 3. g3 d5 4. Bg2 dxc4 5. Nf3 Be7 6. O-O O-O 7. Qc2 a6"
      },
      {
        "id": "catalan-closed",
        "name": "Closed Catalan vs ...Be7",
        "pgn": "[Event \"Closed Catalan\"]\n1. d4 Nf6 2. c4 e6 3. g3 d5 4. Bg2 Be7 5. Nf3 O-O 6. O-O Nbd7 7. Qc2 c6"
      }
    ]
  },
  {
    "id": "listudy-jobava-london",
    "title": "Jobava London — Aggressive 3.Nc3 Attack",
    "side": "w",
    "eco": "D01",
    "description": "Sharp attacking upgrade to the London System threatening Nb5 and kingside storms.",
    "chapters": [
      {
        "id": "jobava-d5",
        "name": "Against 1...d5 2...Nf6",
        "pgn": "[Event \"Jobava London\"]\n1. d4 d5 2. Bf4 Nf6 3. Nc3 c6 4. e3 Bf5 5. f3 e6 6. g4 Bg6 7. h4 h6"
      },
      {
        "id": "jobava-c5",
        "name": "Against 2...c5 / ...e6",
        "pgn": "[Event \"Jobava vs e6\"]\n1. d4 Nf6 2. Bf4 e6 3. Nc3 d5 4. Nb5 Na6 5. e3 c6 6. Nc3 Nc7 7. Nf3"
      }
    ]
  },
  {
    "id": "listudy-colle-torre",
    "title": "Colle & Torre Attack — Repeatable 1.d4 Setup",
    "side": "w",
    "eco": "D05",
    "description": "Compact, easy-to-learn central break systems leading to strong kingside attacks.",
    "chapters": [
      {
        "id": "colle-e4",
        "name": "Colle-Zukertort e4 Break",
        "pgn": "[Event \"Colle System\"]\n1. d4 d5 2. Nf3 Nf6 3. e3 e6 4. Bd3 c5 5. c3 Nc6 6. Nbd2 Bd6 7. O-O O-O"
      },
      {
        "id": "torre-pin",
        "name": "Torre Bg5 Pin",
        "pgn": "[Event \"Torre Attack\"]\n1. d4 Nf6 2. Nf3 e6 3. Bg5 Be7 4. e3 O-O 5. Nbd2 d5 6. Bd3 c5 7. c3"
      }
    ]
  },
  {
    "id": "listudy-trompowsky",
    "title": "Trompowsky Attack — 2.Bg5 Anti-Indian",
    "side": "w",
    "eco": "A45",
    "description": "Pull Indian defense players off script immediately on move two.",
    "chapters": [
      {
        "id": "tromp-ne4",
        "name": "Against 2...Ne4",
        "pgn": "[Event \"Trompowsky vs Ne4\"]\n1. d4 Nf6 2. Bg5 Ne4 3. Bf4 d5 4. f3 Nf6 5. e4 dxe4 6. Nc3 exf3 7. Nxf3"
      },
      {
        "id": "tromp-d5",
        "name": "Against 2...d5",
        "pgn": "[Event \"Trompowsky vs d5\"]\n1. d4 Nf6 2. Bg5 d5 3. Bxf6 exf6 4. e3 Bd6 5. c4 dxc4 6. Bxc4 O-O"
      }
    ]
  },
  {
    "id": "listudy-queens-indian",
    "title": "Queen's Indian Defense — Lock Down e4",
    "side": "b",
    "eco": "E15",
    "description": "Smooth fianchetto play controlling the central dark and light squares.",
    "chapters": [
      {
        "id": "qid-g3",
        "name": "Against 4.g3 Ba6",
        "pgn": "[Event \"QID vs g3\"]\n1. d4 Nf6 2. c4 e6 3. Nf3 b6 4. g3 Ba6 5. b3 Bb4+ 6. Bd2 Be7 7. Bg2 c6"
      },
      {
        "id": "qid-a3",
        "name": "Against 4.a3 Petrosian",
        "pgn": "[Event \"QID vs a3\"]\n1. d4 Nf6 2. c4 e6 3. Nf3 b6 4. a3 Bb7 5. Nc3 d5 6. cxd5 Nxd5 7. e3"
      }
    ]
  },
  {
    "id": "listudy-grunfeld",
    "title": "Grünfeld Defense — Smash the Big Center",
    "side": "b",
    "eco": "D85",
    "description": "Surrender the center briefly to hit d4 mercilessly with pieces and ...c5.",
    "chapters": [
      {
        "id": "grunfeld-exchange",
        "name": "Exchange 4.cxd5 Nxd5",
        "pgn": "[Event \"Grunfeld Exchange\"]\n1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. cxd5 Nxd5 5. e4 Nxc3 6. bxc3 Bg7 7. Nf3 c5"
      },
      {
        "id": "grunfeld-russian",
        "name": "Against 4.Nf3 Bg7",
        "pgn": "[Event \"Grunfeld Russian\"]\n1. d4 Nf6 2. c4 g6 3. Nc3 d5 4. Nf3 Bg7 5. Qb3 dxc4 6. Qxc4 O-O 7. e4 a6"
      }
    ]
  },
  {
    "id": "listudy-benoni-benko",
    "title": "Modern Benoni & Benko Gambit",
    "side": "b",
    "eco": "A70",
    "description": "Asymmetrical winning tries down the a-, b-, and long diagonals.",
    "chapters": [
      {
        "id": "benoni-modern",
        "name": "Modern Benoni ...g6 Setup",
        "pgn": "[Event \"Modern Benoni\"]\n1. d4 Nf6 2. c4 c5 3. d5 e6 4. Nc3 exd5 5. cxd5 d6 6. e4 g6 7. Nf3 Bg7"
      },
      {
        "id": "benko-main",
        "name": "Benko Gambit 3...b5",
        "pgn": "[Event \"Benko Gambit\"]\n1. d4 Nf6 2. c4 c5 3. d5 b5 4. cxb5 a6 5. bxa6 Bxa6 6. Nc3 d6 7. Nf3 g6"
      }
    ]
  },
  {
    "id": "listudy-dutch-defense",
    "title": "Dutch Defense — Leningrad & Stonewall",
    "side": "b",
    "eco": "A87",
    "description": "Ambitious 1...f5 counterplay targeting e4 and kingside initiative.",
    "chapters": [
      {
        "id": "dutch-leningrad",
        "name": "Leningrad 1...f5 + ...g6",
        "pgn": "[Event \"Leningrad Dutch\"]\n1. d4 f5 2. c4 Nf6 3. g3 g6 4. Bg2 Bg7 5. Nf3 O-O 6. O-O d6 7. Nc3 c6"
      },
      {
        "id": "dutch-stonewall",
        "name": "Stonewall Fortress ...d5",
        "pgn": "[Event \"Stonewall Dutch\"]\n1. d4 f5 2. c4 Nf6 3. g3 e6 4. Bg2 d5 5. Nf3 c6 6. O-O Bd6 7. b3 Qe7"
      }
    ]
  },
  {
    "id": "listudy-reti-kia",
    "title": "Réti & King's Indian Attack — Universal System",
    "side": "w",
    "eco": "A07",
    "description": "Flexible hypermodern piece setups usable against nearly every Black defense.",
    "chapters": [
      {
        "id": "reti-main",
        "name": "Réti 1.Nf3 d5 2.c4",
        "pgn": "[Event \"Reti Opening\"]\n1. Nf3 d5 2. c4 d4 3. e3 Nc6 4. exd4 Nxd4 5. Nxd4 Qxd4 6. Nc3 c6 7. d3"
      },
      {
        "id": "kia-main",
        "name": "King's Indian Attack Setup",
        "pgn": "[Event \"KIA System\"]\n1. Nf3 d5 2. g3 Nf6 3. Bg2 c6 4. O-O Bg4 5. d3 e6 6. Nbd2 Nbd7 7. e4"
      }
    ]
  },
  {
    "id": "listudy-bird-larsen",
    "title": "Bird's (1.f4) & Larsen's (1.b3) Flank Systems",
    "side": "w",
    "eco": "A01",
    "description": "Practical flank weapons aiming straight at e5 and Black’s kingside.",
    "chapters": [
      {
        "id": "bird-main",
        "name": "Bird's 1.f4 + b3 Setup",
        "pgn": "[Event \"Birds Opening\"]\n1. f4 d5 2. Nf3 Nf6 3. e3 g6 4. b3 Bg7 5. Bb2 O-O 6. Be2 c5 7. O-O"
      },
      {
        "id": "larsen-main",
        "name": "Larsen 1.b3 + Bb2 Sniper",
        "pgn": "[Event \"Larsen Attack\"]\n1. b3 e5 2. Bb2 Nc6 3. e3 d5 4. Bb5 Bd6 5. f4 Qe7 6. Nf3 f6 7. Nc3"
      }
    ]
  }
]);
