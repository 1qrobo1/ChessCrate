#!/usr/bin/env node
'use strict';

// Production brilliant benchmark — Chessigma 100-game public benchmark.
//
// Measurement only. This runner replays the benchmark PGNs through the exact
// site-wide review pipeline: reviewGame() with the production `chesscom`
// classifier profile, the game's own WhiteElo/BlackElo headers (so the
// rating-adaptive policy sees the same Elo the app sees), depth 14, verification
// depth 18 and MultiPV 3. No threshold is changed, no game is skipped and no
// result is cherry-picked.
//
// Formal methodology (Chessigma):
//   * Recall  = labelled brilliant plies emitted as brilliant / 100.
//   * TP      = labelled plies emitted as brilliant.
//   * FP      = brilliant calls on every OTHER ply (ordinary moves).
//   * Ordinary moves = every ply in the 100 games except the 100 labelled plies.
//   * FP per 1,000 = (FP / ordinary moves) * 1000, rounded to 2 decimals.
//   * Precision = TP / (TP + FP) = TP / all brilliant calls.
//
// Env:
//   BRILLIANT_DATASET  (required) path to chessigma_benchmark.json (100 {pgn, ply}).
//   BRILLIANT_CACHE    (optional) engine-result cache path; default beside dataset
//                      (use a temp path to keep the repo clean).
//   BRILLIANT_REPORT   (optional) path for the machine-readable JSON summary.
//   BRILLIANT_LIMIT    (optional) review only the first N games (smoke runs).
//   BRILLIANT_CONCURRENCY (optional) review pass concurrency; default 6.
//   BRILLIANT_RETRIES  (optional) retries for a failed game review; default 2.
//   STOCKFISH_WORKERS  engine pool workers (read by apps/api/src/engine.js).
//   STOCKFISH_SEARCH_TIMEOUT_MS (optional) raise the per-search wall-clock
//                      limit for unusually hard depth-18 verification searches;
//                      engine, depth, MultiPV and hash stay identical.
//
// Network-dependent Syzygy tablebase overrides are disabled for reproducibility;
// the move classifier itself is untouched and identical to production.

const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { Chess } = require('chess.js');
const core = require('@openchesscoach/core');
const { reviewGame } = require('../src/review');
const { analyzeBatch, engineSettings, engineStatus, shutdown, binary } = require('../src/engine');

const DEPTH = 14;
const VERIFICATION_DEPTH = DEPTH + 4;
const PROFILE = 'chesscom';

function loadCache(cachePath) {
  try {
    const parsed = JSON.parse(fs.readFileSync(cachePath, 'utf8'));
    if (parsed && parsed.version === 1 && parsed.entries && typeof parsed.entries === 'object') {
      return new Map(Object.entries(parsed.entries));
    }
  } catch (_error) { /* absent or unreadable: start empty */ }
  return new Map();
}

function saveCache(cachePath, entries) {
  const plain = {};
  for (const [key, value] of entries) {
    if (value && typeof value.then !== 'function') plain[key] = value;
  }
  const tmp = cachePath + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ version: 1, entries: plain }));
  fs.renameSync(tmp, cachePath);
}

function toPawns(cp) {
  const value = Number(cp);
  return Number.isFinite(value) ? Number((value / 100).toFixed(2)) : null;
}

function sanForUci(fen, uci) {
  if (typeof uci !== 'string' || uci.length < 4) return null;
  try {
    const board = new Chess(fen);
    const move = board.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      ...(uci.length >= 5 ? { promotion: uci[4] } : {})
    });
    return move ? move.san : null;
  } catch (_error) { return null; }
}

// Was the piece that moved under attack by the opponent before it moved?
// A legal opponent capture on that square is the static "en prise" signal.
function movedPieceAttackedBefore(record) {
  try {
    const board = new Chess(record.prevFen);
    const from = String(record.uci || '').slice(0, 2);
    if (!from) return false;
    const opponentTurn = record.color === 'w' ? 'b' : 'w';
    if (board.turn() !== opponentTurn) return false;
    return board.moves({ verbose: true }).some((move) => move.to === from);
  } catch (_error) { return false; }
}

function pieceCount(fen) {
  try { return core.countPiecesFromFen(fen); } catch (_error) { return null; }
}

function ratePer1000(numerator, denominator) {
  if (!denominator) return null;
  return Number(((1000 * numerator) / denominator).toFixed(2));
}

function pct(numerator, denominator) {
  if (!denominator) return 'n/a';
  return (100 * numerator / denominator).toFixed(2) + '%';
}

async function loadCoachFeedback() {
  try {
    const modulePath = path.join(__dirname, '..', '..', 'web', 'src', 'utils', 'coach-feedback.js');
    if (!fs.existsSync(modulePath)) return null;
    const mod = await import(pathToFileURL(modulePath).href);
    return typeof mod.generateCoachFeedback === 'function' ? mod.generateCoachFeedback : null;
  } catch (_error) {
    return null;
  }
}

function explanationFor(record, records, index, recordFeedback) {
  try {
    if (recordFeedback) {
      const bestSan = sanForUci(record.prevFen, record.classification?.bestMoveUci || record.engineBefore?.bestMoveUci);
      const feedback = recordFeedback(record, { records, index, bestSan });
      if (feedback?.summary) return feedback.summary;
      if (feedback?.headline) return feedback.followup ? `${feedback.headline} ${feedback.followup}` : feedback.headline;
    }
  } catch (_error) { /* fall through */ }
  return '';
}

async function main() {
  const datasetPath = process.env.BRILLIANT_DATASET;
  if (!datasetPath) {
    console.error('stop: BRILLIANT_DATASET is not set; point it at chessigma_benchmark.json.');
    process.exit(1);
  }
  if (!fs.existsSync(datasetPath)) {
    console.error('stop: BRILLIANT_DATASET does not point to an existing file.');
    process.exit(1);
  }
  const dataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
  if (!Array.isArray(dataset) || !dataset.length) {
    console.error('stop: the dataset must be a non-empty JSON array of { pgn, ply }.');
    process.exit(1);
  }
  const limit = Number(process.env.BRILLIANT_LIMIT || 0);
  const games = Number.isInteger(limit) && limit > 0 ? dataset.slice(0, limit) : dataset;
  const cachePath = process.env.BRILLIANT_CACHE || path.join(path.dirname(path.resolve(datasetPath)), 'brilliant-cache-production.json');
  const cacheEntries = loadCache(cachePath);
  const concurrency = Math.max(1, Math.min(10, Number(process.env.BRILLIANT_CONCURRENCY || 6)));
  const feedbackFn = await loadCoachFeedback();
  const startedAt = Date.now();
  const startedIso = new Date(startedAt).toISOString();

  let searches = 0;
  let cacheHits = 0;
  let cacheDirty = false;
  const cachedAnalyze = (fen, depth, onUpdate, signal, multiPv) => {
    const key = fen + '|' + depth + '|' + multiPv;
    const existing = cacheEntries.get(key);
    if (existing !== undefined) {
      if (existing && typeof existing.then === 'function') return existing;
      cacheHits += 1;
      return existing;
    }
    searches += 1;
    const search = Promise.resolve().then(() => analyzeBatch(fen, depth, onUpdate, signal, multiPv));
    cacheEntries.set(key, search);
    search.then((result) => { cacheEntries.set(key, result); cacheDirty = true; }, () => { cacheEntries.delete(key); });
    return search;
  };

  console.log('=== ChessCrate production brilliant benchmark (Chessigma 100-game set) ===');
  console.log('started: ' + startedIso);
  console.log('dataset: ' + games.length + ' game(s)' + (limit ? ' (limited from ' + dataset.length + ')' : ''));
  console.log('classifier profile: ' + PROFILE + ' | review depth ' + DEPTH + ' | verification depth ' + VERIFICATION_DEPTH + ' | MultiPV 3 | syzygy override: off');
  console.log('engine binary: ' + binary);
  console.log('engine pool workers: ' + engineStatus().maxWorkers + ' | review concurrency: ' + concurrency + ' | cache: ' + cachePath + ' (' + cacheEntries.size + ' entries)');

  const rows = [];
  const failed = [];
  const caughtReceipts = [];
  const rejectedCandidates = [];
  const totals = {
    games: 0,
    labeled: 0,
    totalPlies: 0,
    ordinaryMoves: 0,
    hits: 0,
    emittedBrilliant: 0,
    extraOnOrdinary: 0
  };
  let engineName = '';

  for (let index = 0; index < games.length; index += 1) {
    const entry = games[index];
    const rawPly = Number(entry && entry.ply);
    const gameStarted = Date.now();
    let review = null;
    let lastError = null;
    const maxAttempts = 1 + Math.max(0, Math.min(5, Number(process.env.BRILLIANT_RETRIES ?? 2)));
    for (let attempt = 1; attempt <= maxAttempts && !review; attempt += 1) {
      try {
        review = await reviewGame(String(entry && entry.pgn), DEPTH, cachedAnalyze, {
          classifierProfile: PROFILE,
          concurrency,
          enableSyzygy: false
        });
      } catch (error) {
        lastError = error;
        if (attempt < maxAttempts) {
          console.log('game ' + (index + 1) + '/' + games.length + ' retry ' + attempt + '/' + (maxAttempts - 1) + ' index=' + index);
        }
      }
    }
    if (!review) {
      if (cacheDirty) { saveCache(cachePath, cacheEntries); cacheDirty = false; }
      failed.push({ game: index, error: String(lastError && lastError.message ? lastError.message : lastError).split('\n')[0].slice(0, 160) });
      console.log('game ' + (index + 1) + '/' + games.length + ' FAILED index=' + index);
      continue;
    }
    if (cacheDirty) { saveCache(cachePath, cacheEntries); cacheDirty = false; }
    const records = review.records || [];
    if (!engineName) engineName = review.analysisSettings?.engine || records[0]?.engineBefore?.engineName || '';
    const labeledPly = rawPly; // dataset ply is 1-based
    if (!Number.isInteger(labeledPly) || labeledPly < 1 || labeledPly > records.length) {
      failed.push({ game: index, error: 'labeled ply ' + rawPly + ' out of range (plies ' + records.length + ')' });
      console.log('game ' + (index + 1) + '/' + games.length + ' INVALID PLY index=' + index);
      continue;
    }
    const labeledRecord = records[labeledPly - 1];
    const assigned = labeledRecord.classification?.type || 'unclassified';
    const hit = assigned === 'brilliant';
    const brilliantRecords = [];
    for (let i = 0; i < records.length; i += 1) {
      if (records[i].classification?.type === 'brilliant') brilliantRecords.push({ ply: i + 1, san: records[i].san, labeled: i === labeledPly - 1 });
    }
    const emitted = brilliantRecords.length;
    const extra = brilliantRecords.filter((call) => !call.labeled).length;
    if (extra !== emitted - (hit ? 1 : 0)) {
      failed.push({ game: index, error: 'counter mismatch: emitted=' + emitted + ' hit=' + hit + ' extra=' + extra });
    }

    totals.games += 1;
    totals.labeled += 1;
    totals.totalPlies += records.length;
    totals.ordinaryMoves += records.length - 1;
    if (hit) totals.hits += 1;
    totals.emittedBrilliant += emitted;
    totals.extraOnOrdinary += extra;

    const headers = review.headers || {};
    const shape = core.classifySacrificeShape(labeledRecord, labeledRecord.engineAfter, { minMovedPieceCp: 300 });
    const beforePawns = toPawns(labeledRecord.classification?.beforeCp);
    const afterPawns = toPawns(labeledRecord.classification?.afterCp);
    const moveNumber = labeledRecord.moveNumber ?? Math.ceil(labeledPly / 2);
    const bestUci = labeledRecord.classification?.bestMoveUci || labeledRecord.engineBefore?.bestMoveUci || null;
    const baseMeta = {
      gameIndex: index,
      white: headers.White || null,
      black: headers.Black || null,
      gameUrl: headers.Link || null,
      date: headers.Date || null,
      result: headers.Result || null,
      whiteElo: headers.WhiteElo || null,
      blackElo: headers.BlackElo || null,
      ply: labeledPly,
      moveNumber,
      side: labeledRecord.color,
      moveSan: labeledRecord.san,
      fenBefore: labeledRecord.prevFen,
      assignedGrade: assigned,
      baseType: labeledRecord.classification?.baseType || null,
      centipawnLoss: labeledRecord.classification?.centipawnLoss ?? null,
      winDrop: labeledRecord.classification?.winDrop ?? null,
      evalBeforePawns: beforePawns,
      evalAfterPawns: afterPawns,
      bestMoveUci: bestUci,
      bestMoveSan: sanForUci(labeledRecord.prevFen, bestUci),
      isCapture: Boolean(labeledRecord.captured || String(labeledRecord.san || '').includes('x')),
      movedPieceAttackedBefore: movedPieceAttackedBefore(labeledRecord),
      sacrificeShape: shape ? shape.shape : null,
      piecesBefore: pieceCount(labeledRecord.prevFen),
      explanation: explanationFor(labeledRecord, records, labeledPly - 1, feedbackFn)
    };

    if (hit) {
      caughtReceipts.push({ ...baseMeta, verification: labeledRecord.verification || null, pv: labeledRecord.engineBefore?.pv || [] });
    } else if (baseMeta.isCapture && (baseMeta.movedPieceAttackedBefore || baseMeta.sacrificeShape === null)) {
      // Rejected capture: the strongest "desperado / salvage capture" receipt
      // candidates are captures of a piece that was already under attack, or a
      // capture-and-recapture that gives nothing away (no sacrifice shape).
      rejectedCandidates.push({
        ...baseMeta,
        replyCaptureSan: sanForUci(labeledRecord.fen, labeledRecord.engineAfter?.bestMoveUci),
        replyBestUci: labeledRecord.engineAfter?.bestMoveUci || null,
        materialLostThroughReply: core.materialLostThroughBestReply
          ? core.materialLostThroughBestReply(labeledRecord, labeledRecord.engineAfter)
          : null
      });
    }

    rows.push({
      game: index,
      ply: labeledPly,
      san: labeledRecord.san,
      grade: assigned,
      baseType: labeledRecord.classification?.baseType || null,
      hit,
      emittedBrilliant: emitted,
      extraBrilliantCalls: extra,
      ordinaryMoves: records.length - 1,
      plies: records.length,
      wallMs: Date.now() - gameStarted
    });

    console.log('game ' + (index + 1) + '/' + games.length + ' index=' + index + ' plies=' + records.length
      + ' labeled=' + assigned + (hit ? ' [HIT]' : '') + ' emitted=' + emitted + ' extra=' + extra
      + ' wall_ms=' + (Date.now() - gameStarted) + ' searches=' + searches + ' cache_hits=' + cacheHits);
  }

  const recall = totals.labeled ? Number(((100 * totals.hits) / totals.labeled).toFixed(2)) : null;
  const precision = totals.emittedBrilliant ? Number(((100 * totals.hits) / totals.emittedBrilliant).toFixed(2)) : null;
  const fpPer1000 = ratePer1000(totals.extraOnOrdinary, totals.ordinaryMoves);
  const status = engineStatus();
  const report = {
    methodology: 'Chessigma 100-game brilliant benchmark — production chesscom classifier; every non-labelled ply is an ordinary move',
    startedAt: startedIso,
    finishedAt: new Date().toISOString(),
    wallTimeMs: Date.now() - startedAt,
    dataset: { path: path.resolve(datasetPath), games: games.length, limitedFrom: limit ? dataset.length : null },
    settings: {
      classifierProfile: PROFILE,
      engine: engineName || 'Stockfish 19 Lite WASM',
      binary,
      depth: DEPTH,
      verificationDepth: VERIFICATION_DEPTH,
      multiPv: 3,
      fastMode: false,
      syzygyOverride: false,
      threadsPerWorker: engineSettings?.threads ?? 1,
      hashMbPerWorker: engineSettings?.hashMb ?? null,
      workerPool: status.maxWorkers,
      reviewConcurrency: concurrency
    },
    totals: {
      ...totals,
      recallCount: totals.hits,
      recallDenominator: totals.labeled,
      recallPercent: recall,
      extraBrilliantCalls: totals.extraOnOrdinary,
      ordinaryMoves: totals.ordinaryMoves,
      fpPer1000,
      precisionNumerator: totals.hits,
      precisionDenominator: totals.emittedBrilliant,
      precisionPercent: precision
    },
    engineSearches: searches,
    cacheHits,
    failed,
    rows,
    caughtCandidates: caughtReceipts,
    rejectedCaptureCandidates: rejectedCandidates
  };

  console.log('\n=== BENCHMARK SCORECARD (production classifier, unmodified) ===');
  console.log('engine: ' + (engineName || 'Stockfish 19 Lite WASM') + ' | depth ' + DEPTH + ' (verification ' + VERIFICATION_DEPTH + ') | MultiPV 3 | workers ' + status.maxWorkers);
  console.log('games reviewed: ' + totals.games + '/' + games.length + ' | failed: ' + failed.length + ' | total plies: ' + totals.totalPlies);
  console.log('Recall: ' + totals.hits + '/' + totals.labeled + ' (' + pct(totals.hits, totals.labeled) + ')');
  console.log('Extra brilliant calls on ordinary moves: ' + totals.extraOnOrdinary + ' / ' + totals.ordinaryMoves + ' ordinary moves');
  console.log('FP per 1,000 ordinary moves: ' + (fpPer1000 === null ? 'n/a' : fpPer1000.toFixed(2)));
  console.log('Precision: ' + totals.hits + '/' + totals.emittedBrilliant + ' (' + pct(totals.hits, totals.emittedBrilliant) + ')');
  console.log('total wall_ms: ' + (Date.now() - startedAt) + ' | searches: ' + searches + ' | cache hits: ' + cacheHits);
  if (failed.length) {
    console.log('=== FAILED GAMES ===');
    for (const item of failed) console.log('game ' + item.game + ': ' + item.error);
  }
  console.log('\n=== CAUGHT BRILLIANT RECEIPT CANDIDATES (' + caughtReceipts.length + ' hits) ===');
  for (const item of caughtReceipts) {
    console.log('game ' + item.gameIndex + ' | ' + item.white + ' vs ' + item.black + ' | ' + (item.gameUrl || 'no url')
      + ' | ' + item.moveNumber + (item.side === 'w' ? '.' : '...') + ' ' + item.moveSan
      + ' | FEN ' + item.fenBefore + ' | grade ' + item.assignedGrade + ' (base ' + item.baseType + ')'
      + ' | eval ' + item.evalBeforePawns + ' -> ' + item.evalAfterPawns + ' | shape ' + (item.sacrificeShape || 'none')
      + ' | explanation: ' + (item.explanation || '(none)'));
  }
  console.log('\n=== REJECTED CAPTURE / DESPERADO RECEIPT CANDIDATES (' + rejectedCandidates.length + ' labeled misses that were captures) ===');
  for (const item of rejectedCandidates) {
    console.log('game ' + item.gameIndex + ' | ' + item.white + ' vs ' + item.black + ' | ' + (item.gameUrl || 'no url')
      + ' | ' + item.moveNumber + (item.side === 'w' ? '.' : '...') + ' ' + item.moveSan
      + ' | FEN ' + item.fenBefore + ' | grade ' + item.assignedGrade + ' (base ' + item.baseType + ')'
      + ' | attacked-before ' + item.movedPieceAttackedBefore + ' | shape ' + (item.sacrificeShape || 'none')
      + ' | reply ' + (item.replyCaptureSan || item.replyBestUci) + ' | cpl ' + item.centipawnLoss
      + ' | eval ' + item.evalBeforePawns + ' -> ' + item.evalAfterPawns
      + ' | pieces ' + item.piecesBefore);
  }

  if (process.env.BRILLIANT_REPORT) {
    fs.writeFileSync(process.env.BRILLIANT_REPORT, JSON.stringify(report, null, 2));
    console.log('\nreport written: ' + process.env.BRILLIANT_REPORT);
  }
}

if (require.main === module) {
  main().then(() => { shutdown(); }, (error) => {
    console.error('harness failed: ' + String(error && error.message ? error.message : error).split('\n')[0].slice(0, 160));
    shutdown();
    process.exit(1);
  });
}
