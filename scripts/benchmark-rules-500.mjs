#!/usr/bin/env node
// Score every readable move rule from the 500-project audit against the
// 19-game Chess.com corpus (1qschool1).
//
// The corpus keeps 61 of 314 labelled plies, so the check is count-level per
// player-game plus a recall check on the labelled plies. Rules are grouped by
// the thresholds they state; one row per distinct rule, with the projects that
// state it.
//
// Usage: node scripts/benchmark-rules-500.mjs
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '..', 'packages', 'chess-core', 'package.json'));
const core = path.join(here, '..', 'packages', 'chess-core', 'src');
const { winPercentLoss, winPercent } = require(path.join(core, 'winloss.js'));
const index = require(path.join(core, 'index.js'));

const CORPUS = path.join(here, '..', 'OpenChessCoach', 'classifier-sync', 'chesscom-1qschool1');
const EVALS = '/tmp/ml_eval/official19_evals.json';
const OUT = path.join(here, '..', 'docs', 'chesscom-19-rules-500.json');
const ERROR = ['inaccuracy', 'mistake', 'blunder'];
const STATED = { inaccuracy: 'Inaccuracy', mistake: 'Mistake', blunder: 'Blunder' };

const corpus = JSON.parse(fs.readFileSync(path.join(CORPUS, 'games.json'), 'utf8'));
const evals = JSON.parse(fs.readFileSync(EVALS, 'utf8'));

const plies = [];
for (const game of corpus.games) {
  const evalGame = evals.games.find((g) => g.gameNum === game.index);
  if (!evalGame) throw new Error(`no evals for game ${game.index}`);
  const userColor = game.userColor;
  const stated = {
    inaccuracy: game.stats.Inaccuracy ? game.stats.Inaccuracy[0] : 0,
    mistake: game.stats.Mistake ? game.stats.Mistake[0] : 0,
    blunder: game.stats.Blunder ? game.stats.Blunder[0] : 0,
    miss: game.stats.Miss ? game.stats.Miss[0] : 0,
    brilliant: game.stats.Brilliant ? game.stats.Brilliant[0] : 0,
    great: game.stats.Great ? game.stats.Great[0] : 0
  };
  const oppStated = {
    inaccuracy: game.stats.Inaccuracy ? game.stats.Inaccuracy[1] : 0,
    mistake: game.stats.Mistake ? game.stats.Mistake[1] : 0,
    blunder: game.stats.Blunder ? game.stats.Blunder[1] : 0,
    miss: game.stats.Miss ? game.stats.Miss[1] : 0,
    brilliant: game.stats.Brilliant ? game.stats.Brilliant[1] : 0,
    great: game.stats.Great ? game.stats.Great[1] : 0
  };
  game.moves.forEach((move, i) => {
    const ev = evalGame.plies_1pv[i];
    if (!ev) throw new Error(`game ${game.index} ply ${i}: no eval`);
    const sign = move.color === 'w' ? 1 : -1;
    const cpl = Math.max(0, Math.round((ev.beforeCp - ev.afterCp) * sign));
    const winLoss = winPercentLoss(ev.beforeCp, ev.afterCp, move.color);
    const afterWin = winPercentLoss(ev.afterCp, ev.afterCp, move.color);
    plies.push({
      game: game.index,
      ply: i + 1,
      color: move.color,
      isUser: move.color === userColor,
      isBook: Boolean(ev.isBook),
      top: Boolean(ev.isTop),
      cpl,
      winLoss,
      beforeWin: winPercent(sign * ev.beforeCp),
      afterWin: winPercent(sign * ev.afterCp),
      shape: Boolean(index.classifySacrificeShape(move, {}, { minMovedPieceCp: 300, directMinorSacrificeCp: 100 })),
      label: move.label || null,
      stated: move.color === userColor ? stated : oppStated,
      prevWinLoss: null
    });
  });
}
for (let i = 0; i < plies.length; i += 1) {
  const row = plies[i];
  if (i > 0 && plies[i - 1].game === row.game) row.prevWinLoss = plies[i - 1].winLoss;
}

const samples = new Map();
const sample = (row) => {
  const key = `${row.game}:${row.color}`;
  if (!samples.has(key)) {
    samples.set(key, {
      key,
      game: row.game,
      color: row.color,
      stated: { ...row.stated },
      gradedPlies: 0,
      predicted: { inaccuracy: 0, mistake: 0, blunder: 0, miss: 0 }
    });
  }
  if (!row.isBook) samples.get(key).gradedPlies += 1;
  return samples.get(key);
};
plies.forEach(sample);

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

const meanAbs = (actual, predicted) =>
  actual.reduce((n, a, i) => n + Math.abs(a - predicted[i]), 0) / actual.length;

// Ladder rules: cuts are the lower edge of inaccuracy, mistake, blunder.
// A cut of 0 means the class is not produced (best move already taken out).
function ladder(cuts, metric) {
  return (row) => {
    if (row.isBook) return null;
    const x = metric === 'cp' ? row.cpl : row.winLoss;
    if (cuts.blunder > 0 && x >= cuts.blunder) return 'blunder';
    if (cuts.mistake > 0 && x >= cuts.mistake) return 'mistake';
    if (cuts.inaccuracy > 0 && x >= cuts.inaccuracy) return 'inaccuracy';
    return null;
  };
}

const RULES = [
  {
    id: 'cp-10-25-100-300',
    label: 'CP 10 / 25 / 100 / 300',
    kind: 'ladder',
    metric: 'cp',
    cuts: { inaccuracy: 25, mistake: 100, blunder: 300 },
    projects: ['ksysoev/chess-analyzer']
  },
  {
    id: 'cp-20-50-100-200',
    label: 'CP 20 / 50 / 100 / 200',
    kind: 'ladder',
    metric: 'cp',
    cuts: { inaccuracy: 20, mistake: 50, blunder: 100 },
    projects: ['Dheeraj-Baghel/gochess']
  },
  {
    id: 'cp-35-70-222',
    label: 'CP 35 / 70 / 222',
    kind: 'ladder',
    metric: 'cp',
    cuts: { inaccuracy: 35, mistake: 70, blunder: 222 },
    projects: ['mrdcvlsc/analyse-pgn']
  },
  {
    id: 'cp-70-140-260',
    label: 'CP 70 / 140 / 260',
    kind: 'ladder',
    metric: 'cp',
    cuts: { inaccuracy: 70, mistake: 140, blunder: 260 },
    projects: ['Nirrmam2211/ChessAnalyzer']
  },
  {
    id: 'cp-50-100-300',
    label: 'CP 50 / 100 / 300',
    kind: 'ladder',
    metric: 'cp',
    cuts: { inaccuracy: 50, mistake: 100, blunder: 300 },
    projects: ['Lucky57910/chess-analyzer']
  },
  {
    id: 'cp-50-100-200',
    label: 'CP 50 / 100 / 200',
    kind: 'ladder',
    metric: 'cp',
    cuts: { inaccuracy: 50, mistake: 100, blunder: 200 },
    projects: ['birbh/chess_blunder_detector']
  },
  {
    id: 'cp-50-130-260',
    label: 'CP 50 / 130 / 260',
    kind: 'ladder',
    metric: 'cp',
    cuts: { inaccuracy: 50, mistake: 130, blunder: 260 },
    projects: ['ReidMaxim/ChessReview']
  },
  {
    id: 'cp-25-75-150',
    label: 'CP 25 / 75 / 150',
    kind: 'ladder',
    metric: 'cp',
    cuts: { inaccuracy: 25, mistake: 75, blunder: 150 },
    projects: ['gsingh21-be24/Chess-Ai-python-']
  },
  {
    id: 'w-10-20-30',
    label: 'win% 10 / 20 / 30',
    kind: 'ladder',
    metric: 'win',
    cuts: { inaccuracy: 10, mistake: 20, blunder: 30 },
    projects: [
      'Quentin209/chess-coach',
      'GeorgeGascoine/chess-coach',
      'Nicolaslahri/Chess-Coach',
      'aarizkhan1610-prog/chess-coach',
      'vandyG/blunder-analysis',
      'TrueJacobG/chess-review'
    ]
  },
  {
    id: 'w-5-10-15',
    label: 'win% 5 / 10 / 15',
    kind: 'ladder',
    metric: 'win',
    cuts: { inaccuracy: 5, mistake: 10, blunder: 15 },
    projects: ['omgboom/chesster', 'enzobreisc/lance-a-lance', 'stwe/SharpBlunder']
  },
  {
    id: 'w-2-5-10-20',
    label: 'win% 2 / 5 / 10 / 20 (I>=5, M>=10, B>=20)',
    kind: 'ladder',
    metric: 'win',
    cuts: { inaccuracy: 5, mistake: 10, blunder: 20 },
    projects: ['NeTiFeSi/knightly-review', 'Luka-kp/free-game-review', 'Ali-Baharii/retake', 'KevinSeyranoglu/ChessCoach', 'esmyla/free-chess', 'peptopekto/annes-chess-kit']
  },
  {
    id: 'w-2-10-20',
    label: 'win% 2 / 10 / 20',
    kind: 'ladder',
    metric: 'win',
    cuts: { inaccuracy: 2, mistake: 10, blunder: 20 },
    projects: ['294Ryan/Chessovix']
  },
  {
    id: 'w-1.5-8-16',
    label: 'win points 1.5 / 8 / 16',
    kind: 'ladder',
    metric: 'win',
    cuts: { inaccuracy: 1.5, mistake: 8, blunder: 16 },
    projects: ['cowcatbird/Elo-Pal']
  },
  {
    id: 'miss-10-win',
    label: 'Miss: >= 10 win% after opponent error',
    kind: 'miss',
    metric: 'win',
    cuts: { miss: 10 },
    projects: ['tarekchaalan/local-chess-analyzer', 'Shehroz06/ChessAnalyzer', 'J-grok-bot/movementor', 'rajmaurya0904/open-game-review']
  },
  {
    id: 'miss-5-winning',
    label: 'Miss: >= 5 win% while still winning',
    kind: 'miss5',
    metric: 'win',
    cuts: { miss: 5 },
    projects: ['Michael-1423/chess-coach']
  },
  {
    id: 'miss-65-win',
    label: 'Miss: >= 65% win before, then >= 10 points lost',
    kind: 'miss65',
    metric: 'win',
    cuts: { miss: 10 },
    projects: ['gustavoacoelho/chess-review-selfhosted']
  },
  {
    id: 'blunder-300-cp',
    label: 'Blunder >= 300 cp',
    kind: 'single',
    target: 'blunder',
    metric: 'cp',
    value: 300,
    projects: ['imohib168/chess-coach', 'Losif01/chess-m8']
  },
  {
    id: 'blunder-200-cp',
    label: 'Blunder >= 200 cp',
    kind: 'single',
    target: 'blunder',
    metric: 'cp',
    value: 200,
    projects: ['Coddiwompl3r/Chess_Blunder_Prediction', 'joor0x/chessblunderanki', 'ralegionc/blunder-thermodynamics', 'tanfeiyang/blunder-graveyard']
  },
  {
    id: 'blunder-150-cp',
    label: 'Blunder >= 150 cp',
    kind: 'single',
    target: 'blunder',
    metric: 'cp',
    value: 150,
    projects: ['BjornoWalker/Phalanx', '0x3bs/chess-openings-']
  },
  {
    id: 'blunder-100-cp',
    label: 'Blunder >= 100 cp',
    kind: 'single',
    target: 'blunder',
    metric: 'cp',
    value: 100,
    projects: ['keovoin/KHChess']
  },
  {
    id: 'blunder-20-win',
    label: 'Blunder >= 20 win%',
    kind: 'single',
    target: 'blunder',
    metric: 'win',
    value: 20,
    projects: ['marticasasn/blunder-radar', 'EthanT-young/kibitz-chess', 'TrueJacobG/chess-review']
  },
  {
    id: 'mistake-100-cp',
    label: 'Mistake >= 100 cp',
    kind: 'single',
    target: 'mistake',
    metric: 'cp',
    value: 100,
    projects: ['tanfeiyang/blunder-graveyard']
  },
  {
    id: 'inaccuracy-50-cp',
    label: 'Inaccuracy >= 50 cp',
    kind: 'single',
    target: 'inaccuracy',
    metric: 'cp',
    value: 50,
    projects: ['Dheeraj-Baghel/gochess', 'Lucky57910/chess-analyzer', 'ReidMaxim/ChessReview']
  },
  {
    id: 'mistake-6-win',
    label: 'Mistake >= 6 win%',
    kind: 'single',
    target: 'mistake',
    metric: 'win',
    value: 6,
    projects: ['Tommaiberone/HumanChess']
  },
  {
    id: 'inaccuracy-10-win',
    label: 'Inaccuracy >= 10 win%',
    kind: 'single',
    target: 'inaccuracy',
    metric: 'win',
    value: 10,
    projects: ['vandyG/blunder-analysis', 'Nicolaslahri/Chess-Coach', 'diegoami/pgn-postmortem']
  },
  {
    id: 'mistake-20-win',
    label: 'Mistake >= 20 win%',
    kind: 'single',
    target: 'mistake',
    metric: 'win',
    value: 20,
    projects: ['Quentin209/chess-coach', 'GeorgeGascoine/chess-coach', 'EthanT-young/kibitz-chess']
  }
];

const labelled = plies.filter((r) => r.label);
const labelledErrors = labelled.filter((r) => ERROR.includes(r.label) || r.label === 'miss');
const labelledSeverity = labelled.filter((r) => ERROR.includes(r.label));

const results = [];
for (const rule of RULES) {
  for (const s of samples.values()) s.predicted = { inaccuracy: 0, mistake: 0, blunder: 0, miss: 0 };
  const predict = (() => {
    if (rule.kind === 'ladder') return ladder(rule.cuts, rule.metric);
    if (rule.kind === 'miss') {
      return (row) => {
        if (row.isBook) return null;
        if (row.prevWinLoss !== null && row.prevWinLoss >= 10 && row.winLoss >= rule.cuts.miss) return 'miss';
        return null;
      };
    }
    if (rule.kind === 'miss65') {
      return (row) => {
        if (row.isBook) return null;
        if (row.beforeWin >= 65 && row.winLoss >= rule.cuts.miss) return 'miss';
        return null;
      };
    }
    if (rule.kind === 'miss5') {
      return (row) => {
        if (row.isBook) return null;
        if (row.prevWinLoss !== null && row.prevWinLoss >= 10 && row.beforeWin >= 50 && row.winLoss >= rule.cuts.miss) return 'miss';
        return null;
      };
    }
    return (row) => {
      if (row.isBook) return null;
      const x = rule.metric === 'cp' ? row.cpl : row.winLoss;
      return x >= rule.value ? rule.target : null;
    };
  })();
  for (const row of plies) {
    const p = predict(row);
    row.prediction = p;
    if (p) sample(row).predicted[p] += 1;
  }
  const list = [...samples.values()];
  const perClass = {};
  for (const cls of ['inaccuracy', 'mistake', 'blunder', 'miss']) {
    const actual = list.map((s) => s.stated[cls]);
    const predicted = list.map((s) => s.predicted[cls]);
    perClass[cls] = {
      actual: actual.reduce((a, b) => a + b, 0),
      predicted: predicted.reduce((a, b) => a + b, 0),
      mae: meanAbs(actual, predicted),
      r: pearson(actual, predicted)
    };
  }
  if (rule.kind === 'ladder') {
    const actual = list.map((s) => ERROR.reduce((n, c) => n + s.stated[c], 0));
    const predicted = list.map((s) => ERROR.reduce((n, c) => n + s.predicted[c], 0));
    perClass.errors = {
      actual: actual.reduce((a, b) => a + b, 0),
      predicted: predicted.reduce((a, b) => a + b, 0),
      mae: meanAbs(actual, predicted),
      r: pearson(actual, predicted)
    };
  }
  const isMissRule = rule.kind === 'miss' || rule.kind === 'miss65' || rule.kind === 'miss5';
  const targetClasses = rule.kind === 'ladder' ? ERROR : [isMissRule ? 'miss' : rule.target];
  const targetClass = targetClasses[0];
  let targetHits = 0;
  let targetTotal = 0;
  let severityHits = 0;
  let errorHits = 0;
  let errorTotal = 0;
  let special = 0;
  for (const row of labelled) {
    if (row.isBook) continue;
    if (row.label === targetClass) {
      targetTotal += 1;
      if (row.prediction === targetClass) targetHits += 1;
    }
    if (ERROR.includes(row.label) || row.label === 'miss') {
      errorTotal += 1;
      if (ERROR.includes(row.prediction) || row.prediction === 'miss') errorHits += 1;
    }
    if (ERROR.includes(row.label) && row.prediction === row.label) severityHits += 1;
    if ((row.label === 'great' || row.label === 'brilliant') && ERROR.includes(row.prediction)) special += 1;
  }
  const target = targetClasses[0];
  const named = targetClasses.map((c) => {
    const tc = perClass[c];
    return { class: c, ...tc, factor: tc.actual ? tc.predicted / tc.actual : null };
  });
  results.push({
    id: rule.id,
    label: rule.label,
    kind: rule.kind,
    metric: rule.metric,
    cuts: rule.cuts || null,
    projects: rule.projects,
    perClass,
    labelled: {
      errors: labelledErrors.length,
      targetClass,
      targetHits,
      targetTotal,
      targetRecall: targetTotal ? targetHits / targetTotal : null,
      errorHits,
      errorTotal,
      errorRecall: errorTotal ? errorHits / errorTotal : null,
      severityExact: rule.kind === 'ladder' ? severityHits / labelledSeverity.length : null,
      specialErrors: special,
      specialTotal: labelled.filter((r) => r.label === 'great' || r.label === 'brilliant').length
    },
    target: named
  });
}

// Shape-only Brilliant check: how many plies leave a real sacrifice, and how
// many of them are the 11 Brilliant plies the stat tables state.
const shapeBySample = new Map();
for (const row of plies) {
  if (row.isBook) continue;
  const key = `${row.game}:${row.color}`;
  shapeBySample.set(key, (shapeBySample.get(key) || 0) + (row.shape ? 1 : 0));
}
const shapeActual = [...samples.values()].map((s) => s.stated.brilliant);
const shapePredicted = [...samples.values()].map((s) => shapeBySample.get(s.key) || 0);
const brilliantShape = {
  predicted: shapePredicted.reduce((a, b) => a + b, 0),
  actual: shapeActual.reduce((a, b) => a + b, 0),
  mae: meanAbs(shapeActual, shapePredicted),
  r: pearson(shapeActual, shapePredicted),
  labelledHits: plies.filter((row) => row.label === 'brilliant' && row.shape).length,
  labelledTotal: plies.filter((row) => row.label === 'brilliant').length
};
console.log(`Brilliant shape-only: ${brilliantShape.predicted} predicted vs ${brilliantShape.actual} stated; rank ${brilliantShape.r.toFixed(2)}; labelled ${brilliantShape.labelledHits}/${brilliantShape.labelledTotal}`);

fs.writeFileSync(OUT, JSON.stringify({
  generated: new Date().toISOString(),
  corpus: 'OpenChessCoach/classifier-sync/chesscom-1qschool1',
  engine: 'Stockfish 19 WASM, depth 14, 1 PV',
  games: corpus.games.length,
  playerGames: samples.size,
  labelledPlies: labelled.length,
  limits: 'Count level only: 61 of 314 labelled plies carry a label. Rules are grouped by the thresholds they state; projects that state one cut are scored on that class only.',
  brilliantShape,
  results
}, null, 2) + '\n');

const pad = (s, n) => String(s).padEnd(n);
console.log(`games=${corpus.games.length} player-games=${samples.size} labelled=${labelled.length}`);
  console.log(pad('rule', 50) + pad('I/M/B predicted', 26) + pad('MAE', 7) + pad('r', 6) + pad('target', 8) + 'sev');
for (const r of results) {
  const pred = r.kind === 'ladder'
    ? `I${r.perClass.inaccuracy.predicted}/M${r.perClass.mistake.predicted}/B${r.perClass.blunder.predicted}`
    : `${r.id}: ${r.target[0].predicted}/${r.target[0].actual}`;
  const sev = r.labelled.severityExact === null ? '-' : `${Math.round(r.labelled.severityExact * 44)}/44`;
  console.log(
    pad(r.label, 50) +
    pad(pred, 26) +
    pad((r.perClass.errors ? r.perClass.errors.mae : r.target[0].mae).toFixed(2), 7) +
    pad(((r.perClass.errors ? r.perClass.errors.r : r.target[0].r) || 0).toFixed(2), 6) +
    pad(`${r.labelled.targetHits}/${r.labelled.targetTotal}`, 8) +
    sev
  );
}
console.log(`\nwrote ${OUT}`);
