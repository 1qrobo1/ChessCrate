import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import nodeTest, { after, before } from 'node:test';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { UI_STYLES } from '../src/state/ui-styles.js';
import { ACCOUNTS, seedGames, seedLibrary } from './game-review-fixtures.mjs';
import { resolveChromiumExecutable } from './chromium-executable.mjs';
import { isCloudflareRumConsoleNoise } from './console-noise.mjs';

const WEB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const EXECUTABLE_PATH = resolveChromiumExecutable();
const HAS_CHROMIUM = Boolean(EXECUTABLE_PATH);
const test = HAS_CHROMIUM
  ? nodeTest
  : (name) => nodeTest(name, { skip: 'Playwright Chromium is not installed' }, () => {});

const ROUTES = [
  '/', '/dashboard', '/gm-games', '/telemetry', '/prophylaxis', '/audit', '/pacing', '/visualization',
  '/openings', '/opening', '/opening-weakness', '/woodpecker', '/mate-drill', '/quiet-moves',
  '/eval-drill', '/intuition-storm', '/maneuvers', '/endgames', '/sandbox', '/matrix',
  '/review', '/immersive-review', '/daily', '/library', '/puzzles', '/shield',
  '/training', '/conversion', '/analysis', '/puzzle-analysis', '/coach', '/sparring',
  '/leaderboard', '/dna', '/account', '/courses', '/styles', '/settings',
  '/settings/review', '/settings/accounts', '/settings/data', '/settings/appearance',
  '/settings/coach', '/settings/navigation'
];

const BOARD_ROUTES = new Set([
  '/gm-games', '/telemetry', '/prophylaxis', '/audit', '/visualization', '/eval-drill', '/intuition-storm',
  '/maneuvers', '/endgames', '/sandbox', '/analysis', '/sparring', '/puzzle-analysis',
  '/woodpecker', '/mate-drill', '/quiet-moves', '/puzzles', '/shield', '/training', '/conversion'
]);
const REVIEW_ROUTES = new Set(['/review', '/immersive-review']);
const HUB_ROUTES = new Set([
  '/dashboard', '/library', '/openings', '/opening-weakness', '/matrix', '/dna', '/pacing', '/daily',
  '/courses', '/leaderboard'
]);
const FOCUSED_ROUTES = new Set([
  '/account', '/settings', '/settings/review', '/settings/accounts', '/settings/data',
  '/settings/appearance', '/settings/coach', '/settings/navigation', '/coach'
]);
const REDIRECT_ROUTES = new Map([['/', 'hub'], ['/opening', 'hub'], ['/styles', 'focused']]);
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
  'zero cloud', 'eviction guard', 'best-effort quota', '\\bhydrated\\b', '\\bstreamed\\b', '\\blocalstorage\\b'
];

// Raw engine units and old Blunder Shield jargon must never reach players.
const JARGON_SOURCES = [
  '\\bcentipawns?\\b',
  '\\bcp loss\\b',
  '\\btrap triggered\\b'
];

// Old brand names must never render. Internal identifiers (CSS prefixes,
// storage keys, package names) keep their legacy names on purpose.
const STALE_BRAND_SOURCES = ['OpenChessCoach', 'OpenCoach'];
const BRAND_NAME = 'ChessCrate';

// Active header/status regions where inline "Lichess CC0 · #ID" clutter is
// banned. Subtle footer attribution (e.g. "Source: Lichess #ID") is allowed.
const ACTIVE_HEADER_SELECTORS = [
  '.occ-layout-head', '.occ-page-shell-head', 'header',
  '.puzzle-session-head', '.training-meta', '.puzzle-mobile-hud',
  '.shield-v2-meta', '.shield-v2-prompt', '.shield-v2-actions',
  '.woodpecker-v2-top', '.woodpecker-v2-kicker', '.occ-filter-bar',
  '.opening-explorer-head', '.eco-db-head', '.occ-drill-board-meta',
  '.puzzle-hub-tabs', '.occ-lookup-bar', '.occ-heatmap-panel-head',
  'h1', 'h2', 'h3', '.eyebrow', '.occ-layout-eyebrow', '.occ-page-shell-eyebrow', '.occ-rail-section-eyebrow'
];
const ATTRIBUTION_SELECTOR = '.shield-v2-footer, .puzzle-source, footer, [data-copy-attribution]';

const API_HEALTH = {
  ok: true,
  engine: {
    configured: true,
    binaryExists: false,
    available: false,
    lazyStart: false,
    warmingUp: false,
    workers: 0,
    readyWorkers: 0,
    busyWorkers: 0,
    queueLength: 0,
    hint: '',
    lastError: ''
  }
};

let server;
let browser;
let baseUrl;

before(async () => {
  if (!HAS_CHROMIUM) return;
  server = await createServer({
    root: WEB_ROOT,
    configFile: path.join(WEB_ROOT, 'vite.config.js'),
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 0, strictPort: false }
  });
  await server.listen();
  const address = server.httpServer.address();
  baseUrl = `http://127.0.0.1:${address.port}/`;
  browser = await chromium.launch({ executablePath: EXECUTABLE_PATH });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

// Dev-mode requests go through Vite's proxy to the API server. Keep the test
// self-contained: every other API endpoint answers 200 with empty collections so
// the app's built-in local fallbacks kick in and no proxy 500 reaches the console.
const API_FALLBACK = {
  ok: true,
  puzzles: [],
  players: [],
  games: [],
  entries: [],
  items: [],
  openings: [],
  fileCount: 0,
  totalBytes: 0
};

async function prepareContext(viewport, { seed = null, style = 'forest-club', firstRun = false } = {}) {
  const context = await browser.newContext({ viewport });
  // Root-level /api/* only: a glob would also catch Vite's /src/api/client.js module.
  await context.route(/^https?:\/\/[^/]+\/api\//, (route) => route.fulfill({ json: API_FALLBACK }));
  await context.route('**/api/health', (route) => route.fulfill({ json: API_HEALTH }));
  await context.route('https://api.chess.com/**', (route) => route.fulfill({ json: { games: [], archives: [] } }));
  await context.route('https://lichess.org/**', (route) => {
    if (route.request().url().includes('/rating-history')) return route.fulfill({ json: [] });
    return route.fulfill({ json: { username: 'stone_bishop', perfs: {}, playTime: { total: 0 } } });
  });
  await context.addInitScript(({ seedData, styleId, firstRunMode }) => {
    localStorage.setItem('openchesscoach.aiSettings', JSON.stringify({
      setupComplete: true,
      enabled: false,
      provider: 'local',
      features: { coachChat: true, puzzleHints: true, puzzleExplanations: true }
    }));
    localStorage.setItem('openchesscoach.uiStyle', styleId);
    // First-run contexts keep the welcome overlay and beta banner visible.
    if (!firstRunMode) {
      localStorage.setItem('openchesscoach.accountOnboarding.v1', JSON.stringify({ completed: true, skipped: false }));
      localStorage.setItem('openchesscoach.interactiveGuide.v1', JSON.stringify({ completed: true, dismissed: true }));
      localStorage.setItem('openchesscoach.betaBannerDismissed', '1');
      localStorage.setItem('occ_beta_notice_v1_dismissed', '1');
    }
    if (seedData) {
      localStorage.setItem('openchesscoach.games', JSON.stringify(seedData.games));
      localStorage.setItem('openchesscoach.library', JSON.stringify(seedData.library));
      localStorage.setItem('openchesscoach.ratingSettings', JSON.stringify(seedData.settings));
      localStorage.setItem('openchesscoach.gameSync', JSON.stringify(seedData.sync));
    }
  }, { seedData: seed, styleId: style, firstRunMode: firstRun });
  return context;
}

async function scanBannedCopy(page, bannedSources) {
  return page.evaluate((sources) => {
    const visible = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
    const text = document.body.innerText || '';
    const bodyHits = sources.filter((source) => new RegExp(source, 'i').test(text));
    const attrHits = [];
    const seen = new Set();
    for (const el of document.querySelectorAll('[aria-label], [title], [placeholder]')) {
      if (!visible(el)) continue;
      for (const attr of ['aria-label', 'title', 'placeholder']) {
        const value = el.getAttribute(attr);
        if (!value) continue;
        for (const source of sources) {
          if (new RegExp(source, 'i').test(value)) {
            const key = `${attr}:${value}`;
            if (!seen.has(key)) {
              seen.add(key);
              attrHits.push(`${attr}="${value.replace(/\s+/g, ' ').trim().slice(0, 80)}" (${source})`);
            }
          }
        }
      }
    }
    const h1s = [...document.querySelectorAll('h1')].filter(visible);
    return {
      title: document.title,
      bodyHits,
      attrHits,
      h1Count: h1s.length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      layout: document.querySelector('[data-layout]')?.getAttribute('data-layout') || null,
      onboardingVisible: Boolean(document.querySelector('[data-testid="account-onboarding"]')),
      betaVisible: Boolean(document.querySelector('[data-testid="beta-banner"]'))
    };
  }, bannedSources);
}

async function dismissGuide(page, { waitMs = 0 } = {}) {
  const selector = '[data-testid="interactive-guide-skip-tour"], [data-testid="interactive-guide-close"]';
  if (waitMs > 0) await page.waitForSelector(selector, { timeout: waitMs }).catch(() => {});
  const skip = page.locator(selector).first();
  if (await skip.isVisible().catch(() => false)) {
    await skip.click().catch(() => {});
    await page.waitForTimeout(120);
  }
}

test('every route renders purged copy inside a single shared layout archetype at desktop and mobile widths', async () => {
  const viewports = [{ width: 1440, height: 900, mobile: false }, { width: 390, height: 844, mobile: true }];
  const failures = [];

  for (const viewport of viewports) {
    const context = await prepareContext({ width: viewport.width, height: viewport.height });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    let consoleErrors = [];
    let pageErrors = [];
    page.on('console', (message) => { if (message.type() === 'error' && !isCloudflareRumConsoleNoise(message.text(), page.url())) consoleErrors.push(message.text()); });
    page.on('pageerror', (error) => pageErrors.push(error.message));

    for (const route of ROUTES) {
      consoleErrors = [];
      pageErrors = [];
      await page.goto(baseUrl.replace(/\/$/, '') + route, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-layout]');
      await dismissGuide(page);
      await page.waitForTimeout(80);

      const info = await page.evaluate(({ bannedSources, jargonSources, activeHeaderSelectors, attributionSelector }) => {
        const visible = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
        const rect = (el) => {
          if (!el) return null;
          const box = el.getBoundingClientRect();
          return { top: +box.top.toFixed(1), bottom: +box.bottom.toFixed(1), w: +box.width.toFixed(1), h: +box.height.toFixed(1) };
        };
        const text = document.body.innerText || '';
        const bodyHits = bannedSources.filter((source) => new RegExp(source, 'i').test(text));
        const layoutEl = document.querySelector('[data-layout]');
        const layout = layoutEl ? layoutEl.getAttribute('data-layout') : null;
        const head = layoutEl?.querySelector(':scope > .occ-layout-head, :scope > header') || null;
        const h1s = [...document.querySelectorAll('h1')].filter(visible);
        const cards = [...document.querySelectorAll('.occ-bento-card, .occ-card')].filter(visible);
        let nested = 0;
        for (const card of cards) {
          if (card.parentElement?.closest('.occ-bento-card, .occ-card')) nested += 1;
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
        const summaryCs = summaryCol ? getComputedStyle(summaryCol) : null;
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
        const jargonHits = [];
        const jargonAttrHits = [];
        for (const source of jargonSources) {
          if (new RegExp(source, 'i').test(text)) jargonHits.push(source);
        }
        for (const el of document.querySelectorAll('[aria-label], [title], [placeholder]')) {
          if (!visible(el)) continue;
          for (const attr of ['aria-label', 'title', 'placeholder']) {
            const value = el.getAttribute(attr);
            if (!value) continue;
            for (const source of jargonSources) {
              if (new RegExp(source, 'i').test(value)) {
                const key = `${attr}:${value.replace(/\s+/g, ' ').trim().slice(0, 80)} (${source})`;
                if (!jargonAttrHits.includes(key)) jargonAttrHits.push(key);
              }
            }
          }
        }
        const staleBrandBodyHits = [...new Set(text.match(/OpenChessCoach|OpenCoach/gi) || [])];
        const staleBrandAttrHits = [];
        for (const el of document.querySelectorAll('[aria-label], [title], [placeholder], [alt]')) {
          if (!visible(el)) continue;
          for (const attr of ['aria-label', 'title', 'placeholder', 'alt']) {
            const value = el.getAttribute(attr);
            if (!value) continue;
            if (/OpenChessCoach|OpenCoach/i.test(value)) {
              const key = `${attr}="${value.replace(/\s+/g, ' ').trim().slice(0, 80)}"`;
              if (!staleBrandAttrHits.includes(key)) staleBrandAttrHits.push(key);
            }
          }
        }
        const brandWords = [...document.querySelectorAll('.occ-brand-word')].filter(visible).map((el) => {
          const clone = el.cloneNode(true);
          clone.querySelectorAll('.occ-beta-badge').forEach((badge) => badge.remove());
          return clone.textContent.replace(/\s+/g, ' ').trim();
        });
        const headerLichessHits = [];
        const seenHeader = new Set();
        for (const el of document.querySelectorAll(activeHeaderSelectors)) {
          if (!visible(el)) continue;
          if (el.closest(attributionSelector)) continue;
          const headerText = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (/Lichess CC0/i.test(headerText)) {
            const key = headerText.slice(0, 80);
            if (!seenHeader.has(key)) { seenHeader.add(key); headerLichessHits.push(key); }
          }
          for (const attr of ['aria-label', 'title', 'placeholder']) {
            const value = el.getAttribute(attr);
            if (value && /Lichess CC0/i.test(value)) {
              const key = `${attr}:${value.replace(/\s+/g, ' ').trim().slice(0, 80)}`;
              if (!seenHeader.has(key)) { seenHeader.add(key); headerLichessHits.push(key); }
            }
          }
        }
        return {
          title: document.title,
          staleBrandBodyHits,
          staleBrandAttrHits,
          brandWords,
          layout,
          h1Count: h1s.length,
          nested,
          boardInCard,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          bodyHits,
          attrHits,
          jargonHits,
          jargonAttrHits,
          headerLichessHits,
          headerH: head ? +head.getBoundingClientRect().height.toFixed(1) : null,
          headerParas: head ? [...head.querySelectorAll('p')].filter(visible).map((el) => el.textContent.trim()).filter(Boolean) : [],
          subtitles: [...document.querySelectorAll('.occ-layout-sub, .occ-page-shell-sub')].filter(visible)
            .map((el) => el.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean),
          cardTitles: [...document.querySelectorAll('.occ-bento-card-title')].filter(visible)
            .map((el) => el.textContent.replace(/\s+/g, ' ').trim()),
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
          summaryMinH: summaryCs?.minHeight ?? null
        };
      }, { bannedSources: BANNED_SOURCES, jargonSources: JARGON_SOURCES, activeHeaderSelectors: ACTIVE_HEADER_SELECTORS, attributionSelector: ATTRIBUTION_SELECTOR });

      const label = `${viewport.width}x${viewport.height} ${route}`;
      const fail = (message) => failures.push(`${label}: ${message}`);

      if (info.layout !== EXPECTED_LAYOUT.get(route)) fail(`layout=${info.layout} expected ${EXPECTED_LAYOUT.get(route)}`);
      if (info.staleBrandBodyHits.length) fail(`stale brand copy: ${info.staleBrandBodyHits.join(', ')}`);
      if (info.staleBrandAttrHits.length) fail(`stale brand attribute: ${info.staleBrandAttrHits.join(' | ')}`);
      if (!info.title.endsWith(`\u2014 ${BRAND_NAME}`)) fail(`title="${info.title}" does not end with "\u2014 ${BRAND_NAME}"`);
      if (!viewport.mobile && !info.brandWords.length) fail('visible shell brand missing');
      for (const word of info.brandWords) {
        if (word !== BRAND_NAME) fail(`brand word="${word}" expected "${BRAND_NAME}"`);
      }
      if (info.bodyHits.length) fail(`banned copy: ${info.bodyHits.join(', ')}`);
      if (info.attrHits.length) fail(`banned attribute copy: ${info.attrHits.join(' | ')}`);
      if (info.jargonHits.length) fail(`engine jargon: ${info.jargonHits.join(', ')}`);
      if (info.jargonAttrHits.length) fail(`engine jargon attribute: ${info.jargonAttrHits.join(' | ')}`);
      if (info.headerLichessHits.length) fail(`inline Lichess CC0 in active header: ${info.headerLichessHits.join(' | ')}`);
      if (info.h1Count > 1) fail(`h1Count=${info.h1Count}`);
      if (info.overflow > 0) fail(`horizontal overflow ${info.overflow}px`);
      if (info.nested > 0) fail(`nested cards=${info.nested}`);
      if (info.boardInCard > 0) fail(`board wrapped in card=${info.boardInCard}`);
      if (consoleErrors.length) fail(`console error: ${consoleErrors[0].slice(0, 120)}`);
      if (pageErrors.length) fail(`page error: ${pageErrors[0].slice(0, 120)}`);
      for (const subtitle of info.subtitles) {
        if (subtitle.split(/\s+/).filter(Boolean).length > 8) fail(`subtitle too long: "${subtitle}"`);
      }
      for (const title of info.cardTitles) {
        if (title.split(/\s+/).filter(Boolean).length > 4) fail(`card title too long: "${title}"`);
      }

      if (info.layout === 'board') {
        if (info.headerH !== null && info.headerH > 48) fail(`board header height ${info.headerH}px`);
        if (info.headerParas.length) fail(`board header description: "${info.headerParas.join(' | ')}"`);
        if (info.subtitles.length) fail(`board header subtitle: "${info.subtitles.join(' | ')}"`);
        if (!info.board) {
          if (route === '/audit') {
            // Blunder Grid opens on the 8x8 heatmap; the practice board opens on demand.
            if (!info.heatmap) {
              fail('missing board or heatmap');
            } else {
              const target = viewport.mobile ? 364 : 538;
              if (Math.abs(info.heatmap.w - target) > 4 || Math.abs(info.heatmap.h - target) > 4) {
                fail(`heatmap ${info.heatmap.w}x${info.heatmap.h}, expected ~${target}x${target}`);
              }
              if (!viewport.mobile && (info.heatmap.top < 0 || info.heatmap.bottom > viewport.height)) {
                fail(`heatmap outside fold: top=${info.heatmap.top} bottom=${info.heatmap.bottom}`);
              }
              if (info.heatFrameRadius !== '10px') fail(`heatmap radius=${info.heatFrameRadius}`);
              if (info.heatFrameOverflow !== 'hidden') fail(`heatmap overflow=${info.heatFrameOverflow}`);
            }
          } else if (!NO_BOARD_OK.has(route)) {
            fail('missing board');
          }
        } else {
          if (viewport.mobile) {
            const target = 364;
            if (Math.abs(info.board.w - target) > 1 || Math.abs(info.board.h - target) > 1) {
              fail(`board ${info.board.w}x${info.board.h}, expected ${target}x${target}`);
            }
          } else {
            // Desktop boards scale with the workspace column and viewport height
            // (up to the 860px desktop ceiling) instead of a fixed 538px size.
            if (Math.abs(info.board.w - info.board.h) > 1) {
              fail(`board not square ${info.board.w}x${info.board.h}`);
            }
            if (info.board.w < 500 || info.board.w > 880) {
              fail(`board ${info.board.w}x${info.board.h} outside desktop range 500-880`);
            }
          }
          if (!viewport.mobile && (info.board.top < 0 || info.board.bottom > viewport.height)) {
            fail(`board outside fold: top=${info.board.top} bottom=${info.board.bottom}`);
          }
          if (info.boardRadius !== '10px') fail(`board radius=${info.boardRadius}`);
          if (info.boardOverflow !== 'hidden') fail(`board overflow=${info.boardOverflow}`);
          if (info.frameRadius !== '10px') fail(`frame radius=${info.frameRadius}`);
          // A frame may show its own in-frame board footer controls (sound/appearance)
          // by using overflow visible; otherwise the board must stay contained.
          if (info.frameOverflow !== 'hidden' && !(info.frameHasFooter && info.frameOverflow === 'visible')) {
            fail(`frame overflow=${info.frameOverflow}`);
          }
        }
      }

      if (info.layout === 'review') {
        if (info.board) {
          const target = viewport.mobile ? 364 : 454;
          if (Math.abs(info.board.w - target) > 1 || Math.abs(info.board.h - target) > 1) {
            fail(`review board ${info.board.w}x${info.board.h}, expected ${target}x${target}`);
          }
          if (info.boardRadius !== '10px') fail(`board radius=${info.boardRadius}`);
          if (info.boardOverflow !== 'hidden') fail(`board overflow=${info.boardOverflow}`);
          if (info.frameRadius !== '10px') fail(`frame radius=${info.frameRadius}`);
          if (info.frameOverflow !== 'hidden') fail(`frame overflow=${info.frameOverflow}`);
          if (info.summaryCol && !viewport.mobile && info.summaryCol.h < info.frame.h - 1) {
            fail(`review rail height ${info.summaryCol.h} < frame ${info.frame.h}`);
          }
        } else if (!viewport.mobile) {
          fail('review board missing on desktop');
        }
      }
    }
    await context.close();
  }

  assert.deepEqual(failures, [], `Copy/layout contract failures:\n${failures.join('\n')}`);
});

test('seeded /review keeps the 454px board and a summary rail at least as tall as the board frame', async () => {
  const seed = {
    games: seedGames(),
    library: seedLibrary(),
    settings: { accounts: ACCOUNTS, primaryId: ACCOUNTS[0].id, timeControl: 'rapid', statsScope: 'all' },
    sync: {}
  };
  const context = await prepareContext({ width: 1440, height: 900 }, { seed });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  await page.goto(baseUrl.replace(/\/$/, '') + '/review', { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="game-review-home"]');
  await dismissGuide(page);
  await page.waitForSelector('.gr-summary-column');

  const geometry = await page.evaluate(() => {
    const box = (selector) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: +r.width.toFixed(1), h: +r.height.toFixed(1) };
    };
    const summary = document.querySelector('.gr-summary-column');
    return {
      layout: document.querySelector('[data-layout]')?.getAttribute('data-layout'),
      board: box('.cm-chessboard'),
      frame: box('.gr-board-frame'),
      summary: box('.gr-summary-column'),
      summaryMinH: summary ? getComputedStyle(summary).minHeight : null
    };
  });
  await context.close();

  assert.equal(geometry.layout, 'review');
  assert.ok(Math.abs(geometry.board.w - 454) <= 1 && Math.abs(geometry.board.h - 454) <= 1, `board=${JSON.stringify(geometry.board)}`);
  assert.equal(geometry.frame.w, 456);
  assert.equal(geometry.summaryMinH, '456px');
  assert.ok(geometry.summary.h >= geometry.frame.h, `rail ${geometry.summary.h}px < frame ${geometry.frame.h}px`);
});

test('first-run /dashboard opens with no wizard or tour, Quick Start above the fold, and one-click demo loading', async () => {
  const viewports = [{ width: 1440, height: 900 }, { width: 1280, height: 800 }, { width: 390, height: 844 }];
  const failures = [];

  for (const viewport of viewports) {
    const tag = `${viewport.width}x${viewport.height}`;
    const context = await prepareContext(viewport, { firstRun: true });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (message) => { if (message.type() === 'error' && !isCloudflareRumConsoleNoise(message.text(), page.url())) consoleErrors.push(message.text()); });
    page.on('pageerror', (error) => pageErrors.push(error.message));

    const check = async (label) => {
      const info = await scanBannedCopy(page, [...BANNED_SOURCES, ...JARGON_SOURCES, ...STALE_BRAND_SOURCES]);
      if (info.bodyHits.length) failures.push(`${label}: banned copy: ${info.bodyHits.join(', ')}`);
      if (info.attrHits.length) failures.push(`${label}: banned attribute copy: ${info.attrHits.join(' | ')}`);
      if (!info.title.endsWith(`\u2014 ${BRAND_NAME}`)) failures.push(`${label}: title="${info.title}" does not end with "\u2014 ${BRAND_NAME}"`);
      if (info.h1Count > 1) failures.push(`${label}: h1Count=${info.h1Count}`);
      if (info.overflow > 0) failures.push(`${label}: horizontal overflow ${info.overflow}px`);
      return info;
    };
    const readOverlay = () => page.evaluate(() => ({
      onboarding: Boolean(document.querySelector('[data-testid="account-onboarding"]')),
      guide: Boolean(document.querySelector('[data-testid="interactive-guide"]')),
      modal: [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].some((el) => {
        const box = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return box.width > 0 && box.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
      })
    }));

    await page.goto(baseUrl.replace(/\/$/, '') + '/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="dash-quick-start"]');
    await page.waitForTimeout(700);
    const start = await check(`${tag} first-run dashboard`);
    if (start.layout !== 'hub') failures.push(`${tag}: layout=${start.layout} expected hub`);
    if (!start.betaVisible) failures.push(`${tag}: beta banner not visible`);
    const overlay = await readOverlay();
    if (overlay.onboarding) failures.push(`${tag}: first-run wizard auto-launched`);
    if (overlay.guide) failures.push(`${tag}: guided tour auto-launched`);
    if (overlay.modal) failures.push(`${tag}: blocking dialog visible on arrival`);
    const betaText = await page.locator('[data-testid="beta-banner"]').innerText().catch(() => '');
    if (!betaText.trim()) failures.push(`${tag}: beta banner text empty`);
    const betaHits = [...BANNED_SOURCES, ...JARGON_SOURCES].filter((source) => new RegExp(source, 'i').test(betaText));
    if (betaHits.length) failures.push(`${tag} beta banner: banned copy: ${betaHits.join(', ')}`);

    const quick = await page.evaluate(() => {
      const read = (testId) => {
        const el = document.querySelector(`[data-testid="${testId}"]`);
        if (!el) return null;
        const box = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const visible = box.width > 0 && box.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) !== 0;
        return { top: +box.top.toFixed(1), bottom: +box.bottom.toFixed(1), left: +box.left.toFixed(1), right: +box.right.toFixed(1), visible, text: el.textContent.replace(/\s+/g, ' ').trim() };
      };
      return {
        strip: read('dash-quick-start'),
        toggle: read('quick-import-lichess'),
        input: read('quick-import-username'),
        importBtn: read('quick-import-submit'),
        demoBtn: read('quick-try-demo'),
        vh: window.innerHeight,
        vw: window.innerWidth
      };
    });
    for (const key of ['strip', 'toggle', 'input', 'importBtn', 'demoBtn']) {
      const item = quick[key];
      if (!item || !item.visible) { failures.push(`${tag}: Quick Start ${key} missing`); continue; }
      if (item.top < 0 || item.bottom > quick.vh || item.left < 0 || item.right > quick.vw) failures.push(`${tag}: Quick Start ${key} not fully above the fold (${item.top}..${item.bottom} of ${quick.vh})`);
    }
    if (!/Import Games/i.test(quick.importBtn?.text || '')) failures.push(`${tag}: Quick Start import button label="${quick.importBtn?.text}"`);
    if (!/Try Demo Games/i.test(quick.demoBtn?.text || '')) failures.push(`${tag}: Quick Start demo button label="${quick.demoBtn?.text}"`);

    await page.click('[data-testid="quick-try-demo"]');
    const stripShown = await page.waitForSelector('[data-testid="demo-mode-strip"]', { timeout: 15_000 }).then(() => true).catch(() => false);
    if (!stripShown) failures.push(`${tag}: demo strip did not appear after Try Demo Games`);
    else {
      const stripText = (await page.locator('[data-testid="demo-mode-strip"]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
      if (!stripText.includes('Viewing demo games · Import your username')) failures.push(`${tag}: demo strip copy="${stripText}"`);
    }
    const isMobile = await page.evaluate(() => document.documentElement.dataset.viewportMode === 'mobile' || window.innerWidth <= 760);
    const populated = await page.waitForFunction((mobile) => {
      if (mobile) {
        const row = document.querySelector('[data-testid="dash-mobile-continue-review"]');
        return Boolean(row && /[1-9]\d* games? ready/.test(row.innerText || ''));
      }
      const kpi = document.querySelector('[data-testid="dash-kpi-strip"]');
      return Boolean(kpi && /[1-9]\d* tracked game/.test(kpi.innerText || ''));
    }, isMobile, { timeout: 10_000 }).then(() => true).catch(() => false);
    if (!populated) failures.push(`${tag}: dashboard did not populate after Try Demo Games`);
    const demoProfile = await page.evaluate(() => {
      try { return JSON.parse(localStorage.getItem('openchesscoach.accountOnboarding.v1') || '{}'); } catch (_err) { return {}; }
    });
    if (demoProfile.isDemo !== true || demoProfile.username !== 'Demo Classics' || demoProfile.importedCount !== 5) failures.push(`${tag}: demo profile was not saved`);
    const afterDemo = await check(`${tag} demo loaded`);
    if (afterDemo.overflow > 0) failures.push(`${tag}: demo overflow ${afterDemo.overflow}px`);
    if (stripShown) {
      await page.click('[data-testid="demo-mode-strip-dismiss"]');
      await page.waitForTimeout(120);
      if (await page.locator('[data-testid="demo-mode-strip"]').isVisible().catch(() => false)) failures.push(`${tag}: demo strip did not dismiss`);
    }

    if (consoleErrors.length) failures.push(`${tag}: console error: ${consoleErrors[0].slice(0, 140)}`);
    if (pageErrors.length) failures.push(`${tag}: page error: ${pageErrors[0].slice(0, 140)}`);
    await context.close();

    // Deep link on a cold profile: no blocking wizard or auto-tour.
    const deepContext = await prepareContext(viewport, { firstRun: true });
    const deepPage = await deepContext.newPage();
    deepPage.setDefaultTimeout(30_000);
    const deepErrors = [];
    deepPage.on('pageerror', (error) => deepErrors.push(error.message));
    await deepPage.goto(baseUrl.replace(/\/$/, '') + '/openings?tab=guide&opening=caro-kann', { waitUntil: 'domcontentloaded' });
    await deepPage.waitForSelector('[data-layout]');
    await deepPage.waitForTimeout(600);
    const deepOverlay = await deepPage.evaluate(() => ({
      onboarding: Boolean(document.querySelector('[data-testid="account-onboarding"]')),
      guide: Boolean(document.querySelector('[data-testid="interactive-guide"]')),
      modal: [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].some((el) => {
        const box = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return box.width > 0 && box.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden';
      })
    }));
    if (deepOverlay.onboarding) failures.push(`${tag}: deep link /openings auto-launched wizard`);
    if (deepOverlay.guide) failures.push(`${tag}: deep link /openings auto-launched tour`);
    if (deepOverlay.modal) failures.push(`${tag}: deep link /openings shows a blocking dialog`);
    for (const [route, testId] of [['/audit', 'audit-load-demo'], ['/dna', 'dna-load-demo'], ['/pacing', 'pacing-load-demo']]) {
      await deepPage.goto(baseUrl.replace(/\/$/, '') + route, { waitUntil: 'domcontentloaded' });
      await deepPage.waitForSelector('[data-layout]');
      const hasDemo = await deepPage.waitForSelector(`[data-testid="${testId}"]`, { timeout: 10_000 }).then(() => true).catch(() => false);
      if (!hasDemo) failures.push(`${tag}: ${route} missing Load Demo Games action on empty library`);
    }
    await deepPage.goto(baseUrl.replace(/\/$/, '') + '/audit', { waitUntil: 'domcontentloaded' });
    await deepPage.waitForSelector('[data-testid="audit-load-demo"]');
    await deepPage.click('[data-testid="audit-load-demo"]');
    const deepStrip = await deepPage.waitForSelector('[data-testid="demo-mode-strip"]', { timeout: 15_000 }).then(() => true).catch(() => false);
    if (!deepStrip) failures.push(`${tag}: /audit Load Demo Games did not activate demo mode`);
    const auditCleared = await deepPage.waitForFunction(() => !document.querySelector('[data-testid="audit-empty-demo"]'), null, { timeout: 10_000 }).then(() => true).catch(() => false);
    if (!auditCleared) failures.push(`${tag}: /audit demo action did not populate games`);
    if (deepErrors.length) failures.push(`${tag}: deep link page error: ${deepErrors[0].slice(0, 140)}`);
    await deepContext.close();
  }

  assert.deepEqual(failures, [], `First-run copy contract failures:\n${failures.join('\n')}`);
});

test('Blunder Shield uses plain chess verdicts, clean header spacing, footer attribution, and refutation handoffs', async () => {
  const viewports = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
  const failures = [];

  for (const viewport of viewports) {
    const tag = `${viewport.width}x${viewport.height}`;
    const context = await prepareContext({ width: viewport.width, height: viewport.height });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (message) => { if (message.type() === 'error' && !isCloudflareRumConsoleNoise(message.text(), page.url())) consoleErrors.push(message.text()); });
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.goto(baseUrl.replace(/\/$/, '') + '/puzzles?mode=shield', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="training-session-shield"]');
    await dismissGuide(page, { waitMs: 1500 });
    await page.waitForTimeout(150);

    const readShield = () => page.evaluate(() => {
      const visible = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
      const meta = document.querySelector('.shield-v2-meta');
      const metaItems = meta ? [...meta.children].filter(visible).map((el) => {
        const box = el.getBoundingClientRect();
        return { text: el.textContent.replace(/\s+/g, ' ').trim(), left: box.left, right: box.right, top: box.top, bottom: box.bottom };
      }) : [];
      const footer = document.querySelector('[data-testid="shield-source"]');
      const verdict = document.querySelector('[data-testid="shield-verdict"]');
      const reason = document.querySelector('[data-testid="shield-reason"]');
      const panel = document.querySelector('.shield-v2-panel');
      return {
        metaItems,
        footerText: footer ? footer.textContent.replace(/\s+/g, ' ').trim() : '',
        footerHref: footer?.getAttribute('href') || '',
        footerVisible: visible(footer),
        verdict: verdict ? verdict.textContent.replace(/\s+/g, ' ').trim() : '',
        reason: reason ? reason.textContent.replace(/\s+/g, ' ').trim() : '',
        panelText: panel ? panel.innerText : '',
        bodyText: document.body.innerText || '',
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        seeWhy: Boolean(document.querySelector('[data-testid="shield-see-why"]')),
        openAnalysis: Boolean(document.querySelector('[data-testid="shield-open-analysis"]'))
      };
    });

    const checkMeta = (label, info) => {
      if (info.metaItems.length < 3) failures.push(`${tag} ${label}: header meta items=${info.metaItems.length}`);
      const [turn, progress, rating] = info.metaItems;
      if (!/^(White|Black) to move$/.test(turn?.text || '')) failures.push(`${tag} ${label}: turn="${turn?.text}"`);
      if (!/^\d+ \/ \d+$/.test(progress?.text || '')) failures.push(`${tag} ${label}: progress="${progress?.text}"`);
      if (!/^Rating \d+$/.test(rating?.text || '')) failures.push(`${tag} ${label}: rating="${rating?.text}"`);
      for (let i = 0; i < info.metaItems.length; i += 1) {
        for (let j = i + 1; j < info.metaItems.length; j += 1) {
          const a = info.metaItems[i];
          const b = info.metaItems[j];
          const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (overlapX > 0.5 && overlapY > 0.5) failures.push(`${tag} ${label}: header items overlap (${a.text} / ${b.text})`);
        }
      }
      if (/Lichess CC0/i.test(info.metaItems.map((item) => item.text).join(' '))) failures.push(`${tag} ${label}: Lichess CC0 in header`);
      if (/centipawn|\bcp loss\b|trap triggered/i.test(info.panelText)) failures.push(`${tag} ${label}: jargon in panel`);
      if (!/^Source: Lichess #\w+$/.test(info.footerText)) failures.push(`${tag} ${label}: footer="${info.footerText}"`);
      if (!info.footerVisible) failures.push(`${tag} ${label}: footer not visible`);
      if (!/^https:\/\/lichess\.org\/training\//.test(info.footerHref)) failures.push(`${tag} ${label}: footer href="${info.footerHref}"`);
      if (info.overflow > 0) failures.push(`${tag} ${label}: overflow ${info.overflow}px`);
    };

    const initial = await readShield();
    checkMeta('initial', initial);
    if (initial.verdict !== 'Choose the safe move') failures.push(`${tag} initial: verdict="${initial.verdict}"`);

    await page.click('[data-testid="shield-choice-blunder"]');
    await page.waitForTimeout(250);
    const wrong = await readShield();
    checkMeta('blunder', wrong);
    if (!/^(Blunder|Mistake|Inaccuracy) — \S+$/.test(wrong.verdict)) failures.push(`${tag} blunder: verdict="${wrong.verdict}"`);
    if (!/drops \d+\.\d+ pawns/.test(wrong.reason)) failures.push(`${tag} blunder: reason="${wrong.reason}"`);
    if (!/was the safe move\.$/.test(wrong.reason)) failures.push(`${tag} blunder: reason="${wrong.reason}"`);
    if (!wrong.seeWhy || !wrong.openAnalysis) failures.push(`${tag} blunder: handoff buttons missing`);
    if (/Trap triggered/i.test(wrong.bodyText)) failures.push(`${tag} blunder: Trap triggered still present`);

    // Try again clears the verdict, then the blunder can be replayed for the refutation.
    await page.click('[data-testid="shield-try-again"]');
    await page.waitForTimeout(200);
    const reset = await readShield();
    if (reset.verdict !== 'Choose the safe move') failures.push(`${tag} try-again: verdict="${reset.verdict}"`);
    await page.click('[data-testid="shield-choice-blunder"]');
    await page.waitForTimeout(200);
    await page.click('[data-testid="shield-see-why"]');
    await page.waitForSelector('[data-testid="shield-line"]', { timeout: 20_000 }).catch(() => failures.push(`${tag} blunder: refutation line did not render`));
    await page.waitForTimeout(250);
    const resolved = await readShield();
    const consequenceText = resolved.reason.replace(/\. \S+ was the safe move\.$/, '');
    if (!/^\S+ (loses a [a-z]+ \(drops \d+\.\d+ pawns\)|allows mate in \d+|drops \d+\.\d+ pawns( after \S+)?)$/.test(consequenceText)) {
      failures.push(`${tag} blunder refutation: reason="${resolved.reason}"`);
    }
    const seeWhyLabel = (await page.locator('[data-testid="shield-see-why"]').innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
    if (seeWhyLabel !== 'Replay line') failures.push(`${tag} blunder refutation: see-why button="${seeWhyLabel}"`);
    const refutationLine = await page.locator('[data-testid="shield-line"]').innerText().catch(() => '');
    if (!refutationLine.trim()) failures.push(`${tag} blunder: refutation line empty`);

    const puzzleId = (wrong.footerText.match(/#(\w+)$/) || [])[1] || '';
    await page.click('[data-testid="shield-open-analysis"]');
    await page.waitForURL(/\/analysis(\?|$)/, { timeout: 15_000 }).catch(() => failures.push(`${tag} open-analysis: did not navigate to /analysis`));
    const bannerShown = puzzleId
      ? await page.waitForFunction((id) => (document.body.innerText || '').includes(`Puzzle ${id}`), puzzleId, { timeout: 15_000 }).then(() => true).catch(() => false)
      : false;
    if (!puzzleId || !bannerShown) failures.push(`${tag} open-analysis: banner missing "Puzzle ${puzzleId}"`);
    await page.waitForTimeout(300);
    const analysisText = await page.locator('body').innerText().catch(() => '');
    if (/centipawn|\bcp loss\b|trap triggered/i.test(analysisText)) failures.push(`${tag} open-analysis: jargon in analysis handoff`);

    // Return to the shield and verify the safe choice on the next dilemma.
    await page.goto(baseUrl.replace(/\/$/, '') + '/puzzles?mode=shield', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="training-session-shield"]');
    await dismissGuide(page, { waitMs: 1000 });
    await page.waitForTimeout(200);
    await page.click('[data-testid="shield-choice-good"]');
    await page.waitForTimeout(400);
    const safe = await readShield();
    checkMeta('safe', safe);
    if (!/^(Safe move|Good eye) — \S+$/.test(safe.verdict)) failures.push(`${tag} safe: verdict="${safe.verdict}"`);
    if (!/keeps (your [+-]\d+\.\d+ edge|the position (level|at [+-]\d+\.\d+|safe))\.$/.test(safe.reason)) failures.push(`${tag} safe: reason="${safe.reason}"`);
    if (!safe.seeWhy || !safe.openAnalysis) failures.push(`${tag} safe: handoff buttons missing`);

    await page.click('[data-testid="shield-see-why"]');
    await page.waitForSelector('[data-testid="shield-line"]', { timeout: 10_000 }).catch(() => failures.push(`${tag} safe: line did not render`));
    const lineText = await page.locator('[data-testid="shield-line"]').innerText().catch(() => '');
    if (!lineText.trim()) failures.push(`${tag} safe: line empty`);

    if (consoleErrors.length) failures.push(`${tag}: console error: ${consoleErrors[0].slice(0, 140)}`);
    if (pageErrors.length) failures.push(`${tag}: page error: ${pageErrors[0].slice(0, 140)}`);
    await context.close();
  }

  assert.deepEqual(failures, [], `Blunder Shield copy contract failures:\n${failures.join('\n')}`);
});

test('endgame drills and conversion trainer keep source attribution out of titles and free of raw Lichess CC0 labels', async () => {
  const viewports = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
  const failures = [];

  for (const viewport of viewports) {
    const tag = `${viewport.width}x${viewport.height}`;
    const context = await prepareContext({ width: viewport.width, height: viewport.height });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (message) => { if (message.type() === 'error' && !isCloudflareRumConsoleNoise(message.text(), page.url())) consoleErrors.push(message.text()); });
    page.on('pageerror', (error) => pageErrors.push(error.message));

    for (const [tab, selector] of [['drills', '.occ-endgame-drill-panel'], ['conversion', '.occ-conversion-panel']]) {
      await page.goto(baseUrl.replace(/\/$/, '') + `/endgames?tab=${tab}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector(selector, { timeout: 30_000 }).catch(() => failures.push(`${tag} ${tab}: panel ${selector} missing`));
      await dismissGuide(page);
      await page.waitForTimeout(150);
      const info = await page.evaluate(({ panelSelector, jargonSources }) => {
        const visible = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
        const text = document.body.innerText || '';
        const panel = document.querySelector(panelSelector);
        const title = panel?.querySelector('.occ-rail-section-title')?.textContent?.replace(/\s+/g, ' ').trim() || '';
        const rawHeads = [...document.querySelectorAll('h1, h2, h3, .occ-rail-section-eyebrow, .occ-rail-section-title')]
          .filter(visible)
          .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
          .filter((value) => /Lichess CC0/i.test(value));
        const source = panel?.querySelector('.occ-conversion-source')?.textContent?.replace(/\s+/g, ' ').trim() || '';
        const jargon = jargonSources.filter((pattern) => new RegExp(pattern, 'i').test(text));
        return { title, rawHeads, source, jargon, overflow: document.documentElement.scrollWidth - window.innerWidth };
      }, { panelSelector: selector, jargonSources: JARGON_SOURCES });

      if (!info.title) failures.push(`${tag} ${tab}: missing panel title`);
      if (/Lichess CC0/i.test(info.title)) failures.push(`${tag} ${tab}: raw title "${info.title}"`);
      if (info.rawHeads.length) failures.push(`${tag} ${tab}: Lichess CC0 heading: ${info.rawHeads.join(' | ')}`);
      if (info.jargon.length) failures.push(`${tag} ${tab}: jargon: ${info.jargon.join(', ')}`);
      if (/Lichess CC0/i.test(info.source)) failures.push(`${tag} ${tab}: raw source "${info.source}"`);
      if (tab === 'conversion' && info.source && !/^Source: Lichess #\w+$/.test(info.source)) failures.push(`${tag} ${tab}: source="${info.source}"`);
      if (info.overflow > 0) failures.push(`${tag} ${tab}: overflow ${info.overflow}px`);
    }

    if (consoleErrors.length) failures.push(`${tag}: console error: ${consoleErrors[0].slice(0, 140)}`);
    if (pageErrors.length) failures.push(`${tag}: page error: ${pageErrors[0].slice(0, 140)}`);
    await context.close();
  }

  assert.deepEqual(failures, [], `Endgame attribution failures:\n${failures.join('\n')}`);
});

test('every Lichess Opening Explorer URL in the web source uses explorer.lichess.org', async () => {
  const fs = await import('node:fs');
  const srcRoot = path.join(WEB_ROOT, 'src');
  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|jsx|mjs)$/.test(entry.name) && !/\.test\./.test(entry.name)) files.push(full);
    }
  };
  walk(srcRoot);
  const bad = [];
  const hosts = new Set();
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    for (const match of text.matchAll(/explorer\.lichess\.[a-z]+/gi)) {
      const host = match[0].toLowerCase();
      hosts.add(host);
      if (host !== 'explorer.lichess.org') bad.push(`${path.relative(WEB_ROOT, file)}: ${match[0]}`);
    }
  }
  assert.ok(hosts.size > 0, 'expected at least one Lichess Opening Explorer URL in src');
  assert.deepEqual(bad, [], `Non-canonical Lichess Opening Explorer hosts:\n${bad.join('\n')}`);
});

test('every UI style preset resolves canonical shadcn variables in the browser', async () => {
  const context = await prepareContext({ width: 1440, height: 900 });
  const page = await context.newPage();
  await page.goto(baseUrl.replace(/\/$/, '') + '/dashboard', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-layout]');

  for (const style of UI_STYLES) {
    const values = await page.evaluate((styleId) => {
      document.documentElement.dataset.uiStyle = styleId;
      const cs = getComputedStyle(document.documentElement);
      const names = ['--background', '--foreground', '--card', '--primary', '--primary-foreground', '--destructive', '--border', '--radius', '--radius-sm', '--radius-md', '--radius-lg', '--radius-board', '--radius-pill', '--occ-bg', '--occ-mint'];
      return Object.fromEntries(names.map((name) => [name, cs.getPropertyValue(name).trim()]));
    }, style.id);
    for (const [name, value] of Object.entries(values)) {
      assert.ok(value, `Style "${style.id}" did not resolve ${name} in the browser`);
    }
    assert.equal(values['--radius-board'], '10px');
  }
  await context.close();
});
