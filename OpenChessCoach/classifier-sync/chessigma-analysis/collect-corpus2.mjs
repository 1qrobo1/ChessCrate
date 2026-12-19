// Independent validation corpus: disjoint from corpus/ (52 games), different offset window.
// Read-only, public anon key, throttled. Usage: node collect-corpus2.mjs <maxGames> [startOffset]
import fs from 'node:fs';
import path from 'node:path';

const BASE = 'https://ozvvyafyqcgjftdotcae.supabase.co/rest/v1';
const KEY = fs.readFileSync('live-anon-key.txt', 'utf8').trim();
const OUT = 'corpus2';
fs.mkdirSync(OUT, { recursive: true });

const maxGames = Number(process.argv[2] || 60);
const startOffset = Number(process.argv[3] || 120);
const headers = { apikey: KEY, Authorization: `Bearer ${KEY}`, Accept: 'application/json' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const known = new Set(fs.existsSync('corpus') ? fs.readdirSync('corpus').filter((f) => f.endsWith('.json')).map((f) => f.replace('.json', '')) : []);
if (fs.existsSync(path.join(OUT, 'index.jsonl'))) {
  for (const line of fs.readFileSync(path.join(OUT, 'index.jsonl'), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try { known.add(JSON.parse(line).id); } catch {}
  }
}

async function get(url) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await fetch(url, { headers });
    const text = await r.text();
    if (r.status === 200) return JSON.parse(text);
    if (r.status === 500 && text.includes('57014')) return null;
    if (r.status === 429 || r.status >= 500) { await sleep(1500 * (attempt + 1)); continue; }
    return null;
  }
  return null;
}

const ids = [];
let offset = startOffset;
while (ids.length < maxGames && offset < startOffset + maxGames * 6) {
  const page = await get(`${BASE}/games?select=id,has_analysis,time_class&limit=25&offset=${offset}`);
  if (!page || !page.length) break;
  for (const row of page) if (row.has_analysis && !known.has(row.id) && !ids.includes(row.id)) ids.push(row.id);
  offset += 25;
  await sleep(120);
  if (ids.length >= maxGames) break;
}
console.log('candidate ids:', ids.length, 'scan offset:', offset);
const indexPath = path.join(OUT, 'index.jsonl');
if (!fs.existsSync(indexPath)) fs.writeFileSync(indexPath, '');

let ok = 0, empty = 0, savedMoves = 0;
for (const id of ids) {
  const file = path.join(OUT, `${id}.json`);
  if (fs.existsSync(file)) { ok++; continue; }
  const rows = await get(`${BASE}/game_analysis?select=analysis_data&game_id=eq.${id}`);
  if (!rows || !rows.length || !rows[0].analysis_data) { empty++; await sleep(100); continue; }
  const data = rows[0].analysis_data;
  if (!Array.isArray(data.moves) || !data.moves.length) { empty++; await sleep(100); continue; }
  fs.writeFileSync(file, JSON.stringify(data));
  const meta = {
    id, moves: data.moves.length,
    whitePrecision: data.whitePrecision ?? null, blackPrecision: data.blackPrecision ?? null,
    whiteBlunders: data.whiteBlunders ?? null, whiteMistakes: data.whiteMistakes ?? null,
    whiteInaccuracies: data.whiteInaccuracies ?? null,
    blackBlunders: data.blackBlunders ?? null, blackMistakes: data.blackMistakes ?? null,
    blackInaccuracies: data.blackInaccuracies ?? null,
    timeClass: data.game?.time_class ?? null,
    whiteElo: data.game?.white_rating ?? null, blackElo: data.game?.black_rating ?? null,
    result: data.game?.result ?? null
  };
  fs.appendFileSync(indexPath, JSON.stringify(meta) + '\n');
  ok++; savedMoves += data.moves.length;
  if (ok % 10 === 0) console.log(`saved ${ok} games, ${savedMoves} moves`);
  await sleep(140);
}
console.log(`DONE saved=${ok} empty=${empty} moves=${savedMoves}`);
