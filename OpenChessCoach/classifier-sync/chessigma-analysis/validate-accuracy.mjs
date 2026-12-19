// Out-of-sample test of the accuracy model: fit on corpus/ (52 games), predict corpus2/ (56 sides).
import fs from 'node:fs';
import { loadReviewDataset, regressionMetrics, leastSquares, fmt } from './lib/research.mjs';

const ds = loadReviewDataset(['corpus', 'corpus2']);

const normalizeOutcome = (value) => {
  const text = String(value || '').toLowerCase();
  if (text.includes('win')) return 'win';
  if (text.includes('loss') || text.includes('lose')) return 'loss';
  if (!text) return null;
  return 'draw';
};

function sideRows(source) {
  const out = [];
  for (const game of ds.games.filter((g) => g.source === source)) {
    const rows = ds.rows.filter((r) => r.game === game.id && !r.mate);
    for (const [color, precision] of [['w', game.data.whitePrecision], ['b', game.data.blackPrecision]]) {
      const moves = rows.filter((r) => r.color === color);
      if (moves.length < 5 || !Number.isFinite(precision)) continue;
      const wl = moves.map((r) => r.winLoss);
      const noBook = moves.filter((r) => r.quality !== 'theoretical');
      const mean = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0);
      out.push({
        game: game.id,
        color,
        precision,
        wl,
        mean: mean(wl),
        sd: Math.sqrt(mean(wl.map((v) => (v - mean(wl)) ** 2))),
        max: Math.max(...wl),
        meanNoBook: mean(noBook.map((r) => r.winLoss)),
        plies: moves.length,
        pliesTotal: rows.length,
        outcome: normalizeOutcome(color === 'w' ? game.data.game?.white_result : game.data.game?.black_result),
        timeClass: game.data.game?.time_class ?? null
      });
    }
  }
  return out;
}

const train = sideRows('corpus');
const valid = sideRows('corpus2');

const fitLinear = (rows, terms) => {
  const params = leastSquares(rows.map((r) => ({ ...r, y: r.precision })), terms.map((t) => t.fn));
  return { params, predict: (row) => terms.reduce((sum, t, i) => sum + params[i] * t.fn(row), 0) };
};

const models = {};
models.linearMeanLoss = fitLinear(train, [{ fn: () => 1 }, { fn: (r) => r.mean }]);
models.sdAugmented = fitLinear(train, [{ fn: () => 1 }, { fn: (r) => r.mean }, { fn: (r) => r.sd }]);
models.maxAugmented = fitLinear(train, [{ fn: () => 1 }, { fn: (r) => r.mean }, { fn: (r) => r.max }]);
models.excludingBook = fitLinear(train, [{ fn: () => 1 }, { fn: (r) => r.meanNoBook }]);

// per-move exponential curve, averaged per player: feature_k = mean(100*exp(-k*wl))
models.meanOfPerMoveExp = (() => {
  let best = null;
  for (let k = 0.02; k <= 0.4; k += 0.005) {
    const feature = (row) => row.wl.reduce((s, v) => s + 100 * Math.exp(-k * v), 0) / row.wl.length;
    const fit = fitLinear(train.map((row) => ({ ...row, y: row.precision })), [{ fn: () => 1 }, { fn: feature }]);
    const err = train.reduce((s, r) => s + (fit.predict(r) - r.precision) ** 2, 0);
    if (!best || err < best.err) best = { k, err, fit };
  }
  return { ...best.fit, k: best.k };
})();

// pure per-move curve with no intercept correction (single parameter)
models.perMoveCurveOnly = (() => {
  let best = null;
  for (let k = 0.005; k <= 0.5; k += 0.0025) {
    const err = train.reduce((s, r) => s + (100 * Math.exp(-k * r.mean) - r.precision) ** 2, 0);
    if (!best || err < best.err) best = { k, err };
  }
  return { predict: (r) => 100 * Math.exp(-best.k * r.mean), k: best.k, params: [best.k] };
})();

// extreme losses: cap per-move loss so one blunder cannot dominate the mean
models.cappedMeanLoss = (() => {
  let best = null;
  for (const cap of [10, 15, 20, 25, 30, 40, 60]) {
    const feature = (row) => row.wl.reduce((s, v) => s + Math.min(v, cap), 0) / row.wl.length;
    const fit = fitLinear(train.map((row) => ({ ...row, y: row.precision })), [{ fn: () => 1 }, { fn: feature }]);
    const err = train.reduce((s, r) => s + (fit.predict(r) - r.precision) ** 2, 0);
    if (!best || err < best.err) best = { cap, err, fit };
  }
  return { ...best.fit, cap: best.cap };
})();

// critically-weighted: same as linear but per-move loss weighted by |eval| when the move was played
models.criticalityWeighted = (() => {
  const rows = train.map(({ wl, ...rest }) => ({ ...rest, w: 1 + Math.min(1, rest.mean / 8) }));
  const sw = rows.reduce((s, p) => s + p.w, 0);
  const mx = rows.reduce((s, p) => s + p.w * p.mean, 0) / sw;
  const my = rows.reduce((s, p) => s + p.w * p.precision, 0) / sw;
  const num = rows.reduce((s, p) => s + p.w * (p.mean - mx) * (p.precision - my), 0);
  const den = rows.reduce((s, p) => s + p.w * (p.mean - mx) ** 2, 0);
  const b = num / den;
  const a = my - b * mx;
  return { params: [a, b], predict: (r) => a + b * r.mean };
})();

const results = {};
for (const [name, model] of Object.entries(models)) {
  const predict = (row) => Math.max(0, Math.min(100, model.predict(row)));
  results[name] = {
    train: regressionMetrics(train.map((r) => ({ actual: r.precision, predicted: predict(r) }))),
    validation: regressionMetrics(valid.map((r) => ({ actual: r.precision, predicted: predict(r) }))),
    params: model.params?.map((p) => Number(p.toFixed(4))) ?? null,
    k: model.k ?? null,
    cap: model.cap ?? null
  };
}

const best = models.linearMeanLoss;
const clamp = (row) => Math.max(0, Math.min(100, best.predict(row)));
const residuals = valid.map((row) => ({ residual: row.precision - clamp(row), row }));

const byLength = [
  { label: 'short (<=40 plies)', test: (r) => r.pliesTotal <= 40 },
  { label: 'medium (41-80)', test: (r) => r.pliesTotal > 40 && r.pliesTotal <= 80 },
  { label: 'long (>80)', test: (r) => r.pliesTotal > 80 }
].map((band) => {
  const subset = residuals.filter((x) => band.test(x.row));
  return {
    band: band.label,
    n: subset.length,
    rmse: subset.length ? Math.sqrt(subset.reduce((s, x) => s + x.residual ** 2, 0) / subset.length) : null,
    bias: subset.length ? subset.reduce((s, x) => s + x.residual, 0) / subset.length : null
  };
});

const byOutcome = ['win', 'draw', 'loss'].map((outcome) => {
  const subset = residuals.filter((x) => x.row.outcome === outcome);
  return {
    outcome,
    n: subset.length,
    rmse: subset.length ? Math.sqrt(subset.reduce((s, x) => s + x.residual ** 2, 0) / subset.length) : null,
    bias: subset.length ? subset.reduce((s, x) => s + x.residual, 0) / subset.length : null
  };
});

const correlation = (rows) => {
  const mx = rows.reduce((s, r) => s + r.mean, 0) / rows.length;
  const my = rows.reduce((s, r) => s + r.precision, 0) / rows.length;
  const cov = rows.reduce((s, r) => s + (r.mean - mx) * (r.precision - my), 0);
  const sx = Math.sqrt(rows.reduce((s, r) => s + (r.mean - mx) ** 2, 0));
  const sy = Math.sqrt(rows.reduce((s, r) => s + (r.precision - my) ** 2, 0));
  return cov / (sx * sy);
};

const report = {
  split: {
    trainSides: train.length,
    validationSides: valid.length,
    trainGames: new Set(train.map((r) => r.game)).size,
    validationGames: new Set(valid.map((r) => r.game)).size
  },
  models: results,
  residualStructure: { byLength, byOutcome, correlationTrain: correlation(train), correlationValidation: correlation(valid) },
  bestSimpleModel: { intercept: best.params[0], slope: best.params[1], clamp: '0..100' }
};

fs.writeFileSync('accuracy-validation.json', JSON.stringify(report, null, 2));

console.log('=== split ===', report.split);
console.log('\n=== models (train -> VALIDATION) ===');
for (const [name, r] of Object.entries(results)) {
  console.log(`${name.padEnd(22)} train ${fmt(r.train.rmse)} | VALID RMSE ${fmt(r.validation.rmse)} MAE ${fmt(r.validation.mae)} max ${fmt(r.validation.maxAbs)} bias ${fmt(r.validation.bias)}` + (r.k ? ` k=${r.k}` : '') + (r.cap ? ` cap=${r.cap}` : '') + (r.params ? ` p=[${r.params.join(', ')}]` : ''));
}
console.log('\n=== residuals by game length (validation) ===');
for (const b of byLength) console.log(`  ${b.band.padEnd(20)} n=${b.n} rmse=${b.rmse === null ? '-' : fmt(b.rmse)} bias=${b.bias === null ? '-' : fmt(b.bias)}`);
console.log('=== residuals by outcome ===');
for (const b of byOutcome) console.log(`  ${b.outcome.padEnd(6)} n=${b.n} rmse=${b.rmse === null ? '-' : fmt(b.rmse)} bias=${b.bias === null ? '-' : fmt(b.bias)}`);
console.log('\ncorrelation observed accuracy vs mean win%-loss: train', fmt(report.residualStructure.correlationTrain, 3), 'valid', fmt(report.residualStructure.correlationValidation, 3));
console.log('best simple model: precision =', fmt(best.params[0], 3), '+', fmt(best.params[1], 3), '* meanWinLoss');
