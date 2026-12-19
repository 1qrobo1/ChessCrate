import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  describeConsequence,
  describeEngineScoreForPlayer,
  describeEvalDrop,
  formatSourceAttribution
} from './player-copy.js';

function uciLine(fen, sans) {
  const chess = new Chess(fen);
  return sans.map((san) => {
    const move = chess.move(san);
    return `${move.from}${move.to}${move.promotion || ''}`;
  });
}

test('describeEngineScoreForPlayer reads White-perspective scores, mate scores and legacy side-to-move scores', () => {
  assert.equal(describeEngineScoreForPlayer('+4.5', 'b'), 'drops 4.5 pawns');
  assert.equal(describeEngineScoreForPlayer('-5.5', 'w'), 'drops 5.5 pawns');
  assert.equal(describeEngineScoreForPlayer('+4.5', 'w'), '');
  assert.equal(describeEngineScoreForPlayer('-5.5', 'b'), '');
  assert.equal(describeEngineScoreForPlayer('#M3', 'b'), 'allows mate in 3');
  assert.equal(describeEngineScoreForPlayer('#M-3', 'w'), 'allows mate in 3');
  assert.equal(describeEngineScoreForPlayer('#M3', 'w'), 'misses mate in 3');
  assert.equal(describeEngineScoreForPlayer('#M-3', 'b'), 'misses mate in 3');
  assert.equal(describeEngineScoreForPlayer('+M3'), 'allows mate in 3');
  assert.equal(describeEngineScoreForPlayer('-M3'), 'misses mate in 3');
  assert.equal(describeEngineScoreForPlayer('+3.0'), 'drops 3.0 pawns');
  assert.equal(describeEngineScoreForPlayer('0.0', 'w'), '');
  assert.equal(describeEngineScoreForPlayer(''), '');
  assert.doesNotMatch(describeEngineScoreForPlayer('+7.42', 'b'), /centipawn/i);
});

test('describeEvalDrop keeps rounded pawn wording and never exposes engine units', () => {
  assert.equal(describeEvalDrop({ dropCp: 742 }), 'drops 7.4 pawns');
  assert.equal(describeEvalDrop({ beforeCp: 400, afterCp: -300, playerColor: 'w' }), 'drops 7.0 pawns');
  assert.equal(describeEvalDrop({ beforeCp: -450, afterCp: 455, playerColor: 'b' }), 'drops 9.1 pawns');
  assert.equal(describeEvalDrop({ dropCp: 0, beforeCp: 10, afterCp: 10, playerColor: 'w' }), 'gives up the advantage');
});

test('describeConsequence names the real material loss for blunders and avoids claiming equal trades', () => {
  const fen = 'r5k1/pb3pp1/4p2p/2p3r1/7q/1QP4P/PP3PP1/3RRBK1 b - - 2 23';
  const uci = uciLine(fen, ['Bxg2', 'Bxg2', 'Qxh3', 'Qb7', 'Re8', 'Kf1', 'Qh4', 'Qe4']);
  const bishopSac = describeConsequence({
    fenBefore: fen,
    playedUci: uci[0],
    playedSan: 'Bxg2',
    pvUci: uci.slice(1),
    playerColor: 'b',
    dropCp: 742
  });
  assert.equal(bishopSac.text, 'loses a bishop (drops 7.4 pawns)');
  assert.deepEqual(bishopSac.lineSan, ['Bxg2', 'Bxg2', 'Qxh3', 'Qb7', 'Re8', 'Kf1', 'Qh4', 'Qe4']);

  const queenFen = 'r2q2k1/pp1bp1bp/3p2p1/2pr2N1/3n1PB1/4B3/PP4PP/R2Q1RK1 b - - 1 17';
  const queenUci = uciLine(queenFen, ['Bb5', 'Be6+', 'Nxe6', 'Qxd5', 'Qc8', 'Qxe6+', 'Qxe6', 'Nxe6']);
  const queenLoss = describeConsequence({
    fenBefore: queenFen,
    playedUci: queenUci[0],
    playedSan: 'Bb5',
    pvUci: queenUci.slice(1),
    playerColor: 'b',
    dropCp: 906
  });
  assert.equal(queenLoss.text, 'loses a queen (drops 9.1 pawns)');

  // Knight for bishop is an equal trade: do not say "loses a knight".
  const tradeFen = '4k3/8/8/8/1b6/8/1P2N3/4K3 w - - 0 1';
  const tradeUci = uciLine(tradeFen, ['Nc3', 'Bxc3', 'bxc3']);
  const trade = describeConsequence({
    fenBefore: tradeFen,
    playedUci: tradeUci[0],
    playedSan: 'Nc3',
    pvUci: tradeUci.slice(1),
    playerColor: 'w',
    dropCp: 120
  });
  assert.equal(trade.text, 'drops 1.2 pawns after Bxc3+');
  assert.doesNotMatch(trade.text, /loses a/);
});

test('describeConsequence reports forced mates from the PV or the engine score', () => {
  const mateFen = '3q2k1/8/8/4b3/8/8/5PPP/6K1 w - - 0 1';
  const mate = describeConsequence({
    fenBefore: mateFen,
    playedUci: 'h2h3',
    playedSan: 'h3',
    pvUci: ['d8d1'],
    playerColor: 'w',
    dropCp: null
  });
  assert.equal(mate.text, 'allows mate in 1');
  assert.equal(mate.mateIn, 1);

  const scoreMate = describeConsequence({
    fenBefore: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1',
    playedUci: 'a1a2',
    playedSan: 'Ra2',
    pvUci: [],
    playerColor: 'w',
    dropCp: 500,
    score: '#M-3'
  });
  assert.equal(scoreMate.text, 'allows mate in 3');
});

test('formatSourceAttribution turns raw data labels into subtle player-facing attribution', () => {
  const shield = formatSourceAttribution({ source: 'Lichess CC0 · #0VHBM' });
  assert.equal(shield.label, 'Lichess #0VHBM');
  assert.equal(shield.caption, 'Source: Lichess #0VHBM');
  assert.equal(shield.url, 'https://lichess.org/training/0VHBM');

  const drill = formatSourceAttribution({ source: 'Lichess CC0 puzzle #2WEkx' });
  assert.equal(drill.label, 'Lichess puzzle #2WEkx');
  assert.equal(drill.caption, 'Source: Lichess puzzle #2WEkx');
  assert.equal(drill.url, 'https://lichess.org/training/2WEkx');

  const endgame = formatSourceAttribution('Endgame Trainer · Lichess CC0 · #r5x1E');
  assert.equal(endgame.label, 'Lichess #r5x1E');

  const plain = formatSourceAttribution({ source: 'Saved analysis' });
  assert.equal(plain.label, 'Saved analysis');
  assert.equal(plain.caption, 'Source: Saved analysis');
});
