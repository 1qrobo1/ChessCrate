import { existsSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const CACHE_ROOTS = [
  process.env.PLAYWRIGHT_BROWSERS_PATH,
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'ms-playwright'),
  path.join(os.homedir(), '.cache', 'ms-playwright'),
  path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright')
].filter(Boolean);

function executableCandidates(entry) {
  const isHeadlessShell = entry.startsWith('chromium_headless_shell');
  const dir = path.join('.', entry);
  if (isHeadlessShell) {
    return [
      path.join(dir, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'),
      path.join(dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell'),
      path.join(dir, 'chrome-headless-shell-mac-arm64', 'chrome-headless-shell'),
      path.join(dir, 'chrome-headless-shell-mac-x64', 'chrome-headless-shell')
    ];
  }
  return [
    path.join(dir, 'chrome-win64', 'chrome.exe'),
    path.join(dir, 'chrome-win', 'chrome.exe'),
    path.join(dir, 'chrome-linux64', 'chrome'),
    path.join(dir, 'chrome-linux', 'chrome'),
    path.join(dir, 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'),
    path.join(dir, 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing'),
    path.join(dir, 'chrome-mac-x64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing')
  ];
}

function findFullChromiumInCache() {
  for (const cacheRoot of CACHE_ROOTS) {
    if (!existsSync(cacheRoot)) continue;
    const candidates = readdirSync(cacheRoot)
      .filter((entry) => /^chromium-\d+$/.test(entry))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const entry of candidates) {
      for (const relative of executableCandidates(entry)) {
        const exe = path.join(cacheRoot, relative);
        if (existsSync(exe)) return exe;
      }
    }
  }
  return null;
}

export function resolveChromiumExecutable() {
  // On Windows, chromium_headless_shell can fail with "Invalid file descriptor to ICU data received."
  // Prefer a full Chromium binary from the local Playwright cache when present.
  if (process.platform === 'win32') {
    const fullWin = findFullChromiumInCache();
    if (fullWin) return fullWin;
  }
  try {
    const bundled = chromium.executablePath();
    if (bundled && existsSync(bundled)) {
      if (process.platform !== 'win32' || !/chromium_headless_shell/i.test(bundled)) {
        return bundled;
      }
    }
  } catch (_error) { /* fall through to local Playwright browser cache */ }
  const full = findFullChromiumInCache();
  if (full) return full;
  for (const cacheRoot of CACHE_ROOTS) {
    if (!existsSync(cacheRoot)) continue;
    const candidates = readdirSync(cacheRoot)
      .filter((entry) => /^chromium_headless_shell-\d+$/.test(entry))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const entry of candidates) {
      for (const relative of executableCandidates(entry)) {
        const exe = path.join(cacheRoot, relative);
        if (existsSync(exe)) return exe;
      }
    }
  }
  return null;
}
