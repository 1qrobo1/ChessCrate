import fs from 'node:fs';
import path from 'node:path';

const root = 'site';
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (p.endsWith('.js')) files.push(p);
  }
})(root);

const patterns = [
  ['brilliant', /brilliant/gi],
  ['blunder', /blunder/gi],
  ['inaccuracy', /inaccuracy/gi],
  ['mistake', /mistake/gi],
  ['accuracy', /accuracy/gi],
  ['bestMove', /best_?move/gi],
  ['centipawn', /centipawn/gi],
  ['classification', /classif/gi],
  ['stockfish', /stockfish/gi],
  ['multipv', /multipv/gi],
  ['api-route', /["'`]\/api\/[a-z0-9._-]+/gi],
  ['eval-key', /["'`]eval(uation)?["'`]\s*:/gi],
];

const seen = new Set();
const out = [];
for (const [label, re] of patterns) {
  for (const f of files) {
    const src = fs.readFileSync(f, 'utf8');
    re.lastIndex = 0;
    let m,
      n = 0;
    while ((m = re.exec(src)) !== null && n < 3) {
      const start = Math.max(0, m.index - 130);
      const snip = src.slice(start, Math.min(src.length, m.index + 150)).replace(/\s+/g, ' ');
      const key = label + '|' + snip.slice(0, 80);
      if (!seen.has(key)) {
        seen.add(key);
        out.push(`${label} :: ${path.basename(f)} @${m.index}\n    ${snip}\n`);
        n++;
      }
      if (re.lastIndex === m.index) re.lastIndex++;
    }
  }
}
console.log(out.slice(0, 150).join('\n'));
console.log(`\n[chunks=${files.length} unique-hits=${out.length}]`);
