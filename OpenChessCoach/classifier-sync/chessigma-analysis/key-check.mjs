// Read the Supabase URL/key actually used by the live page at runtime.
import { chromium } from 'playwright';

const url = process.argv[2];
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const seen = new Map();

page.on('request', (r) => {
  if (r.url().includes('supabase.co')) {
    const h = r.headers();
    const k = r.url();
    if (!seen.has(k)) seen.set(k, { apikey: h.apikey || '', auth: (h.authorization || '').slice(0, 40), url: k });
  }
});
page.on('response', async (r) => {
  if (r.url().includes('supabase.co')) console.log('RESP', r.status(), r.url().slice(0, 150));
});

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch((e) => console.log('goto', e.message));
await page.waitForTimeout(12000);

// also try to pull the key straight from the runtime env the app exposed
const fromPage = await page.evaluate(async () => {
  const scripts = [...document.querySelectorAll('script[src]')].map((s) => s.src);
  for (const src of scripts) {
    try {
      const t = await (await fetch(src)).text();
      const m = t.match(/eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9._-]+/);
      if (m) return { src, key: m[0] };
    } catch {}
  }
  return null;
}).catch(() => null);

console.log('--- supabase requests seen:', seen.size);
for (const v of seen.values()) console.log('URL', v.url.slice(0, 130), '\n  apikey:', v.apikey ? v.apikey.slice(0, 30) + '…' + v.apikey.slice(-8) : '(none)', '\n  auth:', v.auth);
console.log('--- key found in page scripts:', fromPage ? fromPage.key : 'none');
if (fromPage) {
  const fs = await import('node:fs');
  fs.writeFileSync('C:/Users/vboxuser/chessigma-analysis/live-anon-key.txt', fromPage.key + '\n');
  console.log('saved key length', fromPage.key.length);
}
await browser.close();
