import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseUciInfoLine,
  finalizeUciSearch,
  formatPvAsSan,
  reviewGameInClient,
  deepAnalyzeInClient,
  compareMaiaInClient,
  selectClientBotMove,
  buildReviewSummaries
} from './client-engine-logic.js';

test('parseUciInfoLine extracts depth, multipv, cp/mate, and pv moves', () => {
  const cpLine = parseUciInfoLine('info depth 18 seldepth 24 multipv 2 score cp -42 nodes 120000 pv e7e5 g1f3 b8c6');
  assert.equal(cpLine.depth, 18);
  assert.equal(cpLine.multipv, 2);
  assert.equal(cpLine.sideCp, -42);
  assert.equal(cpLine.bestMoveUci, 'e7e5');
  assert.deepEqual(cpLine.pv, ['e7e5', 'g1f3', 'b8c6']);

  const mateLine = parseUciInfoLine('info depth 14 multipv 1 score mate 3 pv d1h5 g7g6 h5e5');
  assert.equal(mateLine.mate, 3);
  assert.equal(mateLine.sideCp, 9700);

  const negMate5 = parseUciInfoLine('info depth 14 multipv 1 score mate -5 pv g1f1');
  const negMate1 = parseUciInfoLine('info depth 14 multipv 2 score mate -1 pv g1h1');
  assert.equal(negMate5.sideCp, -9500);
  assert.equal(negMate1.sideCp, -9900);
  assert.ok(negMate5.sideCp > negMate1.sideCp, 'slower mate against mover must rank above faster mate');
  assert.equal(parseUciInfoLine('info depth 12 score cp 10 lowerbound pv e2e4'), null);
});

test('finalizeUciSearch normalizes scores to White POV for Black to move', () => {
  const blackTurnFen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const linesByPv = new Map([
    [1, { sideCp: -25, mate: undefined, depth: 16, bestMoveUci: 'e7e5', pv: ['e7e5', 'g1f3'] }],
    [2, { sideCp: -40, mate: undefined, depth: 16, bestMoveUci: 'c7c5', pv: ['c7c5', 'g1f3'] }]
  ]);
  const res = finalizeUciSearch({
    fen: blackTurnFen,
    bestMoveUci: 'e7e5',
    linesByPv,
    reachedDepth: 16,
    requestedDepth: 16
  });
  // Black's -25 sideCp means White is +25 cp ahead
  assert.equal(res.rawCp, 25);
  assert.equal(res.score, '+0.3');
  assert.equal(res.alternatives.length, 2);
  assert.equal(res.alternatives[0].rawCp, 25);
  assert.equal(res.alternatives[1].rawCp, 40);
  assert.equal(res.runtime, 'browser-worker');
});

test('formatPvAsSan translates UCI sequence to SAN', () => {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  assert.deepEqual(formatPvAsSan(startFen, ['e2e4', 'e7e5', 'g1f3']), ['e4', 'e5', 'Nf3']);
});

test('reviewGameInClient reviews a full PGN with memoized MultiPV searches', async () => {
  const calls = [];
  const stubAnalyze = async (fen, depth, _onUpdate, _signal, multiPv) => {
    calls.push({ fen, depth, multiPv });
    return {
      rawCp: 20,
      score: '+0.2',
      bestMove: 'e2e4',
      bestMoveUci: 'e2e4',
      pv: ['e2e4'],
      alternatives: [
        { rank: 1, rawCp: 20, bestMoveUci: 'e2e4', depth, pv: ['e2e4'] },
        { rank: 2, rawCp: 10, bestMoveUci: 'd2d4', depth, pv: ['d2d4'] }
      ],
      depth,
      engineName: 'Stub Stockfish Worker',
      runtime: 'browser-worker'
    };
  };
  const review = await reviewGameInClient('[WhiteElo "850"]\n[BlackElo "2150"]\n\n1. e4 e5 2. Nf3 Nc6 *', 12, stubAnalyze, {
    concurrency: 2,
    classifierProfile: 'chesscom'
  });
  assert.equal(review.records.length, 4);
  assert.equal(review.analysisSettings.runtime, 'browser-worker');
  assert.equal(review.analysisSettings.classifierProfile, 'chesscom');
  assert.equal(review.analysisSettings.ratingAdaptive, true);
  assert.equal(review.records[0].playerElo, 850);
  assert.equal(review.records[1].playerElo, 2150);
  assert.equal(review.records[0].classification.ratingPolicy?.tier, 'beginner');
  assert.equal(review.records[1].classification.ratingPolicy?.tier, 'advanced');
  assert.ok(typeof review.summaries.w.accuracy === 'number');
  // Interior book plies (0, 1, 2) are zero-cost skipped while transition ply 3 + final FEN are evaluated.
  assert.equal(review.analysisSettings.zeroCostSkips.bookPliesSkipped, 3);
  assert.ok(calls.length >= 2);
});

test('reviewGameInClient skips 1-legal-move forced positions and derives exact evaluation from child FEN', async () => {
  const searchedFens = [];
  const stubAnalyze = async (fen, depth) => {
    searchedFens.push(fen);
    return {
      rawCp: -320,
      score: '-3.2',
      bestMove: 'e8f7',
      bestMoveUci: 'e8f7',
      pv: ['e8f7'],
      alternatives: [{ rank: 1, rawCp: -320, bestMoveUci: 'e8f7', depth, pv: ['e8f7'] }],
      depth,
      engineName: 'Stub Stockfish Worker',
      runtime: 'browser-worker'
    };
  };
  // After 1. e4 f6 2. Qh5+ g6 (g6 is the ONLY legal move for Black!) 3. Qf3
  const forcedPgn = '1. e4 f6 2. Qh5+ g6 3. Qf3 *';
  const review = await reviewGameInClient(forcedPgn, 12, stubAnalyze, {
    concurrency: 2,
    classifierProfile: 'chesscom',
    fastMode: true,
    enableSyzygy: false
  });
  assert.equal(review.analysisSettings.zeroCostSkips.forcedPliesSkipped, 1);
  // Black's forced 2...g6 prevFen must NOT have been sent to Stockfish.
  const forcedPrevFen = review.records[3].prevFen;
  assert.equal(searchedFens.includes(forcedPrevFen), false);
  assert.equal(review.records[3].engineBefore.forcedMoveDerived, true);
  assert.equal(review.records[3].engineBefore.bestMoveUci, 'g7g6');
  assert.equal(review.records[3].engineBefore.rawCp, review.records[3].engineAfter.rawCp);
});

test('deepAnalyzeInClient returns MultiPV SAN lines, numeric cpl, and rating-adaptive reclassification', async () => {
  const prevFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const afterFen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const stubAnalyze = async (fen, depth) => ({
    rawCp: 30,
    score: '+0.3',
    bestMove: fen === prevFen ? 'e2e4' : 'e7e5',
    bestMoveUci: fen === prevFen ? 'e2e4' : 'e7e5',
    pv: fen === prevFen ? ['e2e4', 'e7e5'] : ['e7e5', 'g1f3'],
    alternatives: [
      { rank: 1, rawCp: 30, bestMoveUci: fen === prevFen ? 'e2e4' : 'e7e5', depth, pv: fen === prevFen ? ['e2e4', 'e7e5'] : ['e7e5', 'g1f3'] },
      { rank: 2, rawCp: 22, bestMoveUci: fen === prevFen ? 'd2d4' : 'c7c5', depth, pv: fen === prevFen ? ['d2d4', 'd7d5'] : ['c7c5', 'g1f3'] }
    ],
    depth,
    engineName: 'Stockfish 19 WASM (WebWorker)'
  });

  const deep = await deepAnalyzeInClient(
    { fen: afterFen, prevFen, playedUci: 'e2e4', san: 'e4', ply: 1, depth: 20, multiPv: 2, playerElo: 800 },
    stubAnalyze
  );
  assert.equal(deep.depth, 20);
  assert.equal(deep.runtime, 'browser-worker');
  assert.equal(deep.lines.length, 2);
  assert.deepEqual(deep.lines[0].pvSan, ['e5', 'Nf3']);
  assert.ok(deep.reclassification);
  assert.equal(deep.reclassification.bestMoveSan, 'e4');
  assert.equal(typeof deep.reclassification.cpl, 'number');
  assert.equal(deep.reclassification.ratingPolicy?.playerElo, 800);
  assert.equal(deep.reclassification.ratingPolicy?.tier, 'beginner');
});

test('compareMaiaInClient and selectClientBotMove run cleanly client-side', async () => {
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const stubAnalyze = async (_fen, depth) => ({
    rawCp: 25,
    score: '+0.3',
    bestMove: 'e2e4',
    bestMoveUci: 'e2e4',
    pv: ['e2e4'],
    alternatives: [
      { rank: 1, rawCp: 25, bestMoveUci: 'e2e4', depth, pv: ['e2e4'] },
      { rank: 2, rawCp: 20, bestMoveUci: 'd2d4', depth, pv: ['d2d4'] }
    ],
    depth
  });
  const maia = await compareMaiaInClient(
    { fen: startFen, targetElo: 1500, playedUci: 'e2e4' },
    stubAnalyze,
    async () => [{ uci: 'e2e4', san: 'e4', white: 400, draws: 100, black: 350 }]
  );
  assert.equal(maia.elo, 1500);
  assert.equal(maia.runtime, 'browser-worker');
  assert.ok(maia.moves.length >= 1);

  const botReply = await selectClientBotMove(
    { fen: startFen, personaId: 'fan', tilt: 0 },
    stubAnalyze,
    { random: () => 0.1 }
  );
  assert.equal(botReply.persona.id, 'fan');
  assert.equal(botReply.runtime, 'browser-worker');
  assert.ok(botReply.move.san);
  assert.ok(botReply.fen.includes(' b '));
});

test('reviewGameInClient supports fastMode 1-PV (#17b fallback) and chesscom-hybrid with Syzygy WDL override', async () => {
  const fastCalls = [];
  const stub1Pv = async (fen, depth, _onUpdate, _signal, multiPv) => {
    fastCalls.push({ fen, depth, multiPv });
    return {
      rawCp: 20,
      score: '+0.2',
      bestMove: 'e2e4',
      bestMoveUci: 'e2e4',
      pv: ['e2e4'],
      depth,
      engineName: 'Stub Stockfish 1PV',
      runtime: 'browser-worker'
    };
  };
  const fastReview = await reviewGameInClient(
    '[WhiteElo "1300"]\n[BlackElo "1300"]\n\n1. e4 {[%clk 0:10:00]} e5 {[%clk 0:10:00]} 2. Nf3 {[%clk 0:09:50]} Nc6 {[%clk 0:09:48]} *',
    12,
    stub1Pv,
    { classifierProfile: 'chesscom', fastMode: true, enableSyzygy: false }
  );
  assert.equal(fastReview.analysisSettings.fastMode, true);
  assert.equal(fastReview.analysisSettings.classificationMultiPv, 1);
  assert.equal(fastReview.analysisSettings.hybridMode, 'fast-1pv-seq17b');
  assert.ok(fastCalls.every((c) => c.multiPv === 1), 'fastMode must only request 1-PV engine searches');

  // Verify chesscom-hybrid + Syzygy WDL override on a 6-piece endgame position
  const endgamePgn = '[SetUp "1"]\n[FEN "8/5k2/4R3/5P2/3r4/7B/8/5K2 w - - 3 63"]\n[WhiteElo "1400"]\n[BlackElo "1400"]\n\n63. f6 *';
  const stubEndgame = async (fen, depth) => ({
    rawCp: fen.includes('5P2') ? 550 : 0,
    score: fen.includes('5P2') ? '+5.5' : '0.0',
    bestMove: 'e6e7',
    bestMoveUci: 'e6e7',
    pv: ['e6e7'],
    alternatives: [
      { rank: 1, rawCp: 550, bestMoveUci: 'e6e7', depth, pv: ['e6e7'] },
      { rank: 2, rawCp: 0, bestMoveUci: 'f5f6', depth, pv: ['f5f6'] }
    ],
    depth,
    engineName: 'Stub Stockfish Worker',
    runtime: 'browser-worker'
  });
  const hybridReview = await reviewGameInClient(endgamePgn, 12, stubEndgame, {
    classifierProfile: 'chesscom-hybrid',
    syzygyOptions: {
      requestDelayMs: 0,
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        async json() {
          return {
            category: 'win',
            moves: [
              { uci: 'e6e7', category: 'loss' },
              { uci: 'f5f6', category: 'draw' }
            ]
          };
        }
      })
    }
  });
  assert.equal(hybridReview.analysisSettings.hybridMode, 'triblend-phase-split');
  assert.equal(hybridReview.analysisSettings.syzygy.overridden, 1);
  assert.equal(hybridReview.records[0].classification.type, 'blunder');
  assert.equal(hybridReview.records[0].classification.syzygy?.wdlBefore, 'WIN');
  assert.equal(hybridReview.records[0].classification.syzygy?.wdlAfter, 'DRAW');
});

test('reviewGameInClient supports non-blocking deferSyzygy with reactive onSyzygyUpdate reconciliation and offline fallback', async () => {
  const endgamePgn = '[SetUp "1"]\n[FEN "8/5k2/4R3/5P2/3r4/7B/8/5K2 w - - 3 63"]\n[WhiteElo "1400"]\n[BlackElo "1400"]\n[TimeControl "600"]\n[Result "1/2-1/2"]\n\n63. f6 *';
  const stubEndgame = async (fen, depth) => ({
    rawCp: fen.includes('5P2') ? 120 : 85,
    score: fen.includes('5P2') ? '+1.2' : '+0.9',
    bestMove: 'e6e7',
    bestMoveUci: 'e6e7',
    pv: ['e6e7'],
    alternatives: [
      { rank: 1, rawCp: 120, bestMoveUci: 'e6e7', depth, pv: ['e6e7'] },
      { rank: 2, rawCp: 85, bestMoveUci: 'f5f6', depth, pv: ['f5f6'] }
    ],
    depth,
    engineName: 'Stub Stockfish Worker',
    runtime: 'browser-worker'
  });

  let resolveFetch;
  const fetchPromise = new Promise((resolve) => { resolveFetch = resolve; });
  let patchedReview = null;
  let resolvePatch;
  const patchPromise = new Promise((resolve) => { resolvePatch = resolve; });

  const initialReview = await reviewGameInClient(endgamePgn, 12, stubEndgame, {
    classifierProfile: 'chesscom-hybrid',
    deferSyzygy: true,
    onSyzygyUpdate: (updated) => {
      patchedReview = updated;
      resolvePatch(updated);
    },
    syzygyOptions: {
      requestDelayMs: 0,
      cache: new Map(),
      fetchImpl: async () => fetchPromise
    }
  });

  // Immediate non-blocking return before Syzygy resolves
  assert.equal(initialReview.analysisSettings.syzygy.status, 'probing');
  assert.equal(initialReview.analysisSettings.syzygy.probing, true);
  assert.equal(initialReview.analysisSettings.syzygy.eligible, 1);
  assert.notEqual(initialReview.records[0].classification.type, 'blunder');
  assert.equal(patchedReview, null);

  // Now resolve the remote Syzygy probe with WIN -> DRAW override
  resolveFetch({
    ok: true,
    status: 200,
    async json() {
      return {
        category: 'win',
        moves: [
          { uci: 'e6e7', category: 'loss' },
          { uci: 'f5f6', category: 'draw' }
        ]
      };
    }
  });

  const reconciled = await patchPromise;
  assert.equal(reconciled.analysisSettings.syzygy.status, 'verified');
  assert.equal(reconciled.analysisSettings.syzygy.probing, false);
  assert.equal(reconciled.analysisSettings.syzygy.overridden, 1);
  assert.equal(reconciled.records[0].classification.type, 'blunder');
  assert.equal(reconciled.records[0].classification.syzygy?.overridden, true);
  assert.equal(reconciled.summaries.w.counts.blunder, 1);
  assert.equal(typeof reconciled.summaries.w.accuracy, 'number');
  assert.equal(typeof reconciled.summaries.w.gameRating, 'number');

  // Offline fallback degrades quietly without throwing
  let offlinePatched = null;
  const offlineDone = new Promise((resolve) => {
    void reviewGameInClient(endgamePgn, 12, stubEndgame, {
      classifierProfile: 'chesscom-hybrid',
      deferSyzygy: true,
      onSyzygyUpdate: (updated) => {
        offlinePatched = updated;
        resolve(updated);
      },
      syzygyOptions: {
        requestDelayMs: 0,
        cache: new Map(),
        fetchImpl: async () => { throw new Error('Network offline'); }
      }
    });
  });
  await offlineDone;
  assert.equal(offlinePatched.analysisSettings.syzygy.status, 'offline');
  assert.equal(offlinePatched.analysisSettings.syzygy.offlineFallback, true);
});

test('reviewGameInClient deduplicates Pass 2 verification positions and keeps 100% parity across concurrency levels', async () => {
  const pgn = '[WhiteElo "1500"]\n[BlackElo "1500"]\n\n1. e4 e5 2. Nf3 Nc6 3. a3 a6 4. b4 h6 5. Bb2 g5 6. h3 f6 *';
  const makeStub = () => {
    const calls = [];
    const fn = async (fen, depth, _onUpdate, _signal, multiPv, workerIndex) => {
      calls.push({ fen, depth, multiPv, workerIndex });
      // Trigger a clear blunder swing on move 4 (ply 6 -> 7) so Pass 2 rechecks consecutive plies.
      const [, turn, , , , moveNumStr] = fen.split(/\s+/);
      const moveNum = Number(moveNumStr) || 1;
      const rawCp = moveNum < 4 ? 20 : (moveNum === 4 && turn === 'w' ? 360 : -360);
      return {
        rawCp,
        score: `${rawCp >= 0 ? '+' : ''}${(rawCp / 100).toFixed(1)}`,
        bestMove: 'f1c4',
        bestMoveUci: 'f1c4',
        pv: ['f1c4'],
        alternatives: [
          { rank: 1, rawCp, bestMoveUci: 'f1c4', depth, pv: ['f1c4'] },
          { rank: 2, rawCp: rawCp - 90, bestMoveUci: 'd2d3', depth, pv: ['d2d3'] }
        ],
        depth,
        engineName: 'Stub Stockfish',
        runtime: 'browser-worker'
      };
    };
    return { calls, fn };
  };

  const single = makeStub();
  const multi = makeStub();

  const review1 = await reviewGameInClient(pgn, 14, single.fn, {
    concurrency: 1,
    classifierProfile: 'chesscom',
    fastMode: false,
    enableSyzygy: false
  });
  const review4 = await reviewGameInClient(pgn, 14, multi.fn, {
    concurrency: 4,
    classifierProfile: 'chesscom',
    fastMode: false,
    enableSyzygy: false
  });

  // 100% identical move classifications and summaries regardless of worker concurrency.
  assert.deepEqual(
    review4.records.map((r) => ({ ply: r.ply, type: r.classification.type, loss: r.classification.loss })),
    review1.records.map((r) => ({ ply: r.ply, type: r.classification.type, loss: r.classification.loss }))
  );
  assert.deepEqual(review4.summaries, review1.summaries);

  // Every Pass 2 (depth > 14) FEN must be searched at most ONCE (no duplicate MultiPV=1 + MultiPV=2/3 search).
  const pass2Calls = multi.calls.filter((c) => c.depth > 14);
  assert.ok(pass2Calls.length > 0, 'Expected Pass 2 recheck calls at deeper depth');
  const uniquePass2Fens = new Set(pass2Calls.map((c) => c.fen));
  assert.equal(pass2Calls.length, uniquePass2Fens.size, 'Pass 2 must never search the same FEN twice at verification depth');

  // Verify worker lanes 0..3 were assigned contiguously during Pass 1.
  const usedLanes = new Set(multi.calls.filter((c) => c.depth === 14).map((c) => c.workerIndex));
  assert.equal(usedLanes.size, 4);
});

test('reviewGameInClient emits live evaluating position FEN, move label, and best move in onProgress for Pass 1 and Pass 2', async () => {
  const pgn = '[WhiteElo "1500"]\n[BlackElo "1500"]\n\n1. e4 e5 2. Nf3 Nc6 3. a3 a6 4. b4 h6 5. Bb2 g5 6. h3 f6 *';
  const progressEvents = [];
  const stubAnalyze = async (fen, depth) => {
    const [, turn, , , , moveNumStr] = fen.split(/\s+/);
    const moveNum = Number(moveNumStr) || 1;
    const rawCp = moveNum < 4 ? 20 : (moveNum === 4 && turn === 'w' ? 360 : -360);
    return {
      rawCp,
      score: `${rawCp >= 0 ? '+' : ''}${(rawCp / 100).toFixed(1)}`,
      bestMove: 'f1c4',
      bestMoveUci: 'f1c4',
      pv: ['f1c4'],
      alternatives: [
        { rank: 1, rawCp, bestMoveUci: 'f1c4', depth, pv: ['f1c4'] },
        { rank: 2, rawCp: rawCp - 90, bestMoveUci: 'd2d3', depth, pv: ['d2d3'] }
      ],
      depth,
      engineName: 'Stub Stockfish',
      runtime: 'browser-worker'
    };
  };

  await reviewGameInClient(pgn, 14, stubAnalyze, {
    concurrency: 2,
    classifierProfile: 'chesscom',
    fastMode: false,
    enableSyzygy: false,
    onProgress: (ev) => progressEvents.push(ev)
  });

  const initialEvents = progressEvents.filter((e) => e.phase === 'initial');
  const verifyEvents = progressEvents.filter((e) => e.phase === 'verify');
  assert.ok(initialEvents.length >= 13, 'Expected initial progress events for every position');
  assert.ok(verifyEvents.length > 0, 'Expected Pass 2 verify progress events');
  assert.ok(initialEvents.every((e) => typeof e.fen === 'string' && e.fen.includes('/')));
  assert.ok(initialEvents.some((e) => e.state === 'evaluating'));
  assert.ok(initialEvents.some((e) => e.state === 'evaluated' && e.bestMoveUci === 'f1c4' && typeof e.score === 'string'));
  assert.ok(verifyEvents.some((e) => e.depth >= 16 && typeof e.fen === 'string' && e.fen.includes('/')));
});

test('reviewGameInClient uses 3-stage pipeline: 1-PV Stage 1, targeted warm-Hash MultiPV Stage 2, and Pass 2 flip-to-best safety net', async () => {
  const pgn = '[WhiteElo "1500"]\n[BlackElo "1500"]\n\n1. e4 e5 2. Nf3 Nc6 3. a3 a6 4. b4 h6 5. Bb2 g5 *';
  const calls = [];
  const stubAnalyze = async (fen, depth, _onUpdate, _signal, multiPv, workerIndex) => {
    calls.push({ fen, depth, multiPv, workerIndex });
    const [, turn, , , , moveNumStr] = fen.split(/\s+/);
    const moveNum = Number(moveNumStr) || 1;
    // Move 3. a3 matches bestMove=a2a3 -> triggers Stage 2 MultiPV upgrade on warm Hash!
    // Move 4. b4 looks like a blunder at depth 14 (bestMove=f1c4), then at Pass 2 (depth >= 16)
    // flips so bestMove becomes b2b4 (matching played move) -> triggers Pass 2 MultiPV safety net!
    const isMove3Before = moveNum === 3 && turn === 'w';
    const isMove4Before = moveNum === 4 && turn === 'w';
    const rawCp = moveNum < 4 ? 20 : (isMove4Before ? 320 : -240);
    const bestMoveUci = isMove3Before ? 'a2a3' : (isMove4Before && depth >= 16 ? 'b2b4' : 'f1c4');
    return {
      rawCp,
      score: `${rawCp >= 0 ? '+' : ''}${(rawCp / 100).toFixed(1)}`,
      bestMove: bestMoveUci,
      bestMoveUci,
      pv: [bestMoveUci],
      alternatives: [
        { rank: 1, rawCp, bestMoveUci, depth, pv: [bestMoveUci] },
        ...(multiPv >= 2 ? [{ rank: 2, rawCp: rawCp - 120, bestMoveUci: 'd2d3', depth, pv: ['d2d3'] }] : [])
      ],
      depth,
      engineName: 'Stub Stockfish',
      runtime: 'browser-worker'
    };
  };

  await reviewGameInClient(pgn, 14, stubAnalyze, {
    concurrency: 2,
    classifierProfile: 'chesscom',
    fastMode: false,
    enableSyzygy: false
  });

  // Known opening book ply 0 (1. e4) stays 1-PV in Pass 1
  const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const startCalls = calls.filter((c) => c.fen === startFen);
  assert.ok(startCalls.every((c) => c.multiPv === 1), 'Known opening theory ply should stay 1-PV');

  // Non-book best move (3. a3) gets upgraded to MultiPV>=2 in Stage 2 (depth 13 warm Hash)
  const move3Calls = calls.filter((c) => c.depth <= 14 && c.fen.endsWith(' 3') && c.fen.includes(' w '));
  assert.ok(move3Calls.some((c) => c.multiPv >= 2), 'Non-book best move should receive MultiPV in Stage 2');

  // Safety net: Pass 2 flipped 4. b4 to bestMove='b2b4', so it must be upgraded to MultiPV>=2
  const move4Pass1 = calls.find((c) => c.depth === 14 && c.fen.endsWith(' 4') && c.fen.includes(' w '));
  const move4Pass2 = calls.filter((c) => c.depth >= 16 && c.fen === move4Pass1.fen);
  assert.ok(move4Pass2.some((c) => c.multiPv >= 2), 'Expected Pass 2 safety net to upgrade FEN to MultiPV when deeper bestMove matches played move');
});

test('P2-3 regression: ACPL is null when a side has no eligible non-book/non-forced moves', () => {
  const onlyBookAndForced = [
    { color: 'w', san: 'e4', classification: { type: 'book', centipawnLoss: 0, winDrop: 0 } },
    { color: 'w', san: 'Kf1', forced: true, classification: { type: 'forced', centipawnLoss: 0, winDrop: 0 } }
  ];
  const summaries = buildReviewSummaries(onlyBookAndForced, {});
  assert.equal(summaries.w.averageCentipawnLoss, null);
  assert.equal(summaries.b.averageCentipawnLoss, null);

  const withRealMove = [
    ...onlyBookAndForced,
    { color: 'w', san: 'Nf3', classification: { type: 'best', centipawnLoss: 12, winDrop: 0 } }
  ];
  assert.equal(buildReviewSummaries(withRealMove, {}).w.averageCentipawnLoss, '12.0');
});


