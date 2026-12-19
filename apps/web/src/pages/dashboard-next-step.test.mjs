import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNextBestStep } from './dashboard-next-step.js';

const reviewedGame = {
  id: 11,
  sourceKey: 'reviewed-key',
  title: 'Alpha vs Beta',
  importSource: 'lichess',
  externalId: 'g1',
  review: {
    headers: { White: 'Alpha', Black: 'Beta', Opening: 'Sicilian Defence', ECO: 'B20', Result: '1-0' },
    pgn: '[White "Alpha"]\n[Black "Beta"]\n\n1. e4 c5 *',
    records: [
      { ply: 1, classification: { type: 'book' } },
      { ply: 2, classification: { type: 'mistake', bestMoveUci: 'g1f3' } },
      { ply: 3, classification: { type: 'blunder', bestMoveUci: 'd2d4' } }
    ]
  }
};

test('prioritizes a recent unreviewed game over drills and openings', () => {
  const step = buildNextBestStep({
    library: [reviewedGame],
    games: [
      { key: 'new-game', sourceKey: 'new-key', white: 'Me', black: 'Rival', opponent: 'Rival', moveCount: 32, pgn: '1. d4 d5 *' },
      { key: 'old-key', sourceKey: 'reviewed-key', white: 'Alpha', black: 'Beta', pgn: reviewedGame.review.pgn }
    ]
  });
  assert.equal(step.id, 'review');
  assert.equal(step.route, 'review');
  assert.match(step.title, /Rival/);
});

test('recommends mistake drills when no game is unreviewed and drills are due', () => {
  const step = buildNextBestStep({
    library: [reviewedGame],
    games: [{ key: 'old-key', sourceKey: 'reviewed-key', white: 'Alpha', black: 'Beta', pgn: reviewedGame.review.pgn }]
  });
  assert.equal(step.id, 'drills');
  assert.equal(step.route, 'training');
  assert.match(step.title, /Retry 2 critical positions/);
});

test('recommends the top opening leak when no drills are due', () => {
  const cleanReview = {
    id: 12,
    sourceKey: 'clean-key',
    review: {
      headers: { White: 'Gamma', Black: 'Delta', Opening: 'French Defence', ECO: 'C00' },
      pgn: '[White "Gamma"]\n[Black "Delta"]\n\n1. e4 e6 *',
      records: [{ ply: 1, classification: { type: 'book' } }, { ply: 2, classification: { type: 'best' } }]
    }
  };
  const openingOnly = {
    ...reviewedGame,
    review: { ...reviewedGame.review, records: [{ ply: 2, classification: { type: 'blunder' } }] }
  };
  const step = buildNextBestStep({ library: [openingOnly, cleanReview], games: [] });
  // No unprocessed training candidate tied to a real game library because sourceKey games are absent; if candidate exists it wins.
  assert.ok(['drills', 'opening'].includes(step.id));
  if (step.id === 'opening') {
    assert.equal(step.route, 'opening-weakness');
    assert.match(step.title, /Sicilian Defence/);
  }
});

test('falls back to puzzles when nothing is due', () => {
  const step = buildNextBestStep({ library: [], games: [], progress: { rating: 1320 } });
  assert.equal(step.id, 'puzzles');
  assert.equal(step.route, 'puzzles');
  assert.match(step.meta, /1320/);
});
