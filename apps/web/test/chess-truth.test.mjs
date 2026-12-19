// Permanent chess-truth gate.
//
// Verifies every bundled drill position, puzzle pool, opening variation, trap,
// model game, strategy overlay, deterministic comment/hint and video source
// against chess.js and the bundled Stockfish 19 Lite WASM engine. No network
// access is required.
//
// Run from the repo root:
//   node --test apps/web/test/chess-truth.test.mjs

import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';

import {
  ENDGAME_TRAINER_BANK,
  STARTER_CONVERSION_SET,
  STARTER_BLUNDER_SHIELD,
  STARTER_BLUNDER_FIX,
  STARTER_WOODPECKER_SET,
  MATE_DRILL_POOL,
  QUIET_MOVE_DRILL_POOL,
  INTUITION_STORM_POOL
} from '../src/data/human-cc0-pools.js';
import {
  EVAL_DRILL_POSITIONS,
  BLINDFOLD_DRILL_BANK,
  THINKING_PROCESS_BANK
} from '../src/data/grounded-drills.js';
import { MANEUVERS_FLOW_BANK } from '../src/data/maneuvers-bank.js';
import * as advancedDrills from '../src/data/advanced-drills-bank.js';
import {
  FEATURED_OPENINGS,
  START_FEN,
  getFeaturedOpening,
  filterFeaturedOpenings,
  relatedOpenings,
  openingMatchesEco,
  summarizeOpeningMovesForSquares
} from '../src/data/openings-guide.js';
import {
  CURATED_VIDEO_LESSONS,
  VIDEO_LESSON_PLACEMENTS,
  lessonsForPlacement,
  youtubeEmbedUrl,
  youtubeWatchUrl
} from '../src/data/curated-video-lessons.js';
import {
  computeBoardFacts,
  describePreSubmissionChecks,
  buildGroundedCommentary,
  formatPvSan,
  buildEvalDrillHints,
  buildBlindfoldHint,
  buildProphylaxisHints,
  sanitizeFeedbackClaims
} from '../src/utils/grounded-commentary.js';
import {
  EVAL_SYMBOLS,
  cpToEvalSymbol,
  formatEvalScore,
  extractForcingMoves,
  flipFenTurn
} from '../src/utils/drill-engines.js';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(HERE, '..');
const SRC = path.join(WEB_ROOT, 'src');
const readSrc = (relative) => readFileSync(path.join(SRC, relative), 'utf8');

const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const SQUARE_RE = /^[a-h][1-8]$/;
const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;

// ---------------------------------------------------------------------------
// Stockfish 19 Lite WASM helper (UCI over stdio, deterministic per position)
// ---------------------------------------------------------------------------

let engine = null;

async function startEngine() {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'occ-chess-truth-sf-'));
  copyFileSync(
    path.join(WEB_ROOT, 'public/stockfish/stockfish-19-lite-single.js'),
    path.join(dir, 'sf.cjs')
  );
  copyFileSync(
    path.join(WEB_ROOT, 'public/stockfish/stockfish-19-lite-single.wasm'),
    path.join(dir, 'sf.wasm')
  );
  const child = spawn(process.execPath, [path.join(dir, 'sf.cjs')], {
    stdio: ['pipe', 'pipe', 'pipe']
  });
  let buffer = '';
  const listeners = new Set();
  child.stdout.on('data', (chunk) => {
    buffer += chunk.toString();
    let index;
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) continue;
      for (const listener of [...listeners]) listener(line);
    }
  });
  child.stderr.on('data', () => { /* WASM diagnostics are not needed here. */ });

  const send = (command) => child.stdin.write(`${command}\n`);
  const waitLine = (predicate, timeoutMs = 30_000) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      listeners.delete(listener);
      reject(new Error('Stockfish 19 timed out waiting for a UCI reply.'));
    }, timeoutMs);
    const listener = (line) => {
      if (!predicate(line)) return;
      clearTimeout(timer);
      listeners.delete(listener);
      resolve(line);
    };
    listeners.add(listener);
  });

  const uciDone = waitLine((line) => line === 'uciok');
  send('uci');
  await uciDone;
  send('setoption name Threads value 1');
  send('setoption name Hash value 16');
  const readyDone = waitLine((line) => line === 'readyok');
  send('isready');
  await readyDone;

  async function analyze(fen, depth = 10) {
    let last = null;
    const done = waitLine((line) => {
      if (line.startsWith('info ') && line.includes(' pv ') && / score (cp|mate) /.test(line)) {
        const depthMatch = line.match(/ depth (\d+) /);
        const scoreMatch = line.match(/ score (cp|mate) (-?\d+) /);
        const pvMatch = line.match(/ pv (.+)$/);
        if (depthMatch && scoreMatch && pvMatch) {
          last = {
            depth: Number(depthMatch[1]),
            type: scoreMatch[1],
            value: Number(scoreMatch[2]),
            pv: pvMatch[1].trim().split(/\s+/)
          };
        }
      }
      return line.startsWith('bestmove ');
    });
    send('setoption name Clear Hash value true');
    send(`position fen ${fen}`);
    send(`go depth ${depth}`);
    const bestLine = await done;
    const bestmove = bestLine.split(/\s+/)[1];
    const turn = String(fen).split(/\s+/)[1] === 'b' ? 'b' : 'w';
    const sign = turn === 'b' ? -1 : 1;
    return {
      cp: last?.type === 'cp' ? last.value * sign : 0,
      mate: last?.type === 'mate' ? last.value * sign : null,
      bestmove,
      pv: last?.pv || [],
      depth: last?.depth || 0
    };
  }

  return {
    analyze,
    close() {
      try { child.stdin.write('quit\n'); } catch (_error) { /* ignore */ }
      try { child.kill(); } catch (_error) { /* ignore */ }
      rmSync(dir, { recursive: true, force: true });
    }
  };
}

before(async () => {
  engine = await startEngine();
});

after(() => {
  engine?.close();
});

// ---------------------------------------------------------------------------
// Shared chess helpers
// ---------------------------------------------------------------------------

function playUci(chess, uci) {
  assert.match(String(uci || ''), UCI_RE, `invalid UCI move: ${uci}`);
  return chess.move({
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    ...(uci[4] ? { promotion: uci[4] } : {})
  });
}

function replayUciLine(startFen, uciMoves) {
  const chess = new Chess(startFen);
  const moves = [];
  for (const uci of uciMoves) {
    const played = playUci(chess, uci);
    assert.ok(played, `illegal move ${uci} in line from ${startFen}`);
    moves.push(played);
  }
  return { chess, moves };
}

function materialFor(fen, color) {
  const chess = new Chess(fen);
  let total = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.color === color) total += PIECE_VALUES[cell.type] || 0;
    }
  }
  return total;
}

function assertTraceableSource(source, label) {
  const url = source.sourceUrl || source.url;
  assert.match(String(source.puzzleId || ''), /^[A-Za-z0-9]+$/, `${label} needs a Lichess puzzle id`);
  assert.ok(String(source.gameId || '').length > 0, `${label} needs a Lichess game id`);
  assert.equal(
    url,
    `https://lichess.org/training/${source.puzzleId}`,
    `${label} source URL must point at its Lichess puzzle`
  );
  assert.match(String(source.label || source.source || ''), /Lichess CC0/, `${label} must credit the Lichess CC0 source`);
}

function assertSolutionLine(item, label) {
  const chess = new Chess(item.prevFen);
  const solution = Array.isArray(item.solution) ? item.solution : [item.answerUci];
  assert.equal(solution[0], item.answerUci, `${label} answerUci must be the first solution move`);
  if (Array.isArray(item.solutionLine)) {
    assert.equal(item.solutionLine.length, solution.length, `${label} solutionLine length must match solution`);
  }
  solution.forEach((uci, index) => {
    const before = chess.fen();
    const played = playUci(chess, uci);
    assert.ok(played, `${label} solution move ${uci} must be legal`);
    if (Array.isArray(item.solutionLine)) {
      const line = item.solutionLine[index];
      assert.equal(line.uci, uci, `${label} solutionLine[${index}].uci mismatch`);
      assert.equal(line.san, played.san, `${label} solutionLine[${index}].san mismatch`);
      assert.equal(line.fenBefore, before, `${label} solutionLine[${index}].fenBefore mismatch`);
      assert.equal(line.fenAfter, chess.fen(), `${label} solutionLine[${index}].fenAfter mismatch`);
    }
  });
  if (item.classification?.bestMoveUci) {
    assert.equal(item.classification.bestMoveUci, item.answerUci, `${label} classification best move must match answer`);
  }
}

function assertNoSpoiler(text, item, label, { checkEval = false } = {}) {
  const value = String(text || '');
  const forbidden = [item.bestSan, item.sfBestSan, item.bestUci, item.sfBestUci]
    .filter(Boolean)
    .map((token) => String(token));
  for (const token of forbidden) {
    assert.ok(!value.includes(token), `${label} hint leaks move "${token}": ${value}`);
  }
  const uci = item.bestUci || item.sfBestUci || '';
  if (uci.length >= 4) {
    const destination = uci.slice(2, 4);
    assert.ok(!value.includes(destination), `${label} hint leaks destination square ${destination}: ${value}`);
  }
  assert.doesNotMatch(
    value,
    /\b(winning|losing|better|worse|equal|advantage|decisive|mate in|forced mate|brilliant|blunder)\b/i,
    `${label} hint must stay neutral: ${value}`
  );
  if (checkEval) {
    assert.ok(!value.includes(item.symbol), `${label} hint leaks eval symbol`);
    assert.ok(!value.includes(formatEvalScore(item.sfEvalCp, item.sfMate ?? null)), `${label} hint leaks eval score`);
  }
}

// ---------------------------------------------------------------------------
// 1. Bundled CC0 pools: traceability, legality, no synthetic leftovers
// ---------------------------------------------------------------------------

test('bundled CC0 pools carry traceable Lichess IDs and legal solutions', () => {
  const pools = [
    ['ENDGAME_TRAINER_BANK', ENDGAME_TRAINER_BANK],
    ['STARTER_CONVERSION_SET', STARTER_CONVERSION_SET],
    ['STARTER_BLUNDER_SHIELD', STARTER_BLUNDER_SHIELD],
    ['STARTER_BLUNDER_FIX', STARTER_BLUNDER_FIX],
    ['STARTER_WOODPECKER_SET', STARTER_WOODPECKER_SET],
    ['MATE_DRILL_POOL', MATE_DRILL_POOL],
    ['QUIET_MOVE_DRILL_POOL', QUIET_MOVE_DRILL_POOL],
    ['INTUITION_STORM_POOL', INTUITION_STORM_POOL]
  ];
  assert.equal(advancedDrills.QUIET_MOVES_BANK, undefined, 'legacy synthetic QUIET_MOVES_BANK must stay removed');
  for (const [name, pool] of pools) {
    assert.ok(Array.isArray(pool) && pool.length > 0, `${name} must not be empty`);
    const ids = new Set();
    for (const item of pool) {
      const label = `${name}:${item.puzzleKey || item.puzzleId}`;
      assertTraceableSource({
        puzzleId: item.puzzleId,
        gameId: item.gameId,
        sourceUrl: item.sourceUrl,
        label: item.source
      }, label);
      assert.ok(!ids.has(item.puzzleId), `${name} has duplicate puzzle id ${item.puzzleId}`);
      ids.add(item.puzzleId);
      assert.match(String(item.puzzleKey || ''), /^(lichess-cc0-|shield-cc0-|fix-cc0-|conversion-cc0-)/, `${label} must use a CC0 key`);
      assert.doesNotThrow(() => new Chess(item.prevFen), `${label} prevFen must be valid`);
      assertSolutionLine(item, label);
    }
  }
});

test('Mate Drill pool covers mateIn1-mateIn4 and every line ends in checkmate', () => {
  const distribution = {};
  for (const item of MATE_DRILL_POOL) {
    distribution[item.mateIn] = (distribution[item.mateIn] || 0) + 1;
    const label = `mate:${item.puzzleId}`;
    assert.ok([1, 2, 3, 4].includes(item.mateIn), `${label} mateIn must be 1-4`);
    assert.ok(item.themes.includes(`mateIn${item.mateIn}`), `${label} must carry its mateIn theme`);
    const { chess, moves } = replayUciLine(item.prevFen, item.solution);
    const solverMoves = moves.filter((_move, index) => index % 2 === 0);
    assert.equal(solverMoves.length, item.mateIn, `${label} solver move count must equal mateIn`);
    assert.ok(chess.isCheckmate(), `${label} final position must be checkmate`);
    assert.ok(moves[moves.length - 1].san.includes('#'), `${label} final move must be checkmate`);
  }
  assert.deepEqual(distribution, { 1: 8, 2: 8, 3: 4, 4: 1 });
});

test('Quiet Move pool key moves are strictly non-capture and non-check', () => {
  assert.ok(QUIET_MOVE_DRILL_POOL.length >= 20);
  for (const item of QUIET_MOVE_DRILL_POOL) {
    const label = `quiet:${item.puzzleId}`;
    const chess = new Chess(item.prevFen);
    const first = playUci(chess, item.answerUci);
    assert.ok(first, `${label} key move must be legal`);
    assert.equal(first.captured, undefined, `${label} key move must not capture`);
    assert.ok(!first.san.includes('+') && !first.san.includes('#'), `${label} key move must not give check`);
    assert.equal(item.san, first.san, `${label} stored SAN must match the quiet key move`);
  }
});

// ---------------------------------------------------------------------------
// 2. Stockfish 19 verification of engine-backed drills
// ---------------------------------------------------------------------------

test('Blunder Shield and Blunder Fix pairs are real blunders with a Stockfish 19 eval gap', async () => {
  for (const [poolName, pool] of [['shield', STARTER_BLUNDER_SHIELD], ['fix', STARTER_BLUNDER_FIX]]) {
    assert.ok(pool.length >= 10);
    for (const item of pool) {
      const label = `${poolName}:${item.puzzleId}`;
      const cls = item.classification;
      assert.ok(cls, `${label} needs classification data`);
      assert.equal(cls.type, 'blunder', `${label} must be classified as a blunder`);
      assert.equal(cls.bestMoveUci, item.answerUci, `${label} answerUci must be the sound move`);
      assert.ok(cls.gapCp >= 300, `${label} eval gap must be at least 300cp, got ${cls.gapCp}`);

      const beforeChess = new Chess(item.prevFen);
      const blunder = playUci(beforeChess, item.uci);
      assert.ok(blunder, `${label} blunder move must be legal`);
      assert.equal(blunder.san, item.san, `${label} stored blunder SAN mismatch`);
      const afterBlunderFen = beforeChess.fen();
      if (poolName === 'fix') {
        assert.equal(item.fen, afterBlunderFen, `${label} fix fen must be the position after the blunder`);
      }
      const soundChess = new Chess(item.prevFen);
      const sound = playUci(soundChess, item.answerUci);
      assert.ok(sound, `${label} sound move must be legal`);
      assert.equal(sound.san, item.bestSan, `${label} stored bestSan mismatch`);

      const liveBefore = await engine.analyze(item.prevFen, 10);
      const liveAfter = await engine.analyze(afterBlunderFen, 10);
      assert.equal(liveBefore.bestmove, item.answerUci, `${label} Stockfish 19 best move must equal answerUci`);
      assert.ok(Math.abs(liveBefore.cp - cls.safeEvalCp) <= 20, `${label} safe eval ${cls.safeEvalCp} vs live ${liveBefore.cp}`);
      assert.ok(Math.abs(liveAfter.cp - cls.blunderEvalCp) <= 20, `${label} blunder eval ${cls.blunderEvalCp} vs live ${liveAfter.cp}`);
      const liveGap = liveAfter.cp - liveBefore.cp;
      assert.ok(Math.abs(Math.abs(liveGap) - cls.gapCp) <= 30, `${label} gap ${cls.gapCp} vs live ${liveGap}`);
      assert.ok(Math.abs(liveGap) >= 250, `${label} live eval swing must be at least 250cp, got ${liveGap}`);
      if (item.color === 'w') {
        assert.ok(liveAfter.cp < liveBefore.cp, `${label} White blunder must worsen White's eval`);
      } else {
        assert.ok(liveAfter.cp > liveBefore.cp, `${label} Black blunder must worsen Black's eval`);
      }
    }
  }
});

test('Conversion positions are Stockfish 19 best moves with a winning eval for the solver', async () => {
  assert.ok(STARTER_CONVERSION_SET.length >= 6);
  for (const item of STARTER_CONVERSION_SET) {
    const label = `conversion:${item.puzzleId}`;
    const chess = new Chess(item.prevFen);
    const played = playUci(chess, item.answerUci);
    assert.ok(played, `${label} answerUci must be legal`);
    assert.equal(played.san, item.bestSan, `${label} bestSan mismatch`);
    const live = await engine.analyze(item.prevFen, 10);
    assert.equal(live.bestmove, item.answerUci, `${label} answerUci must be Stockfish 19 best`);
    const solverCp = item.color === 'w' ? live.cp : -live.cp;
    const solverMate = live.mate === null ? null : (item.color === 'w' ? live.mate : -live.mate);
    assert.ok(
      solverCp >= 300 || (solverMate !== null && solverMate > 0),
      `${label} solver must be winning by at least +3.00 (got cp ${solverCp}, mate ${solverMate})`
    );
    assert.ok(
      Math.abs(live.cp - item.classification.beforeCp) <= 20,
      `${label} stored beforeCp ${item.classification.beforeCp} vs live ${live.cp}`
    );
  }
});

test('Eval Drill positions match Stockfish 19 depth-10 evals, best moves, PVs and symbol bands', async () => {
  assert.equal(EVAL_DRILL_POSITIONS.length, 14);
  const symbolCounts = {};
  for (const pos of EVAL_DRILL_POSITIONS) {
    const label = `eval:${pos.id}`;
    assertTraceableSource(pos.source, label);
    assert.equal(pos.sfDepth, 10, `${label} must record depth 10`);
    const chess = new Chess(pos.fen);
    assert.equal(chess.turn(), pos.playerColor, `${label} playerColor must match side to move`);
    assert.equal(cpToEvalSymbol(pos.sfEvalCp, pos.sfMate ?? null), pos.symbol, `${label} stored symbol band mismatch`);
    symbolCounts[pos.symbol] = (symbolCounts[pos.symbol] || 0) + 1;

    const live = await engine.analyze(pos.fen, 10);
    assert.equal(live.bestmove, pos.sfBestUci, `${label} Stockfish 19 best move mismatch`);
    assert.equal(live.cp, pos.sfEvalCp, `${label} Stockfish 19 cp mismatch`);
    assert.equal(live.mate ?? null, pos.sfMate ?? null, `${label} Stockfish 19 mate mismatch`);
    assert.equal(cpToEvalSymbol(live.cp, live.mate), pos.symbol, `${label} live eval must sit in the stored symbol band`);

    const bestChess = new Chess(pos.fen);
    const best = playUci(bestChess, pos.sfBestUci);
    assert.equal(best.san, pos.sfBestSan, `${label} sfBestSan mismatch`);
    assert.equal(pos.sfPvUci[0], pos.sfBestUci, `${label} PV must start with the best move`);
    const pvSan = formatPvSan(pos.fen, pos.sfPvUci);
    assert.deepEqual(pvSan, pos.sfPvSan, `${label} sfPvSan mismatch`);
    assert.ok(pvSan.length >= 1, `${label} PV must contain at least one legal move`);
    replayUciLine(pos.fen, pos.sfPvUci);
    const evalPvShared = Math.min(live.pv.length, pos.sfPvUci.length);
    assert.ok(evalPvShared >= 1, `${label} live PV must not be empty`);
    for (let i = 0; i < evalPvShared; i += 1) {
      assert.equal(live.pv[i], pos.sfPvUci[i], `${label} stored PV must match live Stockfish 19 PV at ply ${i}`);
    }
  }
  for (const symbol of EVAL_SYMBOLS.map((entry) => entry.symbol)) {
    assert.equal(symbolCounts[symbol], 2, `Eval Drill must include 2 positions for symbol ${symbol}`);
  }
});

test('Blindfold and Thinking Process positions match Stockfish 19 and traceable sources', async () => {
  assert.ok(BLINDFOLD_DRILL_BANK.length >= 6);
  for (const ex of BLINDFOLD_DRILL_BANK) {
    const label = `blindfold:${ex.id}`;
    assertTraceableSource(ex.source, label);
    const chess = new Chess();
    chess.loadPgn(ex.pgn);
    const history = chess.history();
    assert.ok(history.length >= 10, `${label} PGN must contain a real game`);
    assert.equal(chess.turn(), ex.sideToMove, `${label} sideToMove must match the PGN final position`);
    assert.equal(ex.plies, history.length, `${label} plies must equal the PGN move count`);
    const finalFen = chess.fen();
    const bestChess = new Chess(finalFen);
    const best = playUci(bestChess, ex.bestUci);
    assert.equal(best.san, ex.bestSan, `${label} bestSan mismatch`);
    const live = await engine.analyze(finalFen, 10);
    assert.equal(live.bestmove, ex.bestUci, `${label} Stockfish 19 best move mismatch`);
    assert.equal(live.cp, ex.bestEvalCp, `${label} Stockfish 19 eval mismatch`);
    assert.equal(live.mate ?? null, ex.bestMate ?? null, `${label} Stockfish 19 mate mismatch`);
    replayUciLine(finalFen, ex.bestPvUci);
    const blindPvShared = Math.min(live.pv.length, ex.bestPvUci.length);
    assert.ok(blindPvShared >= 1, `${label} live PV must not be empty`);
    for (let i = 0; i < blindPvShared; i += 1) {
      assert.equal(live.pv[i], ex.bestPvUci[i], `${label} stored PV must match live Stockfish 19 PV at ply ${i}`);
    }
  }

  assert.ok(THINKING_PROCESS_BANK.length >= 6);
  for (const pos of THINKING_PROCESS_BANK) {
    const label = `prophylaxis:${pos.id}`;
    assertTraceableSource(pos.source, label);
    assert.equal(pos.sfDepth, 10, `${label} must record depth 10`);
    const chess = new Chess(pos.fen);
    assert.equal(chess.turn(), pos.playerColor, `${label} playerColor must match side to move`);
    const bestChess = new Chess(pos.fen);
    const best = playUci(bestChess, pos.sfBestUci);
    assert.equal(best.san, pos.sfBestSan, `${label} sfBestSan mismatch`);
    const live = await engine.analyze(pos.fen, 10);
    assert.equal(live.bestmove, pos.sfBestUci, `${label} Stockfish 19 best move mismatch`);
    assert.equal(live.cp, pos.sfEvalCp, `${label} Stockfish 19 eval mismatch`);
    assert.equal(live.mate ?? null, pos.sfMate ?? null, `${label} Stockfish 19 mate mismatch`);
    assert.deepEqual(formatPvSan(pos.fen, pos.sfPvUci), pos.sfPvSan, `${label} sfPvSan mismatch`);
    replayUciLine(pos.fen, pos.sfPvUci);
    const tpPvShared = Math.min(live.pv.length, pos.sfPvUci.length);
    assert.ok(tpPvShared >= 1, `${label} live PV must not be empty`);
    for (let i = 0; i < tpPvShared; i += 1) {
      assert.equal(live.pv[i], pos.sfPvUci[i], `${label} stored PV must match live Stockfish 19 PV at ply ${i}`);
    }
    assert.equal(
      extractForcingMoves(flipFenTurn(pos.fen)).length,
      pos.forcingCount,
      `${label} forcingCount must match the real forcing-move count`
    );
    assert.match(pos.lastMoveUci, UCI_RE, `${label} lastMoveUci must be a valid UCI move`);
    const lastPiece = chess.get(pos.lastMoveUci.slice(2, 4));
    const expectedType = pos.lastMoveSan.startsWith('K') ? 'k'
      : pos.lastMoveSan.startsWith('Q') ? 'q'
        : pos.lastMoveSan.startsWith('R') ? 'r'
          : pos.lastMoveSan.startsWith('B') ? 'b'
            : pos.lastMoveSan.startsWith('N') ? 'n' : 'p';
    assert.ok(lastPiece && lastPiece.type === expectedType, `${label} lastMoveSan must match the piece on its destination square`);
    assert.notEqual(lastPiece.color, pos.playerColor, `${label} lastMove must have been played by the opponent`);
  }
});

test('Maneuvers Flow bank steps are legal from each start FEN', () => {
  assert.ok(MANEUVERS_FLOW_BANK.length >= 4);
  for (const flow of MANEUVERS_FLOW_BANK) {
    const label = `maneuver:${flow.id}`;
    const chess = new Chess(flow.startFen);
    assert.ok(flow.steps.length >= 2, `${label} needs at least 2 steps`);
    for (const step of flow.steps) {
      const player = playUci(chess, step.playerUci);
      assert.equal(player.san, step.playerSan, `${label} playerSan mismatch`);
      if (step.replyUci) {
        const reply = playUci(chess, step.replyUci);
        assert.equal(reply.san, step.replySan, `${label} replySan mismatch`);
      }
      assert.ok(String(step.comment || '').length > 0, `${label} step needs a grounded comment`);
      assert.ok(!/mating net|bishop pair|passed pawn/i.test(step.comment), `${label} comment must stay neutral and factual`);
    }
  }
});

// ---------------------------------------------------------------------------
// 3. Opening Guide: variations, traps, model games, strategy overlays
// ---------------------------------------------------------------------------

test('Opening Guide covers the 12 featured openings with legal variations, traps, model games and strategy overlays', () => {
  const expectedSlugs = [
    'sicilian', 'french', 'caro-kann', 'italian', 'ruy-lopez', 'queens-gambit',
    'london', 'kings-indian', 'scandinavian', 'alekhine', 'slav', 'pirc-modern'
  ];
  assert.equal(FEATURED_OPENINGS.length, 12);
  assert.deepEqual(FEATURED_OPENINGS.map((opening) => opening.slug).sort(), [...expectedSlugs].sort());

  for (const opening of FEATURED_OPENINGS) {
    const label = `opening:${opening.slug}`;
    assert.ok(opening.name && opening.startingMoves && opening.ecoRange, `${label} needs directory metadata`);
    assert.ok(opening.variationCount > 0, `${label} needs a real ECO variation count`);
    assert.ok(opening.tags.length > 0 && opening.styles.length > 0, `${label} needs tags and styles`);
    assert.ok(opening.variations.length >= 3 && opening.variations.length <= 6, `${label} needs 3-6 variations`);
    assert.ok(opening.traps.length >= 2 && opening.traps.length <= 4, `${label} needs 2-4 traps`);
    assert.ok(opening.modelGames.length >= 2 && opening.modelGames.length <= 4, `${label} needs 2-4 model games`);

    // Variations: legal from the standard start position and ECO-tagged.
    for (const variation of opening.variations) {
      const vLabel = `${label}:var:${variation.id}`;
      assert.match(variation.eco, /^[A-E]\d{2}$/, `${vLabel} needs a valid ECO code`);
      assert.ok(variation.movesUci.length >= 2, `${vLabel} needs a real opening line`);
      const { chess, moves } = replayUciLine(START_FEN, variation.movesUci);
      assert.equal(variation.finalFen, chess.fen(), `${vLabel} finalFen mismatch`);
      assert.deepEqual(variation.movesSan, moves.map((move) => move.san), `${vLabel} movesSan mismatch`);
      for (const san of variation.movesSan) {
        assert.ok(variation.lineSan.includes(san), `${vLabel} lineSan must include ${san}`);
      }
    }

    // Traps: legal, end in checkmate or a concrete material punishment.
    for (const trap of opening.traps) {
      const tLabel = `${label}:trap:${trap.id}`;
      assert.ok(trap.title && trap.lesson, `${tLabel} needs a title and lesson`);
      assert.ok(trap.lesson.length <= 420, `${tLabel} lesson must stay short and human`);
      assert.ok(['w', 'b'].includes(trap.winningSide), `${tLabel} needs a winning side`);
      const { chess, moves } = replayUciLine(START_FEN, trap.movesUci);
      assert.equal(trap.finalFen, chess.fen(), `${tLabel} finalFen mismatch`);
      assert.deepEqual(trap.movesSanList, moves.map((move) => move.san), `${tLabel} movesSanList mismatch`);
      assert.equal(trap.isCheckmate, chess.isCheckmate(), `${tLabel} isCheckmate flag mismatch`);
      const other = trap.winningSide === 'w' ? 'b' : 'w';
      const gain = materialFor(trap.finalFen, trap.winningSide) - materialFor(trap.finalFen, other);
      assert.ok(Math.abs(trap.materialGain - gain) < 1e-9, `${tLabel} materialGain mismatch (${trap.materialGain} vs ${gain})`);
      assert.ok(
        trap.isCheckmate || gain >= 2,
        `${tLabel} must end in checkmate or win at least 2 points of material (gain ${gain})`
      );
      assert.ok(trap.movesSan.includes(trap.movesSanList[0]), `${tLabel} movesSan must list the moves`);
      assert.ok(trap.movesSan.includes(trap.movesSanList[trap.movesSanList.length - 1]), `${tLabel} movesSan must list the final move`);
    }

    // Model games: real PGNs that replay legally with matching headers.
    for (const game of opening.modelGames) {
      const gLabel = `${label}:game:${game.id}`;
      const chess = new Chess();
      chess.loadPgn(game.pgn);
      const history = chess.history();
      assert.ok(history.length >= 20, `${gLabel} must be a full master game`);
      const headers = chess.getHeaders();
      assert.equal(headers.White, game.white, `${gLabel} White header mismatch`);
      assert.equal(headers.Black, game.black, `${gLabel} Black header mismatch`);
      assert.equal(headers.Event, game.event, `${gLabel} Event header mismatch`);
      assert.equal(String(headers.Date || '').slice(0, 4), String(game.year), `${gLabel} year mismatch`);
      assert.equal(headers.Result, game.result, `${gLabel} Result header mismatch`);
      assert.equal(headers.ECO, game.eco, `${gLabel} ECO header mismatch`);
    }

    // Strategy overlays: legal pawn breaks and valid squares on the strategy FEN.
    const strategy = opening.strategy;
    assert.ok(strategy, `${label} needs strategy overlays`);
    const strategyVariation = opening.variations.find((variation) => variation.id === strategy.variationId);
    assert.ok(strategyVariation, `${label} strategy variation must exist`);
    assert.equal(strategy.strategyFen, strategyVariation.finalFen, `${label} strategyFen must match its variation`);
    const strategyChess = new Chess(strategy.strategyFen);
    assert.ok(strategy.whitePawnBreaks.length >= 2, `${label} needs White pawn breaks`);
    assert.ok(strategy.blackPawnBreaks.length >= 2, `${label} needs Black pawn breaks`);
    for (const [breakColor, breaks] of [['w', strategy.whitePawnBreaks], ['b', strategy.blackPawnBreaks]]) {
      for (const item of breaks) {
        assert.match(item.from, SQUARE_RE, `${label} invalid break origin ${item.from}`);
        assert.match(item.to, SQUARE_RE, `${label} invalid break target ${item.to}`);
        const piece = strategyChess.get(item.from);
        assert.ok(piece && piece.type === 'p' && piece.color === breakColor, `${label} break origin ${item.from} must hold a ${breakColor} pawn`);
        const fromFile = item.from.charCodeAt(0) - 97;
        const toFile = item.to.charCodeAt(0) - 97;
        const fromRank = Number(item.from[1]);
        const toRank = Number(item.to[1]);
        assert.ok(Math.abs(toFile - fromFile) <= 1, `${label} break ${item.from}-${item.to} must stay on the same or adjacent file`);
        const rankDelta = breakColor === 'w' ? toRank - fromRank : fromRank - toRank;
        assert.ok(rankDelta === 1 || rankDelta === 2, `${label} break ${item.from}-${item.to} must push forward one or two ranks`);
        const strategyTurn = strategy.strategyFen.split(/\s+/)[1];
        const breakFen = strategyTurn === breakColor ? strategy.strategyFen : flipFenTurn(strategy.strategyFen);
        const breakChess = new Chess(breakFen);
        const legalPush = breakChess.moves({ verbose: true }).some((move) => (
          move.piece === 'p' && move.from === item.from && move.to === item.to
        ));
        assert.ok(legalPush, `${label} break ${item.from}-${item.to} must be a legal pawn push in the strategy position`);
      }
    }
    assert.ok(strategy.keySquares.length >= 2, `${label} needs key squares`);
    for (const square of strategy.keySquares) assert.match(square, SQUARE_RE, `${label} invalid key square ${square}`);
    for (const arrow of strategy.keyArrows) {
      assert.match(arrow.from, SQUARE_RE, `${label} invalid arrow origin ${arrow.from}`);
      assert.match(arrow.to, SQUARE_RE, `${label} invalid arrow target ${arrow.to}`);
    }
    const overlaySquares = summarizeOpeningMovesForSquares(strategy);
    assert.ok(overlaySquares.length >= strategy.keySquares.length);
    for (const square of overlaySquares) assert.match(square, SQUARE_RE, `${label} invalid overlay square ${square}`);

    // Related openings: 3-4 real cards, never self-referential.
    const related = relatedOpenings(opening.slug);
    assert.ok(related.length >= 3 && related.length <= 4, `${label} needs 3-4 related openings`);
    assert.ok(related.every((item) => item.slug !== opening.slug), `${label} related openings must not include itself`);
    assert.ok(related.every((item) => expectedSlugs.includes(item.slug)), `${label} related openings must be featured`);
  }
});

test('Opening Guide directory filters, ECO matching and dossier lookups work', () => {
  assert.equal(getFeaturedOpening('alekhine')?.name, 'Alekhine Defense');
  assert.equal(getFeaturedOpening('caro-kann')?.name, 'Caro-Kann Defense');
  assert.equal(getFeaturedOpening('does-not-exist'), null);

  const blackSharp = filterFeaturedOpenings({ color: 'black', style: 'Sharp' });
  assert.ok(blackSharp.length > 0);
  assert.ok(blackSharp.every((opening) => opening.color === 'black' && opening.styles.includes('Sharp')));

  const whiteSolid = filterFeaturedOpenings({ color: 'white', style: 'Solid' });
  assert.ok(whiteSolid.length > 0);
  assert.ok(whiteSolid.every((opening) => opening.color === 'white' && opening.styles.includes('Solid')));

  assert.ok(filterFeaturedOpenings({ query: 'alekhine' }).some((opening) => opening.slug === 'alekhine'));
  assert.ok(filterFeaturedOpenings({ query: 'B90' }).some((opening) => opening.slug === 'sicilian'));
  assert.equal(filterFeaturedOpenings({ query: 'zzzz-no-match' }).length, 0);

  assert.equal(openingMatchesEco(getFeaturedOpening('sicilian'), 'B90', 'Sicilian Defense: Najdorf Variation'), true);
  assert.equal(openingMatchesEco(getFeaturedOpening('london'), 'B90', 'Sicilian Defense: Najdorf Variation'), false);
  assert.equal(openingMatchesEco(getFeaturedOpening('caro-kann'), 'B12', 'Caro-Kann Defense'), true);
});

// ---------------------------------------------------------------------------
// 4. Grounded deterministic commentary and hints
// ---------------------------------------------------------------------------

test('deterministic hints match real board facts and never spoil the answer', () => {
  for (const pos of EVAL_DRILL_POSITIONS) {
    const label = `eval-hint:${pos.id}`;
    const hints = buildEvalDrillHints(pos);
    assert.ok(Array.isArray(hints) && hints.length >= 3 && hints.length <= 4, `${label} must return 3-4 checks`);
    const text = hints.join(' ');
    assertNoSpoiler(text, pos, label, { checkEval: true });
    const facts = computeBoardFacts(pos.fen);
    const shieldMatch = text.match(/White has (\d+) pawns? shielding the king, Black has (\d+)/);
    assert.ok(shieldMatch, `${label} must state real pawn-shield counts`);
    assert.equal(Number(shieldMatch[1]), facts.king.w.pawnShield, `${label} White pawn shield mismatch`);
    assert.equal(Number(shieldMatch[2]), facts.king.b.pawnShield, `${label} Black pawn shield mismatch`);
    const forcingMatch = text.match(/(\d+) checks? and (\d+) captures? are available/);
    if (forcingMatch) {
      assert.equal(Number(forcingMatch[1]), facts.checks, `${label} check count mismatch`);
      assert.equal(Number(forcingMatch[2]), facts.captures, `${label} capture count mismatch`);
    }
    if (facts.openFiles.length) {
      assert.ok(text.includes(`${facts.openFiles.join(', ')}-file`), `${label} must list the real open files`);
    }
    assert.deepEqual(describePreSubmissionChecks(pos.fen, { playerColor: pos.playerColor }), hints);
  }

  for (const ex of BLINDFOLD_DRILL_BANK) {
    const label = `blindfold-hint:${ex.id}`;
    const hint = buildBlindfoldHint(ex);
    assert.ok(hint.length > 0);
    assertNoSpoiler(hint, ex, label);
    const chess = new Chess();
    chess.loadPgn(ex.pgn);
    const facts = computeBoardFacts(chess.fen());
    const forcingMatch = hint.match(/(\d+) checking moves? and (\d+) captures? are available/);
    assert.ok(forcingMatch, `${label} must state real forcing-move counts`);
    assert.equal(Number(forcingMatch[1]), facts.checks, `${label} check count mismatch`);
    assert.equal(Number(forcingMatch[2]), facts.captures, `${label} capture count mismatch`);
  }

  for (const pos of THINKING_PROCESS_BANK) {
    const label = `prophylaxis-hint:${pos.id}`;
    const hints = buildProphylaxisHints(pos);
    assert.ok(Array.isArray(hints) && hints.length >= 2);
    const text = hints.join(' ');
    assertNoSpoiler(text, pos, label);
    const forcing = extractForcingMoves(flipFenTurn(pos.fen));
    const checks = forcing.filter((move) => move.category === 'check').length;
    const captures = forcing.filter((move) => move.category === 'capture').length;
    const threats = forcing.filter((move) => move.category === 'threat').length;
    const match = text.match(/(\d+) checking moves?, (\d+) captures?, (\d+) direct threats?/);
    assert.ok(match, `${label} must state real opponent forcing counts`);
    assert.equal(Number(match[1]), checks, `${label} check count mismatch`);
    assert.equal(Number(match[2]), captures, `${label} capture count mismatch`);
    assert.equal(Number(match[3]), threats, `${label} threat count mismatch`);
  }
});

test('grounded commentary only claims bishop pair, passed pawns and mate when the board supports it', () => {
  const cases = [
    ...EVAL_DRILL_POSITIONS.map((pos) => ({ label: `eval:${pos.id}`, pos, bestUci: pos.sfBestUci, evalAfter: pos.sfMate ? null : pos.sfEvalCp, mate: pos.sfMate ?? null, playerColor: pos.playerColor, themes: pos.themes || [] })),
    ...THINKING_PROCESS_BANK.map((pos) => ({ label: `prophylaxis:${pos.id}`, pos, bestUci: pos.sfBestUci, evalAfter: pos.sfMate ? null : pos.sfEvalCp, mate: pos.sfMate ?? null, playerColor: pos.playerColor, themes: pos.themes || [] })),
    ...BLINDFOLD_DRILL_BANK.map((ex) => {
      const chess = new Chess();
      chess.loadPgn(ex.pgn);
      return {
        label: `blindfold:${ex.id}`,
        pos: { fen: chess.fen(), themes: ex.themes || [] },
        bestUci: ex.bestUci,
        evalAfter: ex.bestMate ? null : ex.bestEvalCp,
        mate: ex.bestMate ?? null,
        playerColor: ex.sideToMove
      };
    })
  ];
  for (const item of cases) {
    const chess = new Chess(item.pos.fen);
    const move = playUci(chess, item.bestUci);
    const fenAfter = chess.fen();
    const commentary = buildGroundedCommentary({
      fenBefore: item.pos.fen,
      fenAfter,
      move: { color: move.color, san: move.san, piece: move.piece, captured: move.captured || null, to: move.to, promotion: move.promotion || null },
      evalAfter: item.evalAfter,
      mate: item.mate,
      playerColor: item.playerColor,
      themes: item.themes
    });
    const text = `${commentary.headline} ${commentary.detail}`;
    const after = computeBoardFacts(fenAfter);
    const mover = move.color;
    const other = mover === 'w' ? 'b' : 'w';
    assert.ok(!/mating net/i.test(text), `${item.label} must never say "mating net"`);
    assert.ok(commentary.headline.includes(move.san), `${item.label} headline must name the real move`);

    if (/bishop pair/i.test(text)) {
      assert.equal(after.counts[mover].b, 2, `${item.label} claims bishop pair but mover has ${after.counts[mover].b} bishops`);
      assert.ok(after.counts[other].b < 2, `${item.label} claims bishop pair but opponent has ${after.counts[other].b} bishops`);
      assert.equal(after.bishopPair[mover], true);
    }
    if (/passed pawn/i.test(text)) {
      assert.ok(after.passedPawns[mover].length > 0, `${item.label} claims a passed pawn but none exists`);
      const passedMatch = commentary.detail.match(/Passed pawns? for (White|Black): ([a-h][1-8](?:, [a-h][1-8])*)\./);
      if (passedMatch) {
        for (const square of passedMatch[2].split(', ')) {
          assert.ok(after.passedPawns[mover].includes(square), `${item.label} lists ${square} as passed but it is not`);
        }
      }
    }
    if (/leads by (\d+) point/.test(commentary.detail)) {
      const lead = Number(commentary.detail.match(/leads by (\d+) point/)[1]);
      assert.equal(lead, Math.abs(after.material.diffWhite), `${item.label} material lead mismatch`);
      assert.equal(/White leads/.test(commentary.detail), after.material.diffWhite > 0);
    }
    if (/Material is level/.test(commentary.detail)) {
      assert.equal(after.material.diffWhite, 0, `${item.label} claims level material but diff is ${after.material.diffWhite}`);
    }
    if (/Stockfish 19 evaluates the position at/.test(commentary.detail)) {
      assert.ok(commentary.detail.includes(formatEvalScore(item.evalAfter, null)), `${item.label} eval score mismatch`);
      assert.ok(commentary.detail.includes(cpToEvalSymbol(item.evalAfter, null)), `${item.label} eval symbol mismatch`);
    }
    if (/Stockfish 19 reports mate in/.test(commentary.detail)) {
      assert.ok(item.mate !== null && item.mate !== undefined, `${item.label} claims mate without a mate score`);
      assert.ok(commentary.detail.includes(`mate in ${Math.abs(item.mate)}`), `${item.label} mate distance mismatch`);
    }
  }

  // Synthetic board-fact checks: bishop pair only with 2 bishops vs <2.
  const withPair = buildGroundedCommentary({
    fenBefore: '4k3/8/8/8/8/8/8/2B1KB2 w - - 0 1',
    fenAfter: '4k3/8/8/8/8/8/8/2BK1B2 b - - 0 1',
    move: { color: 'w', san: 'Bd2', piece: 'b', to: 'd2' }
  });
  assert.match(withPair.detail, /White has the bishop pair\./);
  const withoutPair = buildGroundedCommentary({
    fenBefore: '4k3/8/8/8/8/8/8/2B1K3 w - - 0 1',
    fenAfter: '4k3/8/8/8/8/8/8/3BK3 b - - 0 1',
    move: { color: 'w', san: 'Bd2', piece: 'b', to: 'd2' }
  });
  assert.ok(!/bishop pair/i.test(withoutPair.detail), 'single bishop must not be called a bishop pair');

  // Synthetic board-fact checks: passed pawn only when no enemy pawn blocks or watches.
  const withPasser = buildGroundedCommentary({
    fenBefore: '4k3/8/8/8/4P3/8/8/4K3 w - - 0 1',
    fenAfter: '4k3/8/8/4P3/8/8/8/4K3 b - - 0 1',
    move: { color: 'w', san: 'e5', piece: 'p', to: 'e5' }
  });
  assert.match(withPasser.detail, /Passed pawn for White: e5\./);
  const withoutPasser = buildGroundedCommentary({
    fenBefore: '4k3/4p3/8/4P3/8/8/8/4K3 w - - 0 1',
    fenAfter: '4k3/4p3/8/4P3/8/8/3K4/8 b - - 0 1',
    move: { color: 'w', san: 'Kd2', piece: 'k', to: 'd2' }
  });
  assert.ok(!/passed pawn/i.test(withoutPasser.detail), 'blocked pawn must not be called a passed pawn');
});

test('sanitizeFeedbackClaims rewrites unsupported positional claims', () => {
  const noPairFen = '4k3/8/8/8/8/8/8/2B1K3 b - - 0 1';
  const pairFen = '4k3/8/8/8/8/8/8/2B1KB2 b - - 0 1';
  const noPasserFen = '4k3/4p3/8/4P3/8/8/8/4K3 w - - 0 1';
  const passerFen = '4k3/8/8/8/4p3/8/8/4K3 w - - 0 1';

  assert.ok(!/bishop pair/i.test(sanitizeFeedbackClaims('White has the bishop pair.', { fenAfter: noPairFen, move: { color: 'w' } })));
  assert.match(sanitizeFeedbackClaims('White has the bishop pair.', { fenAfter: pairFen, move: { color: 'w' } }), /bishop pair/i);
  assert.ok(!/passed pawn/i.test(sanitizeFeedbackClaims('Black has a passed pawn.', { fenAfter: noPasserFen, move: { color: 'b' } })));
  assert.match(sanitizeFeedbackClaims('Black has a passed pawn.', { fenAfter: passerFen, move: { color: 'b' } }), /passed pawn/i);
  const mateText = sanitizeFeedbackClaims('This builds a mating net.', { fenAfter: noPairFen });
  assert.ok(!/mating net/i.test(mateText));
  assert.match(mateText, /forced mate/i);
  assert.match(readSrc('utils/coach-feedback.js'), /sanitizeFeedbackClaims\(result\.headline/);
});

// ---------------------------------------------------------------------------
// 5. Pre-submission UI copy: zero spoilers, no live AI controls, Peek fix
// ---------------------------------------------------------------------------

test('Eval Drill, Visualization and Prophylaxis pre-submission UI has zero spoilers and no live AI controls', () => {
  const evalSrc = readSrc('components/EvalDrill.jsx');
  const blindSrc = readSrc('components/BlindfoldDrill.jsx');
  const tpSrc = readSrc('components/ThinkingProcessDrill.jsx');

  assert.match(evalSrc, /buildEvalDrillHints/);
  assert.match(evalSrc, /data-testid="eval-drill-hints"/);
  assert.match(evalSrc, /eval-drill-sf-score/);
  assert.match(evalSrc, /eval-drill-pv/);
  assert.match(evalSrc, /eval-drill-commentary/);
  assert.ok(!/ExplainMoreButton/.test(evalSrc), 'Eval Drill must not render a live AI Explain More control');
  assert.ok(!/api\/client|\/api\//.test(evalSrc), 'Eval Drill must stay browser-only');

  assert.match(blindSrc, /buildBlindfoldHint/);
  assert.match(blindSrc, /baseFen/);
  assert.match(blindSrc, /1000/);
  assert.match(blindSrc, /clearTimeout/);
  assert.match(blindSrc, /data-testid="blindfold-peek"/);
  assert.match(blindSrc, /blindfold-board-revealed/);
  assert.match(blindSrc, /data-testid="blindfold-board-hidden"/);
  assert.match(blindSrc, /data-testid="blindfold-reveal"/);
  assert.ok(!/ExplainMoreButton/.test(blindSrc), 'Visualization must not render a live AI Explain More control');
  assert.ok(!/api\/client|\/api\//.test(blindSrc), 'Visualization must stay browser-only');

  assert.match(tpSrc, /buildProphylaxisHints/);
  assert.match(tpSrc, /data-testid="tp-hints"/);
  assert.match(tpSrc, /data-testid="tp-pv"/);
  assert.match(tpSrc, /data-testid="tp-commentary"/);
  assert.ok(!/\/api\/analyze|api\/client/.test(tpSrc), 'Prophylaxis must not call the API server');

  // Placeholder text must never contain a real best move or destination square.
  const placeholders = [...`${evalSrc}\n${blindSrc}\n${tpSrc}`.matchAll(/placeholder="([^"]*)"/g)].map((match) => match[1]);
  const allBest = [
    ...EVAL_DRILL_POSITIONS.map((pos) => ({ san: pos.sfBestSan, uci: pos.sfBestUci })),
    ...BLINDFOLD_DRILL_BANK.map((ex) => ({ san: ex.bestSan, uci: ex.bestUci })),
    ...THINKING_PROCESS_BANK.map((pos) => ({ san: pos.sfBestSan, uci: pos.sfBestUci }))
  ];
  for (const placeholder of placeholders) {
    for (const move of allBest) {
      assert.ok(!placeholder.includes(move.san), `placeholder "${placeholder}" leaks ${move.san}`);
      assert.ok(!placeholder.includes(move.uci), `placeholder "${placeholder}" leaks ${move.uci}`);
    }
  }
});

// ---------------------------------------------------------------------------
// 6. Curated video lessons: live-verified ids, approved placements only
// ---------------------------------------------------------------------------

test('bundled offline Lichess CC0 puzzle database rows are all legal', () => {
  const data = JSON.parse(readFileSync(path.resolve(WEB_ROOT, '../api/data/offline-puzzles.json'), 'utf8'));
  assert.equal(data.puzzles.length, 1521, 'offline puzzle snapshot must keep all 1,521 rows');
  const ids = new Set();
  for (const row of data.puzzles) {
    const [id, fen, moves, rating, themes] = row;
    assert.match(String(id), /^[A-Za-z0-9]+$/, `offline puzzle id ${id} must be a Lichess id`);
    assert.ok(!ids.has(id), `duplicate offline puzzle id ${id}`);
    ids.add(id);
    assert.ok(Number.isFinite(Number(rating)) && Number(rating) > 0, `offline puzzle ${id} needs a numeric rating`);
    assert.ok(Array.isArray(themes) && themes.length > 0, `offline puzzle ${id} needs themes`);
    const uciMoves = String(moves || '').trim().split(/\s+/).filter(Boolean);
    assert.ok(uciMoves.length >= 1, `offline puzzle ${id} needs a move sequence`);
    replayUciLine(fen, uciMoves);
  }
});

// Every approved placement key: 12 opening dossiers + 8 classic endgames + 4 study drills.
const APPROVED_VIDEO_PLACEMENTS = [
  ...FEATURED_OPENINGS.map((opening) => `opening:${opening.slug}`),
  ...advancedDrills.ENDGAME_STUDY_GAMES.map((study) => `endgame:${study.id}`),
  'drill:eval',
  'drill:prophylaxis',
  'drill:maneuvers',
  'drill:visualization'
];

function walkSrcFiles(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkSrcFiles(full, files);
    else if (/\.(js|jsx|mjs|css)$/.test(entry.name)) files.push(full);
  }
  return files;
}

test('curated video lessons use real 11-character YouTube ids, titles, educators and cover every approved placement', () => {
  assert.equal(new Set(APPROVED_VIDEO_PLACEMENTS).size, APPROVED_VIDEO_PLACEMENTS.length, 'approved placements must be unique');
  assert.deepEqual(
    [...VIDEO_LESSON_PLACEMENTS].sort(),
    [...APPROVED_VIDEO_PLACEMENTS].sort(),
    'VIDEO_LESSON_PLACEMENTS must match the approved placements exactly'
  );
  assert.deepEqual(
    Object.keys(CURATED_VIDEO_LESSONS).sort(),
    [...VIDEO_LESSON_PLACEMENTS].sort(),
    'every approved placement needs a curated lesson list'
  );
  assert.equal(FEATURED_OPENINGS.length, 12, 'all 12 featured openings need a video placement');
  assert.equal(advancedDrills.ENDGAME_STUDY_GAMES.length, 8, 'all 8 classic endgame studies need a video placement');

  const seenIds = new Map();
  for (const placement of APPROVED_VIDEO_PLACEMENTS) {
    const lessons = lessonsForPlacement(placement);
    assert.ok(Array.isArray(lessons) && lessons.length >= 1, `${placement} must have at least one curated lesson`);
    assert.ok(lessons.length <= 2, `${placement} should stay compact (max 2 lessons)`);
    for (const lesson of lessons) {
      assert.match(lesson.id, /^[A-Za-z0-9_-]{11}$/, `${placement}: invalid YouTube id "${lesson.id}"`);
      assert.equal(typeof lesson.title, 'string');
      assert.ok(lesson.title.trim().length >= 8, `${placement}: ${lesson.id} needs a real non-empty title`);
      assert.equal(typeof lesson.educator, 'string');
      assert.ok(lesson.educator.trim().length >= 3, `${placement}: ${lesson.id} needs a real educator name`);
      assert.ok(lesson.topic && lesson.topic.trim().length >= 3, `${placement}: ${lesson.id} needs a topic badge`);
      assert.equal(lesson.placement, placement, `${lesson.id} must carry its placement key`);
      assert.ok(!seenIds.has(lesson.id), `duplicate video id ${lesson.id} in ${placement} and ${seenIds.get(lesson.id)}`);
      seenIds.set(lesson.id, placement);
      assert.ok(!/search\?query=|results\?search_query|youtube\.com\/@/i.test(JSON.stringify(lesson)), 'lessons must never link to channel searches');
    }
  }
  assert.ok(seenIds.size >= 24, 'the curated catalog must contain real lessons for every placement');
  assert.deepEqual(lessonsForPlacement('unknown:placement'), [], 'unknown placements must return no lessons');
  assert.equal(youtubeWatchUrl('dQw4w9WgXcQ'), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(youtubeEmbedUrl('dQw4w9WgXcQ'), 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0');

  const dataSrc = readSrc('data/curated-video-lessons.js');
  assert.ok(!/search\?query=|results\?search_query|youtube\.com\/@/i.test(dataSrc), 'curated-video-lessons.js must not contain channel search links');
  assert.ok(!/<iframe|ytimg|\.jpg|\.png/i.test(dataSrc), 'lesson data must not carry iframes or external images');
});

test('embedded video lessons render a CSS-only poster, embed on click, and handle offline and COEP fallbacks', () => {
  const playerSrc = readSrc('components/EmbeddedVideoLesson.jsx');
  assert.ok(!/\/api\//.test(playerSrc), 'video lessons must stay browser-only');
  assert.ok(!/<img\b/i.test(playerSrc), 'poster must not use external thumbnail images');
  assert.ok(!/ytimg\.com|i\.ytimg/.test(playerSrc), 'poster must not reference YouTube thumbnail hosts');
  assert.ok(!/<input\b/i.test(playerSrc), 'video lessons must not render user-pinning inputs');
  assert.ok(!/indexedDB/i.test(playerSrc), 'video lessons must not use IndexedDB pinning');
  assert.match(playerSrc, /navigator\.onLine/, 'click handler must check navigator.onLine');
  assert.ok(playerSrc.includes('Offline — connect to watch this lesson'), 'offline copy must match the approved message');
  assert.match(playerSrc, /crossOriginIsolated/, 'click handler must check crossOriginIsolated');
  assert.match(playerSrc, /'credentialless' in HTMLIFrameElement\.prototype/, 'click handler must check credentialless support');
  assert.match(playerSrc, /credentialless=""/, 'embed iframe must be credentialless');
  assert.match(playerSrc, /allowFullScreen/);
  assert.match(playerSrc, /target="_blank"/);
  assert.match(playerSrc, /rel="noopener noreferrer"/);
  assert.ok(playerSrc.includes('Open on YouTube'), 'playing frame needs an Open on YouTube link');
  assert.ok(playerSrc.includes('Watch on YouTube'), 'COEP fallback needs a Watch on YouTube button');
  assert.match(playerSrc, /youtubeEmbedUrl\(lesson\.id\)/, 'playing iframe must use the nocookie embed URL');

  const styleSrc = readSrc('components/embedded-video-lesson.css');
  assert.match(styleSrc, /aspect-ratio:\s*16\s*\/\s*9/, 'lesson frame must stay 16:9');
  assert.ok(!/#[0-9a-f]{3,8}\b/i.test(styleSrc), 'lesson styles must use tokens, not raw hex colors');
});

test('old channel-search shelves, pinning UI and pinning helpers stay removed, and video blocks stay in approved placements only', () => {
  const removed = [
    'components/HumanVideoShelf.jsx',
    'components/human-video-shelf.css',
    'state/pinned-videos.js',
    'data/human-video-sources.js',
    'data/human-video-sources.test.mjs'
  ];
  for (const relative of removed) {
    assert.equal(existsSync(path.join(SRC, relative)), false, `${relative} must stay removed`);
  }

  const banned = [
    ['/search\\?query=', 'channel search links'],
    ['results\\?search_query', 'YouTube search links'],
    ['pinned-video', 'pinned video UI/test ids'],
    ['pinnedVideos', 'pinned video helpers'],
    ['HumanVideoShelf', 'old human video shelf'],
    ['youtubeSearchUrl', 'old YouTube search URL helper'],
    ['youtubeVideoIdFromUrl', 'old YouTube URL pin parser']
  ];
  for (const file of walkSrcFiles(SRC)) {
    const text = readFileSync(file, 'utf8');
    const label = path.relative(SRC, file);
    for (const [pattern, name] of banned) {
      assert.ok(!new RegExp(pattern).test(text), `${label} must not contain ${name}`);
    }
  }

  // Approved UI wiring: dossiers, classic endgames and the four study drills.
  const openingGuide = readSrc('components/openings/OpeningGuide.jsx');
  assert.match(openingGuide, /lessonsForPlacement\(`opening:\$\{opening\.slug\}`\)/, 'opening dossiers must use curated opening lessons');
  assert.match(openingGuide, /<EmbeddedVideoLesson key=\{lesson\.id\} lesson=\{lesson\} \/>/);
  assert.ok(!/lessonsForPlacement\('opening:/.test(openingGuide), 'the opening directory must not render a generic video block');

  const endgameHub = readSrc('components/EndgameHub.jsx');
  assert.match(endgameHub, /placement=\{`endgame:\$\{activeStudy\.id\}`\}/, 'classic endgames must show the lesson for the active study');

  for (const [file, placement] of [
    ['components/EvalDrill.jsx', 'drill:eval'],
    ['components/ThinkingProcessDrill.jsx', 'drill:prophylaxis'],
    ['components/ManeuversFlow.jsx', 'drill:maneuvers'],
    ['components/BlindfoldDrill.jsx', 'drill:visualization']
  ]) {
    const text = readSrc(file);
    assert.ok(text.includes(`placement="${placement}"`), `${file} must render the ${placement} lesson band`);
  }
  const gmSrc = readSrc('components/GuessTheGmMove.jsx');
  assert.ok(!/EmbeddedVideoLesson|VideoLessonBand|video-lesson/.test(gmSrc), 'Grandmaster Games must not render a video block');

  const openingsPage = readSrc('pages/openings.jsx');
  assert.ok(!/youtube|HumanVideoShelf|videoUrl|Save video|Pin video|opening-video/i.test(openingsPage), 'openings page must not contain video links or user pin inputs');
  const openingsState = readSrc('state/openings.js');
  assert.ok(!/youtubeVideoId|youtubeSearchUrl|linkedVideo|videoUrl/.test(openingsState), 'openings state must not parse or store user YouTube links');
  const guideData = readSrc('data/openings-guide.js');
  assert.ok(!/videoTopic/.test(guideData), 'openings guide data must not keep the old videoTopic field');
});
