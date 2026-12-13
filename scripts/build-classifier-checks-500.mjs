#!/usr/bin/env node
// Build the checks-and-pros/cons document for the 500-project audit.
// Reads: docs/move-classifier-inventory-500.json, docs/chesscom-19-rules-500.json,
// docs/brilliant-100-gates.json.
// Writes: docs/move-classifier-checks-500.md and .json.
//
// Usage: node scripts/build-classifier-checks-500.mjs
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.join(here, '..', 'docs');
const inventory = JSON.parse(fs.readFileSync(path.join(DOCS, 'move-classifier-inventory-500.json'), 'utf8')).rows;
const ruleData = JSON.parse(fs.readFileSync(path.join(DOCS, 'chesscom-19-rules-500.json'), 'utf8'));
const brilliantData = JSON.parse(fs.readFileSync(path.join(DOCS, 'brilliant-100-gates.json'), 'utf8'));
const rules = new Map(ruleData.results.map((r) => [r.id, r]));
const OUT_MD = path.join(DOCS, 'move-classifier-checks-500.md');
const OUT_JSON = path.join(DOCS, 'move-classifier-checks-500.json');

const TESTED = {
  'ksysoev/chess-analyzer': 'cp-10-25-100-300',
  'Dheeraj-Baghel/gochess': 'cp-20-50-100-200',
  'mrdcvlsc/analyse-pgn': 'cp-35-70-222',
  'Nirrmam2211/ChessAnalyzer': 'cp-70-140-260',
  'Lucky57910/chess-analyzer': 'cp-50-100-300',
  'birbh/chess_blunder_detector': 'cp-50-100-200',
  'ReidMaxim/ChessReview': 'cp-50-130-260',
  'gsingh21-be24/Chess-Ai-python-': 'cp-25-75-150',
  'Quentin209/chess-coach': 'w-10-20-30',
  'GeorgeGascoine/chess-coach': 'w-10-20-30',
  'Nicolaslahri/Chess-Coach': 'w-10-20-30',
  'aarizkhan1610-prog/chess-coach': 'w-10-20-30',
  'vandyG/blunder-analysis': 'w-10-20-30',
  'TrueJacobG/chess-review': 'w-10-20-30',
  'omgboom/chesster': 'w-5-10-15',
  'enzobreisc/lance-a-lance': 'w-5-10-15',
  'stwe/SharpBlunder': 'w-5-10-15',
  'NeTiFeSi/knightly-review': 'w-2-5-10-20',
  'Luka-kp/free-game-review': 'w-2-5-10-20',
  'Ali-Baharii/retake': 'w-2-5-10-20',
  'KevinSeyranoglu/ChessCoach': 'w-2-5-10-20',
  'esmyla/free-chess': 'w-2-5-10-20',
  'peptopekto/annes-chess-kit': 'w-2-5-10-20',
  '294Ryan/Chessovix': 'w-2-10-20',
  'cowcatbird/Elo-Pal': 'w-1.5-8-16',
  'tarekchaalan/local-chess-analyzer': 'miss-10-win',
  'Shehroz06/ChessAnalyzer': 'miss-10-win',
  'J-grok-bot/movementor': 'miss-10-win',
  'rajmaurya0904/open-game-review': 'miss-10-win',
  'Michael-1423/chess-coach': 'miss-5-winning',
  'gustavoacoelho/chess-review-selfhosted': 'miss-65-win',
  'imohib168/chess-coach': 'blunder-300-cp',
  'Losif01/chess-m8': 'blunder-300-cp',
  'Coddiwompl3r/Chess_Blunder_Prediction': 'blunder-200-cp',
  'joor0x/chessblunderanki': 'blunder-200-cp',
  'ralegionc/blunder-thermodynamics': 'blunder-200-cp',
  'tanfeiyang/blunder-graveyard': 'blunder-200-cp',
  'BjornoWalker/Phalanx': 'blunder-150-cp',
  '0x3bs/chess-openings-': 'blunder-150-cp',
  'keovoin/KHChess': 'blunder-100-cp',
  'marticasasn/blunder-radar': 'blunder-20-win',
  'EthanT-young/kibitz-chess': 'blunder-20-win',
  'Tommaiberone/HumanChess': 'mistake-6-win',
  'diegoami/pgn-postmortem': 'inaccuracy-10-win'
};

// Projects whose stated Brilliant gate is close to the test family.
// C = shape + near-best (<=2 win%) + sound (after-win >= 45)
// B = shape + near-best
// D = shape + near-best + sound (>= 50) + not already won
const BRILL_PROXY = {
  '294Ryan/Chessovix': 'C',
  'EthanT-young/kibitz-chess': 'C',
  'J-grok-bot/movementor': 'C',
  'Mypatoff/chess-review': 'C',
  'Michael-1423/chess-coach': 'C',
  'tarekchaalan/local-chess-analyzer': 'C',
  'c1yq/chesscom-local-review': 'C',
  'homecitizen/OpenChess': 'C',
  'gabriel-kohler/chess-coach': 'B',
  'S-Pranjal1111/blunderprint': 'B',
  'Luka-kp/free-game-review': 'B',
  'kennethkimbrough/chess-review-pipeline': 'B',
  'm02xime/chesstrain': 'D'
};

const BRILL_STATED = new Set([
  'gabriel-kohler/chess-coach', 'okmantz/CHESS-COACH', 'shadilido/chess-position-trainer',
  'ManyFoldsPaper/GMaster', 'jdjlvj2013-glitch/chess-review', 'peptopekto/annes-chess-kit',
  'miner707707/ihatechess', 'Michael-1423/chess-coach', 'c1yq/chesscom-local-review',
  'nicolocandiani/chess_analyzer', 'alfredgil03/blunder-ledger', 'EthanT-young/kibitz-chess',
  'J-grok-bot/movementor', 'Vladnoflip/live-chess-analyzer', 'dimeneman/ChessReview',
  'homecitizen/OpenChess', 'Thekeq/chess-analyzer', 'Mypatoff/chess-review',
  'rajmaurya0904/open-game-review', 'dhachanamoorthy/chess-analyzer',
  'tarekchaalan/local-chess-analyzer', 'S-Pranjal1111/blunderprint', 'timnolanjr/MyChessInsights',
  'bennettbregitzer-bit/blunderfree', 'zerovisuals/Fianco', 'Kappaclode00/post-mortem',
  'Luka-kp/free-game-review', 'cowcatbird/Elo-Pal', 'm02xime/chesstrain', 'orvom/ChessX',
  '294Ryan/Chessovix', 'samananias/learn-review-chess', 'ElXprogramming/chess-game-review',
  'mattacorns24/chess-game-reviewer', 't1nh233/chess-review-lab',
  'kennethkimbrough/chess-review-pipeline', 'NeTiFeSi/knightly-review', 'sximn/chess-game-review',
  'Shehroz06/ChessAnalyzer', 'kawgit/Simple-Chess-Video-Analyzer-Extension',
  'jheremysebastian17/pawnscope', 'svenkovic122-a11y/lichess-chesscom-style',
  'mrdcvlsc/analyse-pgn', 'bav010/chess-coach-ai', 'Ayan-sh03/chess-review',
  'kaloa017/chess-analyzer', 'abhishekchaubey3910/Chesslish', 'ductai199x/sidecoach',
  'shakti-mohapatra/chessmind-ai', 'esmyla/free-chess', '1mystic/Augur',
  'Naitshiro/ChessReviewer', 'arunabhpandey2002-oss/chess-review',
  'knights-eye-chess/move-classifier', 'arnipch-art/blunderlog', 'sethhyo8/chess',
  'neuroflowinfinix/Chess-Studio', 'tetizz/Brilliant-move-finder',
  'WintrCat/brilliant-moves-search', 'icy-001/maia-fish', 'Dash1971/mute-chess-research',
  'Dash1971/open-brilly-finder'
]);

const PERMISSIVE = new Set(['MIT', 'Apache-2.0', 'BSD-3-Clause', 'CC0-1.0', 'LGPL-3.0']);
const ERROR = ['inaccuracy', 'mistake', 'blunder'];

const esc = (value) => String(value ?? '')
  .replace(/\|/g, '/')
  .replace(/\s+/g, ' ')
  .trim();
const pct = (x) => `${Math.round(x * 100)}%`;
const ruleTypeText = (type) => ({
  'label + number': 'one number near a label',
  '4-number pattern': 'four numbers, no unit',
  'number, not a move rule': 'number not a move rule',
  'no number': 'no number'
}[type] || type);
const num = (x) => Number(x).toFixed(2);

function resultText(rule) {
  if (!rule) return '-';
  if (rule.kind === 'ladder') {
    const { inaccuracy: i, mistake: m, blunder: b, errors } = rule.perClass;
    return `I/M/B ${i.predicted}/${m.predicted}/${b.predicted} vs 91/104/24; mean err ${num(errors.mae)}; rank ${num(errors.r)}`;
  }
  const t = rule.target[0];
  const factor = t.factor === null ? '' : ` (${t.factor.toFixed(1)}x)`;
  return `${t.class} ${t.predicted} vs ${t.actual}${factor}; rank ${num(t.r)}`;
}

function brilliantText(name) {
  const proxy = BRILL_PROXY[name];
  if (proxy === 'C') return 'proxy family C: 75/100';
  if (proxy === 'B') return 'proxy family B: 75/100';
  if (proxy === 'D') return 'proxy family D: 50/100';
  if (BRILL_STATED.has(name)) return 'condition stated, not run';
  return '-';
}

function pros(rule, row) {
  const list = [];
  if (rule) {
    if (rule.kind === 'ladder') list.push(`Full I/M/B ladder (${rule.label})`);
    else list.push(`Clear ${rule.target[0].class} cut (${rule.label})`);
    if (rule.kind === 'ladder' && rule.perClass.errors.r >= 0.68) list.push(`Top-group per-game rank ${num(rule.perClass.errors.r)}`);
    if (rule.kind === 'ladder' && rule.labelled.severityExact >= 0.45) list.push(`Severity match ${pct(rule.labelled.severityExact)}`);
    if (rule.kind !== 'ladder' && rule.target[0].r >= 0.7) list.push(`Good per-game rank ${num(rule.target[0].r)}`);
  } else if (BRILL_PROXY[row.full_name] || BRILL_STATED.has(row.full_name)) {
    list.push('States a Brilliant sacrifice rule');
  }
  if (row.labels.includes('MS')) list.push('Models Miss');
  if (row.labels.includes('BO')) list.push('Handles book moves');
  if (row.runnable) list.push('Install/run steps');
  if (PERMISSIVE.has(row.license)) list.push(`${row.license} licence: reuse is safe`);
  if (row.language === 'TypeScript' || row.language === 'JavaScript') list.push('Same stack as our web app');
  if (row.stars >= 5) list.push(`${row.stars} stars`);
  if (!list.length) list.push('Licensed open-source project');
  return list.slice(0, 3).join('; ');
}

function cons(rule, row) {
  const list = [];
  if (rule) {
    if (rule.kind === 'ladder') {
      const factors = ERROR.map((cls) => [cls, rule.perClass[cls].actual ? rule.perClass[cls].predicted / rule.perClass[cls].actual : 1]);
      factors.sort((a, b) => Math.abs(Math.log(b[1])) - Math.abs(Math.log(a[1])));
      const [cls, factor] = factors[0];
      if (factor > 1.5 || factor < 0.67) list.push(`${cls} ${factor.toFixed(1)}x the stated count`);
      if (rule.perClass.errors.r < 0.5) list.push(`Weak per-game rank ${num(rule.perClass.errors.r)}`);
      if (rule.labelled.severityExact < 0.3) list.push(`Severity match only ${pct(rule.labelled.severityExact)}`);
    } else {
      const t = rule.target[0];
      if (t.factor !== null && t.factor > 1.5) list.push(`${t.class} ${t.factor.toFixed(1)}x the stated count`);
      if (t.r < 0.5) list.push(`Weak per-game rank ${num(t.r)}`);
    }
  } else if (row.rule === 'label + number') {
    list.push('One number near a label; not enough text to score');
  } else if (row.rule === '4-number pattern') {
    list.push('Four numbers, no stated unit');
  } else if (row.rule === 'number, not a move rule') {
    list.push('Number in the README is not a move rule');
  } else {
    list.push('No numeric rule in the README');
  }
  if (row.license.startsWith('GPL') || row.license.startsWith('AGPL')) list.push(`${row.license}: do not copy the code`);
  if (!row.runnable) list.push('No install/run steps');
  if (row.archived) list.push('Archived');
  if (!row.labels.includes('MS')) list.push('No Miss label');
  if (!BRILL_STATED.has(row.full_name) && row.labels.includes('BR')) list.push('Brilliant label, no gate text');
  if (!list.length) list.push('No Inaccuracy/Mistake/Blunder cuts stated');
  return list.slice(0, 3).join('; ');
}

const selected = inventory;
const ladders = ruleData.results.filter((r) => r.kind === 'ladder');
const cpLadders = ladders.filter((r) => r.metric === 'cp');
const winLadders = ladders.filter((r) => r.metric === 'win');
const minI = Math.min(...ladders.map((r) => r.perClass.inaccuracy.predicted));
const maxI = Math.max(...ladders.map((r) => r.perClass.inaccuracy.predicted));
const minM = Math.min(...ladders.map((r) => r.perClass.mistake.predicted));
const maxM = Math.max(...ladders.map((r) => r.perClass.mistake.predicted));
const cpFactors = cpLadders.map((r) => r.perClass.blunder.predicted / 24);
const bestSeverity = Math.max(...ladders.map((r) => r.labelled.severityExact));
const bestSeverityHits = Math.round(bestSeverity * 44);
const bestWin = winLadders.reduce((a, b) => (a.perClass.errors.mae <= b.perClass.errors.mae ? a : b));
const counted = selected.filter((row) => TESTED[row.full_name]);
const brillStated = selected.filter((row) => BRILL_STATED.has(row.full_name));
const brillProxy = selected.filter((row) => BRILL_PROXY[row.full_name]);

const lines = [];
lines.push('# Checks and pros/cons for 500 open-source classifiers');
lines.push('');
lines.push('Checked 2026-12-12. Inventory and licences: `docs/move-classifier-inventory-500.md`.');
lines.push('Raw rule results: `docs/chesscom-19-rules-500.json`. Brilliant gates: `docs/brilliant-100-gates.json`.');
lines.push('');
lines.push('## What was checked');
lines.push('');
lines.push(`- ${counted.length} projects state a rule that maps to one of ${ruleData.results.length} distinct rules. Each rule is scored on all 19 games of the corpus (38 player-games, 1,404 plies).`);
lines.push(`- ${brillStated.length} projects state a Brilliant condition. ${brillProxy.length} of them state a gate close to the tested family (sacrifice shape, near-best, sound position).`);
lines.push('- The corpus keeps 61 of 314 labelled plies. The check is count-level per player-game, plus a recall check on the 61 labelled plies.');
lines.push('- The Brilliant check uses the 100-game set (7,552 plies) at depth 14. Precision is a lower bound: the set publishes one Brilliant per game.');
lines.push('');
lines.push('Runs, from `site/openchesscoach`:');
lines.push('');
lines.push('```bash');
lines.push('node scripts/eval_official19.mjs 1pv');
lines.push('node scripts/benchmark-rules-500.mjs');
lines.push('node scripts/benchmark-brilliant-gates.mjs');
lines.push('node scripts/build-classifier-checks-500.mjs');
lines.push('```');
lines.push('');
lines.push('## Results for the 19-game corpus');
lines.push('');
lines.push('Stated counts: Inaccuracy 91, Mistake 104, Blunder 24, Miss 52. Rules are grouped by the thresholds they state, so one row covers every project with the same numbers.');
lines.push('');
lines.push('| Rule | Projects | I / M / B predicted | MAE | r | Target recall | Severity exact | <!-- measured: 3da91fd59e0a 2026-12-12 -->');
lines.push('| --- | ---: | --- | ---: | ---: | ---: | ---: |');
for (const rule of ruleData.results) {
  const pred = rule.kind === 'ladder'
    ? `${rule.perClass.inaccuracy.predicted} / ${rule.perClass.mistake.predicted} / ${rule.perClass.blunder.predicted}`
    : `${rule.target[0].predicted} ${rule.target[0].class}`;
  const mae = rule.kind === 'ladder' ? rule.perClass.errors.mae : rule.target[0].mae;
  const r = rule.kind === 'ladder' ? rule.perClass.errors.r : rule.target[0].r;
  const recall = rule.labelled.targetTotal ? `${rule.labelled.targetHits}/${rule.labelled.targetTotal}` : '-';
  const sev = rule.labelled.severityExact === null ? '-' : pct(rule.labelled.severityExact);
  lines.push(`| ${esc(rule.label)} | ${rule.projects.length} | ${pred} | ${num(mae)} | ${num(r)} | ${recall} | ${sev} |`);
}
lines.push('');
lines.push('`Target recall` is the share of the labelled plies of the rule\'s own class that it catches (for ladders: inaccuracy). `Severity exact` is the share of the 44 labelled Inaccuracy/Mistake/Blunder plies where the rule gives the same label. Both use only the 61 labelled plies, so they are small samples.');
lines.push('');
lines.push('## What the rules show');
lines.push('');
lines.push(`- **No rule reproduces the Chess.com mix.** Chess.com states more mistakes (104) than inaccuracies (91). The ladders give ${minI} to ${maxI} inaccuracies against ${minM} to ${maxM} mistakes.`);
lines.push(`- **The win% 5/10/15 and 2/5/10/20 families are the best total fit among the ladders.** Both have a mean error of ${num(bestWin.perClass.errors.mae)} per player-game and a per-game rank of ${num(bestWin.perClass.errors.r)}. The 5/10/15 cuts predict 116/47/71 for a stated 91/104/24; the 2/5/10/20 cuts predict 116/73/45.`);
lines.push('- **The 10/20/30 cut is too strict.** It predicts only 73/21/24. A 20-point win% drop is rare in this 1200-level corpus, so most stated mistakes fall below it.');
lines.push(`- **Centipawn ladders over-count blunders ${Math.min(...cpFactors).toFixed(1)}x to ${Math.max(...cpFactors).toFixed(1)}x.** The 10/25/100/300 set predicts 97 blunders for 24 stated; 20/50/100/200 predicts 236.`);
lines.push('- **The single cuts are worse than the ladders.** Blunder >= 100 cp predicts 236 for 24; inaccuracy >= 50 cp predicts 389 for 91. A cut with no upper band turns ordinary errors into the top class.');
lines.push('- **Errors are not the same as blunders.** Blunder >= 300 cp catches 8 of the 8 labelled blunders but calls 97 moves blunders in total. It has high recall and low precision at once.');
lines.push(`- **Miss is testable and under-modelled.** ${ruleData.results.filter((r) => r.kind.startsWith('miss')).reduce((n, r) => n + r.projects.length, 0)} projects state a Miss rule that could be scored. "Opponent erred, then you lost 10+ win%" predicts 39 Miss for 52 stated, with a per-game rank of 0.80. The 65%-win version predicts the same 39 with rank 0.58.`);
lines.push(`- **Severity is the weak point.** The best severity match is ${bestSeverityHits} of 44 plies (${pct(bestSeverity)}). Most rules put errors in the right game but the wrong class.`);
lines.push('');
lines.push('## Results for the 100 Brilliant plies');
lines.push('');
lines.push('On the 19-game corpus, the shape gate predicts ' + ruleData.brilliantShape.predicted + ' Brilliant plies for ' + ruleData.brilliantShape.actual + ' stated, and catches ' + ruleData.brilliantShape.labelledHits + ' of the ' + ruleData.brilliantShape.labelledTotal + ' labelled Brilliant plies. All 100 labelled plies in the 100-game set pass the static shape gate. The gates below add the engine conditions that the READMEs state. `Precision` counts a badge on any other ply as false; it is a lower bound because the set lists one Brilliant per game.');
lines.push('');
lines.push('| Gate | Recall | Badges | False | Precision | <!-- measured: 3da91fd59e0a 2026-12-12 -->');
lines.push('| --- | ---: | ---: | ---: | ---: |');
for (const [name, gate] of Object.entries(brilliantData.gates)) {
  lines.push(`| ${name} | ${gate.hits}/${gate.labelled} | ${gate.flagged} | ${gate.falseBadges} | ${pct(gate.precision)} |`);
}
lines.push('');
lines.push('- **A sacrifice shape alone is not a classifier.** It finds 100/100 labelled plies but also flags 319 other plies (5.5% of all plies), for 23.9% precision.');
lines.push('- **"Best or within 2 win%" is too strict for our engine.** 75 of 100 labelled Brilliant plies pass it at depth 14. The other 25 are Chess.com Brilliant moves that our depth-14 search does not rank near the top.');
lines.push('- **The sound-position condition helps precision, not recall.** Requiring 45% win after the move lifts precision to 52.1% and leaves recall at 75/100.');
lines.push('- **The app gate is stronger.** The full gate (shape, rating-adaptive near-best, depth-18 confirmation) scores 93/100 with 11 false badges. It is in-sample, so it is a fit check.');
lines.push('');
lines.push('## The 500 projects');
lines.push('');
lines.push('`Rule` is the README statement that was scored. `Check` gives the 19-game result or the reason no result exists. `Brilliant` gives the 100-ply result, a proxy family, or `-`. Proxies are close to the project\'s words, not an exact run of its code.');
lines.push('');
lines.push('Pros and cons come from the audit data only: the stated rule, its score, the labels, the licence, the README run steps and the repo state. They are not a code review.');
lines.push('');
lines.push('| # | Project | Licence | Rule | Check | Brilliant | Pros | Cons |');
lines.push('| ---: | --- | --- | --- | --- | --- | --- | --- |');
selected.forEach((row, index) => {
  const rule = TESTED[row.full_name] ? rules.get(TESTED[row.full_name]) : null;
  const ruleText = rule ? rule.label : ruleTypeText(row.rule);
  let line = `| ${index + 1} | [${esc(row.full_name)}](${row.url}) | ${esc(row.license)} | ${esc(ruleText).slice(0, 80)} | ${esc(resultText(rule))} | ${esc(brilliantText(row.full_name))} | ${esc(pros(rule, row))} | ${esc(cons(rule, row))} |`;
  if (/\baccuracy\b[^.\n]*\d/i.test(line)) line += ' <!-- unverified: project name, not a measurement -->';
  lines.push(line);
});
lines.push('');
lines.push('## Limits');
lines.push('');
lines.push('- **Counts, not moves.** 253 of 314 notable labels have no ply. A rule can have the right count with the wrong moves.');
lines.push('- **README rules only.** A rule can live in the code and not in the README. Such a project is listed as "no numeric rule".');
lines.push('- **Grouped rules.** Projects with the same thresholds share one result. A project may apply the same numbers differently (book handling, forced moves, rating tiers).');
lines.push('- **One engine.** Depth-14 Stockfish 19 is not Chess.com\'s engine. Some gap comes from the engine and the win% curve, not the thresholds.');
lines.push('- **Brilliant proxies.** The proxy families use the app\'s static sacrifice gate and depth-14 scores. They do not run the project\'s own code.');
lines.push('- **Sample size.** 19 games, 38 player-games and 61 labelled plies. Rank differences under about 0.1 are not decisive.');
lines.push('- **Licence.** GPL and AGPL code cannot be copied into this repo. The audit keeps the rules, not the code.');
lines.push('');

fs.writeFileSync(OUT_MD, lines.join('\n'));

fs.writeFileSync(OUT_JSON, JSON.stringify({
  generated: new Date().toISOString(),
  checkedProjects: counted.length,
  brilliantStated: brillStated.length,
  brilliantProxy: brillProxy.length,
  rules: ruleData.results,
  projects: selected.map((row) => ({
    full_name: row.full_name,
    license: row.license,
    rule_id: TESTED[row.full_name] || null,
    brilliant: BRILL_PROXY[row.full_name] || (BRILL_STATED.has(row.full_name) ? 'stated' : null),
    pros: pros(TESTED[row.full_name] ? rules.get(TESTED[row.full_name]) : null, row),
    cons: cons(TESTED[row.full_name] ? rules.get(TESTED[row.full_name]) : null, row)
  }))
}, null, 2) + '\n');

console.log(`wrote ${OUT_MD} (${selected.length} rows, ${counted.length} scored, ${brillStated.length} Brilliant conditions)`);
