import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeFeedbackClaims } from './grounded-commentary.js';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

test('sanitizeFeedbackClaims strips false structural and positional claims against real board state', () => {
  // Start position has NO isolated/doubled pawns, NO open files, NO outposts, NO passed pawns, NO unique bishop pair
  assert.doesNotMatch(
    sanitizeFeedbackClaims('White created an isolated pawn on e2.', { fenAfter: START_FEN }),
    /isolated pawn/i
  );
  assert.doesNotMatch(
    sanitizeFeedbackClaims('White got doubled pawns in the center.', { fenAfter: START_FEN }),
    /doubled pawns/i
  );
  assert.doesNotMatch(
    sanitizeFeedbackClaims('Rook seizes the open d-file.', { fenAfter: START_FEN }),
    /open d-file/i
  );
  assert.doesNotMatch(
    sanitizeFeedbackClaims('The knight lands on a great outpost.', { fenAfter: START_FEN }),
    /outpost/i
  );
  assert.doesNotMatch(
    sanitizeFeedbackClaims('White keeps the bishop pair.', { fenAfter: START_FEN }),
    /bishop pair/i
  );
  assert.doesNotMatch(
    sanitizeFeedbackClaims('Creates a dangerous passed pawn.', { fenAfter: START_FEN }),
    /passed pawn/i
  );
  assert.doesNotMatch(
    sanitizeFeedbackClaims('Weaves a mating net around the king.', { fenAfter: START_FEN }),
    /mating net/i
  );
  // Stripped king shield when king has zero pawns shielding it
  const bareKingFen = '4k3/8/8/8/8/8/8/4K3 w - - 0 40';
  assert.doesNotMatch(
    sanitizeFeedbackClaims('White keeps a solid king shield.', { fenAfter: bareKingFen, move: { color: 'w' } }),
    /solid king shield/i
  );
});

test('sanitizeFeedbackClaims preserves true positional claims verified on the board', () => {
  const isoAndOpenFen = '4k3/8/8/8/4P3/8/8/4K3 w - - 0 30';
  assert.match(
    sanitizeFeedbackClaims('White has an isolated pawn.', { fenAfter: isoAndOpenFen }),
    /isolated pawn/i
  );
  assert.match(
    sanitizeFeedbackClaims('Controls the open d-file.', { fenAfter: isoAndOpenFen }),
    /open d-file/i
  );
  assert.match(
    sanitizeFeedbackClaims('White pushes a passed pawn.', { fenAfter: isoAndOpenFen }),
    /passed pawn/i
  );

  const doubledFen = '4k3/8/8/4P3/4P3/8/8/4K3 w - - 0 30';
  assert.match(
    sanitizeFeedbackClaims('White has doubled pawns.', { fenAfter: doubledFen }),
    /doubled pawns/i
  );

  const outpostFen = '4k3/pp3ppp/8/3N4/2P5/8/PP3PPP/4K3 w - - 0 20';
  assert.match(
    sanitizeFeedbackClaims('White plants a knight outpost.', { fenAfter: outpostFen, move: { color: 'w' } }),
    /outpost/i
  );

  const pairFen = '4k3/8/8/8/8/8/2B2B2/4K3 w - - 0 30';
  assert.match(
    sanitizeFeedbackClaims('White holds the bishop pair.', { fenAfter: pairFen, move: { color: 'w' } }),
    /bishop pair/i
  );

  const shieldFen = '4k3/8/8/8/8/8/5PPP/6K1 w - - 0 30';
  assert.match(
    sanitizeFeedbackClaims('White keeps a solid king shield.', { fenAfter: shieldFen, move: { color: 'w' } }),
    /solid king shield/i
  );
});
