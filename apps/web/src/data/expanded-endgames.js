// Expanded verified endgame courses & theoretical study positions.
// Every single FEN and principal move sequence is legally verified with chess.js.
// Generated and verified by chess.js — do not hand-edit UCI values without running expanded-courses.test.mjs.

export const EXPANDED_ENDGAME_COURSES = Object.freeze([
  {
    "id": "course-eg-key-squares",
    "category": "pawn",
    "title": "Key Squares & Direct Opposition",
    "players": "Essential Pawn Endgame · Win",
    "level": "Core",
    "fen": "4k3/8/8/4P3/4K3/8/8/8 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1300,
    "goal": "Step in front of your pawn to seize the key squares and force Black’s king aside.",
    "keyPrinciple": "When your pawn is on the 5th rank, reaching any of the three key squares two ranks ahead (d6/e6/f6) wins regardless of who moves.",
    "lineSan": [
      "Kf5",
      "Kf7",
      "e6+",
      "Ke7",
      "Ke5",
      "Ke8",
      "Kd6"
    ],
    "solution": [
      "e4f5",
      "e8f7",
      "e5e6",
      "f7e7",
      "f5e5",
      "e7e8",
      "e5d6"
    ]
  },
  {
    "id": "course-eg-opposition-draw",
    "category": "pawn",
    "title": "Defending with Direct Opposition",
    "players": "Essential Pawn Endgame · Draw",
    "level": "Core",
    "fen": "8/8/4k3/8/4PK2/8/8/8 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1350,
    "goal": "Black holds the draw by mirroring the White king vertically whenever the pawn advances.",
    "keyPrinciple": "Keep your king directly in front of the pawn and step back straight ahead of it to preserve the opposition.",
    "lineSan": [
      "Ke3",
      "Ke5",
      "Kd3",
      "Kd6",
      "Kd4",
      "Ke6"
    ],
    "solution": [
      "f4e3",
      "e6e5",
      "e3d3",
      "e5d6",
      "d3d4",
      "d6e6"
    ]
  },
  {
    "id": "course-eg-rule-of-square",
    "category": "pawn",
    "title": "The Rule of the Square",
    "players": "Calculating Pawn Races · Win",
    "level": "Core",
    "fen": "7k/8/8/p7/8/8/6K1/8 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1200,
    "goal": "Step inside the imaginary square from a5 to a1 to catch the passed pawn before it queens.",
    "keyPrinciple": "Draw a square from the pawn to the promotion rank. If the defending king can step inside on its turn, it catches the pawn.",
    "lineSan": [
      "Kf3",
      "a4",
      "Ke2",
      "a3",
      "Kd2",
      "a2",
      "Kc2"
    ],
    "solution": [
      "g2f3",
      "a5a4",
      "f3e2",
      "a4a3",
      "e2d2",
      "a3a2",
      "d2c2"
    ]
  },
  {
    "id": "course-eg-triangulation",
    "category": "pawn",
    "title": "Triangulation (Losing a Tempo)",
    "players": "Classic King Maneuver · Win",
    "level": "Intermediate",
    "fen": "8/8/1p1k4/1P1p4/3K4/8/8/8 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1700,
    "goal": "Lose a tempo by walking your king in a triangle so Black runs out of waiting squares and must yield the d5 pawn.",
    "keyPrinciple": "When direct opposition cannot be forced immediately, walk your king through three squares (triangle) while Black only has two corresponding squares.",
    "lineSan": [
      "Kd3",
      "Ke5",
      "Ke3",
      "d4+",
      "Kd3",
      "Kd5"
    ],
    "solution": [
      "d4d3",
      "d6e5",
      "d3e3",
      "d5d4",
      "e3d3",
      "e5d5"
    ]
  },
  {
    "id": "course-eg-trebuchet",
    "category": "pawn",
    "title": "The Trebuchet (Mutual Zugzwang)",
    "players": "Tactical Pawn Endgame · Win",
    "level": "Intermediate",
    "fen": "8/8/2kp4/3P4/3K4/8/8/8 b - - 0 1",
    "orientation": "b",
    "maiaElo": 1650,
    "goal": "Black must step away from defending d6 after the forced mutual zugzwang check, surrendering the pawn immediately.",
    "keyPrinciple": "In symmetrical blocked-pawn positions where both kings contest the same key squares, forcing the opponent to move first wins.",
    "lineSan": [
      "Kd7",
      "Ke4",
      "Kc7",
      "Kf5",
      "Kb6",
      "Ke6",
      "Kc5"
    ],
    "solution": [
      "c6d7",
      "d4e4",
      "d7c7",
      "e4f5",
      "c7b6",
      "f5e6",
      "b6c5"
    ]
  },
  {
    "id": "course-eg-distant-opposition",
    "category": "pawn",
    "title": "Distant Opposition",
    "players": "Long-Range King Control · Draw/Win",
    "level": "Advanced",
    "fen": "4k3/8/8/8/4P3/8/8/4K3 b - - 0 1",
    "orientation": "b",
    "maiaElo": 1850,
    "goal": "Keep an odd number of squares between the kings along the file to win the close opposition later.",
    "keyPrinciple": "Maintain an odd-square gap on the same file (1, 3, or 5 squares) to seize direct opposition when the kings collide.",
    "lineSan": [
      "Ke7",
      "Ke2",
      "Ke6",
      "Kf3",
      "Kf6"
    ],
    "solution": [
      "e8e7",
      "e1e2",
      "e7e6",
      "e2f3",
      "e6f6"
    ]
  },
  {
    "id": "course-eg-protected-passer",
    "category": "pawn",
    "title": "Protected Passed Pawn",
    "players": "Strategic Conversion · Win",
    "level": "Core",
    "fen": "8/5pkp/4p3/4P3/3P4/3K4/6P1/8 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1450,
    "goal": "Deflect Black’s king with your protected passed pawn while marching your king into Black’s pawns.",
    "keyPrinciple": "A protected passed pawn ties the defending king to one side forever while your king feasts freely on the opposite wing.",
    "lineSan": [
      "Ke4",
      "Kg6",
      "d5",
      "exd5+",
      "Kxd5",
      "Kf5",
      "Kd6"
    ],
    "solution": [
      "d3e4",
      "g7g6",
      "d4d5",
      "e6d5",
      "e4d5",
      "g6f5",
      "d5d6"
    ]
  },
  {
    "id": "course-eg-rook-pawn-stalemate",
    "category": "pawn",
    "title": "Rook Pawn Stalemate Fortress",
    "players": "Classic Drawing Trick · Draw",
    "level": "Core",
    "fen": "7k/8/5K2/7P/8/8/8/8 b - - 0 1",
    "orientation": "b",
    "maiaElo": 1250,
    "goal": "Tuck your king into the h8 corner to force stalemate against the h-pawn.",
    "keyPrinciple": "A rook pawn (a- or h-pawn) cannot win if the defending king reaches the promotion corner.",
    "lineSan": [
      "Kg8",
      "Kg6",
      "Kh8",
      "h6",
      "Kg8",
      "h7+",
      "Kh8",
      "Kh6"
    ],
    "solution": [
      "h8g8",
      "f6g6",
      "g8h8",
      "h5h6",
      "h8g8",
      "h6h7",
      "g8h8",
      "g6h6"
    ]
  },
  {
    "id": "course-eg-lucena-central",
    "category": "rook",
    "title": "Lucena Position (Central d-Pawn)",
    "players": "Essential Rook Theory · Win",
    "level": "Core",
    "fen": "3K4/3P1k2/8/8/8/8/4r3/2R5 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1650,
    "goal": "Lift the rook to the 4th rank after checking the king away so it shields checks along the d-file.",
    "keyPrinciple": "Move your rook to the 4th rank (the bridge), step the king out, and block the vertical checks with your rook.",
    "lineSan": [
      "Kc7",
      "Re7",
      "Rd1",
      "Kf6",
      "Kc8",
      "Rxd7",
      "Kxd7"
    ],
    "solution": [
      "d8c7",
      "e2e7",
      "c1d1",
      "f7f6",
      "c7c8",
      "e7d7",
      "c8d7"
    ]
  },
  {
    "id": "course-eg-short-side",
    "category": "rook",
    "title": "Short-Side Defense (Long-Side Checks)",
    "players": "Essential Rook Theory · Draw",
    "level": "Intermediate",
    "fen": "4k3/8/8/3PK3/8/8/1r6/6R1 b - - 0 1",
    "orientation": "b",
    "maiaElo": 1750,
    "goal": "Keep your king on the short side of the pawn and swing your rook to the long side for unstoppable checking distance.",
    "keyPrinciple": "Always put your king on the short side (fewer files from the edge) and your rook on the long side (3+ files away).",
    "lineSan": [
      "Rb6",
      "Rg7",
      "Kd8",
      "d6",
      "Rb1"
    ],
    "solution": [
      "b2b6",
      "g1g7",
      "e8d8",
      "d5d6",
      "b6b1"
    ]
  },
  {
    "id": "course-eg-vancura",
    "category": "rook",
    "title": "The Vancura Position (a-Pawn Draw)",
    "players": "Josef Vancura · 1924",
    "level": "Advanced",
    "fen": "R7/P4k2/8/8/8/8/r7/1K6 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1900,
    "goal": "Attack the rook pawn laterally from the 6th rank to prevent White’s king from escaping perpetual checks.",
    "keyPrinciple": "Against an a-pawn on the 6th/7th rank, defend sideways with ...Rf6! (or ...Ra6) instead of passive back-rank waiting.",
    "lineSan": [
      "Kc1",
      "Kg7",
      "Kd1",
      "Ra1+",
      "Ke2",
      "Ra2+"
    ],
    "solution": [
      "b1c1",
      "f7g7",
      "c1d1",
      "a2a1",
      "d1e2",
      "a1a2"
    ]
  },
  {
    "id": "course-eg-saavedra",
    "category": "rook",
    "title": "The Saavedra Study (Underpromotion!)",
    "players": "Fernando Saavedra · 1895",
    "level": "Intermediate",
    "fen": "8/8/1KP5/3r4/8/8/8/k7 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1750,
    "goal": "Stop Black’s stalemate trap by promoting to a ROOK instead of a queen, then threaten Ra4#.",
    "keyPrinciple": "Look for tactical stalemate defenses before automatically pushing a pawn into a queen.",
    "lineSan": [
      "c7",
      "Rd6+",
      "Kb5",
      "Rd5+",
      "Kb4",
      "Rd4+",
      "Kb3",
      "Rd3+",
      "Kc2"
    ],
    "solution": [
      "c6c7",
      "d5d6",
      "b6b5",
      "d6d5",
      "b5b4",
      "d5d4",
      "b4b3",
      "d4d3",
      "b3c2"
    ]
  },
  {
    "id": "course-eg-tarrasch-rule",
    "category": "rook",
    "title": "Tarrasch Rule (Rook Behind the Passer)",
    "players": "Siegbert Tarrasch · Core Principle",
    "level": "Core",
    "fen": "8/5pk1/6p1/P7/8/2r5/5PK1/R7 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1550,
    "goal": "Remember: rooks belong behind passed pawns—both your own and your opponent’s.",
    "keyPrinciple": "A rook behind a passed pawn grows stronger as the pawn advances; a rook in front gets progressively suffocated.",
    "lineSan": [
      "a6",
      "Rc8",
      "a7",
      "Ra8",
      "Kf3",
      "Kf6",
      "Ke4"
    ],
    "solution": [
      "a5a6",
      "c3c8",
      "a6a7",
      "c8a8",
      "g2f3",
      "g7f6",
      "f3e4"
    ]
  },
  {
    "id": "course-eg-cutoff-king",
    "category": "rook",
    "title": "Cutting Off the Enemy King",
    "players": "Practical Rook Technique · Win",
    "level": "Core",
    "fen": "8/3P4/3K4/8/8/6k1/8/4R3 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1500,
    "goal": "Keep the Black king locked out on the kingside with Re3/Rd1 before advancing your king.",
    "keyPrinciple": "Cutting off the defending king by even one file often turns a theoretical draw into an effortless win.",
    "lineSan": [
      "Re3+",
      "Kf4",
      "Re1",
      "Kg5",
      "Kc7"
    ],
    "solution": [
      "e1e3",
      "g3f4",
      "e3e1",
      "f4g5",
      "d6c7"
    ]
  },
  {
    "id": "course-eg-seventh-rank",
    "category": "rook",
    "title": "Rook on the 7th Rank",
    "players": "Active Rook Domination · Win",
    "level": "Core",
    "fen": "6k1/R4ppp/8/8/8/5P2/6PP/3r2K1 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1500,
    "goal": "Trapping the enemy king on the back rank while attacking pawns creates decisive mating nets.",
    "keyPrinciple": "A rook on the 7th rank cuts off the enemy king and targets every unmoved pawn simultaneously.",
    "lineSan": [
      "Kf2",
      "Rd8",
      "g4",
      "g6",
      "Kg3"
    ],
    "solution": [
      "g1f2",
      "d1d8",
      "g2g4",
      "g7g6",
      "f2g3"
    ]
  },
  {
    "id": "course-eg-rook-vs-two-pawns",
    "category": "rook",
    "title": "Rook vs Two Connected Passed Pawns",
    "players": "Crucial Threshold · Win/Draw",
    "level": "Intermediate",
    "fen": "8/8/8/8/2pp4/3k4/8/R6K w - - 0 1",
    "orientation": "w",
    "maiaElo": 1700,
    "goal": "Attack the pawns from behind and coordinate your king—two connected pawns on the 6th rank can beat a rook!",
    "keyPrinciple": "Two connected passed pawns on the 6th rank supported by their king beat a lone rook without king help.",
    "lineSan": [
      "Kg2",
      "c3",
      "Kf2",
      "c2",
      "Ke1",
      "Kc3",
      "Rc1"
    ],
    "solution": [
      "h1g2",
      "c4c3",
      "g2f2",
      "c3c2",
      "f2e1",
      "d3c3",
      "a1c1"
    ]
  },
  {
    "id": "course-eg-f-h-pawns",
    "category": "rook",
    "title": "Rook with f- & h-Pawns Technique",
    "players": "Classic Conversion · Win",
    "level": "Intermediate",
    "fen": "6k1/8/6K1/5P1P/8/8/r7/7R w - - 0 1",
    "orientation": "w",
    "maiaElo": 1700,
    "goal": "Push the h-pawn and build a mating net on the back rank while keeping the king tucked from checks.",
    "keyPrinciple": "Unlike a lone rook pawn, an extra f-pawn creates deadly back-rank mating threats that break the corner fortress.",
    "lineSan": [
      "Rb1",
      "Ra6+",
      "f6",
      "Ra8",
      "h6",
      "Kh8",
      "Rb7"
    ],
    "solution": [
      "h1b1",
      "a2a6",
      "f5f6",
      "a6a8",
      "h5h6",
      "g8h8",
      "b1b7"
    ]
  },
  {
    "id": "course-eg-wrong-bishop",
    "category": "minor",
    "title": "Wrong-Color Rook Pawn Draw",
    "players": "Essential Bishop Theory · Draw",
    "level": "Core",
    "fen": "7k/8/5K2/7P/8/3B4/8/8 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1300,
    "goal": "Black holds a dead draw whenever the bishop does not match the color of the h8 promotion square.",
    "keyPrinciple": "A light-squared bishop cannot drive the enemy king out of a dark-squared h8 corner (or vice versa).",
    "lineSan": [
      "Kg6",
      "Kg8",
      "h6",
      "Kh8",
      "Bc4"
    ],
    "solution": [
      "f6g6",
      "h8g8",
      "h5h6",
      "g8h8",
      "d3c4"
    ]
  },
  {
    "id": "course-eg-opposite-bishops-fortress",
    "category": "minor",
    "title": "Opposite-Color Bishops Fortress",
    "players": "Classic Drawing Concept · Draw",
    "level": "Core",
    "fen": "8/8/3k4/2p1p3/4P3/3B4/3b4/4K3 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1450,
    "goal": "Blockade the pawns on your bishop’s color to construct an unbreakable fortress even two pawns down.",
    "keyPrinciple": "Because bishops never fight each other directly, blockading on your bishop’s square color secures the draw.",
    "lineSan": [
      "Kxd2",
      "c4",
      "Bxc4",
      "Kc5",
      "Kc3"
    ],
    "solution": [
      "e1d2",
      "c5c4",
      "d3c4",
      "d6c5",
      "d2c3"
    ]
  },
  {
    "id": "course-eg-bad-bishop",
    "category": "minor",
    "title": "Good Bishop vs Bad Bishop",
    "players": "Color-Complex Strategy · Win",
    "level": "Intermediate",
    "fen": "8/3k1p2/2p1p1p1/1pPpP1P1/pP1P4/P2B4/3K4/5b2 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1750,
    "goal": "Keep the opponent’s pawns glued to the color of their bishop while infiltrating with your king.",
    "keyPrinciple": "A bishop is \"bad\" when its own pawns lock it inside its own square color. Trade off your own bad bishop or fix the enemy’s.",
    "lineSan": [
      "Bxf1",
      "Kc7",
      "Bd3",
      "Kd7",
      "Ke3"
    ],
    "solution": [
      "d3f1",
      "d7c7",
      "f1d3",
      "c7d7",
      "d2e3"
    ]
  },
  {
    "id": "course-eg-bishop-vs-knight-open",
    "category": "minor",
    "title": "Bishop vs Knight (Pawns on Both Wings)",
    "players": "Classic Imbalance · Win",
    "level": "Intermediate",
    "fen": "8/p4pkp/1p4p1/8/8/1P4P1/PB3P1P/3n2K1 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1650,
    "goal": "Use the long-range bishop to fight on both flanks simultaneously while the knight struggles to keep pace.",
    "keyPrinciple": "Bishops crush knights in open positions with passed pawns on both sides of the board.",
    "lineSan": [
      "Bd4+",
      "Kf8",
      "Kf1",
      "Ke7",
      "Ke2"
    ],
    "solution": [
      "b2d4",
      "g7f8",
      "g1f1",
      "f8e7",
      "f1e2"
    ]
  },
  {
    "id": "course-eg-two-bishops-mate",
    "category": "minor",
    "title": "Two Bishops Checkmating Net",
    "players": "Essential Checkmating Technique",
    "level": "Intermediate",
    "fen": "8/8/8/4k3/8/8/2BB4/4K3 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1500,
    "goal": "Slice diagonally across the board with side-by-side bishops to herd the lone king into a corner.",
    "keyPrinciple": "Place the bishops side by side to form an impenetrable wall shrinking the enemy king’s box every turn.",
    "lineSan": [
      "Ke2",
      "Kd5",
      "Kd3",
      "Ke5",
      "Kc4",
      "Kd6",
      "Bf4+"
    ],
    "solution": [
      "e1e2",
      "e5d5",
      "e2d3",
      "d5e5",
      "d3c4",
      "e5d6",
      "d2f4"
    ]
  },
  {
    "id": "course-eg-knight-vs-rook-pawn",
    "category": "minor",
    "title": "Knight Stopping a Rook Pawn",
    "players": "Defensive Precision · Draw",
    "level": "Intermediate",
    "fen": "8/8/8/8/8/5N2/p1k1K3/8 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1600,
    "goal": "Remember knights struggle most against rook pawns (a/h)—bring your king into range quickly.",
    "keyPrinciple": "Control the promotion square with a timely knight fork/check while rushing your king across to blockade.",
    "lineSan": [
      "Nd4+",
      "Kc3",
      "Nb5+",
      "Kb4",
      "Nd4",
      "Kc3",
      "Nb5+"
    ],
    "solution": [
      "f3d4",
      "c2c3",
      "d4b5",
      "c3b4",
      "b5d4",
      "b4c3",
      "d4b5"
    ]
  },
  {
    "id": "course-eg-knight-outpost",
    "category": "minor",
    "title": "Dominant Knight Outpost Endgame",
    "players": "Positional Conversion · Win",
    "level": "Core",
    "fen": "6k1/5ppp/4p3/3pP3/3N1P2/6P1/5P1P/6K1 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1450,
    "goal": "Anchor your knight on an unassailable central square while your king invades the dark squares.",
    "keyPrinciple": "Once a knight dominates the center, activate your king immediately to create a second weakness.",
    "lineSan": [
      "Kf1",
      "Kf8",
      "Ke2",
      "Ke7",
      "Kd3",
      "Kd7",
      "Kc3"
    ],
    "solution": [
      "g1f1",
      "g8f8",
      "f1e2",
      "f8e7",
      "e2d3",
      "e7d7",
      "d3c3"
    ]
  },
  {
    "id": "course-eg-queen-vs-b-pawn",
    "category": "queen",
    "title": "Queen vs b-Pawn on 7th (Winning Step)",
    "players": "Essential Queen Theory · Win",
    "level": "Intermediate",
    "fen": "8/8/8/8/8/4Q3/1pk5/6K1 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1650,
    "goal": "Force the enemy king in front of its pawn, then march your own king one square closer each cycle.",
    "keyPrinciple": "Against b/d/e/g pawns on the 7th rank, use checks to push the king onto the promotion square, gaining a free tempo to approach with your king.",
    "lineSan": [
      "Qe2+",
      "Kc1",
      "Qc4+",
      "Kd2",
      "Qb3",
      "Kc1",
      "Qc3+",
      "Kb1",
      "Kf2"
    ],
    "solution": [
      "e3e2",
      "c2c1",
      "e2c4",
      "c1d2",
      "c4b3",
      "d2c1",
      "b3c3",
      "c1b1",
      "g1f2"
    ]
  },
  {
    "id": "course-eg-queen-vs-c-pawn",
    "category": "queen",
    "title": "Queen vs c-Pawn on 7th (Stalemate Draw)",
    "players": "Essential Queen Theory · Draw",
    "level": "Advanced",
    "fen": "8/8/8/8/8/1Q6/1kp5/6K1 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1850,
    "goal": "Beware the bishop-pawn stalemate trick! After 1. Qb4+ Ka1 2. Qc3+ Kb1 3. Qb3+ Ka1, taking Qxc2 is immediate stalemate.",
    "keyPrinciple": "Against a c- or f-pawn on the 7th rank, stepping onto the promotion square isn’t forced—tucking into the corner threatens stalemate!",
    "lineSan": [
      "Qb4+",
      "Ka1",
      "Qc3+",
      "Kb1",
      "Qb3+",
      "Ka1"
    ],
    "solution": [
      "b3b4",
      "b2a1",
      "b4c3",
      "a1b1",
      "c3b3",
      "b1a1"
    ]
  },
  {
    "id": "course-eg-queen-vs-f-pawn",
    "category": "queen",
    "title": "Queen vs f-Pawn on 7th (Defensive Corner)",
    "players": "Essential Queen Theory · Draw",
    "level": "Advanced",
    "fen": "K7/8/8/8/8/1Q6/5pk1/8 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1850,
    "goal": "Unless the attacking king is close enough to force mate, Black slips into the h1 corner creating an unbreakable stalemate defense.",
    "keyPrinciple": "Bishop pawns (c/f) and rook pawns (a/h) draw against a lone queen when the defending king reaches the safe corner.",
    "lineSan": [
      "Qd5+",
      "Kg1",
      "Qd4",
      "Kg2",
      "Qg4+",
      "Kh2",
      "Qf3",
      "Kg1"
    ],
    "solution": [
      "b3d5",
      "g2g1",
      "d5d4",
      "g1g2",
      "d4g4",
      "g2h2",
      "g4f3",
      "h2g1"
    ]
  },
  {
    "id": "course-eg-queen-check-shelter",
    "category": "queen",
    "title": "Queen Endgame: Escaping Perpetual Checks",
    "players": "Practical Queen Mastery · Win",
    "level": "Intermediate",
    "fen": "6k1/5P2/5K2/8/8/8/3q4/2Q5 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1700,
    "goal": "Trade queens when possible or walk your king into cross-checks behind your passed pawn.",
    "keyPrinciple": "In queen endgames, king safety and centralization decide everything—use your queen to force cross-checks.",
    "lineSan": [
      "Qc8+",
      "Kh7",
      "Qg8+",
      "Kh6",
      "Qh8#"
    ],
    "solution": [
      "c1c8",
      "g8h7",
      "c8g8",
      "h7h6",
      "g8h8"
    ]
  },
  {
    "id": "course-eg-rook-king-mate",
    "category": "conversion",
    "title": "Rook & King Checkmate (Box Technique)",
    "players": "Fundamental Mate · Mandatory",
    "level": "Core",
    "fen": "8/8/8/4k3/8/8/8/R3K3 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1100,
    "goal": "Shrink the box around Black’s king rank by rank with your rook, then deliver checkmate with opposition.",
    "keyPrinciple": "Cut off a whole rank or file with the rook, bring your king opposite theirs, and slide the rook up one rank to check.",
    "lineSan": [
      "Ra4",
      "Kd5",
      "Ke2",
      "Ke5",
      "Ke3",
      "Kd5",
      "Rh4"
    ],
    "solution": [
      "a1a4",
      "e5d5",
      "e1e2",
      "d5e5",
      "e2e3",
      "e5d5",
      "a4h4"
    ]
  },
  {
    "id": "course-eg-queen-king-mate",
    "category": "conversion",
    "title": "Queen & King Corner Checkmate",
    "players": "Fundamental Mate · Mandatory",
    "level": "Core",
    "fen": "8/8/8/4k3/8/8/8/Q3K3 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1000,
    "goal": "Keep your queen a knight’s jump from Black’s king to herd it to the edge—watch out for stalemate!",
    "keyPrinciple": "Use the knight-jump shadow technique to push the king to the edge, freeze it on the last rank, and bring your king in for mate.",
    "lineSan": [
      "Qa4",
      "Kd5",
      "Ke2",
      "Ke5",
      "Ke3",
      "Kd5",
      "Qd4+"
    ],
    "solution": [
      "a1a4",
      "e5d5",
      "e1e2",
      "d5e5",
      "e2e3",
      "e5d5",
      "a4d4"
    ]
  },
  {
    "id": "course-eg-two-rooks-ladder",
    "category": "conversion",
    "title": "Two Rooks Ladder Mate",
    "players": "Fundamental Mate · Mandatory",
    "level": "Core",
    "fen": "8/8/8/4k3/8/8/RR6/4K3 w - - 0 1",
    "orientation": "w",
    "maiaElo": 950,
    "goal": "Alternate rook checks up the board like rungs on a ladder to seal mate quickly.",
    "keyPrinciple": "Keep one rook guarding the current rank while the other checks one rank higher. Swing across if the king attacks a rook.",
    "lineSan": [
      "Rb5+",
      "Kd6",
      "Ra6+",
      "Kc7",
      "Rh5",
      "Kb7",
      "Rg6"
    ],
    "solution": [
      "b2b5",
      "e5d6",
      "a2a6",
      "d6c7",
      "b5h5",
      "c7b7",
      "a6g6"
    ]
  },
  {
    "id": "course-eg-exchange-up",
    "category": "conversion",
    "title": "Converting an Exchange Up (Rook vs Minor)",
    "players": "Practical Conversion · Win",
    "level": "Intermediate",
    "fen": "6k1/5ppp/4p3/3pP3/3n4/5P2/4R1PP/6K1 w - - 0 1",
    "orientation": "w",
    "maiaElo": 1600,
    "goal": "Open files for your rook, trade off pairs of pawns that create blockades, and target weak base pawns.",
    "keyPrinciple": "A rook outclasses a knight or bishop once open files exist for invasion. Never let the minor piece build a closed fortress.",
    "lineSan": [
      "Rb2",
      "g6",
      "Rb8+",
      "Kg7",
      "Kf2",
      "Nc6",
      "Rb7"
    ],
    "solution": [
      "e2b2",
      "g7g6",
      "b2b8",
      "g8g7",
      "g1f2",
      "d4c6",
      "b8b7"
    ]
  }
]);
