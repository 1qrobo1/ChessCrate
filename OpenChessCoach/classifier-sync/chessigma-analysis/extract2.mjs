import fs from 'node:fs';
import path from 'node:path';

const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (p.endsWith('.js')) files.push(p);
  }
})('site');

const read = files.map((f) => [f, fs.readFileSync(f, 'utf8')]);

function windows(token, before, after, maxPerFile = 3) {
  const out = [];
  const low = token.toLowerCase();
  for (const [f, src] of read) {
    const hay = src.toLowerCase();
    let i = -1,
      n = 0;
    while ((i = hay.indexOf(low, i + 1)) !== -1 && n < maxPerFile) {
      out.push({
        file: path.basename(f),
        at: i,
        text: src.slice(Math.max(0, i - before), Math.min(src.length, i + after)).replace(/\s+/g, ' '),
      });
      n++;
    }
  }
  return out;
}

function report(label, token, before, after, max = 8) {
  const w = windows(token, before, after);
  console.log(`\n### ${label}  (occurrences: ${w.length}${w.length >= max ? '+' : ''})`);
  for (const x of w.slice(0, max)) console.log(`- ${x.file} @${x.at}\n  ${x.text}`);
}

// endpoint + table inventory (linear scans)
const endpoints = new Set();
const tables = new Set();
for (const [, src] of read) {
  for (const m of src.matchAll(/"(\/(?:api|functions|rest)\/[A-Za-z0-9._\/-]{2,60})"/g)) endpoints.add(m[1]);
  for (const m of src.matchAll(/\.from\("([a-z0-9_]{3,50})"\)/g)) tables.add(m[1]);
}
console.log('=== ENDPOINTS ===');
console.log([...endpoints].sort().join('\n') || '(none)');
console.log('\n=== DB TABLES ===');
console.log([...tables].sort().join(', ') || '(none)');

report('accuracy', 'accuracy', 120, 320, 6);
report('winprob', 'winpercent', 120, 320, 4);
report('winchances', 'winningchances', 120, 320, 4);
report('cpLoss', 'cploss', 100, 300, 4);
report('classify-fn', 'classifymove', 80, 400, 3);
report('blunder-threshold', '"blunder"', 200, 260, 6);
