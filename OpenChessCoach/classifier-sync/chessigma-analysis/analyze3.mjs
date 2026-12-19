// Clean per-move features (mate transitions excluded) + boundary + accuracy fitting.
import fs from 'node:fs';

const WIN_COEF = 0.00368208;
const MATED = 9000;
const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-WIN_COEF * cp)) - 1);
const accLichess = (wl) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * wl) - 3.1669));
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? null; };

function rawEval(m) {
  if (typeof m.mate === 'number' && Number.isFinite(m.mate)) return m.mate > 0 ? 10000 : -10000;
  return typeof m.evaluation === 'number' && Number.isFinite(m.evaluation) ? m.evaluation * 100 : null;
}

const files = fs.readdirSync('corpus').filter((f) => f.endsWith('.json'));
const games = files.map((f) => ({ id: f.replace('.json', ''), d: JSON.parse(fs.readFileSync('corpus/' + f, 'utf8')) }));

const rows = [];
let mateExcluded = 0;
for (const { id, d } of games) {
  const ms = d.moves || [];
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i];
    const afterRaw = rawEval(m);
    const beforeRaw = i === 0 ? (typeof d.positions?.position_0?.evaluation === 'number' ? d.positions.position_0.evaluation * 100 : 0) : rawEval(ms[i - 1]);
    if (afterRaw === null || beforeRaw === null) continue;
    if (Math.abs(afterRaw) >= MATED || Math.abs(beforeRaw) >= MATED) { mateExcluded++; continue; }
    const sign = m.color === 'w' ? 1 : -1;
    const before = sign * beforeRaw, after = sign * afterRaw;
    const cpl = Math.max(0, before - after);
    const wl = Math.max(0, winPct(before) - winPct(after));
    rows.push({ game: id, ply: i + 1, color: m.color, quality: m.quality, san: m.san, cpl: +cpl.toFixed(1), wl: +wl.toFixed(3), before, after });
  }
}
fs.writeFileSync('moves-clean.jsonl', rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
console.log(`games=${games.length} cleanMoves=${rows.length} mateExcluded=${mateExcluded}`);

const byQ = {};
for (const r of rows) (byQ[r.quality] ||= []).push(r);
console.log('\nquality        n     wl  min/p10/med/p90/max        cpl min/p10/med/p90/max');
for (const [g, l] of Object.entries(byQ).sort((a, b) => b[1].length - a[1].length)) {
  const w = l.map((r) => r.wl), c = l.map((r) => r.cpl);
  console.log(`${g.padEnd(13)}${String(l.length).padStart(4)}  ${[0, .1, .5, .9, .999].map((p) => String(q(w, p)).padStart(6)).join(' ')}     ${[0, .1, .5, .9, .999].map((p) => String(q(c, p)).padStart(6)).join(' ')}`);
}

// Hypothesis H: win%-loss bands 2 / 5 / 10 / 20
const H = { excellent: 2, good: 5, inaccuracy: 10, mistake: 20 };
const predicted = (wl) => wl < 2 ? 'excellent' : wl < 5 ? 'good' : wl < 10 ? 'inaccuracy' : wl < 20 ? 'mistake' : 'blunder';
const testable = rows.filter((r) => ['excellent', 'good', 'inaccuracy', 'mistake', 'blunder'].includes(r.quality));
let agree = 0; const conf = {};
for (const r of testable) {
  const p = predicted(r.wl);
  const ok = p === r.quality;
  if (ok) agree++;
  ((conf[r.quality] ||= {})[p] ||= 0);
  conf[r.quality][p]++;
}
console.log(`\nHypothesis wl<2 excellent, <5 good, <10 inacc, <20 mistake, else blunder:`);
console.log(`  agreement ${agree}/${testable.length} = ${(100 * agree / testable.length).toFixed(1)}%`);
for (const [actual, m] of Object.entries(conf)) console.log('  actual', actual.padEnd(11), JSON.stringify(m));

// best-fit cut points: sweep candidate boundaries to maximise agreement (coordinate ascent)
let cuts = [2, 5, 10, 20];
const predictWith = (wl, c) => wl < c[0] ? 'excellent' : wl < c[1] ? 'good' : wl < c[2] ? 'inaccuracy' : wl < c[3] ? 'mistake' : 'blunder';
for (let pass = 0; pass < 3; pass++) {
  for (let k = 0; k < 4; k++) {
    let best = cuts[k], bestScore = -1;
    for (let v = 0.5; v <= 30.25; v += 0.25) {
      const trial = [...cuts]; trial[k] = v;
      let s = 0;
      for (const r of testable) if (predictWith(r.wl, trial) === r.quality) s++;
      if (s > bestScore) { bestScore = s; best = v; }
    }
    cuts[k] = best;
  }
}
let bestAgree = testable.filter((r) => predictWith(r.wl, cuts) === r.quality).length;
console.log(`  best-fit cuts [excellent,good,inacc,mistake] = [${cuts.join(', ')}] agreement ${bestAgree}/${testable.length} = ${(100 * bestAgree / testable.length).toFixed(1)}%`);

// ---- accuracy fit ----
const sides = [];
for (const { id, d } of games) {
  const per = { w: [], b: [] };
  const ms = d.moves || [];
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i];
    const afterRaw = rawEval(m);
    const beforeRaw = i === 0 ? (typeof d.positions?.position_0?.evaluation === 'number' ? d.positions.position_0.evaluation * 100 : 0) : rawEval(ms[i - 1]);
    if (afterRaw === null || beforeRaw === null) continue;
    if (Math.abs(afterRaw) >= MATED || Math.abs(beforeRaw) >= MATED) continue;
    const sign = m.color === 'w' ? 1 : -1;
    const wl = Math.max(0, winPct(sign * beforeRaw) - winPct(sign * afterRaw));
    per[m.color]?.push({ wl, acc: accLichess(wl), quality: m.quality });
  }
  for (const [color, prec] of [['w', d.whitePrecision], ['b', d.blackPrecision]]) {
    if (typeof prec !== 'number') continue;
    const mv = per[color] || [];
    if (mv.length < 5) continue;
    const wls = mv.map((x) => x.wl);
    const mean = wls.reduce((s, v) => s + v, 0) / wls.length;
    const sd = Math.sqrt(wls.reduce((s, v) => s + (v - mean) ** 2, 0) / wls.length);
    sides.push({ id, color, prec, n: mv.length, meanWl: mean, sdWl: sd, maxWl: Math.max(...wls), meanAcc: mv.reduce((s, x) => s + x.acc, 0) / mv.length, moves: mv });
  }
}
console.log(`\naccuracy observations: ${sides.length} side-rows (mean precision ${(sides.reduce((s, x) => s + x.prec, 0) / sides.length).toFixed(1)})`);

function fit(featureFn, label) {
  const X = sides.map(featureFn);
  const y = sides.map((s) => s.prec);
  const k = X[0].length;
  const A = Array.from({ length: k }, () => new Array(k).fill(0));
  const b = new Array(k).fill(0);
  for (let r = 0; r < X.length; r++) {
    for (let i = 0; i < k; i++) {
      b[i] += X[r][i] * y[r];
      for (let j = 0; j < k; j++) A[i][j] += X[r][i] * X[r][j];
    }
  }
  for (let i = 0; i < k; i++) A[i][i] += 1e-6;
  for (let c = 0; c < k; c++) {
    let p = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < k; r++) {
      if (r === c || !A[c][c]) continue;
      const f = A[r][c] / A[c][c];
      for (let j = c; j < k; j++) A[r][j] -= f * A[c][j];
      b[r] -= f * b[c];
    }
  }
  const coef = b.map((v, i) => (A[i][i] ? v / A[i][i] : 0));
  let sse = 0, sae = 0;
  for (let r = 0; r < X.length; r++) {
    const pred = coef.reduce((s, c, i) => s + c * X[r][i], 0);
    sse += (pred - y[r]) ** 2; sae += Math.abs(pred - y[r]);
  }
  console.log(`${label.padEnd(28)} RMSE=${Math.sqrt(sse / X.length).toFixed(2)} MAE=${(sae / X.length).toFixed(2)} coef=[${coef.map((c) => c.toFixed(3)).join(', ')}]`);
  return coef;
}

fit((s) => [1, s.meanWl], 'prec = a + b*meanWl');
fit((s) => [1, s.meanWl, s.meanAcc], 'prec = a + b*meanWl + c*meanAcc');
fit((s) => [1, s.meanWl, s.sdWl, s.maxWl], 'prec = a+b*meanWl+c*sdWl+d*max');
fit((s) => [1, s.meanAcc, s.sdWl], 'prec = a + b*meanAcc + c*sdWl');

// grid: acc(wl) = 100*exp(-k*wl) averaged
let bestK = null;
for (let k = 0.005; k <= 0.4; k += 0.0025) {
  let sse = 0;
  for (const s of sides) {
    const mean = s.moves.reduce((sum, m) => sum + 100 * Math.exp(-k * m.wl), 0) / s.moves.length;
    sse += (mean - s.prec) ** 2;
  }
  if (!bestK || sse < bestK.sse) bestK = { k, sse };
}
console.log(`best per-move curve acc=100*exp(-k*wl): k=${bestK.k.toFixed(4)} RMSE=${Math.sqrt(bestK.sse / sides.length).toFixed(2)}`);

// grid: acc(wl) = 100 - k*wl
let bestLin = null;
for (let k = 0.05; k <= 5; k += 0.01) {
  let sse = 0;
  for (const s of sides) {
    const mean = s.moves.reduce((sum, m) => sum + Math.max(0, 100 - k * m.wl), 0) / s.moves.length;
    sse += (mean - s.prec) ** 2;
  }
  if (!bestLin || sse < bestLin.sse) bestLin = { k, sse };
}
console.log(`best per-move curve acc=100-k*wl:      k=${bestLin.k.toFixed(2)} RMSE=${Math.sqrt(bestLin.sse / sides.length).toFixed(2)}`);

// save fitted calibration data
fs.writeFileSync('accuracy-sides.json', JSON.stringify(sides.map(({ moves, ...rest }) => rest), null, 1));
