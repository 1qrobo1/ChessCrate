import test from 'node:test';
import assert from 'node:assert/strict';
import { Chess } from 'chess.js';
import {
  buildPositionCacheKey,
  createReviewPositionCache,
  isCacheableEngineResult,
  normalizeTranspositionFen
} from './review-position-cache.js';
import { reviewGameInClient } from './client-engine-logic.js';

function createMemoryBacking() {
  const store = new Map();
  return {
    store,
    async get(key) {
      return store.has(key) ? store.get(key) : null;
    },
    async set(key, value) {
      store.set(key, value);
    },
    async clear() {
      store.clear();
    }
  };
}

function deterministicMockAnalyze(fen, depth, _onUpdate, _signal, multiPv = 1) {
  // Deterministic hash-based evaluation so repeated FENs return identical scores.
  let hash = 0;
  for (let i = 0; i < fen.length; i += 1) {
    hash = ((hash << 5) - hash + fen.charCodeAt(i)) | 0;
  }
  const rawCp = ((hash % 240) - 120);
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  const best = legal[0] ? `${legal[0].from}${legal[0].to}${legal[0].promotion || ''}` : '(none)';
  const alt2 = legal[1] ? `${legal[1].from}${legal[1].to}${legal[1].promotion || ''}` : best;
  const alternatives = multiPv >= 3 && legal.length > 1
    ? [
        { rank: 1, rawCp, bestMoveUci: best, depth, pv: [best] },
        { rank: 2, rawCp: rawCp - 35, bestMoveUci: alt2, depth, pv: [alt2] }
      ]
    : [{ rank: 1, rawCp, bestMoveUci: best, depth, pv: [best] }];
  return {
    rawCp,
    score: `${rawCp >= 0 ? '+' : ''}${(rawCp / 100).toFixed(1)}`,
    bestMove: best,
    bestMoveUci: best,
    pv: [best],
    alternatives,
    consistentDepth: depth,
    multiPvCount: alternatives.length,
    depth,
    engineName: 'MockStockfish'
  };
}

test('buildPositionCacheKey isolates engineVersion, fen, depth, and multiPv', () => {
  const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const k1 = buildPositionCacheKey({ engineVersion: 'v1', fen, depth: 12, multiPv: 1 });
  const k2 = buildPositionCacheKey({ engineVersion: 'v2', fen, depth: 12, multiPv: 1 });
  const k3 = buildPositionCacheKey({ engineVersion: 'v1', fen, depth: 14, multiPv: 1 });
  const k4 = buildPositionCacheKey({ engineVersion: 'v1', fen, depth: 12, multiPv: 3 });
  assert.notEqual(k1, k2);
  assert.notEqual(k1, k3);
  assert.notEqual(k1, k4);
});

test('isCacheableEngineResult accepts only full-depth non-terminal complete results', () => {
  assert.equal(isCacheableEngineResult({ rawCp: 20, depth: 12, engineName: 'SF19' }, 12), true);
  assert.equal(isCacheableEngineResult({ rawCp: 20, depth: 10, engineName: 'SF19' }, 12), false);
  assert.equal(isCacheableEngineResult({ rawCp: 20, depth: 12, partial: true }, 12), false);
  assert.equal(isCacheableEngineResult({ rawCp: 20, depth: 12, aborted: true }, 12), false);
  assert.equal(isCacheableEngineResult({ rawCp: 0, depth: 12, engineName: 'Terminal' }, 12), false);
});

test('cache serves MultiPV=1 from MultiPV=3 entry and persists across memory/IndexedDB backing', async () => {
  const backing = createMemoryBacking();
  const cacheA = createReviewPositionCache({ engineVersion: 'sf19-v1', storage: backing });
  const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const res = deterministicMockAnalyze(fen, 12, undefined, undefined, 3);

  await cacheA.set({ fen, depth: 12, multiPv: 3 }, res);
  const pv1Hit = await cacheA.get({ fen, depth: 12, multiPv: 1 });
  assert.equal(pv1Hit?.rawCp, res.rawCp);

  // Fresh cache instance backed by the same IndexedDB store gets an idbHit
  const cacheB = createReviewPositionCache({ engineVersion: 'sf19-v1', storage: backing });
  const persisted = await cacheB.get({ fen, depth: 12, multiPv: 3 });
  assert.equal(persisted?.bestMoveUci, res.bestMoveUci);
  assert.equal(cacheB.stats().idbHits, 1);
});

test('normalizeTranspositionFen collapses move-order clocks while preserving 50-move rule positions', () => {
  const move6 = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
  const move9 = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 6 7';
  assert.equal(normalizeTranspositionFen(move6), normalizeTranspositionFen(move9));
  assert.equal(
    buildPositionCacheKey({ fen: move6, depth: 14, multiPv: 1 }),
    buildPositionCacheKey({ fen: move9, depth: 14, multiPv: 1 })
  );
  // High halfmove clock (>= 80) stays distinct for 50-move draw accuracy
  const draw82 = '8/8/8/8/8/4k3/4R3/4K3 w - - 82 95';
  const draw90 = '8/8/8/8/8/4k3/4R3/4K3 w - - 90 99';
  assert.notEqual(normalizeTranspositionFen(draw82), normalizeTranspositionFen(draw90));
});

test('repeated 8-ply review writes 9 entries on first game and only 2 on a 2-ply-diverging second game', async () => {
  const backing = createMemoryBacking();
  const cache = createReviewPositionCache({ engineVersion: 'sf19-test', storage: backing });
  let engineCalls = 0;
  const spyAnalyze = async (fen, depth, onUpdate, signal, multiPv) => {
    engineCalls += 1;
    return deterministicMockAnalyze(fen, depth, onUpdate, signal, multiPv);
  };

  const game1 = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 *';
  const game2 = '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. d3 d6 *';

  await reviewGameInClient(game1, 10, spyAnalyze, {
    fastMode: true,
    enableSyzygy: false,
    skipBookPlies: false,
    positionCache: cache
  });
  const afterFirst = { writes: cache.stats().writes, calls: engineCalls };
  assert.equal(afterFirst.writes, 9);
  assert.equal(afterFirst.calls, 9);

  await reviewGameInClient(game2, 10, spyAnalyze, {
    fastMode: true,
    enableSyzygy: false,
    skipBookPlies: false,
    positionCache: cache
  });
  const secondWrites = cache.stats().writes - afterFirst.writes;
  const secondCalls = engineCalls - afterFirst.calls;
  assert.equal(secondWrites, 2);
  assert.equal(secondCalls, 2);
});

test('100-game batch comparison proves substantial cache reuse with 100% classification parity', async () => {
  const openings = [
    '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6',
    '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O',
    '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6',
    '1. e4 e6 2. d4 d5 3. Nc3 Nf6 4. Bg5 Be7 5. e5 Nfd7'
  ];
  const suffixes = [
    '6. O-O O-O 7. Bb3 a6',
    '6. O-O a6 7. h3 O-O',
    '6. Nbd2 O-O 7. O-O h6',
    '6. a4 O-O 7. O-O a6',
    '6. b4 Bb6 7. O-O O-O'
  ];
  const sicilianSuffixes = [
    '6. Be2 e5 7. Nb3 Be7',
    '6. Be3 e5 7. Nb3 Be6',
    '6. Bc4 e6 7. Bb3 b5',
    '6. f3 e5 7. Nb3 Be6',
    '6. Bg5 e6 7. f4 Be7'
  ];
  const d4Suffixes = [
    '6. Nf3 h6 7. Bh4 b6',
    '6. Nf3 Nbd7 7. Rc1 c6',
    '6. Qc2 c5 7. dxc5 Bxc5',
    '6. cxd5 exd5 7. Bd3 c6',
    '6. Rc1 h6 7. Bh4 b6'
  ];
  const frenchSuffixes = [
    '6. Bxe7 Qxe7 7. f4 O-O',
    '6. Bxe7 Qxe7 7. Qg4 O-O',
    '6. h4 c5 7. Bxe7 Qxe7',
    '6. Bxe7 Qxe7 7. Nb5 O-O',
    '6. Bxe7 Qxe7 7. Qd2 O-O'
  ];
  const suffixSets = [suffixes, d4Suffixes, sicilianSuffixes, frenchSuffixes];

  const games100 = [];
  for (let i = 0; i < 100; i += 1) {
    const opIdx = i % openings.length;
    const sufList = suffixSets[opIdx];
    const suf = sufList[Math.floor(i / openings.length) % sufList.length];
    games100.push(`${openings[opIdx]} ${suf} *`);
  }

  let uncachedCalls = 0;
  const uncachedLabels = [];
  for (const pgn of games100) {
    const review = await reviewGameInClient(pgn, 10, async (fen, depth, u, s, mpv) => {
      uncachedCalls += 1;
      return deterministicMockAnalyze(fen, depth, u, s, mpv);
    }, { fastMode: true, enableSyzygy: false });
    uncachedLabels.push(review.records.map((r) => r.classification?.type));
  }

  const backing = createMemoryBacking();
  const cache = createReviewPositionCache({ engineVersion: 'sf19-100g', storage: backing });
  let cachedCalls = 0;
  const cachedLabels = [];
  for (const pgn of games100) {
    const review = await reviewGameInClient(pgn, 10, async (fen, depth, u, s, mpv) => {
      cachedCalls += 1;
      return deterministicMockAnalyze(fen, depth, u, s, mpv);
    }, { fastMode: true, enableSyzygy: false, positionCache: cache });
    cachedLabels.push(review.records.map((r) => r.classification?.type));
  }

  // Exact same classification labels across all 100 games (zero drift)
  assert.deepEqual(cachedLabels, uncachedLabels);
  // Substantial engine call savings (100 games = 1500 plies vs ~120 unique positions)
  assert.ok(cachedCalls < uncachedCalls * 0.2, `Expected >80% reduction, got ${cachedCalls} vs ${uncachedCalls}`);
});

test('Sprint 1: isCacheableEngineResult rejects NaN, Infinity, and empty rawCp values', async () => {
  assert.equal(isCacheableEngineResult({ rawCp: NaN, depth: 12, engineName: 'SF19' }, 12), false);
  assert.equal(isCacheableEngineResult({ rawCp: Infinity, depth: 12, engineName: 'SF19' }, 12), false);
  assert.equal(isCacheableEngineResult({ rawCp: -Infinity, depth: 12, engineName: 'SF19' }, 12), false);
  assert.equal(isCacheableEngineResult({ rawCp: 'NaN', depth: 12, engineName: 'SF19' }, 12), false);
  assert.equal(isCacheableEngineResult({ rawCp: '', depth: 12, engineName: 'SF19' }, 12), false);
  assert.equal(isCacheableEngineResult({ rawCp: false, depth: 12, engineName: 'SF19' }, 12), false);

  const backing = createMemoryBacking();
  const cache = createReviewPositionCache({ engineVersion: 'sf19-nan-test', storage: backing });
  const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const stored = await cache.set({ fen, depth: 12, multiPv: 1 }, { rawCp: NaN, depth: 12, engineName: 'SF19' });
  assert.equal(stored, false);
  assert.equal(cache.stats().writes, 0);
  assert.equal(backing.store.size, 0);
});

test('Sprint 1: transient openDb() failure preserves pendingWrites and flushes cleanly on retry', async () => {
  const prevIdb = globalThis.indexedDB;
  let openAttempts = 0;
  const persisted = new Map();

  globalThis.indexedDB = {
    open() {
      openAttempts += 1;
      const req = {};
      queueMicrotask(() => {
        if (openAttempts === 1) {
          req.onerror?.();
          return;
        }
        req.result = {
          objectStoreNames: { contains: () => true },
          createObjectStore() {},
          transaction(_storeName, mode) {
            const tx = {
              oncomplete: null,
              onerror: null,
              onabort: null,
              objectStore() {
                return {
                  count() {
                    const countReq = { result: persisted.size, onsuccess: null, onerror: null };
                    queueMicrotask(() => countReq.onsuccess?.());
                    return countReq;
                  },
                  put(val, key) {
                    persisted.set(key, val);
                  },
                  get(key) {
                    const getReq = { result: persisted.get(key) || null, onsuccess: null, onerror: null };
                    queueMicrotask(() => getReq.onsuccess?.());
                    return getReq;
                  }
                };
              }
            };
            if (mode === 'readwrite') queueMicrotask(() => tx.oncomplete?.());
            return tx;
          }
        };
        req.onsuccess?.();
      });
      return req;
    }
  };

  try {
    const cache = createReviewPositionCache({ engineVersion: 'sf19-idb-retry' });
    const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
    const entry = { rawCp: 42, depth: 12, bestMoveUci: 'e7e5', alternatives: [], engineName: 'SF19' };
    await cache.set({ fen, depth: 12, multiPv: 1 }, entry);

    // Wait for first flush (which hits transient openDb() failure)
    await new Promise((resolve) => setTimeout(resolve, 60));
    assert.equal(openAttempts, 1);
    assert.equal(persisted.size, 0);

    // Second write triggers a retry flush that should persist BOTH entries
    const fen2 = 'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq - 0 1';
    const entry2 = { rawCp: 35, depth: 12, bestMoveUci: 'd7d5', alternatives: [], engineName: 'SF19' };
    await cache.set({ fen: fen2, depth: 12, multiPv: 1 }, entry2);
    await new Promise((resolve) => setTimeout(resolve, 60));

    assert.ok(openAttempts >= 2, 'Expected openDb() to be retried after transient failure');
    assert.equal(persisted.size, 2, 'Both pendingWrites must be retained and flushed after recovery');
  } finally {
    globalThis.indexedDB = prevIdb;
  }
});
