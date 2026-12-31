import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import { COACH_FEEDBACK_DATASET, answerLocalChessConcept, detectMoveMotifs, generateCoachFeedback } from './coach-feedback.js';

function recordFromMove(fen, san, extra = {}) {
  const chess = new Chess(fen);
  const move = chess.move(san);
  assert.ok(move, `Expected legal move ${san} from ${fen}`);
  return {
    ply: extra.ply || 10,
    moveNumber: extra.moveNumber || 5,
    color: move.color,
    san: move.san,
    uci: `${move.from}${move.to}${move.promotion || ''}`,
    prevFen: fen,
    fen: chess.fen(),
    captured: Boolean(move.captured),
    engineBefore: extra.engineBefore || { rawCp: 80, score: '+0.8' },
    engineAfter: extra.engineAfter || { rawCp: 320, score: '+3.2' },
    classification: extra.classification || { type: 'best', winDrop: 0 }
  };
}

test('detects a knight royal fork (king + rook) with specific targets and follow-up', () => {
  const fen = 'r3k2r/ppp2ppp/8/1N6/8/8/PPP2PPP/R3K2R w KQkq - 0 1';
  const record = recordFromMove(fen, 'Nxc7+', { classification: { type: 'great', winDrop: 0 } });
  const motifs = detectMoveMotifs(record);
  assert.ok(motifs.fork, 'Expected fork motif to be detected');
  assert.equal(motifs.fork.isRoyal, true);
  assert.equal(motifs.fork.targetA.type, 'k');
  assert.equal(motifs.fork.targetB.type, 'r');

  const feedback = generateCoachFeedback(record);
  assert.equal(feedback.motif, 'royal-fork');
  assert.equal(feedback.badge, 'Royal fork');
  assert.match(feedback.headline, /fork|double attack/i);
  assert.match(feedback.headline, /king/i);
  assert.match(feedback.headline, /rook on a8/i);
  assert.ok(feedback.followup.length > 20, 'Expected a meaningful follow-up comment');
});

test('detects a family fork hitting king, queen, and rook simultaneously', () => {
  // Knight from e5 jumps to c6, forking king on e7, queen on d8, and rook on a7
  const fen = '3q4/r3k3/8/4N3/8/8/8/4K3 w - - 0 1';
  const record = recordFromMove(fen, 'Nc6+', { classification: { type: 'great', winDrop: 0 } });
  const feedback = generateCoachFeedback(record);
  assert.equal(feedback.motif, 'family-fork');
  assert.equal(feedback.badge, 'Family fork');
  assert.match(feedback.headline, /king/i);
  assert.match(feedback.headline, /queen on d8/i);
  assert.match(feedback.headline, /rook on a7/i);
});

test('detects a pawn fork splitting two minor pieces', () => {
  const fen = '4k3/8/8/2b1n3/3P4/8/8/4K3 w - - 0 1';
  const record = recordFromMove(fen, 'd5', {
    classification: { type: 'best', winDrop: 0 },
    engineBefore: { rawCp: 100 },
    engineAfter: { rawCp: 350 }
  });
  // d5 attacks the bishop on c6 and knight on e6; the c4 pawn defends d5 so
  // neither target can profitably capture the forking pawn.
  const pawnForkFen = '4k3/8/2b1n3/8/2PP4/8/8/4K3 w - - 0 1';
  const pawnRec = recordFromMove(pawnForkFen, 'd5', { classification: { type: 'great', winDrop: 0 } });
  const feedback = generateCoachFeedback(pawnRec);
  assert.equal(feedback.motif, 'pawn-fork');
  assert.equal(feedback.badge, 'Pawn fork');
  assert.match(feedback.headline, /pawn/i);
  assert.match(feedback.headline, /knight on e6|bishop on c6/i);
  assert.ok(record.san === 'd5');
});

test('detects a fork conversion two-move sequence when capturing the forked piece', () => {
  const fen1 = 'r3k2r/ppp2ppp/8/1N6/8/8/PPP2PPP/R3K2R w KQkq - 0 1';
  const rec1 = recordFromMove(fen1, 'Nxc7+', { ply: 15, moveNumber: 8, classification: { type: 'great', winDrop: 0 } });
  const rec2 = recordFromMove(rec1.fen, 'Kd8', { ply: 16, moveNumber: 8, classification: { type: 'best', winDrop: 0 } });
  const rec3 = recordFromMove(rec2.fen, 'Nxa8', { ply: 17, moveNumber: 9, classification: { type: 'best', winDrop: 0 } });
  const records = [rec1, rec2, rec3];

  const feedback = generateCoachFeedback(rec3, { records, index: 2 });
  assert.equal(feedback.motif, 'fork-conversion');
  assert.equal(feedback.badge, 'Fork cashed in');
  assert.match(feedback.headline, /Nxc7\+/);
  assert.match(feedback.headline, /rook/i);
});

test('detects a fork setup move threatening a fork on the next turn', () => {
  // White plays Nb5 threatening Nc7+ (forking King on e8 and Rook on a8)
  const fen = 'r3k2r/pp3ppp/8/8/8/2N5/PPP2PPP/R3K2R w KQkq - 0 1';
  const record = recordFromMove(fen, 'Nb5', { classification: { type: 'best', winDrop: 0 } });
  const feedback = generateCoachFeedback(record);
  assert.equal(feedback.motif, 'fork-setup');
  assert.equal(feedback.badge, 'Fork threat');
  assert.match(feedback.headline, /c7|Nc7\+/i);
});

test('detects an allowed fork when a mistake walks into an opponent fork', () => {
  // White plays Be2 allowing Black Nc2+ forking King on e1 and Rook on a1
  const fen = '4k3/8/8/8/1n6/8/5PPP/R2B1K2 w - - 0 1';
  const fenAllow = '4k3/8/8/8/1n6/8/5PPP/R3KB2 w - - 0 1';
  const record = recordFromMove(fenAllow, 'Be2', {
    classification: { type: 'blunder', winDrop: 32, bestMove: 'Rc1', bestMoveUci: 'a1c1' },
    engineAfter: { rawCp: -420, bestMove: 'Nc2+', bestMoveUci: 'b4c2' }
  });
  const feedback = generateCoachFeedback(record);
  assert.equal(feedback.motif, 'allowed-fork');
  assert.equal(feedback.badge, 'Walks into fork');
  assert.match(feedback.headline, /Nc2\+/);
  assert.match(feedback.headline, /fork/i);
  assert.match(feedback.followup, /Rc1/);
  assert.ok(fen.length > 0);
});

test('detects an absolute pin (bishop pinning knight to king)', () => {
  const fen = 'r1bqkbnr/ppp2ppp/2np4/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 4';
  const record = recordFromMove(fen, 'Bb5', { classification: { type: 'best', winDrop: 0 } });
  const feedback = generateCoachFeedback(record);
  assert.equal(feedback.motif, 'absolute-pin');
  assert.equal(feedback.badge, 'Absolute pin');
  assert.match(feedback.headline, /knight on c6/i);
  assert.match(feedback.headline, /king/i);
  assert.match(feedback.followup, /pin|glued to the king/i);
});

test('detects a skewer (rook attacking king with rook behind)', () => {
  const fen = '4k2r/8/8/8/8/8/8/R3K3 w - - 0 1';
  const record = recordFromMove(fen, 'Ra8+', { classification: { type: 'great', winDrop: 0 } });
  const feedback = generateCoachFeedback(record);
  assert.equal(feedback.motif, 'skewer');
  assert.equal(feedback.badge, 'Skewer');
  assert.match(feedback.headline, /skewer|X-ray/i);
  assert.match(feedback.headline, /rook on h8/i);
  assert.ok(feedback.followup.length > 20);
});

test('detects a discovered check and a double check distinctly', () => {
  const discFen = '4k3/8/8/8/4N3/8/8/4R1K1 w - - 0 1';
  const discRec = recordFromMove(discFen, 'Ng5+', { classification: { type: 'great', winDrop: 0 } });
  const discFb = generateCoachFeedback(discRec);
  assert.equal(discFb.motif, 'discovered-check');
  assert.equal(discFb.badge, 'Discovered check');
  assert.match(discFb.headline, /discovered check/i);

  // Double check: White knight on e6 moves to g7+ checking Ke8 while Re1 also checks Ke8!
  const dblFen = '4k3/8/4N3/8/8/8/8/4R1K1 w - - 0 1';
  const dblRec = recordFromMove(dblFen, 'Ng7+', { classification: { type: 'great', winDrop: 0 } });
  const dblFb = generateCoachFeedback(dblRec);
  assert.equal(dblFb.motif, 'double-check');
  assert.equal(dblFb.badge, 'Double check');
  assert.match(dblFb.headline, /double check/i);
});

test('detects back-rank checkmate specifically', () => {
  const fen = '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1';
  const record = recordFromMove(fen, 'Re8#', { classification: { type: 'best', winDrop: 0 } });
  const feedback = generateCoachFeedback(record);
  assert.equal(feedback.motif, 'back-rank-mate');
  assert.equal(feedback.badge, 'Back-rank mate');
  assert.match(feedback.headline, /back-rank|back door/i);
});

test('generates a dedicated brilliant move headline and brilliant follow-up comment plus next-turn follow-up sequence', () => {
  // Fried Liver Attack: 6. Nxf7!! Kxf7 7. Qf3+
  const fen = 'r1bqkb1r/ppp2ppp/2n5/3np1N1/2B5/8/PPPP1PPP/RNBQK2R w KQkq - 0 6';
  const rec1 = recordFromMove(fen, 'Nxf7', {
    ply: 11,
    moveNumber: 6,
    classification: { type: 'brilliant', winDrop: 0 },
    engineAfter: { rawCp: 240, score: '+2.4', bestMove: 'Kxf7', bestMoveUci: 'e8f7' }
  });
  const feedback = generateCoachFeedback(rec1);
  assert.match(feedback.badge, /Sacrifice|Brilliant/i);
  assert.match(feedback.followup, /Brilliant follow-up:/i);
  assert.ok(feedback.headline.includes('Nxf7'));

  // Follow-up move two plies later after opponent responds with Kxf7
  const rec2 = recordFromMove(rec1.fen, 'Kxf7', { ply: 12, moveNumber: 6, classification: { type: 'best', winDrop: 0 } });
  const rec3 = recordFromMove(rec2.fen, 'Qf3+', { ply: 13, moveNumber: 7, classification: { type: 'best', winDrop: 0 } });
  const seqFb = generateCoachFeedback(rec3, { records: [rec1, rec2, rec3], index: 2 });
  assert.equal(seqFb.motif, 'brilliant-followup');
  assert.equal(seqFb.badge, 'Brilliant follow-up');
  assert.match(seqFb.headline, /Nxf7/);
});

test('detects punishing an opponent blunder and missing a punishment in multi-move sequences', () => {
  const fen1 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const oppSlip = recordFromMove(fen1, 'f6', {
    ply: 2,
    moveNumber: 1,
    classification: { type: 'blunder', winDrop: 25 },
    engineBefore: { rawCp: 20 },
    engineAfter: { rawCp: 260 }
  });
  const punish = recordFromMove(oppSlip.fen, 'd4', {
    ply: 3,
    moveNumber: 2,
    classification: { type: 'best', winDrop: 0 },
    engineBefore: { rawCp: 260 },
    engineAfter: { rawCp: 270 }
  });
  const punishFb = generateCoachFeedback(punish, { records: [oppSlip, punish], index: 1 });
  assert.equal(punishFb.motif, 'punished-blunder');
  assert.match(punishFb.headline, /f6/);

  const missPunish = recordFromMove(oppSlip.fen, 'a3', {
    ply: 3,
    moveNumber: 2,
    classification: { type: 'miss', winDrop: 18, bestMove: 'd4', bestMoveUci: 'd2d4' },
    engineBefore: { rawCp: 260 },
    engineAfter: { rawCp: 60 }
  });
  const missFb = generateCoachFeedback(missPunish, { records: [oppSlip, missPunish], index: 1 });
  assert.equal(missFb.motif, 'missed-punishment');
  assert.match(missFb.headline, /f6/);
  assert.match(missFb.headline, /d4/);
});

test('detects a missed fork when the player passes up a winning knight fork', () => {
  const fen = 'r3k2r/ppp2ppp/8/1N6/8/8/PPP2PPP/R3K2R w KQkq - 0 1';
  const record = recordFromMove(fen, 'O-O', {
    classification: { type: 'miss', winDrop: 24, bestMove: 'Nxc7+', bestMoveUci: 'b5c7' }
  });
  const feedback = generateCoachFeedback(record);
  assert.equal(feedback.motif, 'missed-fork');
  assert.equal(feedback.badge, 'Missed fork');
  assert.match(feedback.headline, /Nxc7\+/);
  assert.match(feedback.headline, /royal fork/i);
});

test('detects hanging the moved piece on a blunder', () => {
  const fen = 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 2';
  const record = recordFromMove(fen, 'Ng5', {
    classification: { type: 'blunder', winDrop: 28, bestMove: 'Nc3', bestMoveUci: 'b1c3' },
    engineAfter: { rawCp: -280, score: '-2.8', bestMove: 'Qxg5', bestMoveUci: 'd8g5' }
  });
  const feedback = generateCoachFeedback(record);
  assert.equal(feedback.motif, 'hanging-piece');
  assert.equal(feedback.badge, 'Hanging piece');
  assert.match(feedback.headline, /knight/i);
  assert.match(feedback.followup, /Nc3/);
});

test('book move cites opening name and expanded dataset covers 55+ distinct Lichess tactic and pattern buckets', () => {
  const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  const record = recordFromMove(fen, 'Bc4', { classification: { type: 'book', winDrop: 0 } });
  const a = generateCoachFeedback(record, { openingName: 'Italian Game' });
  const b = generateCoachFeedback(record, { openingName: 'Italian Game' });
  assert.deepEqual(a, b);
  assert.match(a.headline, /Italian Game/);
  assert.ok(Object.keys(COACH_FEEDBACK_DATASET).length >= 55, `expected >= 55 pattern buckets, got ${Object.keys(COACH_FEEDBACK_DATASET).length}`);
});

test('generates Lichess-style coach commentary for smothered mate, removing the defender, trapped piece, and intermezzo', () => {
  // Smothered mate
  const smRec = recordFromMove('6rk/6pp/8/6N1/8/8/8/6K1 w - - 0 1', 'Nf7#', { classification: { type: 'best', winDrop: 0 } });
  const smFb = generateCoachFeedback(smRec);
  assert.equal(smFb.motif, 'smothered-mate');
  assert.equal(smFb.badge, 'Smothered mate');
  assert.ok(smFb.themes.includes('smotheredMate'));

  // Removing the defender
  const rdRec = recordFromMove('4k3/8/2n5/1B2b3/8/8/8/4R1K1 w - - 0 1', 'Bxc6+', { classification: { type: 'great', winDrop: 0 } });
  const rdFb = generateCoachFeedback(rdRec);
  assert.equal(rdFb.motif, 'capturing-defender');
  assert.equal(rdFb.badge, 'Removing defender');
  assert.ok(rdFb.themes.includes('capturingDefender'));

  // Trapped piece (Noah's Ark c4 trapping Bb3, supported by b5)
  const tpRec = recordFromMove('r1bqk2r/3nbppp/p2p4/1pp5/4P3/1B3N2/PPP2PPP/RNBQ1RK1 b kq - 0 9', 'c4', {
    classification: { type: 'great', winDrop: 0 },
    engineAfter: { rawCp: -320, score: '-3.2' }
  });
  const tpFb = generateCoachFeedback(tpRec);
  assert.equal(tpFb.motif, 'trapped-piece');
  assert.equal(tpFb.badge, 'Trapped piece');
  assert.match(tpFb.headline, /bishop on b3/i);

  // Intermezzo (Zwischenzug)
  const prevOpp = { ply: 9, color: 'b', san: 'Bxd4', uci: 'c5d4', captured: true };
  const izRec = recordFromMove('r1bqk1nr/ppp2ppp/8/8/3bP3/5N2/PPP2PPP/RNBQKB1R w KQkq - 0 5', 'Bb5+', {
    ply: 10,
    classification: { type: 'great', winDrop: 0 },
    engineAfter: { rawCp: 160, score: '+1.6' }
  });
  const izFb = generateCoachFeedback(izRec, { records: [prevOpp, izRec], index: 1 });
  assert.equal(izFb.motif, 'intermezzo');
  assert.equal(izFb.badge, 'Intermezzo');
  assert.ok(izFb.themes.includes('intermezzo'));
});

test('detects missed skewer and allowed pin on mistakes/blunders', () => {
  // Missed skewer: White plays Kf1 instead of Ra8+ skewering Ke8 and Rh8
  const missSkewer = recordFromMove('4k2r/8/8/8/8/8/8/R3K3 w - - 0 1', 'Kf1', {
    classification: { type: 'miss', winDrop: 28, bestMove: 'Ra8+', bestMoveUci: 'a1a8' }
  });
  const msFb = generateCoachFeedback(missSkewer);
  assert.equal(msFb.motif, 'missed-skewer');
  assert.equal(msFb.badge, 'Missed skewer');
  assert.match(msFb.headline, /Ra8\+/);

  // Allowed pin: White plays d3 allowing Black Bg4 pinning Nf3 to Qd1
  const allowPinRec = recordFromMove('r1bqk2r/ppp2ppp/2n5/4p3/4P3/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 6', 'd3', {
    classification: { type: 'mistake', winDrop: 14, bestMove: 'h3', bestMoveUci: 'h2h3' },
    engineAfter: { rawCp: -180, bestMove: 'Bg4', bestMoveUci: 'c8g4' }
  });
  const apFb = generateCoachFeedback(allowPinRec);
  assert.equal(apFb.motif, 'allowed-pin');
  assert.equal(apFb.badge, 'Allows pin');
  assert.match(apFb.headline, /Bg4/);
});

test('16. Qb8+ in the Opera Game explains the forced mate queen sacrifice, never a fake fork threat', () => {
  // Paul Morphy vs Duke Karl & Count Isouard (Paris, 1858): 16. Qb8+!! Nxb8 17. Rd8#.
  // Stored live review record: engineAfter is forced-move derived (rawCp 9900,
  // no mate field, PV Nxb8 Rd8#) and engineBefore is #M2.
  const baseRecord = {
    ply: 30,
    moveNumber: 16,
    color: 'w',
    san: 'Qb8+',
    uci: 'b3b8',
    prevFen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 16',
    fen: '1Q2kb1r/p2n1ppp/4q3/4p1B1/4P3/8/PPP2PPP/2KR4 b k - 1 16',
    captured: false,
    playerElo: 2690,
    engineBefore: {
      rawCp: 9800,
      score: '#M2',
      bestMove: 'b3b8',
      bestMoveUci: 'b3b8',
      pv: ['b3b8', 'd7b8', 'd1d8'],
      alternatives: [{ rank: 1, rawCp: 9800, bestMoveUci: 'b3b8', depth: 10, pv: ['b3b8', 'd7b8', 'd1d8'], mate: 2 }],
      depth: 10
    },
    engineAfter: {
      rawCp: 9900,
      score: '+99.0',
      bestMove: 'd7b8',
      bestMoveUci: 'd7b8',
      pv: ['d7b8', 'd1d8'],
      alternatives: [{ rank: 1, rawCp: 9900, bestMoveUci: 'd7b8', depth: 10, pv: ['d7b8', 'd1d8'] }],
      depth: 10,
      forcedMoveDerived: true
    },
    classification: { type: 'brilliant', winDrop: 0, beforeCp: 9800, afterCp: 9900, bestMove: 'b3b8', bestMoveUci: 'b3b8' }
  };

  for (const type of ['best', 'brilliant']) {
    const record = { ...baseRecord, classification: { ...baseRecord.classification, type } };
    const motifs = detectMoveMotifs(record);
    assert.equal(motifs.fork, null);
    assert.equal(motifs.forkSetup, null, 'must not invent a fork threat on b8/d8');
    assert.ok(motifs.forcedMate, 'expected a forced-mate motif');
    assert.equal(motifs.forcedMate.mate, 1);
    assert.equal(motifs.forcedMate.replySan, 'Nxb8');
    assert.equal(motifs.forcedMate.mateSan, 'Rd8#');

    const feedback = generateCoachFeedback(record);
    assert.equal(feedback.motif, 'forced-mate-sacrifice');
    assert.equal(feedback.badge, 'Mate in 1');
    assert.match(feedback.headline, /queen/i);
    assert.match(feedback.headline, /sacrifice|gives up|parts with|throws/i);
    assert.match(feedback.headline, /mate in 1|checkmate follows in 1/i);
    assert.match(feedback.followup, /16\.\.\. Nxb8/);
    assert.match(feedback.followup, /17\. Rd8#/);
    assert.match(feedback.followup, /checkmate|checkmates|ends the game/i);
    for (const text of [feedback.badge, feedback.headline, feedback.followup, feedback.summary]) {
      assert.doesNotMatch(text, /fork threat|passive defense|Qxf7|Qxf8|Qxb8/i);
    }
  }
});

test('fork threats never capture a friendly piece and always name a legal follow-up move', () => {
  // Synthetic position: White's own pawn on f7 blocks any Qxf7+ idea, and
  // the apparent Qxf8+ "royal fork" is refuted by Rxf8, so no fork threat exists.
  const qg8 = recordFromMove(
    'r4b1k/2q2P1p/p2p1n2/1p2p2n/6Q1/1BN5/PPP2PPP/3R1RK1 w - - 1 19',
    'Qg8+',
    {
      ply: 36,
      moveNumber: 19,
      engineBefore: { rawCp: 9800, score: '#M2' },
      engineAfter: { rawCp: 9900, score: '+99.0', pv: ['f6g8', 'f7g8q'] },
      classification: { type: 'best', winDrop: 0 }
    }
  );
  const qg8Motifs = detectMoveMotifs(qg8);
  assert.equal(qg8Motifs.fork, null);
  assert.equal(qg8Motifs.forkSetup, null);
  assert.doesNotMatch(generateCoachFeedback(qg8).summary, /Qxf7|Qxf8|Fork threat|passive defense/i);

  // Control: a real fork setup (Nb5 -> Nc7+) must name a legal move on the
  // post-move board whose capture target (if any) is an enemy piece.
  const setupRec = recordFromMove('r3k2r/pp3ppp/8/8/8/2N5/PPP2PPP/R3K2R w KQkq - 0 1', 'Nb5', {
    classification: { type: 'best', winDrop: 0 }
  });
  const setup = detectMoveMotifs(setupRec);
  assert.ok(setup.forkSetup, 'expected a fork setup motif for Nb5');
  const [placement, , castling, , halfmove, fullmove] = setupRec.fen.split(' ');
  const probe = new Chess(`${placement} w ${castling} - ${halfmove} ${fullmove}`);
  assert.ok(probe.moves().includes(setup.forkSetup.threatMove), 'threat move must be legal');
  assert.equal(setup.forkSetup.threatMove, 'Nc7+');
});

test('built-in local coach answers chess concepts instead of returning profile status', () => {
  const fork = answerLocalChessConcept('What is a fork?');
  assert.match(fork, /fork/i);
  assert.match(fork, /two or more enemy pieces/i);
  assert.match(answerLocalChessConcept('Explain a pin'), /pin/i);
  assert.match(answerLocalChessConcept('How does castling work?'), /king moves two squares/i);
  assert.match(answerLocalChessConcept('What is en passant?'), /special pawn capture/i);
  assert.match(answerLocalChessConcept('What is a bishop pair?'), /light-squared and dark-squared/i);
  assert.match(answerLocalChessConcept('Explain luft'), /escape square/i);
  assert.match(answerLocalChessConcept('What is the Lucena position?'), /bridge/i);
  assert.equal(answerLocalChessConcept('What was my biggest mistake?'), '');
  assert.equal(answerLocalChessConcept('How did my opening go?'), '');
});

test('expanded deterministic dataset reaches 100+ buckets with zero engine jargon or mating-net copy', () => {
  const keys = Object.keys(COACH_FEEDBACK_DATASET);
  assert.ok(keys.length >= 100, `expected >= 100 pattern buckets, got ${keys.length}`);
  for (const key of keys) {
    const bucket = COACH_FEEDBACK_DATASET[key];
    const allLines = [
      ...(bucket.headlines || []),
      ...(bucket.genericHeadlines || []),
      ...(bucket.captureHeadlines || []),
      ...(bucket.checkHeadlines || []),
      ...(bucket.developHeadlines || []),
      ...(bucket.centerHeadlines || []),
      ...(bucket.followups || []),
      ...(bucket.lineFollowups || [])
    ];
    assert.ok(allLines.length >= 2, `bucket ${key} should have headlines and followups`);
    for (const line of allLines) {
      assert.doesNotMatch(line, /\bcentipawns?\b|\bcp loss\b|\bmating nets?\b/i, `bucket ${key} leaked forbidden jargon: ${line}`);
    }
  }
});

test('coach feedback leverages position evaluator for outposts, open files, king shield damage, bishop pair, and stalemate traps', () => {
  const outpostRec = recordFromMove('4k3/pp3ppp/8/8/2P5/2N5/PP3PPP/4K3 w - - 0 20', 'Nd5', {
    classification: { type: 'best', winDrop: 0 },
    engineBefore: { rawCp: 120 },
    engineAfter: { rawCp: 180 }
  });
  const outpostFb = generateCoachFeedback(outpostRec);
  assert.equal(outpostFb.motif, 'knight-outpost');
  assert.match(outpostFb.headline, /d5/);
  assert.match(outpostFb.headline, /outpost/i);

  const openFileRec = recordFromMove('4k3/pp3ppp/8/8/8/8/PP3PPP/R3K3 w - - 0 20', 'Rd1', {
    classification: { type: 'best', winDrop: 0 }
  });
  const openFileFb = generateCoachFeedback(openFileRec);
  assert.equal(openFileFb.motif, 'rook-open-file');
  assert.match(openFileFb.headline, /d-file/i);

  const shieldRec = recordFromMove('r4rk1/ppp2ppp/8/8/8/8/PPP2PPP/R4RK1 w - - 0 15', 'g4', {
    classification: { type: 'inaccuracy', winDrop: 6, bestMove: 'Rfe1', bestMoveUci: 'f1e1' },
    engineBefore: { rawCp: 40 },
    engineAfter: { rawCp: -40 }
  });
  const shieldFb = generateCoachFeedback(shieldRec);
  assert.equal(shieldFb.motif, 'damaged-king-shield');
  assert.match(shieldFb.headline, /shield|shelter/i);

  const stalemateRec = recordFromMove('7k/5Q2/8/6K1/8/8/8/8 w - - 0 60', 'Kg6', {
    classification: { type: 'blunder', winDrop: 50, bestMove: 'Kg5', bestMoveUci: 'g5f6' },
    engineBefore: { rawCp: 900 },
    engineAfter: { rawCp: 0 }
  });
  const stalemateFb = generateCoachFeedback(stalemateRec);
  assert.equal(stalemateFb.motif, 'stalemate-trap');
  assert.match(stalemateFb.headline, /stalemate/i);
  assert.match(stalemateFb.followup, /Kf6/);

  const pairRec = recordFromMove('4k3/1b6/8/4p3/3b4/1N6/2B2B2/4K3 w - - 0 25', 'Nxd4', {
    classification: { type: 'best', winDrop: 0 }
  });
  const pairFb = generateCoachFeedback(pairRec);
  assert.equal(pairFb.motif, 'bishop-pair');
  assert.match(pairFb.headline, /bishop pair/i);
});

test('coach feedback handles malformed records, missing SAN, mate-to-stalemate, and fallback capitalization cleanly', () => {
  // Empty record produces grammatically complete copy (never "was played.")
  const emptyFb = generateCoachFeedback({});
  assert.match(emptyFb.headline, /^This move was played\.$/);
  assert.doesNotMatch(emptyFb.summary, /\b(undefined|null|NaN|Infinity)\b/i);

  // Missing san recovers algebraic notation from prevFen + uci
  const missingSanFb = generateCoachFeedback({
    prevFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
    uci: 'e2e4',
    color: 'w',
    classification: { type: 'inaccuracy', bestMove: 'd4', bestMoveUci: 'd2d4' }
  });
  assert.match(missingSanFb.headline, /\be4\b/);
  assert.doesNotMatch(missingSanFb.headline, /^is /);

  // Stalemate blunder with mateBefore but missing rawCp still fires stalemate-trap
  const staleRec = recordFromMove('7k/5Q2/8/6K1/8/8/8/8 w - - 0 60', 'Kg6', {
    classification: { type: 'blunder', bestMove: 'Kf6', bestMoveUci: 'g5f6' },
    engineBefore: { mate: 1, rawCp: null },
    engineAfter: { rawCp: 0 }
  });
  const staleFb = generateCoachFeedback(staleRec);
  assert.equal(staleFb.motif, 'stalemate-trap');

  // Missed mate with empty bestMove capitalizes "The engine's top choice" at sentence start
  const missedMateFb = generateCoachFeedback(
    recordFromMove('4k3/8/8/8/8/8/4R3/4K3 w - - 0 40', 'Kd2', {
      classification: { type: 'blunder' },
      engineBefore: { mate: 3, rawCp: 10000 },
      engineAfter: { mate: null, rawCp: 300 }
    })
  );
  assert.doesNotMatch(missedMateFb.followup, /^the engine's top choice/);

  // Same-color promoted bishops never emit a bishop-pair claim
  const sameColorFb = generateCoachFeedback(
    recordFromMove('4k3/8/8/8/8/2B5/1B6/4K3 w - - 0 40', 'Kd2', {
      classification: { type: 'good' }
    })
  );
  assert.doesNotMatch(sameColorFb.summary, /bishop pair/i);
});

test('surfaces Syzygy tablebase WDL flips, unique saves, and draw holds deterministically', () => {
  const fen = '8/8/8/4k3/4P3/4K3/8/8 w - - 0 50';
  const dropRec = recordFromMove(fen, 'Kd3', {
    classification: {
      type: 'blunder',
      bestMove: 'Kf3',
      bestMoveUci: 'e3f3',
      syzygy: { wdlBefore: 'WIN', wdlAfter: 'DRAW' }
    }
  });
  const dropFb = generateCoachFeedback(dropRec);
  assert.equal(dropFb.motif, 'syzygy-wdl-drop');
  assert.equal(dropFb.badge, 'Tablebase flip');
  assert.match(dropFb.headline, /WIN to a DRAW/);
  assert.match(dropFb.followup, /Kf3/);

  const uniqueRec = recordFromMove(fen, 'Kf3', {
    classification: {
      type: 'great',
      syzygy: { wdlBefore: 'WIN', wdlAfter: 'WIN', uniquePreserving: true }
    }
  });
  const uniqueFb = generateCoachFeedback(uniqueRec);
  assert.equal(uniqueFb.motif, 'syzygy-only-save');
  assert.equal(uniqueFb.badge, 'Only TB move');
  assert.match(uniqueFb.headline, /only Syzygy tablebase move preserving the WIN/i);

  const drawRec = recordFromMove(fen, 'Ke2', {
    classification: {
      type: 'best',
      syzygy: { wdlBefore: 'DRAW', wdlAfter: 'DRAW' }
    }
  });
  const drawFb = generateCoachFeedback(drawRec);
  assert.equal(drawFb.motif, 'syzygy-draw-hold');
  assert.match(drawFb.headline, /Syzygy tablebase draw/i);
});
