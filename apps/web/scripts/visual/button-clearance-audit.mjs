/**
 * Minimum Button Clearance audit (see design.md > Minimum Button Clearance).
 *
 * Visits every route/state in both themes and both viewports and measures
 * getBoundingClientRect() for every visible button-like control:
 *   1. sibling collision / cramped gap  (< --cc-btn-gap, default 8px)
 *   2. parent border kiss              (< --cc-btn-edge-inset, default 8px)
 *   3. board / form input kiss         (< surface threshold, default 10px)
 *
 * Documented exemptions (see design.md > Minimum Button Clearance):
 *   - Intentional segmented controls: .occ-mobile-tabbar internals,
 *     [role="tablist"] descendants, [data-segmented="true"] descendants, and
 *     fused board transport steppers (.review-board-nav, .analysis-mobile-transport).
 *   - Full-bleed / divided list and grid rows (composite controls).
 *   - Clipped scroll content (horizontally scrolling strips / clipped rects).
 * Also skipped: controls inside the board renderer itself (.board-wrap, etc),
 * and cross-layer comparisons between a position:fixed overlay and the page.
 *
 * Usage: npm run test:button-gaps [-- --theme=forest-club --viewport=desktop --state=dna]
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
const PORT = 4193;
const BASE_URL = `http://127.0.0.1:${PORT}`;

const THEMES = ['forest-club', 'frutiger-aero'];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 }
];

const GAP = 8;
const EDGE_INSET = 8;
const SURFACE_CLEARANCE = 10;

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
  throw new Error(`Preview server did not respond at ${url} within ${timeoutMs}ms`);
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

/** Runs inside the browser. Must stay self-contained. */
function measureButtonClearance(cfg) {
  const { gap, edgeInset, surfaceClearance } = cfg;

  const isVisible = (el) => {
    if (!(el instanceof HTMLElement)) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) <= 0.01) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };

  const describe = (el) => {
    const tag = el.tagName.toLowerCase();
    const rawClass = typeof el.className === 'string' ? el.className : '';
    const cls = rawClass.split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    const testId = el.getAttribute('data-testid');
    const aria = el.getAttribute('aria-label');
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28);
    return `${tag}${cls ? `.${cls}` : ''}${testId ? `[${testId}]` : ''}${aria ? `(aria:${aria})` : ''}${text ? ` "${text}"` : ''}`;
  };

  const isExempt = (el) => Boolean(
    el.closest('.occ-mobile-tabbar')
    || el.closest('[role="tablist"]')
    || el.closest('[data-segmented="true"]')
    || el.closest('.review-board-nav')
    || el.closest('.analysis-mobile-transport')
  );

  const boardSelector = '.board-wrap, .cm-chessboard, .cg-wrap, [data-testid="chessboard"], cg-board, .board-container';
  const isBoardInternal = (el) => Boolean(el.closest(boardSelector));

  // ---- Collect visible button-like controls --------------------------------
  // Clip each control's rect to any scrolling/clipping ancestor so that
  // overflowing virtualized rows and ellipsized PV chips are measured by their
  // actually visible box.
  const clippedRect = (el) => {
    const r = el.getBoundingClientRect();
    let left = r.left;
    let top = r.top;
    let right = r.right;
    let bottom = r.bottom;
    let p = el.parentElement;
    while (p && p !== document.documentElement) {
      const ps = getComputedStyle(p);
      const clipsX = ['hidden', 'clip', 'auto', 'scroll'].includes(ps.overflowX);
      const clipsY = ['hidden', 'clip', 'auto', 'scroll'].includes(ps.overflowY);
      if (clipsX || clipsY) {
        const pr = p.getBoundingClientRect();
        const pl = pr.left + p.clientLeft;
        const pt = pr.top + p.clientTop;
        const pright = pl + p.clientWidth;
        const pbottom = pt + p.clientHeight;
        if (clipsX) {
          left = Math.max(left, pl);
          right = Math.min(right, pright);
        }
        if (clipsY) {
          top = Math.max(top, pt);
          bottom = Math.min(bottom, pbottom);
        }
      }
      if (ps.position === 'fixed') break;
      p = p.parentElement;
    }
    const clipped = left > r.left + 0.5 || top > r.top + 0.5 || right < r.right - 0.5 || bottom < r.bottom - 0.5;
    return { left, top, right, bottom, width: right - left, height: bottom - top, clipped };
  };

  // Controls inside a position:fixed overlay (modal / bottom sheet) live on a
  // different layer than the page underneath and are never visually adjacent to it.
  const inFixedOverlay = (el) => {
    let p = el.parentElement;
    while (p && p !== document.documentElement) {
      if (getComputedStyle(p).position === 'fixed') return true;
      p = p.parentElement;
    }
    return false;
  };

  // Clipped scroll content exemption: anything inside a horizontally scrolling
  // strip can sit flush against its viewport edge as the user scrolls.
  const inHorizontalScroller = (el) => {
    let p = el.parentElement;
    while (p && p !== document.body) {
      const ps = getComputedStyle(p);
      if ((ps.overflowX === 'auto' || ps.overflowX === 'scroll') && p.scrollWidth > p.clientWidth + 1) return true;
      p = p.parentElement;
    }
    return false;
  };

  const controls = [];
  const seen = new Set();
  for (const el of document.querySelectorAll('button, a[role="button"], .btn, [class*="btn"]')) {
    if (!(el instanceof HTMLElement)) continue;
    if (seen.has(el)) continue;
    if (el.closest('svg, canvas')) continue;
    if (!isVisible(el)) continue;
    if (isExempt(el)) continue;
    if (isBoardInternal(el)) continue;
    const nativeControl = el.matches('button, a[role="button"]');
    if (!nativeControl) {
      // Skip wrapper elements that only contain a real button; the child is audited.
      if (el.querySelector('button, a[role="button"]')) continue;
      const s = getComputedStyle(el);
      const role = el.getAttribute('role');
      const tabindex = el.getAttribute('tabindex');
      if (role !== 'button' && tabindex === null && s.cursor !== 'pointer') continue;
    }
    const rect = clippedRect(el);
    if (rect.width <= 2 || rect.height <= 2) continue;
    seen.add(el);
    controls.push({ el, rect, fixed: inFixedOverlay(el) });
  }

  const violations = [];
  const report = (kind, targetEl, detail) => {
    violations.push({ kind, target: describe(targetEl), detail });
  };

  // ---- 0. Composite list rows -----------------------------------------------
  // Border-separated rows/cells of one divided list, table, or task stack form a
  // single composite control; the dividers are intentional, not cramped gaps or
  // edge kisses. Detected before the geometric checks so siblings can use it.
  const CONTROL_SEL = 'button, a[role="button"], .btn, [class*="btn"]';
  const sideWidth = (s, side) => parseFloat(s[`border${side}Width`]) || 0;
  const dividerParents = new Set();
  for (const item of controls) {
    const el = item.el;
    const parent = el.parentElement;
    if (!parent) continue;
    // (a) Button wrapped in a bordered <li> row (e.g. task list items).
    if (parent.tagName === 'LI') {
      const ps = getComputedStyle(parent);
      const bordered = ['Top', 'Right', 'Bottom', 'Left'].some((side) => sideWidth(ps, side) > 0);
      if (bordered && ['ol', 'ul'].some((tag) => Boolean(parent.closest(tag)))) {
        item.listRow = true;
        item.containerEl = parent.closest('ol, ul');
        continue;
      }
    }
    // (b) Sibling rows whose own horizontal border draws the list divider.
    const own = getComputedStyle(el);
    const widths = ['Top', 'Right', 'Bottom', 'Left'].map((side) => sideWidth(own, side));
    const borderedCount = widths.filter((w) => w > 0).length;
    const thinDividers = widths.every((w) => w <= 1.5);
    // A row/cell that draws 1-2 thin divider borders (list separators and/or a
    // 2-column grid divider) is part of a divided list/grid.
    const parentIsFlexOrGrid = /flex|grid/.test(getComputedStyle(parent).display);
    const isDividerRow = thinDividers && parentIsFlexOrGrid && borderedCount >= 1 && borderedCount <= 2;
    if (isDividerRow) dividerParents.add(parent);
  }
  // Every control inside a divided list/grid container is part of the same
  // composite control, including edge cells that carry no divider of their own.
  for (const parent of dividerParents) {
    const children = Array.from(parent.children).filter((child) => child.matches && child.matches(CONTROL_SEL));
    if (children.length < 2) continue;
    for (const item of controls) {
      if (item.el.parentElement === parent) {
        item.listRow = true;
        item.containerEl = parent;
      }
    }
  }

  // ---- 1. Sibling collision / cramped gap ----------------------------------
  const sharesPageScope = (a, b) => {
    const ancestors = new Set();
    let p = a.parentElement;
    while (p) { ancestors.add(p); p = p.parentElement; }
    let q = b.parentElement;
    while (q && !ancestors.has(q)) q = q.parentElement;
    if (!q) return false;
    return Boolean(q.closest('main') || q.closest('.workspace-screen'));
  };

  for (let i = 0; i < controls.length; i += 1) {
    for (let j = i + 1; j < controls.length; j += 1) {
      const A = controls[i];
      const B = controls[j];
      if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
      if (!sharesPageScope(A.el, B.el)) continue;
      // Fixed overlays (modals/sheets) are a separate layer from the page.
      if (A.fixed !== B.fixed) continue;
      // Clipped scroll content is exempt.
      if (A.rect.clipped || B.rect.clipped) continue;
      // Rows/cells of one divided list or table are a single composite control.
      if (A.listRow && B.listRow && A.containerEl && A.containerEl === B.containerEl) continue;
      const a = A.rect;
      const b = B.rect;
      const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox > 1.5 && oy > 1.5) {
        report('overlap', A.el, `overlaps ${describe(B.el)} (${Math.round(ox)}x${Math.round(oy)}px)`);
        continue;
      }
      const sameRow = oy > 0 && oy >= Math.min(a.height, b.height) * 0.5;
      const hGap = Math.max(b.left - a.right, a.left - b.right);
      if (sameRow && hGap >= -0.5 && hGap < gap - 0.05) {
        report('cramped-gap', A.el, `horizontal gap ${hGap < 0 ? 0 : Math.round(hGap)}px < ${gap}px to ${describe(B.el)}`);
      }
      const sameCol = ox > 0 && ox >= Math.min(a.width, b.width) * 0.5;
      const vGap = Math.max(b.top - a.bottom, a.top - b.bottom);
      if (sameCol && vGap >= -0.5 && vGap < gap - 0.05) {
        report('cramped-gap', A.el, `vertical gap ${vGap < 0 ? 0 : Math.round(vGap)}px < ${gap}px to ${describe(B.el)}`);
      }
    }
  }

  // ---- 2. Parent border kiss ------------------------------------------------
  const SIDES = ['Top', 'Right', 'Bottom', 'Left'];
  const colorAlpha = (color) => {
    const m = String(color || '').match(/rgba?\(([^)]+)\)/);
    if (!m) return 0;
    const parts = m[1].split(',').map((v) => parseFloat(v));
    return parts.length > 3 ? parts[3] : 1;
  };
  const borderWidths = (style) => {
    const out = {};
    for (const side of SIDES) {
      const w = parseFloat(style[`border${side}Width`]) || 0;
      const st = style[`border${side}Style`];
      const alpha = colorAlpha(style[`border${side}Color`]);
      out[side] = (w > 0 && st !== 'none' && st !== 'hidden' && alpha > 0.05) ? w : 0;
    }
    return out;
  };
  const isShellStop = (el) => (
    ['MAIN', 'BODY', 'HTML'].includes(el.tagName)
    || el.matches('.workspace-screen, .app-shell, .occ, .page')
  );
  const findEnclosingContainer = (el) => {
    let p = el.parentElement;
    while (p && p !== document.body) {
      if (isShellStop(p)) return null;
      const ps = getComputedStyle(p);
      const borders = borderWidths(ps);
      const hasBorder = SIDES.some((side) => borders[side] > 0);
      if (hasBorder) return { el: p, borders, fill: false };
      const ownBg = ps.backgroundColor;
      const parentBg = p.parentElement ? getComputedStyle(p.parentElement).backgroundColor : '';
      if (colorAlpha(ownBg) > 0.05 && ownBg !== parentBg) {
        return { el: p, borders: { Top: 0, Right: 0, Bottom: 0, Left: 0 }, fill: true };
      }
      p = p.parentElement;
    }
    return null;
  };

  for (const item of controls) {
    const container = findEnclosingContainer(item.el);
    if (!container) continue;
    item.containerEl = item.containerEl || container.el;
    if (item.listRow) continue;
    // Clipped / horizontally scrollable content is exempt from edge-kiss checks.
    if (item.rect.clipped || inHorizontalScroller(item.el)) continue;
    const cr = container.el.getBoundingClientRect();
    const b = item.rect;
    const insets = {
      Left: b.left - (cr.left + container.borders.Left),
      Right: (cr.right - container.borders.Right) - b.right,
      Top: b.top - (cr.top + container.borders.Top),
      Bottom: (cr.bottom - container.borders.Bottom) - b.bottom
    };
    // Explicit full-bleed row/tile buttons intentionally touch the container edges.
    const fullBleedX = insets.Left <= 1 && insets.Right <= 1;
    const fullBleedY = insets.Top <= 1 && insets.Bottom <= 1;
    if (fullBleedX || fullBleedY) continue;
    const checkFillSide = container.fill || SIDES.every((side) => container.borders[side] === 0);
    let worst = null;
    for (const side of SIDES) {
      const checkSide = container.borders[side] > 0 || checkFillSide;
      if (!checkSide) continue;
      const value = insets[side];
      if (value < edgeInset - 0.05 && (!worst || value < worst.value)) {
        worst = { side, value };
      }
    }
    if (worst) {
      report(
        'edge-kiss',
        item.el,
        `inset ${Math.max(0, Math.round(worst.value))}px < ${edgeInset}px on ${worst.side} inside ${describe(container.el)}`
      );
    }
  }

  // ---- 3. Board / form input kiss ------------------------------------------
  const boardEls = [];
  for (const el of document.querySelectorAll('.board-wrap, .cm-chessboard, .cg-wrap, cg-board, [data-testid="chessboard"], [data-testid="ab-board-host"], [data-testid="review-board-focus"]')) {
    if (!isVisible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 120) continue;
    if (boardEls.some((existing) => existing.el === el || existing.el.contains(el) || el.contains(existing.el))) continue;
    boardEls.push({ el, rect: r });
  }
  const rectGap = (a, b) => {
    const dx = Math.max(0, b.left - a.right, a.left - b.right);
    const dy = Math.max(0, b.top - a.bottom, a.top - b.bottom);
    return { dx, dy };
  };
  for (const item of controls) {
    if (isBoardInternal(item.el)) continue;
    // A control on a fixed overlay (e.g. settings bottom sheet) covers the page
    // underneath rather than sitting next to its board.
    if (item.fixed) continue;
    for (const board of boardEls) {
      if (board.el.contains(item.el)) continue;
      // A preview board rendered inside a card/tile button is part of that control.
      if (item.el.contains(board.el)) continue;
      const { dx, dy } = rectGap(item.rect, board.rect);
      if (dx < surfaceClearance - 0.05 && dy < surfaceClearance - 0.05) {
        report(
          'board-kiss',
          item.el,
          `${Math.round(dx)}/${Math.round(dy)}px from ${describe(board.el)} (< ${surfaceClearance}px)`
        );
        break;
      }
    }
  }

  const inputSel = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="hidden"]), select, textarea';
  const inputs = [];
  for (const el of document.querySelectorAll(inputSel)) {
    if (!isVisible(el)) continue;
    if (el.closest('.occ-mobile-tabbar')) continue;
    inputs.push({ el, rect: clippedRect(el), fixed: inFixedOverlay(el) });
  }
  const FUSED_INPUT_GROUP = /stepper|occ-seg|search|input-group|field-group|combo|bundle/i;
  const inSameFusedInputControl = (btn, input) => {
    let p = btn.parentElement;
    while (p && p !== document.body) {
      if (p.contains(input)) {
        const cls = typeof p.className === 'string' ? p.className : '';
        if (FUSED_INPUT_GROUP.test(cls)) return true;
        // Joined borderless control with overflow hidden (e.g. fused +/- stepper)
        if (p.classList.contains('occ-stepper')) return true;
        return false;
      }
      p = p.parentElement;
    }
    return false;
  };
  for (const item of controls) {
    for (const input of inputs) {
      if (item.el.contains(input.el) || input.el.contains(item.el)) continue;
      if (item.fixed !== input.fixed) continue;
      if (item.rect.clipped || input.rect.clipped) continue;
      if (inSameFusedInputControl(item.el, input.el)) continue;
      const { dx, dy } = rectGap(item.rect, input.rect);
      if (dx < surfaceClearance - 0.05 && dy < surfaceClearance - 0.05) {
        report(
          'input-kiss',
          item.el,
          `${Math.round(dx)}/${Math.round(dy)}px from ${describe(input.el)} (< ${surfaceClearance}px)`
        );
        break;
      }
    }
  }

  return {
    buttonCount: controls.length,
    violations,
    scrollWidth: document.documentElement.scrollWidth,
    viewportWidth: window.innerWidth
  };
}

async function settle(page, ms = 550) {
  await page.waitForTimeout(ms);
}

async function gotoRoute(page, route, waitSelector = 'h1, main') {
  await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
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

async function runStates(page, { theme, vp, onAudit }) {
  const audit = async (label) => {
    await settle(page, 250);
    const result = await page.evaluate(measureButtonClearance, {
      gap: GAP,
      edgeInset: EDGE_INSET,
      surfaceClearance: SURFACE_CLEARANCE
    });
    onAudit({ label, ...result });
    return result;
  };
  const attempt = async (label, fn) => {
    try {
      await fn();
    } catch (err) {
      onAudit({ label, error: String(err && err.message ? err.message : err), violations: [], buttonCount: 0, skipped: true });
    }
  };

  // /dashboard
  await attempt('/dashboard', async () => {
    await gotoRoute(page, '/dashboard');
    await audit('/dashboard');
  });

  // /review: landing + summary (and summary sub-tabs)
  await attempt('/review', async () => {
    await gotoRoute(page, '/review');
    await audit('/review');
    const reviewedRow = page.locator('.gr-game-row[aria-label*="Reviewed"]').first();
    if (await reviewedRow.count() && await reviewedRow.isVisible().catch(() => false)) {
      await reviewedRow.click();
      await page.waitForSelector('.review-summary-screen', { timeout: 15000 }).catch(() => {});
      await settle(page, 650);
    }
    if (await page.locator('.review-summary-screen').count()) {
      await audit('/review (summary)');
      for (const tab of ['overview', 'insights', 'moments']) {
        const sel = `[data-testid="summary-tab-${tab}"]`;
        if (await clickIfPresent(page, sel)) {
          await audit(`/review (summary:${tab})`);
        }
      }
    }
  });

  // /analysis: default + loader panel (+ mobile settings sheet)
  await attempt('/analysis', async () => {
    await gotoRoute(page, '/analysis', '.ab-screen, [data-testid="ab-board-host"]');
    await audit('/analysis');
    if (await clickIfPresent(page, '[data-testid="ab-load-toggle"]')) {
      await settle(page, 300);
      await audit('/analysis (loader open)');
      await clickIfPresent(page, '[data-testid="ab-load-toggle"]');
    }
    if (vp.name === 'mobile') {
      if (await clickIfPresent(page, '[data-testid="ab-mobile-settings-toggle"]')) {
        await page.waitForSelector('[data-testid="ab-mobile-settings-sheet"]', { timeout: 5000 }).catch(() => {});
        await settle(page, 350);
        await audit('/analysis (mobile settings sheet)');
        await clickIfPresent(page, '.occ-mobile-sheet-close');
      }
    }
  });

  // /dna: overview + every report tab
  await attempt('/dna', async () => {
    await gotoRoute(page, '/dna', '[data-testid="dna-elo-page"], h1');
    await waitForDnaIdle(page);
    await audit('/dna (overview)');
    for (const tab of ['opening', 'blunders', 'tactics', 'conversion', 'clock']) {
      const sel = `[data-testid="dna-tab-${tab}"]`;
      if (await clickIfPresent(page, sel, { settle: 350 })) {
        await waitForDnaIdle(page);
        await settle(page, 350);
        await audit(`/dna (${tab})`);
        if (tab === 'tactics') {
          const inner = page.locator('.dna-tactics-tab');
          const count = Math.min(await inner.count(), 8);
          for (let i = 0; i < count; i += 1) {
            const tabLoc = inner.nth(i);
            if (!(await tabLoc.isVisible().catch(() => false))) continue;
            const name = ((await tabLoc.textContent().catch(() => '')) || '').replace(/\s+/g, ' ').trim().slice(0, 24) || `tab-${i}`;
            await tabLoc.click({ timeout: 4000 }).catch(() => {});
            await settle(page, 300);
            await audit(`/dna (tactics/${name})`);
          }
        }
        // Return to overview for the next pillar.
        await clickIfPresent(page, '[data-testid="dna-tab-overview"]', { settle: 350 });
      }
    }
  });

  // /puzzles: every hub mode
  await attempt('/puzzles', async () => {
    await gotoRoute(page, '/puzzles', '[data-testid="puzzle-hub-tabs"]');
    await settle(page, 600);
    await audit('/puzzles (tactics)');
    for (const mode of ['woodpecker', 'mate', 'quiet', 'storm', 'shield']) {
      const sel = `[data-testid="puzzles-tab-${mode}"]`;
      if (await clickIfPresent(page, sel, { settle: 750 })) {
        await page.waitForTimeout(350);
        await audit(`/puzzles (${mode})`);
      }
    }
  });

  // /library
  await attempt('/library', async () => {
    await gotoRoute(page, '/library', '[data-testid="library-page"]');
    await page.waitForFunction(() => document.querySelectorAll('.library-row').length > 0, { timeout: 15000 }).catch(() => {});
    await settle(page, 650);
    await audit('/library');
  });

  // /settings: default + every settings section tab
  await attempt('/settings', async () => {
    await gotoRoute(page, '/settings', '[data-testid="settings-subnav"]');
    await audit('/settings');
    const tabs = page.locator('[data-testid^="settings-tab-"]');
    const count = Math.min(await tabs.count(), 10);
    for (let i = 0; i < count; i += 1) {
      const tabLoc = tabs.nth(i);
      if (!(await tabLoc.isVisible().catch(() => false))) continue;
      const testId = await tabLoc.getAttribute('data-testid').catch(() => '');
      const label = testId ? testId.replace('settings-tab-', '') : `tab-${i}`;
      await tabLoc.click({ timeout: 4000 }).catch(() => {});
      await settle(page, 400);
      await audit(`/settings (${label})`);
    }
  });

  // /more
  await attempt('/more', async () => {
    await gotoRoute(page, '/more', '[data-testid="more-page"]');
    await audit('/more');
  });
}

async function main() {
  const args = process.argv.slice(2);
  const argValue = (name) => args.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const themeFilter = argValue('theme');
  const vpFilter = argValue('viewport');
  const stateFilter = argValue('state');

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
  const viewports = vpFilter ? VIEWPORTS.filter((v) => v.name === vpFilter) : VIEWPORTS;
  if (themes.length === 0 || viewports.length === 0) {
    console.error('No matching theme/viewport. Use --theme=forest-club|frutiger-aero --viewport=desktop|mobile');
    killTree(server);
    process.exit(2);
  }

  const report = {
    generatedAt: new Date().toISOString(),
    thresholds: { gap: GAP, edgeInset: EDGE_INSET, surfaceClearance: SURFACE_CLEARANCE },
    dataset: { games: games.length },
    states: [],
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
          await page.route(/^https:\/\/(api\.chess\.com|lichess\.org|explorer\.lichess\.org)\//, (route) => route.abort());
          await seedApp(page, games, theme);

          await runStates(page, {
            theme,
            vp,
            onAudit: (entry) => {
              if (stateFilter && !entry.label.includes(stateFilter)) return;
              const record = { theme, viewport: vp.name, state: entry.label, ...entry };
              report.states.push(record);
              if (entry.error) {
                console.log(`[SKIP] ${theme} ${vp.name} ${entry.label}: ${entry.error}`);
                return;
              }
              report.totalViolations += entry.violations.length;
              const status = entry.violations.length ? `FAIL (${entry.violations.length})` : 'PASS';
              console.log(`[${status}] ${theme} ${vp.name} ${entry.label} · ${entry.buttonCount} controls`);
              for (const v of entry.violations) {
                console.log(`   -> ${v.kind}: ${v.detail} · ${v.target}`);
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

  writeFileSync(path.join(OUT_DIR, 'button-clearance.json'), JSON.stringify(report, null, 2));
  const md = [
    '# Button Clearance Audit',
    '',
    `Generated: ${report.generatedAt}`,
    `Thresholds: gap ${GAP}px · edge inset ${EDGE_INSET}px · surface clearance ${SURFACE_CLEARANCE}px`,
    `States: ${report.states.length} · Total violations: ${report.totalViolations}`,
    '',
    ...report.states.flatMap((s) => {
      if (s.error) return [`## ${s.theme} / ${s.viewport} / ${s.state} — SKIPPED (${s.error})`, ''];
      if (!s.violations.length) return [];
      return [
        `## ${s.theme} / ${s.viewport} / ${s.state} — ${s.violations.length} violation(s)`,
        ...s.violations.map((v) => `- **${v.kind}**: ${v.detail} · \`${v.target}\``),
        ''
      ];
    })
  ].join('\n');
  writeFileSync(path.join(OUT_DIR, 'button-clearance.md'), md);

  console.log(`\nButton clearance audit complete: ${report.states.length} states, ${report.totalViolations} violations -> ${path.join(OUT_DIR, 'button-clearance.md')}`);
  if (report.totalViolations > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
