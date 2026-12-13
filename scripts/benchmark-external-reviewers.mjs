#!/usr/bin/env node
// Benchmark open-source chess review classifiers against the 52 reviewed games
// stored under OpenChessCoach/classifier-sync/chessigma-analysis/corpus.
//
// The corpus stores one label per move (`quality`: theoretical, brilliant, best,
// excellent, very_good, good, inaccuracy, mistake, blunder) plus the engine
// evaluation of every position (depth 14, White POV, pawns). The labels are
// Chessigma's, not Chess.com's. See docs/external-reviewer-benchmark.md.
//
// Usage: node scripts/benchmark-external-reviewers.mjs
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '..', 'packages', 'chess-core', 'package.json'));
const core = path.join(here, '..', 'packages', 'chess-core', 'src');
const { wintrchessPointLoss, profileLabel, resolveProfile } = require(path.join(core, 'profiles.js'));
const winloss = require(path.join(core, 'winloss.js'));
const { winPercentLoss } = winloss;

const CORPUS = path.join(here, '..', 'OpenChessCoach', 'classifier-sync', 'chessigma-analysis', 'corpus');
const CLASSES = ['best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder'];
const ERROR_CLASSES = new Set(['inaccuracy', 'mistake', 'blunder']);

function loadRows() {
  const rows = [];
  for (const file of fs.readdirSync(CORPUS).filter((f) => f.endsWith('.json'))) {
    const game = JSON.parse(fs.readFileSync(path.join(CORPUS, file), 'utf8'));
    const moves = game.moves || [];
    let beforeCp = 20;
    for (let i = 0; i < moves.length; i += 1) {
      const move = moves[i];
      const afterCp = Math.round(Number(move.evaluation) * 100);
      const top = i > 0 && moves[i - 1].bestMove === move.lan;
      const cpl = Math.max(0, (move.color === 'w' ? beforeCp - afterCp : afterCp - beforeCp));
      rows.push({
        game: file.slice(0, 8),
        ply: i + 1,
        color: move.color,
        top,
        beforeCp,
        afterCp,
        cpl,
        winLoss: winPercentLoss(beforeCp, afterCp, move.color),
        expectedLoss: wintrchessPointLoss(move.color === 'w' ? beforeCp : -beforeCp, move.color === 'w' ? afterCp : -afterCp),
        label: move.quality
      });
      beforeCp = afterCp;
    }
  }
  return rows;
}

const ladders = {
  'chess-review (imrajyavardhan12)': (r) => {
    if (r.top) return 'best';
    if (r.winLoss <= 2) return 'excellent';
    if (r.winLoss <= 5) return 'good';
    if (r.winLoss <= 10) return 'inaccuracy';
    if (r.winLoss <= 20) return 'mistake';
    return 'blunder';
  },
  'Chesskit': (r) => {
    if (r.top) return 'best';
    if (r.winLoss > 20) return 'blunder';
    if (r.winLoss > 10) return 'mistake';
    if (r.winLoss > 5) return 'inaccuracy';
    if (r.winLoss > 2) return 'good';
    return 'excellent';
  },
  'whatsthisposition': (r) => {
    const loss = r.winLoss / 100;
    if (r.top && loss < 0.005) return 'best';
    if (loss < 0.02) return 'excellent';
    if (loss < 0.05) return 'good';
    if (loss < 0.10) return 'inaccuracy';
    if (loss < 0.20) return 'mistake';
    return 'blunder';
  },
  'WintrChess': (r) => {
    if (r.top) return 'best';
    if (r.expectedLoss < 0.045) return 'excellent';
    if (r.expectedLoss < 0.08) return 'good';
    if (r.expectedLoss < 0.12) return 'inaccuracy';
    if (r.expectedLoss < 0.22) return 'mistake';
    return 'blunder';
  },
  'Lichess (5/10/15)': (r) => {
    if (r.top) return 'best';
    if (r.winLoss < 5) return 'good';
    if (r.winLoss < 10) return 'inaccuracy';
    if (r.winLoss < 15) return 'mistake';
    return 'blunder';
  },
  'winloss round cuts (2/5/10/20)': (r) => winloss.gradeFromWinLoss(r.winLoss, winloss.ROUND_WIN_LOSS_THRESHOLDS) === 'blunder'
    ? 'blunder'
    : winloss.gradeFromWinLoss(r.winLoss, winloss.ROUND_WIN_LOSS_THRESHOLDS) === 'mistake'
      ? 'mistake'
      : winloss.gradeFromWinLoss(r.winLoss, winloss.ROUND_WIN_LOSS_THRESHOLDS) === 'inaccuracy'
        ? 'inaccuracy'
        : r.top ? 'best' : winloss.gradeFromWinLoss(r.winLoss, winloss.ROUND_WIN_LOSS_THRESHOLDS),
  'OCC chesscom profile': (r) => withBook(r, 'chesscom'),
  'OCC chessigma profile': (r) => withBook(r, 'chessigma')
};

function withBook(row, name) {
  const profile = resolveProfile(name);
  return profileLabel({
    ply: row.ply,
    centipawnLoss: row.cpl,
    winDrop: row.winLoss,
    expectedPointLoss: row.expectedLoss,
    top: row.top
  }, profile);
}

function metrics(rows, predict) {
  const graded = rows.filter((r) => CLASSES.includes(r.label));
  const perClass = {};
  for (const name of CLASSES) perClass[name] = { tp: 0, fp: 0, fn: 0, support: 0 };
  let correct = 0;
  let offByOne = 0;
  let predErrors = 0;
  let trueErrors = 0;
  let hitErrors = 0;
  let exactError = 0;
  for (const row of graded) {
    const truth = row.label === 'very_good' ? 'good' : row.label;
    const p = predict(row) === 'very_good' ? 'good' : predict(row);
    perClass[truth].support += 1;
    if (p === truth) {
      correct += 1;
      perClass[truth].tp += 1;
    } else {
      perClass[truth].fn += 1;
      if (perClass[p]) perClass[p].fp += 1;
    }
    if (CLASSES.includes(p) && Math.abs(CLASSES.indexOf(p) - CLASSES.indexOf(truth)) <= 1) offByOne += 1;
    if (ERROR_CLASSES.has(truth)) trueErrors += 1;
    if (ERROR_CLASSES.has(p)) predErrors += 1;
    if (ERROR_CLASSES.has(p) && ERROR_CLASSES.has(truth)) {
      hitErrors += 1;
      if (p === truth) exactError += 1;
    }
  }
  const f1 = [];
  for (const name of CLASSES) {
    const c = perClass[name];
    const precision = c.tp + c.fp ? c.tp / (c.tp + c.fp) : 0;
    const recall = c.tp + c.fn ? c.tp / (c.tp + c.fn) : 0;
    const score = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
    perClass[name] = { ...c, precision, recall, f1: score };
    f1.push(score);
  }
  const errorPrecision = predErrors ? hitErrors / predErrors : 0;
  const errorRecall = trueErrors ? hitErrors / trueErrors : 0;
  return {
    moves: graded.length,
    accuracy: correct / graded.length,
    offByOneAccuracy: offByOne / graded.length,
    macroF1: f1.reduce((a, b) => a + b, 0) / f1.length,
    errorPrecision,
    errorRecall,
    errorF1: errorPrecision + errorRecall ? (2 * errorPrecision * errorRecall) / (errorPrecision + errorRecall) : 0,
    exactErrorRate: trueErrors ? exactError / trueErrors : 0,
    predictedErrorRate: (predErrors / graded.length) * 100,
    trueErrorRate: (trueErrors / graded.length) * 100,
    perClass
  };
}

const rows = loadRows();
const table = Object.entries(ladders).map(([name, predict]) => ({ name, ...metrics(rows, predict) }));
const pct = (x) => (x * 100).toFixed(1) + '%';
const pad = (s, n) => String(s).padEnd(n);
const line = (s) => console.log(s);

line(`games=${new Set(rows.map((r) => r.game)).size} moves=${rows.length} labelled=${rows.filter((r) => CLASSES.includes(r.label)).length}`);
const truthCounts = {};
for (const r of rows) truthCounts[r.label] = (truthCounts[r.label] || 0) + 1;
line('stored labels: ' + JSON.stringify(truthCounts));
line('');
line(pad('classifier', 34) + pad('acc', 7) + pad('+-1', 7) + pad('macroF1', 8) + pad('errP', 7) + pad('errR', 7) + pad('errF1', 7) + pad('exactErr', 9) + 'predErr/100');
for (const row of table.sort((a, b) => b.macroF1 - a.macroF1)) {
  line(pad(row.name, 34) + pad(pct(row.accuracy), 7) + pad(pct(row.offByOneAccuracy), 7) + pad(row.macroF1.toFixed(3), 8) + pad(pct(row.errorPrecision), 7) + pad(pct(row.errorRecall), 7) + pad(row.errorF1.toFixed(3), 7) + pad(pct(row.exactErrorRate), 9) + row.predictedErrorRate.toFixed(2));
}
line('');
line('truth error rate: ' + table[0].trueErrorRate.toFixed(2) + ' per 100 moves');
const best = table[0];
line('');
line('per-class F1 for ' + best.name + ': ' + CLASSES.map((c) => c + ' ' + best.perClass[c].f1.toFixed(2) + ' (n=' + best.perClass[c].support + ')').join(', '));

const out = {
  generated: new Date().toISOString(),
  corpus: 'OpenChessCoach/classifier-sync/chessigma-analysis/corpus',
  games: new Set(rows.map((r) => r.game)).size,
  moves: rows.length,
  gradedMoves: table[0].moves,
  storedLabels: truthCounts,
  results: table.map((r) => ({ name: r.name, accuracy: r.accuracy, offByOneAccuracy: r.offByOneAccuracy, macroF1: r.macroF1, errorPrecision: r.errorPrecision, errorRecall: r.errorRecall, errorF1: r.errorF1, exactErrorRate: r.exactErrorRate, predictedErrorRate: r.predictedErrorRate, perClass: r.perClass }))
};
fs.writeFileSync(path.join(here, '..', 'docs', 'external-reviewer-benchmark.json'), JSON.stringify(out, null, 2) + '\n');
console.log('\nwrote docs/external-reviewer-benchmark.json');
