/**
 * Desktop Layout Utilization / Anti-Cramming audit.
 *
 * Verifies that desktop layouts use the space available on 1920x1080,
 * 1440x900 and 1280x800 across both themes instead of leaving large dead
 * space while squeezing panels into internal scroll traps.
 *
 * Checks (route/state aware):
 *   1. Crammed-despite-space: .review-summary-counts, .review-summary-side,
 *      .review-summary-tab-body, .ab-panel, .analysis-panel scroll internally
 *      (scrollHeight > clientHeight + 4) while the viewport has >= 100px unused
 *      vertical space below the stage.
 *   2. Excessive horizontal dead space (1920x1080 / 1440x900): main workspace
 *      stage < 76% of available main-pane width while a stage child is
 *      clipped / truncated / scrolling.
 *   3. Vertical underfill on board routes (1920x1080): > 160px empty vertical
 *      void below the board+controls stage while the board is capped below 740px.
 *   4. Overflow regression (all sizes): horizontal page overflow
 *      (scrollWidth > clientWidth) or any clipped board control.
 *
 * Also captures 1920x1080 screenshots of /review (Summary), /analysis,
 * /puzzles, /dna and /dashboard into .visual-review/.
 *
 * Usage: npm run test:layout-utilization [-- --theme=forest-club]
 */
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
const PORT = 4195;
const BASE_URL = 'http://127.0.0.1:' + PORT;

const THEMES = ['forest-club', 'frutiger-aero'];
const VIEWPORTS = [
  { name: '1080p', width: 1920, height: 1080 },
  { name: '900p', width: 1440, height: 900 },
  { name: '800p', width: 1280, height: 800 }
];

const DEAD_SPACE_MIN = 100;
const STAGE_FILL_MIN = 0.76;
const UNDERFILL_VOID_MAX = 160;
const BOARD_CAP_MIN = 740;
const CRAM_TOLERANCE = 4;
const FILL_CHECK_MIN_WIDTH = 1440;
const CAPTURE_VIEWPORT = '1080p';
const BT = String.fromCharCode(96);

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

async function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch (_err) { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('Preview server did not respond at ' + url + ' within ' + timeoutMs + 'ms');
}

async function seedApp(page, games, theme) {
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.evaluate(async ({ seedReviews, uiTheme }) => {
    window.localStorage.setItem('occ.interactiveGuide.v1.seen', '1');
    window.localStorage.setItem('openchesscoach.accountOnboarding.v1', JSON.stringify({ completed: true, skipped: true }));
    window.localStorage.setItem('openchesscoach.libraryLimit', '100');
    window.localStorage.setItem('openchesscoach.uiStyle', uiTheme);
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

/** Runs inside the browser. Must stay self-contained. */
function measureLayout() {
  const rectOf = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height };
  };
  const visible = (el) => {
    if (!(el instanceof HTMLElement)) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) <= 0.01) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const describe = (el) => {
    const tag = el.tagName.toLowerCase();
    const raw = typeof el.className === 'string' ? el.className : '';
    const cls = raw.split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    const tid = el.getAttribute('data-testid');
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 24);
    return tag + (cls ? '.' + cls : '') + (tid ? '[' + tid + ']' : '') + (text ? ' "' + text + '"' : '');
  };
  const panelInfo = (el) => {
    if (!el) return null;
    const cs = getComputedStyle(el);
    return {
      rect: rectOf(el),
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      overflowY: cs.overflowY,
      overflowX: cs.overflowX
    };
  };

  const doc = document.documentElement;
  const main = document.querySelector('main.main') || document.querySelector('main');
  const sidebar = document.querySelector('.occ-sidebar');
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let kind = 'content';
  let pageEl = null;
  let stageEl = null;
  let boardEl = null;

  if (document.querySelector('.review-summary-screen .review-summary-grid')) {
    kind = 'review-summary';
    pageEl = document.querySelector('.review-summary');
    stageEl = document.querySelector('.review-summary-grid');
    boardEl = document.querySelector('.review-summary-board');
  } else if (document.querySelector('.review-screen.analysis-screen .analysis-layout')) {
    kind = 'review-active';
    pageEl = document.querySelector('.review-screen.analysis-screen .analysis-layout');
    stageEl = pageEl;
    const mainCol = document.querySelector('.analysis-main');
    boardEl = (mainCol && mainCol.querySelector('.board-wrap')) || document.querySelector('.analysis-board-column');
  } else if (document.querySelector('.ab-screen .ab-layout')) {
    kind = 'analysis';
    pageEl = document.querySelector('.page.occ-layout-board') || document.querySelector('.ab-screen');
    stageEl = document.querySelector('.ab-layout');
    const col = document.querySelector('.ab-board-column');
    boardEl = (col && col.querySelector('.board-wrap')) || col;
  } else if (document.querySelector('.page.puzzle-page .puzzle-content')) {
    kind = 'puzzles';
    pageEl = document.querySelector('.page.puzzle-page');
    stageEl = document.querySelector('.puzzle-content');
    const tb = document.querySelector('.training-board') || document.querySelector('.puzzle-board');
    boardEl = (tb && (tb.querySelector('.cm-board-stage') || tb.querySelector('.board-wrap'))) || tb;
  } else {
    pageEl = document.querySelector('.page.occ-layout') || document.querySelector('.page');
    stageEl = null;
  }

  const pageCs = pageEl ? getComputedStyle(pageEl) : null;
  const pageRect = rectOf(pageEl);
  const stageRect = rectOf(stageEl);
  const boardRect = rectOf(boardEl);
  const mainLeft = main ? main.getBoundingClientRect().left : (sidebar ? sidebar.getBoundingClientRect().right : 0);
  const padL = pageCs ? (parseFloat(pageCs.paddingLeft) || 0) : 0;
  const padR = pageCs ? (parseFloat(pageCs.paddingRight) || 0) : 0;

  // Available main-pane width = right of the sidebar minus page padding.
  const availableMain = Math.max(0, (vw - mainLeft) - padL - padR);

  let measuredStageWidth = 0;
  if (kind === 'content') {
    measuredStageWidth = pageEl ? (pageRect.width - padL - padR) : 0;
  } else if (kind === 'review-active') {
    // .analysis-layout includes its own horizontal padding.
    measuredStageWidth = stageEl ? (stageRect.width - padL - padR) : 0;
  } else {
    measuredStageWidth = stageRect ? stageRect.width : 0;
  }

  const stageBottom = stageRect ? stageRect.bottom : (pageRect ? pageRect.bottom : 0);
  const docSH = doc.scrollHeight;
  const deadSpace = docSH > vh + 1 ? 0 : Math.max(0, vh - stageBottom);

  // Panels that must not be internally crammed while desktop space is free.
  const panelSelectors = [
    '.review-summary-side',
    '.review-summary-counts',
    '.review-summary-tab-body',
    '.ab-panel',
    '.analysis-panel'
  ];
  const panels = [];
  for (const sel of panelSelectors) {
    const el = document.querySelector(sel);
    if (el && visible(el)) panels.push({ selector: sel, ...panelInfo(el) });
  }

  // Children of the stage that are clipped / truncated / scrolling.
  const crampedChildren = [];
  const scanRoot = kind === 'content' ? null : stageEl;
  if (scanRoot) {
    const all = scanRoot.querySelectorAll('*');
    for (const el of all) {
      if (!(el instanceof HTMLElement)) continue;
      if (el.closest('svg')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 48 || r.height < 12) continue;
      const clipX = ['hidden', 'clip', 'auto', 'scroll'].includes(cs.overflowX) && el.scrollWidth > el.clientWidth + 2;
      const clipY = ['hidden', 'auto', 'scroll'].includes(cs.overflowY) && el.scrollHeight > el.clientHeight + 4 && r.height > 24;
      if (clipX || clipY) {
        crampedChildren.push({
          el: describe(el),
          kind: clipX ? 'clipped-x' : 'scrolling-y',
          scrollW: el.scrollWidth,
          clientW: el.clientWidth,
          scrollH: el.scrollHeight,
          clientH: el.clientHeight
        });
        if (crampedChildren.length >= 8) break;
      }
    }
  }

  // Clipped board controls (board routes only).
  const clippedControls = [];
  if (scanRoot && boardRect) {
    const controls = scanRoot.querySelectorAll('button, [role="button"], select, input, a.primary, a.secondary, .review-start');
    for (const el of controls) {
      if (!(el instanceof HTMLElement) || !visible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      // Walk ancestors to the stage root. A control is only counted as clipped when
      // a non-scrollable hidden/clip ancestor cuts it off:
      //  - scroll containers (overflow auto/scroll) keep the control reachable by scrolling;
      //  - single-line ellipsis containers (e.g. .ab-line-moves PV lines) truncate by design.
      let clipped = null;
      let intentional = false;
      let scrollableX = false;
      let scrollableY = false;
      let anc = el.parentElement;
      while (!clipped && !intentional && anc && anc !== scanRoot.parentElement) {
        const acs = getComputedStyle(anc);
        const ellipsisX = ['hidden', 'clip'].includes(acs.overflowX) && acs.textOverflow === 'ellipsis' && acs.whiteSpace === 'nowrap';
        if (ellipsisX) { intentional = true; break; }
        const scrollX = ['auto', 'scroll'].includes(acs.overflowX);
        const scrollY = ['auto', 'scroll'].includes(acs.overflowY);
        if (scrollX) scrollableX = true;
        if (scrollY) scrollableY = true;
        const hidesX = ['hidden', 'clip'].includes(acs.overflowX) && !scrollX;
        const hidesY = ['hidden', 'clip'].includes(acs.overflowY) && !scrollY;
        const ar = anc.getBoundingClientRect();
        // Once an inner scroll container covers an axis, the control is reachable
        // by scrolling it; an outer hidden ancestor clips the scroll container,
        // not the control, so don't blame the control for it.
        if (hidesX && !scrollableX && (r.left < ar.left - 1.5 || r.right > ar.right + 1.5)) {
          clipped = 'clipped horizontally by ' + describe(anc);
        } else if (hidesY && !scrollableY && (r.top < ar.top - 1.5 || r.bottom > ar.bottom + 1.5)) {
          clipped = 'clipped vertically by ' + describe(anc);
        }
        anc = anc.parentElement;
      }
      if (!clipped && !intentional && !scrollableX && (r.right > vw + 1 || r.left < -1)) {
        clipped = 'outside viewport horizontally';
      }
      if (clipped && !intentional) {
        clippedControls.push({ el: describe(el), reason: clipped });
        if (clippedControls.length >= 8) break;
      }
    }
  }

  // /review summary detail for reporting.
  let summary = null;
  if (kind === 'review-summary') {
    const counts = document.querySelector('.review-summary-counts');
    const side = document.querySelector('.review-summary-side');
    const tabBody = document.querySelector('.review-summary-tab-body');
    let rows = 0;
    let visibleRows = 0;
    let rowHeight = 0;
    if (counts) {
      const rowEls = Array.from(counts.querySelectorAll('.summary-count-row'));
      rows = rowEls.length;
      const vis = rowEls.filter((x) => getComputedStyle(x).display !== 'none');
      visibleRows = vis.length;
      rowHeight = vis[0] ? Math.round(vis[0].getBoundingClientRect().height) : 0;
    }
    const actions = document.querySelector('.review-summary-actions');
    summary = {
      counts: panelInfo(counts),
      side: panelInfo(side),
      tabBody: panelInfo(tabBody),
      rows,
      visibleRows,
      rowHeight,
      actionsBottom: actions ? rectOf(actions).bottom : null
    };
  }

  return {
    kind,
    vw,
    vh,
    docSW: doc.scrollWidth,
    docCW: doc.clientWidth,
    docSH,
    mainLeft: Math.round(mainLeft),
    padL,
    padR,
    availableMain: Math.round(availableMain),
    stageWidth: Math.round(measuredStageWidth),
    stageRect,
    stageBottom: Math.round(stageBottom),
    deadSpace: Math.round(deadSpace),
    boardRect,
    pageRect,
    panels,
    crampedChildren,
    clippedControls,
    summary
  };
}

/** Applies the audit rules to a measurement. Runs in Node. */
function evaluateLayout(m, vp) {
  const violations = [];
  const boardRoute = ['review-summary', 'review-active', 'analysis', 'puzzles'].includes(m.kind);
  const boardWidth = m.boardRect ? Math.round(m.boardRect.width) : null;

  // 1. Crammed-despite-space.
  if (m.deadSpace >= DEAD_SPACE_MIN) {
    for (const p of m.panels || []) {
      if (p.scrollHeight > p.clientHeight + CRAM_TOLERANCE) {
        violations.push({
          rule: 'crammed-despite-space',
          detail: p.selector + ' scrollHeight ' + p.scrollHeight + ' > clientHeight ' + p.clientHeight + ' while ' + m.deadSpace + 'px dead space below stage'
        });
      }
    }
  }

  // 2. Excessive horizontal dead space (wide desktop only).
  if (vp.width >= FILL_CHECK_MIN_WIDTH && m.availableMain > 0) {
    const fill = m.stageWidth / m.availableMain;
    if (fill < STAGE_FILL_MIN && m.crampedChildren.length > 0) {
      violations.push({
        rule: 'horizontal-dead-space',
        detail: 'stage ' + m.stageWidth + 'px = ' + Math.round(fill * 100) + '% of ' + m.availableMain + 'px available while ' + m.crampedChildren.length + ' child(ren) clipped/scrolling (' + m.crampedChildren[0].el + ': ' + m.crampedChildren[0].kind + ')'
      });
    }
  }

  // 3. Vertical underfill on board routes (1920x1080 only).
  if (vp.width >= 1920 && boardRoute && boardWidth !== null) {
    if (boardWidth < BOARD_CAP_MIN && m.deadSpace > UNDERFILL_VOID_MAX) {
      violations.push({
        rule: 'vertical-underfill',
        detail: 'board capped at ' + boardWidth + 'px (< ' + BOARD_CAP_MIN + 'px) with ' + m.deadSpace + 'px empty void below stage'
      });
    }
  }

  // 4. Overflow regressions (all sizes).
  if (m.docSW > m.docCW) {
    violations.push({
      rule: 'horizontal-overflow',
      detail: 'document scrollWidth ' + m.docSW + ' > clientWidth ' + m.docCW
    });
  }
  for (const c of m.clippedControls || []) {
    violations.push({
      rule: 'clipped-board-control',
      detail: c.el + ' — ' + c.reason
    });
  }

  const fillPct = m.availableMain > 0 ? Math.round((m.stageWidth / m.availableMain) * 100) : null;
  return {
    violations,
    metrics: {
      kind: m.kind,
      stageFillPct: fillPct,
      stageWidth: m.stageWidth,
      availableMain: m.availableMain,
      boardWidth,
      stageBottom: m.stageBottom,
      deadSpace: m.deadSpace,
      docSW: m.docSW,
      docCW: m.docCW,
      docSH: m.docSH,
      rows: m.summary ? (m.summary.visibleRows + '/' + m.summary.rows) : undefined,
      countsScroll: m.summary && m.summary.counts ? (m.summary.counts.scrollHeight + '/' + m.summary.counts.clientHeight) : undefined
    }
  };
}

async function settle(page, ms = 450) {
  await page.waitForTimeout(ms);
}

async function gotoRoute(page, route, waitSelector = 'h1, main') {
  await page.goto(BASE_URL + route, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector(waitSelector, { timeout: 25000 }).catch(() => {});
  await settle(page, 650);
}

async function clickIfPresent(page, selector, opts = {}) {
  const loc = page.locator(selector).first();
  try {
    if (await loc.count() === 0) return false;
    if (!(await loc.isVisible().catch(() => false))) return false;
    await loc.click({ timeout: opts.timeout || 5000 });
    await settle(page, opts.settle || 450);
    return true;
  } catch (_err) {
    return false;
  }
}

async function waitForDnaIdle(page) {
  await page.waitForFunction(() => {
    const busy = document.querySelector('[data-testid$="-loading"]');
    return !busy;
  }, { timeout: 30000 }).catch(() => {});
  await settle(page, 300);
}

async function runStates(page, { theme, vp, onState, capture }) {
  const measure = async (label) => {
    await settle(page, 250);
    const m = await page.evaluate(measureLayout);
    onState({ label, measurement: m });
    return m;
  };
  const attempt = async (label, fn) => {
    try {
      await fn();
    } catch (err) {
      onState({ label, error: String(err && err.message ? err.message : err) });
    }
  };

  // /review: Summary + active ply
  await attempt('/review (summary)', async () => {
    await gotoRoute(page, '/review');
    let opened = await clickIfPresent(page, '.gr-review-primary', { settle: 900 });
    if (!opened) {
      const row = page.locator('.gr-game-row[aria-label*="Reviewed"]').first();
      if (await row.count() && await row.isVisible().catch(() => false)) {
        await row.click();
        await settle(page, 900);
      }
    }
    await page.waitForSelector('.review-summary-screen', { timeout: 15000 }).catch(() => {});
    await settle(page, 700);
    await measure('/review (summary)');
    if (capture) await capture('/review-summary', page);
  });

  await attempt('/review (active ply)', async () => {
    const started = await clickIfPresent(page, '[data-testid="start-review"]', { settle: 1200 });
    if (!started) throw new Error('start-review control not found');
    await page.waitForSelector('.review-screen.analysis-screen .analysis-layout, .analysis-layout', { timeout: 15000 }).catch(() => {});
    await settle(page, 800);
    await measure('/review (active ply)');
  });

  await attempt('/analysis', async () => {
    await gotoRoute(page, '/analysis', '.ab-screen, [data-testid="ab-board-host"]');
    await settle(page, 700);
    await measure('/analysis');
    if (capture) await capture('/analysis', page);
  });

  await attempt('/puzzles', async () => {
    await gotoRoute(page, '/puzzles', '[data-testid="puzzle-hub-tabs"], .puzzle-content');
    await settle(page, 700);
    await measure('/puzzles');
    if (capture) await capture('/puzzles', page);
  });

  await attempt('/dashboard', async () => {
    await gotoRoute(page, '/dashboard');
    await measure('/dashboard');
    if (capture) await capture('/dashboard', page);
  });

  await attempt('/dna', async () => {
    await gotoRoute(page, '/dna', '[data-testid="dna-elo-page"], h1');
    await waitForDnaIdle(page);
    await measure('/dna');
    if (capture) await capture('/dna', page);
  });

  await attempt('/library', async () => {
    await gotoRoute(page, '/library', '[data-testid="library-page"]');
    await page.waitForFunction(() => document.querySelectorAll('.library-row').length > 0, { timeout: 15000 }).catch(() => {});
    await settle(page, 500);
    await measure('/library');
  });

  await attempt('/settings', async () => {
    await gotoRoute(page, '/settings', '[data-testid="settings-subnav"]');
    await measure('/settings');
  });
}

async function main() {
  const args = process.argv.slice(2);
  const themeFilter = args.find((a) => a.startsWith('--theme='))?.slice('--theme='.length);

  if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
    console.error('apps/web/dist/index.html is missing. Run "npm run build --workspace=@openchesscoach/web" first.');
    process.exit(1);
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const games = generateRealisticDataset(105);
  assertRealisticDataset(games);

  const viteBin = path.resolve(WEB_DIR, '../../node_modules/vite/bin/vite.js');
  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'],
    { cwd: WEB_DIR, stdio: 'ignore' }
  );

  const themes = themeFilter ? THEMES.filter((t) => t === themeFilter) : THEMES;
  if (themes.length === 0) {
    console.error('Unknown theme. Use --theme=forest-club|frutiger-aero');
    killTree(server);
    process.exit(2);
  }

  const report = {
    generatedAt: new Date().toISOString(),
    thresholds: {
      deadSpaceMin: DEAD_SPACE_MIN,
      stageFillMin: STAGE_FILL_MIN,
      underfillVoidMax: UNDERFILL_VOID_MAX,
      boardCapMin: BOARD_CAP_MIN,
      cramTolerance: CRAM_TOLERANCE
    },
    dataset: { games: games.length },
    states: [],
    captures: [],
    totalViolations: 0
  };

  try {
    await waitForServer(BASE_URL);
    const browser = await chromium.launch({
      headless: true,
      executablePath: resolveChromiumExecutable() || undefined
    });
    try {
      for (const theme of themes) {
        for (const vp of VIEWPORTS) {
          const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
          const page = await context.newPage();
          await page.route('**/*', (route) => {
            const u = route.request().url();
            if (u.startsWith('https://api.chess.com/') || u.startsWith('https://lichess.org/') || u.startsWith('https://explorer.lichess.org/')) {
              return route.abort();
            }
            return route.continue();
          });
          await seedApp(page, games, theme);

          const doCapture = vp.name === CAPTURE_VIEWPORT && vp.width === 1920;
          const capture = async (slug, targetPage) => {
            const file = 'layout-utilization__' + theme + '__1920x1080__' + slug.replace(/^\//, '').replace(/[^a-z0-9]+/gi, '-') + '.png';
            const filePath = path.join(OUT_DIR, file);
            await targetPage.screenshot({ path: filePath, fullPage: false });
            report.captures.push({ theme, viewport: vp.name, state: slug, file });
          };

          await runStates(page, {
            theme,
            vp,
            capture: doCapture ? capture : null,
            onState: ({ label, measurement, error }) => {
              if (error) {
                report.totalViolations += 1;
                report.states.push({ theme, viewport: vp.name, state: label, error });
                console.log('[ERROR] ' + theme + ' ' + vp.name + ' ' + label + ': ' + error);
                return;
              }
              const result = evaluateLayout(measurement, vp);
              report.totalViolations += result.violations.length;
              report.states.push({
                theme,
                viewport: vp.name,
                viewportWidth: vp.width,
                viewportHeight: vp.height,
                state: label,
                metrics: result.metrics,
                violations: result.violations
              });
              const status = result.violations.length ? 'FAIL (' + result.violations.length + ')' : 'PASS';
              const mt = result.metrics;
              console.log(
                '[' + status + '] ' + theme + ' ' + vp.width + 'x' + vp.height + ' ' + label
                + ' · board ' + (mt.boardWidth != null ? mt.boardWidth + 'px' : '-')
                + ' · fill ' + (mt.stageFillPct != null ? mt.stageFillPct + '%' : '-')
                + ' · dead ' + mt.deadSpace + 'px'
                + (mt.rows ? ' · counts ' + mt.rows : '')
              );
              for (const v of result.violations) {
                console.log('   -> ' + v.rule + ': ' + v.detail);
              }
            }
          });
          await context.close();
        }
      }
    } finally {
      await browser.close();
    }
  } finally {
    killTree(server);
  }

  writeFileSync(path.join(OUT_DIR, 'layout-utilization.json'), JSON.stringify(report, null, 2));
  const md = [
    '# Desktop Layout Utilization Audit',
    '',
    'Generated: ' + report.generatedAt,
    'Viewports: 1920x1080 · 1440x900 · 1280x800 · Themes: ' + themes.join(', '),
    'States: ' + report.states.length + ' · Total violations: ' + report.totalViolations,
    '',
    '## States',
    '',
    '| Theme | Viewport | State | Board | Fill % | Dead space | Counts rows | Violations |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...report.states.map((s) => {
      if (s.error) return '| ' + s.theme + ' | ' + s.viewport + ' | ' + s.state + ' | - | - | - | - | ERROR: ' + s.error + ' |';
      const m = s.metrics;
      return '| ' + s.theme + ' | ' + s.viewport + ' | ' + s.state + ' | ' + (m.boardWidth != null ? m.boardWidth + 'px' : '-') + ' | '
        + (m.stageFillPct != null ? m.stageFillPct + '%' : '-') + ' | ' + m.deadSpace + 'px | ' + (m.rows || '-') + ' | ' + s.violations.length + ' |';
    }),
    '',
    '## Violations',
    '',
    ...(report.totalViolations === 0 ? ['None.'] : report.states.flatMap((s) => {
      if (s.error) return ['- **' + s.theme + ' / ' + s.viewport + ' / ' + s.state + '**: ' + s.error];
      if (!s.violations.length) return [];
      return ['### ' + s.theme + ' / ' + s.viewport + ' / ' + s.state, ...s.violations.map((v) => '- **' + v.rule + '**: ' + v.detail), ''];
    })),
    '',
    '## 1920x1080 Captures',
    '',
    ...report.captures.map((c) => '- ' + BT + c.file + BT + ' (' + c.theme + ' · ' + c.state + ')')
  ].join('\n');
  writeFileSync(path.join(OUT_DIR, 'layout-utilization.md'), md);

  console.log('\nLayout utilization audit complete: ' + report.states.length + ' states, ' + report.totalViolations + ' violations, ' + report.captures.length + ' captures -> ' + path.join(OUT_DIR, 'layout-utilization.md'));
  if (report.totalViolations > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
