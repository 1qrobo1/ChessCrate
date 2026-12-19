import fs from 'node:fs';
import path from 'node:path';

const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (p.endsWith('.js')) files.push(p);
  }
})('site-review');

const read = files.map((f) => [f, fs.readFileSync(f, 'utf8')]);

const tokens = [
  'accuracy',
  'classification',
  'brilliant',
  'winPercent',
  'win_prob',
  'expected',
  'cpLoss',
  'centipawn',
  'mate',
  'depth',
  'multiPv',
  'stockfish',
  '/api/',
  'report',
  '"eval"',
  'moveNumber',
  'san',
];

const out = [];
for (const tok of tokens) {
  const low = tok.toLowerCase();
  let count = 0;
  const shown = [];
  for (const [f, src] of read) {
    const hay = src.toLowerCase();
    let i = -1;
    while ((i = hay.indexOf(low, i + 1)) !== -1 && count < 6) {
      shown.push({ f: path.basename(f), i, s: src.slice(Math.max(0, i - 180), i + 320).replace(/\s+/g, ' ') });
      count++;
    }
  }
  out.push(`\n=== ${tok} (${count}${count >= 6 ? '+' : ''}) ===`);
  for (const x of shown.slice(0, 6)) out.push(`- ${x.f} @${x.i}\n   ${x.s}`);
}
console.log(out.join('\n'));
console.log(`\n[files=${files.length}]`);
