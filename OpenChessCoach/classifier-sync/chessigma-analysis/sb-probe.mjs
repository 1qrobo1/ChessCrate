// Probe public Supabase REST surface with the site's own public anon key,
// exactly as the browser does. Read-only, low volume.
import fs from 'node:fs';

const BASE = 'https://ozvvyafyqcgjftdotcae.supabase.co/rest/v1';
const KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im96dnZ5YWZ5cWNnamZ0ZG90Y2FlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDA5Mjc5ODcsImV4cCI6MjA1NjUwMzk4N30.3boJsKvt5pYAKCLbyaSGPlzc6vADO0s-2kx9wKXy7UU';

const tables = process.argv.slice(2);
const out = {};

async function probe(table) {
  const url = `${BASE}/${table}?select=*&limit=2`;
  try {
    const r = await fetch(url, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Accept: 'application/json' }
    });
    const text = await r.text();
    let body;
    try { body = JSON.parse(text); } catch { body = text.slice(0, 400); }
    out[table] = { status: r.status, rows: Array.isArray(body) ? body.length : null, body };
    console.log(`${table}: ${r.status} ${Array.isArray(body) ? body.length + ' rows' : ''}`);
    if (r.status !== 200) console.log('   ', String(text).slice(0, 200));
    else if (Array.isArray(body) && body[0]) console.log('    cols:', Object.keys(body[0]).join(','));
  } catch (e) {
    out[table] = { error: String(e) };
    console.log(`${table}: ERROR ${e.message}`);
  }
}

for (const t of tables) await probe(t);
fs.writeFileSync('supabase-probe.json', JSON.stringify(out, null, 2));
