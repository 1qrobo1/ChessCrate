// Dump bounded context windows around needle(s) in a minified JS file.
// Usage: node ctx.mjs <file> <needle> [radius] [maxHits]
import fs from 'node:fs';

const [file, needle, radiusArg, maxArg] = process.argv.slice(2);
const radius = Number(radiusArg || 400);
const maxHits = Number(maxArg || 8);
const s = fs.readFileSync(file, 'utf8');

let i = 0;
let hits = 0;
while (hits < maxHits) {
  const idx = s.indexOf(needle, i);
  if (idx === -1) break;
  const a = Math.max(0, idx - radius);
  const b = Math.min(s.length, idx + needle.length + radius);
  const before = s.lastIndexOf('\n', idx);
  console.log(`\n----- hit ${hits + 1} @ ${idx} (line ${s.slice(0, idx).split('\n').length}) -----`);
  console.log(s.slice(a, b).replace(/\s+/g, ' '));
  if (before === -1) console.log('(single-line bundle)');
  i = idx + needle.length;
  hits++;
}
if (hits === 0) console.log(`NO HITS for ${needle}`);
console.log(`\n[total hits for ${needle}: ${hits === maxHits ? '>= ' + maxHits : hits}]`);
