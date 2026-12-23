#!/usr/bin/env node
/**
 * Chess.com PubAPI + Stockfish calibration pipeline for the Chess DNA Elo
 * benchmarks (`apps/web/src/data/elo-benchmarks.json`).
 *
 * Stages:
 *   A. Collect real rated rapid/blitz Chess.com games through the public API
 *      (serial requests, backoff on 429/5xx) into balanced Elo brackets.
 *   B. Review each game with ChessCrate's exact client review pipeline
 *      (`reviewGameInClient`, depth 14, classifier profile `chesscom`,
 *      Stockfish 19 Lite WASM) inside Node worker_threads, writing one
 *      summary line per player-side to a resumable JSONL checkpoint.
 *   C. Aggregate per-bracket distributions and write the compact benchmark
 *      JSON consumed by `apps/web/src/state/dna-elo.js`.
 *
 * Raw PGNs and checkpoints live only in `os.tmpdir()/chesscrate-calibration/`.
 *
 * Flags: --per-bracket <N> --concurrency <C> --time-classes rapid,blitz
 *        --resume --aggregate-only
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import https from 'node:https';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const WEB_SRC = path.join(REPO_ROOT, 'apps', 'web', 'src');
const DATA_DIR = path.join(process.env.CHESSCRATE_CALIBRATION_DIR || path.join(os.tmpdir(), 'chesscrate-calibration'));
const OUT_PATH = path.join(WEB_SRC, 'data', 'elo-benchmarks.json');

const USER_AGENT = 'ChessCrate-Calibration/1.0 (https://github.com/1qrobo1/ChessCrate)';
const PUBAPI = 'https://api.chess.com/pub';
const DEPTH = 14;
const SF_BIN = path.join(REPO_ROOT, 'node_modules', 'stockfish', 'bin', 'stockfish-19-lite-single.js');
const SF_VERSION = (() => {
  try { return require('stockfish/package.json').version; } catch { return '19'; }
})();

const BRACKETS = Object.freeze([
  { key: '400', min: 400, max: 599, label: '400-599' },
  { key: '600', min: 600, max: 799, label: '600-799' },
  { key: '800', min: 800, max: 999, label: '800-999' },
  { key: '1000', min: 1000, max: 1199, label: '1000-1199' },
  { key: '1200', min: 1200, max: 1399, label: '1200-1399' },
  { key: '1400', min: 1400, max: 1599, label: '1400-1599' },
  { key: '1600', min: 1600, max: 1799, label: '1600-1799' },
  { key: '1800', min: 1800, max: 1999, label: '1800-1999' },
  { key: '2000', min: 2000, max: 2199, label: '2000-2199' },
  { key: '2200', min: 2200, max: 2399, label: '2200-2399' },
  { key: '2400', min: 2400, max: 3600, label: '2400+' }
]);
const BRACKET_BY_KEY = new Map(BRACKETS.map((b) => [b.key, b]));

export const METRICS = Object.freeze([
  { key: 'accuracy', label: 'Accuracy', unit: '%', direction: 'higher', digits: 2 },
  { key: 'acpl', label: 'Average centipawn loss', unit: 'cp', direction: 'lower', digits: 2 },
  { key: 'blundersPerGame', label: 'Blunders per game', unit: '/game', direction: 'lower', digits: 3 },
  { key: 'mistakesPerGame', label: 'Mistakes per game', unit: '/game', direction: 'lower', digits: 3 },
  { key: 'inaccuraciesPerGame', label: 'Inaccuracies per game', unit: '/game', direction: 'lower', digits: 3 },
  { key: 'missesPerGame', label: 'Misses per game', unit: '/game', direction: 'lower', digits: 3 },
  { key: 'blunderRatePerMove', label: 'Blunder rate per non-book move', unit: '/move', direction: 'lower', digits: 4 },
  { key: 'openingScore', label: 'Openings score', unit: '/100', direction: 'higher', digits: 2, dna: true },
  { key: 'blundersScore', label: 'Blunders score', unit: '/100', direction: 'higher', digits: 2, dna: true },
  { key: 'tacticsScore', label: 'Tactics score', unit: '/100', direction: 'higher', digits: 2, dna: true },
  { key: 'conversionScore', label: 'Conversion score', unit: '/100', direction: 'higher', digits: 2, dna: true },
  { key: 'clockScore', label: 'Clock score', unit: '/100', direction: 'higher', digits: 2, dna: true },
  { key: 'endgameScore', label: 'Endgame conversion score', unit: '/100', direction: 'higher', digits: 2, dna: true },
  { key: 'overallScore', label: 'Overall DNA score', unit: '/100', direction: 'higher', digits: 2, dna: true }
]);

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

export function bracketForRating(rating) {
  const value = Number(rating);
  if (!Number.isFinite(value) || value < 400) return null;
  for (const bracket of BRACKETS) {
    if (value >= bracket.min && value <= bracket.max) return bracket;
  }
  return null;
}

function finiteOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function roundTo(value, digits) {
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseArgs(argv) {
  const opts = {
    perBracket: 60,
    concurrency: Math.max(1, Math.min(15, (os.cpus()?.length || 2) - 1)),
    timeClasses: ['rapid', 'blitz'],
    resume: false,
    aggregateOnly: false,
    collectOnly: false,
    analyzeOnly: false,
    maxRequests: 2500
  };
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === '--per-bracket') { opts.perBracket = Math.max(2, Number(next) || 60); i += 1; }
    else if (arg === '--concurrency') { opts.concurrency = Math.max(1, Math.min(32, Number(next) || 1)); i += 1; }
    else if (arg === '--time-classes') {
      opts.timeClasses = String(next || 'rapid,blitz').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      i += 1;
    } else if (arg === '--resume') { opts.resume = true; }
    else if (arg === '--aggregate-only') { opts.aggregateOnly = true; }
    else if (arg === '--collect-only') { opts.collectOnly = true; }
    else if (arg === '--analyze-only') { opts.analyzeOnly = true; opts.resume = true; }
    else if (arg === '--max-requests') { opts.maxRequests = Math.max(1, Number(next) || 1500); i += 1; }
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/calibrate-elo-baselines.mjs [--per-bracket N] [--concurrency C] [--time-classes rapid,blitz] [--resume] [--aggregate-only]');
      process.exit(0);
    }
  }
  return opts;
}

// ---------------------------------------------------------------------------
// Stage A: Chess.com PubAPI collection (serial, backoff)
// ---------------------------------------------------------------------------

function makeRng(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(list, seed) {
  const rng = makeRng(seed);
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function httpGetText(url, { retries = 6, timeoutMs = 30_000, redirects = 4 } = {}) {
  return new Promise((resolve, reject) => {
    let attempt = 0;
    const run = (target, redirectsLeft) => {
      const req = https.get(target, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
        timeout: timeoutMs
      }, (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const status = res.statusCode || 0;
          const body = Buffer.concat(chunks).toString('utf8');
          if ([301, 302, 303, 307, 308].includes(status) && res.headers?.location) {
            if (redirectsLeft <= 0) { reject(new Error(`Too many redirects for ${url}`)); return; }
            let nextUrl;
            try { nextUrl = new URL(res.headers.location, target).toString(); } catch { reject(new Error(`Bad redirect for ${url}`)); return; }
            if (!nextUrl.startsWith(`${PUBAPI}/`)) { reject(new Error(`Refusing redirect outside PubAPI: ${nextUrl}`)); return; }
            run(nextUrl, redirectsLeft - 1);
            return;
          }
          if (status === 404) { resolve(null); return; }
          if (status === 429 || status >= 500) {
            if (attempt >= retries) { reject(new Error(`HTTP ${status} for ${target}`)); return; }
            const retryAfter = Number(res.headers?.['retry-after']);
            const wait = Number.isFinite(retryAfter) && retryAfter > 0
              ? retryAfter * 1000
              : Math.min(30_000, 800 * 2 ** attempt) + Math.floor(Math.random() * 300);
            attempt += 1;
            setTimeout(() => run(target, redirectsLeft), wait);
            return;
          }
          if (status < 200 || status >= 300) { reject(new Error(`HTTP ${status} for ${target}`)); return; }
          resolve(body);
        });
      });
      req.on('timeout', () => { req.destroy(new Error('timeout')); });
      req.on('error', (error) => {
        if (attempt >= retries) { reject(error); return; }
        attempt += 1;
        setTimeout(() => run(target, redirectsLeft), Math.min(30_000, 800 * 2 ** attempt));
      });
    };
    run(url, redirects);
  });
}

async function fetchJson(url) {
  const text = await httpGetText(url);
  if (text === null) return null;
  return JSON.parse(text);
}

function currentMonths() {
  const now = new Date();
  const months = [];
  for (let offset = 0; offset < 2; offset += 1) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1));
    months.push(`${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  return months;
}

function countSanPlies(pgn) {
  const body = String(pgn || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\([^()]*\)/g, ' ')
    .replace(/\$\d+/g, ' ');
  let count = 0;
  for (const token of body.split(/\s+/)) {
    if (!token) continue;
    if (/^\d+\.+$/.test(token) || token === '...' || token === '1-0' || token === '0-1' || token === '1/2-1/2' || token === '*') continue;
    if (/^[a-hNBRQKO][a-h1-8x=+#-]*[+#]?[!?]*$/.test(token)) count += 1;
  }
  return count;
}

async function loadRosterCache() {
  const cachePath = path.join(DATA_DIR, 'roster-cache.json');
  if (fs.existsSync(cachePath)) {
    try {
      const cached = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
      if (cached && cached.titled && cached.countries) return cached;
    } catch { /* refetch */ }
  }
  const titled = {};
  for (const title of ['GM', 'IM', 'FM']) {
    const data = await fetchJson(`${PUBAPI}/titled/${title}`);
    titled[title] = Array.isArray(data?.players) ? data.players : [];
    console.log(`[collect] titled ${title}: ${titled[title].length} players`);
  }
  const countries = {};
  for (const code of ['US', 'GB', 'CA', 'AU']) {
    const data = await fetchJson(`${PUBAPI}/country/${code}/players`);
    if (Array.isArray(data?.players) && data.players.length) {
      countries[code] = data.players;
      console.log(`[collect] country ${code}: ${data.players.length} players`);
    } else {
      console.log(`[collect] country ${code}: unavailable (skipped)`);
    }
  }
  const cache = { fetchedAt: new Date().toISOString(), titled, countries };
  fs.writeFileSync(cachePath, JSON.stringify(cache));
  return cache;
}

function emptyState(months) {
  return {
    version: 1,
    months,
    brackets: Object.fromEntries(BRACKETS.map((b) => [b.key, { sides: 0 }])),
    playerBracketCounts: {},
    seenGames: {},
    queues: Object.fromEntries([...BRACKETS.map((b) => b.key), 'unknown'].map((key) => [key, []])),
    queued: {},
    processed: {},
    rosterCursor: { titled: { GM: 0, IM: 0, FM: 0 }, countries: { GB: 0, CA: 0, AU: 0 }, titledTurn: 0, countryTurn: 0 },
    requests: 0,
    startedAt: new Date().toISOString()
  };
}

function buildRosterStreams(cache) {
  const stream = { countries: [] };
  stream.byTitle = {
    GM: shuffled(cache.titled.GM || [], 111),
    IM: shuffled(cache.titled.IM || [], 222),
    FM: shuffled(cache.titled.FM || [], 333)
  };
  // Deterministic country mix (GB, CA, AU) using weighted deficit scheduling.
  const mixed = [
    shuffled(cache.countries.GB || [], 404),
    shuffled(cache.countries.CA || [], 505),
    shuffled(cache.countries.AU || [], 606)
  ];
  const total = mixed.reduce((sum, list) => sum + list.length, 0);
  const shares = [0.5, 0.3, 0.2];
  const taken = [0, 0, 0];
  for (let i = 0; i < total; i += 1) {
    let chosen = -1;
    let bestDeficit = -Infinity;
    for (let c = 0; c < mixed.length; c += 1) {
      if (taken[c] >= mixed[c].length || !shares[c]) continue;
      const deficit = shares[c] * (i + 1) - taken[c];
      if (deficit > bestDeficit) { bestDeficit = deficit; chosen = c; }
    }
    if (chosen < 0) break;
    stream.countries.push(mixed[chosen][taken[chosen]]);
    taken[chosen] += 1;
  }
  return stream;
}

function remainingByBracket(state, perBracket) {
  const remaining = {};
  for (const bracket of BRACKETS) {
    remaining[bracket.key] = Math.max(0, perBracket - (state.brackets[bracket.key]?.sides || 0));
  }
  return remaining;
}

function enqueueCandidate(state, username, rating) {
  const clean = String(username || '').trim();
  if (!clean) return;
  const key = clean.toLowerCase();
  if (state.processed[key] || state.queued[key]) return;
  const bracket = bracketForRating(rating);
  if (!bracket) return;
  const bucket = state.queues[bracket.key] || (state.queues[bracket.key] = []);
  if (bucket.length >= 600) return;
  bucket.push({ username: clean, rating: Math.round(Number(rating)) });
  state.queued[key] = bracket.key;
}

function pickNextPlayer(state, rosterStream, perBracket) {
  const remaining = remainingByBracket(state, perBracket);
  const ordered = [...BRACKETS].sort((a, b) => remaining[b.key] - remaining[a.key]);
  for (const bracket of ordered) {
    const bucket = state.queues[bracket.key] || [];
    while (bucket.length) {
      const candidate = bucket.shift();
      const key = String(candidate.username || '').toLowerCase();
      if (!key || state.processed[key]) continue;
      delete state.queued[key];
      return { username: candidate.username, bucket: bracket.key };
    }
  }
  // No queued candidates: draw from the roster cache.
  const highRemaining = remaining['2000'] + remaining['2200'] + remaining['2400'];
  const lowRemaining = BRACKETS.reduce((sum, b) => sum + remaining[b.key], 0);
  const tryTitled = () => {
    const cursor = state.rosterCursor.titled;
    const titles = ['GM', 'IM', 'FM'];
    for (let guard = 0; guard < 6; guard += 1) {
      const title = titles[state.rosterCursor.titledTurn % titles.length];
      state.rosterCursor.titledTurn += 1;
      const list = rosterStream.byTitle?.[title] || [];
      while (cursor[title] < list.length) {
        const username = list[cursor[title]];
        cursor[title] += 1;
        if (state.processed[String(username).toLowerCase()]) continue;
        return { username, bucket: 'unknown' };
      }
    }
    return null;
  };
  const tryCountry = () => {
    while (state.rosterCursor.countryTurn < rosterStream.countries.length) {
      const username = rosterStream.countries[state.rosterCursor.countryTurn];
      state.rosterCursor.countryTurn += 1;
      if (state.processed[String(username || '').toLowerCase()]) continue;
      if (username) return { username, bucket: 'unknown' };
    }
    return null;
  };
  if (highRemaining > 0 && highRemaining >= Math.max(1, lowRemaining - highRemaining)) {
    return tryTitled() || tryCountry();
  }
  return tryCountry() || tryTitled();
}

async function fetchPlayerGames(username, months, state) {
  const games = [];
  for (let i = 0; i < months.length; i += 1) {
    const url = `${PUBAPI}/player/${encodeURIComponent(username)}/games/${months[i]}`;
    let data = null;
    try {
      state.requests += 1;
      data = await fetchJson(url);
    } catch (error) {
      console.warn(`[collect] ${username} ${months[i]}: ${error.message}`);
    }
    await sleep(110);
    const list = Array.isArray(data?.games) ? data.games : [];
    games.push(...list);
    if (games.length >= 12) break;
  }
  return games;
}

async function collectGames(opts) {
  const gamesPath = path.join(DATA_DIR, 'games.jsonl');
  const statePath = path.join(DATA_DIR, 'state.json');
  const months = currentMonths();
  let state;
  if (opts.resume && fs.existsSync(statePath)) {
    state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    // Never keep yesteryear's checkpoint stranding; current months may roll over.
    state.months = months;
    console.log(`[collect] resuming: ${state.requests} requests, ${Object.keys(state.seenGames).length} games stored`);
  } else {
    state = emptyState(months);
    for (const file of [gamesPath, path.join(DATA_DIR, 'sides.jsonl')]) {
      if (fs.existsSync(file)) fs.rmSync(file, { force: true });
    }
    fs.writeFileSync(gamesPath, '');
  }
  if (state.requests >= opts.maxRequests) {
    console.log(`[collect] request budget already reached (${state.requests}/${opts.maxRequests})`);
    return state;
  }
  const rosterCache = await loadRosterCache();
  const rosterStream = buildRosterStreams(rosterCache);
  const maxOverflow = Math.ceil(opts.perBracket * 1.15);
  const accepted = { games: 0, thisRun: 0 };
  let emptyStreak = 0;
  const bracketSummary = () => BRACKETS.map((b) => `${b.key}:${state.brackets[b.key].sides}`).join(' ');

  while (state.requests < opts.maxRequests) {
    const remaining = remainingByBracket(state, opts.perBracket);
    const stillNeeded = BRACKETS.some((b) => remaining[b.key] > 0);
    if (!stillNeeded) break;
    const next = pickNextPlayer(state, rosterStream, opts.perBracket);
    if (!next) { console.log('[collect] roster exhausted'); break; }
    const username = next.username;
    const userKey = username.toLowerCase();
    if (state.processed[userKey]) continue;
    state.processed[userKey] = Date.now();
    const acceptedBefore = accepted.thisRun;
    const requestsBefore = state.requests;

    let games;
    try {
      games = await fetchPlayerGames(username, state.months, state);
    } catch (error) {
      console.warn(`[collect] ${username}: ${error.message}`);
      games = [];
    }
    if (!games.length) emptyStreak += 1; else emptyStreak = 0;

    for (const game of games) {
      if (!game || game.rules !== 'chess' || game.rated !== true) continue;
      const timeClass = String(game.time_class || '').toLowerCase();
      if (!opts.timeClasses.includes(timeClass)) continue;
      const white = game.white || {};
      const black = game.black || {};
      const whiteRating = Number(white.rating);
      const blackRating = Number(black.rating);
      if (!Number.isFinite(whiteRating) || !Number.isFinite(blackRating)) continue;
      if (whiteRating < 100 || blackRating < 100 || whiteRating > 3600 || blackRating > 3600) continue;
      if (Math.abs(whiteRating - blackRating) > 125) continue;
      const whiteBracket = bracketForRating(whiteRating);
      const blackBracket = bracketForRating(blackRating);
      if (!whiteBracket || !blackBracket) continue;
      const id = String(game.uuid || game.url || '');
      if (!id || state.seenGames[id]) continue;
      const pgn = String(game.pgn || '');
      if (!pgn || countSanPlies(pgn) < 24) continue;
      const sides = [
        { side: 'w', username: String(white.username || ''), rating: Math.round(whiteRating), bracketKey: whiteBracket.key, otherBracketKey: blackBracket.key },
        { side: 'b', username: String(black.username || ''), rating: Math.round(blackRating), bracketKey: blackBracket.key, otherBracketKey: whiteBracket.key }
      ];
      let allowed = true;
      let hasDeficit = false;
      for (const item of sides) {
        const userKeySide = item.username.toLowerCase();
        const counts = state.playerBracketCounts[userKeySide] || {};
        if ((counts[item.bracketKey] || 0) >= 3) { allowed = false; break; }
        const bracketSides = state.brackets[item.bracketKey]?.sides || 0;
        if (bracketSides >= maxOverflow) { allowed = false; break; }
        if (bracketSides < opts.perBracket) hasDeficit = true;
        else if (bracketSides >= maxOverflow) { allowed = false; break; }
      }
      if (!allowed) continue;
      // Accept if at least one side's bracket still needs sides, or if both are
      // simply below the overflow cap while other work is pending.
      const bothFull = sides.every((item) => (state.brackets[item.bracketKey]?.sides || 0) >= opts.perBracket);
      if (!hasDeficit && bothFull) continue;

      const record = {
        id,
        url: game.url || null,
        uuid: game.uuid || null,
        pgn,
        timeClass,
        timeControl: game.time_control || null,
        endedAt: game.end_time || null,
        white: { username: sides[0].username, rating: sides[0].rating },
        black: { username: sides[1].username, rating: sides[1].rating }
      };
      fs.appendFileSync(gamesPath, `${JSON.stringify(record)}\n`);
      state.seenGames[id] = 1;
      accepted.games += 1;
      accepted.thisRun += 1;
      for (const item of sides) {
        const userKeySide = item.username.toLowerCase();
        if (!state.playerBracketCounts[userKeySide]) state.playerBracketCounts[userKeySide] = {};
        state.playerBracketCounts[userKeySide][item.bracketKey] = (state.playerBracketCounts[userKeySide][item.bracketKey] || 0) + 1;
        state.brackets[item.bracketKey].sides += 1;
      }
    }

    // Discover adjacent brackets from every rapid/blitz game this player played.
    for (const game of games) {
      if (!game || game.rules !== 'chess') continue;
      if (!opts.timeClasses.includes(String(game.time_class || '').toLowerCase())) continue;
      for (const side of [game.white, game.black]) {
        const rating = Number(side?.rating);
        if (!Number.isFinite(rating)) continue;
        enqueueCandidate(state, side?.username, rating);
      }
    }

    if (accepted.thisRun !== acceptedBefore || state.requests - requestsBefore > 0 && state.requests % 10 === 0) {
      fs.writeFileSync(statePath, JSON.stringify(state));
    }
    if (state.requests % 10 === 0 || accepted.thisRun !== acceptedBefore) {
      console.log(`[collect] req=${state.requests} player=${username} games=${accepted.thisRun} | ${bracketSummary()} | queue=${Object.keys(state.queued).length}`);
    }
    if (emptyStreak >= 40 && state.requests > 120) {
      console.log('[collect] 40 inactive players in a row; continuing with remaining roster');
      emptyStreak = 0;
    }
  }
  fs.writeFileSync(statePath, JSON.stringify(state));
  console.log(`[collect] done: requests=${state.requests} games=${accepted.games}`);
  console.log(`[collect] ${bracketSummary()}`);
  return state;
}

// ---------------------------------------------------------------------------
// Stage B: Stockfish 19 WASM review in worker_threads
// ---------------------------------------------------------------------------

function createUciEngine(sfBin) {
  const proc = spawn(process.execPath, [sfBin], { cwd: REPO_ROOT, stdio: ['pipe', 'pipe', 'ignore'] });
  const parseUciInfoLine = workerUci?.parseUciInfoLine;
  const finalizeUciSearch = workerUci?.finalizeUciSearch;
  if (!parseUciInfoLine || !finalizeUciSearch) throw new Error('UCI helpers not loaded before engine start');
  let buffer = '';
  let engineName = 'Stockfish 19 (Node worker)';
  let currentMultiPv = 1;
  let booted = false;
  let bootResolve = null;
  let bootReject = null;
  let active = null;
  let chain = Promise.resolve();

  proc.on('error', (error) => {
    if (bootReject) { bootReject(error); bootResolve = null; bootReject = null; }
    if (active) { const a = active; active = null; a.reject(error); }
  });
  proc.on('exit', (code) => {
    const error = new Error(`Stockfish process exited (${code})`);
    if (bootReject) { bootReject(error); bootResolve = null; bootReject = null; }
    if (active) { const a = active; active = null; a.reject(error); }
  });

  const write = (line) => { try { proc.stdin.write(`${line}\n`); } catch { /* engine gone */ } };

  const handleLine = (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('id name ')) {
      engineName = `${trimmed.slice(8).trim()} (Node worker)`;
      return;
    }
    if (!active && booted === false) {
      if (trimmed === 'uciok') {
        write('setoption name Hash value 32');
        write('setoption name MultiPV value 1');
        write('isready');
        return;
      }
      if (trimmed === 'readyok') {
        booted = true;
        const resolve = bootResolve;
        bootResolve = null;
        bootReject = null;
        resolve?.();
      }
      return;
    }
    const task = active;
    if (!task) return;
    if (task.phase === 'syncing') {
      if (trimmed === 'readyok') {
        task.phase = 'searching';
        write(`position fen ${task.fen}`);
        write(`go depth ${task.depth}`);
      }
      return;
    }
    const parsed = parseUciInfoLine(trimmed);
    if (parsed) {
      const previous = task.linesByPv.get(parsed.multipv);
      if (!previous || parsed.depth >= previous.depth) {
        task.linesByPv.set(parsed.multipv, {
          sideCp: parsed.sideCp,
          mate: parsed.mate,
          depth: parsed.depth,
          bestMoveUci: parsed.bestMoveUci,
          pv: parsed.pv
        });
      }
      if (parsed.multipv === 1) {
        task.sideCp = parsed.sideCp;
        task.mate = parsed.mate;
        task.reachedDepth = parsed.depth;
      }
      return;
    }
    if (trimmed.startsWith('bestmove ')) {
      const bestMoveUci = trimmed.split(/\s+/)[1] || '';
      const done = active;
      active = null;
      clearTimeout(done.timer);
      if (!done.hasEval && (!bestMoveUci || bestMoveUci === '(none)')) {
        done.reject(new Error('Stockfish returned no evaluation.'));
        return;
      }
      const result = finalizeUciSearch({
        fen: done.fen,
        bestMoveUci,
        linesByPv: done.linesByPv,
        fallbackSideCp: done.sideCp,
        fallbackMate: done.mate,
        reachedDepth: done.reachedDepth,
        requestedDepth: done.depth,
        engineName
      });
      result.settings = { threads: 1, hashMb: 32, runtime: 'node-worker' };
      done.resolve(result);
    }
  };

  proc.stdout.on('data', (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) handleLine(line);
  });

  const ready = new Promise((resolve, reject) => {
    bootResolve = resolve;
    bootReject = reject;
    write('uci');
  });

  return {
    ready,
    analyze(fen, depth, multiPv) {
      const clampedMultiPv = Math.max(1, Math.min(3, Number(multiPv) || 1));
      const run = () => new Promise((resolve, reject) => {
        const task = {
          fen,
          depth: Number(depth) || DEPTH,
          multiPv: clampedMultiPv,
          phase: 'searching',
          linesByPv: new Map(),
          hasEval: false,
          sideCp: 0,
          mate: undefined,
          reachedDepth: 0,
          timer: null,
          resolve,
          reject
        };
        task.timer = setTimeout(() => {
          if (active === task) {
            active = null;
            try { proc.kill(); } catch { /* noop */ }
            reject(new Error(`Stockfish search timed out at depth ${task.depth}.`));
          }
        }, 240_000);
        active = task;
        if (currentMultiPv !== clampedMultiPv) {
          currentMultiPv = clampedMultiPv;
          write(`setoption name MultiPV value ${clampedMultiPv}`);
          task.phase = 'syncing';
          write('isready');
        } else {
          write(`position fen ${fen}`);
          write(`go depth ${task.depth}`);
        }
      });
      const result = chain.then(run, run);
      chain = result.then(() => undefined, () => undefined);
      return result;
    },
    close() {
      try { write('quit'); } catch { /* noop */ }
      try { proc.kill(); } catch { /* noop */ }
    }
  };
}

let workerEngine = null;
let workerReviewDeps = null;
let workerUci = null;

async function getWorkerDeps() {
  if (workerReviewDeps) return workerReviewDeps;
  const logic = await import('../apps/web/src/engine/client-engine-logic.js');
  const dna = await import('../apps/web/src/state/dna.js');
  const fallback = await import('../apps/web/src/state/dna-dimension-fallback.js');
  workerUci = {
    parseUciInfoLine: logic.parseUciInfoLine,
    finalizeUciSearch: logic.finalizeUciSearch
  };
  workerReviewDeps = {
    reviewGameInClient: logic.reviewGameInClient,
    parseUciInfoLine: logic.parseUciInfoLine,
    finalizeUciSearch: logic.finalizeUciSearch,
    terminalPositionEvaluation: logic.terminalPositionEvaluation,
    buildDnaReport: dna.buildDnaReport,
    fallbackDimensionScore: fallback.fallbackDimensionScore
  };
  return workerReviewDeps;
}

async function ensureEngine() {
  if (workerEngine) return workerEngine;
  // Load UCI helpers (and the review pipeline module) before spawning Stockfish.
  await getWorkerDeps();
  workerEngine = createUciEngine(workerData.sfBin);
  return workerEngine;
}

async function getEngine() {
  const engine = await ensureEngine();
  await engine.ready;
  return engine;
}

function disposeEngine() {
  if (workerEngine) {
    try { workerEngine.close(); } catch { /* noop */ }
    workerEngine = null;
  }
}

function buildSideRecord(game, review, color, deps) {
  const side = color === 'w' ? game.white : game.black;
  const summary = review.summaries?.[color] || {};
  const counts = summary.counts || {};
  const records = Array.isArray(review.records) ? review.records : [];
  const ownRecords = records.filter((record) => record.color === color);
  const nonBookMoves = ownRecords.filter((record) => record?.classification?.type !== 'book').length;
  const blunders = Number(counts.blunder) || 0;
  const mistakes = Number(counts.mistake) || 0;
  const inaccuracies = Number(counts.inaccuracy) || 0;
  const misses = Number(counts.miss) || 0;
  const item = {
    id: `${game.id}:${color}`,
    sourceKey: game.id,
    username: side.username,
    userColor: color,
    importSource: 'chesscom',
    review
  };
  const report = deps.buildDnaReport([item], { minGames: 1, minMoves: 1 });
  const dimById = new Map((report.dimensions || []).map((dim) => [dim.id, dim]));
  const pillar = (id) => {
    const dim = dimById.get(id);
    if (Number.isFinite(dim?.score)) return dim.score;
    const fallback = deps.fallbackDimensionScore(id, [item]);
    return Number.isFinite(fallback?.score) ? fallback.score : null;
  };
  const openingScore = pillar('opening');
  const blundersScore = pillar('blunders');
  const tacticsScore = pillar('tactics');
  const conversionScore = pillar('conversion');
  const clockScore = pillar('clock');
  const endgameRaw = dimById.get('conversion')?.subMeasures?.[0]?.score;
  const endgameScore = Number.isFinite(endgameRaw) ? endgameRaw : null;
  const pillarValues = [openingScore, blundersScore, tacticsScore, conversionScore, clockScore].filter(Number.isFinite);
  const overallScore = pillarValues.length
    ? roundTo(pillarValues.reduce((sum, value) => sum + value, 0) / pillarValues.length, 2)
    : null;
  const accuracy = finiteOrNull(summary.accuracy);
  const acpl = finiteOrNull(summary.averageCentipawnLoss);
  return {
    gameId: game.id,
    side: color,
    username: side.username,
    rating: side.rating,
    bracket: bracketForRating(side.rating)?.key || null,
    timeClass: game.timeClass,
    accuracy: accuracy === null ? null : roundTo(accuracy, 2),
    acpl: acpl === null ? null : roundTo(acpl, 2),
    blundersPerGame: blunders,
    mistakesPerGame: mistakes,
    inaccuraciesPerGame: inaccuracies,
    missesPerGame: misses,
    blunderRatePerMove: nonBookMoves ? roundTo(blunders / nonBookMoves, 4) : 0,
    nonBookMoves,
    openingScore,
    blundersScore,
    tacticsScore,
    conversionScore,
    clockScore,
    endgameScore,
    overallScore,
    reviewDepth: DEPTH
  };
}

async function analyzeGameInWorker(game) {
  const deps = await getWorkerDeps();
  const engine = await getEngine();
  const analyzeFn = async (fen, depth, _onUpdate, _signal, multiPv) => {
    const terminal = deps.terminalPositionEvaluation(fen, depth);
    if (terminal) return terminal;
    return engine.analyze(fen, depth, multiPv);
  };
  const review = await deps.reviewGameInClient(game.pgn, DEPTH, analyzeFn, {
    concurrency: 1,
    classifierProfile: 'chesscom',
    fastMode: false,
    enableSyzygy: false,
    deferSyzygy: false,
    positionCache: null
  });
  const sides = ['w', 'b'].map((color) => buildSideRecord(game, review, color, deps));
  return sides;
}

async function runWorkerMain() {
  if (!isMainThread) {
    const start = () => {
      parentPort.on('message', async (message) => {
        if (!message || message.type === 'shutdown') {
          disposeEngine();
          process.exit(0);
        }
        if (message.type === 'game') {
          const startedAt = Date.now();
          try {
            const sides = await analyzeGameInWorker(message.game);
            parentPort.postMessage({ type: 'result', gameId: message.game.id, sides, ms: Date.now() - startedAt });
          } catch (error) {
            disposeEngine();
            parentPort.postMessage({ type: 'error', gameId: message.game.id, error: error?.message || String(error), ms: Date.now() - startedAt });
          }
        }
      });
      parentPort.postMessage({ type: 'ready' });
    };
    start();
  }
}

function readJsonLines(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  const out = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch { /* skip torn line */ }
  }
  return out;
}

async function analyzeGames(opts) {
  const gamesPath = path.join(DATA_DIR, 'games.jsonl');
  const sidesPath = path.join(DATA_DIR, 'sides.jsonl');
  const games = readJsonLines(gamesPath);
  if (!games.length) {
    console.log('[analyze] no games collected yet; run collection first');
    return;
  }
  const existingSides = opts.resume ? readJsonLines(sidesPath) : [];
  if (!opts.resume && fs.existsSync(sidesPath)) fs.rmSync(sidesPath, { force: true });
  const sidesByGame = new Map();
  for (const side of existingSides) {
    if (!side?.gameId) continue;
    const entry = sidesByGame.get(side.gameId) || new Set();
    entry.add(side.side);
    sidesByGame.set(side.gameId, entry);
  }
  const doneGames = new Set([...sidesByGame.entries()].filter(([, set]) => set.has('w') && set.has('b')).map(([id]) => id));
  const todo = games.filter((game) => !doneGames.has(game.id));
  console.log(`[analyze] games=${games.length} done=${doneGames.size} todo=${todo.length} workers=${opts.concurrency} depth=${DEPTH}`);
  if (!todo.length) return;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const workers = [];
  const queue = [...todo];
  const failed = new Set();
  let completed = 0;
  let sideCount = existingSides.length;
  let active = 0;
  let stopped = false;
  const startedAt = Date.now();
  const total = todo.length;
  let resolveDone;
  const donePromise = new Promise((resolve) => { resolveDone = resolve; });
  const maybeFinish = () => {
    if (stopped) return;
    if ((queue.length === 0 && active === 0) || completed + failed.size >= total) {
      stopped = true;
      for (const worker of workers) {
        try { worker.postMessage({ type: 'shutdown' }); } catch { /* noop */ }
        setTimeout(() => { try { worker.terminate(); } catch { /* noop */ } }, 500);
      }
      resolveDone();
    }
  };
  const dispatch = (worker) => {
    if (stopped) return;
    while (queue.length) {
      const game = queue.shift();
      if (failed.has(game.id) || doneGames.has(game.id)) continue;
      active += 1;
      worker.current = game;
      worker.postMessage({ type: 'game', game });
      return;
    }
    maybeFinish();
  };
  for (let i = 0; i < Math.min(opts.concurrency, todo.length); i += 1) {
    const worker = new Worker(new URL(import.meta.url), {
      workerData: { role: 'analyze', sfBin: SF_BIN, depth: DEPTH }
    });
    worker.current = null;
    worker.on('message', (message) => {
      if (message?.type === 'ready') { dispatch(worker); return; }
      if (message?.type === 'result') {
        active = Math.max(0, active - 1);
        const gameId = message.gameId;
        try {
          fs.appendFileSync(sidesPath, message.sides.map((side) => `${JSON.stringify(side)}\n`).join(''));
        } catch (error) {
          console.error(`[analyze] failed to persist ${gameId}: ${error.message}`);
        }
        sideCount += message.sides.length;
        completed += 1;
        worker.current = null;
        doneGames.add(gameId);
        if (completed % 5 === 0 || completed === total) {
          const elapsed = (Date.now() - startedAt) / 1000;
          const rate = completed / Math.max(0.1, elapsed);
          const eta = (total - completed - failed.size) / Math.max(0.001, rate);
          console.log(`[analyze] ${completed}/${total} games (${sideCount} sides) in ${elapsed.toFixed(0)}s | ${(elapsed / completed).toFixed(1)}s/game | eta ${eta.toFixed(0)}s | last ${message.ms}ms`);
        }
        dispatch(worker);
        return;
      }
      if (message?.type === 'error') {
        active = Math.max(0, active - 1);
        failed.add(message.gameId);
        const current = worker.current;
        worker.current = null;
        console.warn(`[analyze] game ${message.gameId} failed after ${message.ms}ms: ${message.error}${current ? '' : ''}`);
        completed += 0;
        if (completed + failed.size >= total) maybeFinish();
        else dispatch(worker);
        maybeFinish();
      }
    });
    worker.on('error', (error) => {
      console.warn(`[analyze] worker error: ${error.message}`);
      if (worker.current) {
        failed.add(worker.current.id);
        worker.current = null;
        active = Math.max(0, active - 1);
      }
      if (completed + failed.size >= total) maybeFinish();
    });
    workers.push(worker);
  }
  await donePromise;
  console.log(`[analyze] finished: ${completed} analyzed this run, ${failed.size} failed, ${sideCount} total sides`);
  if (failed.size) console.log(`[analyze] failed game ids: ${[...failed].slice(0, 10).join(', ')}${failed.size > 10 ? '…' : ''}`);
}

// ---------------------------------------------------------------------------
// Stage C: aggregate benchmarks
// ---------------------------------------------------------------------------

function quantile(sorted, p) {
  if (!sorted.length) return null;
  if (sorted.length === 1) return sorted[0];
  const position = (sorted.length - 1) * p;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  const weight = position - lower;
  return sorted[lower] * (1 - weight) + sorted[upper] * weight;
}

function describe(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((sum, value) => sum + value, 0) / n;
  const variance = sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / n;
  return {
    n,
    mean,
    std: Math.sqrt(Math.max(0, variance)),
    p10: quantile(sorted, 0.1),
    p25: quantile(sorted, 0.25),
    median: quantile(sorted, 0.5),
    p75: quantile(sorted, 0.75),
    p90: quantile(sorted, 0.9)
  };
}

export function aggregateBenchmarks(sides, opts = {}) {
  const byBracket = new Map(BRACKETS.map((b) => [b.key, []]));
  for (const side of sides) {
    const bracket = side?.bracket && BRACKET_BY_KEY.has(side.bracket)
      ? side.bracket
      : bracketForRating(side?.rating)?.key;
    if (!bracket) continue;
    byBracket.get(bracket).push(side);
  }
  const brackets = {};
  for (const bracket of BRACKETS) {
    const list = byBracket.get(bracket.key) || [];
    const players = new Set();
    const gameIds = new Set();
    for (const side of list) {
      if (side.username) players.add(String(side.username).toLowerCase());
      if (side.gameId) gameIds.add(side.gameId);
    }
    const entry = {
      label: bracket.label,
      min: bracket.min,
      max: bracket.max,
      n: list.length,
      uniquePlayers: players.size,
      games: gameIds.size
    };
    for (const metric of METRICS) {
      const values = list.map((side) => side[metric.key]).filter((value) => Number.isFinite(value));
      const stats = describe(values);
      if (!stats) continue;
      entry[metric.key] = {
        n: stats.n,
        mean: roundTo(stats.mean, metric.digits),
        std: roundTo(stats.std, metric.digits),
        p10: roundTo(stats.p10, metric.digits),
        p25: roundTo(stats.p25, metric.digits),
        median: roundTo(stats.median, metric.digits),
        p75: roundTo(stats.p75, metric.digits),
        p90: roundTo(stats.p90, metric.digits)
      };
    }
    brackets[bracket.key] = entry;
  }
  const allPlayers = new Set(sides.map((side) => String(side?.username || '').toLowerCase()).filter(Boolean));
  const allGames = new Set(sides.map((side) => side?.gameId).filter(Boolean));
  return {
    meta: {
      source: 'chess.com-pubapi',
      calibratedAt: new Date().toISOString(),
      engineVersion: `Stockfish ${SF_VERSION} Lite WASM`,
      reviewDepth: DEPTH,
      verificationDepth: Math.min(20, DEPTH + 4),
      classifierProfile: 'chesscom',
      timeClasses: opts.timeClasses || ['rapid', 'blitz'],
      totalGames: allGames.size,
      totalPlayerSides: sides.length,
      totalUniquePlayers: allPlayers.size,
      bracketKeys: BRACKETS.map((b) => b.key)
    },
    metrics: Object.fromEntries(METRICS.map((metric) => [metric.key, {
      label: metric.label,
      unit: metric.unit,
      direction: metric.direction,
      ...(metric.dna ? { group: 'dna' } : {})
    }])),
    brackets
  };
}

function writeBenchmarks(sides, opts) {
  const result = aggregateBenchmarks(sides, opts);
  const pretty = `${JSON.stringify(result, null, 2)}\n`;
  const compact = `${JSON.stringify(result)}\n`;
  const out = pretty.length <= 60_000 ? pretty : compact;
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, out);
  console.log(`[aggregate] wrote ${OUT_PATH} (${(out.length / 1024).toFixed(1)} KB, ${result.meta.totalPlayerSides} sides, ${result.meta.totalGames} games, ${result.meta.totalUniquePlayers} players)`);
  const header = 'bracket     n   players  acc%    acpl   blunders/g  mistakes/g  inacc/g';
  console.log(header);
  for (const bracket of BRACKETS) {
    const b = result.brackets[bracket.key];
    const fmt = (value, digits = 1) => (Number.isFinite(value) ? value.toFixed(digits) : '—');
    console.log(`${bracket.key.padEnd(8)} ${String(b.n).padStart(4)}  ${String(b.uniquePlayers).padStart(5)}   ${fmt(b.accuracy?.mean, 2).padStart(6)} ${fmt(b.acpl?.mean, 1).padStart(6)} ${fmt(b.blundersPerGame?.mean, 2).padStart(9)} ${fmt(b.mistakesPerGame?.mean, 2).padStart(10)} ${fmt(b.inaccuraciesPerGame?.mean, 2).padStart(8)}`);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------

async function runMain() {
  const opts = parseArgs(process.argv);
  fs.mkdirSync(DATA_DIR, { recursive: true });
  console.log(`[calibrate] tmp=${DATA_DIR} perBracket=${opts.perBracket} concurrency=${opts.concurrency} timeClasses=${opts.timeClasses.join(',')}${opts.resume ? ' resume' : ''}${opts.aggregateOnly ? ' aggregate-only' : ''}`);
  if (!opts.aggregateOnly) {
    if (!opts.analyzeOnly) await collectGames(opts);
    if (opts.collectOnly) {
      const games = readJsonLines(path.join(DATA_DIR, 'games.jsonl'));
      console.log(`[collect-only] ${games.length} games stored at ${path.join(DATA_DIR, 'games.jsonl')}`);
      return;
    }
    await analyzeGames(opts);
  }
  const sidesPath = path.join(DATA_DIR, 'sides.jsonl');
  const sides = readJsonLines(sidesPath);
  if (!sides.length) {
    console.error('[aggregate] no analyzed sides found; run without --aggregate-only first');
    process.exitCode = 1;
    return;
  }
  const result = writeBenchmarks(sides, opts);
  const underTarget = BRACKETS.filter((b) => (result.brackets[b.key]?.n || 0) < opts.perBracket);
  if (underTarget.length) {
    console.warn(`[aggregate] brackets below --per-bracket ${opts.perBracket}: ${underTarget.map((b) => `${b.key}(${result.brackets[b.key]?.n || 0})`).join(', ')}`);
  }
}

if (isMainThread) {
  runMain().catch((error) => {
    console.error(error);
    process.exit(1);
  });
} else if (workerData?.role === 'analyze') {
  runWorkerMain().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
