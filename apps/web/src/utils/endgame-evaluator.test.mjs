import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTechniqueHint,
  checkSyzygyWdlDrop,
  detectEndgameCheckpoints,
  gradeEndgameMove,
  pickSyzygyBestDefense
} from './endgame-evaluator.js';

function mockFetch(payload) {
  return async () => ({
    ok: true,
    status: 200,
    async json() {
      return payload;
    }
  });
}

test('gradeEndgameMove accepts WDL-preserving alternative moves via Syzygy (win & draw objectives)', async () => {
  const fen = '4k3/4P3/4K3/8/8/8/8/8 w - - 0 1'; // 3 pieces (<= 7)
  // Top-level category is mover's WDL before the move ('win').
  // In moves[], category is OPPONENT's WDL after the move ('loss' means mover wins).
  const winTb = {
    category: 'win',
    moves: [
      { uci: 'e6d6', category: 'loss' },
      { uci: 'e6f6', category: 'loss' },
      { uci: 'e6e5', category: 'draw' }
    ]
  };

  const altWin = await gradeEndgameMove({
    fenBefore: fen,
    playedUci: 'e6f6',
    solutionUci: 'e6d6',
    objective: 'win',
    syzygyOptions: { fetchImpl: mockFetch(winTb), cache: new Map() }
  });
  assert.equal(altWin.correct, true);
  assert.equal(altWin.exactMatch, false);
  assert.equal(altWin.source, 'syzygy');
  assert.equal(altWin.wdlBefore, 'WIN');
  assert.equal(altWin.wdlAfter, 'WIN');
  assert.equal(altWin.wdlDrop, false);

  const dropToDraw = await gradeEndgameMove({
    fenBefore: fen,
    playedUci: 'e6e5',
    solutionUci: 'e6d6',
    objective: 'win',
    syzygyOptions: { fetchImpl: mockFetch(winTb), cache: new Map() }
  });
  assert.equal(dropToDraw.correct, false);
  assert.equal(dropToDraw.wdlDrop, true);
  assert.equal(dropToDraw.wdlBefore, 'WIN');
  assert.equal(dropToDraw.wdlAfter, 'DRAW');
  assert.equal(dropToDraw.override?.type, 'blunder');

  // Draw objective accepts both draw-preserving AND winning upgrades
  const drawTb = {
    category: 'draw',
    moves: [
      { uci: 'e8f8', category: 'loss' }, // mover upgrades DRAW -> WIN
      { uci: 'e8e7', category: 'draw' }, // mover preserves DRAW
      { uci: 'e8d8', category: 'win' }   // mover drops DRAW -> LOSS
    ]
  };
  const drawHold = await gradeEndgameMove({
    fenBefore: '4k3/8/8/4P3/4K3/8/8/8 b - - 0 1',
    playedUci: 'e8e7',
    solutionUci: 'e8f8',
    objective: 'draw',
    syzygyOptions: { fetchImpl: mockFetch(drawTb), cache: new Map() }
  });
  assert.equal(drawHold.correct, true);
  assert.equal(drawHold.wdlAfter, 'DRAW');

  const drawDrop = await gradeEndgameMove({
    fenBefore: '4k3/8/8/4P3/4K3/8/8/8 b - - 0 1',
    playedUci: 'e8d8',
    solutionUci: 'e8e7',
    objective: 'draw',
    syzygyOptions: { fetchImpl: mockFetch(drawTb), cache: new Map() }
  });
  assert.equal(drawDrop.correct, false);
  assert.equal(drawDrop.wdlDrop, true);
  assert.equal(drawDrop.wdlAfter, 'LOSS');
});

test('checkSyzygyWdlDrop and pickSyzygyBestDefense detect blunders and degrade cleanly offline', async () => {
  const fen = '8/8/4k3/4P3/4K3/8/8/8 b - - 0 1';
  const tb = {
    category: 'draw',
    moves: [
      { uci: 'e6e7', category: 'draw' },
      { uci: 'e6d7', category: 'win' } // opponent wins -> DRAW -> LOSS blunder
    ]
  };

  const drop = await checkSyzygyWdlDrop({
    fenBefore: fen,
    playedUci: 'e6d7',
    syzygyOptions: { fetchImpl: mockFetch(tb), cache: new Map() }
  });
  assert.equal(drop?.wdlBefore, 'DRAW');
  assert.equal(drop?.wdlAfter, 'LOSS');
  assert.equal(drop?.bestUci, 'e6e7');

  const noDrop = await checkSyzygyWdlDrop({
    fenBefore: fen,
    playedUci: 'e6e7',
    syzygyOptions: { fetchImpl: mockFetch(tb), cache: new Map() }
  });
  assert.equal(noDrop, null);

  const bestDef = await pickSyzygyBestDefense(fen, {
    syzygyOptions: { fetchImpl: mockFetch(tb), cache: new Map() }
  });
  assert.equal(bestDef?.uci, 'e6e7');
  assert.equal(bestDef?.source, 'syzygy');

  // Offline / network error fallback never throws
  const offlineFetch = async () => { throw new Error('Network offline'); };
  const offlineGrade = await gradeEndgameMove({
    fenBefore: fen,
    playedUci: 'e6e7',
    solutionUci: 'e6e7',
    objective: 'draw',
    syzygyOptions: { fetchImpl: offlineFetch, cache: new Map() }
  });
  assert.equal(offlineGrade.correct, true);
  assert.equal(offlineGrade.source, 'exact-uci');
  assert.equal(offlineGrade.offlineFallback, true);
  assert.equal(await checkSyzygyWdlDrop({ fenBefore: fen, playedUci: 'e6d7', syzygyOptions: { fetchImpl: offlineFetch, cache: new Map() } }), null);
  assert.equal(await pickSyzygyBestDefense(fen, { syzygyOptions: { fetchImpl: offlineFetch, cache: new Map() } }), null);

  // > 7 pieces skips Syzygy automatically
  const eightPieceFen = '4k3/pppp4/8/8/8/8/PPPP4/4K3 w - - 0 1';
  let called = false;
  const skipGrade = await gradeEndgameMove({
    fenBefore: eightPieceFen,
    playedUci: 'e1d2',
    solutionUci: 'e1e2',
    objective: 'win',
    syzygyOptions: { fetchImpl: async () => { called = true; throw new Error('Should not call'); }, cache: new Map() }
  });
  assert.equal(called, false);
  assert.equal(skipGrade.source, 'exact-uci');
  assert.equal(skipGrade.correct, false);
});

test('detectEndgameCheckpoints and buildTechniqueHint identify opposition, rule of square, Lucena, Philidor, and rook cutoff', () => {
  // Direct opposition
  const direct = detectEndgameCheckpoints('4k3/8/4K3/8/8/8/8/8 w - - 0 1');
  assert.ok(direct.motifs.includes('direct-opposition'));

  // Distant opposition
  const distant = detectEndgameCheckpoints('4k3/8/8/8/4K3/8/8/8 w - - 0 1');
  assert.ok(distant.motifs.includes('distant-opposition'));

  // Rule of the square (White on f2 catches Black's a5 pawn; on g2 White is outside)
  const sqCaught = detectEndgameCheckpoints('7k/8/8/p7/8/8/5K2/8 w - - 0 1');
  assert.ok(sqCaught.motifs.includes('rule-of-square-caught'));
  const sqOutside = detectEndgameCheckpoints('7k/8/8/p7/8/8/6K1/8 w - - 0 1');
  assert.ok(sqOutside.motifs.includes('rule-of-square-outside'));

  // Key squares (White king on f6 ahead of e5 pawn)
  const ks = detectEndgameCheckpoints('4k3/8/5K2/4P3/8/8/8/8 w - - 0 1');
  assert.ok(ks.motifs.includes('key-squares'));

  // Lucena 4th-rank bridge
  const lucena = detectEndgameCheckpoints('3K4/3P4/8/8/5R2/8/8/3rk3 w - - 0 1');
  assert.ok(lucena.motifs.includes('lucena-bridge'));

  // Philidor 3rd/6th-rank defense
  const phil = detectEndgameCheckpoints('4k3/8/r7/3PK3/8/8/8/4R3 b - - 0 1');
  assert.ok(phil.motifs.includes('philidor-third-rank'));

  // Rook cutting off the enemy king
  const cut = detectEndgameCheckpoints('8/3P4/3K4/8/8/6k1/8/4R3 w - - 0 1');
  assert.ok(cut.motifs.includes('rook-cut-off'));

  const hint = buildTechniqueHint('4k3/8/r7/3PK3/8/8/8/4R3 b - - 0 1', {
    objective: 'draw',
    keyPrinciple: 'Switch to back-rank checks once the pawn reaches e6.'
  });
  assert.match(hint, /Philidor/i);
  assert.match(hint, /back-rank/i);
});
