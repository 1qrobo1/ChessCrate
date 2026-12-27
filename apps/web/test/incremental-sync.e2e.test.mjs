import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import nodeTest, { after, before } from 'node:test';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { gameFromPgn } from '../src/state/game-library.js';
import { ACCOUNTS, seedGames, seedLibrary } from './game-review-fixtures.mjs';
import { resolveChromiumExecutable } from './chromium-executable.mjs';
import { isCloudflareRumConsoleNoise } from './console-noise.mjs';

const WEB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const EXECUTABLE_PATH = resolveChromiumExecutable();
const HAS_CHROMIUM = Boolean(EXECUTABLE_PATH);
const test = HAS_CHROMIUM
  ? nodeTest
  : (name) => nodeTest(name, { skip: 'Playwright Chromium is not installed' }, () => {});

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

/**
 * Every context is self-contained: /api/* is mocked at the root only (a glob
 * would also catch the app's /src/api/client.js module), provider rating
 * endpoints answer quietly, and optional /api/import/** handlers are registered
 * after the catch-all so they take precedence.
 */
async function prepareContext(viewport, {
  localStorageSeed = {},
  style = 'forest-club',
  clipboard = false,
  importHandler = null
} = {}) {
  const context = await browser.newContext({ viewport, acceptDownloads: true });
  await context.route(/^https?:\/\/[^/]+\/api\//, (route) => route.fulfill({ json: API_FALLBACK }));
  await context.route('**/api/health', (route) => route.fulfill({ json: API_HEALTH }));
  if (importHandler) {
    await context.route('**/api/import/**', (route) => importHandler(route));
  }
  await context.route('https://api.chess.com/**', (route) => {
    const url = route.request().url();
    if (url.endsWith('/stats')) {
      return route.fulfill({ json: { chess_rapid: { last: { rating: 1221, date: 1_760_000_000 } } } });
    }
    if (url.endsWith('/archives')) return route.fulfill({ json: { archives: [] } });
    return route.fulfill({ json: { games: [] } });
  });
  await context.route('https://lichess.org/**', (route) => {
    const url = route.request().url();
    if (url.includes('/rating-history')) return route.fulfill({ json: [] });
    return route.fulfill({
      json: {
        username: 'stone_bishop',
        perfs: { rapid: { rating: 1660, games: 52, prog: 0 }, blitz: { rating: 1620, games: 12, prog: 0 } },
        playTime: { total: 0 }
      }
    });
  });
  await context.addInitScript(({ seed, styleId, stubClipboard }) => {
    // Seed only on the first document load in this tab so later navigations
    // and reloads exercise real persistence instead of re-writing the seed.
    if (!sessionStorage.getItem('occ-e2e-seeded')) {
      sessionStorage.setItem('occ-e2e-seeded', '1');
      localStorage.setItem('openchesscoach.aiSettings', JSON.stringify({
        setupComplete: true,
        enabled: false,
        provider: 'local',
        features: { coachChat: true, puzzleHints: true, puzzleExplanations: true }
      }));
      localStorage.setItem('openchesscoach.uiStyle', styleId);
      localStorage.setItem('openchesscoach.accountOnboarding.v1', JSON.stringify({ completed: true, skipped: false }));
      localStorage.setItem('openchesscoach.interactiveGuide.v1', JSON.stringify({ completed: true, dismissed: true }));
      localStorage.setItem('occ.interactiveGuide.v1.seen', '1');
      localStorage.setItem('openchesscoach.betaBannerDismissed', '1');
      localStorage.setItem('occ_beta_notice_v1_dismissed', '1');
      for (const [key, value] of Object.entries(seed || {})) {
        localStorage.setItem(key, JSON.stringify(value));
      }
    }
    if (stubClipboard) {
      try {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          get: () => ({
            writeText: async (text) => {
              window.__occCopiedText = String(text);
            }
          })
        });
      } catch (_error) {
        window.__occCopiedText = '';
      }
    }
  }, { seed: localStorageSeed, styleId: style, stubClipboard: clipboard });
  return context;
}

async function dismissGuide(page) {
  const skip = page.locator('[data-testid="interactive-guide"] button', { hasText: /Skip|Close/i }).first();
  if (await skip.isVisible().catch(() => false)) await skip.click().catch(() => {});
}

async function clickSquare(page, name) {
  await page.locator(`[data-testid="chessboard"] rect[data-square="${name}"]`).click();
  await page.waitForTimeout(90);
}

// ---------------------------------------------------------------------------
// 1. Incremental sync proof (50+ stored games + reviews)
// ---------------------------------------------------------------------------

const WHITE_FIRST = ['a3', 'b3', 'c3', 'd3', 'e3', 'g3', 'h3', 'a4', 'b4', 'c4', 'd4'];
const BLACK_FIRST = ['a6', 'b6', 'c6', 'd6', 'e6', 'g6', 'h6'];

function bigSeedPgn({ white, black, index, variant }) {
  const w = WHITE_FIRST[index % WHITE_FIRST.length];
  const b = BLACK_FIRST[Math.floor(index / WHITE_FIRST.length) % BLACK_FIRST.length];
  const prefix = variant === 'lichess' ? '1. Nc3 Nc6 2. Nb1 Nb8 ' : '';
  const start = variant === 'lichess' ? 3 : 1;
  const moves = `${prefix}${start}. ${w} ${b} ${start + 1}. Nf3 Nf6 ${start + 2}. Ng1 Ng8 *`;
  const day = String(1 + (index % 28)).padStart(2, '0');
  return `[Event "Rated Rapid game"]\n[Site "${variant === 'lichess' ? 'Lichess' : 'Chess.com'}"]\n[Date "2026.11.${day}"]\n[Round "-"]\n[White "${white}"]\n[Black "${black}"]\n[Result "*"]\n[WhiteElo "1221"]\n[BlackElo "${1200 + (index % 120)}"]\n[TimeControl "600+0"]\n[Termination "Normal"]\n\n${moves}`;
}

function deltaPgn({ site, white, black, date, moves, result = '1-0' }) {
  return `[Event "Rated Blitz game"]\n[Site "${site}"]\n[Date "${date}"]\n[Round "-"]\n[White "${white}"]\n[Black "${black}"]\n[Result "${result}"]\n[WhiteElo "1230"]\n[BlackElo "1240"]\n[TimeControl "180+0"]\n[Termination "Normal"]\n\n${moves} ${result}`;
}

function buildBigSeed() {
  const chesscom = [];
  const lichess = [];
  for (let i = 0; i < 54; i += 1) {
    const pgn = bigSeedPgn({ white: 'river_knight', black: `rival_${i}`, index: i, variant: 'chesscom' });
    chesscom.push(gameFromPgn(pgn, {
      provider: 'chesscom',
      externalId: String(9100000 + i),
      username: 'river_knight',
      importedAt: 1_700_000_000_000 + i
    }));
  }
  for (let i = 0; i < 52; i += 1) {
    const pgn = bigSeedPgn({ white: 'stone_bishop', black: `rival_l${i}`, index: i, variant: 'lichess' });
    lichess.push(gameFromPgn(pgn, {
      provider: 'lichess',
      externalId: `lgame${i}`,
      username: 'stone_bishop',
      importedAt: 1_700_000_100_000 + i
    }));
  }
  return { chesscom, lichess, games: [...chesscom, ...lichess] };
}

function cursorGameIds(games) {
  const ids = [];
  for (const game of games) {
    ids.push(
      game.key,
      game.sourceKey,
      game.externalId,
      game.url,
      game.provider && game.externalId ? `${game.provider}:${game.externalId}` : ''
    );
  }
  return [...new Set(ids.map((token) => String(token || '').trim()).filter(Boolean))];
}

test('incremental sync requests only the delta cursor, adds only new games, and keeps saved reviews', async () => {
  const { chesscom, lichess, games: seededGames } = buildBigSeed();
  const CURSOR_SINCE = 1_760_000_000_000;
  const OLD_ARCHIVE = 'https://api.chess.com/pub/player/river_knight/games/2025/02';
  const NEW_ARCHIVE = 'https://api.chess.com/pub/player/river_knight/games/2026/12';

  const chessCursor = {
    key: 'chesscom:river_knight',
    platform: 'chesscom',
    username: 'river_knight',
    lastSyncedAt: CURSOR_SINCE,
    lastArchiveUrl: OLD_ARCHIVE,
    totalSyncedCount: 54,
    lastLimit: 100,
    capped: false,
    gameIds: cursorGameIds(chesscom)
  };
  const lichessCursor = {
    key: 'lichess:stone_bishop',
    platform: 'lichess',
    username: 'stone_bishop',
    lastSyncedAt: CURSOR_SINCE,
    lastArchiveUrl: '',
    totalSyncedCount: 52,
    lastLimit: 100,
    capped: false,
    gameIds: cursorGameIds(lichess)
  };

  const reviewItem = {
    id: 7001,
    sourceKey: chesscom[0].sourceKey,
    title: 'river_knight vs rival_0',
    importSource: 'chesscom',
    username: 'river_knight',
    externalId: chesscom[0].externalId,
    accountId: ACCOUNTS[0].id,
    accountLabel: 'Main',
    review: {
      headers: {
        White: 'river_knight',
        Black: 'rival_0',
        Result: '*',
        Date: '2026.11.01',
        TimeControl: '600+0',
        WhiteElo: '1221',
        BlackElo: '1200',
        Opening: chesscom[0].opening
      },
      pgn: chesscom[0].pgn,
      records: [{ ply: 0, moveNumber: 1, color: 'w', san: 'a3', uci: 'a2a3', prevFen: 'start', fen: 'after' }],
      summaries: { w: { accuracy: 81 }, b: { accuracy: 74 } }
    }
  };

  const accounts = [ACCOUNTS[0], ACCOUNTS[2]];
  const seed = {
    'openchesscoach.games': seededGames,
    'openchesscoach.library': [reviewItem],
    'openchesscoach.ratingSettings': {
      accounts,
      primaryId: ACCOUNTS[0].id,
      timeControl: 'rapid',
      statsScope: 'all'
    },
    'openchesscoach.gameSync': {},
    'openchesscoach.syncCursors': {
      [chessCursor.key]: chessCursor,
      [lichessCursor.key]: lichessCursor
    }
  };

  const newChesscomGames = [
    {
      url: 'https://www.chess.com/game/live/9900001',
      pgn: deltaPgn({
        site: 'Chess.com',
        white: 'river_knight',
        black: 'delta_rook',
        date: '2026.12.14',
        moves: '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be3 e5 7. Nb3 Be6 8. f3 Be7 9. Qd2 O-O 10. O-O-O Nbd7'
      }),
      endTime: 1_765_000_000_000,
      white: 'river_knight',
      black: 'delta_rook',
      result: '1-0'
    },
    {
      url: 'https://www.chess.com/game/live/9900002',
      pgn: deltaPgn({
        site: 'Chess.com',
        white: 'river_knight',
        black: 'delta_bishop',
        date: '2026.12.13',
        moves: '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6 8. cxd5 Nxd5 9. Bxe7 Qxe7 10. Nxd5 exd5'
      }),
      endTime: 1_765_000_001_000,
      white: 'river_knight',
      black: 'delta_bishop',
      result: '1-0'
    }
  ];
  const duplicateChesscomGame = {
    url: 'https://www.chess.com/game/live/9100000',
    pgn: chesscom[0].pgn,
    endTime: 1_764_000_000_000,
    white: 'river_knight',
    black: 'rival_0',
    result: '*'
  };
  const newLichessGames = [
    {
      id: 'deltaL1',
      pgn: deltaPgn({
        site: 'Lichess',
        white: 'stone_bishop',
        black: 'delta_knight',
        date: '2026.12.13',
        moves: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O 9. h3 Nb8 10. d4 Nbd7'
      }),
      endTime: 1_765_000_002_000,
      white: 'stone_bishop',
      black: 'delta_knight',
      result: '1-0'
    },
    {
      id: 'deltaL2',
      pgn: deltaPgn({
        site: 'Lichess',
        white: 'stone_bishop',
        black: 'delta_pawn',
        date: '2026.12.12',
        moves: '1. Nf3 d5 2. g3 c5 3. Bg2 Nc6 4. O-O e5 5. d3 Nf6 6. e4 d4 7. a4 Be7 8. Nbd2 O-O 9. Nc4 Qc7 10. Bd2 Bg4'
      }),
      endTime: 1_765_000_003_000,
      white: 'stone_bishop',
      black: 'delta_pawn',
      result: '1-0'
    }
  ];
  const duplicateLichessGame = {
    id: 'lgame0',
    pgn: lichess[0].pgn,
    endTime: 1_764_000_001_000,
    white: 'stone_bishop',
    black: 'rival_l0',
    result: '*'
  };

  const importRequests = [];
  const incrementalCounts = { chesscom: 0, lichess: 0 };
  const importHandler = (route) => {
    const requestUrl = new URL(route.request().url());
    importRequests.push(route.request().url());
    if (requestUrl.pathname === '/api/import/chesscom/river_knight') {
      const incremental = requestUrl.searchParams.has('since');
      if (incremental) incrementalCounts.chesscom += 1;
      const games = incremental && incrementalCounts.chesscom === 1
        ? [...newChesscomGames, duplicateChesscomGame]
        : [duplicateChesscomGame];
      return route.fulfill({
        json: { source: 'chess.com', username: 'river_knight', games, lastArchiveUrl: NEW_ARCHIVE }
      });
    }
    if (requestUrl.pathname === '/api/import/lichess/stone_bishop') {
      const incremental = requestUrl.searchParams.has('since');
      if (incremental) incrementalCounts.lichess += 1;
      const games = incremental && incrementalCounts.lichess === 1
        ? [...newLichessGames, duplicateLichessGame]
        : [duplicateLichessGame];
      return route.fulfill({ json: { source: 'lichess', username: 'stone_bishop', games } });
    }
    return route.fulfill({ json: { source: 'unknown', username: '', games: [] } });
  };

  const context = await prepareContext({ width: 1440, height: 900 }, {
    localStorageSeed: seed,
    importHandler
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (message) => { if (message.type() === 'error' && !isCloudflareRumConsoleNoise(message.text(), page.url())) consoleErrors.push(message.text()); });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto(baseUrl.replace(/\/$/, '') + '/review', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="game-review-home"]');
  await dismissGuide(page);

  // Auto-sync runs on mount. The first incremental round returns 2 new + 1
  // duplicate per account, so exactly 4 games are merged.
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="sync-feedback"]');
    const text = (el?.textContent || '').trim();
    return Boolean(text) && !/^Syncing connected accounts/i.test(text);
  }, null, { timeout: 30_000 });
  const feedback = (await page.locator('[data-testid="sync-feedback"]').innerText()).trim();
  assert.equal(feedback, 'Added 4 new games');

  assert.equal(importRequests.length, 2, `expected one delta request per account, got ${importRequests.join('\n')}`);
  const chessRequest = new URL(importRequests.find((url) => url.includes('/api/import/chesscom/river_knight')));
  const lichessRequest = new URL(importRequests.find((url) => url.includes('/api/import/lichess/stone_bishop')));
  assert.ok(chessRequest && lichessRequest, 'both connected accounts requested');
  assert.equal(chessRequest.searchParams.get('since'), String(CURSOR_SINCE + 1));
  assert.equal(chessRequest.searchParams.get('lastArchiveUrl'), OLD_ARCHIVE);
  assert.equal(chessRequest.searchParams.get('scope'), null);
  assert.equal(lichessRequest.searchParams.get('since'), String(CURSOR_SINCE + 1));
  assert.equal(lichessRequest.searchParams.get('scope'), null);
  assert.ok(!importRequests.some((url) => url.includes('quiet_pawn')), 'disconnected accounts are not synced');

  await page.waitForFunction(() => {
    try {
      const games = JSON.parse(localStorage.getItem('openchesscoach.games') || '[]');
      return games.length === 110
        && games.some((game) => game.externalId === '9900001')
        && games.some((game) => game.externalId === 'deltaL1');
    } catch (_error) {
      return false;
    }
  }, null, { timeout: 10_000 });

  const storedGames = await page.evaluate(() => JSON.parse(localStorage.getItem('openchesscoach.games') || '[]'));
  assert.equal(storedGames.length, 110, '106 seeded + 2 new chesscom + 2 new lichess');
  assert.equal(storedGames.filter((game) => game.provider === 'chesscom').length, 56);
  assert.equal(storedGames.filter((game) => game.provider === 'lichess').length, 54);
  assert.equal(storedGames.filter((game) => game.externalId === '9100000').length, 1, 'duplicate chesscom game ignored');
  assert.equal(storedGames.filter((game) => game.externalId === 'lgame0').length, 1, 'duplicate lichess game ignored');
  assert.ok(storedGames.some((game) => game.externalId === '9900002'));
  assert.ok(storedGames.some((game) => game.externalId === 'deltaL2'));

  const libraryAfterSync = await page.evaluate(() => JSON.parse(localStorage.getItem('openchesscoach.library') || '[]'));
  const savedReview = libraryAfterSync.find((item) => item.id === 7001);
  assert.ok(savedReview, 'existing saved review survives the incremental sync');
  assert.equal(savedReview.sourceKey, chesscom[0].sourceKey);
  assert.equal(savedReview.review.pgn, chesscom[0].pgn);
  assert.equal(savedReview.review.records.length, 1);
  assert.equal(savedReview.review.summaries.w.accuracy, 81);
  assert.equal(savedReview.review.summaries.b.accuracy, 74);
  assert.equal(storedGames.find((game) => game.key === chesscom[0].key)?.sourceKey, chesscom[0].sourceKey);

  const cursorsAfterDelta = await page.evaluate(() => JSON.parse(localStorage.getItem('openchesscoach.syncCursors') || '{}'));
  const nextChessCursor = cursorsAfterDelta['chesscom:river_knight'];
  assert.ok(nextChessCursor, 'chesscom cursor persisted');
  assert.equal(nextChessCursor.lastArchiveUrl, NEW_ARCHIVE);
  assert.equal(nextChessCursor.totalSyncedCount, 56);
  assert.ok(nextChessCursor.lastSyncedAt > CURSOR_SINCE);
  assert.ok(nextChessCursor.gameIds.includes('9900001'));
  assert.ok(nextChessCursor.gameIds.includes('https://www.chess.com/game/live/9900001'));
  const nextLichessCursor = cursorsAfterDelta['lichess:stone_bishop'];
  assert.ok(nextLichessCursor, 'lichess cursor persisted');
  assert.equal(nextLichessCursor.totalSyncedCount, 54);
  assert.ok(nextLichessCursor.lastSyncedAt > CURSOR_SINCE);
  assert.ok(nextLichessCursor.gameIds.includes('deltaL1'));

  // Second manual Sync: still incremental, returns only duplicates.
  await page.waitForFunction(() => !document.querySelector('[data-testid="gr-sync-now"]')?.disabled);
  const beforeSecondSync = importRequests.length;
  await page.click('[data-testid="gr-sync-now"]');
  await page.waitForFunction(
    () => (document.querySelector('[data-testid="sync-feedback"]')?.textContent || '').includes('Already up to date'),
    null,
    { timeout: 15_000 }
  );
  await page.waitForFunction(() => !document.querySelector('[data-testid="gr-sync-now"]')?.disabled);
  assert.equal((await page.locator('[data-testid="sync-feedback"]').innerText()).trim(), 'Already up to date');
  assert.match((await page.locator('.gr-games-count').innerText()).trim(), /^110 games/);

  const secondRequests = importRequests.slice(beforeSecondSync);
  assert.equal(secondRequests.length, 2, `second sync should request each account once, got ${secondRequests.join('\n')}`);
  const secondChessRequest = new URL(secondRequests.find((url) => url.includes('/api/import/chesscom/river_knight')));
  const secondLichessRequest = new URL(secondRequests.find((url) => url.includes('/api/import/lichess/stone_bishop')));
  assert.ok(Number(secondChessRequest.searchParams.get('since')) > CURSOR_SINCE, 'since advances past the previous cursor');
  assert.equal(secondChessRequest.searchParams.get('lastArchiveUrl'), NEW_ARCHIVE);
  assert.ok(Number(secondLichessRequest.searchParams.get('since')) > CURSOR_SINCE);
  assert.equal(secondLichessRequest.searchParams.get('scope'), null);

  // Explicit Full resync drops the incremental cursor parameters.
  await page.waitForFunction(() => !document.querySelector('[data-testid="gr-full-resync"]')?.disabled);
  const beforeFull = importRequests.length;
  const fullChessResponse = page.waitForResponse((response) => {
    const url = response.url();
    return url.includes('/api/import/chesscom/river_knight') && !url.includes('since=');
  }, { timeout: 15_000 });
  const fullLichessResponse = page.waitForResponse((response) => {
    const url = response.url();
    return url.includes('/api/import/lichess/stone_bishop') && !url.includes('since=');
  }, { timeout: 15_000 });
  await page.click('[data-testid="gr-full-resync"]');
  await Promise.all([fullChessResponse, fullLichessResponse]);
  await page.waitForFunction(() => {
    const button = document.querySelector('[data-testid="gr-full-resync"]');
    const feedbackEl = document.querySelector('[data-testid="sync-feedback"]');
    return button && !button.disabled && (feedbackEl?.textContent || '').includes('Already up to date');
  }, null, { timeout: 15_000 });

  const fullRequests = importRequests.slice(beforeFull);
  assert.equal(fullRequests.length, 2, `full resync should request each account once, got ${fullRequests.join('\n')}`);
  for (const url of fullRequests) {
    const parsed = new URL(url);
    assert.ok(!url.includes('since='), `full resync must not pass since: ${url}`);
    assert.ok(!url.includes('lastArchiveUrl='), `full resync must not pass lastArchiveUrl: ${url}`);
    assert.equal(parsed.searchParams.get('scope'), 'full', `full resync must request the full archive scope: ${url}`);
  }
  assert.match((await page.locator('.gr-games-count').innerText()).trim(), /^110 games/);
  const storedAfterFull = await page.evaluate(() => JSON.parse(localStorage.getItem('openchesscoach.games') || '[]'));
  assert.equal(storedAfterFull.length, 110, 'full resync does not duplicate stored games');
  const libraryAfterFull = await page.evaluate(() => JSON.parse(localStorage.getItem('openchesscoach.library') || '[]'));
  const reviewAfterFull = libraryAfterFull.find((item) => item.id === 7001);
  assert.ok(reviewAfterFull, 'saved review survives the full resync');
  assert.equal(reviewAfterFull.review.records.length, 1);
  assert.equal(reviewAfterFull.review.summaries.w.accuracy, 81);

  await page.goto(baseUrl.replace(/\/$/, '') + '/library', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="library-page"]');
  await page.waitForSelector('.library-row');
  const reviewedRow = page.locator('.library-row').filter({ hasText: 'river_knight vs rival_0' }).first();
  await reviewedRow.waitFor();
  assert.match(await reviewedRow.innerText(), /81% accuracy/);
  // 109 unreviewed: all 110 synced games minus the one with a saved review.
  // The combined list paginates at 25 per page, so page 1 shows the reviewed
  // row plus the 24 newest unreviewed games.
  assert.equal(await page.locator('[data-testid="library-filter-unreviewed"]').innerText(), 'Unreviewed (109)');
  const gamesRows = page.locator('[data-testid="library-games-section"] .library-row:not([data-testid="library-load-older-row"])');
  assert.equal(await gamesRows.count(), 25, 'page 1 renders 25 combined rows');
  assert.equal(await page.locator('[data-testid="library-unreviewed-game"]').count(), 24, 'page 1 shows 24 unreviewed games after the reviewed row');
  assert.equal(await page.locator('[data-testid="library-page-status"]').innerText(), 'Page 1 of 5');
  assert.equal(await page.locator('[data-testid="library-range"]').innerText(), 'Showing 1\u201325 of 110');

  await page.click('[data-testid="library-filter-unreviewed"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="library-range"]')?.textContent === 'Showing 1\u201325 of 109');
  assert.equal(await page.locator('[data-testid="library-unreviewed-game"]').count(), 25, 'unreviewed tab renders 25 rows on page 1');
  assert.equal(await page.locator('[data-testid="library-page-status"]').innerText(), 'Page 1 of 5');
  assert.equal(await page.locator('[data-testid="library-range"]').innerText(), 'Showing 1\u201325 of 109');

  await page.click('[data-testid="library-page-last"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="library-page-status"]')?.textContent === 'Page 5 of 5');
  assert.equal(await page.locator('[data-testid="library-unreviewed-game"]').count(), 9, 'last page keeps the 9 remaining unreviewed games');

  assert.deepEqual(consoleErrors, [], `console errors:\n${consoleErrors.join('\n')}`);
  assert.deepEqual(pageErrors, [], `page errors:\n${pageErrors.join('\n')}`);
  await context.close();
});

// ---------------------------------------------------------------------------
// 2. Analysis Export PGN -> Send to Game Review -> /review -> /library -> Remove
// ---------------------------------------------------------------------------

test('analysis export PGN, send to game review, library listing, and removal survive reload', async () => {
  const seed = {
    'openchesscoach.games': [],
    'openchesscoach.library': [],
    'openchesscoach.ratingSettings': { accounts: [], primaryId: '', timeControl: 'rapid', statsScope: 'all' },
    'openchesscoach.gameSync': {}
  };
  const context = await prepareContext({ width: 1440, height: 900 }, {
    localStorageSeed: seed,
    clipboard: true
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (message) => { if (message.type() === 'error' && !isCloudflareRumConsoleNoise(message.text(), page.url())) consoleErrors.push(message.text()); });
  page.on('pageerror', (error) => pageErrors.push(error.message));

  const openAnalysis = async () => {
    await page.goto(baseUrl.replace(/\/$/, '') + '/analysis', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('[data-testid="analysis-board-page"]');
    await dismissGuide(page);
    await page.waitForSelector('[data-testid="chessboard"] g[data-piece]');
  };
  const copyPgn = async () => {
    await page.evaluate(() => { window.__occCopiedText = ''; });
    await page.click('[data-testid="ab-export-copy"]');
    await page.waitForFunction(
      () => typeof window.__occCopiedText === 'string' && window.__occCopiedText.length > 0,
      null,
      { timeout: 5000 }
    );
    return page.evaluate(() => window.__occCopiedText);
  };

  // --- Standard starting position: play 1. e4 e5 and export ---
  await openAnalysis();
  await clickSquare(page, 'e2');
  await clickSquare(page, 'e4');
  await clickSquare(page, 'e7');
  await clickSquare(page, 'e5');
  await page.waitForFunction(() => {
    const items = [...document.querySelectorAll('[data-testid="ab-move-item"]')];
    return items.some((item) => /\be4\b/.test(item.textContent || ''))
      && items.some((item) => /\be5\b/.test(item.textContent || ''));
  });
  assert.equal(await page.locator('[data-testid="ab-send-to-review"]').isDisabled(), false);

  await page.click('[data-testid="ab-export-toggle"]');
  await page.waitForSelector('[data-testid="ab-export-panel"]');
  const standardHint = await page.locator('[data-testid="ab-export-panel"]').innerText();
  assert.ok(!/custom starting FEN/.test(standardHint), 'standard start export hint has no custom FEN note');

  const standardPgn = await copyPgn();
  assert.match(standardPgn, /\[Event "Analysis"\]/);
  assert.match(standardPgn, /\[Site "ChessCrate"\]/);
  assert.match(standardPgn, /\[White "White"\]/);
  assert.match(standardPgn, /\[Black "Black"\]/);
  assert.ok(standardPgn.includes('1. e4 e5 *'), `standard PGN movetext:\n${standardPgn}`);
  assert.ok(!standardPgn.includes('[SetUp'), 'standard start must not include SetUp');

  const standardDownloadPromise = page.waitForEvent('download');
  await page.click('[data-testid="ab-export-download"]');
  const standardDownload = await standardDownloadPromise;
  assert.match(standardDownload.suggestedFilename(), /^chesscrate-analysis-.*\.pgn$/);
  const standardFilePgn = readFileSync(await standardDownload.path(), 'utf8');
  assert.ok(standardFilePgn.includes('[Event "Analysis"]'));
  assert.ok(standardFilePgn.includes('1. e4 e5 *'));
  assert.ok(!standardFilePgn.includes('[SetUp'));

  await page.locator('[data-testid="ab-export-panel"] button', { hasText: /^Close$/ }).click();
  await page.waitForSelector('[data-testid="ab-export-panel"]', { state: 'detached' });

  // Send to Game Review: navigates to /review with the game selected.
  await page.click('[data-testid="ab-send-to-review"]');
  await page.waitForFunction(() => location.pathname === '/review');
  await page.waitForSelector('[data-testid="game-review-home"]');
  await page.waitForFunction(() => {
    const link = document.querySelector('.gr-provider-link.is-static');
    return link && link.textContent.includes('From Analysis board');
  });
  await page.waitForFunction(() => {
    try {
      return JSON.parse(localStorage.getItem('openchesscoach.games') || '[]').some((game) => game.provider === 'analysis');
    } catch (_error) {
      return false;
    }
  });
  const standardAnalysisGame = await page.evaluate(() => JSON.parse(localStorage.getItem('openchesscoach.games') || '[]').find((game) => game.provider === 'analysis'));
  assert.match(standardAnalysisGame.externalId, /^analysis-/);
  assert.equal(standardAnalysisGame.source, 'analysis');
  assert.equal(standardAnalysisGame.importSource, 'analysis');
  assert.equal(standardAnalysisGame.title, 'Analysis board game');
  assert.ok(standardAnalysisGame.playedAt > 0);
  assert.ok(standardAnalysisGame.pgn.includes('1. e4 e5 *'));
  const standardSelection = await page.evaluate((key) => {
    const row = document.getElementById(`game-row-${key}`);
    return {
      selected: row?.getAttribute('aria-selected'),
      providerLink: (document.querySelector('.gr-provider-link.is-static')?.textContent || '').trim(),
      count: (document.querySelector('.gr-games-count')?.textContent || '').trim()
    };
  }, standardAnalysisGame.key);
  assert.equal(standardSelection.selected, 'true', 'the analysis game is selected in the review picker');
  assert.match(standardSelection.providerLink, /From Analysis board · stored on this device/);
  assert.ok(standardSelection.count.startsWith('1 game'), `count=${standardSelection.count}`);

  // Library lists it as an unreviewed game, and Remove + reload persists.
  await page.goto(baseUrl.replace(/\/$/, '') + '/library', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="library-page"]');
  const libraryRows = page.locator('[data-testid="library-unreviewed-game"]').filter({ hasText: 'From Analysis' });
  await libraryRows.first().waitFor();
  assert.equal(await libraryRows.count(), 1);
  const libraryRowText = await libraryRows.first().innerText();
  assert.match(libraryRowText, /White vs Black/);
  assert.match(libraryRowText, /From Analysis/);
  await libraryRows.first().locator('[data-testid="library-remove-game"]').click();
  await libraryRows.first().locator('[data-testid="library-confirm-remove-game"]').click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="library-unreviewed-game"]').length === 0);
  await page.waitForFunction(() => {
    try {
      return JSON.parse(localStorage.getItem('openchesscoach.games') || '[]').length === 0;
    } catch (_error) {
      return false;
    }
  });

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="library-page"]');
  await page.waitForTimeout(250);
  assert.equal(await page.locator('[data-testid="library-unreviewed-game"]').count(), 0, 'removed game stays deleted after reload');
  assert.equal((await page.evaluate(() => JSON.parse(localStorage.getItem('openchesscoach.games') || '[]'))).length, 0);

  // --- Custom FEN start position ---
  const CUSTOM_FEN = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1';
  await openAnalysis();
  await page.click('[data-testid="ab-load-toggle"]');
  await page.waitForSelector('[data-testid="ab-loader-panel"]');
  await page.fill('#ab-fen-pgn-input', CUSTOM_FEN);
  await page.locator('[data-testid="ab-loader-panel"] button[type="submit"]').click();
  await page.waitForFunction((fen) => {
    const board = document.querySelector('[data-testid="chessboard"]');
    return board && (board.getAttribute('data-fen') || '').startsWith(fen);
  }, CUSTOM_FEN, { timeout: 5000 });
  await page.waitForSelector('[data-testid="ab-loader-panel"]', { state: 'detached' });

  await clickSquare(page, 'e2');
  await clickSquare(page, 'e4');
  await page.waitForFunction(
    () => /\be4\b/.test(document.querySelector('[data-testid="ab-move-list"]')?.textContent || ''),
    null,
    { timeout: 5000 }
  );
  assert.equal(await page.locator('[data-testid="ab-send-to-review"]').isDisabled(), false);

  await page.click('[data-testid="ab-export-toggle"]');
  await page.waitForSelector('[data-testid="ab-export-panel"]');
  assert.match(await page.locator('[data-testid="ab-export-panel"]').innerText(), /custom starting FEN/);

  const customPgn = await copyPgn();
  assert.ok(customPgn.includes('[Event "Analysis"]'));
  assert.ok(customPgn.includes('[SetUp "1"]'), `custom PGN needs SetUp:\n${customPgn}`);
  assert.ok(customPgn.includes(`[FEN "${CUSTOM_FEN}"]`), `custom PGN needs FEN:\n${customPgn}`);
  assert.ok(customPgn.includes('1. e4 *'), `custom PGN movetext:\n${customPgn}`);

  const customDownloadPromise = page.waitForEvent('download');
  await page.click('[data-testid="ab-export-download"]');
  const customDownload = await customDownloadPromise;
  const customFilePgn = readFileSync(await customDownload.path(), 'utf8');
  assert.ok(customFilePgn.includes('[SetUp "1"]'));
  assert.ok(customFilePgn.includes(`[FEN "${CUSTOM_FEN}"]`));
  assert.ok(customFilePgn.includes('1. e4 *'));

  await page.locator('[data-testid="ab-export-panel"] button', { hasText: /^Close$/ }).click();
  await page.waitForSelector('[data-testid="ab-export-panel"]', { state: 'detached' });

  await page.click('[data-testid="ab-send-to-review"]');
  await page.waitForFunction(() => location.pathname === '/review');
  await page.waitForSelector('[data-testid="game-review-home"]');
  await page.waitForFunction(() => {
    const link = document.querySelector('.gr-provider-link.is-static');
    return link && link.textContent.includes('From Analysis board');
  });
  await page.waitForFunction(() => {
    try {
      const games = JSON.parse(localStorage.getItem('openchesscoach.games') || '[]');
      return games.length === 1 && games[0]?.provider === 'analysis';
    } catch (_error) {
      return false;
    }
  });
  const customAnalysisGame = await page.evaluate(() => JSON.parse(localStorage.getItem('openchesscoach.games') || '[]')[0]);
  assert.match(customAnalysisGame.externalId, /^analysis-/);
  assert.equal(customAnalysisGame.source, 'analysis');
  assert.equal(customAnalysisGame.importSource, 'analysis');
  assert.ok(customAnalysisGame.pgn.includes('[SetUp "1"]'));
  assert.ok(customAnalysisGame.pgn.includes(`[FEN "${CUSTOM_FEN}"]`));
  assert.ok(customAnalysisGame.pgn.includes('1. e4 *'));
  await page.waitForFunction(
    (key) => document.getElementById(`game-row-${key}`)?.getAttribute('aria-selected') === 'true',
    customAnalysisGame.key,
    { timeout: 5000 }
  );

  // Remove from the /review game picker (summary Remove), then reload.
  assert.equal(await page.locator('[data-testid="gr-summary-remove"]').isVisible(), true);
  await page.click('[data-testid="gr-summary-remove"]');
  await page.click('[data-testid="gr-confirm-remove"]');
  await page.waitForFunction((key) => {
    const gone = !document.getElementById(`game-row-${key}`);
    let empty = false;
    try {
      empty = JSON.parse(localStorage.getItem('openchesscoach.games') || '[]').length === 0;
    } catch (_error) {
      empty = false;
    }
    return gone && empty;
  }, customAnalysisGame.key, { timeout: 10_000 });

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="game-review-home"]');
  await page.waitForTimeout(250);
  assert.equal(await page.locator('.gr-game-row').count(), 0, 'removed game stays gone from /review after reload');
  assert.equal(await page.locator('.gr-provider-link').count(), 0);
  assert.equal((await page.evaluate(() => JSON.parse(localStorage.getItem('openchesscoach.games') || '[]'))).length, 0);

  await page.goto(baseUrl.replace(/\/$/, '') + '/library', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="library-page"]');
  await page.waitForTimeout(200);
  assert.equal(await page.locator('[data-testid="library-unreviewed-game"]').count(), 0, 'removed game is absent from /library');

  assert.deepEqual(consoleErrors, [], `console errors:\n${consoleErrors.join('\n')}`);
  assert.deepEqual(pageErrors, [], `page errors:\n${pageErrors.join('\n')}`);
  await context.close();
});

// ---------------------------------------------------------------------------
// 3. 3-theme x 2-viewport layout, icon, contrast, and geometry gate
// ---------------------------------------------------------------------------

const THEMES = ['forest-club', 'frutiger-aero', 'bauhaus-1925'];
const VIEWPORTS = [
  { width: 1440, height: 900, mobile: false },
  { width: 390, height: 844, mobile: true }
];
const GATE_ROUTES = ['/review', '/library', '/account', '/analysis'];

function themeSeed() {
  const games = seedGames();
  const library = seedLibrary();
  const now = Date.now();
  const syncedAccounts = {};
  for (const account of ACCOUNTS) {
    syncedAccounts[account.id] = { state: 'connected', lastSynced: now, lastResult: 'Already up to date' };
  }
  return {
    'openchesscoach.games': games,
    'openchesscoach.library': library,
    'openchesscoach.ratingSettings': {
      accounts: ACCOUNTS,
      primaryId: ACCOUNTS[0].id,
      timeControl: 'rapid',
      statsScope: 'all'
    },
    // Fresh completion statuses skip the boot auto-sync so the gate stays local.
    'openchesscoach.gameSync': { lastSyncAt: now, accounts: syncedAccounts }
  };
}

test('three themes at desktop and mobile keep icons crisp, layout clean, and boards canonical', async () => {
  const failures = [];
  const seed = themeSeed();

  for (const style of THEMES) {
    for (const viewport of VIEWPORTS) {
      const tag = `${style} ${viewport.width}x${viewport.height}`;
      const context = await prepareContext(viewport, {
        localStorageSeed: seed,
        style
      });
      const page = await context.newPage();
      page.setDefaultTimeout(30_000);
      let consoleErrors = [];
      let pageErrors = [];
      let externalImageRequests = [];
      page.on('console', (message) => { if (message.type() === 'error' && !isCloudflareRumConsoleNoise(message.text(), page.url())) consoleErrors.push(message.text()); });
      page.on('pageerror', (error) => pageErrors.push(error.message));
      page.on('request', (request) => {
        if (request.resourceType() !== 'image') return;
        const url = request.url();
        if (!url.startsWith(baseUrl) && !url.startsWith('data:') && !url.startsWith('blob:')) {
          externalImageRequests.push(url);
        }
      });

      for (const route of GATE_ROUTES) {
        const label = `${tag} ${route}`;
        const fail = (message) => failures.push(`${label}: ${message}`);
        consoleErrors = [];
        pageErrors = [];
        externalImageRequests = [];

        await page.goto(baseUrl.replace(/\/$/, '') + route, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('[data-layout]');
        await page.waitForSelector('[data-testid="analysis-board-page"], [data-testid="library-page"], [data-testid="game-review-home"], [data-testid="account-onboarding"], .account-page, [data-testid="player-account-page"]', { timeout: 15_000 }).catch(() => {});
        await dismissGuide(page);
        await page.waitForTimeout(150);

        const info = await page.evaluate(({ routeName, isMobile }) => {
          const visible = (el) => el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
          const rect = (el) => {
            if (!el) return null;
            const box = el.getBoundingClientRect();
            return {
              top: +box.top.toFixed(1),
              left: +box.left.toFixed(1),
              right: +box.right.toFixed(1),
              bottom: +box.bottom.toFixed(1),
              w: +box.width.toFixed(1),
              h: +box.height.toFixed(1)
            };
          };
          const parseColor = (value) => {
            const match = String(value || '').match(/rgba?\(([^)]+)\)/i);
            if (!match) return null;
            const parts = match[1].split(/[,\s/]+/).filter(Boolean).map(Number);
            if (parts.length < 3 || parts.some((part) => !Number.isFinite(part))) return null;
            return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
          };
          const blend = (top, bottom) => ({
            r: top.r * top.a + bottom.r * (1 - top.a),
            g: top.g * top.a + bottom.g * (1 - top.a),
            b: top.b * top.a + bottom.b * (1 - top.a),
            a: 1
          });
          const effectiveBackground = (el) => {
            let result = { r: 255, g: 255, b: 255, a: 1 };
            const stack = [];
            for (let node = el; node; node = node.parentElement) {
              const parsed = parseColor(getComputedStyle(node).backgroundColor);
              if (parsed && parsed.a > 0) {
                stack.push(parsed);
                if (parsed.a >= 0.999) break;
              }
            }
            for (let index = stack.length - 1; index >= 0; index -= 1) {
              result = blend(stack[index], result);
            }
            return result;
          };
          const luminance = ({ r, g, b }) => {
            const channel = (value) => {
              const normalized = value / 255;
              return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
            };
            return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
          };
          const contrast = (first, second) => {
            const lumA = luminance(first);
            const lumB = luminance(second);
            const light = Math.max(lumA, lumB);
            const dark = Math.min(lumA, lumB);
            return (light + 0.05) / (dark + 0.05);
          };

          const legacyBadges = [];
          for (const el of document.querySelectorAll('span,button,div,b,strong,small,i,em')) {
            if (el.children.length > 0 || !visible(el)) continue;
            const text = (el.textContent || '').trim();
            if (text === 'C' || text === 'L') {
              legacyBadges.push(`${el.tagName.toLowerCase()}.${String(el.className || '')}:${text}`);
            }
          }

          const cards = [...document.querySelectorAll('.occ-bento-card, .occ-card')].filter(visible);
          let nested = 0;
          for (const card of cards) {
            if (card.parentElement?.closest('.occ-bento-card, .occ-card')) nested += 1;
          }
          const boardInCard = [...document.querySelectorAll('.occ-board-frame, .occ-drill-board-frame, .cm-chessboard, .cm-board, .ab-board-host')]
            .filter((el) => el.closest('.occ-bento-card, .occ-card')).length;

          const icons = [...document.querySelectorAll('svg.platform-icon')];
          const iconInfo = icons.map((svg) => {
            const box = svg.getBoundingClientRect();
            const platform = svg.getAttribute('data-platform') || '';
            const role = svg.getAttribute('role') || '';
            const ariaLabel = (svg.getAttribute('aria-label') || '').trim();
            const ariaHidden = svg.getAttribute('aria-hidden') === 'true';
            const hasTitle = Boolean((svg.querySelector('title')?.textContent || '').trim());
            const accessible = (role === 'img' && ariaLabel && hasTitle) || ariaHidden;
            const bg = effectiveBackground(svg);
            let ratio = null;
            let emblemFill = null;
            let emblemOk = true;
            if (platform === 'lichess') {
              const color = parseColor(getComputedStyle(svg).color) || { r: 0, g: 0, b: 0, a: 1 };
              ratio = contrast(blend(color, bg), bg);
            } else if (platform === 'chesscom') {
              const circle = svg.querySelector('circle');
              const fill = parseColor(circle ? getComputedStyle(circle).fill : '') || { r: 0, g: 0, b: 0, a: 1 };
              emblemFill = `${Math.round(fill.r)},${Math.round(fill.g)},${Math.round(fill.b)}`;
              ratio = contrast(blend(fill, bg), bg);
              emblemOk = Math.abs(fill.r - 129) <= 4 && Math.abs(fill.g - 182) <= 4 && Math.abs(fill.b - 76) <= 4;
            }
            return {
              platform,
              visible: visible(svg),
              w: +box.width.toFixed(1),
              h: +box.height.toFixed(1),
              attrW: Number(svg.getAttribute('width')),
              attrH: Number(svg.getAttribute('height')),
              accessible,
              ratio: ratio === null ? null : +ratio.toFixed(2),
              emblemFill,
              emblemOk
            };
          });

          const board = document.querySelector('.cm-chessboard');
          const frame = board?.closest('.occ-board-frame, .gr-board-frame, .occ-drill-board-frame, .ab-board-host, .sp-board-host') || null;
          const boardCs = board ? getComputedStyle(board) : null;
          const frameCs = frame ? getComputedStyle(frame) : null;
          const summaryCol = document.querySelector('.gr-summary-column');
          const summaryCs = summaryCol ? getComputedStyle(summaryCol) : null;

          let toolbarButtons = null;
          if (routeName === '/analysis' && isMobile) {
            toolbarButtons = ['ab-export-toggle', 'ab-send-to-review'].map((id) => {
              const el = document.querySelector(`[data-testid="${id}"]`);
              return { id, visible: visible(el), rect: rect(el) };
            });
          }

          return {
            layout: document.querySelector('[data-layout]')?.getAttribute('data-layout') || null,
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            legacyBadges,
            nested,
            boardInCard,
            iconCount: iconInfo.length,
            iconInfo,
            board: rect(board),
            frame: rect(frame),
            boardRadius: boardCs?.borderRadius ?? null,
            boardOverflow: boardCs?.overflow ?? null,
            frameRadius: frameCs?.borderRadius ?? null,
            frameOverflow: frameCs?.overflow ?? null,
            summaryCol: rect(summaryCol),
            summaryMinH: summaryCs?.minHeight ?? null,
            toolbarButtons
          };
        }, { routeName: route, isMobile: viewport.mobile });

        if (info.overflow > 0) fail(`horizontal overflow ${info.overflow}px`);
        if (info.legacyBadges.length) fail(`legacy C/L platform badges: ${info.legacyBadges.join(', ')}`);
        if (info.nested > 0) fail(`nested cards=${info.nested}`);
        if (info.boardInCard > 0) fail(`board wrapped in card=${info.boardInCard}`);
        if (consoleErrors.length) fail(`console error: ${consoleErrors[0].slice(0, 180)}`);
        if (pageErrors.length) fail(`page error: ${pageErrors[0].slice(0, 180)}`);
        if (externalImageRequests.length) fail(`external image requests: ${externalImageRequests.join(', ')}`);

        if (['/review', '/library', '/account'].includes(route) && info.iconCount === 0) {
          fail('expected at least one bundled platform icon');
        }
        for (const icon of info.iconInfo) {
          if (!icon.visible) {
            fail(`${icon.platform} icon not visible`);
            continue;
          }
          if (icon.w < 13.5 || icon.w > 20.5 || icon.h < 13.5 || icon.h > 20.5) {
            fail(`${icon.platform} icon size ${icon.w}x${icon.h} outside 14-20px`);
          }
          if (icon.attrW < 14 || icon.attrW > 20 || icon.attrH < 14 || icon.attrH > 20) {
            fail(`${icon.platform} icon attrs ${icon.attrW}x${icon.attrH} outside 14-20px`);
          }
          if (!icon.accessible) fail(`${icon.platform} icon lacks aria-label/title or aria-hidden`);
          if (icon.platform === 'lichess' && (icon.ratio === null || icon.ratio < 3)) {
            fail(`lichess knight contrast ${icon.ratio} below 3`);
          }
          if (icon.platform === 'chesscom') {
            if (!icon.emblemOk) fail(`chesscom emblem fill ${icon.emblemFill} is not the green pawn badge`);
            if (icon.ratio === null || icon.ratio < 2) fail(`chesscom emblem contrast ${icon.ratio} below 2`);
          }
        }

        if (route === '/analysis') {
          if (!info.board) {
            fail('analysis board missing');
          } else {
            if (viewport.mobile) {
              const target = 364;
              if (Math.abs(info.board.w - target) > 1.5 || Math.abs(info.board.h - target) > 1.5) {
                fail(`analysis board ${info.board.w}x${info.board.h}, expected ${target}x${target}`);
              }
            } else {
              // Desktop analysis boards scale with the workspace column and
              // viewport height (up to the 860px desktop ceiling) instead of 538px.
              if (Math.abs(info.board.w - info.board.h) > 1.5) {
                fail(`analysis board not square ${info.board.w}x${info.board.h}`);
              }
              if (info.board.w < 500 || info.board.w > 880) {
                fail(`analysis board ${info.board.w}x${info.board.h} outside desktop range 500-880`);
              }
            }
            if (info.boardRadius !== '10px') fail(`analysis board radius=${info.boardRadius}`);
            if (info.boardOverflow !== 'hidden') fail(`analysis board overflow=${info.boardOverflow}`);
            if (info.frameRadius !== '10px') fail(`analysis frame radius=${info.frameRadius}`);
            if (info.frameOverflow !== 'hidden') fail(`analysis frame overflow=${info.frameOverflow}`);
            if (!viewport.mobile && (info.board.top < 0 || info.board.bottom > viewport.height)) {
              fail(`analysis board outside fold: top=${info.board.top} bottom=${info.board.bottom}`);
            }
          }
          if (info.toolbarButtons) {
            for (const button of info.toolbarButtons) {
              if (!button || !button.visible || !button.rect) {
                fail(`mobile toolbar button ${button?.id} not visible`);
                continue;
              }
              if (button.rect.left < -0.5 || button.rect.right > viewport.width + 0.5) {
                fail(`mobile toolbar button ${button.id} outside viewport: ${JSON.stringify(button.rect)}`);
              }
              if (button.rect.w < 44 || button.rect.h < 36) {
                fail(`mobile toolbar button ${button.id} too small: ${button.rect.w}x${button.rect.h}`);
              }
            }
          }
        }

        if (route === '/review' && !viewport.mobile) {
          if (!info.board) {
            fail('review board missing on desktop');
          } else {
            if (Math.abs(info.board.w - 454) > 1.5 || Math.abs(info.board.h - 454) > 1.5) {
              fail(`review board ${info.board.w}x${info.board.h}, expected 454x454`);
            }
            if (info.boardRadius !== '10px') fail(`review board radius=${info.boardRadius}`);
            if (info.boardOverflow !== 'hidden') fail(`review board overflow=${info.boardOverflow}`);
            if (info.frameRadius !== '10px') fail(`review frame radius=${info.frameRadius}`);
            if (info.frameOverflow !== 'hidden') fail(`review frame overflow=${info.frameOverflow}`);
            if (info.summaryCol && info.frame && info.summaryCol.h < info.frame.h - 1) {
              fail(`review rail height ${info.summaryCol.h} < frame ${info.frame.h}`);
            }
          }
        }
      }
      await context.close();
    }
  }

  assert.deepEqual(failures, [], `Theme/chrome gate failures:\n${failures.join('\n')}`);
});
