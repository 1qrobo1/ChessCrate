import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { resolveChromiumExecutable } from '../../test/chromium-executable.mjs';
import { assertRealisticDataset, generateRealisticDataset } from '../scale/realistic-dataset.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_DIR = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(WEB_DIR, '../..');
const DIST_DIR = path.join(WEB_DIR, 'dist');
const OUT_DIR = path.join(REPO_ROOT, '.visual-review');
const PORT = 4191;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const THEMES = ['forest-club', 'frutiger-aero'];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 }
];

const PLACEHOLDER_RE = /\b(NaN|Infinity|undefined|Lorem ipsum|TBD)\b|\[object Object\]/;

function killTree(child) {
  if (!child || !child.pid) return;
  if (process.platform === 'win32') {
    try {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      return;
    } catch (_err) { /* ignore */ }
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

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function runDomVisualChecks(page, label) {
  return page.evaluate((checkInfo) => {
    const { placeholderPattern } = checkInfo;
    const vw = window.innerWidth;
    const defects = [];

    const isVisible = (el) => {
      if (!el || !(el instanceof HTMLElement)) return false;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };

    const hasVisibleBorder = (style) => {
      const sides = ['Top', 'Right', 'Bottom', 'Left'];
      let count = 0;
      for (const side of sides) {
        const w = parseFloat(style[`border${side}Width`]) || 0;
        const bs = style[`border${side}Style`];
        const bc = style[`border${side}Color`];
        if (w <= 0 || bs === 'none' || bs === 'hidden') continue;
        const m = bc.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
        if (!m || m[4] === undefined || Number(m[4]) > 0.05) count += 1;
      }
      return count;
    };

    // 1. Horizontal overflow
    const docOverflow = document.documentElement.scrollWidth - vw;
    if (docOverflow > 2) {
      defects.push({ type: 'horizontal-overflow', detail: `scrollWidth=${document.documentElement.scrollWidth} > viewport=${vw} (+${docOverflow}px)` });
    }

    // 2. Placeholder / NaN text leaks
    const bodyText = document.body.innerText || '';
    const leak = bodyText.match(new RegExp(placeholderPattern));
    if (leak) {
      defects.push({ type: 'placeholder-leak', detail: `Visible text contains "${leak[0]}"` });
    }

    // 3. Vertical dead-space bloat on text/notice banners & alerts
    const bannerSelectors = '.library-limit-warning, [role="status"], [role="alert"], .occ-empty-demo-strip, .library-controls .library-limit-warning';
    const seenBanners = new Set();
    for (const el of document.querySelectorAll(bannerSelectors)) {
      if (seenBanners.has(el) || !isVisible(el)) continue;
      seenBanners.add(el);
      if (el.closest('canvas, svg')) continue;
      const rect = el.getBoundingClientRect();
      if (rect.height < 140) continue; // Only check potentially bloated banners

      // Compute vertical span of actual leaf text/control nodes inside
      let minTop = Infinity;
      let maxBottom = -Infinity;
      let totalChildHeight = 0;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT);
      let node;
      while ((node = walker.nextNode())) {
        if (node instanceof HTMLElement && isVisible(node)) {
          const tag = node.tagName;
          const isLeafControl = tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'A'
            || (node.children.length === 0 && (node.textContent || '').trim().length > 0);
          if (isLeafControl) {
            const cr = node.getBoundingClientRect();
            minTop = Math.min(minTop, cr.top);
            maxBottom = Math.max(maxBottom, cr.bottom);
            totalChildHeight += cr.height;
          }
        }
      }
      if (maxBottom > minTop && totalChildHeight > 0) {
        // Approximate distinct line height via bounding span vs actual content
        const contentHeight = Math.min(rect.height, Math.max(totalChildHeight / Math.max(1, el.children.length > 2 ? 1.5 : 1), 24));
        const emptyInternal = rect.height - contentHeight;
        if (rect.height > contentHeight * 2.5 && emptyInternal > 120) {
          defects.push({
            type: 'vertical-bloat',
            selector: el.className || el.tagName,
            detail: `Banner height=${Math.round(rect.height)}px vs est. content=${Math.round(contentHeight)}px (empty=${Math.round(emptyInternal)}px)`
          });
        }
      }
    }

    // 4. Double-nested visible input borders (require >= 3 visible sides on both parent & input so stepper L/R dividers are not flagged)
    for (const input of document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="hidden"])')) {
      if (!isVisible(input)) continue;
      const inStyle = getComputedStyle(input);
      if (hasVisibleBorder(inStyle) < 3) continue;
      const parent = input.parentElement;
      if (!parent || !isVisible(parent)) continue;
      const pStyle = getComputedStyle(parent);
      if (hasVisibleBorder(pStyle) < 3) continue;
      const padL = parseFloat(pStyle.paddingLeft) || 0;
      const padR = parseFloat(pStyle.paddingRight) || 0;
      const padT = parseFloat(pStyle.paddingTop) || 0;
      const padB = parseFloat(pStyle.paddingBottom) || 0;
      if (Math.min(padL, padR, padT, padB) <= 12) {
        defects.push({
          type: 'double-input-border',
          selector: `${parent.className || parent.tagName} > input`,
          detail: `Bordered input inside bordered parent (padding ${Math.round(padT)}/${Math.round(padR)}/${Math.round(padB)}/${Math.round(padL)}px)`
        });
      }
    }

    // 5. Viewport & overflow-hidden parent-edge clipping on headers, stat pills, buttons, badges
    const clipTargets = document.querySelectorAll('header .occ-metric-tile, .occ-layout-head .occ-metric-tile, .occ-layout-head-titles, .occ-layout-actions button, .occ-layout-head h1');
    for (const el of clipTargets) {
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.top < -1 || r.left < -1 || r.right > vw + 1) {
        defects.push({
          type: 'viewport-clip',
          selector: el.className || el.tagName,
          detail: `rect=(top:${Math.round(r.top)}, left:${Math.round(r.left)}, right:${Math.round(r.right)}) vw=${vw}`
        });
      }
      let p = el.parentElement;
      while (p && p !== document.body) {
        const ps = getComputedStyle(p);
        if (ps.overflow === 'hidden' || ps.overflowY === 'hidden' || ps.overflowX === 'hidden') {
          const pr = p.getBoundingClientRect();
          if (r.top < pr.top - 2 || r.bottom > pr.bottom + 2 || r.right > pr.right + 2 || r.left < pr.left - 2) {
            defects.push({
              type: 'parent-clip',
              selector: `${el.className || el.tagName} inside ${p.className || p.tagName}`,
              detail: `child=(${Math.round(r.top)}..${Math.round(r.bottom)}, ${Math.round(r.left)}..${Math.round(r.right)}) clipped by (${Math.round(pr.top)}..${Math.round(pr.bottom)}, ${Math.round(pr.left)}..${Math.round(pr.right)})`
            });
          }
          break;
        }
        p = p.parentElement;
      }
    }

    return {
      domNodes: document.getElementsByTagName('*').length,
      scrollHeight: document.documentElement.scrollHeight,
      defects,
      warningHeight: (() => {
        const w = document.querySelector('.library-limit-warning');
        return w ? Math.round(w.getBoundingClientRect().height) : null;
      })(),
      controlsWidth: (() => {
        const c = document.querySelector('.library-controls');
        return c ? Math.round(c.getBoundingClientRect().width) : null;
      })(),
      listWidth: (() => {
        const l = document.querySelector('.library-list');
        return l ? Math.round(l.getBoundingClientRect().width) : null;
      })(),
      headerMetricTop: (() => {
        const m = document.querySelector('.occ-layout-head .occ-metric-tile');
        return m ? Math.round(m.getBoundingClientRect().top) : null;
      })()
    };
  }, { label, placeholderPattern: PLACEHOLDER_RE.source });
}

async function seedApp(page, games, theme) {
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.evaluate(async ({ seedReviews, uiTheme }) => {
    window.localStorage.setItem('occ.interactiveGuide.v1.seen', '1');
    window.localStorage.setItem('openchesscoach.accountOnboarding.v1', JSON.stringify({ completed: true, skipped: true }));
    window.localStorage.setItem('openchesscoach.libraryLimit', '100');
    window.localStorage.setItem('openchesscoach.uiStyle', uiTheme);
    document.documentElement.setAttribute('data-ui-style', uiTheme);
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
  }, { seedReviews: games, uiTheme: theme });
}

async function navigateSpa(page, targetPath) {
  await page.evaluate((p) => {
    const link = Array.from(document.querySelectorAll('a[href]')).find((a) => {
      try { return new URL(a.href).pathname === p; } catch (_e) { return false; }
    });
    if (link) {
      link.click();
    } else {
      window.history.pushState({}, '', p);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  }, targetPath);
  await page.waitForFunction((p) => window.location.pathname === p, targetPath, { timeout: 10000 }).catch(() => {});
  await page.waitForSelector('h1, main', { timeout: 20000 });
  await page.waitForTimeout(450);
}

async function main() {
  const args = process.argv.slice(2);
  const onlyArg = args.find((a) => a.startsWith('--only='))?.slice(7);
  const outSub = args.find((a) => a.startsWith('--subdir='))?.slice(9) || '';
  const targetDir = outSub ? path.join(OUT_DIR, outSub) : OUT_DIR;

  if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
    console.error('apps/web/dist/index.html is missing. Run "npm run build --workspace=@openchesscoach/web" first.');
    process.exit(1);
  }

  mkdirSync(targetDir, { recursive: true });
  const games = generateRealisticDataset(105);
  assertRealisticDataset(games);

  const viteBin = path.resolve(WEB_DIR, '../../node_modules/vite/bin/vite.js');
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
    { cwd: WEB_DIR, stdio: 'ignore' }
  );

  const manifest = {
    generatedAt: new Date().toISOString(),
    dataset: { games: games.length, libraryTarget: 100 },
    entries: [],
    totalDefects: 0
  };

  try {
    await waitForServer(BASE_URL);
    const browser = await chromium.launch({
      headless: true,
      executablePath: resolveChromiumExecutable() || undefined
    });

    try {
      const themesToRun = onlyArg === 'library-before' ? ['forest-club'] : THEMES;
      for (const theme of themesToRun) {
        for (const vp of VIEWPORTS) {
          const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
          const page = await context.newPage();
          await page.route(/^https:\/\/(api\.chess\.com|lichess\.org|explorer\.lichess\.org)\//, (route) => route.abort());

          await seedApp(page, games, theme);
          await page.goto(`${BASE_URL}/library`, { waitUntil: 'domcontentloaded', timeout: 30000 });
          await page.waitForSelector('[data-testid="library-page"]', { timeout: 20000 });
          // Hydration race: on mobile the screenshot sometimes fired before
          // IndexedDB reviews were merged into the list, capturing a skeleton.
          await page.waitForFunction((expected) => {
            const rows = document.querySelectorAll('.library-row').length;
            const meta = (document.querySelector('.library-list .occ-rail-section-meta')?.textContent || '').trim();
            return rows > 0 && meta === `${expected} shown`;
          }, games.length, { timeout: 15000 }).catch(() => {});
          await page.waitForTimeout(800);

          const capture = async (slug, label) => {
            const filename = `${theme}__${vp.name}__${slug}.png`;
            const filePath = path.join(targetDir, filename);
            const metrics = await runDomVisualChecks(page, label);
            await page.screenshot({ path: filePath, fullPage: false });
            manifest.entries.push({
              file: outSub ? `${outSub}/${filename}` : filename,
              theme,
              viewport: `${vp.width}x${vp.height}`,
              route: label,
              ...metrics
            });
            manifest.totalDefects += metrics.defects.length;
            const status = metrics.defects.length ? `FAIL (${metrics.defects.length})` : 'PASS';
            console.log(`[${status}] ${filename}${metrics.warningHeight != null ? ` warningH=${metrics.warningHeight}px` : ''}${metrics.controlsWidth != null ? ` ctrlW=${metrics.controlsWidth}/listW=${metrics.listWidth}` : ''}`);
            for (const d of metrics.defects) {
              console.log(`   -> ${d.type}: ${d.detail}${d.selector ? ` (${d.selector})` : ''}`);
            }
          };

          await capture('library', '/library (over-target)');

          if (onlyArg !== 'library-before') {
            await navigateSpa(page, '/dashboard');
            await capture('dashboard', '/dashboard');

            await navigateSpa(page, '/review');
            if (vp.name === 'mobile') {
              // On phones /review opens the games list. Tap a reviewed game so
              // the capture shows the mobile summary screen with calibrated
              // Game Rating + Game Quality for both colours, then verify both
              // are actually rendered and that the tap explanation stays in
              // the 390px viewport before screenshotting.
              const reviewedRow = page.locator('.gr-game-row[aria-label*="Reviewed"]').first();
              await reviewedRow.waitFor({ state: 'visible', timeout: 15000 });
              await reviewedRow.click();
              await page.waitForSelector('.review-summary-screen [data-testid="review-game-metrics"]', { timeout: 15000 });
              // Global button page-enter motion fades buttons in from opacity 0;
              // wait for the settled values before asserting visibility.
              await page.waitForFunction(() => {
                const ids = ['summary-game-rating-w', 'summary-game-rating-b', 'summary-game-quality-w', 'summary-game-quality-b'];
                return ids.every((id) => {
                  const el = document.querySelector(`.review-summary-screen [data-testid="${id}"]`);
                  if (!el) return false;
                  const rect = el.getBoundingClientRect();
                  return rect.width > 0 && rect.height > 0 && Number(getComputedStyle(el).opacity) > 0;
                });
              }, { timeout: 5000 });
              const metricsState = await page.evaluate(() => {
                const block = document.querySelector('.review-summary-screen [data-testid="review-game-metrics"]');
                if (!block) return { ok: false, rows: [], reason: 'missing review-game-metrics' };
                const ids = ['summary-game-rating-w', 'summary-game-rating-b', 'summary-game-quality-w', 'summary-game-quality-b'];
                const rows = ids.map((id) => {
                  const el = block.querySelector(`[data-testid="${id}"]`);
                  if (!el) return { id, visible: false };
                  const style = getComputedStyle(el);
                  const rect = el.getBoundingClientRect();
                  return {
                    id,
                    visible: rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) > 0,
                    inViewport: rect.left >= -1 && rect.right <= window.innerWidth + 1,
                    text: (el.textContent || '').trim()
                  };
                });
                const blockRect = block.getBoundingClientRect();
                return {
                  ok: rows.every((row) => row.visible && row.inViewport && row.text && row.text !== '—' && row.text !== '?')
                    && blockRect.left >= -1 && blockRect.right <= window.innerWidth + 1,
                  rows,
                  block: { left: Math.round(blockRect.left), right: Math.round(blockRect.right) },
                  vw: window.innerWidth
                };
              });
              if (!metricsState.ok) throw new Error(`Mobile /review metrics not visibly rendered: ${JSON.stringify(metricsState)}`);
              const ratingTrigger = page.locator('.review-summary-screen [data-testid="summary-game-rating-b"]');
              await ratingTrigger.click();
              await page.waitForSelector('.review-summary-screen [data-testid="review-game-metric-explainer"]', { timeout: 5000 });
              const explainerState = await page.evaluate(() => {
                const el = document.querySelector('.review-summary-screen [data-testid="review-game-metric-explainer"]');
                if (!el) return { ok: false, reason: 'missing explainer' };
                const style = getComputedStyle(el);
                const rect = el.getBoundingClientRect();
                return {
                  ok: rect.width > 10 && rect.height > 10 && style.visibility !== 'hidden' && Number(style.opacity) > 0
                    && rect.left >= -1 && rect.right <= window.innerWidth + 1 && (el.textContent || '').trim().length > 20,
                  left: Math.round(rect.left),
                  right: Math.round(rect.right),
                  text: (el.textContent || '').trim().slice(0, 80)
                };
              });
              if (!explainerState.ok) throw new Error(`Mobile /review tap explanation not visible/in bounds: ${JSON.stringify(explainerState)}`);
              await ratingTrigger.click();
              await page.waitForSelector('.review-summary-screen [data-testid="review-game-metric-explainer"]', { state: 'detached', timeout: 5000 });
              await page.waitForTimeout(250);
            }
            await capture('review', vp.name === 'mobile' ? '/review (mobile summary)' : '/review');

            await navigateSpa(page, '/dna');
            await capture('dna-overview', '/dna (Overview)');

            // Tactics tab
            const tacticsBtn = page.locator('[data-testid="dna-tab-tactics"]').first();
            if (await tacticsBtn.isVisible().catch(() => false)) {
              await tacticsBtn.click();
              await page.waitForSelector('[data-testid="dna-tactics-loading"], h3:has-text("Do you spot the motif?")', { timeout: 10000 }).catch(() => {});
              await page.waitForSelector('[data-testid="dna-tactics-loading"]', { state: 'detached', timeout: 25000 }).catch(() => {});
              await page.waitForTimeout(250);
              await capture('dna-tactics', '/dna (Tactics)');
            }

            // Blunders tab
            const blundersBtn = page.locator('[data-testid="dna-tab-blunders"]').first();
            if (await blundersBtn.isVisible().catch(() => false)) {
              await blundersBtn.click();
              await page.waitForSelector('[data-testid="dna-blunders-loading"]', { state: 'detached', timeout: 25000 }).catch(() => {});
              await page.waitForTimeout(250);
              await capture('dna-blunders', '/dna (Blunders)');
            }

            await navigateSpa(page, '/audit');
            await capture('audit', '/audit');

            await navigateSpa(page, '/openings');
            await capture('openings', '/openings');

            await navigateSpa(page, '/pacing');
            await capture('pacing', '/pacing');

            await navigateSpa(page, '/settings');
            await capture('settings', '/settings');
          }

          await context.close();
        }
      }
    } finally {
      await browser.close();
    }
  } finally {
    killTree(server);
  }

  writeFileSync(path.join(targetDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

  // Build HTML contact sheet for quick human & reviewer scanning
  const cards = manifest.entries.map((e) => {
    const cls = e.defects.length ? 'fail' : 'pass';
    const defectHtml = e.defects.length
      ? `<ul class="defects">${e.defects.map((d) => `<li><b>${escapeHtml(d.type)}:</b> ${escapeHtml(d.detail)}</li>`).join('')}</ul>`
      : '<p class="ok">No mechanical defects detected.</p>';
    return `<article class="card ${cls}">
      <div class="meta"><strong>${escapeHtml(e.route)}</strong><span>${escapeHtml(e.theme)} · ${escapeHtml(e.viewport)}</span></div>
      <a href="${escapeHtml(path.basename(e.file))}" target="_blank"><img src="${escapeHtml(path.basename(e.file))}" alt="${escapeHtml(e.route)} ${escapeHtml(e.theme)}" loading="lazy" /></a>
      <div class="stats">dom=${e.domNodes}${e.warningHeight != null ? ` · warningH=${e.warningHeight}px` : ''}${e.controlsWidth != null ? ` · ctrlW=${e.controlsWidth}/${e.listWidth}px` : ''}${e.headerMetricTop != null ? ` · metricTop=${e.headerMetricTop}px` : ''}</div>
      ${defectHtml}
    </article>`;
  }).join('\n');

  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" /><title>ChessCrate Visual Review Contact Sheet</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 20px; background: #0f1211; color: #e8ecea; }
  h1 { margin: 0 0 6px; font-size: 20px; }
  .summary { color: #9fb0a7; margin: 0 0 20px; font-size: 13px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(380px, 1fr)); gap: 16px; }
  .card { background: #171c1a; border: 1px solid #2b3530; border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
  .card.fail { border-color: #d95c5c; }
  .card.pass { border-color: #2f5b46; }
  .meta { display: flex; justify-content: space-between; font-size: 13px; gap: 8px; }
  .meta span { color: #9fb0a7; font-size: 12px; }
  img { width: 100%; border-radius: 6px; border: 1px solid #2b3530; display: block; background: #000; }
  .stats { font-family: ui-monospace, monospace; font-size: 11px; color: #9fb0a7; }
  .ok { color: #7ee3b0; font-size: 12px; margin: 0; }
  .defects { margin: 0; padding-left: 16px; color: #ff9c9c; font-size: 12px; }
</style></head>
<body>
  <h1>ChessCrate Visual Review (${manifest.entries.length} captures)</h1>
  <p class="summary">Dataset: ${manifest.dataset.games} games (target ${manifest.dataset.libraryTarget}) · Total mechanical defects: ${manifest.totalDefects} · Generated ${escapeHtml(manifest.generatedAt)}</p>
  <div class="grid">${cards}</div>
</body></html>`;
  writeFileSync(path.join(targetDir, 'index.html'), html);

  console.log(`\nVisual audit complete: ${manifest.entries.length} screenshots, ${manifest.totalDefects} defects -> ${path.join(targetDir, 'index.html')}`);
  if (manifest.totalDefects > 0 && onlyArg !== 'library-before') {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
