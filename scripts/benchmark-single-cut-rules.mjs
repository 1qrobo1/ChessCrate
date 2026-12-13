#!/usr/bin/env node
// Score single-threshold rules found in the 500-project audit.
//
// These projects publish one cut (for example "blunder >= 200 cp"), not a full
// ladder. They can be scored on that one label only. The corpus keeps 61 of 314
// labelled plies, so this is a count-level test per player-game, not per move.
//
// Usage: node scripts/benchmark-single-cut-rules.mjs
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '..', 'packages', 'chess-core', 'package.json'));
const core = path.join(here, '..', 'packages', 'chess-core', 'src');
const { winPercentLoss } = require(path.join(core, 'winloss.js'));

const CORPUS = path.join(here, '..', 'OpenChessCoach', 'classifier-sync', 'chesscom-1qschool1');
const EVALS = '/tmp/ml_eval/official19_evals.json';
const OUT = path.join(here, '..', 'docs', 'chesscom-19-single-cut.json');

const corpus = JSON.parse(fs.readFileSync(path.join(CORPUS, 'games.json'), 'utf8'));
const evals = JSON.parse(fs.readFileSync(EVALS, 'utf8'));
const rows = [];
for (const game of corpus.games) {
  const evalGame = evals.games.find((g) => g.gameNum === game.index);
  if (!evalGame || !evalGame.plies_1pv) throw new Error(`no evals for game ${game.index}`);
  game.moves.forEach((move, i) => {
    const ev = evalGame.plies_1pv[i];
    const sign = move.color === 'w' ? 1 : -1;
    const cpl = Math.max(0, Math.round((ev.beforeCp - ev.afterCp) * sign));
    rows.push({
      game: game.index,
      color: move.color,
      isBook: Boolean(ev.isBook),
      cpl,
      winLoss: winPercentLoss(ev.beforeCp, ev.afterCp, move.color),
      statedBlunder: game.stats.Blunder ? game.stats.Blunder[move.color === game.userColor ? 0 : 1] : 0,
      statedInaccuracy: game.stats.Inaccuracy ? game.stats.Inaccuracy[move.color === game.userColor ? 0 : 1] : 0
    });
  });
}

const samples = new Map();
for (const row of rows) {
  const key = `${row.game}:${row.color}`;
  if (!samples.has(key)) {
    samples.set(key, {
      key,
      blunder: row.statedBlunder,
      inaccuracy: row.statedInaccuracy,
      predictedBlunder: 0,
      predictedInaccuracy: 0
    });
  }
}

function pearson(xs, ys) {
  const n = xs.length;
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i += 1) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  return dx && dy ? num / Math.sqrt(dx * dy) : null;
}

const rules = [
  ['blunder >= 300 cp (imohib168)', (row) => row.cpl >= 300, 'blunder'],
  ['blunder >= 200 cp (birbh, Coddiwompl3r, joor0x, ralegionc)', (row) => row.cpl >= 200, 'blunder'],
  ['blunder >= 150 cp (BjornoWalker, 0x3bs)', (row) => row.cpl >= 150, 'blunder'],
  ['blunder >= 100 cp (tanfeiyang)', (row) => row.cpl >= 100, 'blunder'],
  ['blunder >= 30 win% (vandyG)', (row) => row.winLoss >= 30, 'blunder'],
  ['inaccuracy >= 50 cp (Dheeraj-Baghel, Lucky57910)', (row) => row.cpl >= 50, 'inaccuracy']
];

const results = [];
for (const [name, test, target] of rules) {
  for (const sample of samples.values()) {
    sample.predictedBlunder = 0;
    sample.predictedInaccuracy = 0;
  }
  for (const row of rows) {
    if (row.isBook) continue;
    const sample = samples.get(`${row.game}:${row.color}`);
    if (test(row)) {
      sample.predictedBlunder += 1;
      sample.predictedInaccuracy += 1;
    }
  }
  const list = [...samples.values()];
  const actualKey = target === 'blunder' ? 'blunder' : 'inaccuracy';
  const predKey = target === 'blunder' ? 'predictedBlunder' : 'predictedInaccuracy';
  const actual = list.map((s) => s[actualKey]);
  const predicted = list.map((s) => s[predKey]);
  const mae = actual.reduce((n, a, i) => n + Math.abs(a - predicted[i]), 0) / actual.length;
  results.push({
    rule: name,
    target,
    predicted: predicted.reduce((a, b) => a + b, 0),
    actual: actual.reduce((a, b) => a + b, 0),
    mae,
    r: pearson(actual, predicted)
  });
}

const pad = (s, n) => String(s).padEnd(n);
console.log(`games=${corpus.games.length} player-games=${samples.size}`);
console.log(pad('rule', 64) + pad('predicted/actual', 18) + pad('MAE', 7) + 'r');
for (const r of results) {
  console.log(pad(r.rule, 64) + pad(`${r.predicted}/${r.actual}`, 18) + pad(r.mae.toFixed(2), 7) + (r.r === null ? 'n/a' : r.r.toFixed(2)));
}

fs.writeFileSync(OUT, JSON.stringify({
  generated: new Date().toISOString(),
  corpus: 'OpenChessCoach/classifier-sync/chesscom-1qschool1',
  engine: 'Stockfish 19 WASM, depth 14, 1 PV',
  games: corpus.games.length,
  playerGames: samples.size,
  limits: 'Count level only. The corpus keeps 61 of 314 labelled plies, so these rules are scored on one label each, not on full classification.',
  results
}, null, 2) + '\n');
console.log('\nwrote docs/chesscom-19-single-cut.json');
