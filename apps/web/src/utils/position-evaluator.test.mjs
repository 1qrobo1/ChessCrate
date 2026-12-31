import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  buildPositionalNote,
  classifyEvalShift,
  comparePositions,
  evaluatePositionSnapshot
} from './position-evaluator.js';

function evalMove(fen, san, extra = {}) {
  const chessBefore = new Chess(fen);
  const chessAfter = new Chess(fen);
  const move = chessAfter.move(san);
  assert.ok(move, `Expected legal move ${san} from ${fen}`);
  return comparePositions({
    chessBefore,
    chessAfter,
    move,
    beforeCp: extra.beforeCp ?? null,
    afterCp: extra.afterCp ?? null,
    type: extra.type ?? 'best',
    ply: extra.ply ?? 16,
    records: extra.records ?? [],
    index: extra.index ?? -1,
    bestUci: extra.bestUci ?? '',
    replyMove: extra.replyMove ?? null,
    mateBefore: extra.mateBefore ?? null
  });
}

test('evaluatePositionSnapshot detects game phase, bishop pair, and opposite-colored bishops', () => {
  const start = evaluatePositionSnapshot('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  assert.equal(start.phase, 'opening');
  assert.equal(start.oppositeColoredBishops, false);

  const oppBishops = evaluatePositionSnapshot('4k3/8/8/8/2b5/8/5B2/4K3 w - - 0 40');
  assert.equal(oppBishops.phase, 'endgame');
  assert.equal(oppBishops.oppositeColoredBishops, true);
});

test('comparePositions detects knight outpost, open file, connected rooks, and fianchetto', () => {
  // Protected knight outpost on d5 (defended by c4 pawn, no Black c/e pawns can kick it)
  const outpost = evalMove('4k3/pp3ppp/8/8/2P5/2N5/PP3PPP/4K3 w - - 0 20', 'Nd5');
  assert.deepEqual(outpost.signals.knightOutpost, { square: 'd5' });
  assert.ok(outpost.summaryNotes.some((n) => /outpost on d5/i.test(n)));

  // Rook moving onto the open d-file
  const openFile = evalMove('4k3/pp3ppp/8/8/8/8/PP3PPP/R3K3 w - - 0 20', 'Rd1');
  assert.deepEqual(openFile.signals.rookOpenFile, { file: 'd' });
  assert.ok(openFile.summaryNotes.some((n) => /open d-file/i.test(n)));

  // Moving the queen off d1 connects both rooks on the first rank (king already castled)
  const connected = evalMove('r3k2r/ppp2ppp/8/8/8/8/PPP2PPP/R2Q1RK1 w kq - 0 12', 'Qd2');
  assert.equal(connected.signals.connectedRooks, true);

  // Bishop fianchetto from f1 -> g2
  const fianchetto = evalMove('rnbqkbnr/pppp1ppp/8/4p3/8/6P1/PPPPPP1P/RNBQKBNR w KQkq - 0 2', 'Bg2');
  assert.equal(fianchetto.signals.fianchetto, true);
});

test('comparePositions detects passed pawn creation, rook behind passer, bishop pair gain, and king shield damage', () => {
  // Capturing removes the sole blocking enemy pawn -> creates a passed pawn on d5
  const passer = evalMove('4k3/8/8/4p3/3P4/8/8/4K3 w - - 0 30', 'dxe5');
  assert.ok(passer.signals.createsPassedPawn, 'Expected a newly created passed pawn');

  // Tarrasch rule: rook slides behind the White passed pawn on e5
  const behind = evalMove('4k3/8/8/4P3/8/8/8/R4K2 w - - 0 35', 'Re1');
  assert.deepEqual(behind.signals.rookBehindPasser, { square: 'e5', friendly: true, file: 'e' });

  // Capturing one of Black's two bishops gives White the bishop pair
  const pairGain = evalMove('4k3/1b6/8/8/3b4/8/2B2B2/3RK3 w - - 0 25', 'Rxd4');
  assert.equal(pairGain.signals.bishopPairGained, true);

  // Pushing g4 in front of a castled king weakens its pawn shield
  const shield = evalMove('r4rk1/ppp2ppp/8/8/8/8/PPP2PPP/R4RK1 w - - 0 15', 'g4', { type: 'inaccuracy' });
  assert.equal(shield.signals.damagesKingShield, true);
});

test('comparePositions detects stalemate trap, doubled pawns, isolated pawn, and knight on rim', () => {
  // Winning +9 position accidentally stalemating Black's king on h8
  const stalemate = evalMove('7k/5Q2/6K1/8/8/8/8/8 w - - 0 60', 'Qf6', { beforeCp: 900, afterCp: 0, type: 'blunder' });
  assert.equal(stalemate.signals.stalemateTrap, false); // Qf6 isn't stalemate; Qg6 is.
  const realStalemate = evalMove('7k/5Q2/8/6K1/8/8/8/8 w - - 0 60', 'Kg6', { beforeCp: 900, afterCp: 0, type: 'blunder' });
  assert.equal(realStalemate.signals.stalemateTrap, true);

  // Knight to the rim h3 (non-capture, non-check)
  const rim = evalMove('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'Nh3', { type: 'inaccuracy' });
  assert.equal(rim.signals.knightOnRim, true);

  // Pawn capture doubling pawns on the e-file
  const doubled = evalMove('4k3/8/8/4p3/3P1P2/8/4P3/4K3 w - - 0 20', 'dxe5', { type: 'inaccuracy' });
  assert.deepEqual(doubled.signals.doublesOwnPawns, { file: 'e' });

  // Capturing leaves an isolated pawn on the c-file
  const isolated = evalMove('4k3/8/8/3p4/2P5/8/8/4K3 w - - 0 20', 'cxd5', { type: 'inaccuracy' });
  assert.equal(isolated.signals.isolatesOwnPawn, null); // no other pawn exists to become isolated vs already isolated
  const becomesIso = evalMove('4k3/8/8/4p3/3P4/8/2P5/4K3 w - - 0 20', 'dxe5', { type: 'inaccuracy' });
  assert.deepEqual(becomesIso.signals.isolatesOwnPawn, { file: 'c' });
});

test('classifyEvalShift translates score swings into plain player-friendly phrases without engine jargon', () => {
  const throwWin = classifyEvalShift({ beforeCp: 400, afterCp: -250, type: 'blunder' });
  assert.equal(throwWin.code, 'winning-to-lost');
  assert.doesNotMatch(throwWin.label, /centipawn|cp/i);

  const saved = classifyEvalShift({ beforeCp: -280, afterCp: 0, type: 'great' });
  assert.equal(saved.code, 'saved-game');

  const note = buildPositionalNote({
    summaryNotes: ['Claims the open d-file.', 'Overall shift: drags a tough position back toward equality.']
  }, 'Great move on the d-file!', 1);
  assert.equal(note, 'Claims the open d-file.');
});

test('adversarial edge cases: same-color bishops, rim outpost, in-check prophylaxis, mate-proxy shifts, and pluralization', () => {
  // Two dark-squared bishops (b2 and c3) must NOT count as the bishop pair
  const sameColorBishops = evaluatePositionSnapshot('4k3/8/8/8/8/2B5/1B6/4K3 w - - 0 40');
  assert.equal(sameColorBishops.facts.bishopPair.w, false);

  // Protected knight landing on a5/h5 outpost must NOT also be flagged knightOnRim
  const rimOutpost = evalMove('4k3/8/8/8/1P6/1N6/8/4K3 w - - 0 30', 'Na5', { type: 'good' });
  assert.deepEqual(rimOutpost.signals.knightOutpost, { square: 'a5' });
  assert.equal(rimOutpost.signals.knightOnRim, false);

  // Escaping check must NOT trigger prophylaxis or an illegal FEN probe
  const escapeCheck = evalMove('4k3/8/8/8/8/8/4r3/4K3 w - - 0 30', 'Kd1', { type: 'best', beforeCp: -500, afterCp: -500 });
  assert.equal(escapeCheck.signals.prophylaxis, false);

  // Stalemate blunder with only mateBefore (null beforeCp) still flags stalemateTrap
  const mateStalemate = evalMove('7k/5Q2/8/6K1/8/8/8/8 w - - 0 60', 'Kg6', { beforeCp: null, afterCp: 0, mateBefore: 1, type: 'blunder' });
  assert.equal(mateStalemate.signals.stalemateTrap, true);

  // Mate-proxy shifts never report misleading "keeps a winning edge" or absurd pawn deltas
  const mateDrop = classifyEvalShift({ beforeCp: 10000, afterCp: 300, type: 'blunder' });
  assert.equal(mateDrop.code, 'mate-to-winning');
  assert.match(mateDrop.label, /forced checkmate/i);
  const mateGain = classifyEvalShift({ beforeCp: 300, afterCp: 10000, type: 'brilliant' });
  assert.equal(mateGain.code, 'found-mate');
  const hugeDrop = classifyEvalShift({ beforeCp: 1800, afterCp: 200, type: 'blunder' });
  assert.doesNotMatch(hugeDrop.label, /\d+\.\d+ pawns/);

  // Singular "pawn" when rounded delta is 1.0 (e.g. 102cp)
  const onePawnDrop = classifyEvalShift({ beforeCp: 242, afterCp: 140, type: 'inaccuracy' });
  assert.equal(onePawnDrop.label, 'drops 1.0 pawn');

  // summaryNotes stay consistently 2nd-person (no White/Black third-person clash)
  const pairGain = evalMove('4k3/1b6/8/8/3b4/8/2B2B2/3RK3 w - - 0 25', 'Rxd4');
  assert.ok(pairGain.summaryNotes.includes('You now hold the bishop pair.'));
  const shield = evalMove('r4rk1/ppp2ppp/8/8/8/8/PPP2PPP/R4RK1 w - - 0 15', 'g4', { type: 'inaccuracy' });
  assert.ok(shield.summaryNotes.includes('Weakens the pawn shield around your king.'));
});

test('comparePositions splits draw subtypes cleanly without mislabeling non-repetitions as drawByRepetition', () => {
  // Stalemate draw
  const stalemate = evalMove('7k/5Q2/8/6K1/8/8/8/8 w - - 0 60', 'Kg6', { type: 'good' });
  assert.equal(stalemate.signals.drawByStalemate, true);
  assert.equal(stalemate.signals.drawByRepetition, false);
  assert.equal(stalemate.signals.drawByInsufficientMaterial, false);
  assert.equal(stalemate.signals.drawByFiftyMove, false);
  assert.equal(stalemate.signals.drawType, 'stalemate');

  // Insufficient material draw (K vs K after taking last piece)
  const kVsK = evalMove('8/6k1/8/8/8/8/5p2/6K1 w - - 0 60', 'Kxf2', { type: 'good' });
  assert.equal(kVsK.signals.drawByInsufficientMaterial, true);
  assert.equal(kVsK.signals.drawByRepetition, false);
  assert.equal(kVsK.signals.drawType, 'insufficient-material');

  // Fifty-move draw (halfmove clock at 99, quiet king move -> 100)
  const fifty = evalMove('4k3/8/8/8/8/8/4R3/4K3 w - - 99 80', 'Kd2', { type: 'good' });
  assert.equal(fifty.signals.drawByFiftyMove, true);
  assert.equal(fifty.signals.drawByRepetition, false);
  assert.equal(fifty.signals.drawType, 'fifty-move');

  // True threefold repetition built via move history
  const chess = new Chess();
  const seq = ['Nf3', 'Nf6', 'Ng1', 'Ng8', 'Nf3', 'Nf6', 'Ng1'];
  for (const san of seq) chess.move(san);
  const beforeRep = new Chess(chess.fen());
  const repMove = chess.move('Ng8');
  assert.equal(chess.isThreefoldRepetition(), true);
  const repEval = comparePositions({ chessBefore: beforeRep, chessAfter: chess, move: repMove, type: 'good' });
  assert.equal(repEval.signals.drawByRepetition, true);
  assert.equal(repEval.signals.drawType, 'repetition');
});

