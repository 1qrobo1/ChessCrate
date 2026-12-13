#!/usr/bin/env node
// Compare open-source move-classifier rules against the 19-game Chess.com
// Game Review corpus (1qschool1).
//
// The corpus PGNs keep only 61 of the 314 labelled plies, so a per-move
// accuracy score is not possible. This script therefore compares, for every
// player-game, the number of inaccuracy / mistake / blunder labels the rule
// produces with the counts Chess.com states on its review screen. It also
// reports how the rules score on the 61 plies that are labelled.
//
// Engine input: /tmp/ml_eval/official19_evals.json, written by
// `node scripts/eval_official19.mjs 1pv` (Stockfish 19 WASM, depth 14, 1 PV).
//
// Usage: node scripts/benchmark-chesscom-review.mjs
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '..', 'packages', 'chess-core', 'package.json'));
const core = path.join(here, '..', 'packages', 'chess-core', 'src');
const { wintrchessPointLoss, profileLabel, resolveProfile } = require(path.join(core, 'profiles.js'));
const { winPercentLoss } = require(path.join(core, 'winloss.js'));

const CORPUS = path.join(here, '..', 'OpenChessCoach', 'classifier-sync', 'chesscom-1qschool1');
const EVALS = '/tmp/ml_eval/official19_evals.json';
const OUT = path.join(here, '..', 'docs', 'chesscom-19-benchmark.json');

const ERROR_CLASSES = ['inaccuracy', 'mistake', 'blunder'];
const ROW = { inaccuracy: 'Inaccuracy', mistake: 'Mistake', blunder: 'Blunder' };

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
  'round win% cuts (2/5/10/20)': (r) => {
    if (r.top) return 'best';
    if (r.winLoss < 2) return 'excellent';
    if (r.winLoss < 5) return 'good';
    if (r.winLoss < 10) return 'inaccuracy';
    if (r.winLoss < 20) return 'mistake';
    return 'blunder';
  },
  'OCC chesscom profile': (r) => withBook(r, 'chesscom'),
  'OCC chessigma profile': (r) => withBook(r, 'chessigma'),
  'patzer (win% + CP guard)': (r) => {
    if (r.top) return 'best';
    if (r.winLoss < 2 && r.cpl < 50) return 'excellent';
    if (r.winLoss < 5 && r.cpl < 100) return 'good';
    if (r.winLoss < 10) return 'inaccuracy';
    if (r.winLoss < 20) return 'mistake';
    return 'blunder';
  },
  'MiraBellierr (win points 2/4/8/16)': (r) => {
    if (r.top) return 'best';
    if (r.winLoss < 2) return 'excellent';
    if (r.winLoss < 4) return 'good';
    if (r.winLoss < 8) return 'inaccuracy';
    if (r.winLoss < 16) return 'mistake';
    return 'blunder';
  },
  'DeveloperAssist (EP loss .02/.05/.10/.20)': (r) => {
    if (r.top) return 'best';
    if (r.expectedLoss < 0.02) return 'excellent';
    if (r.expectedLoss < 0.05) return 'good';
    if (r.expectedLoss < 0.10) return 'inaccuracy';
    if (r.expectedLoss < 0.20) return 'mistake';
    return 'blunder';
  },
  'ksysoev (CP 10/25/100/300)': (r) => {
    if (r.top) return 'best';
    if (r.cpl <= 10) return 'excellent';
    if (r.cpl <= 25) return 'good';
    if (r.cpl <= 100) return 'inaccuracy';
    if (r.cpl <= 300) return 'mistake';
    return 'blunder';
  }
};

function withBook(row, name) {
  return profileLabel({
    ply: row.ply,
    centipawnLoss: row.cpl,
    winDrop: row.winLoss,
    expectedPointLoss: row.expectedLoss,
    top: row.top
  }, resolveProfile(name));
}

const corpus = JSON.parse(fs.readFileSync(path.join(CORPUS, 'games.json'), 'utf8'));
const evals = JSON.parse(fs.readFileSync(EVALS, 'utf8'));

if (evals.games.length !== corpus.games.length) {
  throw new Error(`eval games ${evals.games.length} vs corpus games ${corpus.games.length}`);
}

const rows = [];
for (const game of corpus.games) {
  const evalGame = evals.games.find((g) => g.gameNum === game.index);
  if (!evalGame || !evalGame.plies_1pv) throw new Error(`no evals for game ${game.index}`);
  const plies = evalGame.plies_1pv;
  if (plies.length !== game.moves.length) throw new Error(`game ${game.index}: ${plies.length} evals vs ${game.moves.length} moves`);
  for (let i = 0; i < game.moves.length; i += 1) {
    const move = game.moves[i];
    const ev = plies[i];
    const beforeCp = ev.beforeCp;
    const afterCp = ev.afterCp;
    const sign = move.color === 'w' ? 1 : -1;
    const cpl = Math.max(0, Math.round((beforeCp - afterCp) * sign));
    const winLoss = winPercentLoss(beforeCp, afterCp, move.color);
    const expectedLoss = wintrchessPointLoss(sign * beforeCp, sign * afterCp);
    rows.push({
      game: game.index,
      ply: i + 1,
      color: move.color,
      san: move.san,
      isBook: Boolean(ev.isBook),
      top: Boolean(ev.isTop),
      beforeCp,
      afterCp,
      cpl,
      winLoss,
      expectedLoss,
      label: move.label || null,
      stated: {
        inaccuracy: game.stats.Inaccuracy ? game.stats.Inaccuracy[move.color === game.userColor ? 0 : 1] : 0,
        mistake: game.stats.Mistake ? game.stats.Mistake[move.color === game.userColor ? 0 : 1] : 0,
        blunder: game.stats.Blunder ? game.stats.Blunder[move.color === game.userColor ? 0 : 1] : 0,
        miss: game.stats.Miss ? game.stats.Miss[move.color === game.userColor ? 0 : 1] : 0,
        brilliant: game.stats.Brilliant ? game.stats.Brilliant[move.color === game.userColor ? 0 : 1] : 0,
        great: game.stats.Great ? game.stats.Great[move.color === game.userColor ? 0 : 1] : 0
      }
    });
  }
}

const samples = new Map();
for (const row of rows) {
  const key = `${row.game}:${row.color}`;
  if (!samples.has(key)) {
    samples.set(key, {
      key,
      game: row.game,
      color: row.color,
      stated: { ...row.stated },
      gradedPlies: 0
    });
  }
  if (!row.isBook) samples.get(key).gradedPlies += 1;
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

const labelled = rows.filter((r) => r.label);
const labelledErrors = labelled.filter((r) => ERROR_CLASSES.includes(r.label) || r.label === 'miss');
const missLabels = labelledErrors.filter((r) => r.label === 'miss');

const results = [];
for (const [name, predict] of Object.entries(ladders)) {
  for (const sample of samples.values()) sample.predicted = { inaccuracy: 0, mistake: 0, blunder: 0 };
  for (const row of rows) {
    if (row.isBook) continue;
    row.prediction = predict(row);
    const sample = samples.get(`${row.game}:${row.color}`);
    if (sample.predicted[row.prediction] !== undefined) sample.predicted[row.prediction] += 1;
  }
  const perClass = {};
  for (const cls of ERROR_CLASSES) {
    const actual = [...samples.values()].map((s) => s.stated[cls]);
    const predicted = [...samples.values()].map((s) => s.predicted[cls]);
    const mae = actual.reduce((n, a, i) => n + Math.abs(a - predicted[i]), 0) / actual.length;
    perClass[cls] = {
      actual: actual.reduce((a, b) => a + b, 0),
      predicted: predicted.reduce((a, b) => a + b, 0),
      mae,
      r: pearson(actual, predicted)
    };
  }
  const actualErrors = [...samples.values()].map((s) => ERROR_CLASSES.reduce((n, c) => n + s.stated[c], 0));
  const predictedErrors = [...samples.values()].map((s) => ERROR_CLASSES.reduce((n, c) => n + s.predicted[c], 0));
  const errorMae = actualErrors.reduce((n, a, i) => n + Math.abs(a - predictedErrors[i]), 0) / actualErrors.length;
  const errorR = pearson(actualErrors, predictedErrors);

  let errorHits = 0;
  let classHits = 0;
  let severityLabelCount = 0;
  let missHits = 0;
  let specialErrors = 0;
  for (const row of labelledErrors) {
    const p = predict(row);
    if (ERROR_CLASSES.includes(p)) errorHits += 1;
    if (ERROR_CLASSES.includes(row.label)) {
      severityLabelCount += 1;
      if (p === row.label) classHits += 1;
    } else if (row.label === 'miss' && ERROR_CLASSES.includes(p)) {
      missHits += 1;
    }
  }
  for (const row of labelled) {
    if (row.label === 'great' || row.label === 'brilliant') {
      if (ERROR_CLASSES.includes(predict(row))) specialErrors += 1;
    }
  }
  const unlabelledFlagged = rows.filter((r) => !r.isBook && !r.label && ERROR_CLASSES.includes(predict(r))).length;

  results.push({
    name,
    perClass,
    errorMae,
    errorR,
    labelled: {
      errors: labelledErrors.length,
      errorRecall: errorHits / labelledErrors.length,
      severityExact: classHits / severityLabelCount,
      severityLabelCount,
      missRecall: missLabels.length ? missHits / missLabels.length : null,
      missLabelCount: missLabels.length,
      specialErrors,
      specialTotal: labelled.filter((r) => r.label === 'great' || r.label === 'brilliant').length,
      unlabelledFlagged
    }
  });
}

const pct = (x) => (x * 100).toFixed(1) + '%';
const pad = (s, n) => String(s).padEnd(n);
console.log(`games=${corpus.games.length} plies=${rows.length} labelled-plies=${labelled.length}`);
console.log(`stated errors=${labelledErrors.length} (inaccuracy/mistake/blunder/miss), labelled table errors=${samples.size} player-games`);
console.log('');
console.log(pad('classifier', 38) + pad('err pred/actual', 17) + pad('MAE', 7) + pad('r', 7) + pad('labelled recall', 17) + pad('sev exact', 11) + 'special->error');
for (const r of results.sort((a, b) => b.errorR - a.errorR)) {
  const pred = ERROR_CLASSES.reduce((n, c) => n + r.perClass[c].predicted, 0);
  const act = ERROR_CLASSES.reduce((n, c) => n + r.perClass[c].actual, 0);
  console.log(
    pad(r.name, 38) +
    pad(`${pred}/${act}`, 17) +
    pad(r.errorMae.toFixed(2), 7) +
    pad(r.errorR === null ? 'n/a' : r.errorR.toFixed(2), 7) +
    pad(`${r.labelled.errorRecall.toFixed(2)} (${Math.round(r.labelled.errorRecall * r.labelled.errors)}/${r.labelled.errors})`, 17) +
    pad(`${r.labelled.severityExact.toFixed(2)} (${r.labelled.severityLabelCount})`, 11) +
    `${r.labelled.specialErrors}/${r.labelled.specialTotal}`
  );
}
console.log('');
console.log('per-class counts and per-game fit:');
for (const r of results) {
  console.log(pad(r.name, 38) + ERROR_CLASSES.map((c) => `${c[0].toUpperCase()} ${r.perClass[c].predicted}/${r.perClass[c].actual} r=${r.perClass[c].r === null ? 'n/a' : r.perClass[c].r.toFixed(2)}`).join('  '));
}

fs.writeFileSync(OUT, JSON.stringify({
  generated: new Date().toISOString(),
  corpus: 'OpenChessCoach/classifier-sync/chesscom-1qschool1',
  engine: 'Stockfish 19 WASM, depth 14, 1 PV',
  games: corpus.games.length,
  plies: rows.length,
  labelledPlies: labelled.length,
  statedNotable: corpus.coverage.reduce((n, c) => n + c.notableExpected, 0),
  coverage: corpus.coverage,
  results
}, null, 2) + '\n');
console.log('\nwrote docs/chesscom-19-benchmark.json');
