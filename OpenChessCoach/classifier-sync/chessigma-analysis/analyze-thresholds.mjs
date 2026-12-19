// Derive per-move features from collected chessigma review rows and report
// the empirical distribution of each quality label.
import fs from 'node:fs';

const WIN_COEF = 0.00368208; // lichess-style logistic; validated against labels below

const winPct = (cp) => 50 + 50 * (2 / (1 + Math.exp(-WIN_COEF * cp)) - 1);

const files = fs.readdirSync('corpus').filter((f) => f.endsWith('.json'));
const rows = [];
const games = [];

for (const f of files) {
  let d;
  try { d = JSON.parse(fs.readFileSync('corpus/' + f, 'utf8')); } catch { continue; }
  if (!Array.isArray(d.moves)) continue;
  games.push(d);
  for (const m of d.moves) {
    const hasMate = typeof m.mate === 'number' && Number.isFinite(m.mate);
    const evalCp = typeof m.evaluation === 'number' ? m.evaluation * 100 : null;
    const bestCp = typeof m.bestMoveEval === 'number' ? m.bestMoveEval * 100 : (typeof m.lines?.[0]?.evaluation === 'number' ? m.lines[0].evaluation * 100 : null);
    if (evalCp === null || bestCp === null) continue;
    const sign = m.color === 'w' ? 1 : -1;
    const played = sign * evalCp;
    const best = sign * bestCp;
    const cpl = Math.max(0, best - played);
    const winLoss = Math.max(0, winPct(best) - winPct(played));
    rows.push({
      game: f.replace('.json', ''),
      ply: (m.moveNumber - 1) * 2 + (m.color === 'b' ? 1 : 0),
      color: m.color, quality: m.quality, san: m.san, uci: m.lan,
      playedCp: played, bestCp: best, cpl, winLoss: Number(winLoss.toFixed(2)),
      bestMove: m.bestMove, isBest: m.lan === m.bestMove,
      lineCount: Array.isArray(m.lines) ? m.lines.length : 0,
      hasMate
    });
  }
}

fs.writeFileSync('moves.jsonl', rows.map((r) => JSON.stringify(r)).join('\n') + '\n');

const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? null; };
const byQuality = {};
for (const r of rows) (byQuality[r.quality] ||= []).push(r);

console.log(`games=${files.length} moves=${rows.length}`);
console.log('\nquality        n    cpl[min/med/p90/max]        winLoss[min/med/p90/max]   best%');
for (const [quality, list] of Object.entries(byQuality).sort((a, b) => b[1].length - a[1].length)) {
  const cpl = list.map((r) => r.cpl), wl = list.map((r) => r.winLoss);
  const pct = Math.round(100 * list.filter((r) => r.isBest).length / list.length);
  console.log(
    `${quality.padEnd(13)} ${String(list.length).padStart(4)}  ` +
    `${String(q(cpl, 0)).padStart(5)}/${String(q(cpl, .5)).padStart(5)}/${String(q(cpl, .9)).padStart(5)}/${String(q(cpl, .999)).padStart(5)}   ` +
    `${String(q(wl, 0)).padStart(6)}/${String(q(wl, .5)).padStart(5)}/${String(q(wl, .9)).padStart(5)}/${String(q(wl, .999)).padStart(5)}  ${String(pct).padStart(4)}%`
  );
}

// exact observed boundaries: highest admitted vs lowest rejected by grade order
const order = ['best', 'excellent', 'good', 'very_good', 'theoretical', 'inaccuracy', 'mistake', 'miss', 'blunder', 'brilliant'];
console.log('\n--- observed winLoss extremes per grade (ordered by severity) ---');
for (const g of order) {
  const l = byQuality[g];
  if (!l) { console.log(`${g.padEnd(12)} ABSENT`); continue; }
  const wl = l.map((r) => r.winLoss).sort((a, b) => a - b);
  console.log(`${g.padEnd(12)} n=${String(l.length).padStart(4)} winLoss min=${wl[0]} p10=${q(wl, .1)} median=${q(wl, .5)} p90=${q(wl, .9)} max=${wl[wl.length - 1]}`);
}

// how often is the played move exactly the engine best, per grade
console.log('\n--- isBest by grade ---');
for (const [g, l] of Object.entries(byQuality)) {
  const nb = l.filter((r) => r.isBest).length;
  console.log(`${g.padEnd(12)} ${nb}/${l.length} = ${Math.round(100 * nb / l.length)}% exact-best`);
}
