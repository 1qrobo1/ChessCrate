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
 * Raw PGNs, resumable checkpoints and raw depth-14 Stockfish traces live only
 * in the cache directory (`%LOCALAPPDATA%/Temp/chesscrate-peer-bench/` on
 * Windows, otherwise `os.tmpdir()/chesscrate-peer-bench/`), never in git.
 *
 * Flags: --band-width 100 --per-bracket 100 --workers C --time-classes rapid
 *        --cache-dir DIR --out FILE --resume --aggregate-only [--rescore]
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
export function defaultCacheDir() {
  const base = process.env.LOCALAPPDATA || os.tmpdir();
  const dir = process.env.CHESSCRATE_PEER_BENCH_DIR
    || path.join(base, 'Temp', 'chesscrate-peer-bench');
  return path.resolve(dir);
}
const DATA_DIR = defaultCacheDir();
const OUT_PATH = path.join(WEB_SRC, 'data', 'elo-benchmarks.json');

const USER_AGENT = 'ChessCrate-PeerBenchmark/2.0 (https://github.com/1qrobo1/ChessCrate)';
const PUBAPI = 'https://api.chess.com/pub';
const DEPTH = 14;
// Forced ("Only Legal Move") plies are excluded from calibration denominators
// and metrics, matching the review pipeline's classification rules.
let calibrationCore = null;
function isForcedCalibrationRecord(record) {
  if (!record) return false;
  const type = record.classification?.type || record.classification?.baseType;
  if (type === 'forced') return true;
  if (record.forcedMoveDerived || record.engineBefore?.forcedMoveDerived || record.classification?.forcedMoveDerived) return true;
  if (!calibrationCore) {
    try { calibrationCore = require(path.join(REPO_ROOT, 'packages', 'chess-core', 'src', 'index.js')); } catch { calibrationCore = null; }
  }
  return Boolean(calibrationCore?.isForcedMove?.(record));
}
const DEFAULT_BAND_WIDTH = 100;
const LADDER_MIN = 400;
const LADDER_MAX = 3600;
const LADDER_TOP_BAND = 2400;
const SF_BIN = path.join(REPO_ROOT, 'node_modules', 'stockfish', 'bin', 'stockfish-19-lite-single.js');
const SF_VERSION = (() => {
  try { return require('stockfish/package.json').version; } catch { return '19'; }
})();

/**
 * Build Elo bands from 400 up to the open-ended 2400+ top band.
 * A 100-point width yields 21 bands: 400-499 ... 2300-2399, 2400+.
 * A 200-point width reproduces the legacy 11 bands.
 */
export function buildBands(bandWidth = DEFAULT_BAND_WIDTH) {
  const width = Number(bandWidth);
  if (!Number.isInteger(width) || width < 50 || width > 500) {
    throw new RangeError(`Invalid band width: ${bandWidth}`);
  }
  const bands = [];
  for (let min = LADDER_MIN; min < LADDER_TOP_BAND; min += width) {
    const max = Math.min(LADDER_TOP_BAND - 1, min + width - 1);
    bands.push({ key: String(min), min, max, label: `${min}-${max}`, width });
  }
  bands.push({ key: String(LADDER_TOP_BAND), min: LADDER_TOP_BAND, max: LADDER_MAX, label: `${LADDER_TOP_BAND}+`, width: null });
  return bands;
}

export const DEFAULT_BANDS = Object.freeze(buildBands(DEFAULT_BAND_WIDTH));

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

export function bracketForRating(rating, bands = DEFAULT_BANDS) {
  const value = Number(rating);
  if (!Number.isFinite(value) || value < LADDER_MIN) return null;
  for (const bracket of bands) {
    if (value >= bracket.min && value <= bracket.max) return bracket;
  }
  return null;
}

function resolveBands(opts = {}) {
  if (Array.isArray(opts.bands)) return opts.bands;
  return buildBands(opts.bandWidth || DEFAULT_BAND_WIDTH);
}

function canonicalGameId(game) {
  if (!game || typeof game !== 'object') return '';
  const url = String(game.url || '').trim();
  const match = url.match(/\/(?:game|live|daily)\/(\d+)(?:[/?#]|$)/i);
  if (match) return `chesscom:${match[1]}`;
  const uuid = String(game.uuid || '').trim().toLowerCase();
  if (uuid) return `uuid:${uuid}`;
  const id = String(game.id || '').trim();
  return id || '';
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

export function parseArgs(argv) {
  const opts = {
    bandWidth: DEFAULT_BAND_WIDTH,
    perBracket: 100,
    concurrency: Math.min(14, Math.max(1, (os.cpus()?.length || 2) - 2)),
    timeClasses: ['rapid'],
    cacheDir: DATA_DIR,
    outPath: OUT_PATH,
    resume: false,
    aggregateOnly: false,
    rescore: false,
    collectOnly: false,
    analyzeOnly: false,
    maxRequests: 20000
  };
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === '--band-width') { opts.bandWidth = Math.max(50, Math.min(500, Number(next) || DEFAULT_BAND_WIDTH)); i += 1; }
    else if (arg === '--per-bracket') { opts.perBracket = Math.max(1, Math.floor(Number(next) || 100)); i += 1; }
    else if (arg === '--workers' || arg === '--concurrency' || arg === '-w') {
      opts.concurrency = Math.max(1, Math.min(32, Math.floor(Number(next) || 1)));
      i += 1;
    } else if (arg === '--time-classes') {
      opts.timeClasses = String(next || 'rapid').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
      i += 1;
    } else if (arg === '--cache-dir') {
      if (next) { opts.cacheDir = path.resolve(next); i += 1; }
    } else if (arg === '--out') {
      if (next) { opts.outPath = path.resolve(next); i += 1; }
    } else if (arg === '--resume') { opts.resume = true; }
    else if (arg === '--aggregate-only') { opts.aggregateOnly = true; }
    else if (arg === '--rescore') { opts.rescore = true; }
    else if (arg === '--collect-only') { opts.collectOnly = true; }
    else if (arg === '--analyze-only') { opts.analyzeOnly = true; opts.resume = true; }
    else if (arg === '--max-requests') { opts.maxRequests = Math.max(1, Math.floor(Number(next) || 20000)); i += 1; }
    else if (arg === '--help' || arg === '-h') {
      console.log('Usage: node scripts/calibrate-elo-baselines.mjs [--band-width 100] [--per-bracket 100] [--workers C] [--time-classes rapid] [--cache-dir DIR] [--out FILE] [--resume] [--aggregate-only [--rescore]]');
      process.exit(0);
    }
  }
  buildBands(opts.bandWidth);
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

async function loadRosterCache(cacheDir = DATA_DIR) {
  const cachePath = path.join(cacheDir, 'roster-cache.json');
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

function emptyState(months, bands, bandWidth) {
  return {
    version: 2,
    bandWidth,
    months,
    brackets: Object.fromEntries(bands.map((b) => [b.key, { games: 0, sides: 0 }])),
    playerBracketCounts: {},
    seenGames: {},
    queues: Object.fromEntries([...bands.map((b) => b.key), 'unknown'].map((key) => [key, []])),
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

function remainingByBracket(state, bands, perBracket) {
  const remaining = {};
  for (const bracket of bands) {
    remaining[bracket.key] = Math.max(0, perBracket - (state.brackets[bracket.key]?.games || 0));
  }
  return remaining;
}

function enqueueCandidate(state, bands, username, rating) {
  const clean = String(username || '').trim();
  if (!clean) return;
  const key = clean.toLowerCase();
  if (state.processed[key] || state.queued[key]) return;
  const bracket = bracketForRating(rating, bands);
  if (!bracket) return;
  const bucket = state.queues[bracket.key] || (state.queues[bracket.key] = []);
  if (bucket.length >= 600) return;
  bucket.push({ username: clean, rating: Math.round(Number(rating)) });
  state.queued[key] = bracket.key;
}

function pickNextPlayer(state, rosterStream, bands, perBracket) {
  const remaining = remainingByBracket(state, bands, perBracket);
  const ordered = [...bands].sort((a, b) => remaining[b.key] - remaining[a.key]);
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
  const highRemaining = bands.filter((b) => b.min >= 2000).reduce((sum, b) => sum + remaining[b.key], 0);
  const lowRemaining = bands.reduce((sum, b) => sum + remaining[b.key], 0);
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

function isRawTraceEntry(entry) {
  return Boolean(
    entry
    && entry.type === 'game'
    && entry.gameId
    && Array.isArray(entry.sides)
    && entry.sides.length >= 2
    && Array.isArray(entry.trace?.analyses)
  );
}

function readRawTraces(filePath) {
  return readJsonLines(filePath).filter(isRawTraceEntry);
}

// Stream valid raw trace entries straight from disk so the rescore path never
// holds the whole (hundreds of MB) trace corpus in memory. Yields one entry at
// a time with byte progress; backpressure comes from the caller's loop.
async function* streamRawTraces(filePath) {
  if (!fs.existsSync(filePath)) return;
  const totalBytes = fs.statSync(filePath).size;
  if (!totalBytes) return;
  const stream = fs.createReadStream(filePath, { encoding: 'utf8', highWaterMark: 256 * 1024 });
  let buffered = '';
  let bytesRead = 0;
  const parseLine = (line) => {
    if (!line.trim()) return null;
    let entry;
    try { entry = JSON.parse(line); } catch { return null; }
    return isRawTraceEntry(entry) ? entry : null;
  };
  try {
    for await (const chunk of stream) {
      bytesRead += Buffer.byteLength(chunk);
      buffered += chunk;
      let newlineIndex;
      while ((newlineIndex = buffered.indexOf('\n')) >= 0) {
        const line = buffered.slice(0, newlineIndex);
        buffered = buffered.slice(newlineIndex + 1);
        const entry = parseLine(line);
        if (entry) yield { entry, bytesRead, totalBytes };
      }
    }
    if (buffered.trim()) {
      const entry = parseLine(buffered);
      if (entry) yield { entry, bytesRead, totalBytes };
    }
  } finally {
    stream.destroy();
  }
}

function rebuildAcceptedCounts(state, games, bands) {
  state.brackets = Object.fromEntries(bands.map((b) => [b.key, { games: 0, sides: 0 }]));
  state.playerBracketCounts = {};
  const validKeys = new Set(bands.map((b) => b.key));
  for (const game of games) {
    const sideBrackets = [game.white?.rating, game.black?.rating]
      .map((rating) => bracketForRating(rating, bands))
      .filter(Boolean);
    const primaryKey = validKeys.has(game.bandKey) ? game.bandKey : sideBrackets[0]?.key;
    if (!primaryKey) continue;
    state.brackets[primaryKey].games += 1;
    for (const bracket of sideBrackets) {
      state.brackets[bracket.key].sides += 1;
    }
    for (const [username, rating] of [[game.white?.username, game.white?.rating], [game.black?.username, game.black?.rating]]) {
      const bracket = bracketForRating(rating, bands);
      const key = String(username || '').trim().toLowerCase();
      if (!bracket || !key) continue;
      if (!state.playerBracketCounts[key]) state.playerBracketCounts[key] = {};
      state.playerBracketCounts[key][bracket.key] = (state.playerBracketCounts[key][bracket.key] || 0) + 1;
    }
  }
}

async function collectGames(opts) {
  const cacheDir = opts.cacheDir;
  const bands = resolveBands(opts);
  const gamesPath = path.join(cacheDir, 'games.jsonl');
  const statePath = path.join(cacheDir, 'state.json');
  const tracesPath = path.join(cacheDir, 'raw-traces.jsonl');
  const months = currentMonths();
  fs.mkdirSync(cacheDir, { recursive: true });
  let state;
  if (opts.resume && fs.existsSync(statePath)) {
    state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    if (state.bandWidth && Number(state.bandWidth) !== Number(opts.bandWidth)) {
      throw new Error(`Cache at ${cacheDir} uses bandWidth=${state.bandWidth}; use a new --cache-dir or omit --resume`);
    }
    // Never keep yesteryear's checkpoint stranding; current months may roll over.
    state.months = months;
    state.bandWidth = opts.bandWidth;
    state.version = 2;
    console.log(`[collect] resuming: ${state.requests} requests, ${Object.keys(state.seenGames || {}).length} games stored`);
  } else {
    state = emptyState(months, bands, opts.bandWidth);
    for (const file of [gamesPath, tracesPath, path.join(cacheDir, 'sides.jsonl')]) {
      if (fs.existsSync(file)) fs.rmSync(file, { force: true });
    }
    fs.writeFileSync(gamesPath, '');
  }
  state.seenGames = state.seenGames || {};
  state.processed = state.processed || {};
  state.queued = state.queued || {};
  state.queues = state.queues || {};
  for (const key of [...bands.map((b) => b.key), 'unknown']) {
    if (!Array.isArray(state.queues[key])) state.queues[key] = [];
  }

  const acceptedById = new Map();
  for (const game of readJsonLines(gamesPath)) {
    if (game?.id && game?.pgn) acceptedById.set(game.id, game);
  }
  const acceptedGames = [...acceptedById.values()];
  const rawTraces = fs.existsSync(tracesPath) ? readRawTraces(tracesPath) : [];
  for (const game of acceptedGames) state.seenGames[game.id] = 1;
  for (const trace of rawTraces) state.seenGames[trace.gameId] = 1;
  rebuildAcceptedCounts(state, acceptedGames, bands);
  if (opts.resume) {
    console.log(`[collect] cache: ${acceptedGames.length} accepted games, ${rawTraces.length} analyzed traces, ${bands.length} bands x ${opts.perBracket}`);
  }
  if (state.requests >= opts.maxRequests) {
    console.log(`[collect] request budget already reached (${state.requests}/${opts.maxRequests})`);
    return state;
  }
  const rosterCache = await loadRosterCache(cacheDir);
  const rosterStream = buildRosterStreams(rosterCache);
  const maxOverflowSides = Math.ceil(opts.perBracket * 2 * 1.25);
  const accepted = { games: 0, thisRun: 0 };
  let emptyStreak = 0;
  const bracketSummary = () => bands
    .map((b) => `${b.key}:${state.brackets[b.key]?.games || 0}/${opts.perBracket}`)
    .join(' ');

  while (state.requests < opts.maxRequests) {
    const remaining = remainingByBracket(state, bands, opts.perBracket);
    const stillNeeded = bands.some((b) => remaining[b.key] > 0);
    if (!stillNeeded) break;
    const next = pickNextPlayer(state, rosterStream, bands, opts.perBracket);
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
      if (whiteRating < 100 || blackRating < 100 || whiteRating > LADDER_MAX || blackRating > LADDER_MAX) continue;
      if (Math.abs(whiteRating - blackRating) > 100) continue;
      const whiteBracket = bracketForRating(whiteRating, bands);
      const blackBracket = bracketForRating(blackRating, bands);
      if (!whiteBracket || !blackBracket) continue;
      const id = canonicalGameId(game);
      if (!id || state.seenGames[id]) continue;
      const pgn = String(game.pgn || '');
      if (!pgn || countSanPlies(pgn) < 16) continue;
      const sides = [
        { side: 'w', username: String(white.username || ''), rating: Math.round(whiteRating), bracketKey: whiteBracket.key, otherBracketKey: blackBracket.key },
        { side: 'b', username: String(black.username || ''), rating: Math.round(blackRating), bracketKey: blackBracket.key, otherBracketKey: whiteBracket.key }
      ];
      let allowed = true;
      for (const item of sides) {
        const userKeySide = item.username.toLowerCase();
        const counts = state.playerBracketCounts[userKeySide] || {};
        if ((counts[item.bracketKey] || 0) >= 3) { allowed = false; break; }
        const bracketSides = state.brackets[item.bracketKey]?.sides || 0;
        if ((state.brackets[item.bracketKey]?.games || 0) >= opts.perBracket && bracketSides >= maxOverflowSides) { allowed = false; break; }
      }
      if (!allowed) continue;

      // Count each accepted game once, toward the straddling band with the
      // largest remaining game deficit. Both sides still feed their own band.
      const deficitBands = [...new Set(sides.map((item) => item.bracketKey))]
        .map((key) => ({ key, remaining: Math.max(0, opts.perBracket - (state.brackets[key]?.games || 0)) }))
        .filter((item) => item.remaining > 0)
        .sort((a, b) => b.remaining - a.remaining || Number(a.key) - Number(b.key));
      if (!deficitBands.length) continue;
      const bandKey = deficitBands[0].key;

      const record = {
        id,
        url: game.url || null,
        uuid: game.uuid || null,
        pgn,
        timeClass,
        timeControl: game.time_control || null,
        endedAt: game.end_time || null,
        bandKey,
        white: { username: sides[0].username, rating: sides[0].rating },
        black: { username: sides[1].username, rating: sides[1].rating }
      };
      fs.appendFileSync(gamesPath, `${JSON.stringify(record)}\n`);
      state.seenGames[id] = 1;
      accepted.games += 1;
      accepted.thisRun += 1;
      state.brackets[bandKey].games += 1;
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
        enqueueCandidate(state, bands, side?.username, rating);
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

function buildSideRecord(game, review, color, deps, bands = DEFAULT_BANDS) {
  const side = color === 'w' ? game.white : game.black;
  const summary = review.summaries?.[color] || {};
  const counts = summary.counts || {};
  const records = Array.isArray(review.records) ? review.records : [];
  const ownRecords = records.filter((record) => record.color === color);
  const nonBookMoves = ownRecords.filter((record) => (
    record?.classification?.type !== 'book' && !isForcedCalibrationRecord(record)
  )).length;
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
    bracket: bracketForRating(side.rating, bands)?.key || null,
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
  const analyses = [];
  const analyzeFn = async (fen, depth, _onUpdate, _signal, multiPv) => {
    const terminal = deps.terminalPositionEvaluation(fen, depth);
    if (terminal) return terminal;
    const searchDepth = Number(depth) || DEPTH;
    const clampedMultiPv = Math.max(1, Math.min(3, Number(multiPv) || 1));
    const result = await engine.analyze(fen, searchDepth, clampedMultiPv);
    analyses.push({ fen, depth: searchDepth, multiPv: clampedMultiPv, result });
    return result;
  };
  const review = await deps.reviewGameInClient(game.pgn, DEPTH, analyzeFn, {
    concurrency: 1,
    classifierProfile: 'chesscom',
    fastMode: false,
    enableSyzygy: false,
    deferSyzygy: false,
    positionCache: null
  });
  const bands = buildBands(workerData?.bandWidth || DEFAULT_BAND_WIDTH);
  const sides = ['w', 'b'].map((color) => buildSideRecord(game, review, color, deps, bands));
  return { sides, analyses };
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
            const { sides, analyses } = await analyzeGameInWorker(message.game);
            parentPort.postMessage({
              type: 'result',
              gameId: message.game.id,
              bandKey: message.game.bandKey || null,
              sides,
              analyses,
              ms: Date.now() - startedAt
            });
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

// Rescore-only worker: replays cached Stockfish analyses through the live
// review pipeline. It never spawns Stockfish; a missing trace analysis throws
// from `rescoreTraceEntry` and fails the run.
async function runRescoreWorkerMain() {
  const deps = await getWorkerDeps();
  const bands = resolveBands({ bandWidth: workerData?.bandWidth || DEFAULT_BAND_WIDTH });
  parentPort.on('message', async (message) => {
    if (!message || message.type === 'shutdown') {
      process.exit(0);
    }
    if (message.type !== 'rescore') return;
    try {
      const sides = await rescoreTraceEntry(message.entry, deps, bands);
      parentPort.postMessage({ type: 'rescore-result', id: message.id, sides });
    } catch (error) {
      parentPort.postMessage({
        type: 'rescore-error',
        id: message.id,
        gameId: message.entry?.gameId || message.entry?.game?.id || null,
        error: error?.message || String(error)
      });
    }
  });
  parentPort.postMessage({ type: 'ready' });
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

function appendJsonLine(filePath, value) {
  let prefix = '';
  if (fs.existsSync(filePath)) {
    const size = fs.statSync(filePath).size;
    if (size > 0) {
      const fd = fs.openSync(filePath, 'r');
      const last = Buffer.alloc(1);
      try {
        fs.readSync(fd, last, 0, 1, size - 1);
        if (last[0] !== 0x0a) prefix = '\n';
      } finally {
        fs.closeSync(fd);
      }
    }
  }
  fs.appendFileSync(filePath, `${prefix}${JSON.stringify(value)}\n`);
}

function reviewOptions() {
  return {
    concurrency: 1,
    classifierProfile: 'chesscom',
    fastMode: false,
    enableSyzygy: false,
    deferSyzygy: false,
    positionCache: null
  };
}

function buildTraceEntry(game, message) {
  return {
    version: 1,
    type: 'game',
    gameId: game.id,
    bandKey: game.bandKey || message.bandKey || null,
    game: {
      id: game.id,
      pgn: game.pgn,
      url: game.url || null,
      uuid: game.uuid || null,
      timeClass: game.timeClass || null,
      timeControl: game.timeControl || null,
      endedAt: game.endedAt || null,
      bandKey: game.bandKey || null,
      white: game.white || null,
      black: game.black || null
    },
    sides: message.sides,
    trace: {
      depth: DEPTH,
      classifierProfile: 'chesscom',
      engineVersion: `Stockfish ${SF_VERSION} Lite WASM`,
      analyses: message.analyses || []
    },
    analyzedAt: new Date().toISOString(),
    ms: message.ms || 0
  };
}

async function analyzeGames(opts) {
  const cacheDir = opts.cacheDir;
  const bands = resolveBands(opts);
  const gamesPath = path.join(cacheDir, 'games.jsonl');
  const tracesPath = path.join(cacheDir, 'raw-traces.jsonl');
  const gamesById = new Map();
  for (const game of readJsonLines(gamesPath)) {
    if (game?.id && game?.pgn) gamesById.set(game.id, game);
  }
  const games = [...gamesById.values()];
  if (!games.length) {
    console.log('[analyze] no games collected yet; run collection first');
    return;
  }
  if (!opts.resume && fs.existsSync(tracesPath)) fs.rmSync(tracesPath, { force: true });
  const existingTraces = opts.resume ? readRawTraces(tracesPath) : [];
  const doneGames = new Set(existingTraces.map((entry) => entry.gameId));
  const todo = games.filter((game) => !doneGames.has(game.id));
  const analyzedByBand = new Map(bands.map((b) => [b.key, 0]));
  for (const entry of existingTraces) {
    const key = entry.bandKey || entry.game?.bandKey;
    if (analyzedByBand.has(key)) analyzedByBand.set(key, analyzedByBand.get(key) + 1);
  }
  console.log(`[analyze] bands=${bands.length} games=${games.length} done=${doneGames.size} todo=${todo.length} workers=${opts.concurrency} depth=${DEPTH} cache=${cacheDir}`);
  if (!todo.length) return;

  fs.mkdirSync(cacheDir, { recursive: true });
  const workers = [];
  const queue = [...todo];
  const failed = new Set();
  let completed = 0;
  let sideCount = existingTraces.reduce((sum, entry) => sum + (entry.sides?.length || 0), 0);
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
      workerData: { role: 'analyze', sfBin: SF_BIN, depth: DEPTH, bandWidth: opts.bandWidth }
    });
    worker.current = null;
    worker.on('message', (message) => {
      if (message?.type === 'ready') { dispatch(worker); return; }
      if (message?.type === 'result') {
        active = Math.max(0, active - 1);
        const gameId = message.gameId;
        const current = worker.current || { id: gameId, bandKey: message.bandKey || null };
        const traceEntry = buildTraceEntry(current, message);
        try {
          appendJsonLine(tracesPath, traceEntry);
        } catch (error) {
          console.error(`[analyze] failed to persist trace for ${gameId}: ${error.message}`);
        }
        sideCount += message.sides.length;
        completed += 1;
        worker.current = null;
        doneGames.add(gameId);
        const band = bands.find((b) => b.key === traceEntry.bandKey);
        if (band) analyzedByBand.set(band.key, (analyzedByBand.get(band.key) || 0) + 1);
        const elapsed = (Date.now() - startedAt) / 1000;
        const rate = completed / Math.max(0.1, elapsed);
        const eta = Math.max(0, total - completed - failed.size) / Math.max(0.001, rate);
        const bandText = band ? `band ${band.label}: ${analyzedByBand.get(band.key)}/${opts.perBracket}` : 'band ?';
        const remainingBands = bands.filter((b) => (analyzedByBand.get(b.key) || 0) < opts.perBracket).length;
        console.log(`[analyze] ${bandText} | ${completed}/${total} run (${sideCount} sides) | ${(elapsed / Math.max(1, completed)).toFixed(1)}s/game | eta ${eta.toFixed(0)}s | under-target bands ${remainingBands} | last ${message.ms}ms`);
        dispatch(worker);
        return;
      }
      if (message?.type === 'error') {
        active = Math.max(0, active - 1);
        failed.add(message.gameId);
        const current = worker.current;
        worker.current = null;
        console.warn(`[analyze] game ${message.gameId} failed after ${message.ms}ms: ${message.error}${current ? '' : ''}`);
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

// Re-run the review classifier from a cached raw Stockfish trace without
// starting Stockfish. Useful after classifier changes: reuses every stored
// depth/multiPV search result keyed by FEN and returns the new side metrics.
export async function rescoreTraceEntry(entry, deps, bands) {
  const exact = new Map();
  const byFenDepth = new Map();
  const byFen = new Map();
  for (const analysis of entry?.trace?.analyses || []) {
    if (!analysis?.fen || !analysis?.result) continue;
    const fenKey = String(analysis.fen);
    const depth = Number(analysis.depth) || DEPTH;
    const multiPv = Math.max(1, Math.min(3, Number(analysis.multiPv) || 1));
    exact.set(`${fenKey}|${depth}|${multiPv}`, analysis.result);
    const fenDepthKey = `${fenKey}|${depth}`;
    if (!byFenDepth.has(fenDepthKey)) byFenDepth.set(fenDepthKey, analysis.result);
    if (!byFen.has(fenKey)) byFen.set(fenKey, analysis.result);
  }
  const analyzeFn = async (fen, depth, _onUpdate, _signal, multiPv) => {
    const fenKey = String(fen);
    const searchDepth = Number(depth) || DEPTH;
    const clampedMultiPv = Math.max(1, Math.min(3, Number(multiPv) || 1));
    const stored = exact.get(`${fenKey}|${searchDepth}|${clampedMultiPv}`)
      || byFenDepth.get(`${fenKey}|${searchDepth}`)
      || byFen.get(fenKey);
    if (!stored) throw new Error(`Cached trace is missing analysis for ${fenKey} at depth ${searchDepth} (multiPv ${clampedMultiPv})`);
    return stored;
  };
  const review = await deps.reviewGameInClient(entry.game.pgn, DEPTH, analyzeFn, reviewOptions());
  return ['w', 'b'].map((color) => buildSideRecord(entry.game, review, color, deps, bands));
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
  const bands = resolveBands(opts);
  const validKeys = new Set(bands.map((b) => b.key));
  const byBracket = new Map(bands.map((b) => [b.key, []]));
  for (const side of sides) {
    const bracket = side?.bracket && validKeys.has(side.bracket)
      ? side.bracket
      : bracketForRating(side?.rating, bands)?.key;
    if (!bracket) continue;
    byBracket.get(bracket).push(side);
  }
  const brackets = {};
  for (const bracket of bands) {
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
      bandWidth: Number(opts.bandWidth) || DEFAULT_BAND_WIDTH,
      timeClasses: opts.timeClasses || ['rapid'],
      totalGames: allGames.size,
      totalPlayerSides: sides.length,
      totalUniquePlayers: allPlayers.size,
      bracketKeys: bands.map((b) => b.key)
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
  const bands = resolveBands(opts);
  const result = aggregateBenchmarks(sides, opts);
  const pretty = `${JSON.stringify(result, null, 2)}\n`;
  const compact = `${JSON.stringify(result)}\n`;
  const out = pretty.length <= 60_000 ? pretty : compact;
  const outPath = opts.outPath || OUT_PATH;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, out);
  console.log(`[aggregate] wrote ${outPath} (${(out.length / 1024).toFixed(1)} KB, ${bands.length} bands, ${result.meta.totalPlayerSides} sides, ${result.meta.totalGames} games, ${result.meta.totalUniquePlayers} players)`);
  const header = 'bracket     n   players  games  acc%    acpl   blunders/g  mistakes/g  inacc/g';
  console.log(header);
  for (const bracket of bands) {
    const b = result.brackets[bracket.key];
    const fmt = (value, digits = 1) => (Number.isFinite(value) ? value.toFixed(digits) : '—');
    console.log(`${bracket.label.padEnd(10)} ${String(b.n).padStart(4)}  ${String(b.uniquePlayers).padStart(5)}  ${String(b.games).padStart(5)}  ${fmt(b.accuracy?.mean, 2).padStart(6)} ${fmt(b.acpl?.mean, 1).padStart(6)} ${fmt(b.blundersPerGame?.mean, 2).padStart(9)} ${fmt(b.mistakesPerGame?.mean, 2).padStart(10)} ${fmt(b.inaccuraciesPerGame?.mean, 2).padStart(8)}`);
  }
  return result;
}

function createRescoreWorkerPool(workerCount, bandWidth) {
  const workers = [];
  const idle = [];
  const waiters = [];
  const readyPromises = [];
  let closing = false;
  let failed = null;

  const fail = (error) => {
    if (failed) return;
    failed = error;
    while (waiters.length) waiters.shift().reject(error);
    for (const worker of workers) {
      const task = worker.current;
      worker.current = null;
      if (task) task.reject(error);
      try { worker.postMessage({ type: 'shutdown' }); } catch { /* noop */ }
      setTimeout(() => { try { worker.terminate(); } catch { /* noop */ } }, 250).unref?.();
    }
  };
  const release = (worker) => {
    if (failed || closing) return;
    const waiter = waiters.shift();
    if (waiter) waiter.resolve(worker);
    else idle.push(worker);
  };

  for (let i = 0; i < workerCount; i += 1) {
    const worker = new Worker(new URL(import.meta.url), {
      workerData: { role: 'rescore', bandWidth }
    });
    worker.current = null;
    workers.push(worker);
    let readyResolve;
    let readyReject;
    readyPromises.push(new Promise((resolve, reject) => {
      readyResolve = resolve;
      readyReject = reject;
    }));
    worker.on('message', (message) => {
      if (!message) return;
      if (message.type === 'ready') {
        readyResolve();
        release(worker);
        return;
      }
      if (message.type === 'rescore-result' || message.type === 'rescore-error') {
        const task = worker.current;
        worker.current = null;
        if (!task) return;
        if (message.type === 'rescore-result') {
          task.resolve(message.sides || []);
        } else {
          const prefix = message.gameId ? `Rescore failed for ${message.gameId}: ` : '';
          task.reject(new Error(`${prefix}${message.error || 'rescore worker failed'}`));
        }
        release(worker);
      }
    });
    worker.on('error', (error) => {
      readyReject(error);
      fail(error);
    });
    worker.on('exit', (code) => {
      if (!closing && (code !== 0 || worker.current)) {
        const error = new Error(`Rescore worker exited unexpectedly (code ${code})`);
        readyReject(error);
        fail(error);
      }
    });
  }

  return {
    async ready() {
      await Promise.all(readyPromises);
      if (failed) throw failed;
    },
    run(id, entry) {
      if (failed) return Promise.reject(failed);
      return new Promise((resolve, reject) => {
        const dispatch = (worker) => {
          if (failed) {
            reject(failed);
            return;
          }
          worker.current = { resolve, reject };
          worker.postMessage({ type: 'rescore', id, entry });
        };
        if (idle.length) dispatch(idle.pop());
        else waiters.push({ resolve: dispatch, reject });
      });
    },
    async close() {
      closing = true;
      for (const worker of workers) {
        try { worker.postMessage({ type: 'shutdown' }); } catch { /* noop */ }
      }
      await Promise.all(workers.map((worker) => new Promise((resolve) => {
        if (worker.threadId === -1) {
          resolve();
          return;
        }
        let timer = null;
        const finish = () => {
          if (timer) clearTimeout(timer);
          resolve();
        };
        worker.once('exit', finish);
        timer = setTimeout(() => {
          try { worker.terminate(); } catch { /* noop */ }
          finish();
        }, 1000);
      })));
    }
  };
}

export async function loadBenchmarkSides(opts) {
  const tracesPath = path.join(opts.cacheDir, 'raw-traces.jsonl');
  const bands = resolveBands(opts);
  if (!opts.rescore) {
    const sides = [];
    for await (const { entry } of streamRawTraces(tracesPath)) {
      if (Array.isArray(entry.sides)) sides.push(...entry.sides);
    }
    return sides;
  }

  const deps = await getWorkerDeps();
  const workerCount = Math.max(1, Math.min(64, Math.floor(Number(opts.concurrency) || 1)));
  const pool = createRescoreWorkerPool(workerCount, opts.bandWidth || DEFAULT_BAND_WIDTH);
  const sides = [];
  const pending = new Map();
  const tasks = new Set();
  let nextFlush = 0;
  let read = 0;
  let completed = 0;
  let lastBytesRead = 0;
  let totalBytes = 0;
  const startedAt = Date.now();
  let lastLogAt = startedAt;
  let lastLogCompleted = 0;

  const formatDuration = (ms) => {
    const seconds = Math.max(0, ms / 1000);
    const minutes = Math.floor(seconds / 60);
    if (minutes > 0) return `${minutes}m ${(seconds - minutes * 60).toFixed(1)}s`;
    return `${seconds.toFixed(1)}s`;
  };
  const logProgress = (force = false) => {
    const now = Date.now();
    if (!force && now - lastLogAt < 2000) return;
    const elapsedMs = now - startedAt;
    const recentMs = now - lastLogAt;
    const rate = recentMs > 0
      ? (completed - lastLogCompleted) / (recentMs / 1000)
      : (elapsedMs > 0 ? completed / (elapsedMs / 1000) : 0);
    const pct = totalBytes > 0 ? Math.min(100, (lastBytesRead / totalBytes) * 100) : 0;
    console.log(`[rescore] progress ${completed}/${read} traces | ${sides.length} sides | stream ${pct.toFixed(1)}% | elapsed ${formatDuration(elapsedMs)} | ${rate.toFixed(2)} traces/s`);
    lastLogAt = now;
    lastLogCompleted = completed;
  };
  const flushReady = () => {
    while (pending.has(nextFlush)) {
      const rescored = pending.get(nextFlush);
      pending.delete(nextFlush);
      nextFlush += 1;
      if (Array.isArray(rescored)) sides.push(...rescored);
    }
  };

  const iterator = streamRawTraces(tracesPath)[Symbol.asyncIterator]();
  try {
    await pool.ready();
    while (true) {
      // Bounded memory: wait for a free worker slot before reading the next
      // trace line from disk, so at most `workerCount` entries are in flight.
      while (tasks.size >= workerCount) await Promise.race(tasks);
      const next = await iterator.next();
      if (next.done) break;
      const { entry, bytesRead, totalBytes: fileBytes } = next.value;
      lastBytesRead = bytesRead;
      totalBytes = fileBytes;
      const index = read;
      read += 1;
      const task = pool.run(index, entry).then((rescored) => {
        pending.set(index, rescored);
        completed += 1;
        flushReady();
        logProgress();
      });
      tasks.add(task);
      task.catch(() => {}).finally(() => tasks.delete(task));
    }
    while (tasks.size) await Promise.race(tasks);
    flushReady();
    logProgress(true);
    console.log(`[rescore] finished: ${completed} traces, ${sides.length} sides in ${formatDuration(Date.now() - startedAt)} (workers=${workerCount})`);
    return sides;
  } finally {
    await pool.close().catch(() => {});
    await iterator.return?.().catch?.(() => {});
  }
}

// ---------------------------------------------------------------------------
// Entry points
// ---------------------------------------------------------------------------

async function runMain() {
  const opts = parseArgs(process.argv);
  const bands = resolveBands(opts);
  fs.mkdirSync(opts.cacheDir, { recursive: true });
  console.log(`[calibrate] cache=${opts.cacheDir} bands=${bands.length}x${opts.bandWidth} perBracket=${opts.perBracket} workers=${opts.concurrency} timeClasses=${opts.timeClasses.join(',')} out=${opts.outPath}${opts.resume ? ' resume' : ''}${opts.aggregateOnly ? ' aggregate-only' : ''}${opts.rescore ? ' rescore' : ''}`);
  if (!opts.aggregateOnly) {
    if (!opts.analyzeOnly) await collectGames(opts);
    if (opts.collectOnly) {
      const games = readJsonLines(path.join(opts.cacheDir, 'games.jsonl'));
      console.log(`[collect-only] ${games.length} games stored at ${path.join(opts.cacheDir, 'games.jsonl')}`);
      return;
    }
    await analyzeGames(opts);
  }
  const sides = await loadBenchmarkSides(opts);
  if (!sides.length) {
    console.error('[aggregate] no analyzed sides found; run without --aggregate-only first');
    process.exitCode = 1;
    return;
  }
  const result = writeBenchmarks(sides, opts);
  const underTarget = bands.filter((b) => (result.brackets[b.key]?.n || 0) < opts.perBracket);
  if (underTarget.length) {
    console.warn(`[aggregate] brackets below --per-bracket ${opts.perBracket}: ${underTarget.map((b) => `${b.label}(${result.brackets[b.key]?.n || 0})`).join(', ')}`);
  }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (isMainThread && invokedPath === path.resolve(fileURLToPath(import.meta.url))) {
  runMain().catch((error) => {
    console.error(error);
    process.exit(1);
  });
} else if (!isMainThread && workerData?.role === 'analyze') {
  runWorkerMain().catch((error) => {
    console.error(error);
    process.exit(1);
  });
} else if (!isMainThread && workerData?.role === 'rescore') {
  runRescoreWorkerMain().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
