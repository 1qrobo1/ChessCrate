// Threshold + accuracy reconstruction from collected chessigma rows.
// Stored shape: move[i].evaluation = eval AFTER move i (White POV, pawns).
// Centipawn loss for move i therefore comes from evaluation[i-1] vs evaluation[i].
import fs from 'node:fs';

const WIN_COEF = 0.00368208;
const MATE_CP = 10000;
const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-WIN_COEF * cp)) - 1);
const moveAcc = (wl) => Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * wl) - 3.1669));
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? null; };

function evalsOf(m) {
  if (typeof m.mate === 'number' && Number.isFinite(m.mate)) return m.mate > 0 ? MATE_CP : -MATE_CP;
  return typeof m.evaluation === 'number' && Number.isFinite(m.evaluation) ? m.evaluation * 100 : null;
}

const files = fs.readdirSync('corpus').filter((f) => f.endsWith('.json'));
const games = [];
for (const f of files) {
  try { games.push({ id: f.replace('.json', ''), d: JSON.parse(fs.readFileSync('corpus/' + f, 'utf8')) }); } catch {}
}

const rows = [];
for (const { id, d } of games) {
  const ms = d.moves || [];
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i];
    const afterRaw = evalsOf(m);
    const beforeRaw = i === 0 ? (d.positions?.['position_0']?.evaluation != null ? d.positions.position_0.evaluation * 100 : 0) : evalsOf(ms[i - 1]);
    if (afterRaw === null || beforeRaw === null) continue;
    const sign = m.color === 'w' ? 1 : -1;
    const before = sign * beforeRaw;   // mover's perspective, before the move
    const after = sign * afterRaw;     // mover's perspective, after the move
    const cpl = Math.max(0, before - after);
    const winLoss = Math.max(0, winPct(before) - winPct(after));
    rows.push({ game: id, ply: i + 1, color: m.color, quality: m.quality, san: m.san, cpl, winLoss: +winLoss.toFixed(3), before, after, flags: m.flags });
  }
}
fs.writeFileSync('moves.jsonl', rows.map((r) => JSON.stringify(r)).join('\n') + '\n');

console.log(`games=${games.length} gradedMoves=${rows.length}`);
console.log('\nquality        n      cpl min / p10 / med / p90 / max        winLoss min / p10 / med / p90 / max');
const byQ = {};
for (const r of rows) (byQ[r.quality] ||= []).push(r);
for (const [g, l] of Object.entries(byQ).sort((a, b) => b[1].length - a[1].length)) {
  const c = l.map((r) => r.cpl), w = l.map((r) => r.winLoss);
  console.log(`${g.padEnd(13)}${String(l.length).padStart(4)}   ${[0, .1, .5, .9, .999].map((p) => String(q(c, p)).padStart(5)).join(' ')}        ${[0, .1, .5, .9, .999].map((p) => String(q(w, p)).padStart(6)).join(' ')}`);
}

// separating thresholds: for each adjacent pair in severity order, overlap analysis
const order = ['theoretical', 'best', 'excellent', 'very_good', 'good', 'inaccuracy', 'mistake', 'blunder', 'brilliant'];
console.log('\n--- adjacent-grade separation on cpl (max of milder | min of harsher) ---');
for (let i = 0; i < order.length - 1; i++) {
  const a = byQ[order[i]], b = byQ[order[i + 1]];
  if (!a || !b) continue;
  const aMax = Math.max(...a.map((r) => r.cpl)), bMin = Math.min(...b.map((r) => r.cpl));
  console.log(`${order[i].padEnd(12)} -> ${order[i + 1].padEnd(12)} milderMax=${String(aMax).padStart(6)}  harsherMin=${String(bMin).padStart(5)}  ${bMin >= aMax ? 'separable' : 'overlap'}`);
}

// ---- accuracy models vs stored precision ----
const gameAcc = [];
for (const { id, d } of games) {
  const ms = d.moves || [];
  const per = { w: [], b: [] };
  for (let i = 0; i < ms.length; i++) {
    const m = ms[i];
    const afterRaw = evalsOf(m);
    const beforeRaw = i === 0 ? (d.positions?.position_0?.evaluation != null ? d.positions.position_0.evaluation * 100 : 0) : evalsOf(ms[i - 1]);
    if (afterRaw === null || beforeRaw === null) continue;
    const sign = m.color === 'w' ? 1 : -1;
    const wl = Math.max(0, winPct(sign * beforeRaw) - winPct(sign * afterRaw));
    per[m.color]?.push({ wl, acc: moveAcc(wl), quality: m.quality });
  }
  gameAcc.push({ id, per, wP: d.whitePrecision, bP: d.blackPrecision });
}

function models(moves) {
  if (!moves.length) return {};
  const accs = moves.map((m) => m.acc);
  const mean = accs.reduce((s, v) => s + v, 0) / accs.length;
  const harmonic = accs.some((a) => a === 0) ? 0 : accs.length / accs.reduce((s, a) => s + 1 / a, 0);
  const meanWl = moves.reduce((s, m) => s + m.wl, 0) / moves.length;
  const nonBook = moves.filter((m) => !['theoretical'].includes(m.quality));
  const meanNoBook = nonBook.length ? nonBook.reduce((s, m) => s + m.acc, 0) / nonBook.length : mean;
  return {
    meanAcc: mean,
    harmAcc: harmonic,
    meanNoBook,
    mix: (mean + harmonic) / 2,
    expWl: 103.1668 * Math.exp(-0.04354 * meanWl) - 3.1669,
    linWl: 100 - 1.1 * meanWl
  };
}

const errs = {};
for (const g of gameAcc) {
  for (const [color, prec] of [['w', g.wP], ['b', g.bP]]) {
    if (typeof prec !== 'number' || !Number.isFinite(prec)) continue;
    const mods = models(g.per[color] || []);
    for (const [name, val] of Object.entries(mods)) {
      (errs[name] ||= []).push({ err: Math.abs(val - prec), sq: (val - prec) ** 2, prec, val });
    }
  }
}
console.log('\n--- accuracy models vs stored precision (n sides) ---');
const ranked = Object.entries(errs).map(([name, l]) => ({
  name, n: l.length, mae: l.reduce((s, e) => s + e.err, 0) / l.length, rmse: Math.sqrt(l.reduce((s, e) => s + e.sq, 0) / l.length), bias: l.reduce((s, e) => s + (e.val - e.prec), 0) / l.length
})).sort((a, b) => a.rmse - b.rmse);
for (const r of ranked) console.log(`${r.name.padEnd(12)} n=${r.n} MAE=${r.mae.toFixed(2)} RMSE=${r.rmse.toFixed(2)} bias=${r.bias.toFixed(2)}`);

fs.writeFileSync('accuracy-rows.json', JSON.stringify(gameAcc.map((g) => ({ id: g.id, whitePrecision: g.wP, blackPrecision: g.bP, whiteMoves: g.per.w.length, blackMoves: g.per.b.length })), null, 1));
