// Grounded, chess-accurate per-move annotation engine for all opening lines
// across the 3,865-line CC0 Lichess ECO catalog and guided courses.

import { Chess } from 'chess.js';

// High-signal curated move-by-move ideas keyed by space-separated SAN prefix.
// Exact prefix match gives deep theoretical insight; position analyzer fills in deeper moves.
export const CURATED_MOVE_NOTES = new Map([
  // --- Sicilian Defense core & major branches ---
  ['e4', { headline: 'Stake out central space', explanation: 'Opens diagonals for the queen and light-squared bishop while contesting d5 and f5.' }],
  ['e4 c5', { headline: 'Sicilian Defense: fight asymmetrically', explanation: 'Black prevents White from building an ideal d4+e4 center and trades a flank c-pawn for White’s central d-pawn whenever d4 arrives.' }],
  ['e4 c5 Nf3', { headline: 'Prepare the Open Sicilian', explanation: 'Develops toward the center, controls d4 and e5, and prepares d2-d4 without moving a pawn twice.' }],
  ['e4 c5 Nf3 d6', { headline: 'Cover e5 and stay flexible', explanation: 'Prevents e4-e5, opens the c8 bishop, and prepares ...Nf6. Keeps Najdorf, Dragon, Scheveningen, and Classical setups open.' }],
  ['e4 c5 Nf3 Nc6', { headline: 'Develop and control d4', explanation: 'Puts immediate piece pressure on d4 and e5, keeping Sveshnikov, Kalashnikov, Classical, and Accelerated Dragon options open.' }],
  ['e4 c5 Nf3 e6', { headline: 'Support d5 and keep the bishop tucked', explanation: 'Prepares ...a6 (Kan), ...Nc6 (Taimanov), or ...d6 (Scheveningen) while guarding d5 and f5.' }],
  ['e4 c5 Nf3 a6', { headline: "O'Kelly Variation", explanation: 'Quietly takes away b5 right away, aiming for a comfortable ...d5 or ...e5 against careless play.' }],
  ['e4 c5 Nf3 d6 d4', { headline: 'Open the Sicilian center', explanation: 'White sacrifices a flank trade to gain open files, rapid piece development, and a space lead.' }],
  ['e4 c5 Nf3 Nc6 d4', { headline: 'Open Sicilian against ...Nc6', explanation: 'Challenges Black’s central control immediately and opens diagonals for both bishops.' }],
  ['e4 c5 Nf3 e6 d4', { headline: 'Open Sicilian against ...e6', explanation: 'Opens the center while Black’s pawn structure stays compact and ready to strike back on d5 or b5.' }],
  ['e4 c5 Nf3 d6 d4 cxd4', { headline: 'Trade wing pawn for center pawn', explanation: 'Black gets an extra central pawn majority (e- and d-pawns vs White’s e-pawn) and a future open c-file.' }],
  ['e4 c5 Nf3 Nc6 d4 cxd4', { headline: 'Accept the central trade', explanation: 'Creates the signature Sicilian imbalance: Black gains the semi-open c-file and central majority.' }],
  ['e4 c5 Nf3 e6 d4 cxd4', { headline: 'Open the c-file', explanation: 'Trades Black’s c-pawn for White’s d-pawn, clearing c7/c8 lanes for queen and rook counterplay.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4', { headline: 'Centralize the knight', explanation: 'White recaptures actively on d4, threatening positional pressure and rapid kingside castling or queenside expansion.' }],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4', { headline: 'Active central knight', explanation: 'The knight controls e6, f5, b5, and c6; Black can reply with ...Nf6, ...e5, ...g6, or ...e6.' }],
  ['e4 c5 Nf3 e6 d4 cxd4 Nxd4', { headline: 'Recapture on the strong outpost', explanation: 'From d4, White’s knight keeps Black’s ...d5 break under heavy surveillance.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6', { headline: 'Develop with tempo on e4', explanation: 'Forces White to defend e4 (usually Nc3), gaining active control of the dark center squares.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3', { headline: 'Defend e4 and fight for d5', explanation: 'Reaches the main Open Sicilian tabiya where Black chooses Najdorf (...a6), Dragon (...g6), Scheveningen (...e6), or Classical (...Nc6).' }],

  // Najdorf
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6', { headline: 'Najdorf Variation', explanation: 'The signature prophylactic move: denies b5 to White’s knights and bishops, prepares ...e5 or ...b5, and keeps every setup flexible.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5', { headline: 'Main Line 6. Bg5 Najdorf', explanation: 'White’s sharpest try—pins the f6 knight, eyes d5/e6 tactical blows, and prepares Qf3/Qd2 with O-O-O.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3', { headline: 'English Attack (6. Be3)', explanation: 'White builds a solid f3-Qd2-O-O-O battery before firing g4-g5 against Black’s king.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be2', { headline: 'Classical Opocensky (6. Be2)', explanation: 'Positional approach: keeps the king safe with O-O, supports f4, and pressures the backward d6 pawn.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bc4', { headline: 'Fischer-Sozin Attack (6. Bc4)', explanation: 'Targets f7 and e6 directly along the a2–g8 diagonal; Black typically counters with ...e6 or ...b5.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 f3', { headline: 'Flexible English Attack setup', explanation: 'Guards g4 against ...Ng4 and prepares Be3, Qd2, g4, and queenside castling.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 f4', { headline: 'Aggressive 6. f4 Najdorf', explanation: 'Gains kingside space, discourages ...e5, and threatens e4-e5 or rapid central breakthroughs.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 h3', { headline: 'Adams Attack (6. h3)', explanation: 'A sneaky prophylactic move preparing g4 without allowing ...Ng4, slowing Black’s counterplay.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 a4', { headline: 'Clamp down on ...b5', explanation: 'Prevents Black’s queenside expansion with ...b5 at the cost of weakening the b4 square.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6', { headline: 'Solidify d5 and blunt Bg5', explanation: 'Reinforces the center and prepares ...Qb6 or ...Be7 to unpin the knight.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4', { headline: 'Maximum central pressure', explanation: 'Threatens e5 and f5 while preparing Qf3 and O-O-O for a full-board tactical fight.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4 Qb6', { headline: 'Poisoned Pawn Variation', explanation: 'Attacks both b2 and the d4 knight simultaneously, plunging into famously razor-sharp theory.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4 b5', { headline: 'Polugaevsky Variation', explanation: 'A hyper-sharp counterattack ignoring e4-e5 to race on the queenside.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5', { headline: 'Kick the knight and grab space', explanation: 'Gains the center tempo on d4; Black accepts a hole on d5 in exchange for fast active development.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e6', { headline: 'Scheveningen-style Najdorf', explanation: 'Keeps the position ultra-solid before hitting with ...b5, ...Be7, and ...Nbd7.' }],

  // Dragon
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6', { headline: 'Sicilian Dragon', explanation: 'Prepares ...Bg7 so Black’s dark-squared bishop dominates the long h8–a1 diagonal and fuels queenside attacks.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3', { headline: 'Prepare Yugoslav Attack', explanation: 'Supports Qd2 and prevents ...Ng4 tricks once f2-f3 is played, aiming to trade off Black’s Dragon bishop with Bh6.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7', { headline: 'Unleash the Dragon bishop', explanation: 'Fire straight down the long diagonal toward d4, c3, and b2 while clearing the way for castling.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3', { headline: 'Yugoslav Attack setup', explanation: 'Stops ...Ng4 forever, fortifies e4, and sets up Qd2, Bh6, and a g4-h4-h5 mating storm.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O', { headline: 'Tuck the king before attacking', explanation: 'Wait for White’s commitment before launching ...d5, ...Nc6, ...Rc8, and ...Qa5.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2', { headline: 'Connect the battery for Bh6', explanation: 'Prepares queenside castling and Bh6 to eliminate Black’s prized dark-squared defender.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6', { headline: 'Pressure d4 and prepare counterplay', explanation: 'Develops with energy, threatening ...d5 or ...Nxd4 while readying ...Rc8 and ...Ne5.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4', { headline: 'Yugoslav 9. Bc4', explanation: 'Clamps down on d5, pressures f7, and fights for tempo before White swings to g4-h4.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 O-O-O', { headline: 'Yugoslav 9. O-O-O', explanation: 'Gets White’s king off the center and doubles the attack on d5; Black often strikes immediately with 9...d5!' }],

  // Sveshnikov & Kalashnikov
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5', { headline: 'Sveshnikov / Lasker-Pelikan', explanation: 'Drives the d4 knight away and gains central space, accepting a permanent d5 hole and backward d6 pawn for fiery piece activity.' }],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5', { headline: 'Target the weak d6 square', explanation: 'Threatens Nd6+ to ruin Black’s castling right, forcing ...d6 right away.' }],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6', { headline: 'Cover d6 and prepare ...a6', explanation: 'Stops Nd6+ and prepares to kick the knight back to a3 with ...a6.' }],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5', { headline: 'Fight for the d5 outpost', explanation: 'Threatens Bxf6 to inflict doubled f-pawns and seize unchallenged control of d5.' }],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6', { headline: 'Challenge the b5 knight', explanation: 'Forces Na3 right away so Black can expand on the queenside with ...b5.' }],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5', { headline: 'Classic Sveshnikov expansion', explanation: 'Grabs queenside space, threatens ...b4 forking the knights, and unleashes energetic minor-piece play.' }],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 e5', { headline: 'Kalashnikov Variation', explanation: 'Plays ...e5 immediately without ...Nf6, dodging the Bg5 pin and threatening ...d5 under favorable conditions.' }],

  // Scheveningen, Taimanov, Kan, Classical, Richter-Rauzer
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6', { headline: 'Scheveningen Variation', explanation: 'Builds a super-flexible “small center” (d6+e6) that controls d5 and f5 while preparing ...Be7, ...Nc6, and ...a6.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 e6 g4', { headline: 'Keres Attack!', explanation: 'Launches an immediate kingside pawn storm to harass the f6 knight before Black castles.' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6', { headline: 'Classical Sicilian', explanation: 'Pure piece development putting direct pressure on d4; White’s biggest weapon is 6. Bg5 (Richter-Rauzer).' }],
  ['e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 Nc6 Bg5', { headline: 'Richter-Rauzer Attack', explanation: 'Creates a threatening pin on f6, prepares Qd2 and O-O-O, and contests Black’s ...e6/d6 stability.' }],
  ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6', { headline: 'Taimanov Variation', explanation: 'Develops actively while delaying ...d6, keeping the dark-squared bishop free to jump to b4 or c5.' }],
  ['e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6', { headline: 'Kan Variation', explanation: 'Ultra-flexible waiting move taking b5 from White’s pieces while preparing ...Qc7, ...Nf6, or ...b5.' }],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6', { headline: 'Accelerated Dragon', explanation: 'Fianchettoes immediately without ...d6 so Black can break ...d7-d5 in one tempo instead of two.' }],
  ['e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 g6 c4', { headline: 'Maróczy Bind', explanation: 'White clamps down hard on d5 and b5 with c4+e4 pawns, trading sharpness for a long-term positional squeeze.' }],

  // Anti-Sicilians
  ['e4 c5 c3', { headline: 'Alapin Variation', explanation: 'Aids a clean 2. d4 push without letting Black trade off White’s center pawn with ...cxd4.' }],
  ['e4 c5 c3 d5', { headline: 'Immediate central counterstrike', explanation: 'Black prevents White from getting an unchallenged d4+e4 pawn center.' }],
  ['e4 c5 c3 Nf6', { headline: 'Pressure e4 first', explanation: 'Forces White to push e5 right away (gaining tempo later against the overextended pawn) or defend passively.' }],
  ['e4 c5 Nc3', { headline: 'Closed Sicilian / Grand Prix', explanation: 'Avoids Open Sicilian complications in favor of flexible positional maneuvering (g3-Bg2) or kingside f4 attacks.' }],
  ['e4 c5 Nc3 Nc6 g3', { headline: 'Closed Sicilian Fianchetto', explanation: 'Prepares Bg2, d3, and a slow kingside roll with f4, Be3, Qd2, and g4.' }],
  ['e4 c5 Nc3 Nc6 f4', { headline: 'Grand Prix Attack', explanation: 'Rapidly primes f4-f5, Nf3, Bb5/Bc4, and Qe1-h4 for a direct kingside attack.' }],
  ['e4 c5 Nf3 Nc6 Bb5', { headline: 'Rossolimo Attack', explanation: 'Pressures c6 and prepares to inflict doubled pawns, bypassing heavy Open Sicilian theory.' }],
  ['e4 c5 Nf3 d6 Bb5+', { headline: 'Moscow Variation', explanation: 'Checks right away to sidestep Najdorf and Dragon lines, aiming for positional control or quick castling.' }],
  ['e4 c5 d4', { headline: 'Smith-Morra Gambit idea', explanation: 'Immediately challenges Black’s c5 pawn, typically followed by c3 to sacrifice a pawn for huge development speed.' }],
  ['e4 c5 d4 cxd4 c3', { headline: 'Smith-Morra Gambit', explanation: 'Offers a pawn for two open central files, free bishop diagonals, and an early attacking initiative.' }],
  ['e4 c5 b4', { headline: 'Wing Gambit', explanation: 'Deflects Black’s c5 pawn off the center to build an instant d4-e4 pawn center.' }],
  ['e4 c5 f4', { headline: 'McDonnell Attack', explanation: 'Strikes for kingside space early, looking to follow up with Nf3 and a fast f-file attack.' }],

  // --- French Defense ---
  ['e4 e6', { headline: 'French Defense', explanation: 'Prepares a rock-solid ...d5 challenge while keeping the f7 square shielded.' }],
  ['e4 e6 d4', { headline: 'Occupy the full center', explanation: 'Claims both e4 and d4 while Black hasn’t contested the center yet.' }],
  ['e4 e6 d4 d5', { headline: 'Strike at e4 immediately', explanation: 'Forces White to defend e4 (Nc3/Nd2), advance (e5), or liquidate (exd5).' }],
  ['e4 e6 d4 d5 Nc3', { headline: 'Main Line French', explanation: 'Develops actively while keeping the central tension intact.' }],
  ['e4 e6 d4 d5 Nc3 Bb4', { headline: 'Winawer Variation', explanation: 'Pins the c3 knight to undermine e4—invites sharp double-edged play with 4. e5 c5 5. a3 Bxc3+.' }],
  ['e4 e6 d4 d5 Nc3 Nf6', { headline: 'Classical French', explanation: 'Adds a piece attacker to e4 and invites White’s Steinitz (e5) or Burn/Bg5 battles.' }],
  ['e4 e6 d4 d5 e5', { headline: 'Advance Variation', explanation: 'Gains kingside space and clamps down on f6, giving Black the clear target of the d4 pawn base.' }],
  ['e4 e6 d4 d5 e5 c5', { headline: 'Attack the base of the chain', explanation: 'The essential French counterplay: strike d4 before White finishes developing.' }],
  ['e4 e6 d4 d5 Nd2', { headline: 'Tarrasch Variation', explanation: 'Defends e4 while keeping c2-c3 available against ...Bb4 pins.' }],
  ['e4 e6 d4 d5 exd5', { headline: 'Exchange Variation', explanation: 'Releases central tension early for symmetrical open e-file play.' }],

  // --- Caro-Kann Defense ---
  ['e4 c6', { headline: 'Caro-Kann Defense', explanation: 'Prepares ...d5 without blocking the c8 bishop—traded for slightly slower counterplay than the French.' }],
  ['e4 c6 d4 d5', { headline: 'Challenge e4 with pawn support', explanation: 'If White plays exd5, Black recaptures with the c-pawn and enjoys an open light-squared bishop.' }],
  ['e4 c6 d4 d5 e5', { headline: 'Advance Caro-Kann', explanation: 'Seizes space on the kingside; Black immediately gets the c8 bishop outside the pawn chain with ...Bf5.' }],
  ['e4 c6 d4 d5 e5 Bf5', { headline: 'Free the light-squared bishop', explanation: 'Develops the problem bishop before playing ...e6, securing a harmonious pawn structure.' }],
  ['e4 c6 d4 d5 Nc3 dxe4 Nxe4', { headline: 'Classical Caro-Kann', explanation: 'Black typically answers 4...Bf5 to gain tempo on the knight and solve the c8 bishop.' }],
  ['e4 c6 d4 d5 exd5 cxd5', { headline: 'Exchange Caro-Kann', explanation: 'Creates a Carlsbad pawn structure where White often plays c3/Bd3 and Black aims for ...b5-...b4 minority play.' }],

  // --- Ruy Lopez & Italian ---
  ['e4 e5', { headline: 'Symmetrical central response', explanation: 'Black takes an equal share of the center and opens diagonals for the queen and dark-squared bishop.' }],
  ['e4 e5 Nf3', { headline: 'Attack e5 with development', explanation: 'Develops the kingside knight to its ideal square with an immediate threat on e5.' }],
  ['e4 e5 Nf3 Nc6', { headline: 'Guard e5 naturally', explanation: 'Develops a knight toward the center while keeping d5 and f5 flexible.' }],
  ['e4 e5 Nf3 Nc6 Bb5', { headline: 'Ruy Lopez (Spanish Game)', explanation: 'Pressures the defender of e5 and builds lasting positional tension after castling.' }],
  ['e4 e5 Nf3 Nc6 Bb5 a6', { headline: 'Morphy Defense', explanation: 'Forces the bishop to declare its intentions immediately; retreats keep the long-term pin alive.' }],
  ['e4 e5 Nf3 Nc6 Bb5 a6 Ba4', { headline: 'Keep Spanish pressure alive', explanation: 'Preserves the option to trade on c6 later while preparing O-O and Re1.' }],
  ['e4 e5 Nf3 Nc6 Bb5 Nf6', { headline: 'Berlin Defense', explanation: 'Counterattacks e4 directly—one of the most solid defenses in chess history.' }],
  ['e4 e5 Nf3 Nc6 Bc4', { headline: 'Italian Game', explanation: 'Aims straight at f7, the weakest square around Black’s starting king.' }],
  ['e4 e5 Nf3 Nc6 Bc4 Bc5', { headline: 'Giuoco Piano', explanation: 'Symmetrical development targeting f2; prepares ...Nf6, ...d6, and rapid castling.' }],
  ['e4 e5 Nf3 Nc6 Bc4 Nf6', { headline: 'Two Knights Defense', explanation: 'Counterattacks e4 immediately; invites sharp tactical battles after 4. Ng5 or 4. d3.' }],

  // --- Queen's Gambit, Slav & King's Indian ---
  ['d4', { headline: 'Claim d4 with protected support', explanation: 'Unlike e4, the d4 pawn starts defended by the queen, laying the foundation for deep positional control.' }],
  ['d4 d5', { headline: 'Match White in the center', explanation: 'Prevents e2-e4 for now and contests c4 and e4 symmetrically.' }],
  ['d4 d5 c4', { headline: "Queen's Gambit", explanation: 'Offers a flank c-pawn to deflect Black’s d5 pawn and build a commanding e4+d4 center.' }],
  ['d4 d5 c4 e6', { headline: "Queen's Gambit Declined", explanation: 'Rock-solid protection of d5—accepts a temporarily cramped c8 bishop in exchange for deep stability.' }],
  ['d4 d5 c4 c6', { headline: 'Slav Defense', explanation: 'Reinforces d5 with the c-pawn so the light-squared bishop can develop freely to f5 or g4.' }],
  ['d4 d5 c4 dxc4', { headline: "Queen's Gambit Accepted", explanation: 'Surrenders the center temporarily to gain dynamic piece activity and prepare a ...c5 counterstrike.' }],
  ['d4 Nf6', { headline: 'Indian Defense', explanation: 'Controls e4 flexibly without committing a central pawn early.' }],
  ['d4 Nf6 c4 g6', { headline: "King's Indian / Grünfeld setup", explanation: 'Prepares ...Bg7 to blast down the long dark-squared diagonal against White’s d4 center.' }],
  ['d4 Nf6 c4 g6 Nc3 Bg7', { headline: 'Unleash the dark-squared bishop', explanation: 'Completes the fianchetto and clears the kingside for immediate castling.' }],
  ['d4 Nf6 c4 g6 Nc3 Bg7 e4 d6', { headline: "King's Indian Defense tabiya", explanation: 'Invites White to build a giant center so Black can castle safely and smash back with ...e5 or ...c5.' }],
  ['d4 d5 Bf4', { headline: 'London System', explanation: 'Develops the dark-squared bishop outside the chain early, targeting e5 before cementing d4 with e3 and c3.' }],
]);

const PIECE_NAMES = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const CENTER_SQ = new Set(['d4', 'e4', 'd5', 'e5']);
const EXT_CENTER = new Set(['c4', 'c5', 'f4', 'f5', 'd3', 'e3', 'd6', 'e6', 'c3', 'f3', 'c6', 'f6']);

function analyzeMoveWithBoard(moveObj, fenBefore, fenAfter, isMilestone, variationName, ecoCode) {
  const san = moveObj.san || '';
  const color = moveObj.color === 'b' ? 'Black' : 'White';
  const opp = moveObj.color === 'b' ? 'White' : 'Black';
  const pieceName = PIECE_NAMES[moveObj.piece] || 'piece';
  const to = moveObj.to;
  const from = moveObj.from;
  const file = to ? to[0] : '';
  const rank = to ? Number(to[1]) : 0;

  let chessAfter;
  let chessBefore;
  try {
    chessBefore = new Chess(fenBefore);
    chessAfter = new Chess(fenAfter);
  } catch (_e) {
    return {
      headline: isMilestone ? `Defines ${variationName}` : `${color} plays ${san}`,
      explanation: isMilestone
        ? `Reaches ${variationName} (${ecoCode || 'ECO'}). Focus on rapid development, central tension, and king safety.`
        : `${color} improves piece coordination with ${san}.`,
    };
  }

  const inCheck = chessAfter.isCheck();
  const isCastleK = san === 'O-O';
  const isCastleQ = san === 'O-O-O';

  // Milestone tag prefix
  const milestoneSuffix = isMilestone && variationName
    ? ` This move defines the ${variationName}${ecoCode ? ` (${ecoCode})` : ''}.`
    : '';

  if (isCastleK) {
    return {
      headline: isMilestone ? `Castle kingside · ${variationName}` : 'Secure the king (O-O)',
      explanation: `${color} tucks the king safely behind the kingside pawns and connects the rook to the center files.${milestoneSuffix}`,
    };
  }
  if (isCastleQ) {
    return {
      headline: isMilestone ? `Castle queenside · ${variationName}` : 'Castle queenside & activate the d-rook',
      explanation: `${color} puts the king on the queenside, swings the rook straight onto the d-file, and signals an aggressive opposite-side pawn storm.${milestoneSuffix}`,
    };
  }

  if (moveObj.captured) {
    const capName = PIECE_NAMES[moveObj.captured] || 'piece';
    const isPawnTrade = moveObj.piece === 'p' && moveObj.captured === 'p';
    const opensFile = moveObj.piece === 'p' && ['c', 'd', 'e', 'f'].includes(from[0]);
    if (isPawnTrade && CENTER_SQ.has(to)) {
      return {
        headline: isMilestone ? `Open the center · ${variationName}` : `Capture ${san} to alter the center`,
        explanation: `${color} trades pawns on ${to}, relieving tension${opensFile ? ` and opening the ${from[0]}-file` : ''} for piece play.${milestoneSuffix}`,
      };
    }
    return {
      headline: isMilestone ? `${san} · ${variationName}` : `${inCheck ? 'Check & capture' : 'Capture'}: ${san}`,
      explanation: `${color} removes ${opp}’s ${capName} on ${to}${inCheck ? ' with check' : ''}, reshaping the pawn structure and shifting control of adjacent squares.${milestoneSuffix}`,
    };
  }

  if (inCheck) {
    return {
      headline: isMilestone ? `Check · ${variationName}` : `Deliver check with ${san}`,
      explanation: `${color} puts ${opp}’s king in check, forcing a tempo-losing reply (blocking, retreating, or moving the king).${milestoneSuffix}`,
    };
  }

  // Fianchetto pawns and bishops
  if (moveObj.piece === 'p' && ((moveObj.color === 'w' && (san === 'g3' || san === 'b3')) || (moveObj.color === 'b' && (san === 'g6' || san === 'b6')))) {
    const diag = (file === 'g') ? (moveObj.color === 'w' ? 'a8–h1' : 'a1–h8') : (moveObj.color === 'w' ? 'a1–h8' : 'a8–h1');
    return {
      headline: isMilestone ? `Fianchetto prep · ${variationName}` : `Prepare the fianchetto (${san})`,
      explanation: `${color} carves out a safe home for the bishop on ${file}${moveObj.color === 'w' ? '2' : '7'} to fire down the long ${diag} diagonal.${milestoneSuffix}`,
    };
  }
  if (moveObj.piece === 'b' && ['g2', 'b2', 'g7', 'b7'].includes(to)) {
    const target = to === 'g2' || to === 'g7' ? 'd5/e4' : 'e5/d4';
    return {
      headline: isMilestone ? `Fianchetto bishop · ${variationName}` : `Activate the bishop on ${to}`,
      explanation: `${color} anchors the bishop on the long diagonal, pressuring the central ${target} squares and supporting castling.${milestoneSuffix}`,
    };
  }

  // Prophylactic wing pawns
  if (moveObj.piece === 'p' && ['a3', 'a6', 'h3', 'h6'].includes(to)) {
    const blocked = to === 'a6' ? 'b5' : to === 'a3' ? 'b4' : to === 'h6' ? 'g5' : 'g4';
    const flank = (file === 'a') ? 'queenside' : 'kingside';
    return {
      headline: isMilestone ? `Prophylaxis · ${variationName}` : `Control ${blocked} & prepare ${flank} play`,
      explanation: `${color} takes the ${blocked} square away from ${opp}’s knights and bishops while keeping a future ${flank} pawn push in reserve.${milestoneSuffix}`,
    };
  }

  // Pawn breaks / expansion
  if (moveObj.piece === 'p') {
    const attacked = [];
    const atkDir = moveObj.color === 'w' ? 1 : -1;
    const fIdx = file.charCodeAt(0) - 97;
    for (const df of [-1, 1]) {
      const nf = fIdx + df;
      const nr = rank + atkDir;
      if (nf >= 0 && nf < 8 && nr >= 1 && nr <= 8) {
        const sq = `${String.fromCharCode(97 + nf)}${nr}`;
        const p = chessAfter.get(sq);
        if (p && p.color !== moveObj.color) attacked.push(`${PIECE_NAMES[p.type]} on ${sq}`);
      }
    }
    if (attacked.length) {
      return {
        headline: isMilestone ? `Pawn strike · ${variationName}` : `Challenge ${attacked[0]}`,
        explanation: `${color} pushes ${san} to attack ${opp}’s ${attacked.join(' and ')}, forcing a reaction and creating dynamic imbalances.${milestoneSuffix}`,
      };
    }
    if (CENTER_SQ.has(to)) {
      return {
        headline: isMilestone ? `Central push · ${variationName}` : `Claim central space with ${san}`,
        explanation: `${color} plants a pawn squarely in the center on ${to}, restricting ${opp}’s minor pieces and carving out room to maneuver.${milestoneSuffix}`,
      };
    }
    const wing = (file === 'a' || file === 'b' || file === 'c') ? 'queenside' : ((file === 'f' || file === 'g' || file === 'h') ? 'kingside' : 'center');
    return {
      headline: isMilestone ? `Space gain · ${variationName}` : `Expand on the ${wing} (${san})`,
      explanation: `${color} advances the ${file}-pawn to ${to} to gain ${wing} space, fix the pawn structure, and prepare piece regrouping.${milestoneSuffix}`,
    };
  }

  // Detect piece attacking enemy pieces/pawns (excluding kings)
  const targetNotes = [];
  if (moveObj.piece !== 'k') {
    const movesFromHere = chessAfter.moves({ square: to, verbose: true });
    for (const m of movesFromHere) {
      if (m.captured && m.captured !== 'p') {
        targetNotes.push(`${PIECE_NAMES[m.captured]} on ${m.to}`);
      }
    }
  }
  const uniqueTargets = [...new Set(targetNotes)].slice(0, 2);
  const developed = (moveObj.color === 'w' && from[1] === '1') || (moveObj.color === 'b' && from[1] === '8');
  const zone = CENTER_SQ.has(to) ? 'the center' : (EXT_CENTER.has(to) ? 'an active central outpost' : `the ${to} square`);

  if (uniqueTargets.length) {
    return {
      headline: isMilestone ? `${san} · ${variationName}` : `Develop & target ${uniqueTargets[0]}`,
      explanation: `${color} places the ${pieceName} on ${to}, putting immediate pressure on ${opp}’s ${uniqueTargets.join(' and ')}${developed ? ' while completing development' : ''}.${milestoneSuffix}`,
    };
  }

  if (developed && (moveObj.piece === 'n' || moveObj.piece === 'b')) {
    return {
      headline: isMilestone ? `${san} · ${variationName}` : `Develop the ${pieceName} to ${to}`,
      explanation: `${color} brings the ${pieceName} into the game toward ${zone}, improving piece coordination and moving closer to castling.${milestoneSuffix}`,
    };
  }

  if (moveObj.piece === 'q') {
    return {
      headline: isMilestone ? `Queen activity · ${variationName}` : `Reposition the queen to ${to}`,
      explanation: `${color} connects the rooks and angles the queen toward active diagonals and central pressure from ${to}.${milestoneSuffix}`,
    };
  }

  if (moveObj.piece === 'r') {
    return {
      headline: isMilestone ? `Rook activation · ${variationName}` : `Activate the rook on the ${file}-file`,
      explanation: `${color} lifts the rook to ${to}, contesting the ${file}-file and preparing to support pawn breaks or back-rank defense.${milestoneSuffix}`,
    };
  }

  return {
    headline: isMilestone ? `${san} · ${variationName}` : `Improve the ${pieceName} (${san})`,
    explanation: `${color} maneuvers the ${pieceName} from ${from} to ${to} to reinforce ${zone} and keep the plan flexible.${milestoneSuffix}`,
  };
}

/**
 * Annotate every move of any opening variation line with a grounded
 * `{ headline, explanation, curated }` pair.
 */
export function annotateOpeningMoves(moves = [], { variationName = '', ecoCode = '' } = {}) {
  const sanPath = [];
  return moves.map((mv, idx) => {
    const san = mv.san || mv.move || '';
    sanPath.push(san);
    const key = sanPath.join(' ');
    const isMilestone = idx === moves.length - 1;
    const curated = CURATED_MOVE_NOTES.get(key);
    if (curated) {
      return {
        ...mv,
        headline: curated.headline,
        explanation: curated.explanation,
        curated: true,
      };
    }
    const generated = analyzeMoveWithBoard(
      {
        san,
        color: mv.color,
        piece: mv.piece || inferPiece(san),
        from: mv.from || (mv.uci ? mv.uci.slice(0, 2) : ''),
        to: mv.to || (mv.uci ? mv.uci.slice(2, 4) : ''),
        captured: mv.captured || (san.includes('x') ? 'p' : ''),
      },
      mv.fenBefore,
      mv.fenAfter,
      isMilestone,
      variationName,
      ecoCode
    );
    return {
      ...mv,
      headline: generated.headline,
      explanation: generated.explanation,
      curated: false,
    };
  });
}

function inferPiece(san = '') {
  if (/^[NBRQK]/.test(san)) return san[0].toLowerCase();
  if (/^O-O/.test(san)) return 'k';
  return 'p';
}
