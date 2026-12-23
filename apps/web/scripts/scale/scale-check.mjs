import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { chromium, firefox } from 'playwright';
import { resolveChromiumExecutable } from '../../test/chromium-executable.mjs';
import { assertRealisticDataset, generateRealisticDataset } from './realistic-dataset.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_DIR = path.resolve(__dirname, '../..');
const DIST_DIR = path.join(WEB_DIR, 'dist');
const PORT = 4187;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const MAX_RAF_GAP_MS = 250;
const LEAK_RE = /\b(NaN|Infinity|undefined|Lorem ipsum|TBD)\b|\[object Object\]/;

function killTree(child) {
  if (!child || !child.pid) return;
  if (process.platform === 'win32') {
    try {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      return;
    } catch (_err) { /* fall through */ }
  }
  try { child.kill('SIGTERM'); } catch (_err) { /* ignore */ }
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch (_err) { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not respond at ${url} within ${timeoutMs}ms`);
}

async function checkVisibleTextAndStall(page, label, failures) {
  const snap = await page.evaluate(() => ({
    text: document.body.innerText || '',
    domNodes: document.getElementsByTagName('*').length,
    maxRafGap: Math.round(window.__maxRafGap || 0),
    heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null
  }));
  const leakMatch = snap.text.match(LEAK_RE);
  if (leakMatch) {
    failures.push(`[${label}] leaked forbidden text "${leakMatch[0]}"`);
  }
  if (snap.maxRafGap > MAX_RAF_GAP_MS) {
    failures.push(`[${label}] maxRafGap=${snap.maxRafGap}ms exceeded ${MAX_RAF_GAP_MS}ms`);
  }
  if (snap.domNodes > 12000) {
    failures.push(`[${label}] excessive DOM nodes: ${snap.domNodes}`);
  }
  return snap;
}

async function runBrowserScale(browserName, games) {
  const isFirefox = browserName === 'firefox';
  const launcher = isFirefox ? firefox : chromium;
  const launchOpts = isFirefox
    ? { headless: true }
    : { headless: true, executablePath: resolveChromiumExecutable() || undefined };

  console.log(`\n=== test:scale [${browserName}] (1440x900) ===`);
  const browser = await launcher.launch(launchOpts);
  const failures = [];
  const consoleErrors = [];
  const pageErrors = [];
  const results = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    // Block external Chess.com/Lichess live sync calls to prevent offline CORS noise
    await page.route(/^https:\/\/(api\.chess\.com|lichess\.org|explorer\.lichess\.org)\//, (route) => route.abort());

    page.on('crash', () => failures.push(`[${browserName}] page crashed`));
    page.on('pageerror', (err) => pageErrors.push(String(err)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        if (!/favicon|net::ERR_FAILED|Failed to load resource.*404|chrome:\/\/juggler\/content\/content\/WorkerMain\.js/i.test(text)) {
          consoleErrors.push(text);
        }
      }
    });

    await page.addInitScript(() => {
      window.__maxRafGap = 0;
      let last = performance.now();
      const tick = (now) => {
        const gap = now - last;
        if (gap > window.__maxRafGap) window.__maxRafGap = gap;
        last = now;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    const resetStall = () => page.evaluate(() => { window.__maxRafGap = 0; });

    // Seed IndexedDB reviews with verified 105-game dataset
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.evaluate(async (seedReviews) => {
      window.localStorage.setItem('occ.interactiveGuide.v1.seen', '1');
      window.localStorage.setItem('openchesscoach.accountOnboarding.v1', JSON.stringify({ completed: true, skipped: true }));
      await new Promise((resolve, reject) => {
        const req = window.indexedDB.open('openchesscoach', 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains('state')) req.result.createObjectStore('state');
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction('state', 'readwrite');
          tx.objectStore('state').put(seedReviews, 'reviews');
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => { db.close(); reject(tx.error); };
        };
        req.onerror = () => reject(req.error);
      });
    }, games);

    // 1. /dna + every sub-tab
    await page.goto(`${BASE_URL}/dna`, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('h1', { timeout: 20000 });
    await page.waitForTimeout(500);
    await resetStall();
    await page.waitForTimeout(150);
    results.push({ route: '/dna (Overview)', ...(await checkVisibleTextAndStall(page, '/dna Overview', failures)) });

    for (const tabName of ['Tactics', 'Openings', 'Blunders', 'Conversion', 'Clock']) {
      await resetStall();
      const clicked = await page.evaluate((name) => {
        const re = new RegExp(name, 'i');
        const btns = Array.from(document.querySelectorAll('button'));
        const target = btns.find((b) => /dna-pillar|pillar/i.test(String(b.className)) && re.test(b.textContent || ''))
          || btns.find((b) => re.test(b.textContent || '') && b.offsetParent !== null);
        if (target) {
          target.click();
          return true;
        }
        return false;
      }, tabName);
      assert.ok(clicked, `[${browserName}] could not find /dna sub-tab button "${tabName}"`);

      if (tabName === 'Tactics') {
        await page.waitForSelector('[data-testid="dna-tactics-loading"], h3:has-text("Do you spot the motif?")', { timeout: 10000 });
        await page.waitForSelector('h3:has-text("Do you spot the motif?")', { timeout: 25000 });
      } else if (tabName === 'Blunders') {
        await page.waitForSelector('[data-testid="dna-blunders-loading"], [data-testid="dna-deep-report-blunders"], h2:has-text("Blunders")', { timeout: 10000 });
        await page.waitForSelector('[data-testid="dna-blunders-loading"]', { state: 'detached', timeout: 25000 });
      } else {
        await page.waitForTimeout(300);
      }

      const snap = await checkVisibleTextAndStall(page, `/dna ${tabName}`, failures);
      results.push({ route: `/dna (${tabName})`, ...snap });

      // Go back to overview
      const backBtn = page.locator('button:has-text("Back"), button:has-text("Overview")').first();
      if (await backBtn.isVisible().catch(() => false)) {
        await backBtn.click();
        await page.waitForTimeout(150);
      }
    }

    // 2. /audit, /openings, /pacing, /library, /review via real SPA navigation
    for (const route of ['/audit', '/openings', '/pacing', '/library', '/review']) {
      await resetStall();
      const t0 = performance.now();
      const navigated = await page.evaluate((targetPath) => {
        const link = Array.from(document.querySelectorAll('a[href]')).find((a) => {
          try { return new URL(a.href).pathname === targetPath; } catch (_e) { return false; }
        });
        if (link) {
          link.click();
          return true;
        }
        window.history.pushState({}, '', targetPath);
        window.dispatchEvent(new PopStateEvent('popstate'));
        return false;
      }, route);
      if (navigated) {
        await page.waitForFunction((p) => window.location.pathname === p, route, { timeout: 10000 }).catch(() => {});
      }
      await page.waitForSelector('h1, main', { timeout: 20000 });
      await page.waitForTimeout(450);
      const elapsed = Math.round(performance.now() - t0);
      const snap = await checkVisibleTextAndStall(page, route, failures);
      results.push({ route: `${route} (${elapsed}ms)`, ...snap });
    }

    console.table(results.map((r) => ({
      route: r.route,
      maxRafGapMs: r.maxRafGap,
      domNodes: r.domNodes,
      heapMB: r.heapMB ?? 'n/a'
    })));

    if (pageErrors.length) failures.push(...pageErrors.map((e) => `pageerror: ${e}`));
    if (consoleErrors.length) failures.push(...consoleErrors.map((e) => `console.error: ${e}`));
  } finally {
    await browser.close();
  }

  return failures;
}

if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
  console.error('apps/web/dist/index.html is missing. Run "npm run build --workspace=@openchesscoach/web" first.');
  process.exit(1);
}

const games = generateRealisticDataset(105);
const realismStats = assertRealisticDataset(games);
console.log('Dataset realism gate PASSED:', JSON.stringify(realismStats));

const viteBin = path.resolve(WEB_DIR, '../../node_modules/vite/bin/vite.js');
const server = spawn(
  process.execPath,
  [viteBin, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
  { cwd: WEB_DIR, stdio: 'ignore' }
);

const allFailures = [];
try {
  await waitForServer(BASE_URL);
  for (const engine of ['firefox', 'chromium']) {
    const errs = await runBrowserScale(engine, games);
    if (errs.length) {
      allFailures.push(...errs.map((e) => `[${engine}] ${e}`));
    }
  }
} finally {
  killTree(server);
}

if (allFailures.length) {
  console.error('\ntest:scale FAILED:\n' + allFailures.map((f) => `  - ${f}`).join('\n'));
  process.exit(1);
}
console.log('\ntest:scale PASSED cleanly on both Firefox (Gecko) and Chromium.');
