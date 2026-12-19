// Decisive tests:
// 1) which win% coefficient makes round thresholds (2/5/10/20) explain the labels?
// 2) what distinguishes best / very_good / brilliant?
// 3) which accuracy formula reproduces stored precision?
import fs from 'node:fs';

const MATED = 9000;
const winPctWith = (cp, c) => 50 + 50 * (2 / (1 + Math.exp(-c * cp)) - 1);
const accL = (wl) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * wl) - 3.1669));

function rawEval(m) {
  if (typeof m.mate === 'number' && Number.isFinite(m.mate)) return m.mate > 0 ? 10000 : -10000;
  return typeof m.evaluation === 'number' && Number.isFinite(m.evaluation) ? m.evaluation * 100 : null;
}

const files = fs.readdirSync('corpus').filter((f) => f.endsWith('.json'));
const games = files.map((f) => ({ id: f.replace('.json', ''), d: JSON.parse(fs.readFileSync('corpus/' + f, 'utf8')) }));

// build raw cp pairs
const base = [];
for (const { id, d } of games) {
  const ms = d.moves || [];
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i];
    const afterRaw = rawEval(m);
    const beforeRaw = i === 0 ? (typeof d.positions?.position_0?.evaluation === 'number' ? d.positions.position_0.evaluation * 100 : 0) : rawEval(ms[i - 1]);
    if (afterRaw === null || beforeRaw === null) continue;
    if (Math.abs(afterRaw) >= MATED || Math.abs(beforeRaw) >= MATED) continue;
    const sign = m.color === 'w' ? 1 : -1;
    base.push({ game: id, i, color: m.color, quality: m.quality, san: m.san, flags: m.flags, before: sign * beforeRaw, after: sign * afterRaw, lines: m.lines?.length || 0 });
  }
}
console.log('clean moves:', base.length);

const targets = new Set(['excellent', 'good', 'inaccuracy', 'mistake', 'blunder']);
const grade = (wl) => wl < 2 ? 'excellent' : wl < 5 ? 'good' : wl < 10 ? 'inaccuracy' : wl < 20 ? 'mistake' : 'blunder';

console.log('\n--- win% coefficient sweep with round cuts 2/5/10/20 ---');
let best = null;
for (let c = 0.0015; c <= 0.0095; c += 0.00005) {
  let ok = 0, n = 0;
  for (const r of base) {
    if (!targets.has(r.quality)) continue;
    const wl = Math.max(0, winPctWith(r.before, c) - winPctWith(r.after, c));
    if (grade(wl) === r.quality) ok++;
    n++;
  }
  if (!best || ok > best.ok) best = { c, ok, n };
}
console.log(`best coefficient c=${best.c.toFixed(5)} agreement ${best.ok}/${best.n} = ${(100 * best.ok / best.n).toFixed(1)}%  (lichess 0.00368208)`);

// confusion at the best coefficient
const conf = {}; const C = best.c;
for (const r of base) {
  if (!targets.has(r.quality)) continue;
  const wl = Math.max(0, winPctWith(r.before, C) - winPctWith(r.after, C));
  (conf[r.quality] ||= {})[grade(wl)] = ((conf[r.quality] || {})[grade(wl)] || 0) + 1;
}
for (const [a, m] of Object.entries(conf)) console.log('  actual', a.padEnd(11), JSON.stringify(m));

// --- what distinguishes best / very_good / brilliant / theoretical ---
const special = base.filter((r) => ['best', 'very_good', 'brilliant', 'theoretical'].includes(r.quality));
const stats = {};
for (const r of special) {
  const s = (stats[r.quality] ||= { n: 0, cpl: [], sanTypes: {}, flags: {} });
  s.n++;
  s.cpl.push(Math.max(0, r.before - r.after));
  const kind = /x/.test(r.san) ? 'capture' : /^[KQRB]/.test(r.san) ? 'piece' : 'pawn';
  s.sanTypes[kind] = (s.sanTypes[kind] || 0) + 1;
  s.flags[r.flags] = (s.flags[r.flags] || 0) + 1;
}
console.log('\n--- top-move grades: character ---');
for (const [g, s] of Object.entries(stats)) {
  const cpl = [...s.cpl].sort((a, b) => a - b);
  console.log(`${g.padEnd(12)} n=${String(s.n).padStart(4)}  cpl med/max=${cpl[Math.floor(cpl.length / 2)]}/${cpl[cpl.length - 1]}  types=${JSON.stringify(s.sanTypes)} flags=${JSON.stringify(s.flags)}`);
}

// --- accuracy formula fit with coefficient-adjusted win% loss ---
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
    const wl = Math.max(0, winPctWith(sign * beforeRaw, C) - winPctWith(sign * afterRaw, C));
    per[m.color]?.push({ wl, quality: m.quality });
  }
  for (const [color, prec] of [['w', d.whitePrecision], ['b', d.blackPrecision]]) {
    if (typeof prec !== 'number') continue;
    const mv = per[color] || [];
    if (mv.length < 5) continue;
    sides.push({ prec, mv });
  }
}
console.log(`\n--- accuracy candidates (n=${sides.length} sides, coefficient ${C.toFixed(5)}) ---`);
const rmse = (fn) => {
  let sse = 0, sae = 0;
  for (const s of sides) { const p = fn(s.mv); sse += (p - s.prec) ** 2; sae += Math.abs(p - s.prec); }
  return { rmse: Math.sqrt(sse / sides.length), mae: sae / sides.length };
};
const show = (label, r) => console.log(`${label.padEnd(46)} RMSE=${r.rmse.toFixed(2)} MAE=${r.mae.toFixed(2)}`);
show('100 * exp(-0.1575*wl) mean', rmse((mv) => mv.reduce((s, m) => s + 100 * Math.exp(-0.1575 * m.wl), 0) / mv.length));
show('lichess moveAccuracy mean', rmse((mv) => mv.reduce((s, m) => s + accL(m.wl), 0) / mv.length));
show('lichess moveAccuracy mean, skip book', rmse((mv) => { const l = mv.filter((m) => m.quality !== 'theoretical'); return l.reduce((s, m) => s + accL(m.wl), 0) / l.length; }));
show('100 - 5*meanWl', rmse((mv) => 100 - 5 * mv.reduce((s, m) => s + m.wl, 0) / mv.length));
show('100*exp(-0.05*meanWl)', rmse((mv) => 100 * Math.exp(-0.05 * mv.reduce((s, m) => s + m.wl, 0) / mv.length)));
// harmonic blend (lichess-style game accuracy with volatility proxy = sd)
show('(weighted + harmonic)/2 of moveAccuracy', rmse((mv) => {
  const accs = mv.map((m) => accL(m.wl));
  const wls = mv.map((m) => m.wl);
  const mean = wls.reduce((s, v) => s + v, 0) / wls.length;
  const sd = Math.max(0.5, Math.sqrt(wls.reduce((s, v) => s + (v - mean) ** 2, 0) / wls.length));
  const wm = accs.reduce((s, a) => s + a * sd, 0) / (sd * accs.length);
  const hm = accs.some((a) => a === 0) ? 0 : accs.length / accs.reduce((s, a) => s + 1 / a, 0);
  return (wm + hm) / 2;
}));
fs.writeFileSync('coefficient-fit.json', JSON.stringify({ coefficient: C, agreement: best.ok, total: best.n, confusion: conf }, null, 2));
