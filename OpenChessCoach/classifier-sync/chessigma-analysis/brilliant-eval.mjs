// Independent brilliant classifier, evaluated on the public 100-game benchmark.
// Gate model: chosen -> real gift -> accepted -> holds -> fight.
// Features are re-derived from the stored principal variation so material is measured over the
// whole line instead of a truncated prefix.
import fs from 'node:fs';
import { Chess } from 'chess.js';
import { readBenchmark, scoreBinary, hashString, SEED, fmt } from './lib/research.mjs';
import { replayPgn, signedMaterial } from './lib/features.mjs';

const files = fs.readdirSync('bench-features').filter((f) => f.endsWith('.jsonl'));
const rows = files.flatMap((f) => fs.readFileSync(`bench-features/${f}`, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line)));
rows.sort((a, b) => a.game - b.game || a.plyIndex - b.plyIndex);

const bench = readBenchmark();
const pliesByGame = new Map();
const pliesOf = (index) => {
  if (!pliesByGame.has(index)) pliesByGame.set(index, replayPgn(bench[index].pgn).plies);
  return pliesByGame.get(index);
};

// Recompute the material trajectory from the stored PV: does the mover end the line down
// material (a real gift) and does the opponent actually accept?
function enrich(row) {
  if (!row.candidate || row.analysisFailed) return { ...row, netGift: null, maxDip: null, accepted: false, lineDepth: 0 };
  const ply = pliesOf(row.game)[row.plyIndex];
  if (!ply) return { ...row, netGift: null, maxDip: null, accepted: false, lineDepth: 0 };
  const sign = ply.color === 'w' ? 1 : -1;
  const game = new Chess(ply.fenAfter);
  const startMaterial = sign * signedMaterial(ply.fenAfter);
  let min = startMaterial;
  let end = startMaterial;
  let accepted = false;
  let depth = 0;
  for (const uci of row.pv || []) {
    let move;
    try {
      move = game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    } catch { break; }
    if (depth === 0) accepted = Boolean(move.captured);
    const material = sign * signedMaterial(game.fen());
    min = Math.min(min, material);
    end = material;
    depth += 1;
  }
  return {
    ...row,
    netGift: ply.materialBefore - end,   // truly down after the dust settles
    maxDip: startMaterial - min,          // worst momentary dip
    accepted,
    lineDepth: depth
  };
}

const enriched = rows.map(enrich);
const games = [...new Set(enriched.map((r) => r.game))];
const splitOf = new Map(games.map((g) => [g, hashString(`${SEED}:bench:${g}`) % 2]));
const train = enriched.filter((r) => splitOf.get(r.game) === 0);
const valid = enriched.filter((r) => splitOf.get(r.game) === 1);

const DEFAULTS = { giftSize: 2, holdsFloor: -50, maxDrop: 100, fightMin: -200, fightMax: 500 };

function makeClassifier(p) {
  return (row) => {
    if (!row.candidate || row.analysisFailed) return 0;
    if (row.mateScore) return 0;
    if (!(row.legalMoves > 1) || row.inCheck) return 0;          // chosen, not forced
    // "Real gift": the opponent's best reply actually takes material, and the mover is down
    // at least a piece at that moment. Net material is deliberately NOT used: the documented
    // brilliants give material away and win it back later in the same line.
    if (!row.accepted) return 0;
    if (!((row.maxDip ?? 0) >= p.giftSize)) return 0;
    if (!((row.evalAfter ?? -9999) >= p.holdsFloor)) return 0;   // must hold
    if (!((row.evalAfter ?? -9999) >= (row.evalBefore ?? 0) - p.maxDrop)) return 0;
    if (!((row.evalBefore ?? 0) >= p.fightMin && (row.evalBefore ?? 0) <= p.fightMax)) return 0;
    return 1;
  };
}

function evaluate(subset, classify) {
  return scoreBinary(subset.map((r) => ({ actual: r.label === 1, predicted: classify(r) === 1 })));
}

const product = (spec) => Object.keys(spec).reduce((combos, key) => combos.flatMap((c) => spec[key].map((v) => ({ ...c, [key]: v }))), [{}]);

const grid = product({
  giftSize: [1, 1.5, 2, 2.5, 3],
  holdsFloor: [-200, -100, -50, 0, 50, 100],
  maxDrop: [0, 30, 50, 100, 150, 250],
  fightMin: [-400, -200, -100, 0],
  fightMax: [300, 400, 500, 600, 900]
});

// Frontier: for every precision floor, the best achievable recall on train.
function frontier(subset) {
  const points = [];
  for (const floor of [0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95]) {
    let best = null;
    for (const params of grid) {
      const m = evaluate(subset, makeClassifier(params));
      if (m.tp === 0 || m.precision < floor) continue;
      if (!best || m.recall > best.m.recall) best = { params, m };
    }
    points.push({ floor, recall: best?.m.recall ?? null, precision: best?.m.precision ?? null, params: best?.params ?? null });
  }
  return points;
}

const trainFrontier = frontier(train);
// Operating point: highest precision first, then best recall among those within 2 points of it.
const bestPrecision = trainFrontier.reduce((best, p) => (p.precision !== null && (!best || p.precision > best.precision) ? p : best), null);
const chosenPoint = trainFrontier
  .filter((p) => p.precision !== null && bestPrecision && p.precision >= bestPrecision.precision - 0.02)
  .sort((a, b) => b.recall - a.recall)[0] || bestPrecision;

const params = chosenPoint?.params ?? DEFAULTS;
const classify = makeClassifier(params);

const tp = valid.filter((r) => r.label === 1 && classify(r) === 1);
const fn = valid.filter((r) => r.label === 1 && classify(r) !== 1);
const fp = valid.filter((r) => r.label === 0 && classify(r) === 1);
const ordinary = valid.filter((r) => r.label === 0).length;

// Ablations, each at its own best achievable frontier point, to show what each gate is worth.
const ablationGrids = {
  full: grid,
  noHolds: grid.filter((p) => p.holdsFloor === -200 && p.maxDrop === 250),
  noFight: grid.filter((p) => p.fightMin === -400 && p.fightMax === 900),
  pawnGiftsToo: grid.filter((p) => p.giftSize === 1)
};

const ablation = {};
for (const [name, g] of Object.entries(ablationGrids)) {
  let best = null;
  for (const candidate of g) {
    const m = evaluate(train, makeClassifier(candidate));
    if (!best || m.f1 > best.m.f1) best = { params: candidate, m };
  }
  ablation[name] = {
    params: best.params,
    train: best.m,
    validation: evaluate(valid, makeClassifier(best.params))
  };
}

const shapeOf = (row) => {
  if (!row.candidate) return 'no-gift';
  if (row.captureSacrifice) return 'sacrifice-by-capture';
  if (row.movedPieceHanging) return 'hanging-it-on-purpose';
  if (row.indirectGift) return 'indirect-sacrifice';
  return 'other';
};
const byShape = {};
for (const row of valid.filter((r) => r.label === 1)) {
  const shape = shapeOf(row);
  byShape[shape] ||= { n: 0, caught: 0 };
  byShape[shape].n += 1;
  if (classify(row) === 1) byShape[shape].caught += 1;
}

const describe = (row) => ({
  game: row.game,
  ply: row.plyIndex + 1,
  san: row.san,
  color: row.color,
  netGift: row.netGift === null ? null : Number(row.netGift.toFixed(2)),
  maxDip: row.maxDip === null ? null : Number(row.maxDip.toFixed(2)),
  accepted: row.accepted,
  evalBefore: row.evalBefore,
  evalAfter: row.evalAfter,
  evalDrop: row.evalDrop,
  gap1: row.gap1,
  legalMoves: row.legalMoves,
  phase: row.phase,
  shape: shapeOf(row)
});

const report = {
  dataset: {
    gamesAnalysed: games.length,
    entries: bench.length,
    totalPlies: enriched.length,
    candidatePlies: enriched.filter((r) => r.candidate).length,
    positivesTrain: train.filter((r) => r.label === 1).length,
    positivesValidation: valid.filter((r) => r.label === 1).length,
    analysisFailures: enriched.filter((r) => r.analysisFailed).length,
    labelledButNoGift: enriched.filter((r) => r.label === 1 && !r.candidate).length
  },
  chosen: {
    params,
    train: chosenPoint ? { precision: chosenPoint.precision, recall: chosenPoint.recall } : null,
    validation: evaluate(valid, classify),
    overCallsPer1000OrdinaryMoves: ordinary ? (fp.length / ordinary) * 1000 : null
  },
  trainFrontier,
  ablation,
  byShape,
  errors: { falsePositives: fp.map(describe), falseNegatives: fn.map(describe) },
  caught: tp.map(describe)
};

fs.writeFileSync('brilliant-model.json', JSON.stringify(report, null, 2));

console.log('=== dataset ===', report.dataset);
console.log('\n=== precision->recall frontier ON TRAIN ===');
for (const p of trainFrontier) {
  console.log(`  precision >= ${p.floor}: ${p.precision === null ? 'UNREACHABLE' : `P=${fmt(p.precision, 3)} R=${fmt(p.recall, 3)}  ${JSON.stringify(p.params)}`}`);
}
console.log('\n=== chosen operating point ===');
console.log('  params:', JSON.stringify(params));
console.log('  train:', chosenPoint ? `P=${fmt(chosenPoint.precision, 3)} R=${fmt(chosenPoint.recall, 3)}` : 'none reached the floor');
const v = report.chosen.validation;
console.log(`  VALIDATION P=${fmt(v.precision, 3)} R=${fmt(v.recall, 3)} F1=${fmt(v.f1, 3)} tp=${v.tp} fp=${v.fp} fn=${v.fn}`);
console.log(`  over-calls: ${fp.length} / ${ordinary} ordinary moves = ${fmt(report.chosen.overCallsPer1000OrdinaryMoves, 2)} per 1,000 (vendor: 0.7)`);
console.log('\n=== ablations (best F1 on train, scored on validation) ===');
for (const [name, a] of Object.entries(ablation)) {
  console.log(`  ${name.padEnd(9)} train P=${fmt(a.train.precision, 3)} R=${fmt(a.train.recall, 3)} | VALID P=${fmt(a.validation.precision, 3)} R=${fmt(a.validation.recall, 3)} tp=${a.validation.tp} fp=${a.validation.fp}`);
}
console.log('\n=== recall by shape (validation) ===');
for (const [shape, s] of Object.entries(byShape)) console.log(`  ${shape.padEnd(24)} ${s.caught}/${s.n}`);
console.log('\n=== false positives (validation) ===');
for (const row of report.errors.falsePositives.slice(0, 8)) console.log('  ', JSON.stringify(row));
console.log('=== false negatives (validation) ===');
for (const row of report.errors.falseNegatives.slice(0, 12)) console.log('  ', JSON.stringify(row));
