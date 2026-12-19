// Runtime capture of a chessigma page: network requests/responses + JSON bodies + HAR.
// Usage: node capture.mjs <url> <outPrefix> [waitMs]
import { chromium } from 'playwright';
import fs from 'node:fs';

const url = process.argv[2];
const prefix = process.argv[3] || 'cap';
const waitMs = Number(process.argv[4] || 9000);

const entries = [];
const jsonBodies = {};

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  viewport: { width: 1440, height: 1000 }
});
const page = await ctx.newPage();

page.on('request', (req) => {
  entries.push({ phase: 'request', method: req.method(), url: req.url(), resourceType: req.resourceType(), postData: req.postData()?.slice(0, 2000) ?? null, ts: Date.now() });
});
page.on('response', async (res) => {
  const req = res.request();
  const ct = (res.headers()['content-type'] || '');
  const rec = { phase: 'response', status: res.status(), method: req.method(), url: res.url(), contentType: ct, resourceType: req.resourceType(), ts: Date.now() };
  entries.push(rec);
  if (ct.includes('json') || /supabase\.co\/rest|supabase\.co\/functions|\/api\//.test(res.url())) {
    try {
      const text = await res.text();
      jsonBodies[res.url() + '#' + entries.length] = { status: res.status(), contentType: ct, body: text.slice(0, 2_000_000) };
      rec.bodyBytes = text.length;
    } catch {}
  }
});

const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });

let status = null;
try {
  const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  status = resp?.status();
} catch (e) {
  errors.push('goto: ' + e.message);
}
await page.waitForTimeout(waitMs);

const title = await page.title().catch(() => '');
const text = await page.evaluate(() => document.body?.innerText?.slice(0, 20000) || '').catch(() => '');

fs.writeFileSync(`${prefix}-net.json`, JSON.stringify({ url, status, title, entries, errors }, null, 2));
fs.writeFileSync(`${prefix}-bodies.json`, JSON.stringify(jsonBodies, null, 2));
fs.writeFileSync(`${prefix}-text.txt`, text);
await page.screenshot({ path: `${prefix}.png`, fullPage: false }).catch(() => {});
await browser.close();

console.log('status:', status, '| title:', title);
console.log('requests:', entries.filter((e) => e.phase === 'request').length, '| json bodies:', Object.keys(jsonBodies).length, '| errors:', errors.length);
console.log('--- XHR/fetch ---');
for (const e of entries.filter((e) => e.phase === 'request' && (e.resourceType === 'xhr' || e.resourceType === 'fetch'))) {
  console.log(e.method, e.url.slice(0, 180), e.postData ? '| body: ' + String(e.postData).slice(0, 160) : '');
}
