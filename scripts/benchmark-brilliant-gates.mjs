#!/usr/bin/env node
// Test the Brilliant gate family that the 500-project audit found in READMEs:
//   shape      the move leaves a real sacrifice (static sacrifice shape, as the app uses)
//   near-best  the move is the engine's top move, or loses <= 2 win% against it
//   sound      win% after the move >= 45 or 50, and not already won before it
//
// Dataset: 100 Chess.com games with one published Brilliant ply each. Precision
// is a lower bound: the file publishes one Brilliant per game, so a badge on
// another ply may be a real Brilliant that the file does not list.
//
// Usage: node scripts/benchmark-brilliant-gates.mjs [--limit N]
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '..', 'packages', 'chess-core', 'package.json'));
const core = path.join(here, '..', 'packages', 'chess-core', 'src');
const { winPercentLoss, winPercent } = require(path.join(core, 'winloss.js'));
const index = require(path.join(core, 'index.js'));
const { Chess } = require('chess.js');

const DATASET = path.join(here, '..', 'OpenChessCoach', 'classifier-sync', 'chessigma-benchmark', 'chessigma_benchmark.json');
const OUT = path.join(here, '..', 'docs', 'brilliant-100-gates.json');
const DEPTH = 14;
const SF_BIN = path.resolve('node_modules/stockfish/bin/stockfish-19-lite-single.js');
const SHAPE = { minMovedPieceCp: 300, directMinorSacrificeCp: 100 };

const limitArg = process.argv.indexOf('--limit');
const limit = limitArg > -1 ? Number(process.argv[limitArg + 1]) : null;
const games = JSON.parse(fs.readFileSync(DATASET, 'utf8'));
const use = limit ? games.slice(0, limit) : games;

function terminal(fen) {
  try {
    const board = new Chess(fen);
    if (!board.isGameOver()) return null;
    if (board.isCheckmate()) return { cp: board.turn() === 'w' ? -10000 : 10000, bestMoveUci: '(none)' };
    return { cp: 0, bestMoveUci: '(none)' };
  } catch {
    return null;
  }
}

function worker() {
  const proc = spawn(process.execPath, [SF_BIN], { stdio: ['pipe', 'pipe', 'ignore'] });
  let readyResolve = null;
  let searchResolve = null;
  let turn = 'w';
  let line = { cp: 0, bestMoveUci: '', depth: 0 };
  let buf = '';
  proc.stdout.on('data', (chunk) => {
    buf += chunk.toString();
    const lines = buf.split(/\r?\n/);
    buf = lines.pop();
    for (const part of lines) {
      if (part === 'readyok' && readyResolve) {
        const r = readyResolve; readyResolve = null; r();
      } else if (part.startsWith('info ') && searchResolve) {
        if (/\b(?:upperbound|lowerbound)\b/.test(part)) continue;
        const mpv = part.match(/\bmultipv (\d+)/);
        if (mpv && Number(mpv[1]) !== 1) continue;
        const d = part.match(/\bdepth (\d+)/);
        const cp = part.match(/\bscore cp (-?\d+)/);
        const mate = part.match(/\bscore mate (-?\d+)/);
        const pv = part.match(/\bpv ([a-h][1-8][a-h][1-8][qrbn]?)/);
        if (!d || (!cp && !mate)) continue;
        const depth = Number(d[1]);
        const mateN = mate ? Number(mate[1]) : null;
        const sideCp = cp ? Number(cp[1]) : mateN === 0 ? -10000 : mateN > 0 ? Math.max(100, 10000 - mateN * 100) : -Math.max(100, 10000 - Math.abs(mateN) * 100);
        if (depth >= line.depth) line = { cp: sideCp, bestMoveUci: pv ? pv[1] : line.bestMoveUci, depth };
      } else if (part.startsWith('bestmove ') && searchResolve) {
        const whiteCp = turn === 'w' ? line.cp : -line.cp;
        const best = (part.split(/\s+/)[1] || line.bestMoveUci || '').replace('(none)', '');
        const r = searchResolve; searchResolve = null;
        r({ cp: whiteCp, bestMoveUci: best });
      }
    }
  });
  const ready = new Promise((resolve) => {
    readyResolve = resolve;
    proc.stdin.write('uci\nsetoption name Hash value 64\nsetoption name MultiPV value 1\nisready\n');
  });
  return {
    ready,
    newGame: () => proc.stdin.write('ucinewgame\n'),
    evalFen(fen) {
      const t = terminal(fen);
      if (t) return Promise.resolve(t);
      turn = String(fen).split(/\s+/)[1] === 'b' ? 'b' : 'w';
      line = { cp: 0, bestMoveUci: '', depth: 0 };
      return new Promise((resolve) => {
        searchResolve = resolve;
        proc.stdin.write(`position fen ${fen}\ngo depth ${DEPTH}\n`);
      });
    },
    close() {
      try { proc.stdin.write('quit\n'); } catch {}
      try { proc.kill(); } catch {}
    }
  };
}

const jobs = [];
for (let g = 0; g < use.length; g += 1) {
  const entry = use[g];
  const replay = index.replayPgn(entry.pgn);
  const records = replay.records || [];
  const target = Number(entry.ply) - 1;
  if (!records[target]) {
    console.error(`game ${g + 1}: label out of range`);
    continue;
  }
  const candidates = [];
  for (let i = 0; i < records.length; i += 1) {
    const shape = index.classifySacrificeShape(records[i], {}, SHAPE);
    if (shape || i === target) candidates.push({ i, shape: Boolean(shape) });
  }
  jobs.push({ g, records, target, candidates });
}

const workers = Array.from({ length: 3 }, () => worker());
await Promise.all(workers.map((w) => w.ready));
let cursor = 0;
let done = 0;
const t0 = Date.now();

async function run() {
  await Promise.all(workers.map(async (w) => {
    while (cursor < jobs.length) {
      const job = jobs[cursor++];
      w.newGame();
      const rows = [];
      for (const cand of job.candidates) {
        const rec = job.records[cand.i];
        const before = await w.evalFen(rec.prevFen);
        const after = await w.evalFen(rec.fen);
        const winLoss = winPercentLoss(before.cp, after.cp, rec.color);
        const afterWin = winPercent(rec.color === 'w' ? after.cp : -after.cp);
        const beforeWin = winPercent(rec.color === 'w' ? before.cp : -before.cp);
        const top = Boolean(rec.uci && before.bestMoveUci && rec.uci === before.bestMoveUci);
        rows.push({
          i: cand.i,
          san: rec.san,
          color: rec.color,
          shape: cand.shape,
          top,
          winLoss,
          beforeWin,
          afterWin
        });
      }
      job.rows = rows;
      done += 1;
      if (done % 10 === 0) console.log(`${done}/${jobs.length} games, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    }
  }));
}
await run();
workers.forEach((w) => w.close());

const gates = {
  shape: (r) => r.shape,
  'shape+nearbest': (r) => r.shape && (r.top || r.winLoss <= 2),
  'shape+nearbest+sound45': (r) => r.shape && (r.top || r.winLoss <= 2) && r.afterWin >= 45,
  'shape+nearbest+sound50+notwon': (r) => r.shape && (r.top || r.winLoss <= 2) && r.afterWin >= 50 && r.beforeWin <= 90
};

const result = {};
for (const [name, test] of Object.entries(gates)) {
  let hits = 0;
  let falseBadges = 0;
  const misses = [];
  const falseDetail = [];
  for (const job of jobs) {
    const targetRow = job.rows.find((r) => r.i === job.target);
    if (targetRow && test(targetRow)) hits += 1;
    else if (targetRow) misses.push({ game: job.g, ply: job.target + 1, san: targetRow.san, winLoss: Number(targetRow.winLoss.toFixed(1)), top: targetRow.top, afterWin: Number(targetRow.afterWin.toFixed(0)) });
    for (const row of job.rows) {
      if (row.i !== job.target && test(row)) {
        falseBadges += 1;
        falseDetail.push({ game: job.g, ply: row.i + 1, san: row.san, winLoss: Number(row.winLoss.toFixed(1)), afterWin: Number(row.afterWin.toFixed(0)) });
      }
    }
  }
  const labelled = jobs.length;
  const flagged = hits + falseBadges;
  result[name] = {
    recall: hits / labelled,
    hits,
    labelled,
    flagged,
    falseBadges,
    precision: flagged ? hits / flagged : null,
    misses,
    falseDetail
  };
}

const plies = jobs.reduce((n, j) => n + j.records.length, 0);
const shapeCandidates = jobs.reduce((n, j) => n + j.candidates.length, 0);
const out = {
  generated: new Date().toISOString(),
  dataset: 'chessigma_benchmark.json',
  engine: 'Stockfish 19 WASM, depth 14, 1 PV',
  games: jobs.length,
  plies,
  shapeCandidates,
  shapeCandidateRate: shapeCandidates / plies,
  labelledWithShape: jobs.filter((j) => j.rows.find((r) => r.i === j.target)?.shape).length,
  gates: result
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 2) + '\n');

console.log(`games=${jobs.length} plies=${plies} shape-candidates=${shapeCandidates} (${(out.shapeCandidateRate * 100).toFixed(1)}%)`);
for (const [name, r] of Object.entries(result)) {
  console.log(`${name.padEnd(34)} recall ${r.hits}/${r.labelled} (${(r.recall * 100).toFixed(1)}%)  flagged ${r.flagged}  false ${r.falseBadges}  precision ${r.precision === null ? 'n/a' : (r.precision * 100).toFixed(1) + '%'}`);
}
console.log(`\nwrote ${OUT}`);
