import { Chess } from 'chess.js';
import { PIECE_NAMES, sanForUci } from './chess.js';
import {
  LICHESS_TACTIC_THEMES,
  attackedSquaresFrom,
  detectCapturingDefender,
  detectDeflection,
  detectExtendedTactics,
  detectIntermezzo,
  detectOverloading,
  detectTrappedPiece,
  findKingSquare,
  getAttackers
} from './tactics.js';
import { sanitizeFeedbackClaims } from './grounded-commentary.js';
import { buildPositionalNote, comparePositions } from './position-evaluator.js';

export { LICHESS_TACTIC_THEMES };

const FILES = 'abcdefgh';
const PIECE_VALUES = Object.freeze({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 });
const PIECE_LABELS = Object.freeze({
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king'
});

const KNIGHT_DELTAS = [
  [-2, -1], [-2, 1], [-1, -2], [-1, 2],
  [1, -2], [1, 2], [2, -1], [2, 1]
];
const KING_DELTAS = [
  [-1, -1], [-1, 0], [-1, 1], [0, -1],
  [0, 1], [1, -1], [1, 0], [1, 1]
];
const BISHOP_RAYS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ROOK_RAYS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const QUEEN_RAYS = [...BISHOP_RAYS, ...ROOK_RAYS];
const CENTER_SQUARES = new Set(['d4', 'e4', 'd5', 'e5']);
const EXTENDED_CENTER = new Set(['c4', 'd4', 'e4', 'f4', 'c5', 'd5', 'e5', 'f5']);
const ENDGAME_CENTER = new Set(['c3', 'd3', 'e3', 'f3', 'c4', 'd4', 'e4', 'f4', 'c5', 'd5', 'e5', 'f5', 'c6', 'd6', 'e6', 'f6']);

// Curated dataset of distinct conversational coach headlines and follow-up
// commentary keyed by concrete tactical motifs, fork subtypes, and multi-move
// sequence patterns. Deterministic hashing picks varied phrasing so consecutive
// moves never feel copy-pasted.
export const COACH_FEEDBACK_DATASET = Object.freeze({
  checkmate: {
    headlines: [
      '{san} delivers checkmate — the king has nowhere left to hide.',
      'Game over! {san} seals checkmate on the spot.',
      '{san} lands the final blow and wraps up the king.',
      'Checkmate with {san}! That closes out the game cleanly.'
    ],
    followups: [
      'Every escape square is covered, ending the game immediately.',
      'Clean finish — you converted the attack without letting the king slip away.',
      'No defense left on the board — textbook way to bring the point home.'
    ]
  },
  backRankMate: {
    headlines: [
      'Back-rank checkmate! {san} punishes the boxed-in king on the {rank} rank.',
      '{san} slams the back door shut — the king is trapped behind its own pawns!',
      'Classic back-rank knockout: {san} ends the game right on the {rank} rank.'
    ],
    followups: [
      'Those pawns acted like prison bars instead of a shield — deadly finish.',
      'Always watch for back-rank weakness; here you spotted it and ended the game immediately.'
    ]
  },
  forcedMate: {
    headlines: [
      '{san} puts the opponent in a forced mate in {mate}.',
      '{san} starts a forced mate in {mate} — there is no defense.',
      'Clinical strike: {san} sets up a forced checkmate in {mate}.'
    ],
    followups: [
      'Keep the checks coming — every quiet move now would let the king breathe.',
      'Calculate the forcing sequence to the end; there is no defense left.',
      'Stay concrete move by move — every check keeps the forced mate on track.'
    ]
  },
  forcedMateSacrifice: {
    headlines: [
      'Sacrifice! {san} gives up the {piece} on {to} to force mate in {mate}.',
      'Brilliant sacrifice — {san} parts with the {piece} on {to} and forces mate in {mate}.',
      'Forced mate! {san} throws the {piece} onto {to}; checkmate follows in {mate}.'
    ],
    lineFollowups: [
      'After {replyRef}, {mateRef} is checkmate — the sacrifice leaves no defense.',
      '{opponent} must accept the {piece}; after {replyRef}, {mateRef} ends the game on the spot.',
      'Count it out: {replyRef} is forced, and {mateRef} delivers checkmate.'
    ],
    followups: [
      'Every follow-up is forcing — the sacrificed {piece} has left the enemy king with no real defense.',
      'Material does not matter here: keep the checks coming and the mate cannot be stopped.'
    ]
  },
  missedMate: {
    headlines: [
      '{san} lets a forced checkmate slip through your fingers.',
      'You had a forced mate here, but {san} lets the enemy king escape.',
      '{san} misses the knockout — {best} forced checkmate.'
    ],
    followups: [
      'When the king is boxed in, check every forcing move first — {best} ended the game on the spot.',
      '{best} kept the king in a vice and left zero defensive resources.'
    ]
  },
  allowsMate: {
    headlines: [
      '{san} walks straight into a forced mate in {mate}.',
      'Danger! {san} leaves the king exposed to mate in {mate}.',
      '{san} drops the guard on the king — {reply} starts a forced mating sequence.'
    ],
    followups: [
      'Before moving away from your king, scan opponent checks — {best} kept the back door shut.',
      '{best} held the king safe; after {san}, the forced mate is unavoidable.'
    ]
  },
  doubleCheck: {
    headlines: [
      'Double check! {san} hits the king from two directions at once.',
      'Lethal double check — {san} and the {slider} on {sliderSquare} both strike the king!',
      '{san} unleashes a devastating double check, forcing the king to run.'
    ],
    followups: [
      'Against a double check, blocking or capturing one attacker never works — the king is forced to move.',
      'Double checks are the sharpest weapon in chess: the king has to step aside while your attack pours in.'
    ]
  },
  familyFork: {
    headlines: [
      'Family fork! {san} hits the {targetA}, {targetB}, and {targetC} all at once!',
      'Triple threat — {san} lands on {to} and forks the {targetA}, {targetB}, and {targetC}!',
      'What a strike: {san} catches the {targetA}, {targetB}, and {targetC} in one net.'
    ],
    followups: [
      'Attacking three targets simultaneously is impossible to parry — scoop up the biggest prize next turn.',
      'That outpost on {to} just won the game on the spot; stay clean on the follow-up capture.'
    ]
  },
  royalFork: {
    headlines: [
      '{san} unleashes a royal fork, hitting the {targetA} and the {targetB} at once!',
      'Boom — {san} forks the {targetA} and the {targetB} with check!',
      '{san} lands a devastating double attack on the {targetA} and {targetB}.',
      'Textbook royal fork on {to}! The {targetA} and {targetB} are both in the crosshairs.'
    ],
    followups: [
      'Because the king must answer the check, the {targetB} is left helpless on the next move.',
      'There is no time to save both — once the king steps aside, you scoop up the {targetB}.',
      'A classic royal fork: the check buys the tempo needed to win the {targetB} cleanly.'
    ]
  },
  knightFork: {
    headlines: [
      'Sneaky knight fork! {san} leaps to {to}, hitting the {targetA} and the {targetB}.',
      '{san} plants the knight on {to} for a crisp fork on the {targetA} and {targetB}!',
      'Classic knight jump — {san} splits the {targetA} and the {targetB} in one bound.'
    ],
    followups: [
      'Knights thrive on dark-and-light jumping squares like {to} — your opponent can only rescue one piece.',
      'Once the higher-value piece retreats, cash in cleanly on the remaining target.',
      'That jumping outpost on {to} creates an unanswerable double attack.'
    ]
  },
  pawnFork: {
    headlines: [
      'Humble pawn, huge impact! {san} pushes forward to fork the {targetA} and {targetB}!',
      'Pawn fork on {to}! {san} attacks both the {targetA} and the {targetB} for the price of a pawn.',
      '{san} splits the {targetA} and the {targetB} with a ruthless little pawn push.'
    ],
    followups: [
      'Nothing hurts more than losing a piece to a pawn fork — whichever piece runs, the other drops.',
      'Even if your opponent counterattacks, you are guaranteed to emerge ahead in material.'
    ]
  },
  queenFork: {
    headlines: [
      '{san} swings the queen to {to}, double-attacking the {targetA} and the {targetB}!',
      'Queen fork! {san} threatens both the {targetA} and the {targetB} from {to}.',
      'Sharp queen geometry — {san} puts immediate simultaneous pressure on the {targetA} and {targetB}.'
    ],
    followups: [
      'Long-range queen forks catch loose pieces across the board — collect the undefended target next.',
      'Your opponent cannot cover both lines at once; keep your own queen safe after grabbing the material.'
    ]
  },
  fork: {
    headlines: [
      '{san} forks the {targetA} and the {targetB} in one stroke!',
      'Sharp tactic — {san} attacks both the {targetA} and the {targetB} simultaneously.',
      '{san} drops a nasty double attack on the {targetA} and the {targetB}.'
    ],
    followups: [
      'Your opponent can only rescue one piece, so you come out ahead in material next turn.',
      'Both targets are in the crosshairs — whichever one retreats, the other falls.',
      'That fork forces a concession right away; follow through cleanly on the undefended target.'
    ]
  },
  forkConversion: {
    headlines: [
      'Cash-in! {san} follows through on your {prev2San} fork and collects the {captured} on {to}.',
      'Just as planned — after the {prev2San} fork, {san} scoops up the {captured} cleanly!',
      '{san} completes the fork sequence from {prev2San}, banking the {captured} on {to}.'
    ],
    followups: [
      'Great tactical follow-through! Now that you have the extra material, keep pieces coordinated and trade down safely.',
      'You spotted the fork, forced the reply, and collected the prize — textbook two-move execution.'
    ]
  },
  forkSetup: {
    headlines: [
      'Clever setup: {san} eyes {forkSquare}, threatening a nasty fork on the next turn!',
      '{san} quietly loads the spring — if ignored, {threatMove} forks the {targetA} and {targetB}.',
      'Dangerous threat with {san}: you are setting up {threatMove} to split the {targetA} and {targetB}.'
    ],
    followups: [
      'Creating concrete fork threats like {threatMove} forces your opponent onto passive defense.',
      'Watch how {san} poses an immediate tactical question — if your opponent misses {threatMove}, material drops.'
    ]
  },
  missedFork: {
    headlines: [
      '{san} misses a crisp {forkKind} — {best} would have hit the {targetA} and {targetB} together.',
      'Tactic missed! Instead of {san}, {best} unleashed a {forkKind} on the {targetA} and {targetB}.',
      '{san} lets the opponent off the hook when {best} won material with a {forkKind}.'
    ],
    followups: [
      'Always scan jumping and checking squares for double attacks: {best} stretched the defense past its breaking point.',
      'After {best}, your opponent could not guard both the {targetA} and {targetB} at the same time.',
      'Retry this position and play {best} to see how cleanly the {forkKind} wins material.'
    ]
  },
  allowedFork: {
    headlines: [
      '{san} walks right into a {forkKind} — {reply} hits both your {targetA} and {targetB}!',
      'Careful: {san} allows {reply}, landing a {forkKind} on your {targetA} and {targetB}.',
      '{san} leaves a fork square wide open for {reply} to split your {targetA} and {targetB}.'
    ],
    followups: [
      'Check opponent forcing replies before committing — {best} kept both pieces out of fork range.',
      'Once {reply} lands, you can only save one piece; {best} sidestepped the tactic completely.'
    ]
  },
  brilliantSacrifice: {
    headlines: [
      'Brilliant! {san} sacrifices the {piece} on {to} to rip open the position.',
      'What a find — {san} boldly leaves the {piece} en prise for a crushing initiative.',
      'Pure flair: {san} offers up the {piece} and blows the defense wide open.'
    ],
    followups: [
      'Brilliant follow-up: accepting the {piece} runs straight into a decisive attack, while declining leaves you firmly in command.',
      'Brilliant follow-up: the sacrifice strips away key defenders — keep the forcing pressure going{pvNote}.',
      'Brilliant follow-up: material takes a back seat when the opponent\'s pieces cannot coordinate against the incoming threats{pvNote}.'
    ]
  },
  brilliantTactic: {
    headlines: [
      'Brilliant strike! {san} finds the hidden tactical resource that turns the game.',
      'Masterpiece move — {san} spots a deep tactic almost no one sees at the board.',
      '{san} is pure brilliance, seizing total control with a razor-sharp tactical blow.'
    ],
    followups: [
      'Brilliant follow-up: your opponent has no clean parry — every reply concedes material or king safety{pvNote}.',
      'Brilliant follow-up: stay concrete on the next few moves to cash in the full advantage{pvNote}.'
    ]
  },
  brilliantFollowUp: {
    headlines: [
      'Brilliant follow-up! {san} justifies your {prev2San} sacrifice and keeps the attack roaring.',
      'Ice-cold continuation: after {prev2San}, {san} maintains maximum pressure without giving a single tempo back.',
      '{san} is the exact follow-up your brilliant {prev2San} demanded.'
    ],
    followups: [
      'A sacrifice only works when the follow-up is just as sharp — {san} keeps the opponent completely tangled.',
      'You did not stop at the flashy move; backing up {prev2San} with {san} turns brilliance into real points.'
    ]
  },
  absolutePin: {
    headlines: [
      '{san} nails the {pinned} to the king with an absolute pin.',
      'Textbook pin: {san} freezes the {pinned} directly in front of the king.',
      '{san} locks down the {pinned} — it cannot legally move without exposing the king.'
    ],
    followups: [
      'Pile up pressure on the pinned {pinned}; an immobile defender is an easy target to win.',
      'Since the {pinned} is glued to the king, you can attack it again with a pawn or minor piece.'
    ]
  },
  relativePin: {
    headlines: [
      '{san} pins the {pinned} against the {shielded} behind it.',
      'Nice alignment — {san} puts the {pinned} in an awkward pin to the {shielded}.',
      '{san} ties down the {pinned} along the line to the {shielded}.'
    ],
    followups: [
      'Moving the {pinned} would drop the {shielded}, giving you lasting tactical leverage.',
      'Keep adding attackers to the pinned square — the {pinned} has very little freedom now.'
    ]
  },
  skewer: {
    headlines: [
      '{san} skewers the {front} straight through to the {behind}!',
      'X-ray vision! {san} drives the {front} aside to pick off the {behind} behind it.',
      '{san} lines up a clean skewer on the {front} and the {behind}.'
    ],
    followups: [
      'The {front} is forced to step out of the line of fire, leaving the {behind} stranded.',
      'Because the more valuable piece stands in front, it has to move and hand over the {behind}.'
    ]
  },
  discoveredCheck: {
    headlines: [
      '{san} unleashes a discovered check from the {slider} on {sliderSquare}!',
      'Sneaky tactic — moving the {piece} opens a discovered check from the {slider}.',
      '{san} clears the line for a lethal discovered check.'
    ],
    followups: [
      'While the king deals with the check from the {slider}, your {piece} gets a free tempo to wreak havoc.',
      'Discovered checks are pure tempo — the opponent cannot stop both the check and your follow-up threat.'
    ]
  },
  discoveredAttack: {
    headlines: [
      '{san} uncovers a discovered attack from the {slider} on the {target}.',
      'Clever move — {san} steps out of the way to aim the {slider} directly at the {target}.',
      '{san} springs a discovered attack, suddenly putting the {target} under fire.'
    ],
    followups: [
      'Two threats arrive on the same turn, making it tough for the opponent to defend everything.',
      'Watch how the {slider} comes alive the instant the lane opens up.'
    ]
  },
  backRankThreat: {
    headlines: [
      '{san} invades the back rank, putting the enemy king in immediate danger!',
      'Back-rank pressure! {san} targets the trapped king on the {rank} rank.',
      '{san} crashes onto the {rank} rank where the opponent has zero luft.'
    ],
    followups: [
      'Without an escape square for the king, every defender on the back rank is overloaded.',
      'Keep the files open — your opponent now has to spend precious time just preventing mate.'
    ]
  },
  punishedBlunder: {
    headlines: [
      'Clinical punishment! After {prevSan} slipped up, {san} immediately seizes control.',
      'Sharp eye — {prevSan} left a crack in the position and {san} jumped right through it.',
      'You did not let {prevSan} off the hook: {san} punishes the error on the spot.'
    ],
    followups: [
      'Punishing opponent slips right away is how winning games are built — keep the initiative rolling.',
      'Great alertness! When an opponent gives you an opening like {prevSan}, striking immediately pays off.'
    ]
  },
  missedPunishment: {
    headlines: [
      'Missed refutation! {prevSan} was a real slip, and {best} would have punished it cleanly.',
      '{san} lets {prevSan} off the hook — {best} seized the big chance instead.',
      'Right after {prevSan} blundered, {san} missed the knockout blow {best}.'
    ],
    followups: [
      'Whenever your opponent makes a suspicious move like {prevSan}, pause and scan forcing moves — {best} took over immediately.',
      'Hit "Retry this move" and look for {best} to practice punishing opponent mistakes cleanly.'
    ]
  },
  momentumTurnaround: {
    headlines: [
      'Huge turnaround! {san} flips a tough position right back into the fight.',
      'Never give up — {san} punishes the opening and swings momentum back your way!',
      'Clutch resource: {san} drags the game back from the brink after {prevSan}.'
    ],
    followups: [
      'Staying calm in worse positions creates comebacks like this — now play solidly to consolidate.',
      'That single move completely changed the story of the game; stay alert and keep building.'
    ]
  },
  consecutiveErrors: {
    headlines: [
      '{san} compounds the earlier slip — two rocky moves in a row hand over real initiative.',
      'Pause and reset: after {prev2San} went astray, {san} lets the position slide further.',
      '{san} follows up a tough prior turn with another slip where {best} steadied the ship.'
    ],
    followups: [
      'Back-to-back mistakes usually happen from rushing after a bad move — take a breath and check {best}.',
      'When a position gets messy, switch to safety-first thinking: {best} stopped the bleeding.'
    ]
  },
  queenTradeAhead: {
    headlines: [
      'Smart simplification: {san} trades queens while ahead to remove counterplay.',
      '{san} swaps the queens off — with the advantage on your side, the endgame gets much easier.',
      'Practical chess! {san} takes the queens off the board and steers toward a clean conversion.'
    ],
    followups: [
      'Trading queens when you are ahead is the cleanest way to deny tactical tricks and cruise home.',
      'With the most dangerous attacking pieces gone, your extra edge becomes straightforward to convert.'
    ]
  },
  queenTradeEven: {
    headlines: [
      '{san} exchanges queens, steering the game straight into a technical endgame.',
      'Queens come off with {san} — now piece activity and pawn structure take center stage.',
      '{san} completes the queen swap, cooling down the tactical fireworks.'
    ],
    followups: [
      'Without queens on the board, bring your king toward the center and fight for open files with your rooks.',
      'Endgame mode activated — every pawn push and active rook square matters twice as much now.'
    ]
  },
  recaptureSequence: {
    headlines: [
      '{san} recaptures cleanly on {to}, keeping your structure intact after {prevSan}.',
      'Straightforward recapture: {san} takes back on {to} without surrendering the initiative.',
      '{san} answers {prevSan} with the cleanest recapture on {to}.'
    ],
    followups: [
      'With the trade settled on {to}, look at which open file or diagonal just freed up for your pieces.',
      'Good discipline — recapture with the piece that keeps your coordination healthiest.'
    ]
  },
  doubledRooks: {
    headlines: [
      'Rook battery! {san} doubles your rooks on the {file}-file for serious pressure.',
      '{san} aligns both rooks down the {file}-file — heavy artillery ready to invade.',
      'Textbook rook play: {san} stacks the rooks on the {file}-file.'
    ],
    followups: [
      'Doubled rooks on the same file — look to break into the 7th or 8th rank next.',
      'Heavy pieces work best in pairs; your opponent will struggle to contest the {file}-file now.'
    ]
  },
  oppositeSideCastling: {
    headlines: [
      '{san} castles to the opposite wing — get ready for a sharp attacking race!',
      'Opposite-side castling with {san}! Both kings are now targets for a pawn storm.',
      '{san} tucks the king away on the opposite flank, setting up a fierce tactical battle.'
    ],
    followups: [
      'In opposite-side castling, speed is everything — launch your wing pawns at the enemy king before theirs reach yours.',
      'Keep your own king shelter tight while opening lines toward the opponent\'s castled side.'
    ]
  },
  endgameKingActivity: {
    headlines: [
      'Active endgame king! {san} marches the king toward the center to join the fight.',
      '{san} activates the king on {to} — in the endgame, the king is a frontline piece.',
      'Strong endgame technique: {san} steps the king forward to control key squares.'
    ],
    followups: [
      'In low-material endgames, an active king is often worth an extra minor piece.',
      'Keep using your king to shoulder away the enemy king and escort your pawns up the board.'
    ]
  },
  openingFriedLiver: {
    headlines: [
      'Sharp knight raid! {san} launches the Two Knights / Fried Liver pressure straight at f7.',
      '{san} aims directly at the vulnerable f7 square — classic attacking opening play.'
    ],
    followups: [
      'Black has to answer carefully with d5; stay alert for tactical complications around f7 and c7.',
      'Keep your pieces aimed at the king before Black can finish development and castle.'
    ]
  },
  openingScholarsThreat: {
    headlines: [
      '{san} brings the queen out early to eye f7 and e5 — sharp, aggressive opening play.',
      'Early queen sortie with {san}, immediately testing whether your opponent knows the defense.'
    ],
    followups: [
      'Early queen attacks can score quick points, just be ready to retreat cleanly if the opponent develops with tempo against your queen.',
      'Watch out for developing moves that hit your queen — make sure you do not fall behind in piece development.'
    ]
  },
  openingEnglund: {
    headlines: [
      '{san} follows the tricky Englund Gambit lines — tactical fireworks right from move one.',
      'Classic Englund Gambit setup with {san}, trading a pawn for rapid activity and traps.'
    ],
    followups: [
      'In gambit openings, concrete calculation matters most — keep creating threats before White consolidates the extra pawn.',
      'Double-check every tactic around b2 and e5; small slips swing Englund positions fast.'
    ]
  },
  hungMovedPiece: {
    headlines: [
      '{san} drops the {piece} on {to} — it can simply be captured for free.',
      'Ouch! {san} puts the {piece} onto an attacked square with not enough protection.',
      '{san} hangs the {piece} on {to}, giving away material right away.'
    ],
    followups: [
      'Always do a quick blunder check on the destination square — {best} kept your {piece} safe.',
      'After {reply}, your {piece} vanishes without compensation; {best} avoided the loss.'
    ]
  },
  hungOtherPiece: {
    headlines: [
      '{san} leaves your {hungPiece} on {hungSquare} undefended and ripe for capture.',
      'Watch out — {san} forgets about the loose {hungPiece} on {hungSquare}.',
      '{san} lets your {hungPiece} on {hungSquare} hang while attending to another part of the board.'
    ],
    followups: [
      'Scan all attacked pieces before moving elsewhere — {best} protected or rescued your material.',
      'Loose pieces drop off! {best} kept everything defended and stayed solid.'
    ]
  },
  wonFreePiece: {
    headlines: [
      '{san} snaps up the undefended {captured} cleanly!',
      'Alert capture — {san} punishes the loose {captured} and pockets free material.',
      '{san} picks off the hanging {captured} without giving anything back.'
    ],
    followups: [
      'When you are up material, trade pieces smoothly and keep your king tucked away.',
      'Clean tactical awareness — now consolidate the extra material and deny counterplay.'
    ]
  },
  missedFreePiece: {
    headlines: [
      '{san} walks right past a free {captured} — {best} won it on the spot.',
      'You missed a hanging {captured}! {best} would have scooped it up cleanly.',
      '{san} spares the loose {captured} when {best} grabbed decisive material.'
    ],
    followups: [
      'Check every capture each turn: {best} took the undefended {captured} with zero strings attached.',
      'Spotting undefended pieces is the fastest way to climb — {best} immediately put you ahead.'
    ]
  },
  promotion: {
    headlines: [
      '{san} crowns a fresh {promoted} and transforms the endgame!',
      'Touchdown — {san} promotes to a {promoted} with overwhelming force.',
      '{san} marches all the way home to bring a new {promoted} onto the board.'
    ],
    followups: [
      'With a brand-new {promoted} in play, keep checks and mating threats front and center.',
      'Convert patiently — avoid stalemate traps and use your extra firepower cleanly.'
    ]
  },
  castling: {
    headlines: [
      '{san} tucks the king safely away and brings the rook into the fight.',
      'Smart development: {san} secures the king and connects the rooks.',
      '{san} prioritizes king safety while activating the rook toward the center.'
    ],
    followups: [
      'With the king sheltered, you are ready to contest the center and open files.',
      'Your rooks are linked now — look for an open or half-open file to claim next.'
    ]
  },
  rookSeventh: {
    headlines: [
      '{san} invades the 7th rank, putting immediate pressure on the opponent\'s pawns and king.',
      'Active rook play! {san} plants a rook deep in enemy territory on the 7th.',
      '{san} breaks onto the 7th rank where rooks do their biggest damage.'
    ],
    followups: [
      'A rook on the 7th ties down defenders and cuts off the enemy king — look to double up or harvest pawns.',
      'Keep that rook active; passive defense against a 7th-rank pig is miserable to play.'
    ]
  },
  passedPawn: {
    headlines: [
      '{san} pushes the passed pawn forward — every step makes it harder to stop.',
      'Passed pawns must be pushed! {san} advances a dangerous trump toward promotion.',
      '{san} marches the passer up the board, forcing the opponent\'s pieces onto defense.'
    ],
    followups: [
      'Support the pawn from behind with your rooks and pieces to tie down the enemy army.',
      'Even if it does not queen right away, this passer acts as a powerful decoy.'
    ]
  },
  book: {
    headlines: [
      '{san} follows main-line theory in {opening}.',
      'Right out of the book: {san} keeps you on well-charted ground in {opening}.',
      '{san} is classic {opening} theory, fighting naturally for space and development.'
    ],
    genericHeadlines: [
      '{san} is a solid book move, developing smoothly in the opening.',
      'Right on theory — {san} follows well-tested opening principles.',
      '{san} stays right inside standard opening theory.'
    ],
    followups: [
      'Keep developing your minor pieces and aim to castle before launching side attacks.',
      'Good opening discipline — finish development and connect your rooks.',
      'You are getting an easy, playable middlegame out of the opening.'
    ]
  },
  onlyMove: {
    headlines: [
      '{san} is the only move that keeps you alive here — sharp survival!',
      'Clutch find! {san} was the sole move holding the position together.',
      '{san} threads the needle — every alternative ran into trouble.'
    ],
    followups: [
      'Great composure under pressure; finding the one saving resource keeps the game in balance.',
      'You sidestepped every trap on the board — now look to stabilize and turn the tables.'
    ]
  },
  forced: {
    headlines: [
      '{san} was your only legal move.'
    ],
    followups: [
      "Forced moves don't affect accuracy, Game Rating, or Game Quality."
    ]
  },
  great: {
    headlines: [
      'Great find! {san} is the one standout move that seizes the initiative.',
      '{san} is a great move — you spotted the sharpest continuation in a critical spot.',
      'Strong calculation: {san} finds the key idea that sets real problems for your opponent.'
    ],
    followups: [
      'Moves like this swing games — keep following the forcing energy you just created.',
      'You found the exact resource the position demanded while other moves let the edge fade.'
    ]
  },
  best: {
    headlines: [
      '{san} is the engine\'s top choice, improving your position with precision.',
      'Spot on — {san} finds the strongest move on the board.',
      '{san} hits the mark, keeping maximum pressure and coordination.',
      'Accurate play: {san} is the best move available here.'
    ],
    captureHeadlines: [
      '{san} is the cleanest capture, keeping your pieces coordinated and active.',
      'Exact calculation — {san} wins the exchange of ideas on {to} at the right moment.'
    ],
    checkHeadlines: [
      '{san} throws in a crisp check, seizing the tempo as the best move.',
      'Strong forcing move — {san} checks the king and keeps the initiative in your hands.'
    ],
    developHeadlines: [
      '{san} brings the {piece} into the action on an ideal square — top engine choice.',
      'Harmonious development: {san} activates your {piece} right where it belongs.'
    ],
    centerHeadlines: [
      '{san} stakes a firm claim in the center — the exact move the engine likes best.',
      'Strong central control: {san} grabs key squares and opens lines for your pieces.'
    ],
    followups: [
      'Keep building on this harmony — your pieces are working well together.',
      'Accurate technique; you are not giving your opponent any easy targets.',
      'Clean positional instincts — every piece is pulling in the same direction.'
    ]
  },
  excellent: {
    headlines: [
      '{san} is an excellent move that keeps your position healthy and active.',
      'Very solid — {san} stays right near the top engine line.',
      '{san} is an excellent choice, maintaining control without unnecessary risk.',
      'Well played: {san} keeps the pressure on and improves your setup.'
    ],
    followups: [
      'Consistent, accurate moves like this wear opponents down over a full game.',
      'Almost indistinguishable from the engine\'s #1 pick ({best}) — very reliable play.',
      'Clean, practical chess — you keep all your trumps intact.'
    ]
  },
  good: {
    headlines: [
      '{san} is a playable move that keeps the game moving in a reasonable direction.',
      '{san} gets the job done, though {best} offered a touch more punch.',
      'Sensible choice — {san} stays solid even if {best} was slightly more ambitious.',
      'Practical move: {san} holds things together while {best} pushed slightly harder.'
    ],
    followups: [
      'No harm done here; if you want to squeeze more out of positions like this, compare {san} with {best}.',
      'Reasonable and steady — {best} just kept a bit more flexibility for the next few turns.',
      'Totally playable — look at {best} if you want to see a more active alternative.'
    ]
  },
  inaccuracy: {
    headlines: [
      '{san} is a slight slip — it lets some of your edge drift away.',
      '{san} is a little passive here; {best} kept much stronger pressure.',
      'Small inaccuracy: {san} gives the opponent breathing room that {best} denied.'
    ],
    followups: [
      'Not a disaster, just a missed chance to tighten the screws — {best} was more active.',
      'Look at how {best} kept your pieces aimed at the key squares instead.'
    ]
  },
  mistake: {
    headlines: [
      '{san} is a costly mistake that hands real counterplay to your opponent.',
      'Momentum shift — {san} drops control where {best} kept you comfortably on track.',
      '{san} runs into trouble; the position needed {best} to stay balanced.'
    ],
    followups: [
      'After {san}, the opponent can turn the tables{replyNote} — {best} held everything together.',
      'This is a great moment to retry: play {best} to see how much safer your position stays.'
    ]
  },
  miss: {
    headlines: [
      '{san} misses a golden opportunity — {best} would have put you firmly in the driver\'s seat.',
      'Big chance missed! {best} delivered a decisive blow that {san} passed up.',
      '{san} lets a winning shot go by when {best} cracked the position open.'
    ],
    followups: [
      'Pause whenever the opponent\'s pieces look loose — {best} cashed in immediately.',
      'Retry this position and try {best} to feel how quickly the attack takes over.'
    ]
  },
  blunder: {
    headlines: [
      '{san} is a serious blunder that turns the evaluation sharply against you.',
      'Tough break — {san} gives away a decisive advantage in one move.',
      '{san} collapses a playable position where {best} kept you right in the fight.'
    ],
    followups: [
      'Slow down on critical turns and run a quick check for threats{replyNote} — {best} saved the day.',
      'Hit "Retry this move" and look for {best} to build the habit of spotting the safer defense.'
    ]
  },
  smotheredMate: {
    headlines: [
      'Smothered checkmate! {san} traps the enemy king inside a cage of its own pieces.',
      'Picture-perfect smothered mate — {san} ends the game with the knight while the king is completely boxed in!',
      '{san} delivers a classic smothered mate on {kingSquare}!'
    ],
    followups: [
      'Few finishes in chess are sweeter than a smothered mate — the opponent\'s own defenders seal every escape square.',
      'Textbook knight geometry: when the king is surrounded by its own pieces, a single knight check ends the game.'
    ]
  },
  arabianMate: {
    headlines: [
      'Arabian checkmate! {san} teams up with the knight on {knightSquare} to mate the cornered king.',
      'Classic Arabian mate — {san} seals the corner while the knight on {knightSquare} guards the rook and escape square!'
    ],
    followups: [
      'Rook plus knight against a cornered king is one of the oldest mating patterns in chess — executed to perfection.',
      'Notice how the knight covers both the rook and the only diagonal flight square.'
    ]
  },
  hookMate: {
    headlines: [
      'Hook checkmate! {san} lands next to the king, backed up by the pawn-protected knight on {knightSquare}.',
      'Textbook hook mate — {san} completes the rook, knight, and pawn checkmate!'
    ],
    followups: [
      'The rook, knight, and pawn lock together into an unbreakable chain around the king.',
      'Recognizing classic mating patterns like the hook mate lets you spot forced finishes several moves early.'
    ]
  },
  queenSupportMate: {
    headlines: [
      'Checkmate! {san} delivers the kiss of death right beside the king, protected by your {supporter}.',
      'Clean mating finish — {san} steps right up to the king with full backup from your {supporter}.'
    ],
    followups: [
      'A protected queen right next to the enemy king takes away every flight square at once.',
      'Simple, clinical coordination — bringing one helper piece was all the queen needed to finish the game.'
    ]
  },
  capturingDefender: {
    headlines: [
      'Removing the defender! {san} eliminates the {removedDefender}, leaving the {exposedTarget} exposed.',
      'Sharp tactic — {san} chops down the {removedDefender} so the {exposedTarget} loses its protection!',
      '{san} undermines the defense by taking the {removedDefender} and hanging the {exposedTarget}.'
    ],
    followups: [
      'Whenever an enemy piece is guarded by just one defender, look to remove that defender first.',
      'Now that the {removedDefender} is gone, the {exposedTarget} is ripe for the taking.'
    ]
  },
  deflection: {
    headlines: [
      'Deflection! {san} drags the {defender} away from guarding the {guarded}.',
      'Clever deflection — {san} forces the {defender} to choose between its post and the {guarded}!',
      '{san} nudges the {defender} off duty, leaving the {guarded} vulnerable.'
    ],
    followups: [
      'A piece cannot stand on two squares at once — deflecting the {defender} cracks the whole defense open.',
      'Once the {defender} leaves its post, cash in cleanly on the {guarded}.'
    ]
  },
  attraction: {
    headlines: [
      'Decoy sacrifice! {san} lures the enemy {luredPiece} onto {lureSquare}.',
      'Attraction tactic — {san} offers the {sacrificed} to drag the {luredPiece} onto an exposed square!',
      'Bold decoy: {san} pulls the {luredPiece} straight onto {lureSquare} where your follow-up hits hard.'
    ],
    followups: [
      'Drawing a high-value piece like the {luredPiece} onto a vulnerable square sets up decisive forcing follow-ups.',
      'Accepting the {sacrificed} walks straight into your tactical web — keep the forcing moves coming.'
    ]
  },
  overloading: {
    headlines: [
      'Overloading! {san} asks the {defender} to guard both the {dutyA} and the {dutyB} at the same time.',
      'Too many jobs for one piece — {san} overloads the {defender} between the {dutyA} and {dutyB}!',
      'Crisp tactical squeeze: {san} stretches the {defender} past its breaking point.'
    ],
    followups: [
      'One defender cannot hold two attacked targets — whichever one it saves, the other collapses.',
      'Spotting overworked defenders is one of the highest-impact tactical habits in chess.'
    ]
  },
  interference: {
    headlines: [
      'Interference! {san} steps onto {square}, cutting off the {blockedSlider} from defending the {cutOffPiece}.',
      'Brilliant geometry — {san} blocks the {blockedSlider}\'s line and strands the {cutOffPiece}!',
      '{san} jams the defensive lane between the {blockedSlider} and the {cutOffPiece}.'
    ],
    followups: [
      'Interrupting a slider\'s line turns a protected piece into a loose target in a single move.',
      'With the {blockedSlider} shut out, your opponent cannot coordinate a clean defense.'
    ]
  },
  xrayAttack: {
    headlines: [
      'X-ray vision! {san} pressures the {target} right through the {through}.',
      'Subtle X-ray tactic — {san} lines up behind the {through} to control the {target}.',
      '{san} deploys an X-ray along the line through the {through} toward the {target}.'
    ],
    followups: [
      'Long-range pieces still exert real force through an intervening piece — any exchange opens the line immediately.',
      'Keep that X-ray alignment intact; it secretly decides every trade on that line.'
    ]
  },
  trappedPiece: {
    headlines: [
      'Trapped piece! {san} seals off every safe retreat for the {trapped}.',
      'Nowhere to run — {san} boxes in the {trapped} with zero safe escape squares!',
      'Clean squeeze: {san} springs the trap on the {trapped}.'
    ],
    followups: [
      'Before moving forward, your opponent\'s {trapped} ran out of breathing room — collect it cleanly on the next turn.',
      'Trapping an enemy piece without a wild sacrifice is one of the cleanest ways to win material.'
    ]
  },
  intermezzo: {
    headlines: [
      'Sharp intermezzo! Instead of blindly recapturing on {recaptureSquare}, {san} throws in a forcing in-between move.',
      'Zwischenzug! {san} slips in a crucial tempo before dealing with {recaptureSquare}.',
      'High-level instinct — {san} plays the in-between shot first instead of an automatic recapture.'
    ],
    followups: [
      'Always ask if you have a stronger check or threat before recapturing — an intermezzo often wins a clean tempo or piece.',
      'Breaking the habit of automatic recaptures unlocks tactics like {san}.'
    ]
  },
  desperado: {
    headlines: [
      'Smart desperado! Since your {piece} was already doomed, {san} grabs the {captured} on the way out.',
      'Making the best of a trap — {san} sells the attacked {piece} for the {captured} on {to}!'
    ],
    followups: [
      'When a piece cannot be saved, never give it up for free — grab as much material or damage as you can before it falls.',
      'Turning a lost piece into a desperado capture minimizes the damage and keeps you in the fight.'
    ]
  },
  clearance: {
    headlines: [
      'Clearance move! {san} vacates {vacatedSquare} so {incomingMove} can storm in next.',
      'Clever square clearance — {san} steps off {vacatedSquare} to open the runway for your attack.'
    ],
    followups: [
      'Sometimes the strongest move is simply getting out of your own pieces\' way so a heavier threat can land on {vacatedSquare}.',
      'Look how freeing {vacatedSquare} unlocks the exact follow-up your position needed.'
    ]
  },
  greekGift: {
    headlines: [
      'The Greek Gift sacrifice! {san} rips open the castled king on {square}!',
      'Classic Bxh7+/Bxh2+ storm — {san} tears away the king\'s pawn shelter for a raging attack!'
    ],
    followups: [
      'Follow through with knight checks and queen entry — the exposed king will struggle to find shelter.',
      'When the enemy king lacks an f6/f3 knight defender, the Greek Gift is one of chess\'s deadliest attacking weapons.'
    ]
  },
  exchangeSacrifice: {
    headlines: [
      'Positional exchange sacrifice! {san} gives up the rook for the {captured} on {square} for lasting domination.',
      'Bold exchange sac — {san} trades rook for {captured} to seize key squares and initiative.'
    ],
    followups: [
      'Material counts are not everything — here the dark/light squares and active pieces outweigh the extra exchange.',
      'Keep your minor pieces and pawns rolling forward so the opponent\'s rooks never find open files.'
    ]
  },
  underpromotion: {
    headlines: [
      'Stylish underpromotion! {san} promotes to a {promoted} instead of a queen for exact tactical reasons.',
      'Precision endgame craft — {san} chooses a {promoted} on {square}!'
    ],
    followups: [
      'Underpromoting avoids stalemate or lands an immediate check/fork that a queen could not deliver.',
      'Spotting when a {promoted} beats a queen is genuine chess mastery.'
    ]
  },
  enPassant: {
    headlines: [
      '{san} captures en passant, opening the file and catching the pawn in passing!',
      'Crisp en passant capture with {san}, reshaping the pawn structure right away.'
    ],
    followups: [
      'Remember en passant is only legal on the very next turn — good alertness using it here.',
      'Look at the newly opened file and diagonal left behind by {san}.'
    ]
  },
  missedSkewer: {
    headlines: [
      '{san} misses a clean skewer — {best} would have driven the {front} aside to win the {behind}.',
      'Skewer missed! {best} lined up the {front} and the {behind} on the same ray.'
    ],
    followups: [
      'Scan ranks, files, and diagonals for aligned high-value pieces — {best} won material immediately.',
      'Retry this position and try {best} to see how the skewer breaks through.'
    ]
  },
  missedPin: {
    headlines: [
      '{san} passes up a strong pin — {best} would have tied down the {pinned} to the {shielded}.',
      'Pin missed! {best} locked the {pinned} in front of the {shielded}.'
    ],
    followups: [
      'Pins freeze enemy defenders in place — {best} created immediate tactical pressure.',
      'Retry this position with {best} to feel how awkwardly tied up the {pinned} becomes.'
    ]
  },
  missedDiscovered: {
    headlines: [
      '{san} misses a sharp discovered attack — {best} opened the {slider} straight onto the {target}!',
      'Hidden tactic missed! {best} unleashed the {slider} on {sliderSquare} against the {target}.'
    ],
    followups: [
      'Always check what sits behind your moving piece — {best} revealed a devastating second threat.',
      'Play {best} on retry to see how the discovered line wins material or tempo.'
    ]
  },
  missedRemovingDefender: {
    headlines: [
      '{san} misses a removing-the-defender tactic — {best} eliminated the {removedDefender} and won the {exposedTarget}!',
      'Tactic missed! {best} chopped off the {removedDefender}, leaving the {exposedTarget} undefended.'
    ],
    followups: [
      'When an enemy piece looks defended, check whether you can capture its defender first — {best} did exactly that.',
      'Retry with {best} to practice undermining key defenders cleanly.'
    ]
  },
  missedBackRank: {
    headlines: [
      '{san} misses a crushing back-rank blow — {best} invaded the {rank} rank against the trapped king!',
      'Back-rank shot missed! {best} punished the boxed-in king on the {rank} rank.'
    ],
    followups: [
      'Whenever the enemy king has no escape square behind its pawns, check every back-rank invasion first.',
      'Try {best} on retry to see how immediately the back rank collapses.'
    ]
  },
  allowedSkewer: {
    headlines: [
      '{san} walks into a skewer — {reply} drives your {front} away and picks off the {behind}!',
      'Watch the alignment: {san} allows {reply} to skewer your {front} through to the {behind}.'
    ],
    followups: [
      'Avoid lining up your king, queen, and rooks on open ranks or diagonals — {best} kept them safe.',
      'After {reply}, the {front} must step aside and drop the {behind}; {best} avoided the skewer.'
    ]
  },
  allowedPin: {
    headlines: [
      '{san} steps into a nasty pin — {reply} freezes your {pinned} in front of your {shielded}!',
      'Careful: {san} lets {reply} pin your {pinned} to the {shielded}.'
    ],
    followups: [
      'Check open lines toward your king and queen before moving — {best} kept your pieces free.',
      'Once {reply} pins your {pinned}, defending becomes awkward; {best} sidestepped it cleanly.'
    ]
  },
  allowedDiscovered: {
    headlines: [
      '{san} allows a dangerous discovered attack — {reply} uncovers the {slider} on your {target}!',
      'Watch the X-ray line: {san} walks into {reply}, unleashing the {slider} against your {target}.'
    ],
    followups: [
      'Whenever an enemy slider lines up with your king or queen through another piece, stay alert — {best} broke the alignment.',
      '{best} stepped out of the discovered attack line before {reply} could strike.'
    ]
  },
  allowedBackRank: {
    headlines: [
      '{san} leaves your back rank wide open — {reply} invades the {rank} rank against your trapped king!',
      'Back-rank danger! {san} allows {reply} to crash onto the {rank} rank.'
    ],
    followups: [
      'Make luft or keep a heavy defender on the back rank — {best} kept your king safe.',
      'Check back-rank checks before leaving the {rank} rank unguarded; {best} prevented {reply}.'
    ]
  },
  // ---------------------------------------------------------------------------
  // Position-Evaluator Driven Strategic, Structural, Opening & Endgame Buckets
  // ---------------------------------------------------------------------------
  bishopPairGained: {
    headlines: [
      '{san} secures the bishop pair, giving you long-term control over both square colors.',
      'Smart trade! {san} leaves you with the bishop pair in the middlegame ahead.',
      '{san} claims the bishop pair — your two bishops can sweep across both diagonals.'
    ],
    followups: [
      'With the bishop pair on your side, look for pawn breaks that open the center and let both bishops breathe.',
      'Keep your pawns flexible and avoid trading off one of your bishops without concrete compensation.'
    ]
  },
  bishopPairLost: {
    headlines: [
      '{san} surrenders the bishop pair without enough compensation.',
      'Positional concession: {san} gives up the bishop pair when {best} kept more control.',
      '{san} lets go of the bishop pair, handing your opponent easier diagonal play.'
    ],
    followups: [
      'In open positions the bishop pair grows stronger over time — {best} held onto your long-term edge.',
      'If you trade a bishop for a knight, make sure the position stays closed or you win real tactical value.'
    ]
  },
  knightOutpost: {
    headlines: [
      'Dream outpost! {san} plants the knight on {outpostSquare}, where no enemy pawn can kick it away.',
      '{san} anchors a dominant knight outpost on {outpostSquare}.',
      'Textbook positional play: {san} claims the protected {outpostSquare} outpost for your knight!'
    ],
    followups: [
      'A pawn-supported knight on {outpostSquare} acts like a permanent wedge — coordinate your heavy pieces behind it.',
      'Notice how enemy pawns can never chase that knight off {outpostSquare}; it controls critical squares in their camp.'
    ]
  },
  knightOnRim: {
    headlines: [
      '{san} pushes the knight to the rim on {to}, reducing its influence over the center.',
      'Awkward placement: {san} sidelines the knight on {to} where {best} kept it much more active.',
      '{san} strands the knight near the edge of the board, costing valuable central control.'
    ],
    followups: [
      'Knights lose half their reach on the edge files — {best} kept your pieces fighting for central squares.',
      'Whenever you look at an edge jump like {san}, compare it with a centralizing option like {best}.'
    ]
  },
  rookOpenFile: {
    headlines: [
      '{san} claims the open {file}-file, putting your rook on the most active highway available.',
      'Strong rook placement: {san} grabs the open {file}-file with full vertical scope.',
      '{san} slides the rook onto the open {file}-file to pressure the opponent\'s camp.'
    ],
    followups: [
      'Rooks belong on open files — next look to double up or invade the 7th rank.',
      'Controlling the {file}-file gives you lasting initiative and forces your opponent onto passive defense.'
    ]
  },
  rookHalfOpenFile: {
    headlines: [
      '{san} places the rook on the half-open {file}-file to aim directly down at enemy targets.',
      'Active rook move: {san} takes aim along the half-open {file}-file.',
      '{san} shifts the rook to the {file}-file, building steady pressure against your opponent\'s pawn structure.'
    ],
    followups: [
      'Half-open files turn backward and isolated pawns into real targets — keep piling up pressure.',
      'Combine this rook lift with piece pressure so your opponent struggles to hold the {file}-file.'
    ]
  },
  connectedRooks: {
    headlines: [
      '{san} finishes development and connects your rooks cleanly!',
      'Coordinated setup: {san} links both rooks so they protect each other and share open files.',
      '{san} unites the rooks — your army is fully mobilized and ready for middlegame action.'
    ],
    followups: [
      'Connected rooks mean you have finished basic development; now steer both rooks toward the central open files.',
      'When your rooks back each other up, back-rank tactics against your king become much harder to pull off.'
    ]
  },
  fianchetto: {
    headlines: [
      '{san} fianchettoes the bishop to {to}, controlling the long diagonal with precision.',
      'Harmonious development: {san} places the bishop on {to} to guard the king and pressure the center.',
      '{san} tucks the bishop onto the long diagonal at {to}.'
    ],
    followups: [
      'A fianchettoed bishop hits all the way across the board — avoid blocking it with your own pawns unnecessarily.',
      'Keep an eye on trades along this color complex so your king stays well protected.'
    ]
  },
  createsPassedPawn: {
    headlines: [
      '{san} creates a dangerous passed pawn on {passerSquare}!',
      'Big strategic breakthrough: {san} establishes an unblocked passed pawn on {passerSquare}.',
      '{san} sets a passed pawn loose on {passerSquare} — your opponent now has a permanent headache.'
    ],
    followups: [
      'No enemy pawns can block or capture the {passerSquare} pawn head-on — support it with your pieces and keep it rolling.',
      'A passed pawn forces enemy pieces into passive blockading duties, freeing your army to attack elsewhere.'
    ]
  },
  connectedPassedPawns: {
    headlines: [
      '{san} powers up connected passed pawns ({pairA} and {pairB}) — an unstoppable duo when supported!',
      'Connected passers! {san} keeps the {pairA} and {pairB} passed pawns working side by side.',
      '{san} strengthens your pair of connected passed pawns on {pairA} and {pairB}.'
    ],
    followups: [
      'Side-by-side passed pawns protect each other as they advance, making them far tougher to blockade.',
      'Push them carefully together and avoid letting the enemy king step in between.'
    ]
  },
  rookBehindPasser: {
    headlines: [
      'Textbook rook placement! {san} places the rook behind the passed pawn on {passerSquare}.',
      '{san} follows Tarrasch\'s rule, positioning the rook right behind the {passerSquare} passer.',
      'Smart endgame technique: {san} lines up behind the {passerSquare} passed pawn along the {file}-file.'
    ],
    followups: [
      'Behind your own passed pawn, the rook grows stronger with every step forward; behind an enemy passer, it halts progress cleanly.',
      'Classic endgame geometry — that rook stays active from start to finish.'
    ]
  },
  doublesOwnPawns: {
    headlines: [
      '{san} doubles your pawns on the {file}-file, creating a structural target.',
      'Structural slip: {san} leaves you with doubled pawns on the {file}-file when {best} kept things healthier.',
      '{san} compromises your pawn structure with doubled pawns on the {file}-file.'
    ],
    followups: [
      'Doubled pawns are harder to defend and leave weak squares beside them — {best} kept your pawn chain solid.',
      'Watch out for enemy pieces blockading the front pawn and attacking the rear one along the {file}-file.'
    ]
  },
  repairsDoubledPawns: {
    headlines: [
      '{san} straightens out your pawn structure, resolving the doubled pawns on the {file}-file.',
      'Clean structural repair! {san} undoubles your {file}-file pawns and smooths out your position.',
      '{san} improves your pawn skeleton by clearing the doubled pawns on the {file}-file.'
    ],
    followups: [
      'Healthy pawn islands are much easier to defend in the endgame — great positional housekeeping.',
      'With cleaner structure, your pieces now have fewer weak pawns to babysit.'
    ]
  },
  isolatesOwnPawn: {
    headlines: [
      '{san} leaves you with an isolated pawn on the {file}-file that will need piece protection.',
      'Careful with structure: {san} creates an isolated {file}-file pawn where {best} kept neighbors connected.',
      '{san} strands a pawn on the {file}-file with no friendly pawns beside it.'
    ],
    followups: [
      'An isolated pawn can never be defended by another pawn — {best} avoided handing your opponent a lasting target.',
      'If you play with an isolated pawn, compensate with active pieces and avoid passive trades.'
    ]
  },
  targetsWeakPawn: {
    headlines: [
      '{san} locks onto your opponent\'s {weakKind} pawn on {weakSquare}!',
      'Targeted pressure: {san} directly attacks the vulnerable {weakKind} pawn on {weakSquare}.',
      '{san} goes straight after the structural weakness — the {weakKind} pawn on {weakSquare}.'
    ],
    followups: [
      'Forcing enemy pieces to stay tied down defending weak pawns gives you a free hand everywhere else.',
      'Keep adding pressure to {weakSquare} before the opponent finds a way to trade or push it clear.'
    ]
  },
  damagesKingShield: {
    headlines: [
      '{san} weakens the pawn shield in front of your castled king.',
      'Risky push: {san} cracks open your king\'s protective pawns when {best} kept the shelter tight.',
      '{san} pokes a hole in your own kingside shelter without enough concrete payoff.'
    ],
    followups: [
      'Every pawn push near your castled king creates permanent weak squares — {best} kept your king safely tucked away.',
      'Think twice before advancing your shield pawns when enemy heavy pieces are still active.'
    ]
  },
  kingLuft: {
    headlines: [
      'Smart luft! {san} carves out breathing room for your king so back-rank mates are off the table.',
      '{san} creates a safe escape square for your castled king — great prophylactic discipline.',
      'Practical safety move: {san} gives the king crucial air on the back rank.'
    ],
    followups: [
      'Eliminating back-rank vulnerability lets your rooks roam freely down open files without babysitting duty.',
      'One calm pawn nudge like {san} prevents countless tactical accidents later in the game.'
    ]
  },
  centralizesPiece: {
    headlines: [
      '{san} centralizes the {piece} on {to}, radiating pressure in every direction.',
      'Strong positional move: {san} lifts the {piece} straight into the heart of the board.',
      '{san} claims prime central real estate on {to} with your {piece}.'
    ],
    followups: [
      'Pieces in the center control more squares and shift to either wing in a single move.',
      'Good harmony — keep centralizing your least active piece before launching a decisive break.'
    ]
  },
  spaceExpansion: {
    headlines: [
      '{san} seizes valuable space and cramps your opponent\'s pieces.',
      'Ambitious pawn push: {san} gains room in the opponent\'s half and restricts their maneuvering.',
      '{san} expands your footprint across the center, giving your pieces more room to breathe.'
    ],
    followups: [
      'Extra space makes it easy to swing pieces from flank to flank while the opponent trips over their own lines.',
      'Back up the advanced pawn firmly so it stays a strength rather than a target.'
    ]
  },
  mobilityBoost: {
    headlines: [
      '{san} dramatically boosts your piece activity and opens new attacking lanes.',
      'Active choice: {san} unlocks fresh diagonals and squares across the board.',
      '{san} maximizes your coordination, freeing your pieces to work together smoothly.'
    ],
    followups: [
      'High piece activity creates tactics naturally — stay alert for forcing shots as your pieces come alive.',
      'Keep improving your least active piece to compound this initiative.'
    ]
  },
  passiveRetreat: {
    headlines: [
      '{san} retreats the {piece} back to {to}, handing over active squares unnecessarily.',
      'Too passive: {san} pulls the {piece} back to the rear rank when {best} kept it fighting.',
      '{san} gives up space and activity — {best} kept your pieces far more energetic.'
    ],
    followups: [
      'Avoid retreating to the back rank unless forced; {best} maintained much better coordination.',
      'Active defense almost always beats passive crouching — look for moves that keep your pieces engaged.'
    ]
  },
  earlyQueenWarning: {
    headlines: [
      '{san} brings the queen out before your minor pieces are developed, inviting tempo attacks.',
      'Too early for the queen: {san} steps out while your knights and bishops wait on the back rank.',
      '{san} risks falling behind in development — {best} brought a developing piece into play instead.'
    ],
    followups: [
      'Develop knights and bishops before launching the queen so your opponent cannot chase it with tempo; {best} was cleaner.',
      'Early queen outings often surrender the initiative once the opponent develops while attacking your queen.'
    ]
  },
  openingDevelopment: {
    headlines: [
      '{san} develops the {piece} actively and speeds up your opening mobilization.',
      'Textbook opening play: {san} gets another piece off the back rank toward the center.',
      '{san} brings the {piece} into the game smoothly, keeping pace in development.'
    ],
    followups: [
      'Keep bringing out your remaining minor pieces and look to castle soon.',
      'Fast, harmonious development lays the foundation for every strong middlegame attack.'
    ]
  },
  openingRepeatMove: {
    headlines: [
      '{san} moves the same {piece} again before finishing development — {best} got a fresh piece out.',
      'Opening tempo slip: {san} neglects your undeveloped pieces while moving the {piece} twice.',
      '{san} spends an extra move with the {piece} early on when {best} accelerated development.'
    ],
    followups: [
      'In the opening, try to move each minor piece once before moving it a second time — {best} stayed ahead in development.',
      'Every wasted tempo in the opening gives your opponent a head start toward the center and castling.'
    ]
  },
  kingStuckCenter: {
    headlines: [
      '{san} delays castling while central files are open, leaving your king exposed.',
      'King safety warning: {san} keeps the king uncastled in a wide-open center where {best} was safer.',
      '{san} misses a chance to safeguard the king — central lines are already dangerously open.'
    ],
    followups: [
      'Get your king tucked away before chasing wing plans; {best} addressed king safety immediately.',
      'An uncastled king on an open file invites crushing checks and sacrifices.'
    ]
  },
  centralBreak: {
    headlines: [
      'Timely central break! {san} cracks open the center to unleash your pieces.',
      '{san} strikes at the heart of the board with a sharp pawn break.',
      'Active middlegame plan: {san} challenges the center and opens fresh lines.'
    ],
    followups: [
      'Well-timed pawn breaks activate bishops and rooks right when your pieces are best coordinated.',
      'Recalculate newly opened diagonals and files — tactical chances appear right after a break.'
    ]
  },
  oppositeBishopsEndgame: {
    headlines: [
      '{san} steers into an opposite-colored bishops endgame, where color control decides everything.',
      'Key transition: {san} reaches opposite-colored bishops — blockades and initiative matter most now.',
      '{san} leads into an opposite-colored bishop endgame where drawing chances and attacks both spike.'
    ],
    followups: [
      'In opposite-colored bishop endgames, pawns can be harder to stop when supported by the king; stay focused on color-complex control.',
      'Keep your bishop targeting the enemy pawns while avoiding passive square-locking.'
    ]
  },
  endgameSimplification: {
    headlines: [
      'Clean simplification! {san} trades pieces while ahead to strip away counterplay.',
      'Practical technique: {san} swaps down to turn your extra material into an easier endgame win.',
      '{san} simplifies smartly — every trade brings your material advantage closer to the finish line.'
    ],
    followups: [
      'When ahead in material, trade pieces (not pawns!) whenever it keeps the position calm and clean.',
      'Eliminating active enemy attackers leaves your opponent with zero practical tricks.'
    ]
  },
  endgameKingOpposition: {
    headlines: [
      'Masterful opposition! {san} faces the enemy king squarely to fight for key endgame squares.',
      '{san} claims the opposition — a classic king-and-pawn endgame squeeze.',
      'Sharp endgame technique: {san} steps into opposition, restricting the opponent\'s king.'
    ],
    followups: [
      'With the kings facing off one square apart, whichever side has to blink first gives up critical ground.',
      'Use this king position to shoulder the enemy king aside and escort your pawn forward.'
    ]
  },
  kingSafetyImproved: {
    headlines: [
      '{san} sidesteps the check onto a safer square and keeps the king shielded.',
      'Calm defense: {san} moves the king out of danger and maintains maximum escape room.',
      '{san} stabilizes king safety with a careful king step.'
    ],
    followups: [
      'Good awareness picking the safer flight square — now look to untangle your remaining pieces.',
      'Double-check potential checks along the new rank and diagonal as you regroup.'
    ]
  },
  attackingKingFile: {
    headlines: [
      '{san} swings the {piece} directly onto a file aimed at the enemy king!',
      'Attacking build-up: {san} lines up heavy firepower beside the opposing king.',
      '{san} directs the {piece} straight toward the kingside shelter, ramping up the pressure.'
    ],
    followups: [
      'Heavy pieces lined up near the castled king create mating threats fast — bring one more helper piece into the attack.',
      'Watch for sacrifices that strip away the final defending pawn in front of the king.'
    ]
  },
  pawnStorm: {
    headlines: [
      'Pawn storm! {san} marches forward to batter down the enemy king\'s shelter.',
      '{san} launches an aggressive flank pawn push right at the opponent\'s castled king.',
      'Fast attacking play: {san} sends the {to} pawn charging toward the opposing wing.'
    ],
    followups: [
      'Open lines near the enemy king before their own counterplay arrives — keep the tempo high.',
      'Coordinate your rooks and minor pieces behind the storming pawns to make the breakthrough count.'
    ]
  },
  tradeMistakeBehind: {
    headlines: [
      '{san} trades pieces while down material, making the opponent\'s conversion much easier.',
      'Wrong simplification: {san} swaps off pieces when behind instead of keeping tension with {best}.',
      '{san} helps your opponent simplify an already tough position; {best} kept more fight alive.'
    ],
    followups: [
      'When behind in material, keep pieces on the board to maximize counterplay and tactical chances — {best} kept the game complicated.',
      'Every piece trade while down material increases the weight of the opponent\'s extra pawn or piece.'
    ]
  },
  convertsMaterialEdge: {
    headlines: [
      '{san} converts cleanly, keeping your big material advantage firmly under control.',
      'Composed play: {san} gives your opponent zero counterplay while up decisive material.',
      '{san} maintains total discipline and keeps the winning edge rock solid.'
    ],
    followups: [
      'When you are well ahead, keep pieces coordinated, deny checks, and avoid giving away cheap tactics.',
      'Steady moves like {san} turn a winning position into an effortless full point.'
    ]
  },
  prophylaxis: {
    headlines: [
      'Prophylactic gem! {san} shuts down the opponent\'s checks and threats before they even happen.',
      'Grandmaster instinct: {san} anticipates danger and calmly neutralizes your opponent\'s counterplay.',
      '{san} plays a subtle, preventive stroke that takes the sting out of the opponent\'s attack.'
    ],
    followups: [
      'Stopping your opponent\'s idea before chasing your own makes winning far safer and smoother.',
      'Ask what your opponent wanted next — {san} took that weapon right out of their hands.'
    ]
  },
  missedPassedPawn: {
    headlines: [
      '{san} misses a chance to create a passed pawn with {best}!',
      'Strategic miss: {best} established a dangerous passed pawn on {passerSquare} instead of {san}.',
      '{san} lets a big endgame trump slip — {best} created a passed pawn immediately.'
    ],
    followups: [
      'Look for pawn breaks that clear the path to promotion: {best} would have forced your opponent onto the defensive.',
      'In tight positions, creating a passed pawn often outweighs small short-term gains.'
    ]
  },
  allowsPassedPawn: {
    headlines: [
      '{san} allows your opponent to create a dangerous passed pawn on {passerSquare}.',
      'Watch the pawn race: {san} gives the opponent a free passer on {passerSquare} where {best} prevented it.',
      '{san} lets an enemy pawn break loose on {passerSquare} — a serious endgame threat.'
    ],
    followups: [
      'Blockading and fighting passed pawns eats up piece activity — {best} kept their pawns contained.',
      'Before trading pawns, always check whether the opponent ends up with an unblocked passed pawn.'
    ]
  },
  allowsOutpost: {
    headlines: [
      '{san} hands your opponent a dream outpost — {reply} lands safely on a protected square!',
      'Positional slip: {san} lets {reply} anchor an enemy knight outpost when {best} kept it out.',
      '{san} surrenders a key square where {reply} can settle in permanently.'
    ],
    followups: [
      'Guard your weak squares carefully before pushing pawns past them — {best} denied that outpost.',
      'An enemy knight parked on an outpost can paralyze your whole position.'
    ]
  },
  stalemateTrap: {
    headlines: [
      'Stalemate blunder! {san} throws away a winning position by leaving the enemy king no legal moves.',
      'Heartbreaker! {san} accidentally delivers stalemate instead of converting with {best}.',
      '{san} lets the win vanish into a stalemate draw — {best} kept the king in play and won.'
    ],
    followups: [
      'When you have overwhelming material, always verify your opponent has at least one legal move if you are not delivering checkmate — {best} avoided stalemate cleanly.',
      'Make sure every quiet move leaves breathing room or gives check directly; {best} kept the win on track.'
    ]
  },
  drawByRepetition: {
    headlines: [
      '{san} claims a draw by threefold repetition.',
      'Threefold repetition after {san} — the game ends in a draw.',
      '{san} repeats the position a third time to seal the draw.'
    ],
    followups: [
      'Review the earlier turning points to see where either side had the best practical chance to push for more.',
      'Holding a repetition draw cleanly against tough resistance is a valuable tournament skill.'
    ]
  },
  drawByStalemate: {
    headlines: [
      '{san} ends the game in a stalemate draw — no legal moves remain.',
      'Stalemate after {san}: the position is drawn with the king not in check.',
      '{san} leaves the opponent with zero legal moves, sealing a stalemate draw.'
    ],
    followups: [
      'When defending a tough endgame, stalemate resources can rescue half a point.',
      'Double-check legal escapes before locking down an opposing king.'
    ]
  },
  drawByInsufficientMaterial: {
    headlines: [
      '{san} leads to a draw by insufficient material.',
      'Insufficient mating material remains after {san} — the game is drawn.',
      '{san} simplifies into a dead draw with not enough pieces left to checkmate.'
    ],
    followups: [
      'With neither side able to force checkmate, the game finishes immediately as a draw.'
    ]
  },
  drawByFiftyMove: {
    headlines: [
      '{san} reaches a draw under the fifty-move rule.',
      'Draw by the fifty-move rule after {san} — no pawn move or capture in fifty moves.',
      '{san} crosses the fifty-move limit without a pawn move or capture, ending the game drawn.'
    ],
    followups: [
      'Long maneuvering endgames require pawn breaks or captures before the move counter runs out.'
    ]
  },
  drawOther: {
    headlines: [
      '{san} brings the game to a draw with balanced play.',
      'Position drawn after {san} — neither side can force a breakthrough.',
      '{san} seals a peaceful finish in a level position.'
    ],
    followups: [
      'Review the earlier turning points to see where either side had the best practical chance to push for more.',
      'Holding a draw cleanly against tough resistance is a valuable tournament skill.'
    ]
  },
  missedTrappedPiece: {
    headlines: [
      '{san} misses the chance to trap the {trapped} with {best}.',
      'You could have trapped the {trapped} by playing {best} instead of {san}.'
    ],
    followups: [
      'Always check when an enemy piece is running short of safe squares — {best} shut the escape routes.'
    ]
  },
  missedDeflection: {
    headlines: [
      '{san} misses a deflection tactic — {best} pulled the {defender} off the {guarded}.',
      'Instead of {san}, {best} deflected the {defender} away from guarding the {guarded}.'
    ],
    followups: [
      'Look for sole defenders carrying heavy duty; chasing them away wins the piece behind them.'
    ]
  },
  missedOverloading: {
    headlines: [
      '{san} misses an overloading idea — {best} stretched the {defender} between {dutyA} and {dutyB}.',
      'Overload missed: {best} piled too much work onto the {defender} instead of {san}.'
    ],
    followups: [
      'When one piece defends two targets at once, adding pressure to both forces something to drop.'
    ]
  },
  missedIntermezzo: {
    headlines: [
      '{san} misses a sharp in-between move — {best} came before recapturing on {recaptureSquare}.',
      'Check for intermezzos first: {best} hit harder than {san} before taking back on {recaptureSquare}.'
    ],
    followups: [
      'Before any automatic recapture, scan checks and big threats to see if a zwischenzug wins tempo.'
    ]
  },
  allowedTrappedPiece: {
    headlines: [
      '{san} lets your {trapped} get trapped after {reply}.',
      'Danger: {san} runs out of squares for your {trapped} once {reply} lands.'
    ],
    followups: [
      'Keep an escape square open for active pieces — {best} avoided getting boxed in.'
    ]
  },
  allowedDeflection: {
    headlines: [
      '{san} allows {reply}, deflecting your {defender} away from the {guarded}.',
      'Tactical slip: after {san}, {reply} chases your {defender} off its duty guarding the {guarded}.'
    ],
    followups: [
      'Check whether your defenders can be knocked off duty — {best} held everything together.'
    ]
  },
  allowedOverloading: {
    headlines: [
      '{san} allows {reply}, overloading your {defender} between {dutyA} and {dutyB}.',
      'Watch out: after {san}, {reply} leaves your {defender} doing double duty.'
    ],
    followups: [
      'Add backup or simplify the threats — {best} kept your pieces coordinated.'
    ]
  },
  givesCheck: {
    headlines: [
      '{san} throws in a crisp check, gaining an important tempo right on cue.',
      'Forcing and accurate: {san} checks the king and keeps full control of the initiative.',
      '{san} hits the king with check while improving your piece coordination.'
    ],
    followups: [
      'Checking moves force an immediate answer and keep the momentum firmly on your side.',
      'Look ahead to see how the forced king step opens new targets for your pieces.'
    ]
  },
  blocksOpenFile: {
    headlines: [
      '{san} plugs the open {file}-file, blunting the enemy {blockedPiece}\'s pressure.',
      'Solid block! {san} shields your camp along the {file}-file against the opponent\'s {blockedPiece}.',
      '{san} slams the door on the {file}-file, neutralizing the {blockedPiece}\'s line.'
    ],
    followups: [
      'Well-placed blockers turn open files from highways into dead ends.',
      'Keep that square supported so the opponent cannot simply push your piece back.'
    ]
  },
  badBishopTrade: {
    headlines: [
      'Smart positional trade! {san} swaps off your cramped bishop for an active enemy piece.',
      '{san} solves the bad-bishop problem cleanly by exchanging it off.',
      'Good judgment: {san} trades away the bishop trapped behind your own pawns.'
    ],
    followups: [
      'Trading a passive bishop locked on the same color as your pawns immediately improves the rest of your army.',
      'Now your remaining pieces have cleaner lanes without tripping over a restricted bishop.'
    ]
  },
  pawnMajority: {
    headlines: [
      '{san} mobilizes your {majoritySide} pawn majority — the long-term plan for creating a passer.',
      'Strong endgame strategy: {san} puts your {majoritySide} pawn majority in motion.',
      '{san} advances the extra pawn on the {majoritySide}, pressing your structural advantage.'
    ],
    followups: [
      'Push your pawn majority forward smoothly to force concessions and eventually create a passed pawn.',
      'Keep your king and rooks nearby to support the advancing pawns.'
    ]
  },
  batteryAlignment: {
    headlines: [
      'Dangerous battery! {san} teams up with your {partner} along the {line}.',
      '{san} aligns a powerful battery with the {partner} — serious tactical force aimed down the {line}.',
      'Heavy firepower: {san} stacks up with your {partner} on the {line}.'
    ],
    followups: [
      'Batteries combine two pieces along one lane, multiplying tactical pressure against the target square.',
      'Your opponent has to watch every single check and capture opening up along the {line}.'
    ]
  }
});

function hashSeed(input) {
  const str = String(input || '');
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pick(list, seed) {
  if (!Array.isArray(list) || !list.length) return '';
  return list[seed % list.length];
}

function fillTemplate(template, vars) {
  const filled = String(template || '').replace(/\{(\w+)\}/g, (_, key) => (vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : ''));
  return filled
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/(^|[.!?]\s+)(the (?:engine's top choice|opponent's reply|last move)|this move|your previous move)\b/g, (_, prefix, phrase) => `${prefix}${phrase[0].toUpperCase()}${phrase.slice(1)}`);
}

function coordsOf(square) {
  if (!square || square.length !== 2) return null;
  const f = FILES.indexOf(square[0]);
  const r = Number(square[1]) - 1;
  if (f < 0 || r < 0 || r > 7) return null;
  return [f, r];
}

function squareAt(f, r) {
  if (f < 0 || f > 7 || r < 0 || r > 7) return null;
  return `${FILES[f]}${r + 1}`;
}

function allSquares() {
  const out = [];
  for (let r = 0; r < 8; r += 1) {
    for (let f = 0; f < 8; f += 1) out.push(`${FILES[f]}${r + 1}`);
  }
  return out;
}

const ALL_SQUARES = allSquares();

// Shared board-geometry helpers (attackedSquaresFrom, getAttackers,
// findKingSquare) are imported from ./tactics.js to avoid duplication.

function nonPawnMaterialPoints(chess, color = null) {
  let total = 0;
  for (const sq of ALL_SQUARES) {
    const p = chess.get(sq);
    if (!p || p.type === 'k' || p.type === 'p') continue;
    if (color && p.color !== color) continue;
    total += PIECE_VALUES[p.type] || 0;
  }
  return total;
}

// A target only counts as forked when it cannot simply capture the forking
// piece. Simulate the capture legally (chess.js rejects pinned defenders) and
// value the exchange: if the defender breaks even or wins material, the fork is
// not real (e.g. a rook on a8 capturing a queen that "forked" it on f8).
function targetCanNeutralizeFork(chess, attackerSq, targetSq, target, attackerPiece) {
  if (!chess || !attackerSq || !targetSq || !target || !attackerPiece) return false;
  if (!attackedSquaresFrom(chess, targetSq, target).includes(attackerSq)) return false;
  let sim;
  try {
    sim = new Chess(chess.fen());
  } catch (_error) {
    return false;
  }
  let capture = null;
  try {
    capture = sim.move({ from: targetSq, to: attackerSq, promotion: 'q' });
  } catch (_error) {
    capture = null;
  }
  if (!capture) return false; // Illegal capture (e.g. pinned defender): the fork still holds.
  if (sim.isCheckmate()) return true;
  const targetVal = PIECE_VALUES[target.type] || 1;
  const forkerVal = PIECE_VALUES[attackerPiece.type] || 1;
  const recapturers = getAttackers(sim, attackerSq, attackerPiece.color);
  if (!recapturers.length) return true; // The target wins the forking piece for free.
  const cheapestRecapture = Math.min(...recapturers.map((a) => PIECE_VALUES[a.piece.type] || 1));
  return forkerVal + cheapestRecapture - targetVal >= 0;
}

function forkKindLabel(fork) {
  if (!fork) return 'fork';
  if (fork.isFamily) return 'family fork';
  if (fork.isRoyal) return 'royal fork';
  if (fork.attackerType === 'n') return 'knight fork';
  if (fork.attackerType === 'p') return 'pawn fork';
  if (fork.attackerType === 'q') return 'queen fork';
  return 'fork';
}

function detectForkAtSquare(chess, sq, piece) {
  if (!chess || !sq || !piece) return null;
  const enemyColor = piece.color === 'w' ? 'b' : 'w';
  const attackerVal = PIECE_VALUES[piece.type] || 1;
  const attacked = attackedSquaresFrom(chess, sq, piece);
  const targets = [];

  for (const targetSq of attacked) {
    const target = chess.get(targetSq);
    if (!target || target.color !== enemyColor) continue;
    if (targetCanNeutralizeFork(chess, sq, targetSq, target, piece)) continue;
    const targetVal = PIECE_VALUES[target.type] || 1;
    const defenders = getAttackers(chess, targetSq, enemyColor);
    const isUndefended = defenders.length === 0;
    const isHighValue = target.type === 'k' || targetVal > attackerVal || (targetVal >= 3 && isUndefended);
    if (isHighValue || (piece.type === 'p' && targetVal >= 3)) {
      targets.push({
        square: targetSq,
        type: target.type,
        label: `${PIECE_LABELS[target.type]} on ${targetSq}`,
        shortLabel: target.type === 'k' ? 'king' : `${PIECE_LABELS[target.type]} on ${targetSq}`,
        value: targetVal,
        undefended: isUndefended
      });
    }
  }

  if (targets.length < 2) return null;
  targets.sort((a, b) => b.value - a.value);
  const [first, second, third] = targets;
  if (first.type === 'p' && second.type === 'p') return null;

  const isRoyal = first.type === 'k';
  const isFamily = targets.length >= 3 && targets[2].value >= 3;
  const subtype = isFamily
    ? 'family-fork'
    : isRoyal
      ? 'royal-fork'
      : piece.type === 'n'
        ? 'knight-fork'
        : piece.type === 'p'
          ? 'pawn-fork'
          : piece.type === 'q'
            ? 'queen-fork'
            : 'fork';

  return {
    subtype,
    isRoyal,
    isFamily,
    attackerType: piece.type,
    attackerLabel: PIECE_LABELS[piece.type] || 'piece',
    square: sq,
    targetA: first,
    targetB: second,
    targetC: third || null,
    targets
  };
}

function detectForkOnMove(chessAfter, move) {
  if (!chessAfter || !move) return null;
  const movedPiece = chessAfter.get(move.to);
  if (!movedPiece) return null;
  return detectForkAtSquare(chessAfter, move.to, movedPiece);
}

// Detects when the moved piece now threatens a concrete fork on the player's
// next turn (e.g. Ng5 threatening Nxf7, or Nb5 threatening Nc7+).
function detectForkSetup(chessAfter, move) {
  if (!chessAfter || !move) return null;
  const movedPiece = chessAfter.get(move.to);
  if (!movedPiece || !['n', 'q', 'b', 'p'].includes(movedPiece.type)) return null;
  const moverColor = movedPiece.color;
  const enemyColor = moverColor === 'w' ? 'b' : 'w';

  // Flip turn in FEN to probe mover's immediate follow-up threats from `move.to`.
  const parts = chessAfter.fen().split(' ');
  if (parts.length < 4) return null;
  parts[1] = moverColor;
  parts[3] = '-';
  let probe;
  try {
    probe = new Chess(parts.join(' '));
  } catch (_error) {
    return null;
  }

  let bestThreat = null;
  let candidateMoves = [];
  try {
    candidateMoves = probe.moves({ square: move.to, verbose: true });
  } catch (_error) {
    return null;
  }

  for (const cand of candidateMoves) {
    let sim;
    try {
      sim = new Chess(probe.fen());
      const destPiece = sim.get(cand.to);
      if (destPiece && destPiece.color === moverColor) continue; // never target a friendly piece
      const played = sim.move({ from: cand.from, to: cand.to, promotion: cand.promotion || 'q' });
      if (!played) continue;
      // The follow-up must be a real legal move, and an "x" in its SAN must be an enemy capture.
      const enemyOnDest = Boolean(destPiece && destPiece.color === enemyColor);
      const isEnPassant = String(played.flags || '').includes('e');
      const capturesEnemy = Boolean(played.captured) && (enemyOnDest || isEnPassant);
      if (played.san.includes('x') && !capturesEnemy) continue;
      const threatUci = `${cand.from}${cand.to}${cand.promotion || ''}`;
      if (sanForUci(probe.fen(), threatUci) !== played.san) continue;
      const fork = detectForkOnMove(sim, played);
      if (!fork) continue;
      // Only flag genuinely dangerous fork setups (royal, family, or hitting Q/R).
      const valueSum = fork.targetA.value + fork.targetB.value;
      if (!fork.isRoyal && !fork.isFamily && valueSum < 10) continue;
      // Skip suiciding onto a square defended by a lesser piece unless supported or royal/family.
      const enemyDefenders = getAttackers(sim, cand.to, enemyColor);
      const mySupporters = getAttackers(sim, cand.to, moverColor);
      const minDef = enemyDefenders.length ? Math.min(...enemyDefenders.map((a) => PIECE_VALUES[a.piece.type])) : 99;
      const myVal = PIECE_VALUES[movedPiece.type] || 1;
      if (enemyDefenders.length > 0 && mySupporters.length === 0 && minDef <= myVal && !fork.isRoyal && !fork.isFamily) {
        continue;
      }
      const score = (fork.isFamily ? 200 : 0) + (fork.isRoyal ? 150 : 0) + valueSum + (mySupporters.length > 0 ? 15 : 0);
      if (!bestThreat || score > bestThreat.score) {
        bestThreat = {
          score,
          threatMove: played.san,
          threatUci,
          forkSquare: cand.to,
          fork
        };
      }
    } catch (_error) {
      continue;
    }
  }
  return bestThreat;
}

function detectPinOrSkewerOnMove(chessAfter, move) {
  if (!chessAfter || !move) return null;
  const movedPiece = chessAfter.get(move.to);
  if (!movedPiece || !['b', 'r', 'q'].includes(movedPiece.type)) return null;
  const enemyColor = movedPiece.color === 'w' ? 'b' : 'w';
  const coords = coordsOf(move.to);
  if (!coords) return null;
  const [f, r] = coords;
  const rays = movedPiece.type === 'b' ? BISHOP_RAYS : movedPiece.type === 'r' ? ROOK_RAYS : QUEEN_RAYS;

  let bestPin = null;
  let bestSkewer = null;

  for (const [df, dr] of rays) {
    let nf = f + df;
    let nr = r + dr;
    let first = null;
    let second = null;
    while (nf >= 0 && nf <= 7 && nr >= 0 && nr <= 7) {
      const sq = squareAt(nf, nr);
      const occupant = chessAfter.get(sq);
      if (occupant) {
        if (!first) {
          if (occupant.color !== enemyColor) break;
          first = { square: sq, piece: occupant, value: PIECE_VALUES[occupant.type] };
        } else {
          if (occupant.color === enemyColor) {
            second = { square: sq, piece: occupant, value: PIECE_VALUES[occupant.type] };
          }
          break;
        }
      }
      nf += df;
      nr += dr;
    }
    if (!first || !second) continue;

    if (second.piece.type === 'k' && first.piece.type !== 'p') {
      const candidate = {
        kind: 'absolutePin',
        pinned: `${PIECE_LABELS[first.piece.type]} on ${first.square}`,
        shielded: 'king',
        score: 100 + first.value
      };
      if (!bestPin || candidate.score > bestPin.score) bestPin = candidate;
    } else if (second.piece.type === 'q' && first.value < second.value && first.piece.type !== 'p') {
      const candidate = {
        kind: 'relativePin',
        pinned: `${PIECE_LABELS[first.piece.type]} on ${first.square}`,
        shielded: `queen on ${second.square}`,
        score: 40 + first.value
      };
      if (!bestPin || candidate.score > bestPin.score) bestPin = candidate;
    }

    if (
      (first.piece.type === 'k' && second.value >= 3) ||
      (first.piece.type === 'q' && second.value >= 5) ||
      (first.piece.type === 'r' && second.value >= 3 && first.value > second.value)
    ) {
      const candidate = {
        kind: 'skewer',
        front: first.piece.type === 'k' ? 'king' : `${PIECE_LABELS[first.piece.type]} on ${first.square}`,
        behind: `${PIECE_LABELS[second.piece.type]} on ${second.square}`,
        score: first.value + second.value
      };
      if (!bestSkewer || candidate.score > bestSkewer.score) bestSkewer = candidate;
    }
  }

  return bestSkewer && bestSkewer.score >= 103 ? bestSkewer : (bestPin || bestSkewer);
}

function detectDiscoveredOnMove(chessBefore, chessAfter, move) {
  if (!chessBefore || !chessAfter || !move) return null;
  const moverColor = move.color;
  const enemyColor = moverColor === 'w' ? 'b' : 'w';
  const movedPiece = chessAfter.get(move.to);
  const movedAttacks = movedPiece ? new Set(attackedSquaresFrom(chessAfter, move.to, movedPiece)) : new Set();
  const enemyKingSq = findKingSquare(chessAfter, enemyColor);
  const directCheck = Boolean(enemyKingSq && movedAttacks.has(enemyKingSq));

  for (const sq of ALL_SQUARES) {
    if (sq === move.to || sq === move.from) continue;
    const piece = chessAfter.get(sq);
    if (!piece || piece.color !== moverColor || !['b', 'r', 'q'].includes(piece.type)) continue;
    const beforePiece = chessBefore.get(sq);
    if (!beforePiece || beforePiece.type !== piece.type || beforePiece.color !== moverColor) continue;

    const beforeAttacks = new Set(attackedSquaresFrom(chessBefore, sq, beforePiece));
    const afterAttacks = attackedSquaresFrom(chessAfter, sq, piece);

    for (const targetSq of afterAttacks) {
      if (beforeAttacks.has(targetSq)) continue;
      const target = chessAfter.get(targetSq);
      if (!target || target.color !== enemyColor) continue;
      if (target.type === 'k') {
        return {
          kind: directCheck ? 'doubleCheck' : 'discoveredCheck',
          slider: PIECE_LABELS[piece.type],
          sliderSquare: sq,
          target: 'king'
        };
      }
      const targetVal = PIECE_VALUES[target.type];
      const defenders = getAttackers(chessAfter, targetSq, enemyColor);
      if (targetVal >= 5 || (targetVal >= 3 && defenders.length === 0)) {
        return {
          kind: 'discoveredAttack',
          slider: PIECE_LABELS[piece.type],
          sliderSquare: sq,
          target: `${PIECE_LABELS[target.type]} on ${targetSq}`
        };
      }
    }
  }
  return null;
}

function detectBackRankPattern(chessAfter, move, isCheckmate) {
  if (!chessAfter || !move || !['r', 'q'].includes(move.piece)) return null;
  const moverColor = move.color;
  const enemyColor = moverColor === 'w' ? 'b' : 'w';
  const backRank = moverColor === 'w' ? '8' : '1';
  const shieldRank = moverColor === 'w' ? '7' : '2';
  if (move.to[1] !== backRank) return null;
  const kingSq = findKingSquare(chessAfter, enemyColor);
  if (!kingSq || kingSq[1] !== backRank) return null;
  const kingCoords = coordsOf(kingSq);
  if (!kingCoords) return null;
  const [kf] = kingCoords;
  let trappedByPawns = 0;
  for (const df of [-1, 0, 1]) {
    const sq = squareAt(kf + df, Number(shieldRank) - 1);
    if (!sq) continue;
    const p = chessAfter.get(sq);
    if (p && p.color === enemyColor && p.type === 'p') trappedByPawns += 1;
  }
  if (trappedByPawns < 2) return null;
  const rankLabel = backRank === '8' ? '8th' : '1st';
  if (isCheckmate) return { kind: 'backRankMate', rank: rankLabel };
  if (chessAfter.isCheck()) return { kind: 'backRankThreat', rank: rankLabel };
  return null;
}

function detectDoubledRooks(chessAfter, move) {
  if (!chessAfter || !move || move.piece !== 'r') return null;
  const file = move.to[0];
  const moverColor = move.color;
  let otherRookRank = null;
  const myRank = Number(move.to[1]);
  for (let r = 1; r <= 8; r += 1) {
    if (r === myRank) continue;
    const p = chessAfter.get(`${file}${r}`);
    if (p && p.color === moverColor && p.type === 'r') {
      otherRookRank = r;
      break;
    }
  }
  if (!otherRookRank) return null;
  // Ensure no friendly pawns block the battery between the two rooks.
  const low = Math.min(myRank, otherRookRank);
  const high = Math.max(myRank, otherRookRank);
  for (let r = low + 1; r < high; r += 1) {
    const between = chessAfter.get(`${file}${r}`);
    if (between) return null;
  }
  return { file };
}

function detectOppositeSideCastling(chessAfter, move) {
  if (!chessAfter || !move) return false;
  const isKingSide = move.flags.includes('k');
  const isQueenSide = move.flags.includes('q');
  if (!isKingSide && !isQueenSide) return false;
  const enemyColor = move.color === 'w' ? 'b' : 'w';
  const enemyKingSq = findKingSquare(chessAfter, enemyColor);
  if (!enemyKingSq) return false;
  const enemyBackRank = enemyColor === 'w' ? '1' : '8';
  if (enemyKingSq[1] !== enemyBackRank) return false;
  if (isKingSide && ['a', 'b', 'c'].includes(enemyKingSq[0])) return true;
  if (isQueenSide && ['g', 'h'].includes(enemyKingSq[0])) return true;
  return false;
}

function detectHangingMovedPiece(chessAfter, move) {
  if (!chessAfter || !move) return false;
  const piece = chessAfter.get(move.to);
  if (!piece || piece.type === 'k') return false;
  const enemyColor = piece.color === 'w' ? 'b' : 'w';
  const attackers = getAttackers(chessAfter, move.to, enemyColor);
  if (!attackers.length) return false;
  const defenders = getAttackers(chessAfter, move.to, piece.color);
  const myVal = PIECE_VALUES[piece.type];
  const minAttackerVal = Math.min(...attackers.map((a) => PIECE_VALUES[a.piece.type]));
  if (defenders.length === 0 && myVal >= 3) return true;
  if (minAttackerVal < myVal && myVal >= 3) return true;
  if (attackers.length > defenders.length && myVal >= 3) return true;
  return false;
}

function detectHangingOtherPiece(chessAfter, move) {
  if (!chessAfter || !move) return null;
  const myColor = move.color;
  const enemyColor = myColor === 'w' ? 'b' : 'w';
  let worst = null;
  for (const sq of ALL_SQUARES) {
    if (sq === move.to) continue;
    const piece = chessAfter.get(sq);
    if (!piece || piece.color !== myColor || piece.type === 'k' || piece.type === 'p') continue;
    const attackers = getAttackers(chessAfter, sq, enemyColor);
    if (!attackers.length) continue;
    const defenders = getAttackers(chessAfter, sq, myColor);
    const val = PIECE_VALUES[piece.type];
    const minAttackerVal = Math.min(...attackers.map((a) => PIECE_VALUES[a.piece.type]));
    if (defenders.length === 0 || minAttackerVal < val) {
      if (!worst || val > worst.value) {
        worst = { piece: PIECE_LABELS[piece.type], square: sq, value: val };
      }
    }
  }
  return worst;
}

function isPassedPawnMove(chessAfter, move) {
  if (!chessAfter || !move || move.piece !== 'p') return false;
  const coords = coordsOf(move.to);
  if (!coords) return false;
  const [f, r] = coords;
  const enemyColor = move.color === 'w' ? 'b' : 'w';
  const dir = move.color === 'w' ? 1 : -1;
  if ((move.color === 'w' && r < 4) || (move.color === 'b' && r > 3)) return false;
  for (let nr = r + dir; nr >= 0 && nr <= 7; nr += dir) {
    for (const df of [-1, 0, 1]) {
      const sq = squareAt(f + df, nr);
      if (!sq) continue;
      const p = chessAfter.get(sq);
      if (p && p.color === enemyColor && p.type === 'p') return false;
    }
  }
  return true;
}

function tryPlayUci(fen, uci) {
  if (!fen || !uci || uci.length < 4) return null;
  try {
    const chess = new Chess(fen);
    const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' });
    if (!move) return null;
    return { chess, move };
  } catch (_error) {
    return null;
  }
}

function tryPlayRecord(record) {
  if (!record?.prevFen) return null;
  if (record.uci && record.uci.length >= 4) {
    const res = tryPlayUci(record.prevFen, record.uci);
    if (res) return res;
  }
  if (record.san) {
    try {
      const chess = new Chess(record.prevFen);
      const move = chess.move(record.san);
      if (move) return { chess, move };
    } catch (_error) {
      return null;
    }
  }
  return null;
}

function detectOpeningSequence(records, index, move) {
  if (!Array.isArray(records) || index < 2 || index > 11 || !move) return null;
  const sans = records.slice(0, index + 1).map((r) => String(r?.san || '').replace(/[+#?!]+$/g, ''));
  const line = sans.join(' ');
  if (/^e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5/.test(line) && (move.san === 'Ng5' || move.san === 'Nxf7')) {
    return 'openingFriedLiver';
  }
  if (/^e4 e5 (Qh5|Bc4 .* Qh5|Qf3)/.test(line) && move.piece === 'q' && ['h5', 'f3'].includes(move.to)) {
    return 'openingScholarsThreat';
  }
  if (/^d4 e5 dxe5 Nc6 Nf3 Qe7/.test(line) && index <= 6) {
    return 'openingEnglund';
  }
  return null;
}

function extractMateDistance(engine) {
  if (!engine) return null;
  if (engine.mate !== undefined && engine.mate !== null && Number.isFinite(Number(engine.mate))) {
    return Number(engine.mate);
  }
  const match = String(engine.score || '').match(/^[#+]?(-?)M(-?\d+)/i);
  if (match) {
    const raw = Number(match[2]);
    const sign = match[1] === '-' || raw < 0 ? -1 : 1;
    return sign * Math.abs(raw);
  }
  const altMate = engine.alternatives?.[0]?.mate;
  if (altMate !== undefined && altMate !== null && Number.isFinite(Number(altMate))) {
    return Number(altMate);
  }
  return null;
}

function moverPerspectiveMate(mate, color) {
  if (mate === null || !Number.isFinite(mate) || mate === 0) return null;
  return color === 'b' ? -mate : mate;
}

// Converts a UCI PV into SAN plus whether each move delivers checkmate. Stops
// at the first illegal or non-UCI token so claims are only ever built from
// moves that are legal on the real board.
function pvToSanLine(fen, pvUci, maxPlies = 8) {
  const line = [];
  if (!fen || !Array.isArray(pvUci) || !pvUci.length) return line;
  let chess;
  try {
    chess = new Chess(fen);
  } catch (_error) {
    return line;
  }
  for (const uci of pvUci.slice(0, maxPlies)) {
    const token = String(uci || '');
    if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(token)) break;
    try {
      const played = chess.move({ from: token.slice(0, 2), to: token.slice(2, 4), promotion: token[4] || 'q' });
      if (!played) break;
      line.push({ san: played.san, isMate: chess.isCheckmate() });
      if (played.san.includes('#')) break;
    } catch (_error) {
      break;
    }
  }
  return line;
}

const MATE_CP_FLOOR = 9900;

// Returns the forced-mate distance from the mover's perspective after the move.
// Some stored evaluations (forced-move derived lines) keep a mate-level rawCp
// but drop the numeric mate field, so read the PV or carry the distance over
// from the engine's pre-move mating line instead of treating them as quiet.
function resolveMateAfter(record, color, { mateBefore, playedBest }) {
  const reported = moverPerspectiveMate(extractMateDistance(record?.engineAfter), color);
  if (reported !== null) return reported;
  const rawAfter = Number(record?.engineAfter?.rawCp);
  const mateForMover = Number.isFinite(rawAfter)
    && Math.abs(rawAfter) >= MATE_CP_FLOOR
    && (color === 'b' ? rawAfter < 0 : rawAfter > 0);
  if (!mateForMover) return null;
  const line = pvToSanLine(record?.fen, record?.engineAfter?.pv);
  if (line.length >= 2 && line.length % 2 === 0 && line[line.length - 1].isMate) {
    return line.length / 2; // The mover delivers mate on an even ply after their move.
  }
  if (playedBest && mateBefore !== null && mateBefore >= 2) return mateBefore - 1;
  return null;
}

// Builds a verified forced-mate summary: distance, and (when the engine PV or
// the actual game continuation proves a two-ply mate) the forced reply and the
// mating move with move-number references like "19... Nxg8" and "20. fxg8=Q#".
function buildForcedMateDetail(record, color, { isPositive, isCheckmate, mateAfter, records, index }) {
  if (!isPositive || isCheckmate || mateAfter === null || mateAfter <= 0 || mateAfter > 8) return null;
  let line = pvToSanLine(record?.fen, record?.engineAfter?.pv);
  let verified = line.length >= 2 && line.length % 2 === 0 && line[line.length - 1].isMate;
  if (!verified && mateAfter === 1 && Array.isArray(records) && index >= 0) {
    const replyRec = records[index + 1];
    const mateRec = records[index + 2];
    if (
      replyRec?.san && mateRec?.san && /#$/.test(String(mateRec.san))
      && replyRec.color !== color && mateRec.color === color
    ) {
      line = [{ san: replyRec.san, isMate: false }, { san: mateRec.san, isMate: true }];
      verified = true;
    }
  }
  if (!verified) line = [];
  const mate = verified ? line.length / 2 : mateAfter;
  const shortLine = verified && line.length === 2;
  const replySan = shortLine ? line[0].san : '';
  const mateSan = shortLine ? line[1].san : '';
  const moveNumber = Number(record?.moveNumber) || Math.ceil((Number(record?.ply) || 0) / 2);
  const replyRef = shortLine && moveNumber ? (color === 'w' ? `${moveNumber}... ${replySan}` : `${moveNumber}. ${replySan}`) : replySan;
  const mateRef = shortLine && moveNumber ? (color === 'w' ? `${moveNumber + 1}. ${mateSan}` : `${moveNumber + 1}... ${mateSan}`) : mateSan;
  return {
    mate,
    verified,
    shortLine,
    replySan,
    mateSan,
    replyRef,
    mateRef,
    lineSan: verified ? line.map((item) => item.san).join(' ') : ''
  };
}

function moverCp(engine, fallbackCp, color) {
  const candidate = engine?.rawCp ?? fallbackCp;
  if (candidate === null || candidate === undefined || candidate === '') return null;
  const raw = Number(candidate);
  if (!Number.isFinite(raw)) return null;
  return color === 'b' ? -raw : raw;
}

function formatPvHint(record, records, index) {
  const nextRec = Array.isArray(records) && Number.isInteger(index) ? records[index + 1] : null;
  const replyUci = record?.engineAfter?.bestMoveUci;
  const replySan = (replyUci && record?.fen ? sanForUci(record.fen, replyUci) : '') || record?.engineAfter?.bestMove || nextRec?.san || '';
  return replySan ? ` (watch out for ${replySan})` : '';
}

// Inspects the real chess position before and after `record` plus surrounding
// game-sequence history (`records[index - 2]`, `records[index - 1]`, `index + 1`)
// to detect concrete forks, fork setups/conversions, and multi-move patterns.
export function detectMoveMotifs(record, context = {}) {
  if (!record) return null;
  const lite = Boolean(context.lite);
  const color = record.color === 'b' ? 'b' : 'w';
  const type = record.classification?.type || '';
  const records = Array.isArray(context.records) ? context.records : [];
  const index = Number.isInteger(context.index) ? context.index : -1;
  const prevRec = index > 0 ? records[index - 1] : null;
  const prev2Rec = index > 1 ? records[index - 2] : null;

  const bestUci = record.classification?.bestMoveUci || record.engineBefore?.bestMoveUci || '';
  const bestSan = context.bestSan || (bestUci && record.prevFen ? sanForUci(record.prevFen, bestUci) : '') || record.classification?.bestMove || record.engineBefore?.bestMove || '';
  const replyUci = record.engineAfter?.bestMoveUci || records[index + 1]?.uci || '';
  const replySan = (replyUci && record.fen ? sanForUci(record.fen, replyUci) : '') || record.engineAfter?.bestMove || records[index + 1]?.san || '';
  const pvBestUci = record.engineBefore?.pv?.[0] || record.engineBefore?.alternatives?.[0]?.pv?.[0] || record.engineBefore?.alternatives?.[0]?.bestMoveUci || '';
  const sameAsBest = Boolean(record.uci && (
    (bestUci && bestUci.slice(0, 4) === record.uci.slice(0, 4))
    || (pvBestUci && pvBestUci.slice(0, 4) === record.uci.slice(0, 4))
  ));

  let chessBefore = null;
  let played = null;
  try {
    if (record.prevFen) {
      chessBefore = new Chess(record.prevFen);
      played = tryPlayRecord(record);
    }
  } catch (_error) {
    played = null;
  }

  const move = played?.move || null;
  const chessAfter = played?.chess || null;
  const pieceLabel = move ? (PIECE_LABELS[move.piece] || PIECE_NAMES[move.piece] || 'piece') : 'piece';

  const isCheckmate = Boolean(chessAfter?.isCheckmate() || /#$/.test(String(record.san || '')));
  const mateBefore = moverPerspectiveMate(extractMateDistance(record.engineBefore), color);
  const mateAfter = resolveMateAfter(record, color, { mateBefore, playedBest: sameAsBest });
  const beforeCp = moverCp(record.engineBefore, record.classification?.beforeCp, color);
  const afterCp = moverCp(record.engineAfter, record.classification?.afterCp, color);

  const fork = played ? detectForkOnMove(chessAfter, move) : null;
  const forkSetup = !lite && played && !fork ? detectForkSetup(chessAfter, move) : null;
  const pinOrSkewer = played ? detectPinOrSkewerOnMove(chessAfter, move) : null;
  const discovered = played && chessBefore ? detectDiscoveredOnMove(chessBefore, chessAfter, move) : null;
  const backRank = !lite && played ? detectBackRankPattern(chessAfter, move, isCheckmate) : null;
  const doubledRooks = !lite && played ? detectDoubledRooks(chessAfter, move) : null;
  const oppositeSideCastling = !lite && played ? detectOppositeSideCastling(chessAfter, move) : false;
  const openingPattern = !lite ? detectOpeningSequence(records, index, move) : null;

  // Pre-compute opponent's best reply once so both extended tactics (deflection,
  // attraction) and allowed-tactic checks share it without re-parsing.
  const replyPlay = replyUci && record.fen ? tryPlayUci(record.fen, replyUci) : null;
  const nextOwnRec = index >= 0 && index + 2 < records.length ? records[index + 2] : null;
  const extended = played
    ? detectExtendedTactics({
      chessBefore,
      chessAfter,
      move,
      isCheckmate,
      prevRec,
      nextOwnRec,
      replyPlay,
      afterCp,
      lite
    })
    : detectExtendedTactics({});

  // Grounded before/after positional evaluation report
  const positional = lite ? null : comparePositions({
    chessBefore,
    chessAfter,
    move,
    beforeCp,
    afterCp,
    type,
    ply: record.ply || 0,
    records,
    index,
    bestUci,
    replyMove: replyPlay?.move || null,
    mateBefore
  });

  // Fork conversion sequence: mover's prior move (`prev2Rec`) landed a fork and
  // the current move captures one of those forked targets!
  let forkConversion = null;
  if (!lite && prev2Rec && prev2Rec.color === color && move?.captured) {
    const prev2Play = tryPlayRecord(prev2Rec);
    const prev2Fork = prev2Play ? detectForkOnMove(prev2Play.chess, prev2Play.move) : null;
    if (prev2Fork) {
      const hitTarget = prev2Fork.targets.find((t) => t.square === move.to || t.type === move.captured);
      if (hitTarget) {
        forkConversion = {
          prev2San: prev2Rec.san || '',
          captured: PIECE_LABELS[move.captured] || 'piece',
          to: move.to
        };
      }
    }
  }

  // Brilliant follow-up sequence: mover's previous turn was Brilliant and the
  // current move sustains the initiative cleanly.
  const brilliantFollowUp = Boolean(
    prev2Rec &&
    prev2Rec.color === color &&
    prev2Rec.classification?.type === 'brilliant' &&
    ['brilliant', 'great', 'only-move', 'best', 'excellent'].includes(type)
  );

  // Opponent blunder punishment vs missed punishment
  const prevOppType = prevRec && prevRec.color !== color ? (prevRec.classification?.type || '') : '';
  const oppSlipped = ['blunder', 'mistake', 'miss'].includes(prevOppType);
  const punishedBlunder = Boolean(
    oppSlipped &&
    ['brilliant', 'great', 'best'].includes(type) &&
    (prevOppType === 'blunder' || Boolean(move?.captured) || Boolean(chessAfter?.isCheck()) || (beforeCp !== null && beforeCp >= 120))
  );
  const missedPunishment = Boolean(
    ['blunder', 'mistake'].includes(prevOppType) &&
    ['miss', 'mistake', 'blunder'].includes(type) &&
    bestSan
  );
  const momentumTurnaround = Boolean(
    prevRec &&
    prevRec.color !== color &&
    prev2Rec &&
    prev2Rec.color === color &&
    moverCp(prev2Rec.engineAfter, prev2Rec.classification?.afterCp, color) !== null &&
    moverCp(prev2Rec.engineAfter, prev2Rec.classification?.afterCp, color) <= -180 &&
    afterCp !== null &&
    afterCp >= -40 &&
    ['brilliant', 'great', 'best'].includes(type)
  );

  // Consecutive error streak on mover's last two turns
  const consecutiveErrors = Boolean(
    prev2Rec &&
    prev2Rec.color === color &&
    ['mistake', 'miss', 'blunder'].includes(prev2Rec.classification?.type || '') &&
    ['mistake', 'miss', 'blunder'].includes(type)
  );

  // Recapture & Queen-trade sequences
  const prevTo = prevRec?.uci ? prevRec.uci.slice(2, 4) : '';
  const isRecapture = Boolean(
    prevRec &&
    prevRec.color !== color &&
    move?.captured &&
    prevTo &&
    prevTo === move.to &&
    (prevRec.captured || /x/.test(String(prevRec.san || '')))
  );
  let queenTrade = null;
  if (move?.captured === 'q' && chessAfter) {
    const enemyColor = color === 'w' ? 'b' : 'w';
    const myMat = nonPawnMaterialPoints(chessAfter, color);
    const enemyMat = nonPawnMaterialPoints(chessAfter, enemyColor);
    const prevTookQueen = Boolean(prevRec && prevRec.color !== color && /x/.test(String(prevRec.san || '')) && prevTo === move.to);
    const myQueenGone = !ALL_SQUARES.some((sq) => {
      const p = chessAfter.get(sq);
      return p && p.color === color && p.type === 'q';
    });
    if (prevTookQueen || myQueenGone) {
      queenTrade = { ahead: myMat > enemyMat + 1 || (afterCp !== null && afterCp >= 180) };
    }
  }

  // Endgame king activation
  const totalNonPawnMat = chessAfter ? nonPawnMaterialPoints(chessAfter) : 99;
  const isEndgame = totalNonPawnMat <= 16;
  const endgameKingActivity = Boolean(
    isEndgame &&
    move &&
    move.piece === 'k' &&
    ENDGAME_CENTER.has(move.to)
  );

  // Check if captured piece was undefended before capture
  let wonFreePiece = null;
  if (move?.captured && chessBefore && !isRecapture) {
    const enemyColor = color === 'w' ? 'b' : 'w';
    const defendersBefore = getAttackers(chessBefore, move.to, enemyColor);
    const capVal = PIECE_VALUES[move.captured] || 1;
    if (defendersBefore.length === 0 && capVal >= 3) {
      wonFreePiece = PIECE_LABELS[move.captured];
    }
  }

  const hungMovedPiece = played ? detectHangingMovedPiece(chessAfter, move) : false;
  const hungOtherPiece = played ? detectHangingOtherPiece(chessAfter, move) : null;
  const forcedMate = buildForcedMateDetail(record, color, {
    isPositive: ['brilliant', 'great', 'only-move', 'best', 'excellent', 'good'].includes(type),
    isCheckmate,
    mateAfter,
    records,
    index
  });

  // Analyze missed best move when the player did not play it (covers full Lichess tactic taxonomy!)
  let missedFork = null;
  let missedPinOrSkewer = null;
  let missedDiscovered = null;
  let missedRemovingDefender = null;
  let missedBackRank = null;
  let missedFreePiece = null;
  let missedTrappedPiece = null;
  let missedDeflection = null;
  let missedOverloading = null;
  let missedIntermezzo = null;
  if (!sameAsBest && bestUci && record.prevFen && chessBefore) {
    const bestPlay = tryPlayUci(record.prevFen, bestUci);
    if (bestPlay) {
      missedFork = detectForkOnMove(bestPlay.chess, bestPlay.move);
      missedPinOrSkewer = detectPinOrSkewerOnMove(bestPlay.chess, bestPlay.move);
      missedDiscovered = detectDiscoveredOnMove(chessBefore, bestPlay.chess, bestPlay.move);
      missedRemovingDefender = detectCapturingDefender(chessBefore, bestPlay.chess, bestPlay.move);
      missedBackRank = detectBackRankPattern(bestPlay.chess, bestPlay.move, bestPlay.chess.isCheckmate());
      if (!lite) {
        missedTrappedPiece = detectTrappedPiece(chessBefore, bestPlay.chess, bestPlay.move);
        missedDeflection = detectDeflection(bestPlay.chess, bestPlay.move);
        missedOverloading = detectOverloading(chessBefore, bestPlay.chess, bestPlay.move);
        missedIntermezzo = detectIntermezzo(chessBefore, bestPlay.chess, bestPlay.move, prevRec, beforeCp);
      }
      if (bestPlay.move.captured) {
        const enemyColor = color === 'w' ? 'b' : 'w';
        const defenders = getAttackers(chessBefore, bestPlay.move.to, enemyColor);
        if (defenders.length === 0 && (PIECE_VALUES[bestPlay.move.captured] || 1) >= 3) {
          missedFreePiece = PIECE_LABELS[bestPlay.move.captured];
        }
      }
    }
  }

  // Analyze opponent's refutation move for allowed tactics (fork, skewer, pin, discovered, back-rank, trapped, deflection, overloading)
  let allowedFork = null;
  let allowedPinOrSkewer = null;
  let allowedDiscovered = null;
  let allowedBackRank = null;
  let allowedTrappedPiece = null;
  let allowedDeflection = null;
  let allowedOverloading = null;
  if (replyPlay && chessAfter) {
    allowedFork = detectForkOnMove(replyPlay.chess, replyPlay.move);
    allowedPinOrSkewer = detectPinOrSkewerOnMove(replyPlay.chess, replyPlay.move);
    allowedDiscovered = detectDiscoveredOnMove(chessAfter, replyPlay.chess, replyPlay.move);
    allowedBackRank = detectBackRankPattern(replyPlay.chess, replyPlay.move, replyPlay.chess.isCheckmate());
    if (!lite) {
      allowedTrappedPiece = detectTrappedPiece(chessAfter, replyPlay.chess, replyPlay.move);
      allowedDeflection = detectDeflection(replyPlay.chess, replyPlay.move);
      allowedOverloading = detectOverloading(chessAfter, replyPlay.chess, replyPlay.move);
    }
  }

  const isCastling = Boolean(move && (move.flags.includes('k') || move.flags.includes('q') || /^O-O/.test(String(record.san || ''))));
  const isPromotion = Boolean(move?.promotion);
  const isRookSeventh = Boolean(move && move.piece === 'r' && ((color === 'w' && move.to[1] === '7') || (color === 'b' && move.to[1] === '2')));
  const isPassedPawn = Boolean(played && isPassedPawnMove(chessAfter, move));
  const isCheck = Boolean(chessAfter?.isCheck() || /\+$/.test(String(record.san || '')));
  const isDeveloping = Boolean(
    move &&
    ['n', 'b'].includes(move.piece) &&
    ((color === 'w' && move.from[1] === '1' && move.to[1] !== '1') || (color === 'b' && move.from[1] === '8' && move.to[1] !== '8'))
  );
  const isCentralPush = Boolean(move && move.piece === 'p' && (CENTER_SQUARES.has(move.to) || EXTENDED_CENTER.has(move.to)));

  // Collect canonical Lichess-style tactical themes triggered on this move
  const themes = [];
  if (extended.smotheredMate) themes.push('smotheredMate');
  if (extended.arabianMate) themes.push('arabianMate');
  if (extended.hookMate) themes.push('hookMate');
  if (extended.queenSupportMate) themes.push('queenSupportMate');
  if (backRank?.kind === 'backRankMate' || backRank?.kind === 'backRankThreat') themes.push('backRankMate');
  if (discovered?.kind === 'doubleCheck') themes.push('doubleCheck');
  if (discovered && discovered.kind !== 'doubleCheck') themes.push('discoveredAttack');
  if (fork) themes.push('fork');
  if (pinOrSkewer?.kind === 'skewer') themes.push('skewer');
  if (pinOrSkewer && pinOrSkewer.kind !== 'skewer') themes.push('pin');
  if (extended.capturingDefender) themes.push('capturingDefender');
  if (extended.deflection) themes.push('deflection');
  if (extended.attraction) themes.push('attraction');
  if (extended.overloading) themes.push('overloading');
  if (extended.interference) themes.push('interference');
  if (extended.xrayAttack) themes.push('xrayAttack');
  if (extended.trappedPiece) themes.push('trappedPiece');
  if (extended.intermezzo) themes.push('intermezzo');
  if (extended.desperado) themes.push('desperado');
  if (extended.clearance) themes.push('clearance');
  if (extended.greekGift) themes.push('greekGift');
  if (extended.exchangeSacrifice) themes.push('exchangeSacrifice');
  if (extended.underpromotion) themes.push('underpromotion');
  if (extended.enPassant) themes.push('enPassant');
  if (isPromotion && !extended.underpromotion) themes.push('promotion');
  if (isPassedPawn) themes.push('advancedPawn');
  if (isRookSeventh) themes.push('rookSeventh');
  if (wonFreePiece || hungMovedPiece) themes.push('hangingPiece');

  return {
    type,
    color,
    san: record.san || move?.san || '',
    prevSan: prevRec?.san || '',
    prev2San: prev2Rec?.san || '',
    bestSan: sameAsBest ? '' : bestSan,
    replySan,
    pieceLabel,
    to: move?.to || '',
    from: move?.from || '',
    captured: move?.captured ? PIECE_LABELS[move.captured] : '',
    promoted: move?.promotion ? PIECE_LABELS[move.promotion] : '',
    isCheckmate,
    mateBefore,
    mateAfter,
    forcedMate,
    fork,
    forkSetup,
    forkConversion,
    pinOrSkewer,
    discovered,
    backRank,
    doubledRooks,
    oppositeSideCastling,
    openingPattern,
    brilliantFollowUp,
    punishedBlunder,
    missedPunishment,
    momentumTurnaround,
    consecutiveErrors,
    queenTrade,
    isRecapture,
    endgameKingActivity,
    wonFreePiece,
    hungMovedPiece,
    hungOtherPiece,
    missedFork,
    missedPinOrSkewer,
    missedDiscovered,
    missedRemovingDefender,
    missedBackRank,
    missedFreePiece,
    missedTrappedPiece,
    missedDeflection,
    missedOverloading,
    missedIntermezzo,
    allowedFork,
    allowedPinOrSkewer,
    allowedDiscovered,
    allowedBackRank,
    allowedTrappedPiece,
    allowedDeflection,
    allowedOverloading,
    syzygy: extractSyzygyInfo(record),
    isCastling,
    isPromotion,
    isRookSeventh,
    isPassedPawn,
    isCheck,
    isDeveloping,
    isCentralPush,
    positional,
    ...extended,
    themes
  };
}

function extractSyzygyInfo(record) {
  const raw = record?.classification?.syzygy || record?.syzygy || null;
  if (!raw || typeof raw !== 'object') return null;
  const wdlBefore = raw.wdlBefore ? String(raw.wdlBefore).toUpperCase() : null;
  const wdlAfter = raw.wdlAfter ? String(raw.wdlAfter).toUpperCase() : null;
  const uniquePreserving = Boolean(raw.uniquePreserving);
  const reason = raw.reason ? String(raw.reason).trim() : '';
  if (!wdlBefore && !wdlAfter && !uniquePreserving && !reason) return null;
  const WDL_RANK = { LOSS: -1, DRAW: 0, WIN: 1 };
  const hasBoth = wdlBefore in WDL_RANK && wdlAfter in WDL_RANK;
  const isDrop = hasBoth && WDL_RANK[wdlAfter] < WDL_RANK[wdlBefore];
  const isDrawHold = hasBoth && wdlBefore === 'DRAW' && wdlAfter === 'DRAW';
  return { wdlBefore, wdlAfter, uniquePreserving, reason, isDrop, isDrawHold };
}

function selectForkBucket(fork) {
  if (!fork) return { motif: 'fork', badge: 'Fork', dataset: COACH_FEEDBACK_DATASET.fork };
  if (fork.isFamily) return { motif: 'family-fork', badge: 'Family fork', dataset: COACH_FEEDBACK_DATASET.familyFork };
  if (fork.isRoyal) return { motif: 'royal-fork', badge: 'Royal fork', dataset: COACH_FEEDBACK_DATASET.royalFork };
  if (fork.attackerType === 'n') return { motif: 'knight-fork', badge: 'Knight fork', dataset: COACH_FEEDBACK_DATASET.knightFork };
  if (fork.attackerType === 'p') return { motif: 'pawn-fork', badge: 'Pawn fork', dataset: COACH_FEEDBACK_DATASET.pawnFork };
  if (fork.attackerType === 'q') return { motif: 'queen-fork', badge: 'Queen fork', dataset: COACH_FEEDBACK_DATASET.queenFork };
  return { motif: 'fork', badge: 'Fork', dataset: COACH_FEEDBACK_DATASET.fork };
}

// Builds unique, context-aware headline + follow-up commentary + optional motif
// badge for a reviewed move using both single-move tactics and multi-move
// sequence patterns.
function generateCoachFeedbackRaw(record, context = {}) {
  if (!record) {
    return {
      headline: 'Choose a move to see the coach note.',
      followup: '',
      badge: '',
      motif: 'idle',
      summary: 'Choose a move to see the coach note.'
    };
  }

  const m = detectMoveMotifs(record, context);
  const seed = hashSeed(`${record.ply || 0}|${record.san || ''}|${m.type}|${m.prevSan}|${record.fen || ''}`);
  const seed2 = hashSeed(`followup|${record.ply || 0}|${record.san || ''}|${m.type}|${m.prev2San}`);
  const isError = ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(m.type);
  const isPositive = ['brilliant', 'great', 'only-move', 'best', 'excellent', 'good'].includes(m.type);
  const openingName = context.openingName || '';

  const pvNote = formatPvHint(record, context.records, context.index);
  const replyNote = m.replySan ? ` with ${m.replySan}` : '';
  const vars = {
    san: m.san || 'this move',
    opponent: m.color === 'w' ? 'Black' : 'White',
    prevSan: m.prevSan || 'the last move',
    prev2San: m.prev2San || 'your previous move',
    best: m.bestSan || 'the engine\'s top choice',
    reply: m.replySan || 'the opponent\'s reply',
    replyNote,
    pvNote,
    piece: m.pieceLabel,
    to: m.to,
    captured: m.captured || m.wonFreePiece || m.missedFreePiece || 'piece',
    promoted: m.promoted || 'queen',
    opening: openingName
  };

  const build = (motif, badge, headlineTpl, followupTpl, extraVars = {}) => {
    const merged = { ...vars, ...extraVars };
    const headline = fillTemplate(headlineTpl, merged);
    const followup = followupTpl ? fillTemplate(followupTpl, merged) : '';
    return {
      motif,
      badge,
      headline,
      followup,
      summary: followup ? `${headline} ${followup}` : headline,
      themes: m.themes || []
    };
  };

  // 0. Forced / Only Legal Move: deterministic neutral note. Never compared
  // against an engine alternative and never implies a choice was missed.
  if (m.type === 'forced') {
    const san = m.san || record.san || '';
    const headline = san ? `${san} was your only legal move.` : 'This was your only legal move.';
    const followup = "Forced moves don't affect accuracy, Game Rating, or Game Quality.";
    return {
      motif: 'forced',
      badge: 'Only Legal Move',
      headline,
      followup,
      summary: `${headline} ${followup}`,
      themes: m.themes || []
    };
  }

  // 0b. Syzygy 7-piece tablebase theoretical WDL transitions override heuristics.
  if (m.syzygy) {
    const { wdlBefore, wdlAfter, uniquePreserving, isDrop, isDrawHold } = m.syzygy;
    if (isDrop) {
      const transition = `${wdlBefore} -> ${wdlAfter}`;
      const bestClause = m.bestSan ? ` ${m.bestSan} preserved the theoretical ${wdlBefore.toLowerCase()}.` : '';
      return build(
        'syzygy-wdl-drop',
        'Tablebase flip',
        `{san} drops a Syzygy tablebase ${wdlBefore} to a ${wdlAfter} (${transition}).`,
        `Tablebases prove the exact game-theoretic result changed here.${bestClause}`,
        { wdlBefore, wdlAfter }
      );
    }
    if (uniquePreserving && wdlBefore) {
      return build(
        'syzygy-only-save',
        'Only TB move',
        `{san} is the only Syzygy tablebase move preserving the ${wdlBefore}.`,
        `Every other legal move drops a tablebase tier — precise endgame conversion.`
      );
    }
    if (isDrawHold && isPositive) {
      return build(
        'syzygy-draw-hold',
        'Tablebase draw',
        `{san} holds the theoretical Syzygy tablebase draw.`,
        `With exact tablebase play, neither side can force a win from here.`
      );
    }
  }

  // 1. Checkmate delivered (including Smothered, Arabian, Hook, Back-rank, and Queen-support mates)
  if (m.isCheckmate) {
    if (m.smotheredMate) {
      return build(
        'smothered-mate',
        'Smothered mate',
        pick(COACH_FEEDBACK_DATASET.smotheredMate.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.smotheredMate.followups, seed2),
        { kingSquare: m.smotheredMate.kingSquare }
      );
    }
    if (m.arabianMate) {
      return build(
        'arabian-mate',
        'Arabian mate',
        pick(COACH_FEEDBACK_DATASET.arabianMate.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.arabianMate.followups, seed2),
        { knightSquare: m.arabianMate.knightSquare }
      );
    }
    if (m.hookMate) {
      return build(
        'hook-mate',
        'Hook mate',
        pick(COACH_FEEDBACK_DATASET.hookMate.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.hookMate.followups, seed2),
        { knightSquare: m.hookMate.knightSquare }
      );
    }
    if (m.backRank?.kind === 'backRankMate') {
      return build(
        'back-rank-mate',
        'Back-rank mate',
        pick(COACH_FEEDBACK_DATASET.backRankMate.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.backRankMate.followups, seed2),
        { rank: m.backRank.rank }
      );
    }
    if (m.queenSupportMate) {
      return build(
        'queen-support-mate',
        'Queen mate',
        pick(COACH_FEEDBACK_DATASET.queenSupportMate.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.queenSupportMate.followups, seed2),
        { supporter: m.queenSupportMate.supporter }
      );
    }
    return build(
      'checkmate',
      'Checkmate',
      pick(COACH_FEEDBACK_DATASET.checkmate.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.checkmate.followups, seed2)
    );
  }

  // 1b. Stalemate blunder when clearly winning
  if (m.positional?.signals?.stalemateTrap) {
    return build(
      'stalemate-trap',
      'Stalemate',
      pick(COACH_FEEDBACK_DATASET.stalemateTrap.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.stalemateTrap.followups, seed2)
    );
  }

  // 2. Forced mate / sacrifice priority: when a positive move forces mate
  // (M1/M2/...) and is Brilliant or leaves the moved piece hanging as a
  // sacrifice, lead with the mate + sacrifice instead of a generic fork,
  // brilliant, or "passive defense" fallback.
  if (isPositive && m.forcedMate && (m.type === 'brilliant' || m.hungMovedPiece)) {
    const mate = m.forcedMate.mate;
    if (m.hungMovedPiece) {
      const set = COACH_FEEDBACK_DATASET.forcedMateSacrifice;
      const shortLine = m.forcedMate.verified && m.forcedMate.shortLine;
      return build(
        'forced-mate-sacrifice',
        `Mate in ${mate}`,
        pick(set.headlines, seed),
        pick(shortLine ? set.lineFollowups : set.followups, seed2),
        {
          mate,
          ...(shortLine ? {
            replyRef: m.forcedMate.replyRef,
            mateRef: m.forcedMate.mateRef,
            replySan: m.forcedMate.replySan,
            mateSan: m.forcedMate.mateSan
          } : {})
        }
      );
    }
    return build(
      'forced-mate',
      `Mate in ${mate}`,
      pick(COACH_FEEDBACK_DATASET.forcedMate.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.forcedMate.followups, seed2),
      { mate }
    );
  }

  // 2b. Brilliant moves get bespoke brilliant headline + brilliant follow-up
  if (m.type === 'brilliant') {
    if (m.fork) {
      const bucket = selectForkBucket(m.fork);
      return build(
        bucket.motif,
        'Brilliant fork',
        pick(bucket.dataset.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.brilliantSacrifice.followups, seed2),
        {
          targetA: m.fork.targetA.shortLabel,
          targetB: m.fork.targetB.shortLabel,
          targetC: m.fork.targetC?.shortLabel || ''
        }
      );
    }
    const isSacrifice = m.hungMovedPiece || m.captured;
    const set = isSacrifice ? COACH_FEEDBACK_DATASET.brilliantSacrifice : COACH_FEEDBACK_DATASET.brilliantTactic;
    return build(
      isSacrifice ? 'brilliant-sacrifice' : 'brilliant-tactic',
      isSacrifice ? 'Sacrifice' : 'Brilliant tactic',
      pick(set.headlines, seed),
      pick(set.followups, seed2)
    );
  }

  // 3. Mating nets: allows mate, missed mate, or forced mate delivered
  if (isError && m.mateAfter !== null && m.mateAfter < 0 && (m.mateBefore === null || m.mateBefore >= 0)) {
    return build(
      'allows-mate',
      'Allows mate',
      pick(COACH_FEEDBACK_DATASET.allowsMate.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.allowsMate.followups, seed2),
      { mate: Math.abs(m.mateAfter) }
    );
  }
  if (isError && m.mateBefore !== null && m.mateBefore > 0 && (m.mateAfter === null || m.mateAfter <= 0)) {
    return build(
      'missed-mate',
      'Missed mate',
      pick(COACH_FEEDBACK_DATASET.missedMate.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedMate.followups, seed2)
    );
  }
  if (isPositive && m.mateAfter !== null && m.mateAfter > 0 && Math.abs(m.mateAfter) <= 8) {
    return build(
      'forced-mate',
      `Mate in ${Math.abs(m.mateAfter)}`,
      pick(COACH_FEEDBACK_DATASET.forcedMate.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.forcedMate.followups, seed2),
      { mate: Math.abs(m.mateAfter) }
    );
  }

  // 4. Positive tactical blows: Double check, Fork (family/royal/knight/pawn/queen), Discovered, Skewer, Pin, Back-rank
  if (isPositive && m.discovered?.kind === 'doubleCheck') {
    return build(
      'double-check',
      'Double check',
      pick(COACH_FEEDBACK_DATASET.doubleCheck.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.doubleCheck.followups, seed2),
      { slider: m.discovered.slider, sliderSquare: m.discovered.sliderSquare }
    );
  }
  if (isPositive && m.fork) {
    const bucket = selectForkBucket(m.fork);
    return build(
      bucket.motif,
      bucket.badge,
      pick(bucket.dataset.headlines, seed),
      pick(bucket.dataset.followups, seed2),
      {
        targetA: m.fork.targetA.shortLabel,
        targetB: m.fork.targetB.shortLabel,
        targetC: m.fork.targetC?.shortLabel || ''
      }
    );
  }
  if (isPositive && m.discovered) {
    const set = m.discovered.kind === 'discoveredCheck'
      ? COACH_FEEDBACK_DATASET.discoveredCheck
      : COACH_FEEDBACK_DATASET.discoveredAttack;
    return build(
      m.discovered.kind === 'discoveredCheck' ? 'discovered-check' : 'discovered-attack',
      m.discovered.kind === 'discoveredCheck' ? 'Discovered check' : 'Discovered attack',
      pick(set.headlines, seed),
      pick(set.followups, seed2),
      {
        slider: m.discovered.slider,
        sliderSquare: m.discovered.sliderSquare,
        target: m.discovered.target
      }
    );
  }
  if (m.brilliantFollowUp) {
    return build(
      'brilliant-followup',
      'Brilliant follow-up',
      pick(COACH_FEEDBACK_DATASET.brilliantFollowUp.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.brilliantFollowUp.followups, seed2)
    );
  }
  if (isPositive && m.pinOrSkewer) {
    if (m.pinOrSkewer.kind === 'skewer') {
      return build(
        'skewer',
        'Skewer',
        pick(COACH_FEEDBACK_DATASET.skewer.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.skewer.followups, seed2),
        { front: m.pinOrSkewer.front, behind: m.pinOrSkewer.behind }
      );
    }
    const isAbs = m.pinOrSkewer.kind === 'absolutePin';
    const set = isAbs ? COACH_FEEDBACK_DATASET.absolutePin : COACH_FEEDBACK_DATASET.relativePin;
    return build(
      isAbs ? 'absolute-pin' : 'pin',
      isAbs ? 'Absolute pin' : 'Pin',
      pick(set.headlines, seed),
      pick(set.followups, seed2),
      { pinned: m.pinOrSkewer.pinned, shielded: m.pinOrSkewer.shielded }
    );
  }
  if (isPositive && m.backRank?.kind === 'backRankThreat') {
    return build(
      'back-rank-threat',
      'Back-rank threat',
      pick(COACH_FEEDBACK_DATASET.backRankThreat.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.backRankThreat.followups, seed2),
      { rank: m.backRank.rank }
    );
  }
  if (isPositive && m.greekGift) {
    return build(
      'greek-gift',
      'Greek gift',
      pick(COACH_FEEDBACK_DATASET.greekGift.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.greekGift.followups, seed2),
      { square: m.greekGift.square }
    );
  }
  if (isPositive && m.intermezzo) {
    return build(
      'intermezzo',
      'Intermezzo',
      pick(COACH_FEEDBACK_DATASET.intermezzo.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.intermezzo.followups, seed2),
      { recaptureSquare: m.intermezzo.recaptureSquare }
    );
  }
  if (isPositive && m.capturingDefender) {
    return build(
      'capturing-defender',
      'Removing defender',
      pick(COACH_FEEDBACK_DATASET.capturingDefender.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.capturingDefender.followups, seed2),
      {
        removedDefender: m.capturingDefender.removedDefender,
        exposedTarget: m.capturingDefender.exposedTarget
      }
    );
  }
  if (isPositive && m.interference) {
    return build(
      'interference',
      'Interference',
      pick(COACH_FEEDBACK_DATASET.interference.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.interference.followups, seed2),
      {
        blockedSlider: m.interference.blockedSlider,
        cutOffPiece: m.interference.cutOffPiece,
        square: m.interference.square
      }
    );
  }
  if (isPositive && m.attraction) {
    return build(
      'attraction',
      'Attraction',
      pick(COACH_FEEDBACK_DATASET.attraction.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.attraction.followups, seed2),
      {
        luredPiece: m.attraction.luredPiece,
        lureSquare: m.attraction.lureSquare,
        sacrificed: m.attraction.sacrificed
      }
    );
  }
  if (isPositive && m.deflection) {
    return build(
      'deflection',
      'Deflection',
      pick(COACH_FEEDBACK_DATASET.deflection.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.deflection.followups, seed2),
      {
        defender: m.deflection.defender,
        guarded: m.deflection.guarded
      }
    );
  }
  if (isPositive && m.overloading) {
    return build(
      'overloading',
      'Overloading',
      pick(COACH_FEEDBACK_DATASET.overloading.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.overloading.followups, seed2),
      {
        defender: m.overloading.defender,
        dutyA: m.overloading.dutyA,
        dutyB: m.overloading.dutyB
      }
    );
  }
  if (isPositive && m.trappedPiece) {
    return build(
      'trapped-piece',
      'Trapped piece',
      pick(COACH_FEEDBACK_DATASET.trappedPiece.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.trappedPiece.followups, seed2),
      { trapped: m.trappedPiece.trapped }
    );
  }
  if (isPositive && m.desperado) {
    return build(
      'desperado',
      'Desperado',
      pick(COACH_FEEDBACK_DATASET.desperado.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.desperado.followups, seed2),
      { piece: m.desperado.piece, captured: m.desperado.captured, to: m.desperado.to }
    );
  }
  if (isPositive && m.exchangeSacrifice) {
    return build(
      'exchange-sacrifice',
      'Exchange sac',
      pick(COACH_FEEDBACK_DATASET.exchangeSacrifice.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.exchangeSacrifice.followups, seed2),
      { captured: m.exchangeSacrifice.captured, square: m.exchangeSacrifice.square }
    );
  }
  if (isPositive && m.xrayAttack) {
    return build(
      'xray-attack',
      'X-ray',
      pick(COACH_FEEDBACK_DATASET.xrayAttack.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.xrayAttack.followups, seed2),
      { through: m.xrayAttack.through, target: m.xrayAttack.target }
    );
  }
  if (isPositive && m.clearance) {
    return build(
      'clearance',
      'Clearance',
      pick(COACH_FEEDBACK_DATASET.clearance.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.clearance.followups, seed2),
      { vacatedSquare: m.clearance.vacatedSquare, incomingMove: m.clearance.incomingMove }
    );
  }
  if (isPositive && m.underpromotion) {
    return build(
      'underpromotion',
      'Underpromotion',
      pick(COACH_FEEDBACK_DATASET.underpromotion.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.underpromotion.followups, seed2),
      { promoted: m.underpromotion.promoted, square: m.underpromotion.square }
    );
  }
  if (isPositive && m.enPassant) {
    return build(
      'en-passant',
      'En passant',
      pick(COACH_FEEDBACK_DATASET.enPassant.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.enPassant.followups, seed2)
    );
  }

  // 5. Error-specific tactical & sequence explanations (full Lichess tactic taxonomy for allowed & missed tactics!)
  if (isError && m.allowedBackRank) {
    return build(
      'allowed-back-rank',
      'Back-rank danger',
      pick(COACH_FEEDBACK_DATASET.allowedBackRank.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.allowedBackRank.followups, seed2),
      { rank: m.allowedBackRank.rank }
    );
  }
  if (isError && m.allowedFork) {
    return build(
      'allowed-fork',
      'Walks into fork',
      pick(COACH_FEEDBACK_DATASET.allowedFork.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.allowedFork.followups, seed2),
      {
        forkKind: forkKindLabel(m.allowedFork),
        targetA: m.allowedFork.targetA.shortLabel,
        targetB: m.allowedFork.targetB.shortLabel
      }
    );
  }
  if (isError && m.allowedDiscovered) {
    return build(
      'allowed-discovered',
      'Allows discovered',
      pick(COACH_FEEDBACK_DATASET.allowedDiscovered.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.allowedDiscovered.followups, seed2),
      { slider: m.allowedDiscovered.slider, target: m.allowedDiscovered.target }
    );
  }
  if (isError && m.allowedPinOrSkewer) {
    if (m.allowedPinOrSkewer.kind === 'skewer') {
      return build(
        'allowed-skewer',
        'Allows skewer',
        pick(COACH_FEEDBACK_DATASET.allowedSkewer.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.allowedSkewer.followups, seed2),
        { front: m.allowedPinOrSkewer.front, behind: m.allowedPinOrSkewer.behind }
      );
    }
    return build(
      'allowed-pin',
      'Allows pin',
      pick(COACH_FEEDBACK_DATASET.allowedPin.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.allowedPin.followups, seed2),
      { pinned: m.allowedPinOrSkewer.pinned, shielded: m.allowedPinOrSkewer.shielded }
    );
  }
  if (isError && m.missedBackRank && m.bestSan) {
    return build(
      'missed-back-rank',
      'Missed back rank',
      pick(COACH_FEEDBACK_DATASET.missedBackRank.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedBackRank.followups, seed2),
      { rank: m.missedBackRank.rank }
    );
  }
  if (isError && m.missedFork && m.bestSan) {
    return build(
      'missed-fork',
      'Missed fork',
      pick(COACH_FEEDBACK_DATASET.missedFork.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedFork.followups, seed2),
      {
        forkKind: forkKindLabel(m.missedFork),
        targetA: m.missedFork.targetA.shortLabel,
        targetB: m.missedFork.targetB.shortLabel
      }
    );
  }
  if (isError && m.missedDiscovered && m.bestSan) {
    return build(
      'missed-discovered',
      'Missed discovered',
      pick(COACH_FEEDBACK_DATASET.missedDiscovered.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedDiscovered.followups, seed2),
      {
        slider: m.missedDiscovered.slider,
        sliderSquare: m.missedDiscovered.sliderSquare,
        target: m.missedDiscovered.target
      }
    );
  }
  if (isError && m.missedPinOrSkewer && m.bestSan) {
    if (m.missedPinOrSkewer.kind === 'skewer') {
      return build(
        'missed-skewer',
        'Missed skewer',
        pick(COACH_FEEDBACK_DATASET.missedSkewer.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.missedSkewer.followups, seed2),
        { front: m.missedPinOrSkewer.front, behind: m.missedPinOrSkewer.behind }
      );
    }
    return build(
      'missed-pin',
      'Missed pin',
      pick(COACH_FEEDBACK_DATASET.missedPin.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedPin.followups, seed2),
      { pinned: m.missedPinOrSkewer.pinned, shielded: m.missedPinOrSkewer.shielded }
    );
  }
  if (isError && m.missedRemovingDefender && m.bestSan) {
    return build(
      'missed-removing-defender',
      'Missed tactic',
      pick(COACH_FEEDBACK_DATASET.missedRemovingDefender.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedRemovingDefender.followups, seed2),
      {
        removedDefender: m.missedRemovingDefender.removedDefender,
        exposedTarget: m.missedRemovingDefender.exposedTarget
      }
    );
  }
  if (isError && m.allowedTrappedPiece && m.replySan) {
    return build(
      'allowed-trapped-piece',
      'Allows trap',
      pick(COACH_FEEDBACK_DATASET.allowedTrappedPiece.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.allowedTrappedPiece.followups, seed2),
      { trapped: m.allowedTrappedPiece.trapped }
    );
  }
  if (isError && m.allowedDeflection && m.replySan) {
    return build(
      'allowed-deflection',
      'Allows deflection',
      pick(COACH_FEEDBACK_DATASET.allowedDeflection.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.allowedDeflection.followups, seed2),
      { defender: m.allowedDeflection.defender, guarded: m.allowedDeflection.guarded }
    );
  }
  if (isError && m.allowedOverloading && m.replySan) {
    return build(
      'allowed-overloading',
      'Allows overload',
      pick(COACH_FEEDBACK_DATASET.allowedOverloading.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.allowedOverloading.followups, seed2),
      {
        defender: m.allowedOverloading.defender,
        dutyA: m.allowedOverloading.dutyA,
        dutyB: m.allowedOverloading.dutyB
      }
    );
  }
  if (isError && m.missedTrappedPiece && m.bestSan) {
    return build(
      'missed-trapped-piece',
      'Missed trap',
      pick(COACH_FEEDBACK_DATASET.missedTrappedPiece.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedTrappedPiece.followups, seed2),
      { trapped: m.missedTrappedPiece.trapped }
    );
  }
  if (isError && m.missedDeflection && m.bestSan) {
    return build(
      'missed-deflection',
      'Missed deflection',
      pick(COACH_FEEDBACK_DATASET.missedDeflection.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedDeflection.followups, seed2),
      { defender: m.missedDeflection.defender, guarded: m.missedDeflection.guarded }
    );
  }
  if (isError && m.missedOverloading && m.bestSan) {
    return build(
      'missed-overloading',
      'Missed overload',
      pick(COACH_FEEDBACK_DATASET.missedOverloading.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedOverloading.followups, seed2),
      {
        defender: m.missedOverloading.defender,
        dutyA: m.missedOverloading.dutyA,
        dutyB: m.missedOverloading.dutyB
      }
    );
  }
  if (isError && m.missedIntermezzo && m.bestSan) {
    return build(
      'missed-intermezzo',
      'Missed intermezzo',
      pick(COACH_FEEDBACK_DATASET.missedIntermezzo.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedIntermezzo.followups, seed2),
      { recaptureSquare: m.missedIntermezzo.recaptureSquare }
    );
  }
  if (['mistake', 'miss', 'blunder'].includes(m.type) && m.hungMovedPiece) {
    return build(
      'hanging-piece',
      'Hanging piece',
      pick(COACH_FEEDBACK_DATASET.hungMovedPiece.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.hungMovedPiece.followups, seed2)
    );
  }
  if (['mistake', 'miss', 'blunder'].includes(m.type) && m.missedFreePiece && m.bestSan) {
    return build(
      'missed-free-piece',
      'Missed capture',
      pick(COACH_FEEDBACK_DATASET.missedFreePiece.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedFreePiece.followups, seed2),
      { captured: m.missedFreePiece }
    );
  }
  if (['mistake', 'blunder'].includes(m.type) && m.hungOtherPiece) {
    return build(
      'hung-other-piece',
      'Undefended piece',
      pick(COACH_FEEDBACK_DATASET.hungOtherPiece.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.hungOtherPiece.followups, seed2),
      { hungPiece: m.hungOtherPiece.piece, hungSquare: m.hungOtherPiece.square }
    );
  }
  if (m.missedPunishment) {
    return build(
      'missed-punishment',
      'Missed refutation',
      pick(COACH_FEEDBACK_DATASET.missedPunishment.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.missedPunishment.followups, seed2)
    );
  }
  if (m.consecutiveErrors) {
    return build(
      'consecutive-errors',
      'Reset focus',
      pick(COACH_FEEDBACK_DATASET.consecutiveErrors.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.consecutiveErrors.followups, seed2)
    );
  }

  // 6. Multi-move positive sequence patterns: Fork conversion, Brilliant follow-up, Fork setup, Momentum turnaround, Blunder punishment
  if (isPositive && m.forkConversion) {
    return build(
      'fork-conversion',
      'Fork cashed in',
      pick(COACH_FEEDBACK_DATASET.forkConversion.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.forkConversion.followups, seed2),
      {
        prev2San: m.forkConversion.prev2San,
        captured: m.forkConversion.captured,
        to: m.forkConversion.to
      }
    );
  }
  if (isPositive && m.forkSetup) {
    return build(
      'fork-setup',
      'Fork threat',
      pick(COACH_FEEDBACK_DATASET.forkSetup.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.forkSetup.followups, seed2),
      {
        forkSquare: m.forkSetup.forkSquare,
        threatMove: m.forkSetup.threatMove,
        targetA: m.forkSetup.fork.targetA.shortLabel,
        targetB: m.forkSetup.fork.targetB.shortLabel
      }
    );
  }
  if (m.momentumTurnaround) {
    return build(
      'momentum-turnaround',
      'Turnaround',
      pick(COACH_FEEDBACK_DATASET.momentumTurnaround.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.momentumTurnaround.followups, seed2)
    );
  }
  if (m.punishedBlunder) {
    return build(
      'punished-blunder',
      'Punished slip',
      pick(COACH_FEEDBACK_DATASET.punishedBlunder.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.punishedBlunder.followups, seed2)
    );
  }

  // 7. Opening sequence patterns & Opening book moves
  if (isPositive && m.openingPattern && COACH_FEEDBACK_DATASET[m.openingPattern]) {
    const set = COACH_FEEDBACK_DATASET[m.openingPattern];
    const badge = m.openingPattern === 'openingFriedLiver'
      ? 'Fried Liver attack'
      : m.openingPattern === 'openingScholarsThreat'
        ? 'Early queen raid'
        : 'Englund Gambit';
    return build(m.openingPattern, badge, pick(set.headlines, seed), pick(set.followups, seed2));
  }
  if (m.type === 'book') {
    const headline = openingName
      ? pick(COACH_FEEDBACK_DATASET.book.headlines, seed)
      : pick(COACH_FEEDBACK_DATASET.book.genericHeadlines, seed);
    return build('book', 'Book theory', headline, pick(COACH_FEEDBACK_DATASET.book.followups, seed2));
  }

  // 8. Positive positional, structural & sequence highlights
  if (isPositive && m.isPromotion) {
    return build(
      'promotion',
      'Promotion',
      pick(COACH_FEEDBACK_DATASET.promotion.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.promotion.followups, seed2)
    );
  }
  if (isPositive && m.wonFreePiece) {
    return build(
      'won-free-piece',
      'Free piece',
      pick(COACH_FEEDBACK_DATASET.wonFreePiece.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.wonFreePiece.followups, seed2),
      { captured: m.wonFreePiece }
    );
  }
  if (isPositive && m.queenTrade) {
    const set = m.queenTrade.ahead ? COACH_FEEDBACK_DATASET.queenTradeAhead : COACH_FEEDBACK_DATASET.queenTradeEven;
    return build(
      'queen-trade',
      m.queenTrade.ahead ? 'Simplification' : 'Queen trade',
      pick(set.headlines, seed),
      pick(set.followups, seed2)
    );
  }
  if (isPositive && m.oppositeSideCastling) {
    return build(
      'opposite-castling',
      'Opposite castling',
      pick(COACH_FEEDBACK_DATASET.oppositeSideCastling.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.oppositeSideCastling.followups, seed2)
    );
  }
  if (isPositive && m.isCastling) {
    return build(
      'castling',
      'King safety',
      pick(COACH_FEEDBACK_DATASET.castling.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.castling.followups, seed2)
    );
  }
  if (isPositive && m.doubledRooks) {
    return build(
      'doubled-rooks',
      'Rook battery',
      pick(COACH_FEEDBACK_DATASET.doubledRooks.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.doubledRooks.followups, seed2),
      { file: m.doubledRooks.file }
    );
  }
  if (isPositive && m.isRookSeventh) {
    return build(
      'rook-seventh',
      '7th rank',
      pick(COACH_FEEDBACK_DATASET.rookSeventh.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.rookSeventh.followups, seed2)
    );
  }
  if (isPositive && m.isPassedPawn) {
    return build(
      'passed-pawn',
      'Passed pawn',
      pick(COACH_FEEDBACK_DATASET.passedPawn.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.passedPawn.followups, seed2)
    );
  }
  if (isPositive && m.endgameKingActivity) {
    return build(
      'endgame-king',
      'Active king',
      pick(COACH_FEEDBACK_DATASET.endgameKingActivity.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.endgameKingActivity.followups, seed2)
    );
  }
  if (isPositive && m.isRecapture) {
    return build(
      'recapture',
      'Recapture',
      pick(COACH_FEEDBACK_DATASET.recaptureSequence.headlines, seed),
      pick(COACH_FEEDBACK_DATASET.recaptureSequence.followups, seed2)
    );
  }

  // 8b. Position-Evaluator Driven Coaching (structural, strategic, opening & endgame signals)
  const ps = m.positional?.signals || {};
  if (isError) {
    if (ps.allowsPassedPawn) {
      return build(
        'allows-passed-pawn',
        'Passed pawn allowed',
        pick(COACH_FEEDBACK_DATASET.allowsPassedPawn.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.allowsPassedPawn.followups, seed2),
        { passerSquare: ps.allowsPassedPawn.square }
      );
    }
    if (ps.allowsOutpost && m.replySan) {
      return build(
        'allows-outpost',
        'Allows outpost',
        pick(COACH_FEEDBACK_DATASET.allowsOutpost.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.allowsOutpost.followups, seed2)
      );
    }
    if (ps.missedPassedPawn && m.bestSan) {
      return build(
        'missed-passed-pawn',
        'Missed passer',
        pick(COACH_FEEDBACK_DATASET.missedPassedPawn.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.missedPassedPawn.followups, seed2),
        { passerSquare: ps.missedPassedPawn.square }
      );
    }
    if (ps.damagesKingShield) {
      return build(
        'damaged-king-shield',
        'King shield weakened',
        pick(COACH_FEEDBACK_DATASET.damagesKingShield.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.damagesKingShield.followups, seed2)
      );
    }
    if (ps.doublesOwnPawns) {
      return build(
        'doubled-pawns',
        'Doubled pawns',
        pick(COACH_FEEDBACK_DATASET.doublesOwnPawns.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.doublesOwnPawns.followups, seed2),
        { file: ps.doublesOwnPawns.file }
      );
    }
    if (ps.isolatesOwnPawn) {
      return build(
        'isolated-pawn',
        'Isolated pawn',
        pick(COACH_FEEDBACK_DATASET.isolatesOwnPawn.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.isolatesOwnPawn.followups, seed2),
        { file: ps.isolatesOwnPawn.file }
      );
    }
    if (ps.bishopPairLost) {
      return build(
        'bishop-pair-lost',
        'Lost bishop pair',
        pick(COACH_FEEDBACK_DATASET.bishopPairLost.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.bishopPairLost.followups, seed2)
      );
    }
    if (ps.tradeMistakeBehind && ['mistake', 'miss', 'blunder'].includes(m.type)) {
      return build(
        'trade-behind',
        'Unfavorable trade',
        pick(COACH_FEEDBACK_DATASET.tradeMistakeBehind.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.tradeMistakeBehind.followups, seed2)
      );
    }
    if (ps.earlyQueenWarning) {
      return build(
        'early-queen',
        'Early queen',
        pick(COACH_FEEDBACK_DATASET.earlyQueenWarning.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.earlyQueenWarning.followups, seed2)
      );
    }
    if (ps.openingRepeatMove) {
      return build(
        'opening-repeat',
        'Repeated move',
        pick(COACH_FEEDBACK_DATASET.openingRepeatMove.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.openingRepeatMove.followups, seed2)
      );
    }
    if (ps.kingStuckCenter) {
      return build(
        'king-stuck-center',
        'Uncastled king',
        pick(COACH_FEEDBACK_DATASET.kingStuckCenter.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.kingStuckCenter.followups, seed2)
      );
    }
    if (ps.knightOnRim) {
      return build(
        'knight-on-rim',
        'Edge knight',
        pick(COACH_FEEDBACK_DATASET.knightOnRim.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.knightOnRim.followups, seed2)
      );
    }
    if (ps.passiveRetreat) {
      return build(
        'passive-retreat',
        'Passive retreat',
        pick(COACH_FEEDBACK_DATASET.passiveRetreat.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.passiveRetreat.followups, seed2)
      );
    }
  }

  if (isPositive) {
    if (ps.drawByStalemate) {
      return build(
        'draw-stalemate',
        'Stalemate',
        pick(COACH_FEEDBACK_DATASET.drawByStalemate.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.drawByStalemate.followups, seed2)
      );
    }
    if (ps.drawByInsufficientMaterial) {
      return build(
        'draw-insufficient-material',
        'Draw',
        pick(COACH_FEEDBACK_DATASET.drawByInsufficientMaterial.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.drawByInsufficientMaterial.followups, seed2)
      );
    }
    if (ps.drawByFiftyMove) {
      return build(
        'draw-fifty-move',
        '50-move draw',
        pick(COACH_FEEDBACK_DATASET.drawByFiftyMove.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.drawByFiftyMove.followups, seed2)
      );
    }
    if (ps.drawByRepetition) {
      return build(
        'draw-repetition',
        'Repetition draw',
        pick(COACH_FEEDBACK_DATASET.drawByRepetition.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.drawByRepetition.followups, seed2)
      );
    }
    if (ps.drawOther) {
      return build(
        'draw',
        'Draw',
        pick(COACH_FEEDBACK_DATASET.drawOther.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.drawOther.followups, seed2)
      );
    }
    if (ps.createsPassedPawn) {
      return build(
        'creates-passed-pawn',
        'Passed pawn',
        pick(COACH_FEEDBACK_DATASET.createsPassedPawn.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.createsPassedPawn.followups, seed2),
        { passerSquare: ps.createsPassedPawn.square }
      );
    }
    if (ps.connectedPassedPawns) {
      return build(
        'connected-passers',
        'Connected passers',
        pick(COACH_FEEDBACK_DATASET.connectedPassedPawns.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.connectedPassedPawns.followups, seed2),
        { pairA: ps.connectedPassedPawns[0], pairB: ps.connectedPassedPawns[1] }
      );
    }
    if (ps.rookBehindPasser) {
      return build(
        'rook-behind-passer',
        'Rook behind passer',
        pick(COACH_FEEDBACK_DATASET.rookBehindPasser.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.rookBehindPasser.followups, seed2),
        { passerSquare: ps.rookBehindPasser.square, file: ps.rookBehindPasser.file }
      );
    }
    if (ps.bishopPairGained) {
      return build(
        'bishop-pair',
        'Bishop pair',
        pick(COACH_FEEDBACK_DATASET.bishopPairGained.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.bishopPairGained.followups, seed2)
      );
    }
    if (ps.knightOutpost) {
      return build(
        'knight-outpost',
        'Outpost',
        pick(COACH_FEEDBACK_DATASET.knightOutpost.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.knightOutpost.followups, seed2),
        { outpostSquare: ps.knightOutpost.square }
      );
    }
    if (ps.prophylaxis) {
      return build(
        'prophylaxis',
        'Prophylaxis',
        pick(COACH_FEEDBACK_DATASET.prophylaxis.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.prophylaxis.followups, seed2)
      );
    }
    if (ps.batteryAlignment) {
      return build(
        'battery',
        'Battery',
        pick(COACH_FEEDBACK_DATASET.batteryAlignment.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.batteryAlignment.followups, seed2),
        { partner: ps.batteryAlignment.partner, line: ps.batteryAlignment.line }
      );
    }
    if (ps.connectedRooks) {
      return build(
        'connected-rooks',
        'Connected rooks',
        pick(COACH_FEEDBACK_DATASET.connectedRooks.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.connectedRooks.followups, seed2)
      );
    }
    if (ps.rookOpenFile) {
      return build(
        'rook-open-file',
        'Open file',
        pick(COACH_FEEDBACK_DATASET.rookOpenFile.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.rookOpenFile.followups, seed2),
        { file: ps.rookOpenFile.file }
      );
    }
    if (ps.rookHalfOpenFile) {
      return build(
        'rook-half-open-file',
        'Half-open file',
        pick(COACH_FEEDBACK_DATASET.rookHalfOpenFile.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.rookHalfOpenFile.followups, seed2),
        { file: ps.rookHalfOpenFile.file }
      );
    }
    if (ps.attackingKingFile) {
      return build(
        'attacking-king-file',
        'King attack',
        pick(COACH_FEEDBACK_DATASET.attackingKingFile.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.attackingKingFile.followups, seed2)
      );
    }
    if (ps.pawnStorm) {
      return build(
        'pawn-storm',
        'Pawn storm',
        pick(COACH_FEEDBACK_DATASET.pawnStorm.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.pawnStorm.followups, seed2)
      );
    }
    if (ps.centralBreak) {
      return build(
        'central-break',
        'Central break',
        pick(COACH_FEEDBACK_DATASET.centralBreak.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.centralBreak.followups, seed2)
      );
    }
    if (ps.repairsDoubledPawns) {
      return build(
        'repairs-doubled',
        'Structure repaired',
        pick(COACH_FEEDBACK_DATASET.repairsDoubledPawns.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.repairsDoubledPawns.followups, seed2),
        { file: ps.repairsDoubledPawns.file }
      );
    }
    if (ps.targetsWeakPawn) {
      return build(
        'targets-weak-pawn',
        'Target weakness',
        pick(COACH_FEEDBACK_DATASET.targetsWeakPawn.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.targetsWeakPawn.followups, seed2),
        { weakKind: ps.targetsWeakPawn.kind, weakSquare: ps.targetsWeakPawn.square }
      );
    }
    if (ps.blocksOpenFile) {
      return build(
        'blocks-open-file',
        'Blocks file',
        pick(COACH_FEEDBACK_DATASET.blocksOpenFile.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.blocksOpenFile.followups, seed2),
        { file: ps.blocksOpenFile.file, blockedPiece: ps.blocksOpenFile.piece }
      );
    }
    if (ps.badBishopTrade) {
      return build(
        'bad-bishop-trade',
        'Smart trade',
        pick(COACH_FEEDBACK_DATASET.badBishopTrade.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.badBishopTrade.followups, seed2)
      );
    }
    if (ps.fianchetto) {
      return build(
        'fianchetto',
        'Fianchetto',
        pick(COACH_FEEDBACK_DATASET.fianchetto.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.fianchetto.followups, seed2)
      );
    }
    if (ps.kingLuft) {
      return build(
        'king-luft',
        'King luft',
        pick(COACH_FEEDBACK_DATASET.kingLuft.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.kingLuft.followups, seed2)
      );
    }
    if (ps.kingSafetyImproved) {
      return build(
        'king-safety',
        'King safety',
        pick(COACH_FEEDBACK_DATASET.kingSafetyImproved.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.kingSafetyImproved.followups, seed2)
      );
    }
    if (ps.endgameKingOpposition) {
      return build(
        'opposition',
        'Opposition',
        pick(COACH_FEEDBACK_DATASET.endgameKingOpposition.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.endgameKingOpposition.followups, seed2)
      );
    }
    if (ps.endgameSimplification) {
      return build(
        'simplification',
        'Simplification',
        pick(COACH_FEEDBACK_DATASET.endgameSimplification.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.endgameSimplification.followups, seed2)
      );
    }
    if (ps.oppositeBishopsEndgame) {
      return build(
        'opposite-bishops',
        'Opposite bishops',
        pick(COACH_FEEDBACK_DATASET.oppositeBishopsEndgame.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.oppositeBishopsEndgame.followups, seed2)
      );
    }
    if (ps.convertsMaterialEdge && ['best', 'great'].includes(m.type)) {
      return build(
        'converts-edge',
        'Clean conversion',
        pick(COACH_FEEDBACK_DATASET.convertsMaterialEdge.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.convertsMaterialEdge.followups, seed2)
      );
    }
    if (ps.centralizesPiece) {
      return build(
        'centralizes',
        'Centralized',
        pick(COACH_FEEDBACK_DATASET.centralizesPiece.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.centralizesPiece.followups, seed2)
      );
    }
    if (ps.openingDevelopment) {
      return build(
        'opening-dev',
        'Development',
        pick(COACH_FEEDBACK_DATASET.openingDevelopment.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.openingDevelopment.followups, seed2)
      );
    }
    if (ps.spaceExpansion) {
      return build(
        'space-gain',
        'Space',
        pick(COACH_FEEDBACK_DATASET.spaceExpansion.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.spaceExpansion.followups, seed2)
      );
    }
    if (ps.mobilityBoost && ['best', 'great', 'excellent'].includes(m.type)) {
      return build(
        'mobility-boost',
        'Active play',
        pick(COACH_FEEDBACK_DATASET.mobilityBoost.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.mobilityBoost.followups, seed2)
      );
    }
    if (ps.pawnMajority && m.positional?.phase === 'endgame') {
      return build(
        'pawn-majority',
        'Pawn majority',
        pick(COACH_FEEDBACK_DATASET.pawnMajority.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.pawnMajority.followups, seed2),
        { majoritySide: ps.pawnMajority }
      );
    }
    if (ps.givesCheck && ['best', 'great', 'excellent'].includes(m.type)) {
      return build(
        'gives-check',
        'Check',
        pick(COACH_FEEDBACK_DATASET.givesCheck.headlines, seed),
        pick(COACH_FEEDBACK_DATASET.givesCheck.followups, seed2)
      );
    }
  }

  // 9. Classification-specific varied feedback pools (with positional note enrichment)
  const enrich = (motif, badge, headlineTpl, followupTpl) => {
    const base = build(motif, badge, headlineTpl, followupTpl);
    const note = buildPositionalNote(m.positional, `${base.headline} ${base.followup}`, 1);
    if (!note) return base;
    const followup = base.followup ? `${base.followup} ${note}` : note;
    return { ...base, followup, summary: `${base.headline} ${followup}` };
  };

  if (m.type === 'only-move') {
    return enrich('only-move', 'Only move', pick(COACH_FEEDBACK_DATASET.onlyMove.headlines, seed), pick(COACH_FEEDBACK_DATASET.onlyMove.followups, seed2));
  }
  if (m.type === 'great') {
    return enrich('great', 'Key move', pick(COACH_FEEDBACK_DATASET.great.headlines, seed), pick(COACH_FEEDBACK_DATASET.great.followups, seed2));
  }
  if (m.type === 'best') {
    let pool = COACH_FEEDBACK_DATASET.best.headlines;
    if (m.isCheck) pool = COACH_FEEDBACK_DATASET.best.checkHeadlines;
    else if (m.captured) pool = COACH_FEEDBACK_DATASET.best.captureHeadlines;
    else if (m.isDeveloping) pool = COACH_FEEDBACK_DATASET.best.developHeadlines;
    else if (m.isCentralPush) pool = COACH_FEEDBACK_DATASET.best.centerHeadlines;
    return enrich('best', '', pick(pool, seed), pick(COACH_FEEDBACK_DATASET.best.followups, seed2));
  }
  if (m.type === 'excellent') {
    const followup = m.bestSan
      ? COACH_FEEDBACK_DATASET.excellent.followups[1]
      : pick([COACH_FEEDBACK_DATASET.excellent.followups[0], COACH_FEEDBACK_DATASET.excellent.followups[2]], seed2);
    return enrich('excellent', '', pick(COACH_FEEDBACK_DATASET.excellent.headlines, seed), followup);
  }
  if (m.type === 'good') {
    const headline = m.bestSan
      ? pick(COACH_FEEDBACK_DATASET.good.headlines.slice(1), seed)
      : COACH_FEEDBACK_DATASET.good.headlines[0];
    const followup = m.bestSan ? pick(COACH_FEEDBACK_DATASET.good.followups, seed2) : '';
    return enrich('good', '', headline, followup);
  }
  if (m.type === 'inaccuracy') {
    return enrich('inaccuracy', '', pick(COACH_FEEDBACK_DATASET.inaccuracy.headlines, seed), pick(COACH_FEEDBACK_DATASET.inaccuracy.followups, seed2));
  }
  if (m.type === 'mistake') {
    return enrich('mistake', '', pick(COACH_FEEDBACK_DATASET.mistake.headlines, seed), pick(COACH_FEEDBACK_DATASET.mistake.followups, seed2));
  }
  if (m.type === 'miss') {
    return enrich('miss', '', pick(COACH_FEEDBACK_DATASET.miss.headlines, seed), pick(COACH_FEEDBACK_DATASET.miss.followups, seed2));
  }
  if (m.type === 'blunder') {
    return enrich('blunder', '', pick(COACH_FEEDBACK_DATASET.blunder.headlines, seed), pick(COACH_FEEDBACK_DATASET.blunder.followups, seed2));
  }

  return build('played', '', `${m.san || 'This move'} was played.`, m.bestSan ? `Compare this with ${m.bestSan}.` : '');
}

// Public entry point: runs the detector/templates above, then rewrites any
// positional claim the actual board does not support (bishop pair, passed
// pawns, forced-mate wording) so deterministic comments stay factually true.
export function generateCoachFeedback(record, context = {}) {
  const result = generateCoachFeedbackRaw(record, context);
  if (!result || typeof result !== 'object') return result;
  const san = String(record?.san || '');
  const uci = String(record?.uci || '');
  const piece = /^[a-h]/.test(san) ? 'p'
    : /^N/.test(san) ? 'n'
      : /^B/.test(san) ? 'b'
        : /^R/.test(san) ? 'r'
          : /^Q/.test(san) ? 'q'
            : (/^K/.test(san) || /^O-O/.test(san)) ? 'k' : '';
  const to = /^[a-h][1-8][a-h][1-8]/.test(uci) ? uci.slice(2, 4) : '';
  const move = { color: record?.color, san, piece, to };
  const options = { fenBefore: record?.prevFen || '', fenAfter: record?.fen || '', move };
  const headline = sanitizeFeedbackClaims(result.headline, options);
  const followup = sanitizeFeedbackClaims(result.followup, options);
  const summary = followup ? `${headline} ${followup}` : headline;
  return { ...result, headline, followup, summary };
}

// Plain chess-concept answers for the built-in offline coach. These keep the
// local coach useful for general chess questions without pretending they are
// data lookups or returning a profile status sentence.
export const LOCAL_CHESS_CONCEPTS = Object.freeze([
  { pattern: /\bfork(s|ing|ed)?\b/i, answer: 'A fork is a move that attacks two or more enemy pieces at once. Because the opponent can usually save only one of them, a fork often wins material. Knights are especially good at forks because their attacks cannot be blocked.' },
  { pattern: /\bpin(s|ned|ning)?\b/i, answer: 'A pin attacks a piece that cannot move without exposing something more valuable behind it. An absolute pin targets a piece shielding the king, so that piece cannot legally move. A relative pin lets the piece move, but at a cost.' },
  { pattern: /\bskewer(s|ing|ed)?\b/i, answer: 'A skewer attacks a valuable piece and forces it to move, revealing a less valuable piece behind it. Think of it as a pin in reverse: the bigger piece is in front.' },
  { pattern: /\bdiscovered (attack|check)s?\b/i, answer: 'A discovered attack happens when you move one piece out of the way so another piece behind it suddenly attacks the enemy. If the moving piece also creates a threat, the opponent may not be able to meet both.' },
  { pattern: /\bdouble check\b/i, answer: 'A double check is a check from two pieces at the same time. The opponent cannot block or capture both attackers with one move, so the king must move. It is one of the strongest tactical patterns.' },
  { pattern: /\bcheckmate\b|\bwhat is mate\b/i, answer: 'Checkmate is a position where the king is in check and has no legal way to escape: it cannot move to safety, block the check, or capture the checking piece. The game ends immediately.' },
  { pattern: /\bcastl(e|ing)\b/i, answer: 'Castling is a special king move where the king moves two squares toward a rook and the rook jumps to the square the king crossed. You need clear squares between them, and neither the king nor that rook may have moved yet.' },
  { pattern: /\ben passant\b/i, answer: 'En passant is a special pawn capture. If an enemy pawn moves two squares forward and lands beside your pawn on the fifth rank, your pawn may capture it as if it had moved only one square.' },
  { pattern: /\bpromot(e|ion|ing)\b/i, answer: 'Promotion happens when a pawn reaches the far rank. You replace it with a queen, rook, bishop, or knight. A queen is usually best, but a knight can sometimes give an immediate check or fork.' },
  { pattern: /\bopposition\b/i, answer: 'The opposition is a king-and-pawn endgame idea. The kings face each other with one square between them, and the side that must move away first gives ground. Put your opponent in opposition to escort your pawn forward.' },
  { pattern: /\bprophylaxis\b/i, answer: 'Prophylaxis means stopping your opponent’s plan before it starts. Ask what they would play if they moved again, then choose a move that prevents it while improving your own position.' },
  { pattern: /\bzugzwang\b/i, answer: 'Zugzwang is a position where a player would prefer to pass, because every legal move makes their position worse. It is most common in king-and-pawn endgames.' },
  { pattern: /\boutpost\b/i, answer: 'An outpost is a safe square for a knight, usually on the opponent’s half of the board, protected by your pawn and impossible for enemy pawns to attack. A knight on an outpost can dominate the position.' },
  { pattern: /\bopen file\b/i, answer: 'An open file is a file with no pawns on it. A rook placed on an open file can attack along the whole file and is often strongest when it can enter the seventh rank.' },
  { pattern: /\btempo\b/i, answer: 'A tempo is one unit of time, or one move. Gaining a tempo means making a useful move while forcing your opponent to spend a move responding.' },
  { pattern: /\bgambit\b/i, answer: 'A gambit is an opening where one side offers material, usually a pawn, to gain faster development or open lines. Accepting the material can be dangerous if you fall behind in development.' },
  { pattern: /\bbishop pair\b/i, answer: 'The bishop pair means keeping both your light-squared and dark-squared bishops while your opponent does not. Together they cover every square color and grow stronger as the board opens up.' },
  { pattern: /\bpassed pawn\b|\bpasser\b/i, answer: 'A passed pawn has no enemy pawns ahead of it on the same or adjacent files. It can march straight toward promotion and often ties down enemy pieces to blockade it.' },
  { pattern: /\bisolated pawn\b|\biqp\b/i, answer: 'An isolated pawn has no friendly pawns on the neighboring files, so it can never be defended by another pawn. Pieces must protect it, though it can give you active open files in exchange.' },
  { pattern: /\bdoubled pawns?\b/i, answer: 'Doubled pawns sit on the same file after a capture. They can be weaker because they cannot protect each other and leave holes beside them, though they sometimes open useful files for rooks.' },
  { pattern: /\bfianchetto\b/i, answer: 'A fianchetto develops a bishop to b2, g2, b7, or g7 behind a pushed knight pawn. From there, the bishop controls the long diagonal and helps guard the castled king.' },
  { pattern: /\bluft\b/i, answer: 'Luft is an escape square created for a castled king by pushing a shield pawn (like h3 or g3). It prevents surprise back-rank checkmates.' },
  { pattern: /\bback[- ]rank mate\b/i, answer: 'A back-rank mate happens when a rook or queen checks a king trapped on the 1st or 8th rank behind its own unmoved pawns. Creating luft or keeping a heavy defender stops it.' },
  { pattern: /\bsmothered mate\b/i, answer: 'A smothered mate is a checkmate delivered by a knight when the enemy king is completely boxed in by its own pieces and has zero escape squares.' },
  { pattern: /\bdeflection\b/i, answer: 'Deflection forces an enemy piece away from an important defensive job, leaving whatever it was guarding vulnerable.' },
  { pattern: /\battraction\b|\bdecoy\b/i, answer: 'Attraction (or a decoy) lures an enemy piece—often the king or queen—onto a bad square where a fork, skewer, or checkmate awaits.' },
  { pattern: /\boverload(ing|ed)?\b/i, answer: 'Overloading exploits a defender that has too many jobs at once. Attacking both of its duties forces it to abandon one of them.' },
  { pattern: /\binterference\b/i, answer: 'Interference places a piece between an enemy slider (bishop, rook, or queen) and the piece or square it defends, breaking the defensive line.' },
  { pattern: /\bintermezzo\b|\bzwischenzug\b/i, answer: 'An intermezzo (in-between move) inserts a surprise check or stronger threat before making an expected recapture, often gaining a decisive tempo or piece.' },
  { pattern: /\bdesperado\b/i, answer: 'A desperado happens when a doomed piece captures as much material as possible before getting taken, instead of going down for nothing.' },
  { pattern: /\bclearance\b/i, answer: 'A clearance move vacates a square or line so a stronger friendly piece can step into it with tempo or check.' },
  { pattern: /\bgreek gift\b/i, answer: 'The Greek Gift is the classic Bxh7+ (or Bxh2+) bishop sacrifice against a castled king to rip open its pawn shelter and launch a knight-and-queen attack.' },
  { pattern: /\bexchange sacrifice\b/i, answer: 'An exchange sacrifice trades a rook (5 points) for a bishop or knight (3 points) to win lasting positional compensation, such as a monster outpost, ruined pawns, or a king attack.' },
  { pattern: /\bbattery\b/i, answer: 'A battery lines up two friendly sliding pieces on the same file, rank, or diagonal—like doubled rooks or a queen and bishop—to multiply attacking force.' },
  { pattern: /\bseventh rank\b|\b7th rank\b/i, answer: 'Putting a rook on the 7th rank (or 2nd for Black) attacks pawns from behind and traps the enemy king on the back rank. Doubled rooks on the 7th are often crushing.' },
  { pattern: /\bsimplif(y|ication)\b/i, answer: 'Simplification means trading pieces to lower tactical complexity. When you are ahead in material, trading pieces makes the win much easier—when behind, try to keep pieces on.' },
  { pattern: /\bstalemate\b/i, answer: 'Stalemate is a draw when the side to move is NOT in check yet has zero legal moves. When winning easily, always leave the opponent a legal move or deliver check.' },
  { pattern: /\bopposite[- ]colored bishops\b/i, answer: 'Opposite-colored bishops happen when each side has one bishop patrolling opposite square colors. In endgames this boosts drawing chances, while in middlegames it favors the attacker.' },
  { pattern: /\bpawn break\b/i, answer: 'A pawn break pushes a pawn into contact with an enemy pawn chain to open lines for your rooks and bishops. Timing the break when your pieces are active is key.' },
  { pattern: /\bpawn majority\b/i, answer: 'A pawn majority is having more pawns than your opponent on one wing of the board (like 3 vs. 2 on the queenside). Advancing it properly creates a passed pawn.' },
  { pattern: /\bdevelopment\b/i, answer: 'Development means moving your knights and bishops off their starting squares toward the center, castling early, and connecting your rooks.' },
  { pattern: /\bcentraliz(e|ation)\b/i, answer: 'Centralization places pieces near the center squares (d4, e4, d5, e5), where they control maximum space and can swing quickly to either flank.' },
  { pattern: /\blucena\b/i, answer: 'The Lucena position is the winning blueprint for rook-and-pawn vs. rook endgames: build a bridge with your rook on the 4th rank to shield your king from checks and promote the pawn.' },
  { pattern: /\bphilidor\b/i, answer: 'The Philidor defense is the classic drawing setup in rook-and-pawn vs. rook endgames: keep your rook on the 3rd rank until the pawn advances, then switch behind the pawn to give checks.' }
]);

export function answerLocalChessConcept(prompt) {
  const text = String(prompt || '').trim();
  if (!text) return '';
  const wantsData = /\b(my|saved|review|reviewed|recent|mistake|blunders?|accuracy|train|practice|next|weakness|weaknesses|progress|rating|account|profile|overview|games?)\b/i.test(text);
  if (wantsData) return '';
  for (const concept of LOCAL_CHESS_CONCEPTS) {
    if (concept.pattern.test(text)) return concept.answer;
  }
  return '';
}

