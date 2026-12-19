// Hard-negative dataset from the 115-game review corpus.
// Each move carries an explicit grade, so "not brilliant" is a LABEL, not an assumption --
// unlike the benchmark, where the file tags only one ply per game.
// Positions are rebuilt from each move's own from/to coordinates (the stored PGN is empty
// and the moves carry no uci field).
import fs from 'node:fs';
import { Chess } from 'chess.js';
import { readCorpus, gameRows } from './lib/research.mjs';
import { bestCapture } from './lib/features.mjs';

const games = [...readCorpus('corpus'), ...readCorpus('corpus2')];
const rows = [];
let replayed = 0, illegal = 0;

for (const { id, data } of games) {
  const moves = data.moves || [];
  if (!moves.length) continue;
  const evalByPly = new Map(gameRows({ id, data }).map((r) => [r.ply, r]));
  const board = new Chess();
  let ok = true;
  for (let i = 0; i < moves.length; i += 1) {
    const m = moves[i];
    const legal = board.moves().length;
    const inCheck = board.isCheck();
    const promotion = /[=]?([QRBN])[+#]?$/.exec(m.san || '')?.[1]?.toLowerCase();
    let played;
    try {
      played = board.move({ from: m.from, to: m.to, ...(promotion ? { promotion } : {}) });
    } catch { ok = false; illegal += 1; break; }
    const capture = bestCapture(board.fen());
    const er = evalByPly.get(i);
    rows.push({
      game: id, ply: i, san: played.san, quality: m.quality,
      legal, inCheck, captured: played.captured || null,
      gift: capture ? capture.gain : 0,
      evalBefore: er ? er.before : null,
      evalAfter: er ? er.after : null,
      mate: er ? er.mate : true
    });
  }
  if (ok) replayed += 1;
}

const labelled = rows.filter((r) => r.quality && !r.mate && Number.isFinite(r.evalBefore) && Number.isFinite(r.evalAfter));
const positives = labelled.filter((r) => r.quality === 'brilliant');
const negatives = labelled.filter((r) => r.quality !== 'brilliant');

const GATES = { giftSize: 2, holdsFloor: -50, maxDrop: 100, fightMin: -200, fightMax: 500 };
const classify = (row) => {
  if (!(row.gift >= 1 || row.captured)) return false;
  if (!(row.legal > 1) || row.inCheck) return false;
  if (!(row.gift >= GATES.giftSize)) return false;
  if (!(row.evalAfter >= GATES.holdsFloor)) return false;
  if (!(row.evalAfter >= row.evalBefore - GATES.maxDrop)) return false;
  return row.evalBefore >= GATES.fightMin && row.evalBefore <= GATES.fightMax;
};
const staticOnly = (row) => row.legal > 1 && !row.inCheck && (row.gift >= 1 || row.captured);

const score = (fn) => {
  let tp = 0, fp = 0, missed = 0, tn = 0;
  for (const row of labelled) {
    const actual = row.quality === 'brilliant';
    const predicted = fn(row);
    if (actual && predicted) tp += 1; else if (!actual && predicted) fp += 1;
    else if (actual && !predicted) missed += 1; else tn += 1;
  }
  const precision = tp + fp ? tp / (tp + fp) : 0;
  const recall = tp + missed ? tp / (tp + missed) : 0;
  return { tp, fp, fn: missed, tn, precision, recall, f1: precision + recall ? (2 * precision * recall) / (precision + recall) : 0 };
};

const hardNegatives = negatives.filter((r) => r.gift >= 1 || r.captured);
const byType = {};
for (const r of hardNegatives) {
  const kind = r.captured && r.gift < 1 ? 'ordinary capture, no gift'
    : r.captured && r.gift >= 1 ? 'capture that gives material back'
    : r.gift >= 2 ? 'quiet move leaving a piece en prise'
    : 'quiet move leaving a pawn en prise';
  byType[kind] ||= { n: 0, flagged: 0, grades: {} };
  byType[kind].n += 1;
  if (classify(r)) byType[kind].flagged += 1;
  byType[kind].grades[r.quality] = (byType[kind].grades[r.quality] || 0) + 1;
}

const report = {
  games: games.length, replayed, illegalDuringReplay: illegal,
  rows: rows.length, labelledMoves: labelled.length,
  brilliants: positives.length, nonBrilliant: negatives.length,
  hardNegatives: hardNegatives.length,
  coverage: { brilliantsThatAreCandidates: positives.filter((r) => r.gift >= 1 || r.captured).length, of: positives.length },
  gateModel: score(classify),
  staticOnly: score(staticOnly),
  hardNegativeTypes: byType,
  flaggedBrilliants: positives.filter(classify).map((r) => ({ game: r.game, ply: r.ply, san: r.san, gift: r.gift, evalBefore: r.evalBefore })),
  missedBrilliants: positives.filter((r) => !classify(r)).map((r) => ({ game: r.game, ply: r.ply, san: r.san, gift: r.gift, evalBefore: r.evalBefore, evalAfter: r.evalAfter }))
};

fs.writeFileSync('negative-mining.json', JSON.stringify(report, null, 2));
console.log('games', report.games, 'replayed', report.replayed, 'illegal', report.illegalDuringReplay, 'rows', report.rows);
console.log('labelled', report.labelledMoves, 'brilliants', report.brilliants, 'hard negatives', report.hardNegatives);
console.log('coverage', JSON.stringify(report.coverage));
console.log('GATE MODEL (labelled):', JSON.stringify(report.gateModel));
console.log('STATIC ONLY (labelled):', JSON.stringify(report.staticOnly));
for (const [k, v] of Object.entries(byType)) console.log('  ', k, v.n, 'flagged', v.flagged, JSON.stringify(v.grades));
console.log('missed brilliants:', JSON.stringify(report.missedBrilliants.slice(0, 10)));
