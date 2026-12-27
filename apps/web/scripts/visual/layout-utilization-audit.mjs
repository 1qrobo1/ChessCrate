/**
 * Adaptive Layout Utilization / Anti-Cramming audit.
 *
 * Verifies that the adaptive layout layer (container queries, progressive
 * disclosure, expandable/scrollable stages) behaves on standard AND
 * non-standard viewports across both themes:
 *   - 2560x1080, 1920x1080, 1536x864 (roomy desktops)
 *   - 1366x720, 1100x680 (short laptops), 960x1040 (tall narrow split)
 *   - 390x844 (mobile reference)
 *
 * Routes: /review (summary + active ply), /analysis, /puzzles, /dashboard,
 * /dna, /library, /blunders (route /audit), /settings.
 *
 * Checks (non-mobile):
 *   1. horizontal-overflow: document scrollWidth > clientWidth + 1.
 *   2. tiny-board: board < 320px on a board route.
 *   3. vertical-underfill: landscape desktop (width >= 1100, width > height)
 *      board route with board < 740px and > 160px dead space below the stage.
 *   4. crammed-despite-space: an inner panel scrolls while >= 80px (roomy,
 *      height >= 864) or >= 100px (other) of the viewport is unused below the
 *      stage; plus /review summary must show all 11 classification rows
 *      without an internal scroll at 1920x1080 and 2560x1080.
 *   5. horizontal-fill: stage < 76% of available main width while a stage
 *      child is clipped/scrolling; board stages must reach >= 76% at 1920x1080.
 *   6. overlap: interactive stage elements overlapping each other.
 *   7. clipped/off-screen board controls: clipped horizontally by a hidden
 *      ancestor, or vertically off-screen when the page cannot scroll.
 *   8. disclosure: cramped viewports (1366x720, 960x1040, 1100x680) must show
 *      accessible [data-adaptive-toggle] buttons (aria-expanded=false,
 *      aria-controls targets hidden) that expand + collapse with no overflow;
 *      roomy viewports must show every [data-adaptive-region] expanded with no
 *      toggle; mobile must render zero toggles and zero hidden regions.
 *
 * Captures (both themes): /review (summary + active ply), /analysis and
 * /dashboard at 1920x1080, 1366x720 and 960x1040 into .visual-review/.
 *
 * Usage: npm run test:layout-utilization [-- --theme=forest-club] [-- --viewport=1920x1080]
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
  { name: '2560x1080', width: 2560, height: 1080 },
  { name: '1920x1080', width: 1920, height: 1080 },
  { name: '1536x864', width: 1536, height: 864 },
  { name: '1366x720', width: 1366, height: 720 },
  { name: '960x1040', width: 960, height: 1040 },
  { name: '1100x680', width: 1100, height: 680 },
  { name: '390x844', width: 390, height: 844 }
];

const MOBILE_MAX_WIDTH = 768;
const TINY_BOARD_MIN = 320;
const BOARD_CAP_MIN = 740;
const UNDERFILL_VOID_MAX = 160;
const STAGE_FILL_MIN = 0.76;
const DEAD_SPACE_MIN = 100;
const DEAD_SPACE_MIN_ROOMY = 80;
const CRAM_TOLERANCE = 4;
const FILL_CHECK_MIN_WIDTH = 1366;
const SUMMARY_ROOMY_VIEWPORTS = new Set(['1920x1080', '2560x1080']);
const FILL_REQUIRED_VIEWPORTS = new Set(['1920x1080']);
const CRAMMED_VIEWPORTS = new Set(['1366x720', '960x1040', '1100x680']);
const CAPTURE_VIEWPORTS = new Set(['1920x1080', '1366x720', '960x1040']);
const CAPTURE_SLUGS = new Set(['review-summary', 'review-active', 'analysis', 'dashboard']);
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
  const isMobileMode = doc.dataset.viewportMode === 'mobile';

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
  } else if (document.querySelector('[data-testid="blunder-fix-grid-page"]')) {
    kind = 'audit';
    pageEl = document.querySelector('[data-testid="blunder-fix-grid-page"]');
    stageEl = null;
  } else if (document.querySelector('[data-testid="dna-elo-page"]')) {
    kind = 'dna';
    pageEl = document.querySelector('[data-testid="dna-elo-page"]');
    stageEl = null;
  } else if (document.querySelector('[data-testid="library-page"]')) {
    kind = 'library';
    pageEl = document.querySelector('[data-testid="library-page"]');
    stageEl = null;
  } else if (document.querySelector('[data-testid="dash-desktop-view"]')) {
    kind = 'dashboard';
    pageEl = document.querySelector('[data-testid="dash-desktop-view"]');
    stageEl = null;
  } else if (document.querySelector('[data-testid="settings-subnav"]')) {
    kind = 'settings';
    pageEl = document.querySelector('.page.occ-layout') || document.querySelector('[data-testid="settings-subnav"]').closest('.page, main');
    stageEl = null;
  } else {
    pageEl = document.querySelector('.page.occ-layout') || document.querySelector('.page');
    stageEl = null;
  }

  const pageCs = pageEl ? getComputedStyle(pageEl) : null;
  const pageRect = rectOf(pageEl);
  const stageRect = rectOf(stageEl);
  const boardRect = rectOf(boardEl);
  const mainRect = rectOf(main);
  const mainLeft = main ? mainRect.left : (sidebar ? sidebar.getBoundingClientRect().right : 0);
  const padL = pageCs ? (parseFloat(pageCs.paddingLeft) || 0) : 0;
  const padR = pageCs ? (parseFloat(pageCs.paddingRight) || 0) : 0;

  // Available main-pane width = right of the sidebar minus page padding.
  const availableMain = Math.max(0, (vw - mainLeft) - padL - padR);

  let measuredStageWidth = 0;
  if (kind === 'review-active') {
    // .analysis-layout includes its own horizontal padding.
    measuredStageWidth = stageEl ? (stageRect.width - padL - padR) : 0;
  } else if (stageEl) {
    measuredStageWidth = stageRect ? stageRect.width : 0;
  } else if (pageEl) {
    measuredStageWidth = pageRect.width - padL - padR;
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
  const scanRoot = kind === 'content' || !stageEl ? null : stageEl;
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

  const boardRoute = ['review-summary', 'review-active', 'analysis', 'puzzles'].includes(kind);

  // Clipped / off-screen board controls (board routes only, non-mobile).
  // Mobile uses its own dedicated board chrome (dial chips, mobile PGN bars) that
  // is intentionally scrollable/clipped and governed by mobile.css, so the
  // adaptive-layer clip rule applies only to the non-mobile desktop/split shell.
  const clippedControls = [];
  if (!isMobileMode && scanRoot && boardRect) {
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
      // Vertically off-screen controls only matter when the page cannot scroll.
      if (!clipped && !intentional && !scrollableY && boardRoute && docSH <= vh + 1 && (r.bottom > vh + 1 || r.top < -1)) {
        clipped = 'outside viewport vertically (page does not scroll)';
      }
      if (clipped && !intentional) {
        clippedControls.push({ el: describe(el), reason: clipped });
        if (clippedControls.length >= 8) break;
      }
    }
  }

  // Overlapping interactive elements inside the stage (non-mobile).
  const overlaps = [];
  if (!isMobileMode && scanRoot) {
    const inter = Array.from(scanRoot.querySelectorAll('button, [role="button"], [role="tab"], select, input, a[href]'));
    const list = [];
    for (const el of inter) {
      if (!(el instanceof HTMLElement) || !visible(el)) continue;
      if (el.closest('svg')) continue;
      if (el.closest('[aria-hidden="true"]')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 6 || r.height < 6) continue;
      list.push({ el, r });
      if (list.length >= 140) break;
    }
    for (let i = 0; i < list.length && overlaps.length < 8; i++) {
      for (let j = i + 1; j < list.length && overlaps.length < 8; j++) {
        const a = list[i];
        const b = list[j];
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const ox = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
        const oy = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
        if (ox > 2 && oy > 2) {
          overlaps.push({ a: describe(a.el), b: describe(b.el), ox: Math.round(ox), oy: Math.round(oy) });
        }
      }
    }
  }

  // Adaptive disclosure state.
  const vis = (el) => {
    if (!(el instanceof HTMLElement)) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const toggles = Array.from(document.querySelectorAll('[data-adaptive-toggle]')).map((el) => {
    const ids = (el.getAttribute('aria-controls') || '').split(/\s+/).filter(Boolean);
    return {
      id: el.getAttribute('data-adaptive-toggle'),
      text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48),
      visible: vis(el),
      expanded: el.getAttribute('aria-expanded'),
      controls: ids,
      controlsPresent: ids.length > 0 && ids.every((cid) => Boolean(document.getElementById(cid))),
      controlsVisible: ids.length > 0 && ids.every((cid) => vis(document.getElementById(cid)))
    };
  });
  const regions = Array.from(document.querySelectorAll('[data-adaptive-region]')).map((el) => ({
    id: el.getAttribute('data-adaptive-region'),
    domId: el.id || null,
    hidden: Boolean(el.hidden) || !vis(el),
    visible: vis(el)
  }));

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
      const rowVis = rowEls.filter((x) => getComputedStyle(x).display !== 'none' && x.getBoundingClientRect().height > 1);
      visibleRows = rowVis.length;
      rowHeight = rowVis[0] ? Math.round(rowVis[0].getBoundingClientRect().height) : 0;
    }
    const actions = document.querySelector('.review-summary-actions');
    const tabs = document.querySelector('.review-side-tabs');
    summary = {
      counts: panelInfo(counts),
      side: panelInfo(side),
      tabBody: panelInfo(tabBody),
      rows,
      visibleRows,
      rowHeight,
      actionsRect: rectOf(actions),
      tabsRect: rectOf(tabs)
    };
  }

  // /analysis detail for reporting.
  let analysis = null;
  if (kind === 'analysis') {
    analysis = {
      boardColumn: panelInfo(document.querySelector('.ab-board-column')),
      toolbar: rectOf(document.querySelector('.ab-toolbar')),
      panel: panelInfo(document.querySelector('.ab-panel')),
      panelScroll: panelInfo(document.querySelector('.ab-panel-scroll')),
      controlsRow: rectOf(document.querySelector('.ab-controls-row')),
      lineRows: document.querySelectorAll('.ab-line-row').length
    };
  }

  return {
    kind,
    isMobileMode,
    vw,
    vh,
    docSW: doc.scrollWidth,
    docCW: doc.clientWidth,
    docSH,
    mainRect,
    mainContainerType: main ? getComputedStyle(main).containerType : null,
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
    overlaps,
    summary,
    analysis,
    toggles,
    regions
  };
}

/** Reads the adaptive disclosure state inside the browser. Must stay self-contained. */
function readDisclosure() {
  const vis = (el) => {
    if (!(el instanceof HTMLElement)) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const doc = document.documentElement;
  const toggles = Array.from(document.querySelectorAll('[data-adaptive-toggle]')).map((el) => {
    const ids = (el.getAttribute('aria-controls') || '').split(/\s+/).filter(Boolean);
    return {
      id: el.getAttribute('data-adaptive-toggle'),
      text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48),
      visible: vis(el),
      expanded: el.getAttribute('aria-expanded'),
      controls: ids,
      controlsPresent: ids.length > 0 && ids.every((cid) => Boolean(document.getElementById(cid))),
      controlsVisible: ids.length > 0 && ids.every((cid) => vis(document.getElementById(cid)))
    };
  });
  const regions = Array.from(document.querySelectorAll('[data-adaptive-region]')).map((el) => ({
    id: el.getAttribute('data-adaptive-region'),
    domId: el.id || null,
    hidden: Boolean(el.hidden) || !vis(el),
    visible: vis(el)
  }));
  return {
    toggleDomCount: toggles.length,
    toggles,
    regions,
    docSW: doc.scrollWidth,
    docCW: doc.clientWidth,
    docSH: doc.scrollHeight,
    vh: window.innerHeight
  };
}

/** Applies the audit rules to a measurement. Runs in Node. */
function evaluateLayout(m, vp) {
  const violations = [];
  const mobile = vp.width <= MOBILE_MAX_WIDTH;
  const boardRoute = ['review-summary', 'review-active', 'analysis', 'puzzles'].includes(m.kind);
  const boardWidth = m.boardRect ? Math.round(m.boardRect.width) : null;
  const fill = m.availableMain > 0 ? m.stageWidth / m.availableMain : 0;
  const fillPct = m.availableMain > 0 ? Math.round(fill * 100) : null;

  // 1. Horizontal page overflow.
  if (!mobile && m.docSW > m.docCW + 1) {
    violations.push({ rule: 'horizontal-overflow', detail: 'document scrollWidth ' + m.docSW + ' > clientWidth ' + m.docCW });
  }

  // 2. Tiny board artifact.
  if (!mobile && boardRoute && boardWidth !== null && boardWidth < TINY_BOARD_MIN) {
    violations.push({ rule: 'tiny-board', detail: 'board is ' + boardWidth + 'px (< ' + TINY_BOARD_MIN + 'px) on ' + m.kind });
  }

  // 3. Vertical underfill on landscape desktops.
  const landscapeDesktop = vp.width > vp.height && vp.width >= 1100;
  if (!mobile && boardRoute && boardWidth !== null && landscapeDesktop) {
    if (boardWidth < BOARD_CAP_MIN && m.deadSpace > UNDERFILL_VOID_MAX) {
      violations.push({ rule: 'vertical-underfill', detail: 'board capped at ' + boardWidth + 'px (< ' + BOARD_CAP_MIN + 'px) with ' + m.deadSpace + 'px empty void below stage' });
    }
  }

  // 4. Crammed-despite-space.
  const roomy = vp.height >= 864;
  const deadSpaceMin = roomy ? DEAD_SPACE_MIN_ROOMY : DEAD_SPACE_MIN;
  const crammedSpaceApplies = !mobile && (roomy || vp.width >= 1536);
  if (crammedSpaceApplies && m.deadSpace >= deadSpaceMin) {
    for (const p of m.panels || []) {
      if (p.scrollHeight > p.clientHeight + CRAM_TOLERANCE) {
        violations.push({ rule: 'crammed-despite-space', detail: p.selector + ' scrollHeight ' + p.scrollHeight + ' > clientHeight ' + p.clientHeight + ' while ' + m.deadSpace + 'px dead space below stage' });
      }
    }
  }
  if (!mobile && SUMMARY_ROOMY_VIEWPORTS.has(vp.name) && m.kind === 'review-summary' && m.summary) {
    const s = m.summary;
    if (s.rows < 11 || s.visibleRows !== s.rows) {
      violations.push({ rule: 'summary-clipped', detail: 'review summary shows ' + s.visibleRows + '/' + s.rows + ' classification rows (expected all rows visible)' });
    }
    if (s.counts && s.counts.scrollHeight > s.counts.clientHeight + CRAM_TOLERANCE) {
      violations.push({ rule: 'summary-clipped', detail: 'review summary counts scroll internally (' + s.counts.scrollHeight + ' > ' + s.counts.clientHeight + ')' });
    }
  }

  // 5. Horizontal fill.
  if (!mobile && vp.width >= FILL_CHECK_MIN_WIDTH && m.availableMain > 0) {
    if (fill < STAGE_FILL_MIN && m.crampedChildren.length > 0) {
      violations.push({
        rule: 'horizontal-dead-space',
        detail: 'stage ' + m.stageWidth + 'px = ' + fillPct + '% of ' + m.availableMain + 'px available while ' + m.crampedChildren.length + ' child(ren) clipped/scrolling (' + m.crampedChildren[0].el + ': ' + m.crampedChildren[0].kind + ')'
      });
    }
    if (FILL_REQUIRED_VIEWPORTS.has(vp.name) && boardRoute && fillPct < Math.round(STAGE_FILL_MIN * 100)) {
      violations.push({ rule: 'horizontal-fill', detail: 'stage ' + m.stageWidth + 'px = ' + fillPct + '% of ' + m.availableMain + 'px available (< 76%)' });
    }
  }

  // 6. Overlapping interactive elements.
  for (const o of m.overlaps || []) {
    violations.push({ rule: 'element-overlap', detail: o.a + ' overlaps ' + o.b + ' by ' + o.ox + 'x' + o.oy + 'px' });
  }

  // 7. Clipped / off-screen controls.
  for (const c of m.clippedControls || []) {
    violations.push({ rule: 'clipped-board-control', detail: c.el + ' — ' + c.reason });
  }

  // 8. Disclosure extra violations gathered during interaction.
  for (const v of m.extraViolations || []) violations.push(v);

  // Mobile: zero adaptive toggles rendered.
  if (mobile && m.toggles && m.toggles.length > 0) {
    violations.push({ rule: 'mobile-adaptive-toggle', detail: 'mobile viewport rendered ' + m.toggles.length + ' [data-adaptive-toggle] element(s)' });
  }

  return {
    violations,
    metrics: {
      kind: m.kind,
      stageFillPct: fillPct,
      stageWidth: m.stageWidth,
      availableMain: m.availableMain,
      boardWidth,
      boardHeight: m.boardRect ? Math.round(m.boardRect.height) : null,
      stageBottom: m.stageBottom,
      deadSpace: m.deadSpace,
      docSW: m.docSW,
      docCW: m.docCW,
      docSH: m.docSH,
      mainW: m.mainRect ? Math.round(m.mainRect.width) : null,
      mainH: m.mainRect ? Math.round(m.mainRect.height) : null,
      mainContainerType: m.mainContainerType,
      rows: m.summary ? (m.summary.visibleRows + '/' + m.summary.rows) : undefined,
      countsScroll: m.summary && m.summary.counts ? (m.summary.counts.scrollHeight + '/' + m.summary.counts.clientHeight) : undefined,
      disclosure: m.disclosure || null,
      toggleCount: (m.toggles || []).filter((t) => t.visible).length,
      regionCount: (m.regions || []).length,
      hiddenRegionCount: (m.regions || []).filter((r) => r.hidden).length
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

/**
 * Verifies adaptive disclosure state for hub/workbench pages and the analysis
 * board. Returns { disclosure, violations }.
 */
async function verifyDisclosure(page, expectation, mode) {
  const violations = [];
  const rule = 'disclosure';
  const snap = () => page.evaluate(readDisclosure);
  const s0 = await snap();
  const visToggles = s0.toggles.filter((t) => t.visible);
  const hiddenRegions = s0.regions.filter((r) => r.hidden);
  const disclosure = {
    expectation,
    mode,
    toggleDomCount: s0.toggleDomCount,
    toggleCount: visToggles.length,
    regionCount: s0.regions.length,
    hiddenRegions: hiddenRegions.length,
    toggles: [],
    state: ''
  };

  if (expectation === 'mobile-none') {
    if (s0.toggleDomCount > 0) {
      violations.push({ rule: 'mobile-adaptive-toggle', detail: mode + ': mobile viewport rendered ' + s0.toggleDomCount + ' [data-adaptive-toggle] element(s)' });
    }
    if (hiddenRegions.length > 0) {
      violations.push({ rule: 'mobile-adaptive-hidden-region', detail: mode + ': mobile viewport hides ' + hiddenRegions.map((r) => r.id).join(', ') });
    }
    // Mobile renders its own dedicated screens for several routes (e.g. dashboard,
    // dna, analysis) that do not mount the desktop [data-adaptive-region] nodes at
    // all. The contract on mobile is only: zero adaptive toggles, zero hidden regions.
    disclosure.state = s0.regions.length ? 'expanded' : 'mobile-none';
    return { disclosure, violations };
  }

  if (expectation === 'expanded') {
    if (s0.regions.length === 0) {
      violations.push({ rule: 'disclosure-missing-regions', detail: mode + ': no [data-adaptive-region] elements found' });
    }
    if (visToggles.length > 0) {
      violations.push({ rule: 'disclosure-unexpected-toggle', detail: mode + ': roomy viewport shows toggle(s) ' + visToggles.map((t) => t.id).join(', ') });
    }
    if (hiddenRegions.length > 0) {
      violations.push({ rule: 'disclosure-region-hidden', detail: mode + ': roomy viewport hides region(s) ' + hiddenRegions.map((r) => r.id).join(', ') });
    }
    disclosure.state = 'expanded';
    return { disclosure, violations };
  }

  // expectation === 'collapsed' (cramped container)
  if (visToggles.length === 0) {
    violations.push({ rule: 'disclosure-missing-toggle', detail: mode + ': cramped viewport has no visible [data-adaptive-toggle]' });
    disclosure.state = 'expanded (toggle missing)';
    return { disclosure, violations };
  }
  if (hiddenRegions.length === 0) {
    violations.push({ rule: 'disclosure-not-collapsed', detail: mode + ': cramped viewport leaves every [data-adaptive-region] visible' });
  }
  for (const t of visToggles) {
    if (t.expanded !== 'false') {
      violations.push({ rule: 'disclosure-aria', detail: mode + ': ' + t.id + ' starts with aria-expanded=' + t.expanded + ' (expected false)' });
    }
    if (!t.controlsPresent) {
      violations.push({ rule: 'disclosure-aria-controls', detail: mode + ': ' + t.id + ' aria-controls does not resolve to DOM ids (' + t.controls.join(' ') + ')' });
    }
    if (!t.text) {
      violations.push({ rule: 'disclosure-label', detail: mode + ': ' + t.id + ' has no accessible label text' });
    }
  }

  let allOk = true;
  for (const t of visToggles.slice(0, 4)) {
    const entry = { id: t.id, label: t.text, expanded: false, collapsedBack: false };
    const sel = '[data-adaptive-toggle="' + t.id + '"]';
    try {
      const loc = page.locator(sel).first();
      await loc.scrollIntoViewIfNeeded().catch(() => {});
      await loc.click({ timeout: 5000 });
      await settle(page, 350);
      const s1 = await snap();
      const t1 = s1.toggles.find((x) => x.id === t.id);
      const expandedOk = Boolean(t1 && t1.expanded === 'true');
      const controlsOk = Boolean(t1 && t1.controlsPresent && t1.controlsVisible);
      entry.expanded = expandedOk && controlsOk;
      if (!expandedOk) {
        violations.push({ rule: 'disclosure-toggle', detail: mode + ': clicking ' + t.id + ' left aria-expanded=' + (t1 && t1.expanded) });
      }
      if (!controlsOk) {
        violations.push({ rule: 'disclosure-toggle', detail: mode + ': clicking ' + t.id + ' did not reveal every controlled region (' + t.controls.join(' ') + ')' });
      }
      if (s1.docSW > s1.docCW + 1) {
        violations.push({ rule: 'disclosure-expand-overflow', detail: mode + ': expanding ' + t.id + ' caused horizontal overflow (' + s1.docSW + ' > ' + s1.docCW + ')' });
      }
      // Collapse back.
      const loc2 = page.locator(sel).first();
      await loc2.scrollIntoViewIfNeeded().catch(() => {});
      await loc2.click({ timeout: 5000 });
      await settle(page, 350);
      const s2 = await snap();
      const t2 = s2.toggles.find((x) => x.id === t.id);
      const collapsedOk = Boolean(t2 && t2.expanded === 'false' && (!t2.controlsPresent || !t2.controlsVisible));
      entry.collapsedBack = collapsedOk;
      if (!collapsedOk) {
        violations.push({ rule: 'disclosure-toggle', detail: mode + ': clicking ' + t.id + ' again did not collapse its regions (aria-expanded=' + (t2 && t2.expanded) + ')' });
      }
    } catch (err) {
      violations.push({ rule: 'disclosure-toggle', detail: mode + ': could not click ' + t.id + ' (' + String(err && err.message ? err.message : err) + ')' });
    }
    if (!entry.expanded || !entry.collapsedBack) allOk = false;
    disclosure.toggles.push(entry);
  }

  disclosure.state = allOk && !violations.length ? 'auto-collapsed (toggle works)' : 'auto-collapsed (toggle FAILED)';
  return { disclosure, violations };
}

async function runStates(page, { theme, vp, capture, onState }) {
  const mobile = vp.width <= MOBILE_MAX_WIDTH;
  const disclosureExpectation = (mode) => {
    if (!mode) return null;
    if (mobile) return 'mobile-none';
    return CRAMMED_VIEWPORTS.has(vp.name) ? 'collapsed' : 'expanded';
  };
  const measure = async (label, mode = null, captureSlug = null) => {
    await settle(page, 250);
    const m = await page.evaluate(measureLayout);
    if (mode) {
      const res = await verifyDisclosure(page, disclosureExpectation(mode), mode);
      m.disclosure = res.disclosure;
      m.extraViolations = res.violations;
    }
    onState({ label, measurement: m });
    if (capture && captureSlug) await capture(captureSlug, page);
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
    const opened = await clickIfPresent(page, '.gr-review-primary', { settle: 900 });
    if (!opened) {
      const row = page.locator('.gr-game-row[aria-label*="Reviewed"]').first();
      if (await row.count() && await row.isVisible().catch(() => false)) {
        await row.click();
        await settle(page, 900);
      }
    }
    await page.waitForSelector('.review-summary-screen', { timeout: 15000 }).catch(() => {});
    await settle(page, 700);
    await measure('/review (summary)', null, 'review-summary');
  });

  await attempt('/review (active ply)', async () => {
    const started = await clickIfPresent(page, '[data-testid="start-review"]', { settle: 1200 });
    if (!started) throw new Error('start-review control not found');
    await page.waitForSelector('.review-screen.analysis-screen .analysis-layout, .analysis-layout', { timeout: 15000 }).catch(() => {});
    await settle(page, 800);
    await measure('/review (active ply)', null, 'review-active');
  });

  await attempt('/analysis', async () => {
    await gotoRoute(page, '/analysis', '.ab-screen, [data-testid="ab-board-host"]');
    await page.waitForSelector('[data-testid="ab-engine-line-2"]', { timeout: 9000 }).catch(() => {});
    await settle(page, 600);
    await measure('/analysis', 'analysis', 'analysis');
  });

  await attempt('/puzzles', async () => {
    await gotoRoute(page, '/puzzles', '[data-testid="puzzle-hub-tabs"], .puzzle-content');
    await settle(page, 700);
    await measure('/puzzles');
  });

  await attempt('/dashboard', async () => {
    await gotoRoute(page, '/dashboard', '[data-testid="dash-desktop-view"], .dash-kpi-strip, main');
    await settle(page, 500);
    await measure('/dashboard', 'hub', 'dashboard');
  });

  await attempt('/dna', async () => {
    await gotoRoute(page, '/dna', '[data-testid="dna-elo-page"], h1');
    await waitForDnaIdle(page);
    await measure('/dna', 'hub');
  });

  await attempt('/library', async () => {
    await gotoRoute(page, '/library', '[data-testid="library-page"]');
    await page.waitForFunction(() => document.querySelectorAll('.library-row').length > 0, { timeout: 15000 }).catch(() => {});
    await settle(page, 500);
    await measure('/library');
  });

  await attempt('/blunders', async () => {
    await gotoRoute(page, '/audit', '[data-testid="blunder-fix-grid-page"]');
    await page.waitForSelector('[data-testid="blunder-heatmap-split"], .occ-blunder-queue-item, .occ-heat-row', { timeout: 15000 }).catch(() => {});
    await settle(page, 700);
    await measure('/blunders');
  });

  await attempt('/settings', async () => {
    await gotoRoute(page, '/settings', '[data-testid="settings-subnav"]');
    await settle(page, 400);
    await measure('/settings');
  });
}

function matrixStateLabel(s) {
  if (s.error) return 'ERROR';
  const d = s.metrics && s.metrics.disclosure;
  if (d) return d.state + (s.metrics.toggleCount ? ' [' + s.metrics.toggleCount + ' toggle' + (s.metrics.toggleCount === 1 ? '' : 's') + ']' : '');
  if (s.state === '/analysis') {
    const hidden = s.metrics.hiddenRegionCount || 0;
    return hidden > 0 ? 'auto-collapsed (no toggle)' : 'expanded';
  }
  return 'expanded';
}

function buildMatrix(report, themes) {
  const cols = VIEWPORTS.filter((v) => v.width > MOBILE_MAX_WIDTH);
  const rows = [];
  for (const theme of themes) {
    for (const state of ['/review (summary)', '/review (active ply)', '/analysis', '/dashboard']) {
      const cells = cols.map((vp) => {
        const s = report.states.find((x) => x.theme === theme && x.viewport === vp.name && x.state === state);
        if (!s) return vp.name + ': —';
        if (s.error) return vp.name + ': ERROR';
        const m = s.metrics;
        return vp.name + ': board ' + (m.boardWidth != null ? m.boardWidth + 'px' : '—')
          + ', fill ' + (m.stageFillPct != null ? m.stageFillPct + '%' : '—')
          + ', dead ' + m.deadSpace + 'px'
          + ', ' + matrixStateLabel(s);
      });
      rows.push('| ' + theme + ' | ' + state + ' | ' + cells.join(' · ') + ' |');
    }
  }
  return rows;
}

async function main() {
  const args = process.argv.slice(2);
  const themeFilter = args.find((a) => a.startsWith('--theme='))?.slice('--theme='.length);
  const viewportFilter = args.find((a) => a.startsWith('--viewport='))?.slice('--viewport='.length);

  if (!existsSync(path.join(DIST_DIR, 'index.html'))) {
    console.error('apps/web/dist/index.html is missing. Run "npm run build --workspace=@opencoach/web" first.');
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
  const viewports = viewportFilter ? VIEWPORTS.filter((v) => v.name === viewportFilter) : VIEWPORTS;
  if (viewports.length === 0) {
    console.error('Unknown viewport. Use one of: ' + VIEWPORTS.map((v) => v.name).join(' | '));
    killTree(server);
    process.exit(2);
  }

  const report = {
    generatedAt: new Date().toISOString(),
    thresholds: {
      tinyBoardMin: TINY_BOARD_MIN,
      boardCapMin: BOARD_CAP_MIN,
      underfillVoidMax: UNDERFILL_VOID_MAX,
      stageFillMin: STAGE_FILL_MIN,
      deadSpaceMin: DEAD_SPACE_MIN,
      deadSpaceMinRoomy: DEAD_SPACE_MIN_ROOMY,
      cramTolerance: CRAM_TOLERANCE
    },
    viewports: viewports.map((v) => v.name),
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
        for (const vp of viewports) {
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

          const doCapture = CAPTURE_VIEWPORTS.has(vp.name);
          const capture = async (slug, targetPage) => {
            if (!CAPTURE_SLUGS.has(slug)) return;
            const file = 'layout-utilization__' + theme + '__' + vp.width + 'x' + vp.height + '__' + slug + '.png';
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
                report.states.push({ theme, viewport: vp.name, viewportWidth: vp.width, viewportHeight: vp.height, state: label, error });
                console.log('[ERROR] ' + theme + ' ' + vp.name + ' ' + label + ': ' + error);
                return;
              }
              const result = evaluateLayout(measurement, vp);
              report.totalViolations += result.violations.length;
              const record = {
                theme,
                viewport: vp.name,
                viewportWidth: vp.width,
                viewportHeight: vp.height,
                state: label,
                metrics: result.metrics,
                violations: result.violations
              };
              if (result.metrics.disclosure) record.disclosure = result.metrics.disclosure;
              report.states.push(record);
              const status = result.violations.length ? 'FAIL (' + result.violations.length + ')' : 'PASS';
              const mt = result.metrics;
              console.log(
                '[' + status + '] ' + theme + ' ' + vp.width + 'x' + vp.height + ' ' + label
                + ' · board ' + (mt.boardWidth != null ? mt.boardWidth + 'px' : '-')
                + ' · fill ' + (mt.stageFillPct != null ? mt.stageFillPct + '%' : '-')
                + ' · dead ' + mt.deadSpace + 'px'
                + (mt.rows ? ' · counts ' + mt.rows : '')
                + (mt.disclosure ? ' · ' + mt.disclosure.state : '')
                + ' · main ' + mt.mainW + 'x' + mt.mainH + ' (' + mt.mainContainerType + ')'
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

  const matrix = buildMatrix(report, themes);
  const md = [
    '# Adaptive Layout Utilization Audit',
    '',
    'Generated: ' + report.generatedAt,
    'Viewports: ' + viewports.map((v) => v.width + 'x' + v.height).join(' · '),
    'Themes: ' + themes.join(', '),
    'States: ' + report.states.length + ' · Total violations: ' + report.totalViolations,
    '',
    '## Viewport Matrix (board size · horizontal fill · bottom dead space · disclosure state)',
    '',
    '| Theme | State | ' + VIEWPORTS.filter((v) => v.width > MOBILE_MAX_WIDTH).map((v) => v.name).join(' | ') + ' |',
    '| --- | --- | ' + VIEWPORTS.filter((v) => v.width > MOBILE_MAX_WIDTH).map(() => '---').join(' | ') + ' |',
    ...matrix,
    '',
    '## States',
    '',
    '| Theme | Viewport | State | Board | Fill % | Dead space | Counts rows | Disclosure | Violations |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...report.states.map((s) => {
      if (s.error) return '| ' + s.theme + ' | ' + s.viewport + ' | ' + s.state + ' | - | - | - | - | - | ERROR: ' + s.error + ' |';
      const m = s.metrics;
      return '| ' + s.theme + ' | ' + s.viewport + ' | ' + s.state + ' | ' + (m.boardWidth != null ? m.boardWidth + 'px' : '-') + ' | '
        + (m.stageFillPct != null ? m.stageFillPct + '%' : '-') + ' | ' + m.deadSpace + 'px | ' + (m.rows || '-') + ' | '
        + (m.disclosure ? m.disclosure.state : 'expanded') + ' | ' + s.violations.length + ' |';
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
    '## Captures (1920x1080 · 1366x720 · 960x1040)',
    '',
    ...report.captures.map((c) => '- ' + BT + c.file + BT + ' (' + c.theme + ' · ' + c.viewport + ' · ' + c.state + ')')
  ].join('\n');
  writeFileSync(path.join(OUT_DIR, 'layout-utilization.md'), md);

  console.log('\nLayout utilization audit complete: ' + report.states.length + ' states, ' + report.totalViolations + ' violations, ' + report.captures.length + ' captures -> ' + path.join(OUT_DIR, 'layout-utilization.md'));
  if (report.totalViolations > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
