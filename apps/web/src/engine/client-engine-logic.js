import { Chess } from 'chess.js';
import {
  replayPgn,
  classifyMove,
  classifyMoveWithProfile,
  classifySacrificeShape,
  estimateGameRating,
  chesscomEstimateGameRating,
  lichessGameAccuracy,
  chesscomGameAccuracy,
  parsePlayerElo,
  performanceRatingFromResult,
  shouldRecheckMove,
  CLASSIFICATION_THRESHOLDS,
  CLASSIFICATION_PROFILES,
  isBookMove,
  isForcedMove,
  estimateMaiaMoves,
  selectMaiaBotMove,
  clampElo,
  classifyGameHybrid,
  applySyzygyOverridesToRecords,
  countPiecesFromFen,
  MAX_SYZYGY_PIECES
} from '@openchesscoach/core';
import { normalizeTranspositionFen } from './review-position-cache.js';

export const CLIENT_BOT_PERSONAS = Object.freeze({
  beginner: Object.freeze({ id: 'beginner', name: 'Maia 600', style: 'learning and adventurous', elo: 600, depth: 6, candidateDepth: 3, variationCp: 140, mistakeChance: 0.28, maxMistakeLossCp: 450 }),
  club: Object.freeze({ id: 'club', name: 'Maia 1300', style: 'practical and resourceful', elo: 1300, depth: 8, candidateDepth: 4, variationCp: 75, mistakeChance: 0.12, maxMistakeLossCp: 280 }),
  expert: Object.freeze({ id: 'expert', name: 'Maia 1900', style: 'precise and patient', elo: 1900, depth: 11, candidateDepth: 4, variationCp: 30, mistakeChance: 0.04, maxMistakeLossCp: 140 }),
  kid: Object.freeze({ id: 'kid', name: 'Maia 400', style: 'curious and still learning', elo: 400, depth: 6, candidateDepth: 2, variationCp: 180, mistakeChance: 0.24, maxMistakeLossCp: 500 }),
  looter: Object.freeze({ id: 'looter', name: 'Maia 1100', style: 'material-minded and practical', elo: 1100, depth: 8, candidateDepth: 4, variationCp: 35, mistakeChance: 0.03, maxMistakeLossCp: 130 }),
  fan: Object.freeze({ id: 'fan', name: 'Maia 1500', style: 'well-read and steady', elo: 1500, depth: 10, candidateDepth: 4, variationCp: 22, mistakeChance: 0.025, maxMistakeLossCp: 100 }),
  captain: Object.freeze({ id: 'captain', name: 'Maia 1900', style: 'patient and tactical', elo: 1900, depth: 11, candidateDepth: 5, variationCp: 15, mistakeChance: 0.015, maxMistakeLossCp: 70 }),
  ghost: Object.freeze({ id: 'ghost', name: 'Maia 2200', style: 'quiet and highly precise', elo: 2200, depth: 12, candidateDepth: 5, variationCp: 8, mistakeChance: 0.01, maxMistakeLossCp: 40 }),
  'adapt-400': Object.freeze({ id: 'adapt-400', name: 'Spark', style: 'adaptive novice', elo: 400, adaptive: true, depth: 6, candidateDepth: 2, variationCp: 165, mistakeChance: 0.22, maxMistakeLossCp: 450 }),
  'adapt-800': Object.freeze({ id: 'adapt-800', name: 'Scout', style: 'adaptive climber', elo: 800, adaptive: true, depth: 8, candidateDepth: 3, variationCp: 105, mistakeChance: 0.14, maxMistakeLossCp: 320 }),
  'adapt-1200': Object.freeze({ id: 'adapt-1200', name: 'Tempo', style: 'adaptive club', elo: 1200, adaptive: true, depth: 10, candidateDepth: 4, variationCp: 55, mistakeChance: 0.06, maxMistakeLossCp: 180 }),
  'adapt-1600': Object.freeze({ id: 'adapt-1600', name: 'Vanguard', style: 'adaptive rival', elo: 1600, adaptive: true, depth: 11, candidateDepth: 4, variationCp: 24, mistakeChance: 0.025, maxMistakeLossCp: 100 }),
  'adapt-2000': Object.freeze({ id: 'adapt-2000', name: 'Apex', style: 'adaptive master', elo: 2000, adaptive: true, depth: 12, candidateDepth: 5, variationCp: 12, mistakeChance: 0.012, maxMistakeLossCp: 55 })
});

export function formatEvalScore(whiteCp, mateWhite, decimals = 1) {
  if (mateWhite !== undefined && Number.isFinite(mateWhite)) {
    return `#M${mateWhite}`;
  }
  const cp = Number(whiteCp || 0);
  return `${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(decimals)}`;
}

export function formatLineScore(whiteCp, mateWhite) {
  if (mateWhite !== undefined && Number.isFinite(mateWhite)) {
    return `${mateWhite > 0 ? '+' : '-'}M${Math.abs(mateWhite)}`;
  }
  const cp = Number(whiteCp || 0);
  return `${cp >= 0 ? '+' : ''}${(cp / 100).toFixed(2)}`;
}

export function parseUciInfoLine(line) {
  if (typeof line !== 'string' || !line.startsWith('info ')) return null;
  // Ignore lowerbound/upperbound aspiration lines unless no exact score exists
  if (/\b(?:upperbound|lowerbound)\b/.test(line)) return null;
  const depthMatch = line.match(/\bdepth (\d+)/);
  const cpMatch = line.match(/\bscore cp (-?\d+)/);
  const mateMatch = line.match(/\bscore mate (-?\d+)/);
  const pvMatch = line.match(/\bpv ([a-h][1-8][a-h][1-8][qrbn]?(?:\s+[a-h][1-8][a-h][1-8][qrbn]?)*)/);
  if (!depthMatch || (!cpMatch && !mateMatch) || !pvMatch) return null;

  const multipvMatch = line.match(/\bmultipv (\d+)/);
  const multipv = multipvMatch ? Number(multipvMatch[1]) : 1;
  const depth = Number(depthMatch[1]);
  const mate = mateMatch ? Number(mateMatch[1]) : undefined;
  const sideCp = cpMatch
    ? Number(cpMatch[1])
    : mate === 0
      ? -10000
      : mate > 0
        ? Math.max(100, 10000 - mate * 100)
        : -Math.max(100, 10000 - Math.abs(mate) * 100);
  const pv = pvMatch[1].trim().split(/\s+/).slice(0, 10);

  return {
    depth,
    multipv,
    sideCp,
    mate,
    bestMoveUci: pv[0] || '',
    pv
  };
}

export function formatPvAsSan(fen, pvMoves = [], maxPlies = 8) {
  try {
    const board = new Chess(fen);
    const out = [];
    for (const uci of (pvMoves || []).slice(0, maxPlies)) {
      if (typeof uci !== 'string' || uci.length < 4) break;
      const move = board.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        ...(uci[4] ? { promotion: uci[4] } : {})
      });
      if (!move) break;
      out.push(move.san);
    }
    return out;
  } catch (_error) {
    return [];
  }
}

export function terminalPositionEvaluation(fen, searchDepth = 14) {
  try {
    const board = new Chess(fen);
    if (!board.isGameOver()) return null;
    if (board.isCheckmate()) {
      const rawCp = board.turn() === 'w' ? -10000 : 10000;
      return {
        rawCp,
        mate: 0,
        score: '#M0',
        bestMoveUci: '(none)',
        bestMove: '(none)',
        pv: [],
        alternatives: [],
        depth: searchDepth,
        consistentDepth: searchDepth,
        multiPvCount: 0,
        engineName: 'Terminal',
        runtime: 'browser-worker'
      };
    }
    return {
      rawCp: 0,
      score: '0.00',
      bestMoveUci: '(none)',
      bestMove: '(none)',
      pv: [],
      alternatives: [],
      depth: searchDepth,
      consistentDepth: searchDepth,
      multiPvCount: 0,
      engineName: 'Terminal',
      runtime: 'browser-worker'
    };
  } catch (_error) {
    return null;
  }
}

export function finalizeUciSearch({
  fen,
  bestMoveUci = '',
  linesByPv = new Map(),
  fallbackSideCp = 0,
  fallbackMate = undefined,
  reachedDepth = 0,
  requestedDepth = 14,
  engineName = 'Stockfish 19 (Browser)'
}) {
  const turn = String(fen || '').split(/\s+/)[1] === 'b' ? 'b' : 'w';
  const topLine = linesByPv.get(1) || {
    sideCp: fallbackSideCp,
    mate: fallbackMate,
    depth: reachedDepth || requestedDepth,
    bestMoveUci,
    pv: bestMoveUci ? [bestMoveUci] : []
  };
  const sideCp = topLine.sideCp;
  const mate = topLine.mate ?? fallbackMate;
  const whiteCp = turn === 'w' ? sideCp : -sideCp;
  const mateWhite = mate === undefined ? undefined : turn === 'w' ? mate : -mate;
  const targetDepth = Number.isFinite(topLine.depth) ? topLine.depth : (reachedDepth || requestedDepth);
  const rawEntries = [...linesByPv.entries()].sort(([left], [right]) => left - right);
  const consistentEntries = rawEntries.filter(([, entry]) => !Number.isFinite(entry.depth) || entry.depth >= targetDepth - 1);
  const chosenEntries = consistentEntries.length ? consistentEntries : rawEntries;

  const alternatives = chosenEntries.map(([rank, entry]) => ({
    rank,
    rawCp: turn === 'w' ? entry.sideCp : -entry.sideCp,
    bestMoveUci: entry.bestMoveUci,
    depth: entry.depth,
    ...(Array.isArray(entry.pv) && entry.pv.length ? { pv: entry.pv } : {}),
    ...(entry.mate === undefined ? {} : { mate: turn === 'w' ? entry.mate : -entry.mate })
  }));

  const resolvedBest = bestMoveUci && bestMoveUci !== '(none)' ? bestMoveUci : (topLine.bestMoveUci || '');
  return {
    rawCp: whiteCp,
    ...(mateWhite === undefined ? {} : { mate: mateWhite }),
    score: formatEvalScore(whiteCp, mateWhite, 1),
    bestMove: resolvedBest,
    bestMoveUci: resolvedBest,
    ...(Array.isArray(topLine.pv) && topLine.pv.length ? { pv: topLine.pv } : {}),
    alternatives,
    consistentDepth: targetDepth,
    multiPvCount: alternatives.length,
    depth: reachedDepth || targetDepth || requestedDepth,
    engineName,
    runtime: 'browser-worker',
    settings: { threads: 1, hashMb: 32, runtime: 'browser-worker' }
  };
}

function getSingleLegalMoveUci(fen) {
  try {
    const board = new Chess(fen);
    const moves = board.moves({ verbose: true });
    if (moves.length !== 1) return null;
    const only = moves[0];
    return `${only.from}${only.to}${only.promotion || ''}`;
  } catch (_error) {
    return null;
  }
}

function hasSingleLegalMove(fen) {
  return getSingleLegalMoveUci(fen) !== null;
}

function buildBookSkippedEvaluation(uci, depth) {
  const bestMoveUci = String(uci || '').trim();
  const pv = bestMoveUci ? [bestMoveUci] : [];
  return {
    rawCp: 0,
    score: '0.0',
    bestMove: bestMoveUci,
    bestMoveUci,
    pv,
    alternatives: bestMoveUci ? [{ rank: 1, rawCp: 0, bestMoveUci, depth, pv }] : [],
    depth,
    consistentDepth: depth,
    multiPvCount: 1,
    bookSkipped: true,
    engineName: 'Opening Book (Zero-Cost Skip)'
  };
}

export function deriveForcedMoveEvaluation(afterEval, forcedUci, depth, parentFen = '') {
  if (!afterEval) return null;
  const rawCp = Number.isFinite(afterEval.rawCp) ? afterEval.rawCp : 0;
  let mate = (afterEval.mate !== undefined && afterEval.mate !== null && Number.isFinite(Number(afterEval.mate)))
    ? Number(afterEval.mate)
    : undefined;
  if (mate === undefined && typeof afterEval.score === 'string') {
    const match = afterEval.score.trim().match(/^([+-]?)#?M\s*(-?\d+)$/i);
    if (match) {
      const rawDist = Number(match[2]);
      if (Number.isFinite(rawDist)) {
        mate = match[1] === '-' && rawDist > 0 ? -rawDist : rawDist;
      }
    }
  }
  const turnToken = parentFen ? String(parentFen).split(/\s+/)[1] : '';
  const parentTurn = turnToken === 'w' || turnToken === 'b' ? turnToken : '';
  if (mate === 0) {
    if (rawCp > 0) mate = 1;
    else if (rawCp < 0) mate = -1;
    else if (parentTurn === 'w') mate = 1;
    else if (parentTurn === 'b') mate = -1;
    else mate = undefined;
  } else if (mate !== undefined && Number.isFinite(mate)) {
    if (mate > 0) {
      mate = parentTurn === 'b' ? mate : mate + 1;
    } else if (mate < 0) {
      mate = parentTurn === 'w' ? mate : mate - 1;
    }
  }
  const pv = [forcedUci, ...(Array.isArray(afterEval.pv) ? afterEval.pv : [])];
  const reportedDepth = Number(afterEval.depth) || depth;
  return {
    rawCp,
    ...(mate !== undefined ? { mate } : {}),
    score: formatEvalScore(rawCp, mate, 1),
    bestMove: forcedUci,
    bestMoveUci: forcedUci,
    pv,
    alternatives: [{
      rank: 1,
      rawCp,
      ...(mate !== undefined ? { mate } : {}),
      bestMoveUci: forcedUci,
      depth: reportedDepth,
      pv
    }],
    depth: reportedDepth,
    consistentDepth: reportedDepth,
    multiPvCount: 1,
    forcedMoveDerived: true,
    ...(afterEval.forcedCycle ? { forcedCycle: true } : {}),
    engineName: afterEval.engineName || 'Stockfish 19 (Browser)'
  };
}

async function runWorkQueue(items, concurrency, workerFn, signal) {
  if (!items.length) return [];
  const limit = Math.max(1, Math.min(concurrency || 1, items.length));
  // Partition items into contiguous game-order chunks (one per worker lane) so
  // each Stockfish worker evaluates adjacent plies sequentially (ply i -> i+1)
  // and maximizes transposition-table (Hash) hit rate. When a worker finishes
  // its chunk early, it steals from the tail of the largest remaining chunk.
  const chunks = [];
  const baseSize = Math.floor(items.length / limit);
  const remainder = items.length % limit;
  let offset = 0;
  for (let lane = 0; lane < limit; lane += 1) {
    const size = baseSize + (lane < remainder ? 1 : 0);
    chunks.push({ next: offset, end: offset + size });
    offset += size;
  }

  let stopped = false;
  let firstError = null;
  const results = new Array(items.length);

  const claimIndex = (lane) => {
    const own = chunks[lane];
    if (own.next < own.end) {
      const idx = own.next;
      own.next += 1;
      return idx;
    }
    let donor = null;
    let maxRemaining = 0;
    for (let i = 0; i < chunks.length; i += 1) {
      const remaining = chunks[i].end - chunks[i].next;
      if (remaining > maxRemaining) {
        maxRemaining = remaining;
        donor = chunks[i];
      }
    }
    if (!donor || maxRemaining <= 0) return -1;
    donor.end -= 1;
    return donor.end;
  };

  const runners = Array.from({ length: limit }, async (_, lane) => {
    while (!stopped) {
      if (signal?.aborted) {
        const abortErr = new Error('Analysis cancelled');
        abortErr.name = 'AbortError';
        if (!stopped) {
          stopped = true;
          firstError = abortErr;
        }
        break;
      }
      const idx = claimIndex(lane);
      if (idx === -1) break;
      try {
        results[idx] = await workerFn(items[idx], idx, lane);
      } catch (error) {
        if (!stopped) {
          stopped = true;
          firstError = error;
        }
        break;
      }
    }
  });
  await Promise.all(runners);
  if (stopped) throw firstError;
  return results;
}

// Transposition-table affinity queue for Pass 2: routes each verification
// position back to the worker lane whose Hash table already contains its
// depth-14 search tree from Pass 1, ordering heavier MultiPV=3 tasks first to
// avoid straggler tails and minimize MultiPV option switches. Idle lanes steal
// from the largest remaining donor lane so CPU saturation stays near 100%.
async function runAffinityWorkQueue(items, concurrency, preferredLaneFn, workerFn, signal) {
  if (!items.length) return [];
  const limit = Math.max(1, Math.min(concurrency || 1, items.length));
  const laneBuckets = Array.from({ length: limit }, () => []);
  items.forEach((item, idx) => {
    const rawLane = typeof preferredLaneFn === 'function' ? preferredLaneFn(item, idx) : null;
    const lane = Number.isInteger(rawLane) && rawLane >= 0 ? (rawLane % limit) : (idx % limit);
    laneBuckets[lane].push({ item, idx });
  });
  for (const bucket of laneBuckets) {
    bucket.sort((a, b) => (Number(b.item.multiPv) || 1) - (Number(a.item.multiPv) || 1));
  }
  const cursors = laneBuckets.map((bucket) => ({ next: 0, end: bucket.length }));

  let stopped = false;
  let firstError = null;
  const results = new Array(items.length);

  const claimEntry = (lane) => {
    const own = cursors[lane];
    if (own.next < own.end) {
      const entry = laneBuckets[lane][own.next];
      own.next += 1;
      return entry;
    }
    let donorLane = -1;
    let maxRemaining = 0;
    for (let i = 0; i < limit; i += 1) {
      const remaining = cursors[i].end - cursors[i].next;
      if (remaining > maxRemaining) {
        maxRemaining = remaining;
        donorLane = i;
      }
    }
    if (donorLane === -1 || maxRemaining <= 0) return null;
    cursors[donorLane].end -= 1;
    return laneBuckets[donorLane][cursors[donorLane].end];
  };

  const runners = Array.from({ length: limit }, async (_, lane) => {
    while (!stopped) {
      if (signal?.aborted) {
        const abortErr = new Error('Analysis cancelled');
        abortErr.name = 'AbortError';
        if (!stopped) {
          stopped = true;
          firstError = abortErr;
        }
        break;
      }
      const entry = claimEntry(lane);
      if (!entry) break;
      try {
        results[entry.idx] = await workerFn(entry.item, entry.idx, lane);
      } catch (error) {
        if (!stopped) {
          stopped = true;
          firstError = error;
        }
        break;
      }
    }
  });
  await Promise.all(runners);
  if (stopped) throw firstError;
  return results;
}

function isLikelyRecapture(record, index, records) {
  if (!record?.captured || index <= 0) return false;
  const prev = records?.[index - 1];
  if (!prev?.captured || !prev?.uci || !record?.uci) return false;
  return prev.uci.slice(2, 4) === record.uci.slice(2, 4);
}

function isTruePieceSacrifice(record, after) {
  if (!record?.prevFen || !record?.uci || !after) return false;
  try {
    return Boolean(classifySacrificeShape(record, after, { minMovedPieceCp: 300 }));
  } catch (_error) {
    return false;
  }
}

function needsFullMultiPvInPass2(record, initialBefore, cls, targetDepth, verificationDepth) {
  if (!cls) return 2;
  if (cls.type === 'forced' || isForcedMove(record)) return 1;
  if (cls.type === 'brilliant') return 3;
  if (['great', 'only-move'].includes(cls.type)) return 2;
  if (cls?.sharpness?.level === 'razor') return 2;
  if (cls.type === 'best' && targetDepth >= verificationDepth) return 2;
  return 1;
}

// Determines whether a non-book ply needs MultiPV (#2/#3 lines) in Stage 2
// and returns the exact { multiPv, depthOffset } required:
//  - True piece sacrifices (for Brilliant / safeAlt): full depth, MultiPV=3
//  - Non-recapture, non-decided top moves (Great / Only-Move) and contested
//    sharp non-best moves: depth - 1 (warm depth-14 Hash!), MultiPV=2.
//    Depth-1 alternatives satisfy consistentDepth (>= topLine.depth - 1) while
//    running ~4x faster than full depth MultiPV=3.
function stage2MultiPvSpec(record, index, records, before1Pv, after1Pv, cls, searchMultiPv) {
  if (!cls || cls.type === 'book' || cls.type === 'forced') return null;
  if (isForcedMove(record) || hasSingleLegalMove(record?.prevFen)) return null;
  // Real piece sacrifices always get full depth MultiPV=3 for Brilliant / safeAlt checks.
  if (Number(cls.loss || 0) <= 0.09 && isTruePieceSacrifice(record, after1Pv)) {
    return { multiPv: searchMultiPv, depthOffset: 0 };
  }
  const isTop = ['brilliant', 'great', 'only-move', 'best'].includes(cls.type)
    || Boolean(record?.uci && before1Pv?.bestMoveUci && record.uci === before1Pv.bestMoveUci);
  if (isTop) {
    // Recaptures and already-decided positions cannot qualify for Great/Only-Move.
    if (isLikelyRecapture(record, index, records)) return null;
    const winBefore = Number(cls.winBefore);
    const winAfter = Number(cls.winAfter);
    if (Number.isFinite(winBefore) && winBefore > 0.90) return null;
    if (Number.isFinite(winAfter) && winAfter < 0.22) return null;
    return { multiPv: Math.min(2, searchMultiPv), depthOffset: -1 };
  }
  // Sharpness damping only affects contested positions near the accuracy/inaccuracy boundary.
  if (cls.decidedState === 'contested' && Number(cls.loss || 0) <= 0.08) {
    const sharpnessScore = Number(cls.sharpness?.score || 0);
    if (sharpnessScore >= 0.24) return { multiPv: Math.min(2, searchMultiPv), depthOffset: -1 };
  }
  return null;
}

// Tiered Pass 2 verification depth:
//  - Tier 1 (depth + 4 = 18): true brilliant / piece-sacrifice candidates
//  - Tier 2 (depth + 2 = 16): blunders, misses, mistakes, only-move,
//    razor-sharp tactics, and major swings (loss >= 10% or >= 150 CPL)
//  - Tier 3 (depth + 1 = 15): great confirmations (with MultiPV=2), inaccuracies,
//    minor boundary checks, and post-error reply confirmations on warm depth-14 Hash
function pass2DepthForMove(record, after, cls, baseDepth, verificationDepth, boundaryVerifyDepth) {
  if (!cls) return boundaryVerifyDepth;
  if (cls.type === 'forced' || isForcedMove(record)) return Math.min(boundaryVerifyDepth, baseDepth);
  if (cls.type === 'brilliant') return verificationDepth;
  if (Number(cls.loss || 0) <= 0.09 && isTruePieceSacrifice(record, after)) return verificationDepth;
  if (
    ['blunder', 'miss', 'mistake', 'only-move'].includes(cls.type)
    || cls?.sharpness?.level === 'razor'
    || Number(cls.loss || 0) >= 0.10
    || Number(cls.centipawnLoss || 0) >= 150
  ) {
    return boundaryVerifyDepth;
  }
  return Math.min(boundaryVerifyDepth, baseDepth + 1);
}

function mergeStage2Alternatives(before1Pv, stage2Res) {
  if (!before1Pv || !stage2Res) return stage2Res || before1Pv;
  if (Number(stage2Res.depth || 0) >= Number(before1Pv.depth || 0)) return stage2Res;
  const stage2Alts = Array.isArray(stage2Res.alternatives) ? stage2Res.alternatives : [];
  if (stage2Alts.length < 2) return before1Pv;
  const topAlt = before1Pv.alternatives?.[0] || {
    rank: 1,
    rawCp: before1Pv.rawCp,
    bestMoveUci: before1Pv.bestMoveUci,
    depth: before1Pv.depth,
    ...(Array.isArray(before1Pv.pv) && before1Pv.pv.length ? { pv: before1Pv.pv } : {}),
    ...(before1Pv.mate === undefined ? {} : { mate: before1Pv.mate })
  };
  const extra = stage2Alts.filter((alt) => alt?.bestMoveUci && alt.bestMoveUci !== topAlt.bestMoveUci);
  if (!extra.length) return before1Pv;
  return {
    ...before1Pv,
    alternatives: [topAlt, ...extra],
    multiPvCount: 1 + extra.length
  };
}

function mergePass1AlternativesIfConsistent(depthAfter, depthBefore) {
  if (!depthAfter || !depthBefore) return depthAfter;
  if (Array.isArray(depthAfter.alternatives) && depthAfter.alternatives.length >= 2) return depthAfter;
  const prevAlts = Array.isArray(depthBefore.alternatives) ? depthBefore.alternatives : [];
  if (prevAlts.length < 2) return depthAfter;
  if (!depthAfter.bestMoveUci || depthAfter.bestMoveUci !== depthBefore.bestMoveUci) return depthAfter;
  const afterDepth = Number(depthAfter.depth || 0);
  const topAlt = depthAfter.alternatives?.[0] || {
    rank: 1,
    rawCp: depthAfter.rawCp,
    bestMoveUci: depthAfter.bestMoveUci,
    depth: depthAfter.depth,
    ...(Array.isArray(depthAfter.pv) && depthAfter.pv.length ? { pv: depthAfter.pv } : {}),
    ...(depthAfter.mate === undefined ? {} : { mate: depthAfter.mate })
  };
  const extra = prevAlts.filter((alt) =>
    alt?.bestMoveUci
    && alt.bestMoveUci !== topAlt.bestMoveUci
    && (!Number.isFinite(alt.depth) || !afterDepth || alt.depth >= afterDepth - 1)
  );
  if (!extra.length) return depthAfter;
  return {
    ...depthAfter,
    alternatives: [topAlt, ...extra],
    multiPvCount: 1 + extra.length
  };
}

// A verified forced-mate sacrifice (for example the Opera Game 16. Qb8+, or
// any direct Queen sacrifice that the engine confirms as mate) is a unique
// mating combination, not a spare flashy sacrifice for the per-game cap.
// The cap still limits ordinary Brilliants to `maxPerGame`; protecting these
// keeps the confirmed game-ending sacrifice from being demoted.
export function isVerifiedForcedMateBrilliant(record) {
  if (record?.classification?.type !== 'brilliant') return false;
  const after = record?.engineAfter;
  if (!after) return false;
  const color = record?.color === 'b' ? 'b' : 'w';
  const afterPlayerCp = color === 'w' ? Number(after.rawCp) : -Number(after.rawCp);
  if (Number.isFinite(afterPlayerCp) && afterPlayerCp >= 9000) return true;
  const mate = Number(after.mate);
  if (Number.isFinite(mate) && mate !== 0) return color === 'w' ? mate > 0 : mate < 0;
  return false;
}

export function applyClientBrilliantCap(records, maxPerGame = CLASSIFICATION_THRESHOLDS.brilliant.maxPerGame) {
  let brilliantCount = 0;
  for (const record of records) {
    if (record.classification?.type !== 'brilliant') continue;
    if (record.classification?.baseType === 'forced' || isForcedMove(record)) {
      record.classification = { ...record.classification, type: 'forced', baseType: 'forced' };
      if (record.verification) record.verification = { ...record.verification, confirmedType: 'forced' };
      continue;
    }
    if (isVerifiedForcedMateBrilliant(record)) continue;
    brilliantCount += 1;
    if (brilliantCount <= maxPerGame) continue;
    const fallbackType = record.classification.baseType || 'best';
    record.classification = {
      ...record.classification,
      type: fallbackType,
      brilliantLimit: `Per-game Brilliant cap of ${maxPerGame}; earlier Brilliant moves were kept`
    };
    if (record.verification) {
      record.verification = { ...record.verification, confirmedType: fallbackType };
    }
  }
  return records;
}

export function parseTimeClassFromHeader(timeControl) {
  const raw = String(timeControl || '').trim();
  if (!raw || raw === '-' || raw === '?') return 'rapid';
  if (raw.includes('/')) return 'daily';
  const match = raw.match(/^(\d+)(?:\+(\d+))?$/);
  if (!match) return 'rapid';
  const base = Number(match[1]);
  const inc = Number(match[2] || 0);
  const estTotal = base + inc * 40;
  if (estTotal < 180) return 'bullet';
  if (estTotal < 600) return 'blitz';
  return 'rapid';
}

export function buildReviewSummaries(records, headers = {}, { profile, classifierProfile, fastMode = false } = {}) {
  const isChesscom = profile === 'chesscom' || classifierProfile === 'chesscom' || classifierProfile === 'chesscom-hybrid';
  const timeClass = parseTimeClassFromHeader(headers?.TimeControl);
  return ['w', 'b'].reduce((result, color) => {
    const moves = records.filter((record) => record.color === color && record.classification?.type !== 'book');
    // Forced ("Only Legal Move") plies count toward the summary but never enter
    // the ACPL denominator or accuracy, so adding/removing them leaves both
    // metrics unchanged.
    const acplMoves = moves.filter((record) => record.classification?.type !== 'forced' && !isForcedMove(record));
    const oppositeColor = color === 'w' ? 'b' : 'w';
    const playerElo = headers?.[color === 'w' ? 'WhiteElo' : 'BlackElo'];
    const opponentElo = headers?.[color === 'w' ? 'BlackElo' : 'WhiteElo'];
    const accuracy = isChesscom
      ? chesscomGameAccuracy(records, color, { playerElo, fastMode })
      : lichessGameAccuracy(records, color);
    const opponentAccuracy = isChesscom
      ? chesscomGameAccuracy(records, oppositeColor, { playerElo: opponentElo, fastMode })
      : lichessGameAccuracy(records, oppositeColor);
    result[color] = {
      accuracy,
      gameRating: isChesscom
        ? chesscomEstimateGameRating(accuracy, opponentAccuracy, playerElo, opponentElo, headers?.Result, color, { timeClass })
        : estimateGameRating(accuracy, opponentAccuracy, playerElo, opponentElo),
      performanceRating: performanceRatingFromResult(opponentElo, headers?.Result, color),
      // No eligible moves means ACPL is unknown, not a perfect 0.0 cp.
      averageCentipawnLoss: acplMoves.length
        ? Number(acplMoves.reduce((sum, record) => sum + Number(record.classification?.centipawnLoss || 0), 0) / acplMoves.length).toFixed(1)
        : null,
      counts: moves.reduce((counts, record) => {
        const type = record.classification?.type;
        if (type) counts[type] = (counts[type] || 0) + 1;
        return counts;
      }, {})
    };
    return result;
  }, {});
}

export function countEligibleSyzygyPlies(records) {
  if (!Array.isArray(records)) return 0;
  let count = 0;
  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    if (!rec?.prevFen || !rec?.uci) continue;
    if (rec.classification?.type === 'book' || rec.classification?.type === 'forced' || isForcedMove(rec)) continue;
    if (countPiecesFromFen(rec.prevFen) <= MAX_SYZYGY_PIECES) count += 1;
  }
  return count;
}

export async function reconcileReviewSyzygy(review, { signal, syzygyOptions = null } = {}) {
  if (!review || !Array.isArray(review.records)) return { review, syzygy: { enabled: true, eligible: 0, probed: 0, overridden: 0, offlineFallback: false, status: 'none' } };
  const nextRecords = review.records.map((rec) => ({
    ...rec,
    ...(rec.classification ? { classification: { ...rec.classification } } : {}),
    ...(rec.verification ? { verification: { ...rec.verification } } : {})
  }));
  const res = await applySyzygyOverridesToRecords(nextRecords, {
    signal,
    ...(syzygyOptions && typeof syzygyOptions === 'object' ? syzygyOptions : {})
  });
  const syzygy = {
    enabled: true,
    probing: false,
    ...res,
    status: res.offlineFallback ? 'offline' : (res.eligible > 0 ? 'verified' : 'none')
  };
  const classifierProfile = review.analysisSettings?.classifierProfile;
  const profile = classifierProfile === 'chesscom-hybrid' ? 'chesscom' : (classifierProfile !== 'none' ? classifierProfile : undefined);
  const fastMode = Boolean(review.analysisSettings?.fastMode);
  const summaries = buildReviewSummaries(nextRecords, review.headers || {}, { profile, classifierProfile, fastMode });
  const patchedReview = {
    ...review,
    records: nextRecords,
    summaries,
    analysisSettings: {
      ...(review.analysisSettings || {}),
      syzygy
    }
  };
  return { review: patchedReview, syzygy };
}

export async function reviewGameInClient(
  pgn,
  depth = 14,
  analyzeFn,
  {
    concurrency = 2,
    signal,
    classifierProfile,
    onProgress,
    fastMode = false,
    multiPv = fastMode ? 1 : 3,
    useHybridMl = false,
    enableSyzygy = true,
    deferSyzygy = false,
    onSyzygyUpdate = null,
    syzygyOptions = null,
    positionCache = null,
    engineVersion = 'sf19-wasm-v1',
    skipBookPlies = true,
    skipForcedMoves = true
  } = {}
) {
  if (typeof analyzeFn !== 'function') throw new TypeError('An analysis function is required');
  const isFast = Boolean(fastMode) || Number(multiPv) === 1;
  const searchMultiPv = isFast ? 1 : 3;
  const isHybridProfile = classifierProfile === 'chesscom-hybrid' || Boolean(useHybridMl) || isFast;
  const baseProfile = classifierProfile === 'chesscom-hybrid'
    ? 'chesscom'
    : (classifierProfile && classifierProfile !== 'none' ? classifierProfile : undefined);
  const profile = baseProfile;
  const game = replayPgn(pgn);
  if (!game.records.length) throw new Error('The PGN does not contain any playable moves.');
  const whiteElo = parsePlayerElo(game.headers?.WhiteElo);
  const blackElo = parsePlayerElo(game.headers?.BlackElo);
  const records = game.records.map((record) => {
    const elo = record.color === 'w' ? whiteElo : blackElo;
    return elo !== null ? { ...record, playerElo: elo } : { ...record };
  });
  const initialResults = [];

  // Precompute verified opening-book plies strictly within the contiguous
  // opening prefix starting at ply 0 (preserving full Stockfish evaluation on
  // the last book ply + first out-of-book transition ply so `prev_opp_*` and
  // transition evals stay 100% lossless). Keyed by ply index rather than bare
  // FEN so post-book transpositions back into an interior book FEN always
  // receive real Stockfish analysis.
  const bookConfig = profile ? (CLASSIFICATION_PROFILES?.[profile]?.book || null) : null;
  const canSkipTheoryBook = Boolean(skipBookPlies) && (!bookConfig || bookConfig.requireTheory !== false);
  const bookPlyFlags = records.map((_, idx) => (
    canSkipTheoryBook ? Boolean(isBookMove(records, idx, 0, bookConfig)) : false
  ));
  const bookSkippedPlies = new Set(); // ply indices in the contiguous interior book prefix
  const bookSkippedUciByPly = new Map(); // ply index -> uci
  let bookPliesSkipped = 0;
  for (let idx = 0; idx < records.length; idx += 1) {
    if (!bookPlyFlags[idx]) break;
    const interiorBook = idx + 1 < records.length && bookPlyFlags[idx + 1];
    if (interiorBook) {
      bookSkippedPlies.add(idx);
      bookSkippedUciByPly.set(idx, records[idx].uci);
      bookPliesSkipped += 1;
    }
  }

  // Precompute 1-legal-move forced positions so Stockfish never wastes search
  // time on positions with only one legal reply; their exact evaluation is
  // derived directly from the resulting child FEN.
  const forcedMoveByNormFen = new Map(); // normalizedPrevFen -> { nextFen, uci }
  let forcedPliesSkipped = 0;
  if (skipForcedMoves) {
    for (let idx = 0; idx < records.length; idx += 1) {
      const rec = records[idx];
      if (bookSkippedPlies.has(idx)) continue;
      const normPrev = normalizeTranspositionFen(rec.prevFen);
      const onlyUci = getSingleLegalMoveUci(rec.prevFen);
      if (onlyUci && onlyUci === rec.uci) {
        forcedMoveByNormFen.set(normPrev, { nextFen: rec.fen, uci: onlyUci });
        forcedPliesSkipped += 1;
      }
    }
  }

  const searchCache = new Map();
  const buildForcedCycleEvaluation = (uci, searchDepth) => {
    const bestMoveUci = String(uci || '').trim() || '(none)';
    const pv = bestMoveUci !== '(none)' ? [bestMoveUci] : [];
    return {
      rawCp: 0,
      score: formatEvalScore(0, undefined, 1),
      bestMove: bestMoveUci,
      bestMoveUci,
      pv,
      alternatives: [],
      depth: searchDepth,
      consistentDepth: searchDepth,
      multiPvCount: 0,
      forcedMoveDerived: true,
      forcedCycle: true,
      engineName: 'Terminal'
    };
  };
  const memoAnalyze = (fen, searchDepth, multiPv = 1, workerIndex = null, bookSkipUci = null) => {
    if (bookSkipUci) {
      return Promise.resolve(buildBookSkippedEvaluation(bookSkipUci, searchDepth));
    }
    const normFen = normalizeTranspositionFen(fen);
    const key = `${normFen}|${searchDepth}|${multiPv}`;
    if (searchCache.has(key)) return searchCache.get(key);
    const terminal = terminalPositionEvaluation(fen, searchDepth);
    if (terminal) {
      const resolved = Promise.resolve(terminal);
      searchCache.set(key, resolved);
      return resolved;
    }
    if (forcedMoveByNormFen.has(normFen)) {
      // Walk any contiguous forced-move chain synchronously with a `visiting`
      // Set so repetition cycles (A <-> B) resolve immediately to a neutral
      // draw instead of deadlocking on a self-referencing cached Promise.
      const chain = [];
      const visiting = new Set();
      let curFen = fen;
      let curNorm = normFen;
      while (forcedMoveByNormFen.has(curNorm)) {
        if (visiting.has(curNorm)) {
          let cycleEval = buildForcedCycleEvaluation(forcedMoveByNormFen.get(curNorm)?.uci, searchDepth);
          for (let i = chain.length - 1; i >= 0; i -= 1) {
            cycleEval = deriveForcedMoveEvaluation(cycleEval, chain[i].uci, searchDepth, chain[i].fen);
          }
          const resolved = Promise.resolve(cycleEval);
          searchCache.set(key, resolved);
          return resolved;
        }
        visiting.add(curNorm);
        const forced = forcedMoveByNormFen.get(curNorm);
        chain.push({ fen: curFen, normFen: curNorm, uci: forced.uci });
        curFen = forced.nextFen;
        curNorm = normalizeTranspositionFen(curFen);
      }
      const derived = Promise.resolve().then(async () => {
        let curEval = await memoAnalyze(curFen, searchDepth, 1, workerIndex);
        for (let i = chain.length - 1; i >= 0; i -= 1) {
          curEval = deriveForcedMoveEvaluation(curEval, chain[i].uci, searchDepth, chain[i].fen);
        }
        return curEval;
      });
      searchCache.set(key, derived);
      return derived;
    }
    if (multiPv < 3) {
      for (let widerPv = 3; widerPv > multiPv; widerPv -= 1) {
        const widerKey = `${normFen}|${searchDepth}|${widerPv}`;
        if (searchCache.has(widerKey)) {
          const projected = searchCache.get(widerKey).then((result) => ({ ...result }));
          searchCache.set(key, projected);
          return projected;
        }
      }
    }
    const search = Promise.resolve().then(async () => {
      if (positionCache && typeof positionCache.get === 'function') {
        const cached = await positionCache.get({ fen, depth: searchDepth, multiPv, engineVersion });
        if (cached) return cached;
      }
      const result = await analyzeFn(fen, searchDepth, undefined, signal, multiPv, workerIndex);
      if (positionCache && typeof positionCache.set === 'function' && !signal?.aborted) {
        await positionCache.set({ fen, depth: searchDepth, multiPv, engineVersion }, result);
      }
      return result;
    });
    searchCache.set(key, search);
    return search;
  };

  const verificationResults = new Map();
  const verificationDepth = isFast ? depth : Math.min(20, depth + 4);
  const boundaryVerifyDepth = isFast ? depth : Math.min(verificationDepth, depth + 2);
  const fenToLane = new Map();
  let finalRecords;
  let recheckedMoves = 0;
  let uncertainMoves = 0;
  let engineName = 'Stockfish 19 (Browser)';

  try {
    let completedPositions = 0;
    // Stage 1: Fast 1-PV full-game scan across all parallel workers.
    // Every position gets exact depth-14 rank-1 rawCp and bestMoveUci while
    // warming each worker's Hash table for its contiguous slice of the game.
    const allPass1Tasks = [
      ...records.map((record, idx) => {
        const prev = idx > 0 ? records[idx - 1] : null;
        return {
          fen: record.prevFen,
          multiPv: 1,
          ply: idx,
          moveNumber: prev ? Math.floor((idx - 1) / 2) + 1 : 1,
          color: prev ? prev.color : 'w',
          san: prev?.san || '',
          uci: prev?.uci || ''
        };
      }),
      {
        fen: records[records.length - 1].fen,
        multiPv: 1,
        ply: records.length,
        moveNumber: Math.floor((records.length - 1) / 2) + 1,
        color: records[records.length - 1]?.color || 'b',
        san: records[records.length - 1]?.san || '',
        uci: records[records.length - 1]?.uci || ''
      }
    ];
    // Exclude zero-cost skipped FENs (interior opening book + 1-legal-move forced
    // positions) before contiguous chunk partitioning so all worker lanes share
    // real Stockfish work evenly.
    const pass1Tasks = allPass1Tasks.filter((task) => {
      if (bookSkippedPlies.has(task.ply)) return false;
      const norm = normalizeTranspositionFen(task.fen);
      return !forcedMoveByNormFen.has(norm);
    });
    const totalPositions = pass1Tasks.length;
    await runWorkQueue(pass1Tasks, concurrency, async (task, _idx, lane) => {
      fenToLane.set(task.fen, lane);
      onProgress?.({
        phase: 'initial',
        state: 'evaluating',
        done: completedPositions,
        total: totalPositions,
        fen: task.fen,
        ply: task.ply,
        moveNumber: task.moveNumber,
        color: task.color,
        san: task.san,
        uci: task.uci,
        depth
      });
      const res = await memoAnalyze(task.fen, depth, task.multiPv, lane);
      completedPositions += 1;
      onProgress?.({
        phase: 'initial',
        state: 'evaluated',
        done: completedPositions,
        total: totalPositions,
        fen: task.fen,
        ply: task.ply,
        moveNumber: task.moveNumber,
        color: task.color,
        san: task.san,
        uci: task.uci,
        score: res?.score || '',
        bestMoveUci: res?.bestMoveUci || res?.bestMove || '',
        depth: res?.depth || depth
      });
      return res;
    }, signal);

    // Preliminary classification from Stage 1 1-PV results.
    for (let index = 0; index < records.length; index += 1) {
      const record = records[index];
      const before = await memoAnalyze(record.prevFen, depth, 1, null, bookSkippedUciByPly.get(index) || null);
      const after = await memoAnalyze(record.fen, depth, 1, null, bookSkippedUciByPly.get(index + 1) || null);
      const classification = classifyMove(record, index, records, before, after, profile);
      initialResults[index] = { before, after, classification };
      records[index] = { ...record, engineBefore: before, engineAfter: after, classification };
    }

    // Stage 2 (Standard MultiPV): run targeted MultiPV on the same worker lane
    // (warm depth-14 Hash!) ONLY for plies where #2/#3 lines can affect
    // great / only-move / brilliant / sharpness / hybrid Tri-Blend.
    const multiPvUpgradedFens = new Map();
    if (!isFast && searchMultiPv > 1) {
      const multiPvMap = new Map();
      const scheduleStage2 = (record, index, spec) => {
        const targetDepth = Math.max(8, depth + (spec.depthOffset || 0));
        const existing = multiPvMap.get(record.prevFen);
        const resolvedPv = Math.max(existing?.multiPv || 0, spec.multiPv);
        const resolvedDepth = Math.max(existing?.targetDepth || 0, targetDepth);
        const prev = index > 0 ? records[index - 1] : null;
        multiPvMap.set(record.prevFen, {
          fen: record.prevFen,
          multiPv: resolvedPv,
          targetDepth: resolvedDepth,
          ply: index,
          moveNumber: prev ? Math.floor((index - 1) / 2) + 1 : 1,
          color: prev ? prev.color : 'w',
          san: prev?.san || '',
          uci: prev?.uci || ''
        });
      };
      for (let index = 0; index < records.length; index += 1) {
        const record = records[index];
        const init = initialResults[index];
        const spec = stage2MultiPvSpec(record, index, records, init?.before, init?.after, init?.classification, searchMultiPv);
        if (!spec) continue;
        scheduleStage2(record, index, spec);
      }
      // Guarantee enough MultiPV plies for hybrid Tri-Blend auto-detection on short games.
      const minMultiPvPlies = Math.min(2, records.length);
      if (multiPvMap.size < minMultiPvPlies) {
        for (let index = 0; index < records.length && multiPvMap.size < minMultiPvPlies; index += 1) {
          const record = records[index];
          if (initialResults[index]?.classification?.type === 'book') continue;
          if (initialResults[index]?.classification?.type === 'forced' || isForcedMove(record)) continue;
          if (!multiPvMap.has(record.prevFen)) {
            scheduleStage2(record, index, { multiPv: Math.min(2, searchMultiPv), depthOffset: -1 });
          }
        }
      }
      const multiPvTasks = [...multiPvMap.values()];
      if (multiPvTasks.length > 0) {
        let multiPvDone = 0;
        await runAffinityWorkQueue(
          multiPvTasks,
          concurrency,
          (task) => fenToLane.get(task.fen),
          async (task, _idx, lane) => {
            onProgress?.({
              phase: 'multipv',
              state: 'evaluating',
              done: multiPvDone,
              total: multiPvTasks.length,
              fen: task.fen,
              ply: task.ply,
              moveNumber: task.moveNumber,
              color: task.color,
              san: task.san,
              uci: task.uci,
              depth: task.targetDepth
            });
            const res = await memoAnalyze(task.fen, task.targetDepth, task.multiPv, lane);
            multiPvUpgradedFens.set(task.fen, { depth: task.targetDepth, multiPv: task.multiPv });
            multiPvDone += 1;
            onProgress?.({
              phase: 'multipv',
              state: 'evaluated',
              done: multiPvDone,
              total: multiPvTasks.length,
              fen: task.fen,
              ply: task.ply,
              moveNumber: task.moveNumber,
              color: task.color,
              san: task.san,
              uci: task.uci,
              score: res?.score || '',
              bestMoveUci: res?.bestMoveUci || res?.bestMove || '',
              depth: res?.depth || task.targetDepth
            });
            return res;
          },
          signal
        );
        for (let index = 0; index < records.length; index += 1) {
          const record = records[index];
          const upgraded = multiPvUpgradedFens.get(record.prevFen);
          if (!upgraded) continue;
          const stage2Res = await memoAnalyze(record.prevFen, upgraded.depth, upgraded.multiPv);
          const before = mergeStage2Alternatives(initialResults[index].before, stage2Res);
          const after = initialResults[index].after;
          const classification = classifyMove(record, index, records, before, after, profile);
          initialResults[index] = { before, after, classification };
          records[index] = { ...record, engineBefore: before, engineAfter: after, classification };
        }
      }
    }

    const recheckIndexes = isFast ? [] : records.map((_, index) => index).filter((index) => {
      const cls = initialResults[index].classification;
      if (cls?.type === 'forced' || isForcedMove(records[index])) return false;
      const isSharpTactical = cls?.sharpness?.level === 'razor' && ['inaccuracy', 'mistake', 'best'].includes(cls.type);
      return shouldRecheckMove(cls)
        || isSharpTactical
        || ['miss', 'mistake', 'blunder'].includes(initialResults[index - 1]?.classification.type);
    });

    if (recheckIndexes.length > 0) {
      // Stage 3 — Tiered Pass 2 Verification with TT Worker Affinity:
      // - Critical turning points (brilliant, great, only-move, blunder, miss,
      //   mistake, razor-sharp, >=150 CPL) verify at full verificationDepth (depth+4=18).
      // - Minor boundary / quiet reply checks verify at depth+2 (16) at MultiPV=1
      //   on warm depth-14 Hash (~5x faster), escalating to depth+4 automatically
      //   if depth+2 reveals a critical move.
      const pass2Map = new Map();
      const pass2DepthByIndex = new Map();
      const pass2BeforeMultiPv = new Map();

      const schedulePass2Fen = (fen, targetDepth, desiredPv, meta) => {
        const key = `${fen}|${targetDepth}`;
        const existing = pass2Map.get(key);
        const resolvedPv = Math.max(existing?.multiPv || 0, desiredPv);
        pass2Map.set(key, {
          ...(existing || meta),
          fen,
          targetDepth,
          multiPv: resolvedPv
        });
        return resolvedPv;
      };

      // Choose the deepest tier needed per FEN (so if a FEN is shared between a
      // Tier-1 critical ply and a Tier-2 boundary ply, it is searched ONLY ONCE
      // at verificationDepth!).
      const fenMaxDepth = new Map();
      for (const index of recheckIndexes) {
        const record = records[index];
        const init = initialResults[index];
        const targetDepth = pass2DepthForMove(record, init?.after, init?.classification, depth, verificationDepth, boundaryVerifyDepth);
        pass2DepthByIndex.set(index, targetDepth);
        fenMaxDepth.set(record.prevFen, Math.max(fenMaxDepth.get(record.prevFen) || 0, targetDepth));
        fenMaxDepth.set(record.fen, Math.max(fenMaxDepth.get(record.fen) || 0, targetDepth));
      }

      for (const index of recheckIndexes) {
        const record = records[index];
        const prev = index > 0 ? records[index - 1] : null;
        const init = initialResults[index];
        const targetDepth = fenMaxDepth.get(record.prevFen) || pass2DepthByIndex.get(index) || verificationDepth;
        pass2DepthByIndex.set(index, targetDepth);
        const desiredPv = Math.min(
          searchMultiPv,
          needsFullMultiPvInPass2(record, init?.before, init?.classification, targetDepth, verificationDepth)
        );
        const resolvedPv = schedulePass2Fen(record.prevFen, targetDepth, desiredPv, {
          ply: index,
          moveNumber: prev ? Math.floor((index - 1) / 2) + 1 : 1,
          color: prev ? prev.color : 'w',
          san: prev?.san || '',
          uci: prev?.uci || ''
        });
        pass2BeforeMultiPv.set(index, resolvedPv);
      }
      for (const index of recheckIndexes) {
        const record = records[index];
        const targetDepth = fenMaxDepth.get(record.fen) || pass2DepthByIndex.get(index) || verificationDepth;
        const key = `${record.fen}|${targetDepth}`;
        if (!pass2Map.has(key)) {
          schedulePass2Fen(record.fen, targetDepth, 1, {
            ply: index + 1,
            moveNumber: Math.floor(index / 2) + 1,
            color: record.color || (index % 2 === 0 ? 'w' : 'b'),
            san: record.san || '',
            uci: record.uci || ''
          });
        }
      }

      // Sort heavier depth+4 MultiPV=3 tasks first within each lane.
      const pass2Tasks = [...pass2Map.values()].sort(
        (a, b) => ((b.targetDepth * 10 + b.multiPv) - (a.targetDepth * 10 + a.multiPv))
      );
      let verifiedPositions = 0;
      await runAffinityWorkQueue(
        pass2Tasks,
        concurrency,
        (task) => fenToLane.get(task.fen),
        async (task, _idx, lane) => {
          onProgress?.({
            phase: 'verify',
            state: 'evaluating',
            done: verifiedPositions,
            total: pass2Tasks.length,
            fen: task.fen,
            ply: task.ply,
            moveNumber: task.moveNumber,
            color: task.color,
            san: task.san,
            uci: task.uci,
            depth: task.targetDepth
          });
          const res = await memoAnalyze(task.fen, task.targetDepth, task.multiPv, lane);
          verifiedPositions += 1;
          onProgress?.({
            phase: 'verify',
            state: 'evaluated',
            done: verifiedPositions,
            total: pass2Tasks.length,
            fen: task.fen,
            ply: task.ply,
            moveNumber: task.moveNumber,
            color: task.color,
            san: task.san,
            uci: task.uci,
            score: res?.score || '',
            bestMoveUci: res?.bestMoveUci || res?.bestMove || '',
            depth: res?.depth || task.targetDepth
          });
          return res;
        },
        signal
      );

      for (const index of recheckIndexes) {
        const record = records[index];
        const beforeDepth = fenMaxDepth.get(record.prevFen) || verificationDepth;
        const afterDepth = fenMaxDepth.get(record.fen) || beforeDepth;
        const scheduledPv = pass2Map.get(`${record.prevFen}|${beforeDepth}`)?.multiPv || pass2BeforeMultiPv.get(index) || 1;
        let before = await memoAnalyze(record.prevFen, beforeDepth, scheduledPv, null, bookSkippedUciByPly.get(index) || null);
        // Safety net: if deeper MultiPV=1 unexpectedly promoted a non-best move
        // to #1 best move, upgrade this single FEN to MultiPV=2 so great /
        // only-move / brilliant detection sees consistent-depth alternatives.
        const upgradePv = Math.min(2, searchMultiPv);
        if (scheduledPv < upgradePv && before?.bestMoveUci && before.bestMoveUci === record.uci) {
          before = await memoAnalyze(record.prevFen, beforeDepth, upgradePv, fenToLane.get(record.prevFen));
        } else if (scheduledPv < searchMultiPv) {
          before = mergePass1AlternativesIfConsistent(before, initialResults[index]?.before);
        }
        const after = await memoAnalyze(record.fen, afterDepth, 1, null, bookSkippedUciByPly.get(index + 1) || null);
        verificationResults.set(index, { before, after, depth: Math.max(beforeDepth, afterDepth) });
      }
    }

    finalRecords = records.map((record) => ({ ...record }));
    let prevPlyChanged = false;
    for (let index = 0; index < finalRecords.length; index += 1) {
      const record = finalRecords[index];
      const verification = verificationResults.get(index);
      const before = verification?.before || initialResults[index].before;
      const after = verification?.after || initialResults[index].after;
      const initialClassification = initialResults[index].classification;
      const initialType = initialClassification.type;
      // Lossless skip: if this ply had no Pass 2 verification and the previous
      // ply's classification did not change, `before`, `after`, and opponent
      // previous-error context are identical to initialResults[index].
      let classification = (!verification && !prevPlyChanged)
        ? initialClassification
        : classifyMove(record, index, finalRecords, before, after, profile);

      if (initialType === 'brilliant' || classification.type === 'brilliant') {
        if (initialType !== 'brilliant' || classification.type !== 'brilliant') {
          const fallbackType = initialType !== 'brilliant'
            ? initialType
            : classification.type !== 'brilliant'
              ? classification.type
              : classification.baseType || 'best';
          classification = {
            ...classification,
            type: fallbackType,
            brilliantStability: 'Brilliant requires the same verdict at both search depths'
          };
        }
      }
      const changed = classification.type !== initialType;
      prevPlyChanged = changed;
      if (verification) recheckedMoves += 1;
      if (changed) uncertainMoves += 1;
      finalRecords[index] = {
        ...record,
        engineBefore: before,
        engineAfter: after,
        classification,
        ...(verification || changed ? {
          verification: {
            status: changed ? 'uncertain' : 'confirmed',
            initialType,
            confirmedType: classification.type,
            initialLoss: initialResults[index].classification.loss,
            confirmedLoss: classification.loss,
            ...(verification ? { depth: verification.depth || verificationDepth } : { reason: 'classification changed after a preceding move was reclassified' })
          }
        } : {})
      };
    }

    engineName = initialResults.find((result) => result?.before?.engineName && !result.before.bookSkipped)?.before.engineName || 'Stockfish 19 (Browser)';
  } finally {
    searchCache.clear();
    verificationResults.clear();
    initialResults.length = 0;
  }

  // Optional Hybrid ML refinement: Tri-Blend (MultiPV=3) or #17b Fast-Mode (1-PV)
  let hybridMode = null;
  if (isHybridProfile && (profile === 'chesscom' || isFast)) {
    const hybridClasses = classifyGameHybrid(finalRecords, {
      whiteElo: whiteElo ?? 1200,
      blackElo: blackElo ?? 1200,
      pgn,
      fastMode: isFast
    });
    for (let i = 0; i < finalRecords.length; i += 1) {
      if (hybridClasses[i]) {
        finalRecords[i] = { ...finalRecords[i], classification: hybridClasses[i] };
      }
    }
    hybridMode = hybridClasses[0]?.hybridMode || (isFast ? 'fast-1pv-seq17b' : 'triblend-phase-split');
  }

  applyClientBrilliantCap(finalRecords);

  // Remote 7-piece Syzygy WDL override with IndexedDB cache & graceful offline fallback.
  // When `deferSyzygy` is true (interactive UI), return immediately using pure-JS
  // classifications and reconcile <=7-piece tablebases asynchronously in-place.
  const eligibleSyzygy = enableSyzygy ? countEligibleSyzygyPlies(finalRecords) : 0;
  let syzygyStats = {
    enabled: Boolean(enableSyzygy),
    probing: Boolean(enableSyzygy && deferSyzygy && eligibleSyzygy > 0),
    eligible: eligibleSyzygy,
    probed: 0,
    overridden: 0,
    offlineFallback: false,
    status: !enableSyzygy || eligibleSyzygy === 0 ? 'none' : (deferSyzygy ? 'probing' : 'verified')
  };
  if (enableSyzygy && !deferSyzygy && eligibleSyzygy > 0) {
    const res = await applySyzygyOverridesToRecords(finalRecords, {
      signal,
      ...(syzygyOptions && typeof syzygyOptions === 'object' ? syzygyOptions : {})
    });
    syzygyStats = {
      enabled: true,
      probing: false,
      ...res,
      status: res.offlineFallback ? 'offline' : 'verified'
    };
  }

  const summaries = buildReviewSummaries(finalRecords, game.headers || {}, {
    profile,
    classifierProfile,
    fastMode: isFast
  });

  const reviewPayload = {
    pgn,
    headers: game.headers,
    finalFen: game.finalFen,
    analysisSettings: {
      engine: engineName,
      runtime: 'browser-worker',
      depth,
      verificationDepth,
      classificationMultiPv: searchMultiPv,
      fastMode: isFast,
      ...(hybridMode ? { hybridMode } : {}),
      syzygy: syzygyStats,
      classifierProfile: classifierProfile && classifierProfile !== 'none' ? classifierProfile : (profile || 'none'),
      ratingAdaptive: profile === 'chesscom' || classifierProfile === 'chesscom-hybrid',
      recheckedMoves,
      uncertainMoves,
      zeroCostSkips: {
        bookPliesSkipped,
        forcedPliesSkipped
      }
    },
    records: finalRecords,
    summaries
  };

  if (enableSyzygy && deferSyzygy && eligibleSyzygy > 0) {
    void reconcileReviewSyzygy(reviewPayload, { signal, syzygyOptions })
      .then(({ review: patched, syzygy }) => {
        if (!signal?.aborted) onSyzygyUpdate?.(patched, syzygy);
      })
      .catch(() => {
        const offlineSyzygy = { ...syzygyStats, probing: false, offlineFallback: true, status: 'offline' };
        if (!signal?.aborted) {
          onSyzygyUpdate?.({
            ...reviewPayload,
            analysisSettings: { ...reviewPayload.analysisSettings, syzygy: offlineSyzygy }
          }, offlineSyzygy);
        }
      });
  }

  return reviewPayload;
}

export async function deepAnalyzeInClient(
  { fen, prevFen, playedUci = '', san = '', ply = 1, depth = 20, multiPv = 3, classifierProfile = 'chesscom', playerElo } = {},
  analyzeFn,
  { signal, onUpdate } = {}
) {
  if (typeof analyzeFn !== 'function') throw new TypeError('An analysis function is required');
  const clampedDepth = Math.max(12, Math.min(24, Number(depth) || 20));
  const clampedMultiPv = Math.max(1, Math.min(3, Number(multiPv) || 3));
  const validPlayed = typeof playedUci === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(playedUci) ? playedUci : '';
  let hasPrev = false;
  if (prevFen) {
    try { new Chess(prevFen); hasPrev = true; } catch (_error) { hasPrev = false; }
  }

  const afterResult = await analyzeFn(fen, clampedDepth, onUpdate, signal, clampedMultiPv);
  const beforeResult = hasPrev && validPlayed
    ? await analyzeFn(prevFen, clampedDepth, undefined, signal, clampedMultiPv)
    : null;

  const lines = (Array.isArray(afterResult.alternatives) && afterResult.alternatives.length
    ? afterResult.alternatives
    : [{ rank: 1, rawCp: afterResult.rawCp, mate: afterResult.mate, bestMoveUci: afterResult.bestMoveUci, depth: afterResult.depth, pv: afterResult.pv || [afterResult.bestMoveUci] }]
  ).map((line, idx) => ({
    rank: line.rank || idx + 1,
    rawCp: line.rawCp,
    mate: line.mate,
    score: formatLineScore(line.rawCp, line.mate),
    depth: line.depth || afterResult.depth,
    bestMoveUci: line.bestMoveUci,
    pv: Array.isArray(line.pv) ? line.pv : (line.bestMoveUci ? [line.bestMoveUci] : []),
    pvSan: formatPvAsSan(fen, Array.isArray(line.pv) ? line.pv : [line.bestMoveUci], 8)
  }));

  let reclassification = null;
  let sacrificeShape = null;
  if (hasPrev && validPlayed && beforeResult) {
    try {
      const prevBoard = new Chess(prevFen);
      const moved = prevBoard.move({
        from: validPlayed.slice(0, 2),
        to: validPlayed.slice(2, 4),
        ...(validPlayed[4] ? { promotion: validPlayed[4] } : {})
      });
      if (moved) {
        const parsedElo = parsePlayerElo(playerElo);
        const record = {
          ply: Number(ply || 1),
          moveNumber: Math.max(1, Math.ceil(Number(ply || 1) / 2)),
          color: moved.color,
          san: san || moved.san,
          uci: validPlayed,
          captured: moved.captured,
          prevFen,
          fen: prevBoard.fen(),
          ...(parsedElo !== null ? { playerElo: parsedElo } : {})
        };
        const profile = classifierProfile && classifierProfile !== 'none' ? classifierProfile : undefined;
        const classified = classifyMoveWithProfile(record, 0, [record], beforeResult, afterResult, profile);
        const sac = classifySacrificeShape(record, afterResult, { minMovedPieceCp: 300 });
        reclassification = {
          type: classified.type,
          baseType: classified.baseType,
          cpl: classified.centipawnLoss,
          winDrop: classified.winDrop,
          ...(classified.ratingPolicy ? { ratingPolicy: classified.ratingPolicy } : {}),
          bestMoveUci: beforeResult.bestMoveUci,
          bestMoveSan: formatPvAsSan(prevFen, [beforeResult.bestMoveUci], 1)[0] || beforeResult.bestMoveUci,
          sharpness: classified.sharpness || null,
          multiPv: classified.multiPv || null,
          beforeLines: (beforeResult.alternatives || []).map((line, idx) => ({
            rank: line.rank || idx + 1,
            rawCp: line.rawCp,
            score: formatLineScore(line.rawCp, line.mate),
            bestMoveUci: line.bestMoveUci,
            pvSan: formatPvAsSan(prevFen, line.pv || [line.bestMoveUci], 6)
          }))
        };
        sacrificeShape = sac ? sac.shape : null;
      }
    } catch (_error) {
      // Keep base deep analysis even if reclassification fails.
    }
  }

  return {
    fen,
    depth: afterResult.depth || clampedDepth,
    requestedDepth: clampedDepth,
    multiPv: lines.length,
    rawCp: afterResult.rawCp,
    score: afterResult.score,
    bestMove: afterResult.bestMove,
    bestMoveUci: afterResult.bestMoveUci,
    pv: afterResult.pv || lines[0]?.pv || [],
    pvSan: lines[0]?.pvSan || [],
    lines,
    reclassification,
    sacrificeShape,
    engineName: afterResult.engineName || 'Stockfish 19 (Browser)',
    runtime: 'browser-worker'
  };
}

export async function compareMaiaInClient(
  { fen, targetElo = 1500, engineLines = [], playedUci = '' } = {},
  analyzeFn,
  fetchExplorerFn,
  { signal } = {}
) {
  const elo = clampElo(targetElo ?? 1500);
  let resolvedEngineLines = Array.isArray(engineLines) ? engineLines : [];
  const explorerPromise = typeof fetchExplorerFn === 'function'
    ? fetchExplorerFn(fen, elo, signal).catch(() => [])
    : Promise.resolve([]);

  if (!resolvedEngineLines.length && typeof analyzeFn === 'function') {
    try {
      const quick = await analyzeFn(fen, 12, undefined, signal, 3);
      resolvedEngineLines = Array.isArray(quick?.alternatives) && quick.alternatives.length
        ? quick.alternatives
        : (quick?.bestMoveUci ? [{ bestMoveUci: quick.bestMoveUci, rawCp: quick.rawCp, pv: quick.pv }] : []);
    } catch (_error) {
      // Fall back to Maia cognitive prior + explorer moves.
    }
  }
  const explorerMoves = await explorerPromise;
  const comparison = estimateMaiaMoves({
    fen,
    targetElo: elo,
    engineLines: resolvedEngineLines,
    explorerMoves,
    playedUci: String(playedUci || '').trim()
  });
  return { ...comparison, runtime: 'browser-worker' };
}

function randomUnit(random) {
  const value = Number(random());
  return Number.isFinite(value) ? Math.max(0, Math.min(0.999999999, value)) : 0;
}

function toUci(move) {
  return `${move.from}${move.to}${move.promotion || ''}`;
}

function botDialogue(persona, move) {
  if (move.san.includes('#')) return 'That should be checkmate.';
  if (move.san.includes('+')) return 'Check — let us see how you handle it.';
  if (move.flags.includes('k') || move.flags.includes('q')) return 'King to safety and connecting the rooks.';
  if (move.captured) return 'Capturing that piece shifts the balance.';
  if (persona.id === 'beginner' || persona.id === 'kid') return 'Let us see how this idea plays out.';
  if (persona.id === 'expert' || persona.id === 'captain' || persona.id === 'ghost') return 'Quietly improving the position.';
  return 'A practical move. Your turn.';
}

function adaptiveDepthForElo(elo, fallbackDepth) {
  if (!Number.isFinite(elo)) return fallbackDepth;
  if (elo <= 650) return 6;
  if (elo <= 1150) return 8;
  if (elo <= 1550) return 10;
  if (elo <= 1900) return 11;
  return 12;
}

export async function selectClientBotMove({ fen, personaId, tilt = 0, targetElo: requestedTargetElo } = {}, analyzeFn, options = {}) {
  const persona = CLIENT_BOT_PERSONAS[personaId];
  if (!persona) throw new Error(`Unknown personaId: ${personaId}`);
  if (typeof analyzeFn !== 'function') throw new TypeError('An analysis function is required');

  const game = new Chess(fen);
  if (game.isGameOver()) throw new Error('No legal moves in this position');

  const numericRequested = Number(requestedTargetElo);
  const targetElo = persona.adaptive && Number.isFinite(numericRequested)
    ? Math.max(400, Math.min(2200, Math.round(numericRequested)))
    : (persona.elo || 1500);
  const searchDepth = persona.adaptive ? adaptiveDepthForElo(targetElo, persona.depth) : persona.depth;

  const explorerPromise = typeof options.fetchExplorerFn === 'function'
    ? options.fetchExplorerFn(game.fen(), targetElo, options.signal).catch(() => [])
    : Promise.resolve([]);

  const root = await analyzeFn(game.fen(), searchDepth, undefined, options.signal, 3);
  const explorerMoves = await explorerPromise;
  const engineLines = Array.isArray(root?.alternatives) && root.alternatives.length
    ? root.alternatives
    : (root?.bestMoveUci || root?.bestMove
        ? [{ bestMoveUci: root.bestMoveUci || root.bestMove, rawCp: root.rawCp, pv: root.pv }]
        : []);

  const maiaChoice = selectMaiaBotMove({
    fen: game.fen(),
    targetElo,
    engineLines,
    explorerMoves,
    tilt,
    ...(typeof options.random === 'function' ? { random: options.random } : {})
  });
  if (!maiaChoice?.move) throw new Error('Maia bot returned no legal move');

  const resultingGame = new Chess(game.fen());
  const played = resultingGame.move({
    from: maiaChoice.move.from,
    to: maiaChoice.move.to,
    ...(maiaChoice.move.promotion ? { promotion: maiaChoice.move.promotion } : {})
  });
  if (!played) throw new Error('Maia bot selected an illegal move');

  return {
    persona: { id: persona.id, name: persona.name, style: persona.style, elo: targetElo, adaptive: Boolean(persona.adaptive) },
    move: {
      uci: toUci(played),
      san: played.san,
      from: played.from,
      to: played.to,
      ...(played.promotion ? { promotion: played.promotion } : {}),
      ...(played.captured ? { captured: played.captured } : {})
    },
    fen: resultingGame.fen(),
    rawCp: root?.rawCp ?? 0,
    maiaElo: maiaChoice.elo,
    maiaSource: maiaChoice.source,
    probability: maiaChoice.probability,
    dialogue: botDialogue(persona, played),
    runtime: 'browser-worker'
  };
}

export async function explainMoveInClient({ fen, moveUci, depth = 12 } = {}, analyzeFn, { signal } = {}) {
  const cleanFen = String(fen || '').trim();
  const uci = String(moveUci || '').trim();
  if (!cleanFen || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) {
    throw new Error('A valid position and legal move are required.');
  }
  const position = new Chess(cleanFen);
  const move = position.move({
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
    ...(uci[4] ? { promotion: uci[4] } : {})
  });
  if (!move) throw new Error('Illegal move for this position.');
  const clampedDepth = Math.max(6, Math.min(20, Number(depth) || 12));
  const before = await analyzeFn(cleanFen, clampedDepth, undefined, signal, 1);
  const after = await analyzeFn(position.fen(), clampedDepth, undefined, signal, 1);
  const sideFactor = move.color === 'w' ? 1 : -1;
  const sideGain = (Number(after.rawCp || 0) - Number(before.rawCp || 0)) * sideFactor;
  const agreesWithEngine = before.bestMoveUci === uci;
  const evidence = {
    move: move.san,
    solutionUci: uci,
    engineMove: before.bestMoveUci,
    agreesWithEngine,
    depth: clampedDepth,
    beforeWhiteScore: before.score,
    afterWhiteScore: after.score,
    sideToMove: move.color === 'w' ? 'White' : 'Black',
    positionFen: cleanFen,
    afterMoveFen: position.fen(),
    sideEvaluationChange: `${sideGain >= 0 ? '+' : ''}${(sideGain / 100).toFixed(1)}`,
    givesCheck: move.san.includes('+') || move.san.includes('#'),
    captured: move.captured || null,
    promotion: move.promotion || null
  };
  const reasons = [];
  if (evidence.givesCheck) reasons.push('It gives check, forcing the opponent to address the king threat.');
  if (evidence.captured) reasons.push(`It captures a ${evidence.captured}.`);
  if (evidence.promotion) reasons.push(`It promotes the pawn to a ${evidence.promotion}.`);
  const engineNote = agreesWithEngine
    ? `Stockfish WebWorker also selects ${move.san} as its top move at depth ${clampedDepth}.`
    : `The puzzle solution is ${move.san}; at depth ${clampedDepth}, Stockfish WebWorker prefers ${before.bestMoveUci || 'another move'}.`;
  const evaluationNote = `The evaluation for ${evidence.sideToMove} shifts from ${before.score} to ${after.score}.`;
  return {
    provider: 'local',
    explanation: [engineNote, evaluationNote, ...reasons, 'Use the analysis board to test the opponent’s strongest reply.'].join(' '),
    evidence,
    runtime: 'browser-worker'
  };
}

export function answerLocalCoachInClient({ question = '', review = null } = {}) {
  const lowered = String(question || '').trim().toLowerCase();
  const records = Array.isArray(review?.records) ? review.records : [];
  if (!records.length) {
    return {
      provider: 'local',
      reply: 'No reviewed game is loaded yet. Import and review a game first, then I can point to your biggest mistake and training priority. Until then, practise candidate moves, checks, captures, and threats in short tactics.',
      runtime: 'browser-local'
    };
  }
  const critical = records.filter((record) => ['blunder', 'mistake', 'miss'].includes(record.classification?.type));
  const biggest = [...critical].sort((a, b) => Number(b.classification?.winDrop || 0) - Number(a.classification?.winDrop || 0))[0];
  let reply = 'I can explain this review, identify your biggest error, or suggest a training priority. Ask about a move, opening, or recurring pattern.';
  if (lowered.includes('biggest') || lowered.includes('mistake') || lowered.includes('blunder')) {
    reply = biggest
      ? `Your largest reviewed problem was ${biggest.moveNumber}${biggest.color === 'w' ? '.' : '...'} ${biggest.san}, classified as ${biggest.classification.type} with a ${Number(biggest.classification.winDrop || 0).toFixed(1)}% expected-score drop. Try the position again and compare your move with ${biggest.classification.bestMove || biggest.bestMoveUci || 'the engine suggestion'}.`
      : 'No mistakes or blunders were found in the saved reviews available to me. Focus on consistency and compare positions where the evaluation changed sharply.';
  } else if (lowered.includes('opening')) {
    reply = 'Review the first move where your play leaves a familiar opening pattern. Ask what the move was trying to achieve, then compare development, center control, and king safety with the engine suggestion.';
  } else if (lowered.includes('accuracy')) {
    reply = `The current review reports ${review?.summaries?.w?.accuracy ?? '—'}% White accuracy and ${review?.summaries?.b?.accuracy ?? '—'}% Black accuracy across ${records.length} plies. Accuracy is a summary; the critical-move list explains where it was earned or lost.`;
  } else if (['improve', 'quickest', 'next', 'priority', 'train'].some((term) => lowered.includes(term))) {
    const counts = critical.reduce((result, record) => {
      const type = record.classification?.type;
      result[type] = (result[type] || 0) + 1;
      return result;
    }, {});
    const pattern = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    reply = biggest
      ? `Start with ${pattern?.[0] || biggest.classification.type} positions: this review has ${pattern?.[1] || 1} of them, and the largest evaluation drop was ${biggest.moveNumber}${biggest.color === 'w' ? '.' : '...'} ${biggest.san}. Practice that position before adding more opening memorization.`
      : 'This review has no critical errors to target. Keep reviewing your games and focus on candidate moves, checks, captures, and threats before each decision.';
  }
  return { provider: 'local', reply, runtime: 'browser-local' };
}

