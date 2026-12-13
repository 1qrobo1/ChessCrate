#!/usr/bin/env node
/**
 * Automated promo-video generator for OpenChessCoach.
 *
 * Records a smooth, repeatable 15–20 second live walkthrough using Playwright
 * and converts the capture to MP4 (desktop 1280x720 + mobile 390x844 @2x)
 * and a palette-optimized preview GIF (15fps, 800px wide, < 10 MB) via ffmpeg.
 *
 * Usage:
 *   node scripts/record-demo.mjs
 *   node scripts/record-demo.mjs --format=desktop
 *   node scripts/record-demo.mjs --format=mobile
 *   node scripts/record-demo.mjs --format=both
 *
 * To tweak choreography timings, edit TIMING below.
 * To swap the bundled demo game PGN, edit apps/web/src/data/demo-game.js (DEMO_GAME_PGN).
 */

import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { spawn, spawnSync } from 'node:child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_DIR = path.join(ROOT_DIR, 'demo-output');
const WEB_DIST_INDEX = path.join(ROOT_DIR, 'apps', 'web', 'dist', 'index.html');
const API_SERVER_ENTRY = path.join(ROOT_DIR, 'apps', 'api', 'src', 'server.js');

/**
 * Editable choreography timings (milliseconds).
 * Adjust these constants to change pacing without touching selector logic.
 */
export const TIMING = {
  mouseMoveSteps: 18,
  landingHoldMs: 650,
  preClickPauseMs: 110,
  maxAnalysisVisualSec: 1.5,
  postSummaryBreatheMs: 1450,
  quickStepPauseMs: 420,
  tacticalStepPauseMs: 950,
  blunderStepPauseMs: 1250,
  evalScrubPauseMs: 420,
  endingHoldMs: 1450,
  analysisTimeoutMs: 60_000,
  serverStartupTimeoutMs: 20_000,
};

const FORMAT_PROFILES = {
  desktop: {
    name: 'desktop',
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
    recordSize: { width: 1280, height: 720 },
    mp4File: 'openchesscoach-desktop.mp4',
    webmFile: 'openchesscoach-desktop.webm',
  },
  mobile: {
    name: 'mobile',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    recordSize: { width: 780, height: 1688 },
    mp4File: 'openchesscoach-mobile.mp4',
    webmFile: 'openchesscoach-mobile.webm',
  },
};

function parseFormatArg(argv) {
  let format = 'both';
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--format=')) {
      format = arg.slice('--format='.length).trim().toLowerCase();
    } else if (arg === '--format' && argv[i + 1]) {
      format = argv[i + 1].trim().toLowerCase();
      i += 1;
    }
  }
  if (!['desktop', 'mobile', 'both'].includes(format)) {
    throw new Error(`Invalid --format="${format}". Expected desktop, mobile, or both.`);
  }
  return format;
}

function loadPlaywright() {
  const candidates = [
    path.join(ROOT_DIR, 'package.json'),
    path.join(ROOT_DIR, 'apps', 'web', 'package.json'),
  ];
  for (const pkgPath of candidates) {
    try {
      const req = createRequire(pkgPath);
      const pw = req('playwright');
      if (pw?.chromium) return pw;
    } catch {
      // try next resolution root
    }
  }
  throw new Error(
    'Playwright could not be resolved. Run `npm install` at the repository root (playwright is a devDependency in apps/web).'
  );
}

function findChromiumExecutable(chromium) {
  try {
    const defaultPath = chromium.executablePath();
    if (defaultPath && fs.existsSync(defaultPath)) return defaultPath;
  } catch {
    // fallback search below
  }
  const searchRoots = [
    '/ms-playwright',
    path.join(process.env.HOME || '', '.cache', 'ms-playwright'),
  ].filter(Boolean);

  for (const root of searchRoots) {
    if (!fs.existsSync(root)) continue;
    const entries = fs.readdirSync(root);
    for (const entry of entries) {
      if (entry.startsWith('chromium-')) {
        const candidate = path.join(root, entry, 'chrome-linux64', 'chrome');
        if (fs.existsSync(candidate)) return candidate;
        const alt = path.join(root, entry, 'chrome-linux', 'chrome');
        if (fs.existsSync(alt)) return alt;
      }
    }
    for (const entry of entries) {
      if (entry.startsWith('chromium_headless_shell-') || entry === 'chrome-headless-shell-linux64') {
        const candidate = path.join(root, entry, 'chrome-headless-shell');
        if (fs.existsSync(candidate)) return candidate;
        const nested = path.join(root, entry, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
        if (fs.existsSync(nested)) return nested;
      }
    }
  }
  return undefined;
}

function hasCommand(cmd) {
  const check = spawnSync(cmd, ['-version'], { stdio: 'ignore' });
  return check.status === 0;
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close((err) => (err ? reject(err) : resolve(port)));
    });
  });
}

function ensureBuiltWebApp() {
  if (fs.existsSync(WEB_DIST_INDEX)) return;
  console.log('[demo:video] apps/web/dist/index.html missing — running production web build...');
  const res = spawnSync('npm', ['run', 'build', '--workspace', '@openchesscoach/web'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });
  if (res.status !== 0) {
    throw new Error('Failed to build @openchesscoach/web before recording.');
  }
}

function httpGetStatus(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode || 0);
    });
    req.on('error', () => resolve(0));
    req.setTimeout(1500, () => {
      req.destroy();
      resolve(0);
    });
  });
}

async function startAppServer(port) {
  const child = spawn(process.execPath, [API_SERVER_ENTRY], {
    cwd: ROOT_DIR,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(port),
      API_PORT: String(port),
      NODE_ENV: 'production',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let stderrTail = '';
  child.stderr.on('data', (chunk) => {
    stderrTail = (stderrTail + chunk.toString()).slice(-1500);
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + TIMING.serverStartupTimeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`App server exited prematurely (code ${child.exitCode}): ${stderrTail}`);
    }
    const status = await httpGetStatus(`${baseUrl}/api/health`);
    if (status === 200) {
      return { child, baseUrl };
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  child.kill('SIGTERM');
  throw new Error(`Timed out waiting for ${baseUrl}/api/health. ${stderrTail}`);
}

async function stopAppServer(child) {
  if (!child || child.exitCode !== null) return;
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      resolve();
    }, 3000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    try {
      child.kill('SIGTERM');
    } catch {
      clearTimeout(timer);
      resolve();
    }
  });
}

/**
 * Recording-only visual cursor + click-ripple overlay injected via page.addInitScript.
 * Never included in the production application bundle.
 */
function buildCursorOverlayInitScript() {
  return () => {
    try {
      window.localStorage.setItem('occ_beta_notice_v1_dismissed', '1');
    } catch {
      // ignore storage failures
    }

    const mount = () => {
      if (document.getElementById('occ-demo-cursor-layer')) return;
      const style = document.createElement('style');
      style.id = 'occ-demo-cursor-style';
      style.textContent = `
        #occ-demo-cursor-layer {
          position: fixed;
          inset: 0;
          pointer-events: none;
          z-index: 2147483647;
          overflow: hidden;
        }
        #occ-demo-cursor-dot {
          position: fixed;
          top: -40px;
          left: -40px;
          width: 18px;
          height: 18px;
          margin-left: -9px;
          margin-top: -9px;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.94);
          border: 2.5px solid #22c55e;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.45), 0 0 0 3px rgba(34, 197, 94, 0.24);
          transition: transform 0.08s ease-out;
          will-change: transform, left, top;
        }
        #occ-demo-cursor-dot.is-pressed {
          transform: scale(0.8);
          background: #22c55e;
        }
        .occ-demo-ripple {
          position: fixed;
          width: 22px;
          height: 22px;
          margin-left: -11px;
          margin-top: -11px;
          border-radius: 9999px;
          border: 2.5px solid rgba(34, 197, 94, 0.92);
          background: rgba(34, 197, 94, 0.24);
          pointer-events: none;
          animation: occDemoRipple 460ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
        @keyframes occDemoRipple {
          0% { transform: scale(0.5); opacity: 0.95; }
          100% { transform: scale(2.8); opacity: 0; }
        }
      `;
      document.head.appendChild(style);

      const layer = document.createElement('div');
      layer.id = 'occ-demo-cursor-layer';
      const dot = document.createElement('div');
      dot.id = 'occ-demo-cursor-dot';
      layer.appendChild(dot);
      document.documentElement.appendChild(layer);

      const moveDot = (x, y) => {
        dot.style.left = `${x}px`;
        dot.style.top = `${y}px`;
      };

      const spawnRipple = (x, y) => {
        const ripple = document.createElement('div');
        ripple.className = 'occ-demo-ripple';
        ripple.style.left = `${x}px`;
        ripple.style.top = `${y}px`;
        layer.appendChild(ripple);
        window.setTimeout(() => ripple.remove(), 480);
      };

      window.addEventListener('pointermove', (e) => moveDot(e.clientX, e.clientY), true);
      window.addEventListener('mousemove', (e) => moveDot(e.clientX, e.clientY), true);
      window.addEventListener(
        'pointerdown',
        (e) => {
          moveDot(e.clientX, e.clientY);
          dot.classList.add('is-pressed');
          spawnRipple(e.clientX, e.clientY);
        },
        true
      );
      window.addEventListener('pointerup', () => dot.classList.remove('is-pressed'), true);
      window.addEventListener(
        'mousedown',
        (e) => {
          moveDot(e.clientX, e.clientY);
          dot.classList.add('is-pressed');
          spawnRipple(e.clientX, e.clientY);
        },
        true
      );
      window.addEventListener('mouseup', () => dot.classList.remove('is-pressed'), true);
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mount, { once: true });
    } else {
      mount();
    }
  };
}

async function smoothMove(page, x, y, steps = TIMING.mouseMoveSteps) {
  await page.mouse.move(x, y, { steps });
}

async function smoothClick(page, locator, { steps = TIMING.mouseMoveSteps, prePause = TIMING.preClickPauseMs } = {}) {
  await locator.waitFor({ state: 'visible', timeout: 15_000 });
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (!box) {
    await locator.click();
    return;
  }
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await smoothMove(page, cx, cy, steps);
  if (prePause > 0) await page.waitForTimeout(prePause);
  await page.mouse.down();
  await page.waitForTimeout(70);
  await page.mouse.up();
}

async function getCurrentClassification(page, isMobile) {
  return page.evaluate((mobile) => {
    const textParts = [];
    const coachSelectors = mobile
      ? ['[data-testid="analysis-mobile-hud"]', '[data-testid="analysis-mobile-explanation"]']
      : ['[data-testid="analysis-panel"]', '.coach-card', '.coach-headline', '.coach-badge'];
    for (const sel of coachSelectors) {
      const el = document.querySelector(sel);
      if (el?.textContent) textParts.push(el.textContent);
    }
    const joined = textParts.join(' ').toLowerCase();
    if (joined.includes('blunder')) return 'blunder';
    if (joined.includes('mistake')) return 'mistake';
    if (joined.includes('brilliant') || joined.includes('great')) return 'great';
    if (joined.includes('best') || joined.includes('excellent')) return 'best';
    return 'other';
  }, isMobile);
}

/**
 * Checks whether Playwright's own recordVideo ffmpeg binary is installed.
 * If unavailable (e.g. version-mismatched container image), falls back cleanly
 * to Chromium CDP Page.startScreencast + system ffmpeg.
 */
async function probePlaywrightRecordVideo(browser, tempDir) {
  let ctx;
  try {
    ctx = await browser.newContext({
      viewport: { width: 320, height: 240 },
      recordVideo: { dir: tempDir, size: { width: 320, height: 240 } },
    });
    const p = await ctx.newPage();
    await p.close();
    await ctx.close();
    return true;
  } catch {
    if (ctx) await ctx.close().catch(() => {});
    return false;
  }
}

/**
 * Starts a Chromium CDP screencast session capturing real compositor frames
 * with exact wall-clock timestamps into tempDir.
 */
async function startCdpScreencast(context, page, profile, framesDir) {
  fs.mkdirSync(framesDir, { recursive: true });
  const cdp = await context.newCDPSession(page);
  const frames = [];
  let stopped = false;

  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const nowSec = metadata?.timestamp || Date.now() / 1000;
    try {
      await cdp.send('Page.screencastFrameAck', { sessionId });
    } catch {
      // session may have closed
    }
    if (stopped) return;
    const idx = frames.length;
    const file = path.join(framesDir, `frame_${String(idx).padStart(5, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, timeSec: nowSec });
  });

  await cdp.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 92,
    maxWidth: profile.recordSize.width,
    maxHeight: profile.recordSize.height,
    everyNthFrame: 1,
  });

  // Capture an immediate initial frame in case the screen stays still during landingHoldMs.
  const firstBuf = await page.screenshot({ type: 'jpeg', quality: 92 });
  const firstFile = path.join(framesDir, 'frame_init.jpg');
  fs.writeFileSync(firstFile, firstBuf);
  frames.unshift({ file: firstFile, timeSec: Date.now() / 1000 });

  return {
    async stop() {
      stopped = true;
      const endSec = Date.now() / 1000;
      await cdp.send('Page.stopScreencast').catch(() => {});
      await cdp.detach().catch(() => {});
      return { frames, endSec };
    },
  };
}

function writeFfconcatManifest(frames, endSec, manifestPath, analysisWindow = null) {
  if (!frames.length) throw new Error('No frames were captured during screencast.');
  const maxVisual = TIMING.maxAnalysisVisualSec;
  const winStart = analysisWindow?.startSec ?? null;
  const winEnd = analysisWindow?.endSec ?? null;
  const rawWinDur = winStart != null && winEnd != null ? Math.max(0, winEnd - winStart) : 0;
  const shouldCompress = rawWinDur > maxVisual && winStart != null && winEnd != null;

  // Partition frames into before, during, and after the analysis wait window so we can
  // cleanly downsample an overly long engine-wait window to maxVisual seconds at ~25fps.
  const entries = [];
  if (shouldCompress) {
    const before = frames.filter((f) => f.timeSec < winStart);
    const during = frames.filter((f) => f.timeSec >= winStart && f.timeSec <= winEnd);
    const after = frames.filter((f) => f.timeSec > winEnd);

    for (let i = 0; i < before.length; i += 1) {
      const nextT = i + 1 < before.length ? before[i + 1].timeSec : winStart;
      entries.push({ file: before[i].file, dur: Math.min(5.0, Math.max(0.016, nextT - before[i].timeSec)) });
    }
    if (during.length > 0) {
      const targetFrames = Math.max(12, Math.min(during.length, Math.round(maxVisual * 25)));
      const perFrameDur = maxVisual / targetFrames;
      for (let k = 0; k < targetFrames; k += 1) {
        const idx = Math.min(during.length - 1, Math.floor((k * during.length) / targetFrames));
        entries.push({ file: during[idx].file, dur: perFrameDur });
      }
    }
    for (let i = 0; i < after.length; i += 1) {
      const nextT = i + 1 < after.length ? after[i + 1].timeSec : Math.max(endSec, after[i].timeSec + 0.05);
      entries.push({ file: after[i].file, dur: Math.min(5.0, Math.max(0.016, nextT - after[i].timeSec)) });
    }
  } else {
    for (let i = 0; i < frames.length; i += 1) {
      const cur = frames[i];
      const nextTime = i + 1 < frames.length ? frames[i + 1].timeSec : Math.max(endSec, cur.timeSec + 0.05);
      entries.push({ file: cur.file, dur: Math.min(5.0, Math.max(0.016, nextTime - cur.timeSec)) });
    }
  }

  const lines = ['ffconcat version 1.0'];
  for (const item of entries) {
    const escaped = item.file.replace(/'/g, "'\\''");
    lines.push(`file '${escaped}'`);
    lines.push(`duration ${item.dur.toFixed(4)}`);
  }
  const lastEscaped = entries[entries.length - 1].file.replace(/'/g, "'\\''");
  lines.push(`file '${lastEscaped}'`);
  fs.writeFileSync(manifestPath, `${lines.join('\n')}\n`, 'utf8');
}

/**
 * Executes the 4-shot storyboard choreography against an already-loaded `/review` page.
 */
async function runStoryboard(page, profile) {
  const demoBtnPrimary = page.locator('[data-testid="try-demo-game"]');
  const demoBtnHeader = page.locator('[data-testid="try-demo-game-header"]');
  const demoBtn = (await demoBtnPrimary.count()) > 0 ? demoBtnPrimary.first() : demoBtnHeader.first();
  await demoBtn.waitFor({ state: 'visible', timeout: 15_000 });

  // ── SHOT 1 (0–3s): Landing / import screen → smooth glide & click "Try a Demo Game" ──
  await page.waitForTimeout(TIMING.landingHoldMs);
  await smoothClick(page, demoBtn, { steps: TIMING.mouseMoveSteps });

  // ── SHOT 2 (3–7s): Wait deterministically for Stockfish analysis → breathe 1.5s ──
  const analysisStartSec = Date.now() / 1000;
  const summaryEl = page.locator('[data-testid="review-summary"]');
  await summaryEl.waitFor({ state: 'visible', timeout: TIMING.analysisTimeoutMs });
  const analysisEndSec = Date.now() / 1000;
  const analysisWaitMs = Math.round((analysisEndSec - analysisStartSec) * 1000);

  await page.waitForTimeout(TIMING.postSummaryBreatheMs);

  // ── SHOT 3 (7–15s): Step through 6 key moves in move-by-move coaching ──
  const startReviewBtn = page.locator('[data-testid="start-review"]');
  await smoothClick(page, startReviewBtn, { steps: TIMING.mouseMoveSteps });
  await page.locator('[data-testid="analysis-screen"]').waitFor({ state: 'visible', timeout: 15_000 });
  await page.waitForTimeout(450);

  const nextBtn = page.locator(profile.isMobile ? '[data-testid="mobile-next"]' : '[data-testid="analysis-next"]');
  const bestBtn = page.locator(profile.isMobile ? '[data-testid="mobile-best-toggle"]' : '[data-testid="analysis-best"]');
  const nextMistakeBtn = page.locator('[data-testid="mobile-next-mistake"]');

  // Advance quickly through opening book moves into the tactical middlegame (ply ~10),
  // then step visibly through 6 decisive moves with smooth cursor choreography.
  for (let i = 0; i < 8; i += 1) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(45);
  }
  await page.waitForTimeout(300);

  let showedBestArrow = false;
  let movesStepped = 0;
  const targetMoves = 6;
  for (let step = 0; step < targetMoves; step += 1) {
    if (
      profile.isMobile &&
      step === 2 &&
      (await nextMistakeBtn.isVisible().catch(() => false)) &&
      !(await nextMistakeBtn.isDisabled().catch(() => true))
    ) {
      await smoothClick(page, nextMistakeBtn, { steps: 14, prePause: 90 });
    } else if (
      (await nextBtn.isVisible().catch(() => false)) &&
      !(await nextBtn.isDisabled().catch(() => true))
    ) {
      await smoothClick(page, nextBtn, { steps: step === 0 ? 18 : 10, prePause: 80 });
    } else {
      await page.keyboard.press('ArrowRight');
    }
    movesStepped += 1;

    const quality = await getCurrentClassification(page, profile.isMobile);
    if ((quality === 'blunder' || quality === 'mistake') && !showedBestArrow) {
      if ((await bestBtn.isVisible().catch(() => false)) && !(await bestBtn.isDisabled().catch(() => true))) {
        await smoothClick(page, bestBtn, { steps: 16, prePause: 90 });
        showedBestArrow = true;
      }
      await page.waitForTimeout(TIMING.blunderStepPauseMs);
    } else if (quality === 'great' || quality === 'best') {
      await page.waitForTimeout(TIMING.tacticalStepPauseMs);
    } else {
      await page.waitForTimeout(TIMING.quickStepPauseMs);
    }
  }

  if (!showedBestArrow && (await bestBtn.isVisible().catch(() => false)) && !(await bestBtn.isDisabled().catch(() => true))) {
    await smoothClick(page, bestBtn, { steps: 16, prePause: 90 });
    await page.waitForTimeout(950);
  }

  // ── SHOT 4 (15–19s): Return to summary, scrub Eval Graph, showcase Key Moments & hold ──
  const backToSummaryBtn = page.locator(
    profile.isMobile ? '[data-testid="analysis-mobile-back"]' : '[data-testid="analysis-summary-link"]'
  );
  if (await backToSummaryBtn.isVisible().catch(() => false)) {
    await smoothClick(page, backToSummaryBtn, { steps: TIMING.mouseMoveSteps });
    await summaryEl.waitFor({ state: 'visible', timeout: 10_000 });
    await page.waitForTimeout(300);
  }

  const evalGraph = page.locator('[data-testid="eval-graph"]');
  if (await evalGraph.isVisible().catch(() => false)) {
    await evalGraph.scrollIntoViewIfNeeded();
    const gbox = await evalGraph.boundingBox();
    if (gbox) {
      await smoothMove(page, gbox.x + gbox.width * 0.32, gbox.y + gbox.height * 0.48, 16);
      await page.waitForTimeout(TIMING.evalScrubPauseMs);
      await smoothMove(page, gbox.x + gbox.width * 0.72, gbox.y + gbox.height * 0.52, 20);
      await page.waitForTimeout(TIMING.evalScrubPauseMs);
    }
  }

  const momentsTab = page.locator('[data-testid="summary-tab-moments"]');
  if (await momentsTab.isVisible().catch(() => false)) {
    await smoothClick(page, momentsTab, { steps: TIMING.mouseMoveSteps });
  }

  await page.waitForTimeout(TIMING.endingHoldMs);

  return {
    analysisWaitMs,
    movesStepped,
    analysisWindow: { startSec: analysisStartSec, endSec: analysisEndSec },
  };
}

async function recordProfile(browser, baseUrl, profile, usePlaywrightVideo) {
  const tempDir = path.join(OUTPUT_DIR, `.tmp-${profile.name}-${Date.now()}`);
  fs.mkdirSync(tempDir, { recursive: true });

  const contextOptions = {
    viewport: profile.viewport,
    deviceScaleFactor: profile.deviceScaleFactor,
    isMobile: profile.isMobile,
    hasTouch: profile.hasTouch,
    colorScheme: 'dark',
  };
  if (usePlaywrightVideo) {
    contextOptions.recordVideo = { dir: tempDir, size: profile.recordSize };
  }

  const context = await browser.newContext(contextOptions);
  await context.addInitScript(buildCursorOverlayInitScript());

  const videoStartMs = Date.now();
  const page = await context.newPage();

  await page.mouse.move(Math.round(profile.viewport.width * 0.25), Math.round(profile.viewport.height * 0.22));
  await page.goto(`${baseUrl}/review`, { waitUntil: 'networkidle' });

  const demoBtnPrimary = page.locator('[data-testid="try-demo-game"]');
  const demoBtnHeader = page.locator('[data-testid="try-demo-game-header"]');
  const firstDemoBtn = (await demoBtnPrimary.count()) > 0 ? demoBtnPrimary.first() : demoBtnHeader.first();
  await firstDemoBtn.waitFor({ state: 'visible', timeout: 15_000 });
  await page.waitForTimeout(200);

  const shot1StartMs = Date.now();
  const trimStartSec = usePlaywrightVideo ? Math.max(0, (shot1StartMs - videoStartMs - 120) / 1000) : 0;

  let cdpRecorder = null;
  if (!usePlaywrightVideo) {
    cdpRecorder = await startCdpScreencast(context, page, profile, path.join(tempDir, 'frames'));
  }

  const { analysisWaitMs, movesStepped, analysisWindow } = await runStoryboard(page, profile);
  const storyboardDurationSec = (Date.now() - shot1StartMs) / 1000;

  let capture;
  if (usePlaywrightVideo) {
    const video = page.video();
    await context.close();
    capture = { mode: 'webm', rawWebmPath: await video.path(), trimStartSec };
  } else {
    const { frames, endSec } = await cdpRecorder.stop();
    const manifestPath = path.join(tempDir, 'frames.ffconcat');
    writeFfconcatManifest(frames, endSec, manifestPath, analysisWindow);
    await context.close();
    capture = { mode: 'ffconcat', manifestPath, frameCount: frames.length, trimStartSec: 0 };
  }

  return {
    capture,
    tempDir,
    analysisWaitMs,
    storyboardDurationSec,
    movesStepped,
  };
}

function probeDurationSec(filePath) {
  if (!hasCommand('ffprobe')) return null;
  const res = spawnSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ],
    { encoding: 'utf8' }
  );
  if (res.status !== 0) return null;
  const parsed = Number.parseFloat(res.stdout.trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function transcodeCaptureToMp4({ capture, outputPath, targetWidth, targetHeight }) {
  const scaleFilter = `scale=${targetWidth}:${targetHeight}:force_original_aspect_ratio=decrease,pad=${targetWidth}:${targetHeight}:(ow-iw)/2:(oh-ih)/2,scale=trunc(iw/2)*2:trunc(ih/2)*2`;
  const args =
    capture.mode === 'ffconcat'
      ? [
          '-y',
          '-f',
          'concat',
          '-safe',
          '0',
          '-i',
          capture.manifestPath,
          '-vf',
          scaleFilter,
          '-r',
          '30',
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          '-crf',
          '20',
          '-an',
          outputPath,
        ]
      : [
          '-y',
          '-ss',
          capture.trimStartSec.toFixed(3),
          '-i',
          capture.rawWebmPath,
          '-vf',
          'scale=trunc(iw/2)*2:trunc(ih/2)*2',
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-movflags',
          '+faststart',
          '-crf',
          '20',
          '-an',
          outputPath,
        ];

  const res = spawnSync('ffmpeg', args, { stdio: 'pipe', encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error(`ffmpeg MP4 encode failed for ${outputPath}:\n${res.stderr}`);
  }
}

function transcodeToGif({ inputMp4Path, outputGifPath }) {
  const palettePath = `${outputGifPath}.palette.png`;
  const runPass = (fps, width) => {
    const filters = `fps=${fps},scale=${width}:-1:flags=lanczos`;
    const p1 = spawnSync(
      'ffmpeg',
      ['-y', '-i', inputMp4Path, '-vf', `${filters},palettegen=stats_mode=diff`, palettePath],
      { stdio: 'pipe', encoding: 'utf8' }
    );
    if (p1.status !== 0) {
      throw new Error(`ffmpeg GIF palettegen failed:\n${p1.stderr}`);
    }
    const p2 = spawnSync(
      'ffmpeg',
      [
        '-y',
        '-i',
        inputMp4Path,
        '-i',
        palettePath,
        '-lavfi',
        `${filters}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
        outputGifPath,
      ],
      { stdio: 'pipe', encoding: 'utf8' }
    );
    if (p2.status !== 0) {
      throw new Error(`ffmpeg GIF paletteuse failed:\n${p2.stderr}`);
    }
  };

  try {
    runPass(15, 800);
    const maxBytes = 10 * 1024 * 1024;
    if (fs.statSync(outputGifPath).size > maxBytes) {
      runPass(12, 720);
    }
  } finally {
    if (fs.existsSync(palettePath)) fs.unlinkSync(palettePath);
  }
}

async function main() {
  const format = parseFormatArg(process.argv.slice(2));
  const profilesToRun =
    format === 'both' ? [FORMAT_PROFILES.desktop, FORMAT_PROFILES.mobile] : [FORMAT_PROFILES[format]];

  ensureBuiltWebApp();
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const playwright = loadPlaywright();
  const executablePath = findChromiumExecutable(playwright.chromium);
  const ffmpegAvailable = hasCommand('ffmpeg');
  const port = await findFreePort();

  console.log(`[demo:video] Starting local OpenChessCoach server on http://127.0.0.1:${port} ...`);
  const { child: serverChild, baseUrl } = await startAppServer(port);

  let browser;
  const artifacts = [];
  const tempDirs = [];

  try {
    browser = await playwright.chromium.launch({
      headless: true,
      executablePath,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });

    const probeDir = path.join(OUTPUT_DIR, `.tmp-probe-${Date.now()}`);
    fs.mkdirSync(probeDir, { recursive: true });
    tempDirs.push(probeDir);
    const usePlaywrightVideo = await probePlaywrightRecordVideo(browser, probeDir);
    if (!usePlaywrightVideo) {
      console.log('[demo:video] Using Chromium CDP screencast + system ffmpeg capture backend.');
    }

    let desktopMp4Path = null;

    for (const profile of profilesToRun) {
      console.log(
        `[demo:video] Recording ${profile.name} (${profile.viewport.width}x${profile.viewport.height}${profile.deviceScaleFactor > 1 ? ` @${profile.deviceScaleFactor}x` : ''})...`
      );
      const result = await recordProfile(browser, baseUrl, profile, usePlaywrightVideo);
      tempDirs.push(result.tempDir);
      console.log(
        `[demo:video]   Captured ${profile.name}: storyboard=${result.storyboardDurationSec.toFixed(1)}s, analysis=${(result.analysisWaitMs / 1000).toFixed(1)}s, moves=${result.movesStepped}${result.capture.frameCount ? `, frames=${result.capture.frameCount}` : ''}`
      );

      if (ffmpegAvailable) {
        const mp4Path = path.join(OUTPUT_DIR, profile.mp4File);
        transcodeCaptureToMp4({
          capture: result.capture,
          outputPath: mp4Path,
          targetWidth: profile.recordSize.width,
          targetHeight: profile.recordSize.height,
        });
        const stat = fs.statSync(mp4Path);
        const dur = probeDurationSec(mp4Path);
        artifacts.push({
          label: `${profile.name} MP4`,
          path: path.relative(ROOT_DIR, mp4Path),
          sizeBytes: stat.size,
          durationSec: dur,
        });
        if (profile.name === 'desktop') desktopMp4Path = mp4Path;
      } else if (result.capture.mode === 'webm') {
        const webmOut = path.join(OUTPUT_DIR, profile.webmFile);
        fs.copyFileSync(result.capture.rawWebmPath, webmOut);
        const stat = fs.statSync(webmOut);
        artifacts.push({
          label: `${profile.name} WebM (raw)`,
          path: path.relative(ROOT_DIR, webmOut),
          sizeBytes: stat.size,
          durationSec: result.storyboardDurationSec,
        });
        console.log(
          `[demo:video] ffmpeg not found. Convert manually with:\n  ffmpeg -y -ss ${result.capture.trimStartSec.toFixed(2)} -i ${path.relative(ROOT_DIR, webmOut)} -c:v libx264 -pix_fmt yuv420p -movflags +faststart -crf 20 ${path.join('demo-output', profile.mp4File)}`
        );
      } else {
        throw new Error('ffmpeg is required when Playwright bundled ffmpeg is unavailable.');
      }
    }

    if (ffmpegAvailable && desktopMp4Path) {
      const gifPath = path.join(OUTPUT_DIR, 'openchesscoach-preview.gif');
      console.log('[demo:video] Generating palette-optimized preview GIF (15fps, 800px)...');
      transcodeToGif({ inputMp4Path: desktopMp4Path, outputGifPath: gifPath });
      const stat = fs.statSync(gifPath);
      const dur = probeDurationSec(gifPath);
      artifacts.push({
        label: 'Preview GIF',
        path: path.relative(ROOT_DIR, gifPath),
        sizeBytes: stat.size,
        durationSec: dur,
      });
    } else if (!ffmpegAvailable && profilesToRun.some((p) => p.name === 'desktop')) {
      console.log(
        '[demo:video] To generate preview GIF once ffmpeg is installed:\n  ffmpeg -y -i demo-output/openchesscoach-desktop.mp4 -vf "fps=15,scale=800:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse" demo-output/openchesscoach-preview.gif'
      );
    }

    console.log('\n[demo:video] Output artifacts:');
    for (const item of artifacts) {
      const durText = item.durationSec != null ? `${item.durationSec.toFixed(1)}s` : 'n/a';
      console.log(`  - ${item.label}: ${item.path} (${durText}, ${formatBytes(item.sizeBytes)})`);
    }
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
    await stopAppServer(serverChild);
    for (const dir of tempDirs) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
}

main().catch((err) => {
  console.error(`[demo:video] Failed: ${err?.stack || err?.message || err}`);
  process.exitCode = 1;
});
