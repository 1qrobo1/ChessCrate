// Independent validation of the win%-loss grading ladder.
// Train on corpus/ (52 games), validate on corpus2/ (63 disjoint games), report both.
import fs from 'node:fs';
import { loadReviewDataset, winPct, confusion, hashString, SEED, fmt } from './lib/research.mjs';

const GRADES = ['excellent', 'good', 'inaccuracy', 'mistake', 'blunder'];
const OUT = {};

const ds = loadReviewDataset(['corpus', 'corpus2']);
const rows = ds.rows.filter((r) => GRADES.includes(r.quality) && !r.mate);
const train = rows.filter((r) => r.source === 'corpus');
const valid = rows.filter((r) => r.source === 'corpus2');

const grade = (wl, cuts) => (wl < cuts[0] ? 'excellent' : wl < cuts[1] ? 'good' : wl < cuts[2] ? 'inaccuracy' : wl < cuts[3] ? 'mistake' : 'blunder');

function wlWith(row, c) {
  return Math.max(0, winPct(row.before, c) - winPct(row.after, c));
}

function agreement(subset, cuts, c) {
  let ok = 0;
  for (const row of subset) if (grade(wlWith(row, c), cuts) === row.quality) ok += 1;
  return { ok, n: subset.length, rate: ok / subset.length };
}

function fitCuts(subset, c) {
  let cuts = [2, 5, 10, 20];
  let bestScore = -1;
  for (let pass = 0; pass < 6; pass += 1) {
    for (let index = 0; index < 4; index += 1) {
      let localBest = cuts[index];
      for (let value = 0.25; value <= 45; value += 0.25) {
        const candidate = [...cuts];
        candidate[index] = value;
        if (candidate.some((v, i) => i > 0 && v <= candidate[i - 1])) continue;
        const score = agreement(subset, candidate, c).ok;
        if (score > bestScore) { bestScore = score; cuts = candidate; localBest = value; }
      }
      void localBest;
    }
  }
  return { cuts, ok: bestScore };
}

function fitCoefficient(subset, cuts) {
  let best = { c: 0.00368208, ok: -1 };
  for (let c = 0.0015; c <= 0.0095; c += 0.00005) {
    const score = agreement(subset, cuts, c).ok;
    if (score > best.ok) best = { c, ok: score };
  }
  return best;
}

// ---- candidate models, all fitted on TRAIN only -------------------------------------
const candidates = {};

candidates.roundLichess = { cuts: [2, 5, 10, 20], c: 0.00368208, fittedOn: 'none (published prior)' };
candidates.roundFittedCoefficient = (() => {
  const f = fitCoefficient(train, [2, 5, 10, 20]);
  return { cuts: [2, 5, 10, 20], c: f.c, fittedOn: 'train: coefficient only' };
})();
candidates.fittedCuts = (() => {
  const f = fitCuts(train, 0.00368208);
  return { cuts: f.cuts, c: 0.00368208, fittedOn: 'train: cuts only' };
})();
candidates.joint = (() => {
  let cuts = [2.25, 5.75, 11.75, 23];
  let c = 0.00368208;
  let best = -1;
  for (let pass = 0; pass < 3; pass += 1) {
    const f = fitCuts(train, c);
    cuts = f.cuts;
    const g = fitCoefficient(train, cuts);
    c = g.c;
    best = g.ok;
  }
  return { cuts, c, fittedOn: 'train: cuts + coefficient (alternating)', trainOk: best };
})();

for (const [name, model] of Object.entries(candidates)) {
  OUT[name] = {
    cuts: model.cuts.map((v) => Number(v.toFixed(2))),
    coefficient: Number(model.c.toFixed(5)),
    fittedOn: model.fittedOn,
    train: agreement(train, model.cuts, model.c),
    validation: agreement(valid, model.cuts, model.c),
    combined: agreement(rows, model.cuts, model.c)
  };
}

// ---- context sensitivity: does the optimal cut move with position context? ----------
function contextFit(label, filter) {
  const subset = train.filter(filter);
  if (subset.length < 120) return { label, n: subset.length, skipped: true };
  const c = 0.00368208;
  const f = fitCuts(subset, c);
  const base = agreement(subset, [2, 5, 10, 20], c);
  const validSubset = valid.filter(filter);
  const fitted = agreement(validSubset, f.cuts, c);
  const round = agreement(validSubset, [2, 5, 10, 20], c);
  return {
    label,
    n: subset.length,
    nValidation: validSubset.length,
    fittedCuts: f.cuts,
    trainGain: (f.ok - base.ok) / subset.length,
    validationFitted: fitted.rate,
    validationRound: round.rate,
    heldOutGain: fitted.rate - round.rate
  };
}

const phase = (row) => (row.ply < 24 ? 'opening24' : row.ply < 60 ? 'middlegame' : 'endgame');
OUT.contextSensitivity = [
  contextFit('all', () => true),
  contextFit('white to move', (r) => r.color === 'w'),
  contextFit('black to move', (r) => r.color === 'b'),
  contextFit('early plies (<24)', (r) => phase(r) === 'opening24'),
  contextFit('middlegame plies', (r) => phase(r) === 'middlegame'),
  contextFit('late plies (>=60)', (r) => phase(r) === 'endgame'),
  contextFit('winning before (>+300)', (r) => r.before > 300),
  contextFit('losing before (<-300)', (r) => r.before < -300),
  contextFit('balanced before (|x|<=100)', (r) => Math.abs(r.before) <= 100),
  contextFit('capture', (r) => r.san.includes('x')),
  contextFit('quiet move', (r) => !r.san.includes('x')),
  contextFit('small cp loss (<=150)', (r) => r.moverCpLoss <= 150),
  contextFit('large cp loss (>250)', (r) => r.moverCpLoss > 250)
];

// ---- does a strength-scaled boundary beat fixed cuts out of sample? -----------------
// Hypothesis: the grader tolerates more loss when the position is already decided.
const bands = [
  { name: 'balanced', test: (r) => Math.abs(r.beforeWhite) <= 100 },
  { name: 'clear', test: (r) => Math.abs(r.beforeWhite) > 100 && Math.abs(r.beforeWhite) <= 400 },
  { name: 'decisive', test: (r) => Math.abs(r.beforeWhite) > 400 }
];
const scaled = bands.map((band) => {
  const trainBand = train.filter(band.test);
  const validBand = valid.filter(band.test);
  const f = trainBand.length >= 100 ? fitCuts(trainBand, 0.00368208) : null;
  return {
    band: band.name,
    trainN: trainBand.length,
    validationN: validBand.length,
    fittedCuts: f ? f.cuts : null,
    validationRound: validBand.length ? agreement(validBand, [2, 5, 10, 20], 0.00368208).rate : null,
    validationFitted: f && validBand.length ? agreement(validBand, f.cuts, 0.00368208).rate : null
  };
});
OUT.strengthScaled = scaled;

// ---- bootstrap CI on validation agreement (game-level resampling) -------------------
function bootstrap(model, reps = 2000) {
  const games = [...new Set(valid.map((r) => r.game))];
  const byGame = new Map(games.map((g) => [g, valid.filter((r) => r.game === g)]));
  const rates = [];
  let state = SEED;
  const rand = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  for (let i = 0; i < reps; i += 1) {
    let ok = 0, n = 0;
    for (let j = 0; j < games.length; j += 1) {
      const pick = games[Math.floor(rand() * games.length)];
      for (const row of byGame.get(pick)) { n += 1; if (grade(wlWith(row, model.c), model.cuts) === row.quality) ok += 1; }
    }
    rates.push(ok / n);
  }
  rates.sort((a, b) => a - b);
  return { lo: rates[Math.floor(reps * 0.025)], hi: rates[Math.floor(reps * 0.975)] };
}

for (const [name, model] of Object.entries(candidates)) {
  OUT[name].validationCi = bootstrap(model);
}

// ---- confusion matrices for the two headline models on validation -------------------
function matrix(model) {
  return confusion(valid.map((r) => ({ actual: r.quality, predicted: grade(wlWith(r, model.c), model.cuts) })), GRADES);
}
OUT.confusionValidation = {
  roundLichess: matrix(candidates.roundLichess),
  joint: matrix(candidates.joint),
  fittedCuts: matrix(candidates.fittedCuts)
};

// ---- quality of the win% scale itself: monotonicity of observed grades --------------
OUT.separation = GRADES.map((g) => {
  const subset = rows.filter((r) => r.quality === g);
  const wl = subset.map((r) => r.winLoss).sort((a, b) => a - b);
  const q = (p) => wl[Math.min(wl.length - 1, Math.floor(wl.length * p))];
  return { grade: g, n: wl.length, p05: q(0.05), p50: q(0.5), p95: q(0.95), max: wl[wl.length - 1] };
});

// ---- overlap report: prove train/validation games are disjoint ----------------------
OUT.split = {
  trainGames: new Set(train.map((r) => r.game)).size,
  validationGames: new Set(valid.map((r) => r.game)).size,
  overlap: [...new Set(train.map((r) => r.game))].filter((g) => new Set(valid.map((r) => r.game)).has(g)).length,
  trainRows: train.length,
  validationRows: valid.length,
  duplicatesDroppedInLoad: ds.duplicates
};

fs.writeFileSync('threshold-validation.json', JSON.stringify(OUT, null, 2));

console.log('=== split ===');
console.log(OUT.split);
console.log('\n=== candidate ladders (agreement) ===');
for (const [name, m] of Object.entries(candidates)) {
  const r = OUT[name];
  console.log(`${name.padEnd(24)} cuts=[${r.cuts.join(', ')}] c=${r.coefficient}  train ${(100 * r.train.rate).toFixed(1)}%  VALID ${(100 * r.validation.rate).toFixed(1)}%  [${(100 * r.validationCi.lo).toFixed(1)}-${(100 * r.validationCi.hi).toFixed(1)}]  combined ${(100 * r.combined.rate).toFixed(1)}%`);
}
console.log('\n=== observed win%-loss separation (both corpora) ===');
for (const s of OUT.separation) console.log(`  ${s.grade.padEnd(11)} n=${String(s.n).padStart(4)} p05=${fmt(s.p05)} p50=${fmt(s.p50)} p95=${fmt(s.p95)} max=${fmt(s.max)}`);
console.log('\n=== context sensitivity (train-fit cuts -> held-out) ===');
for (const c of OUT.contextSensitivity) {
  if (c.skipped) { console.log(`  ${c.label.padEnd(24)} n=${c.n} SKIPPED (too small)`); continue; }
  console.log(`  ${c.label.padEnd(24)} n=${String(c.n).padStart(4)} cuts=[${c.fittedCuts.map((v) => v.toFixed(2)).join(',')}] validFitted=${(100 * c.validationFitted).toFixed(1)}% validRound=${(100 * c.validationRound).toFixed(1)}% heldOutGain=${(100 * c.heldOutGain).toFixed(1)}pt`);
}
console.log('\n=== strength-scaled boundaries ===');
for (const s of OUT.strengthScaled) console.log(`  ${s.band.padEnd(10)} cuts=${s.fittedCuts ? s.fittedCuts.map((v) => v.toFixed(2)).join(',') : '-'} validRound=${s.validationRound ? (100 * s.validationRound).toFixed(1) + '%' : '-'} validFitted=${s.validationFitted ? (100 * s.validationFitted).toFixed(1) + '%' : '-'}`);
console.log('\n=== confusion on validation, round 2/5/10/20 @ lichess c ===');
console.table(OUT.confusionValidation.roundLichess);
console.log('\n=== confusion on validation, jointly fitted ===');
console.table(OUT.confusionValidation.joint);
