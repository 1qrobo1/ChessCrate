/**
 * Permanent 3-theme x 3-viewport layout, copy, geometry, and review-toast sweep.
 *
 * Usage (from the repo root, after `npm run build --workspace=@openchesscoach/web`):
 *   node apps/web/test/layout-sweep.mjs
 *   npm run sweep:layout --workspace=@openchesscoach/web
 *
 * Optional env vars:
 *   SWEEP_PORT=4192                              port for the local `vite preview` server
 *   SWEEP_OUT=<dir>                              report + screenshot folder (default: os.tmpdir()/occ-layout-sweep)
 *   SWEEP_STYLES=forest-club,...                 run only these style ids (default: all three)
 *   SWEEP_VIEWPORTS=1440x900,1280x800,390x844    run only these viewports (default: all three)
 *
 * It starts `vite preview` against the built dist/, visits all 43 URLs (the 41
 * concrete routes + 2 redirects) in forest-club, frutiger-aero, and
 * bauhaus-1925 at 1440x900, 1280x800 and 390x844, and writes one JSON report
 * per theme/viewport into SWEEP_OUT. The full viewports (1440x900, 390x844)
 * run every check, including board/heatmap size, desktop board fold, and the
 * seeded background-review toast (compact width, transparent dock). The
 * 1280x800 pass is geometry-only: it runs the layout, copy, overflow, nested
 * card, and geometry-detector checks, and skips the viewport-tuned size, fold,
 * and toast assertions.
 *
 * Two permanent desktop geometry detectors run at 1440x900 and 1280x800:
 *   - Orphan Bento Detector: fails when a visible multi-column card/tile grid
 *     (>= 3 columns) ends with a single narrow child (< 60% of the grid width).
 *     Grids marked with data-sweep-exempt="orphan-bento" (dynamic search/filter
 *     result grids) are excluded.
 *   - Split-Column Dead Space Detector: fails when a two-column layout has one
 *     column more than 2.2x taller than its sibling and the shorter column is
 *     not position: sticky, or an ancestor between it and the scroll container
 *     blocks sticky with overflow hidden/auto/scroll.
 * Exit code is 1 when any check fails.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { resolveChromiumExecutable } from './chromium-executable.mjs';
import { isCloudflareRumConsoleNoise } from './console-noise.mjs';

// `npm test` runs `node --test`, which collects every .mjs file under test/.
// Exit cleanly when collected as a test file; run this sweep directly:
//   node apps/web/test/layout-sweep.mjs
if (process.env.NODE_TEST_CONTEXT) {
  process.exit(0);
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(HERE, '..');
const ROOT = path.resolve(WEB_ROOT, '../..');

const EXECUTABLE_PATH = resolveChromiumExecutable();
if (!EXECUTABLE_PATH) {
  console.error('Playwright Chromium is not installed.');
  process.exit(1);
}

const PORT = Number(process.env.SWEEP_PORT || 4192);
const BASE = `http://127.0.0.1:${PORT}`;
const OUT_DIR = process.env.SWEEP_OUT || path.join(os.tmpdir(), 'occ-layout-sweep');
mkdirSync(OUT_DIR, { recursive: true });

const ROUTES = [
  '/', '/dashboard', '/telemetry', '/prophylaxis', '/audit', '/pacing', '/visualization',
  '/openings', '/opening', '/opening-weakness', '/woodpecker', '/mate-drill', '/quiet-moves',
  '/eval-drill', '/intuition-storm', '/maneuvers', '/endgames', '/sandbox', '/matrix',
  '/review', '/immersive-review', '/daily', '/library', '/puzzles', '/shield',
  '/training', '/conversion', '/analysis', '/puzzle-analysis', '/coach', '/sparring',
  '/leaderboard', '/dna', '/account', '/courses', '/styles', '/settings',
  '/settings/review', '/settings/accounts', '/settings/data', '/settings/appearance',
  '/settings/coach', '/settings/navigation'
];

const BOARD_ROUTES = new Set([
  '/telemetry', '/prophylaxis', '/audit', '/visualization', '/eval-drill', '/intuition-storm',
  '/maneuvers', '/endgames', '/sandbox', '/analysis', '/sparring', '/puzzle-analysis',
  '/woodpecker', '/mate-drill', '/quiet-moves', '/puzzles', '/shield', '/training', '/conversion'
]);
const REVIEW_ROUTES = new Set(['/review', '/immersive-review']);
const HUB_ROUTES = new Set([
  '/dashboard', '/library', '/openings', '/opening-weakness', '/matrix', '/dna', '/pacing', '/daily',
  '/courses', '/leaderboard'
]);
const FOCUSED_ROUTES = new Set([
  '/styles',
  '/account', '/settings', '/settings/review', '/settings/accounts', '/settings/data',
  '/settings/appearance', '/settings/coach', '/settings/navigation', '/coach'
]);
const REDIRECT_ROUTES = new Map([['/', 'hub'], ['/opening', 'hub']]);
const EXPECTED_LAYOUT = new Map(ROUTES.map((route) => [
  route,
  REDIRECT_ROUTES.get(route)
    || (REVIEW_ROUTES.has(route) ? 'review' : BOARD_ROUTES.has(route) ? 'board' : HUB_ROUTES.has(route) ? 'hub' : FOCUSED_ROUTES.has(route) ? 'focused' : null)
]));
const NO_BOARD_OK = new Set(['/visualization', '/puzzle-analysis']);

const BANNED_SOURCES = [
  'onboarding', 'intermission', 'coral', 'progressive disclosure', '\\bbento\\b', 'tabular',
  'telemetry', 'apple hig', '\\blinear\\b', '\\bstripe\\b', 'raycast', '\\bwasm\\b',
  'webassembly', 'indexeddb', 'worker pool', 'zero-latency', 'above the fold', 'command strip',
  'microcopy', 'workspace consistency', '\\bprimitive(s)?\\b', '\\bsurface(s)?\\b',
  'no login wall', '100% local', 'live streamed', 'live blunders', 'live mistake', 'live review',
  'zero cloud', 'eviction guard', 'best-effort quota', '\\bhydrated\\b', '\\bstreamed\\b', '\\blocalstorage\\b',
  '\\bcentipawns?\\b', '\\bcp loss\\b', '\\btrap triggered\\b'
];

const ALL_STYLES = ['forest-club', 'frutiger-aero', 'bauhaus-1925'];
// Full sweep viewports (all layout, copy, board-size and toast checks).
const FULL_VIEWPORTS = [[1440, 900], [390, 844]];
// Geometry-only viewport for the permanent orphan-bento and split-column
// dead-space detectors (board-size, board-fold and heatmap-size expectations
// and the review toast are tuned for the full 1440x900 / 390x844 viewports).
const GEOMETRY_VIEWPORTS = [[1280, 800]];
const STYLE_FILTER = String(process.env.SWEEP_STYLES || '').split(',').map((entry) => entry.trim()).filter(Boolean);
const VIEWPORT_FILTER = String(process.env.SWEEP_VIEWPORTS || '').split(',').map((entry) => entry.trim()).filter(Boolean);
const STYLES = STYLE_FILTER.length ? ALL_STYLES.filter((style) => STYLE_FILTER.includes(style)) : ALL_STYLES;
const REQUESTED_VIEWPORTS = VIEWPORT_FILTER.length
  ? VIEWPORT_FILTER.map((entry) => entry.split('x').map(Number)).filter(([w, h]) => w > 0 && h > 0)
  : [...FULL_VIEWPORTS, ...GEOMETRY_VIEWPORTS];
const RUNS = REQUESTED_VIEWPORTS.map(([vw, vh]) => ({
  vw,
  vh,
  geometryOnly: !FULL_VIEWPORTS.some(([w, h]) => w === vw && h === vh)
}));
const UNKNOWN_STYLES = STYLE_FILTER.filter((style) => !ALL_STYLES.includes(style));
if (UNKNOWN_STYLES.length) {
  console.error(`Unknown SWEEP_STYLES value(s): ${UNKNOWN_STYLES.join(', ')}. Allowed: ${ALL_STYLES.join(', ')}`);
  process.exit(1);
}
if (VIEWPORT_FILTER.length && REQUESTED_VIEWPORTS.length !== VIEWPORT_FILTER.length) {
  console.error(`Invalid SWEEP_VIEWPORTS value(s): ${process.env.SWEEP_VIEWPORTS}. Use WIDTHxHEIGHT pairs such as 1440x900,1280x800,390x844.`);
  process.exit(1);
}

const rootViteBin = path.join(ROOT, 'node_modules/vite/bin/vite.js');
const viteBin = existsSync(rootViteBin) ? rootViteBin : path.join(WEB_ROOT, 'node_modules/vite/bin/vite.js');
const server = spawn(
  process.execPath,
  [viteBin, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
  { cwd: WEB_ROOT, stdio: 'ignore' }
);

async function waitForServer(url, timeoutMs = 20_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try { const res = await fetch(url); if (res.ok) return; } catch { /* retry */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Preview server did not start. Run `npm run build --workspace=@openchesscoach/web` first.');
}

function isTransparent(color) {
  return color === 'transparent' || color === 'rgba(0, 0, 0, 0)';
}

async function seedCompletedReviews(page) {
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const request = indexedDB.open('openchesscoach-bg-review-queue', 1);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains('jobs')) database.createObjectStore('jobs', { keyPath: 'id' });
        if (!database.objectStoreNames.contains('blunders')) database.createObjectStore('blunders', { keyPath: 'id' });
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('jobs', 'readwrite');
      const store = tx.objectStore('jobs');
      store.put({
        id: 'sweep-toast-1', status: 'completed', enqueuedAt: Date.now() - 240000, completedAt: Date.now() - 180000,
        pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6', white: 'Paul Morphy', black: 'Duke Karl & Count Isouard', provider: 'pgn'
      });
      store.put({
        id: 'sweep-toast-2', status: 'completed', enqueuedAt: Date.now() - 120000, completedAt: Date.now() - 60000,
        pgn: '1. d4 d5 2. c4 e6 3. Nc3 Nf6', white: 'Garry Kasparov', black: 'Deep Blue', provider: 'pgn'
      });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
}

async function checkReviewToast(browser, styleId, vw, vh, route = '/dashboard') {
  const isMobile = vw <= 760;
  const context = await browser.newContext({ viewport: { width: vw, height: vh } });
  await context.addInitScript((style) => {
    localStorage.setItem('openchesscoach.accountOnboarding.v1', JSON.stringify({ completed: true, skipped: false }));
    localStorage.setItem('openchesscoach.interactiveGuide.v1', JSON.stringify({ completed: true, dismissed: true }));
    localStorage.setItem('occ.interactiveGuide.v1.seen', '1');
    localStorage.setItem('openchesscoach.aiSettings', JSON.stringify({
      setupComplete: true, enabled: false, provider: 'local',
      features: { coachChat: true, puzzleHints: true, puzzleExplanations: true }
    }));
    localStorage.setItem('occ_beta_notice_v1_dismissed', '1');
    localStorage.setItem('openchesscoach.uiStyle', style);
  }, styleId);
  const page = await context.newPage();
  await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await seedCompletedReviews(page);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 30000 });
  const appeared = await page.waitForSelector('[data-testid="background-review-pill"]', { timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  await page.waitForTimeout(300);

  const info = await page.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), left: +r.left.toFixed(1), right: +r.right.toFixed(1), top: +r.top.toFixed(1), bottom: +r.bottom.toFixed(1) };
    };
    const pill = document.querySelector('[data-testid="background-review-pill"]');
    const dock = document.querySelector('[data-testid="background-review-dock"]');
    const pillCs = pill ? getComputedStyle(pill) : null;
    const dockCs = dock ? getComputedStyle(dock) : null;
    const text = pill?.querySelector('.occ-bg-review-pill-text')?.textContent?.trim() || '';
    // Toast ancestors: walk from the pill's wrapper up to <html>. Only app
    // chrome (html/body/#root/.app-shell/.main/.workspace-screen) is skipped;
    // every other wrapper counts as toast-dedicated. No such ancestor may span
    // > 80% of the viewport with a painted background or backdrop-filter, or
    // carry a border/shadow.
    const toastAncestors = [];
    let el = pill?.parentElement || null;
    while (el && el !== document.documentElement) {
      const cls = typeof el.className === 'string' ? el.className : '';
      const classTokens = cls.split(/\s+/).filter(Boolean);
      const isChrome = el === document.body || el.id === 'root'
        || classTokens.includes('app-shell') || classTokens.includes('main') || classTokens.includes('workspace-screen');
      if (!isChrome) {
        const cs = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        toastAncestors.push({
          tag: el.tagName.toLowerCase(),
          cls: cls.slice(0, 80),
          width: +rect.width.toFixed(1),
          spans: rect.width > window.innerWidth * 0.8,
          background: cs.backgroundColor,
          backdropFilter: cs.backdropFilter || cs.webkitBackdropFilter || 'none',
          borderTop: cs.borderTopWidth,
          borderBottom: cs.borderBottomWidth,
          boxShadow: cs.boxShadow,
          pointerEvents: cs.pointerEvents
        });
      }
      el = el.parentElement;
    }
    const hitEl = document.elementFromPoint(120, window.innerHeight - 24);
    const toastSelector = '[data-testid="background-review-dock"], .occ-bg-review-dock, [data-testid="background-review-pill"], .occ-bg-review-pill, [data-testid="codebase-export-toast"], .occ-export-toast, [data-testid*="toast"], [class*="toast"]';
    const hit = hitEl ? {
      tag: hitEl.tagName.toLowerCase(),
      cls: (typeof hitEl.className === 'string' ? hitEl.className : '').slice(0, 80),
      id: hitEl.id || '',
      inToast: Boolean(hitEl.closest(toastSelector))
    } : null;
    return {
      viewport: { w: window.innerWidth, h: window.innerHeight },
      viewportMode: document.documentElement.dataset.viewportMode || '',
      pill: box(pill),
      dock: box(dock),
      tabbar: box(document.querySelector('.occ-mobile-tabbar')),
      text,
      pillBackground: pillCs?.backgroundColor ?? null,
      pillBorder: pillCs ? `${pillCs.borderTopWidth} ${pillCs.borderTopStyle} ${pillCs.borderTopColor}` : null,
      pillRadius: pillCs?.borderTopLeftRadius ?? null,
      pillPointerEvents: pillCs?.pointerEvents ?? null,
      dockBackground: dockCs?.backgroundColor ?? null,
      dockBackgroundImage: dockCs?.backgroundImage ?? null,
      dockBackdropFilter: dockCs?.backdropFilter || dockCs?.webkitBackdropFilter || 'none',
      dockBorderTop: dockCs?.borderTopWidth ?? null,
      dockBorderBottom: dockCs?.borderBottomWidth ?? null,
      dockBoxShadow: dockCs?.boxShadow ?? null,
      dockPointerEvents: dockCs?.pointerEvents ?? null,
      dockPosition: dockCs?.position ?? null,
      dockInMain: Boolean(dock?.closest('main')),
      toastAncestors,
      hit,
      overflow: document.documentElement.scrollWidth - window.innerWidth
    };
  });

  const shot = path.join(OUT_DIR, `toast-${styleId}-${route.replace(/\//g, '')}-${vw}x${vh}.png`);
  await page.screenshot({ path: shot });
  await context.close();

  const failures = [];
  const mobileMode = info.viewportMode === 'mobile' || isMobile;
  if (!appeared || !info.pill) {
    failures.push('review toast did not appear');
  } else {
    if (info.pill.w > 560) failures.push(`toast too wide: ${info.pill.w}px > 560px`);
    if (info.pill.w >= vw - 16) failures.push(`toast is full-width: ${info.pill.w}px vs viewport ${vw}px`);
    if (mobileMode && (info.pill.left < 0 || info.pill.right > vw)) failures.push(`toast outside viewport: ${info.pill.left}..${info.pill.right}`);
    if (info.dockPosition !== 'fixed') failures.push(`toast wrapper is in document flow: position=${info.dockPosition}`);
    if (info.dockInMain) failures.push('toast wrapper is inside <main>');
    if (info.dock && info.pill && info.dock.w > info.pill.w + 1) failures.push(`toast wrapper wider than pill: ${info.dock.w}px vs ${info.pill.w}px`);
    if (!isTransparent(info.dockBackground)) failures.push(`dock background is not transparent: ${info.dockBackground}`);
    if (info.dockBackgroundImage && info.dockBackgroundImage !== 'none') failures.push(`dock background-image=${info.dockBackgroundImage}`);
    if (info.dockBackdropFilter && info.dockBackdropFilter !== 'none') failures.push(`dock backdrop-filter=${info.dockBackdropFilter}`);
    if (info.dockBoxShadow && info.dockBoxShadow !== 'none') failures.push(`dock box-shadow=${info.dockBoxShadow}`);
    if (info.dockBorderTop !== '0px' || info.dockBorderBottom !== '0px') failures.push(`dock has a border: top=${info.dockBorderTop} bottom=${info.dockBorderBottom}`);
    if (info.dockPointerEvents !== 'none') failures.push(`dock pointer-events=${info.dockPointerEvents}`);
    if (info.pillPointerEvents !== 'auto') failures.push(`toast pointer-events=${info.pillPointerEvents}`);
    if (isTransparent(info.pillBackground)) failures.push('toast background is transparent');
    for (const ancestor of info.toastAncestors || []) {
      const painted = !isTransparent(ancestor.background) || (ancestor.backdropFilter && ancestor.backdropFilter !== 'none');
      if (ancestor.spans && painted) {
        failures.push(`toast-dedicated ancestor ${ancestor.cls || ancestor.tag} spans ${ancestor.width}px (>80% of ${vw}px) with background=${ancestor.background} backdrop-filter=${ancestor.backdropFilter}`);
      }
      if (ancestor.borderTop !== '0px' || ancestor.borderBottom !== '0px') {
        failures.push(`toast-dedicated ancestor ${ancestor.cls || ancestor.tag} has border top=${ancestor.borderTop} bottom=${ancestor.borderBottom}`);
      }
      if (ancestor.boxShadow && ancestor.boxShadow !== 'none') {
        failures.push(`toast-dedicated ancestor ${ancestor.cls || ancestor.tag} has box-shadow ${ancestor.boxShadow.slice(0, 60)}`);
      }
    }
    if (mobileMode) {
      if (info.pill.bottom > vh - 70) failures.push(`toast sits inside mobile nav clearance: bottom=${info.pill.bottom}px of ${vh}px`);
      if (info.pill.right > vw - 8) failures.push(`toast right edge=${info.pill.right}px`);
      if (info.tabbar) {
        const overlaps = info.pill.left < info.tabbar.right && info.pill.right > info.tabbar.left
          && info.pill.top < info.tabbar.bottom && info.pill.bottom > info.tabbar.top;
        if (overlaps) failures.push(`toast overlaps mobile tab bar: pill bottom=${info.pill.bottom} tabbar top=${info.tabbar.top}`);
      }
    } else {
      if (Math.abs((vw - info.pill.right) - 16) > 1) failures.push(`toast not anchored 16px from right: right=${info.pill.right}`);
      if (Math.abs((vh - info.pill.bottom) - 16) > 1) failures.push(`toast not anchored 16px from bottom: bottom=${info.pill.bottom}`);
      if (!info.hit) failures.push('elementFromPoint(120, vh-24) returned nothing');
      else if (info.hit.inToast) failures.push(`elementFromPoint(120, vh-24) hit toast wrapper: ${info.hit.tag}.${info.hit.cls}`);
    }
    if (info.overflow > 0) failures.push(`toast state overflow=${info.overflow}px`);
  }
  return { ...info, route, appeared, screenshot: shot, failures };
}

try {
  await waitForServer(BASE);
  const browser = await chromium.launch({ executablePath: EXECUTABLE_PATH, headless: true });
  const allFailures = [];
  const summary = [];

  for (const styleId of STYLES) {
    for (const { vw, vh, geometryOnly } of RUNS) {
      const isMobile = vw <= 760;
      const context = await browser.newContext({ viewport: { width: vw, height: vh } });
      await context.addInitScript((style) => {
        localStorage.setItem('openchesscoach.accountOnboarding.v1', JSON.stringify({ completed: true, skipped: false }));
        localStorage.setItem('openchesscoach.interactiveGuide.v1', JSON.stringify({ completed: true, dismissed: true }));
        localStorage.setItem('occ.interactiveGuide.v1.seen', '1');
        localStorage.setItem('openchesscoach.aiSettings', JSON.stringify({
          setupComplete: true, enabled: false, provider: 'local',
          features: { coachChat: true, puzzleHints: true, puzzleExplanations: true }
        }));
        localStorage.setItem('occ_beta_notice_v1_dismissed', '1');
        localStorage.setItem('openchesscoach.uiStyle', style);
      }, styleId);
      const page = await context.newPage();
      let consoleErrors = [];
      let pageErrors = [];
      page.on('pageerror', (error) => pageErrors.push(error.message));
      page.on('console', (message) => { if (message.type() === 'error' && !isCloudflareRumConsoleNoise(message.text(), page.url())) consoleErrors.push(message.text()); });
      const results = [];
      const failures = [];

      for (const route of ROUTES) {
        consoleErrors = [];
        pageErrors = [];
        await page.goto(BASE + route, { waitUntil: 'networkidle', timeout: 20000 }).catch(() => {});
        await page.waitForTimeout(400);
        const skip = page.locator('[data-testid="interactive-guide"] button', { hasText: /Skip|Close/i }).first();
        if (await skip.isVisible().catch(() => false)) await skip.click().catch(() => {});
        await page.waitForTimeout(120);

        const info = await page.evaluate(({ bannedSources, detectDesktopLayout }) => {
          const visible = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
          const rect = (el) => {
            if (!el) return null;
            const box = el.getBoundingClientRect();
            return { x: +box.x.toFixed(1), y: +box.y.toFixed(1), w: +box.width.toFixed(1), h: +box.height.toFixed(1), top: +box.top.toFixed(1), bottom: +box.bottom.toFixed(1), right: +box.right.toFixed(1), left: +box.left.toFixed(1) };
          };
          const text = document.body.innerText || '';
          const bodyHits = bannedSources.filter((source) => new RegExp(source, 'i').test(text));
          const attrHits = [];
          const seenAttrs = new Set();
          for (const el of document.querySelectorAll('[aria-label], [title], [placeholder]')) {
            if (!visible(el)) continue;
            for (const attr of ['aria-label', 'title', 'placeholder']) {
              const value = el.getAttribute(attr);
              if (!value) continue;
              for (const source of bannedSources) {
                if (new RegExp(source, 'i').test(value)) {
                  const key = `${attr}:${value}`;
                  if (!seenAttrs.has(key)) {
                    seenAttrs.add(key);
                    attrHits.push(`${attr}="${value.replace(/\s+/g, ' ').trim().slice(0, 80)}" (${source})`);
                  }
                }
              }
            }
          }
          const layoutEl = document.querySelector('[data-layout]');
          const layout = layoutEl ? layoutEl.getAttribute('data-layout') : null;
          const head = layoutEl?.querySelector(':scope > .occ-layout-head, :scope > header') || null;
          const h1s = [...document.querySelectorAll('h1')].filter(visible);
          const cards = [...document.querySelectorAll('.occ-bento-card, .occ-card')].filter(visible);
          let nested = 0;
          for (const card of cards) {
            if (card.parentElement && card.parentElement.closest('.occ-bento-card, .occ-card')) nested += 1;
          }
          const boardInCard = [...document.querySelectorAll('.occ-board-frame, .occ-drill-board-frame, .cm-chessboard, .cm-board, .ab-board-host')]
            .filter((el) => el.closest('.occ-bento-card, .occ-card')).length;
          const board = document.querySelector('.cm-chessboard');
          const frame = board?.closest('.occ-board-frame, .gr-board-frame, .occ-drill-board-frame, .ab-board-host, .sp-board-host') || null;
          const boardCs = board ? getComputedStyle(board) : null;
          const frameCs = frame ? getComputedStyle(frame) : null;
          const heatmap = document.querySelector('[data-testid="blunder-heatmap"]');
          const heatFrame = heatmap?.closest('.occ-heatmap-frame') || null;
          const heatFrameCs = heatFrame ? getComputedStyle(heatFrame) : null;
          const summaryCol = document.querySelector('.gr-summary-column');
          const cardTitles = [...document.querySelectorAll('.occ-bento-card-title')].filter(visible)
            .map((el) => el.textContent.replace(/\s+/g, ' ').trim());
          const subtitles = [...document.querySelectorAll('.occ-layout-sub, .occ-page-shell-sub')].filter(visible)
            .map((el) => el.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
          const headerParas = head ? [...head.querySelectorAll('p')].filter(visible).map((el) => el.textContent.trim()).filter(Boolean) : [];

          // ── Permanent desktop geometry detectors ──────────────────────────
          const orphanBentos = [];
          const deadSpaceSplits = [];
          if (detectDesktopLayout) {
            const isVisible = (el) => {
              if (!el || el.getClientRects().length === 0) return false;
              const cs = getComputedStyle(el);
              return cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) !== 0;
            };
            const describe = (el) => {
              if (!el) return '';
              const tag = el.tagName.toLowerCase();
              const id = el.id ? `#${el.id}` : '';
              const cls = typeof el.className === 'string' && el.className.trim()
                ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.')
                : '';
              const tid = el.getAttribute('data-testid') ? `[data-testid="${el.getAttribute('data-testid')}"]` : '';
              return `${tag}${id}${cls}${tid}`;
            };
            const skipSelector = 'nav, [data-testid="shell-sidebar"], [data-testid="mobile-bottom-nav"], [data-testid="background-review-dock"], .occ-sheet-root, .cm-chessboard, .occ-heatmap-board, .cm-board';
            const candidates = [...document.querySelectorAll('main *')]
              .filter((el) => !el.closest(skipSelector) && isVisible(el));
            for (const el of candidates) {
              const cs = getComputedStyle(el);
              const display = cs.display;
              const isGrid = display === 'grid' || display === 'inline-grid';
              const isFlex = display === 'flex' || display === 'inline-flex';
              if (!isGrid && !isFlex) continue;
              const kids = [...el.children].filter(isVisible);
              if (kids.length < 2) continue;
              const rect = el.getBoundingClientRect();
              const padL = parseFloat(cs.paddingLeft) || 0;
              const padR = parseFloat(cs.paddingRight) || 0;
              const padT = parseFloat(cs.paddingTop) || 0;
              const padB = parseFloat(cs.paddingBottom) || 0;
              const borderL = parseFloat(cs.borderLeftWidth) || 0;
              const borderR = parseFloat(cs.borderRightWidth) || 0;
              const borderT = parseFloat(cs.borderTopWidth) || 0;
              const borderB = parseFloat(cs.borderBottomWidth) || 0;
              const contentW = rect.width - padL - padR - borderL - borderR;
              if (contentW < 200) continue;
              const tracks = cs.gridTemplateColumns && cs.gridTemplateColumns !== 'none'
                ? cs.gridTemplateColumns.trim().split(/\s+/).filter((track) => parseFloat(track) > 0)
                : [];

              // Orphan Bento Detector: visible card/tile grid (>= 3 columns) whose
              // final row holds a single child narrower than 60% of the grid.
              if (isGrid && tracks.length >= 3 && !el.closest('[data-sweep-exempt~="orphan-bento"]')) {
                const cardLike = kids.every((kid) => {
                  const kcs = getComputedStyle(kid);
                  const cls = typeof kid.className === 'string' ? kid.className.toLowerCase() : '';
                  const hasCardClass = /(card|tile|metric|choice|cell|theme|course|deck|stat|panel|bento)/.test(cls);
                  const hasSurface = (parseFloat(kcs.borderTopWidth) > 0 && kcs.borderTopStyle !== 'none')
                    || (kcs.backgroundColor && kcs.backgroundColor !== 'rgba(0, 0, 0, 0)' && kcs.backgroundColor !== 'transparent');
                  const kr = kid.getBoundingClientRect();
                  return (hasCardClass || hasSurface) && kr.width >= 100 && kr.height >= 40;
                });
                if (cardLike) {
                  const rows = [];
                  for (const kid of kids) {
                    const top = kid.getBoundingClientRect().top;
                    let row = rows.find((entry) => Math.abs(entry.top - top) <= 4);
                    if (!row) { row = { top, kids: [] }; rows.push(row); }
                    row.kids.push(kid);
                  }
                  rows.sort((a, b) => a.top - b.top);
                  const lastRow = rows[rows.length - 1];
                  if (lastRow && lastRow.kids.length === 1) {
                    const only = lastRow.kids[0];
                    const childW = only.getBoundingClientRect().width;
                    if (childW < contentW * 0.6) {
                      orphanBentos.push({
                        selector: describe(el),
                        columns: tracks.length,
                        childCount: kids.length,
                        rowCount: rows.length,
                        lastRowCount: 1,
                        lastChildWidth: +childW.toFixed(1),
                        gridWidth: +contentW.toFixed(1),
                        widthRatio: +(childW / contentW).toFixed(2)
                      });
                    }
                  }
                }
              }

              // Split-Column Dead Space Detector: two-column layout where one
              // column is > 2.2x taller and the shorter column is not sticky or
              // has a sticky-blocking overflow ancestor.
              let twoColumn = false;
              if (isGrid) {
                twoColumn = tracks.length === 2 && kids.length === 2;
              } else if (isFlex) {
                const dir = cs.flexDirection || 'row';
                twoColumn = (dir === 'row' || dir === 'row-reverse') && kids.length === 2;
              }
              if (!twoColumn) continue;
              const [first, second] = kids;
              const firstRect = first.getBoundingClientRect();
              const secondRect = second.getBoundingClientRect();
              if (Math.abs(firstRect.top - secondRect.top) > Math.max(12, Math.min(firstRect.height, secondRect.height) * 0.25)) continue;
              if (firstRect.width < 150 || secondRect.width < 150 || firstRect.height < 80 || secondRect.height < 80) continue;
              if (['BUTTON', 'A'].includes(first.tagName) && ['BUTTON', 'A'].includes(second.tagName)) continue;
              const shorter = firstRect.height <= secondRect.height ? first : second;
              const shorterRect = firstRect.height <= secondRect.height ? firstRect : secondRect;
              const tallerRect = firstRect.height <= secondRect.height ? secondRect : firstRect;
              if (shorterRect.height <= 0) continue;
              const heightRatio = tallerRect.height / shorterRect.height;
              if (heightRatio <= 2.2) continue;
              const shorterPosition = getComputedStyle(shorter).position;
              let blocker = null;
              if (shorterPosition === 'sticky') {
                let node = shorter.parentElement;
                while (node && node !== document.body && node !== document.documentElement) {
                  const ncs = getComputedStyle(node);
                  const oy = ncs.overflowY;
                  const ox = ncs.overflowX;
                  if (oy === 'auto' || oy === 'scroll') break;
                  const blocks = (value) => value === 'hidden' || value === 'auto' || value === 'scroll';
                  if (blocks(ox) || blocks(oy)) {
                    blocker = `${describe(node)} overflow=${ox}/${oy}`;
                    break;
                  }
                  node = node.parentElement;
                }
              }
              if (shorterPosition !== 'sticky' || blocker) {
                deadSpaceSplits.push({
                  selector: describe(el),
                  display,
                  ratio: +heightRatio.toFixed(2),
                  shorter: describe(shorter),
                  shorterHeight: +shorterRect.height.toFixed(1),
                  tallerHeight: +tallerRect.height.toFixed(1),
                  shorterPosition,
                  blocker
                });
              }
            }
          }

          return {
            layout,
            h1Count: h1s.length,
            h1s: h1s.map((el) => el.textContent.replace(/\s+/g, ' ').trim().slice(0, 60)),
            cardCount: cards.length,
            nested,
            boardInCard,
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            bodyHits,
            attrHits,
            headerH: head ? +head.getBoundingClientRect().height.toFixed(1) : null,
            headerParas,
            subtitles,
            cardTitles,
            board: rect(board),
            frame: rect(frame),
            boardRadius: boardCs?.borderRadius ?? null,
            boardOverflow: boardCs?.overflow ?? null,
            frameRadius: frameCs?.borderRadius ?? null,
            frameOverflow: frameCs?.overflow ?? null,
            frameHasFooter: Boolean(frame && frame.querySelector('.board-footer-bar')),
            heatmap: rect(heatmap),
            heatFrameRadius: heatFrameCs?.borderRadius ?? null,
            heatFrameOverflow: heatFrameCs?.overflow ?? null,
            summaryCol: rect(summaryCol),
            summaryMinH: summaryCol ? getComputedStyle(summaryCol).minHeight : null,
            orphanBentos,
            deadSpaceSplits
          };
        }, { bannedSources: BANNED_SOURCES, detectDesktopLayout: !isMobile });

        const f = [];
        if (info.layout !== EXPECTED_LAYOUT.get(route)) f.push(`layout=${info.layout} expected ${EXPECTED_LAYOUT.get(route)}`);
        if (info.bodyHits.length) f.push(`banned=${info.bodyHits.join(',')}`);
        if (info.attrHits.length) f.push(`bannedAttr=${info.attrHits.join('|')}`);
        if (info.h1Count > 1) f.push(`h1Count=${info.h1Count}`);
        if (info.overflow > 0) f.push(`overflow=${info.overflow}`);
        if (info.nested > 0) f.push(`nestedCards=${info.nested}`);
        if (info.boardInCard > 0) f.push(`boardInCard=${info.boardInCard}`);
        if (consoleErrors.length) f.push(`consoleErrors=${consoleErrors.length}:${consoleErrors[0].slice(0, 80)}`);
        if (pageErrors.length) f.push(`pageErrors=${pageErrors.length}:${pageErrors[0].slice(0, 80)}`);
        if (!isMobile) {
          for (const orphan of info.orphanBentos) {
            f.push(`orphanBento:${orphan.selector} cols=${orphan.columns} rows=${orphan.rowCount} lastRow=1 childW=${orphan.lastChildWidth}/${orphan.gridWidth} (${orphan.widthRatio})`);
          }
          for (const split of info.deadSpaceSplits) {
            f.push(`deadSpace:${split.selector} ratio=${split.ratio} shorter=${split.shorter} pos=${split.shorterPosition}${split.blocker ? ` blocker=${split.blocker}` : ''}`);
          }
        }
        for (const sub of info.subtitles) {
          const words = sub.split(/\s+/).filter(Boolean).length;
          if (words > 8) f.push(`subtitleTooLong(${words}):${sub.slice(0, 50)}`);
        }
        for (const title of info.cardTitles) {
          const words = title.split(/\s+/).filter(Boolean).length;
          if (words > 4) f.push(`cardTitleTooLong(${words}):${title.slice(0, 50)}`);
        }

        if (info.layout === 'board') {
          if (info.headerH !== null && info.headerH > 48) f.push(`boardHeaderH=${info.headerH}`);
          if (info.headerParas.length) f.push(`boardHeaderDesc:${info.headerParas.join('|').slice(0, 60)}`);
          if (info.subtitles.length) f.push(`boardHeaderSubtitle:${info.subtitles.join('|').slice(0, 60)}`);
          if (!info.board) {
            if (route === '/audit') {
              // Blunder Grid opens on the 8x8 heatmap; the practice board opens on demand.
              if (!info.heatmap) {
                f.push('missingHeatmap');
              } else {
                if (!geometryOnly) {
                  const target = isMobile ? 364 : 538;
                  if (Math.abs(info.heatmap.w - target) > 4 || Math.abs(info.heatmap.h - target) > 4) f.push(`heatmapSize=${info.heatmap.w}x${info.heatmap.h} expected ~${target}`);
                }
                if (info.heatFrameRadius !== '10px') f.push(`heatmapRadius=${info.heatFrameRadius}`);
                if (info.heatFrameOverflow !== 'hidden') f.push(`heatmapOverflow=${info.heatFrameOverflow}`);
              }
            } else if (!NO_BOARD_OK.has(route)) {
              f.push('missingBoard');
            }
          } else {
            if (!geometryOnly) {
              if (isMobile) {
                const target = 364;
                if (Math.abs(info.board.w - target) > 1 || Math.abs(info.board.h - target) > 1) f.push(`boardSize=${info.board.w}x${info.board.h} expected ${target}`);
              } else {
                // Desktop boards scale with the workspace column and viewport
                // height (up to the 860px desktop ceiling), staying square.
                if (Math.abs(info.board.w - info.board.h) > 1) f.push(`boardNotSquare=${info.board.w}x${info.board.h}`);
                if (info.board.w < 500 || info.board.w > 880) f.push(`boardSize=${info.board.w}x${info.board.h} outside desktop range 500-880`);
              }
            }
            if (!geometryOnly && !isMobile && (info.board.top < 0 || info.board.bottom > vh)) f.push(`boardBelowFold=${info.board.top}..${info.board.bottom}`);
            if (info.boardRadius !== '10px') f.push(`boardRadius=${info.boardRadius}`);
            if (info.boardOverflow !== 'hidden') f.push(`boardOverflow=${info.boardOverflow}`);
            if (info.frameRadius !== '10px') f.push(`frameRadius=${info.frameRadius}`);
            if (info.frameOverflow !== 'hidden' && !(info.frameHasFooter && info.frameOverflow === 'visible')) f.push(`frameOverflow=${info.frameOverflow}`);
          }
        }

        if (info.layout === 'review') {
          if (info.board) {
            if (!geometryOnly) {
              const target = isMobile ? 364 : 454;
              if (Math.abs(info.board.w - target) > 1 || Math.abs(info.board.h - target) > 1) f.push(`reviewBoard=${info.board.w}x${info.board.h} expected ${target}`);
            }
            if (info.boardRadius !== '10px') f.push(`boardRadius=${info.boardRadius}`);
            if (info.boardOverflow !== 'hidden') f.push(`boardOverflow=${info.boardOverflow}`);
            if (info.frameRadius !== '10px') f.push(`frameRadius=${info.frameRadius}`);
            if (info.frameOverflow !== 'hidden') f.push(`frameOverflow=${info.frameOverflow}`);
            if (info.summaryCol && !isMobile && info.summaryCol.h < info.frame.h - 1) f.push(`railHeight=${info.summaryCol.h} < frame ${info.frame.h}`);
          } else if (!isMobile) {
            f.push('reviewMissingBoard');
          }
        }

        results.push({ route, ...info, consoleErrors: [...consoleErrors], pageErrors: [...pageErrors], failures: f });
        for (const msg of f) failures.push(`${route}: ${msg}`);
      }
      await context.close();

      const toastChecks = [];
      if (!geometryOnly) {
        for (const toastRoute of ['/dashboard', '/dna']) {
          toastChecks.push(await checkReviewToast(browser, styleId, vw, vh, toastRoute));
        }
      }
      const toast = toastChecks[0] || null;
      let toastFailureCount = 0;
      for (const entry of toastChecks) {
        toastFailureCount += entry.failures.length;
        for (const msg of entry.failures) failures.push(`toast ${entry.route}: ${msg}`);
      }

      const outPath = path.join(OUT_DIR, `layout-sweep-${styleId}-${vw}x${vh}.json`);
      writeFileSync(outPath, JSON.stringify({ styleId, viewport: `${vw}x${vh}`, geometryOnly, failures, toast: toastChecks, results }, null, 2));
      allFailures.push(...failures.map((msg) => `[${styleId} ${vw}x${vh}] ${msg}`));
      summary.push({ styleId, viewport: `${vw}x${vh}`, geometryOnly, routes: results.length, failures: failures.length, toast: toastFailureCount });
      const toastLabel = toastChecks.length
        ? toastChecks.map((t) => `${t.route}:${t.appeared ? `${t.pill?.w}px` : 'missing'}`).join(',')
        : 'skipped';
      console.log(`\n=== ${styleId} ${vw}x${vh}${geometryOnly ? ' (geometry)' : ''}: ${results.length} routes, toast=${toastLabel}, ${failures.length} failures ===`);
      for (const msg of failures) console.log('  FAIL ' + msg);
      for (const r of results) {
        const board = r.board ? `${r.board.w}x${r.board.h}` : '-';
        console.log(`  ${r.route.padEnd(20)} layout=${String(r.layout).padEnd(7)} h1=${r.h1Count} board=${board.padEnd(9)} head=${r.headerH ?? '-'} hits=${r.bodyHits.length + r.attrHits.length} nested=${r.nested} orphans=${r.orphanBentos?.length ?? 0} dead=${r.deadSpaceSplits?.length ?? 0}`);
      }
      for (const entry of toastChecks) console.log(`  toast: ${entry.screenshot}`);
    }

    // Boundary check: 768px wide is still mobile mode (tab bar visible), so the
    // floating pill must clear the tab bar there too.
    const boundaryToasts = [await checkReviewToast(browser, styleId, 768, 1024, '/dashboard')];
    const boundaryFailures = boundaryToasts.flatMap((entry) => entry.failures.map((msg) => `toast ${entry.route}: ${msg}`));
    writeFileSync(path.join(OUT_DIR, `layout-sweep-${styleId}-768x1024.json`), JSON.stringify({ styleId, viewport: '768x1024', toastOnly: true, failures: boundaryFailures, toast: boundaryToasts }, null, 2));
    allFailures.push(...boundaryFailures.map((msg) => `[${styleId} 768x1024] ${msg}`));
    summary.push({ styleId, viewport: '768x1024 (toast boundary)', geometryOnly: false, routes: 0, failures: boundaryFailures.length, toast: boundaryFailures.length });
    console.log(`\n=== ${styleId} 768x1024 (toast boundary): toast=${boundaryToasts[0].appeared ? `${boundaryToasts[0].pill?.w}px` : 'missing'}, ${boundaryFailures.length} failures ===`);
    for (const msg of boundaryFailures) console.log('  FAIL ' + msg);
    console.log(`  toast: ${boundaryToasts[0].screenshot}`);
  }
  console.log('\n=== SWEEP SUMMARY ===');
  for (const s of summary) console.log(`${s.styleId} ${s.viewport}${s.geometryOnly ? ' (geometry)' : ''}: routes=${s.routes} failures=${s.failures} toastFailures=${s.toast}`);
  console.log(`TOTAL FAILURES: ${allFailures.length}`);
  console.log(`REPORTS: ${OUT_DIR}`);
  await browser.close();
  process.exitCode = allFailures.length ? 1 : 0;
} finally {
  server.kill('SIGTERM');
}
