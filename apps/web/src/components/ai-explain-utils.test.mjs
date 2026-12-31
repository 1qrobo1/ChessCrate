import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInsightsAiPrompt,
  buildKeyMomentAiPrompt,
  isAiExplainAvailable
} from './ai-explain-utils.js';

test('isAiExplainAvailable enforces strict enabled + coachChat divide', () => {
  assert.equal(isAiExplainAvailable(null), false);
  assert.equal(isAiExplainAvailable(undefined), false);
  assert.equal(isAiExplainAvailable({ enabled: false, features: { coachChat: true } }), false);
  assert.equal(isAiExplainAvailable({ enabled: true, features: { coachChat: false } }), false);
  assert.equal(isAiExplainAvailable({ enabled: true, features: {} }), false);
  assert.equal(isAiExplainAvailable({ enabled: true, features: { coachChat: true } }), true);
});

test('buildInsightsAiPrompt embeds game headers, accuracy, verdict, and weakest principle', () => {
  const prompt = buildInsightsAiPrompt(
    { headers: { White: '1qschool1', Black: 'Opponent' } },
    {
      winChance: 61,
      coachVerdict: 'Strong ideas early, but 2 costly blunders decided the swings.',
      accuracyChart: { whiteAccuracy: 74.5, blackAccuracy: 71.2 },
      principles: {
        opening: [{ id: 'develop', label: 'Develop pieces', score: 4 }],
        middlegame: [{ id: 'king', label: 'Guard your king', score: -4 }]
      }
    },
    'w'
  );
  assert.match(prompt, /1qschool1 vs Opponent/);
  assert.match(prompt, /74\.5%/);
  assert.match(prompt, /Guard your king/);
  assert.match(prompt, /Stockfish/);
});

test('buildKeyMomentAiPrompt includes move, classification, FEN, and deterministic note', () => {
  const prompt = buildKeyMomentAiPrompt(
    {
      moveNumber: 14,
      color: 'w',
      san: 'Nxe5',
      prevFen: 'r1bqk2r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 4 5',
      fen: 'r1bqk2r/pppp1ppp/2n2n2/4N3/2B1P3/8/PPPP1PPP/RNBQ1RK1 b kq - 0 5',
      clock: '1:15',
      themes: ['fork', 'hangingPiece'],
      tacticalThreat: { message: 'Black can respond Nxe5.' },
      classification: {
        type: 'blunder',
        winDrop: 28.4,
        beforeCp: 120,
        afterCp: -240,
        syzygy: { wdlBefore: 'WIN', wdlAfter: 'DRAW' }
      },
      bestMove: { san: 'd3' },
      engineBefore: { pvSan: ['d3', 'Bc5', 'c3'] }
    },
    null,
    'Drops a full piece on e5.'
  );
  assert.match(prompt, /14\. Nxe5/);
  assert.match(prompt, /blunder/);
  assert.match(prompt, /28\.4/);
  assert.match(prompt, /Eval changed from \+1\.20 to -2\.40/);
  assert.match(prompt, /d3/);
  assert.match(prompt, /Best PV: d3 Bc5 c3/);
  assert.match(prompt, /Tactical threat: Black can respond Nxe5\./);
  assert.match(prompt, /Motifs: fork, hangingPiece/);
  assert.match(prompt, /Syzygy tablebase: WIN -> DRAW/);
  assert.match(prompt, /Clock: 1:15/);
  assert.match(prompt, /Position after the move \(FEN\):/);
  assert.match(prompt, /Drops a full piece on e5/);
});
