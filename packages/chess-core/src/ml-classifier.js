'use strict';

// Pure-JS Hybrid Move Classifier:
//   1. MultiPV=3 Tri-Blend:
//        0.45 * softmax(z_lgb / T) + 0.35 * p_lr + 0.20 * p_gnn
//      combining Compact LightGBM (45 trees, depth 4), Multinomial Logistic
//      Regression, and #15c 2-Hop Piece-Relation Graph MLP (64x32), calibrated
//      with Regularized Phase-Split LOGO offsets (ply < 10 vs ply >= 10 ONLY
//      for excellent, good, inaccuracy, mistake; great, miss, blunder tied
//      globally; book, brilliant, best anchored at 0) + deterministic rule
//      guards (ECO book, forced single move, mate guards, V2 Brilliant).
//   2. Fast-Mode 1-PV Fallback (#17b):
//      When a game is reviewed in 1-PV fast mode (no MultiPV=2..3 alternatives),
//      routes into the compact 1-PV + [%clk] + [t-3..t+3] Sequence MLP with
//      regularized phase-split LOGO calibration.

const { Chess } = require('chess.js');
const WEIGHTS = require('./ml-weights.json');

const CLASSES = WEIGHTS.classes;
const CLASS_TO_IDX = Object.freeze(Object.fromEntries(CLASSES.map((c, i) => [c, i])));
const N_CLASSES = CLASSES.length;

const PIECE_CP = Object.freeze({ p: 100, n: 300, b: 320, r: 500, q: 900, k: 0 });
const CHAR_TO_CODE = Object.freeze({
  P: 1, N: 2, B: 3, R: 4, Q: 5, K: 6,
  p: -1, n: -2, b: -3, r: -4, q: -5, k: -6
});
const TYPE_VAL = [0, 1, 3, 3, 5, 9, 20];
const KNIGHT_DIRS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const KING_DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const BISHOP_DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
const ROOK_DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const QUEEN_DIRS = [...BISHOP_DIRS, ...ROOK_DIRS];

const PIECE_VAL_BY_CODE = [0, 100, 300, 320, 500, 900, 0];

const TRAJ_CHANNELS = [
  'ep_max_before', 'ep_max_after', 'ep_max_drop', 'log_cpl', 'mat_balance_before'
];

function sigClamp(x) {
  const z = Math.max(-30, Math.min(30, x));
  return 1 / (1 + Math.exp(-z));
}

function chesscomExpectedPointsK(elo) {
  const e = Number(elo) || 1200;
  return e <= 1000 ? 0.00225 : Math.min(0.0038, 0.00225 + 0.0028 * (e - 1000) / 1000);
}

function applyUciOnFastBoard(board, uci) {
  if (!uci || uci.length < 4) return { capturedVal: 0, movedVal: 0 };
  const f = sqFromAlg(uci.slice(0, 2));
  const t = sqFromAlg(uci.slice(2, 4));
  const p = board[f];
  const side = p > 0 ? 1 : -1;
  const cap = board[t];
  let capturedVal = PIECE_VAL_BY_CODE[Math.abs(cap)] || 0;
  if (Math.abs(p) === 1 && (f & 7) !== (t & 7) && cap === 0) {
    const epSq = (f & 56) + (t & 7);
    if (Math.abs(board[epSq]) === 1) {
      board[epSq] = 0;
      capturedVal = 100;
    }
  }
  board[t] = p;
  board[f] = 0;
  if (uci.length >= 5) {
    const promoMap = { q: 5, r: 4, b: 3, n: 2 };
    board[t] = side * (promoMap[uci[4].toLowerCase()] || 5);
  }
  if (Math.abs(p) === 6 && Math.abs((t & 7) - (f & 7)) === 2) {
    const row = f & 56;
    if ((t & 7) === 6) { board[row + 5] = board[row + 7]; board[row + 7] = 0; }
    else if ((t & 7) === 2) { board[row + 3] = board[row]; board[row] = 0; }
  }
  return { capturedVal, movedVal: PIECE_VAL_BY_CODE[Math.abs(p)] || 0 };
}

function simPvMaterialDelta(fenBefore, playedUci, replyPv) {
  const { board } = parseFenBoard(fenBefore);
  const myMove = applyUciOnFastBoard(board, playedUci);
  const toSq = sqFromAlg(String(playedUci || '').slice(2, 4));
  if (!Array.isArray(replyPv) || replyPv.length === 0) {
    return {
      pv1Loss: 0, pv2NetLoss: 0, pv4NetLoss: 0, movedHung: 0,
      movedVal: myMove.movedVal, capVal: myMove.capturedVal
    };
  }
  let netLoss = 0;
  let pv1Loss = 0;
  let pv2NetLoss = 0;
  let pv4NetLoss = 0;
  let movedHung = 0;
  const maxSteps = Math.min(4, replyPv.length);
  for (let s = 0; s < maxSteps; s += 1) {
    const u = replyPv[s];
    if (!u || u.length < 4) break;
    const uTo = sqFromAlg(u.slice(2, 4));
    const res = applyUciOnFastBoard(board, u);
    if (s % 2 === 0) {
      netLoss += res.capturedVal;
      if (s === 0) {
        pv1Loss = res.capturedVal;
        if (uTo === toSq && res.capturedVal >= 100) movedHung = 1;
      }
    } else {
      netLoss -= res.capturedVal;
    }
    if (s === 1) pv2NetLoss = netLoss;
    if (s === maxSteps - 1) pv4NetLoss = netLoss;
  }
  if (maxSteps === 1) { pv2NetLoss = netLoss; pv4NetLoss = netLoss; }
  else if (maxSteps < 4) { pv4NetLoss = netLoss; }
  return {
    pv1Loss, pv2NetLoss, pv4NetLoss, movedHung,
    movedVal: myMove.movedVal, capVal: myMove.capturedVal
  };
}

function simBestMovePv(fenBefore, bestUci, bestPv) {
  const { board } = parseFenBoard(fenBefore);
  const m0 = applyUciOnFastBoard(board, bestUci);
  let netGain2 = m0.capturedVal;
  if (Array.isArray(bestPv) && bestPv.length >= 2) {
    const res = applyUciOnFastBoard(board, bestPv[1]);
    netGain2 = m0.capturedVal - res.capturedVal;
  }
  return { bestCapVal: m0.capturedVal, bestNetGain2: netGain2 };
}

// ============================================================================
// 1. 2-HOP TYPED PIECE-RELATION GRAPH EMBEDDINGS (#15c)
// ============================================================================

function parseFenBoard(fen) {
  const board = new Int8Array(64);
  const parts = String(fen || '').split(' ');
  const rows = (parts[0] || '').split('/');
  for (let r = 0; r < 8 && r < rows.length; r += 1) {
    let c = 0;
    const row = rows[r];
    for (let i = 0; i < row.length; i += 1) {
      const ch = row[i];
      if (ch >= '1' && ch <= '8') {
        c += ch.charCodeAt(0) - 48;
      } else {
        board[r * 8 + c] = CHAR_TO_CODE[ch] || 0;
        c += 1;
      }
    }
  }
  return { board, turn: parts[1] === 'b' ? -1 : 1 };
}

function sqFromAlg(alg) {
  if (!alg || alg.length < 2) return 0;
  const f = alg.charCodeAt(0) - 97;
  const r = 8 - Number(alg[1]);
  return Math.max(0, Math.min(63, r * 8 + f));
}

function analyzeBoardGraph(fen) {
  const { board, turn } = parseFenBoard(fen);
  const pieces = [];
  for (let sq = 0; sq < 64; sq += 1) {
    if (board[sq] !== 0) pieces.push(sq);
  }
  const atkEdges = [];
  const defEdges = [];
  const xrayEdges = [];

  for (const sq of pieces) {
    const code = board[sq];
    const side = code > 0 ? 1 : -1;
    const type = Math.abs(code);
    const r = sq >> 3;
    const c = sq & 7;

    const recordTarget = (tsq) => {
      const tcode = board[tsq];
      if (tcode !== 0) {
        if ((tcode > 0 ? 1 : -1) === side) defEdges.push([sq, tsq]);
        else atkEdges.push([sq, tsq]);
      }
    };

    if (type === 1) {
      const nr = r + (side === 1 ? -1 : 1);
      if (nr >= 0 && nr < 8) {
        if (c > 0) recordTarget(nr * 8 + (c - 1));
        if (c < 7) recordTarget(nr * 8 + (c + 1));
      }
    } else if (type === 2) {
      for (const [dr, dc] of KNIGHT_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) recordTarget(nr * 8 + nc);
      }
    } else if (type === 6) {
      for (const [dr, dc] of KING_DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) recordTarget(nr * 8 + nc);
      }
    } else {
      const dirs = type === 3 ? BISHOP_DIRS : (type === 4 ? ROOK_DIRS : QUEEN_DIRS);
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        let firstSq = -1;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const tsq = nr * 8 + nc;
          if (firstSq === -1) {
            recordTarget(tsq);
            if (board[tsq] !== 0) firstSq = tsq;
          } else if (board[tsq] !== 0) {
            const c1 = board[firstSq];
            const c2 = board[tsq];
            const s1 = c1 > 0 ? 1 : -1;
            const s2 = c2 > 0 ? 1 : -1;
            if (s1 !== side && s2 !== side) {
              xrayEdges.push([sq, firstSq, tsq]);
            }
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    }
  }
  return { board, turn, pieces, atkEdges, defEdges, xrayEdges };
}

function computeTwoHopGraphReadout(g, moverSide, focusSq) {
  const a1 = new Float64Array(64);
  const d1 = new Float64Array(64);
  const o1 = new Float64Array(64);
  const s1 = new Float64Array(64);
  const x1 = new Float64Array(64);

  for (const [u, v] of g.atkEdges) {
    a1[v] += Math.min(9, TYPE_VAL[Math.abs(g.board[u])]);
    o1[u] += Math.min(9, TYPE_VAL[Math.abs(g.board[v])]);
  }
  for (const [u, v] of g.defEdges) {
    d1[v] += Math.min(9, TYPE_VAL[Math.abs(g.board[u])]);
    s1[u] += Math.min(9, TYPE_VAL[Math.abs(g.board[v])]);
  }
  for (const [, mid, back] of g.xrayEdges) {
    x1[mid] += 1;
    x1[back] += 0.5;
  }

  const a2Sum = new Float64Array(64);
  const a2Cnt = new Uint8Array(64);
  const o2Sum = new Float64Array(64);
  const o2Cnt = new Uint8Array(64);
  const d2Sum = new Float64Array(64);
  const d2Cnt = new Uint8Array(64);

  for (const [u, v] of g.atkEdges) {
    a2Sum[v] += (d1[u] - a1[u]);
    a2Cnt[v] += 1;
    o2Sum[u] += (a1[v] - d1[v]);
    o2Cnt[u] += 1;
  }
  for (const [u, v] of g.defEdges) {
    d2Sum[v] += (d1[u] - a1[u]);
    d2Cnt[v] += 1;
  }

  const a2 = (sq) => (a2Cnt[sq] ? a2Sum[sq] / a2Cnt[sq] : 0);
  const o2 = (sq) => (o2Cnt[sq] ? o2Sum[sq] / o2Cnt[sq] : 0);
  const d2 = (sq) => (d2Cnt[sq] ? d2Sum[sq] / d2Cnt[sq] : 0);

  let ownAtkSum = 0;
  let oppAtkSum = 0;
  let ownDefSum = 0;
  let oppDefSum = 0;
  let ownLooseDef = 0;
  let oppLooseDef = 0;
  let ownXray = 0;
  let oppXray = 0;
  let maxOwnVuln = 0;
  let maxOppVuln = 0;

  for (const sq of g.pieces) {
    const c = g.board[sq];
    const side = c > 0 ? 1 : -1;
    const val = Math.min(9, TYPE_VAL[Math.abs(c)]);
    const vuln = Math.max(0, a1[sq] - d1[sq]) * (val / 9);
    const loose = (d2Cnt[sq] > 0 && d2(sq) < -2) ? 1 : 0;
    if (side === moverSide) {
      ownAtkSum += o1[sq];
      ownDefSum += d1[sq];
      ownLooseDef += loose;
      ownXray += x1[sq];
      if (vuln > maxOwnVuln) maxOwnVuln = vuln;
    } else {
      oppAtkSum += o1[sq];
      oppDefSum += d1[sq];
      oppLooseDef += loose;
      oppXray += x1[sq];
      if (vuln > maxOppVuln) maxOppVuln = vuln;
    }
  }
  const nP = Math.max(1, g.pieces.length);
  return {
    mp_a1: a1[focusSq], mp_d1: d1[focusSq], mp_o1: o1[focusSq], mp_s1: s1[focusSq],
    mp_a2: a2(focusSq), mp_o2: o2(focusSq), mp_d2: d2(focusSq),
    ownAtkSum, oppAtkSum, ownDefSum, oppDefSum,
    ownLooseDef, oppLooseDef, ownXray, oppXray,
    maxOwnVuln, maxOppVuln,
    edgeDensity: (g.atkEdges.length + g.defEdges.length) / nP
  };
}

function extractPieceGraphFeatures(prevFen, fen, uci) {
  const g0 = analyzeBoardGraph(prevFen);
  const g1 = analyzeBoardGraph(fen);
  const moverSide = g0.turn;
  const fromSq = sqFromAlg(String(uci || '').slice(0, 2));
  const toSq = sqFromAlg(String(uci || '').slice(2, 4));
  const gf0 = computeTwoHopGraphReadout(g0, moverSide, fromSq);
  const gf1 = computeTwoHopGraphReadout(g1, moverSide, toSq);
  return {
    gnn_mp_a1: gf1.mp_a1, gnn_mp_d1: gf1.mp_d1, gnn_mp_o1: gf1.mp_o1, gnn_mp_s1: gf1.mp_s1,
    gnn_mp_a2: gf1.mp_a2, gnn_mp_o2: gf1.mp_o2, gnn_mp_d2: gf1.mp_d2,
    gnn_mp_a1_d: gf1.mp_a1 - gf0.mp_a1, gnn_mp_d1_d: gf1.mp_d1 - gf0.mp_d1,
    gnn_mp_o1_d: gf1.mp_o1 - gf0.mp_o1, gnn_mp_o2_d: gf1.mp_o2 - gf0.mp_o2,
    gnn_own_atk: gf1.ownAtkSum, gnn_opp_atk: gf1.oppAtkSum,
    gnn_own_def: gf1.ownDefSum, gnn_opp_def: gf1.oppDefSum,
    gnn_own_atk_d: gf1.ownAtkSum - gf0.ownAtkSum, gnn_opp_atk_d: gf1.oppAtkSum - gf0.oppAtkSum,
    gnn_own_loose: gf1.ownLooseDef, gnn_opp_loose: gf1.oppLooseDef,
    gnn_own_xray: gf1.ownXray, gnn_opp_xray: gf1.oppXray,
    gnn_max_own_vuln: gf1.maxOwnVuln, gnn_max_opp_vuln: gf1.maxOppVuln,
    gnn_vuln_delta: (gf1.maxOppVuln - gf1.maxOwnVuln) - (gf0.maxOppVuln - gf0.maxOwnVuln),
    gnn_edge_density: gf1.edgeDensity,
    gnn_net_pressure_d: (gf1.ownAtkSum - gf1.oppAtkSum) - (gf0.ownAtkSum - gf0.oppAtkSum)
  };
}

// ============================================================================
// 2. CLOCK PARSING & TRAJECTORY FEATURES (#17b FAST-MODE)
// ============================================================================

function parseClockSec(str) {
  const m = String(str || '').match(/(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

function parsePgnMainlineClocks(pgn) {
  if (typeof pgn !== 'string' || !pgn.includes('[%clk')) return {};
  const parts = pgn.split(/\r?\n\r?\n/);
  const body = parts.length > 1 ? parts.slice(1).join('\n\n') : pgn;
  let stripped = '';
  let depth = 0;
  let inBrace = false;
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === '{') { inBrace = true; if (depth === 0) stripped += ch; }
    else if (ch === '}') { inBrace = false; if (depth === 0) stripped += ch; }
    else if (!inBrace && ch === '(') depth += 1;
    else if (!inBrace && ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0) stripped += ch;
  }
  const clocksByPly = {};
  const tokenRe = /\{([^}]*)\}|(\$\d+)|(\d+\.{1,3})|([^\s{}()]+)/g;
  let m;
  let plyIdx = -1;
  while ((m = tokenRe.exec(stripped)) !== null) {
    const [, comment, nag, moveNum, tok] = m;
    if (moveNum || nag) continue;
    if (comment !== undefined) {
      if (plyIdx >= 0) {
        const cm = comment.match(/\[%clk\s+([^\]]+)\]/);
        if (cm) {
          const sec = parseClockSec(cm[1]);
          if (sec !== null) clocksByPly[plyIdx] = sec;
        }
      }
      continue;
    }
    if (tok && !['1-0', '0-1', '1/2-1/2', '*'].includes(tok)) {
      plyIdx += 1;
    }
  }
  return clocksByPly;
}

function buildClockFeatures(clocksArr, moveTimesArr) {
  const n = clocksArr.length;
  let initW = null;
  let initB = null;
  for (let i = 0; i < n; i += 1) {
    if (clocksArr[i] != null) {
      if (i % 2 === 0 && initW === null) initW = clocksArr[i];
      if (i % 2 === 1 && initB === null) initB = clocksArr[i];
    }
  }
  const initClock = Math.max(initW || 0, initB || 0, 1);
  const sumMt = [0, 0];
  const cntMt = [0, 0];
  const out = [];
  for (let i = 0; i < n; i += 1) {
    const sideIdx = i % 2;
    const clk = clocksArr[i];
    const has_clock = clk != null ? 1 : 0;
    let mt = moveTimesArr[i];
    if (mt == null && clk != null && i >= 2 && clocksArr[i - 2] != null) {
      mt = Math.max(0, clocksArr[i - 2] - clk);
    }
    const clock_sec = clk != null ? clk : 300;
    const move_time = mt != null ? Math.max(0, Math.min(600, mt)) : 5.0;
    const clock_ratio = has_clock ? Math.min(1.5, clock_sec / initClock) : 0.5;
    const prevClk = (i >= 2 && clocksArr[i - 2] != null) ? clocksArr[i - 2] : initClock;
    const time_pct_spent = has_clock ? Math.min(1.0, move_time / Math.max(1, prevClk)) : 0.02;
    const time_pressure_60 = (has_clock && clock_sec < 60) ? 1 : 0;
    const time_pressure_20 = (has_clock && clock_sec < 20) ? 1 : 0;
    const avgMt = cntMt[sideIdx] > 0 ? sumMt[sideIdx] / cntMt[sideIdx] : Math.max(1, move_time);
    const move_time_ratio = has_clock ? Math.min(10, move_time / Math.max(0.5, avgMt)) : 1.0;
    if (mt != null) { sumMt[sideIdx] += move_time; cntMt[sideIdx] += 1; }
    out.push({
      has_clock, clock_sec, move_time, clock_ratio,
      time_pct_spent, time_pressure_60, time_pressure_20, move_time_ratio
    });
  }
  return out;
}

// ============================================================================
// 3. PURE-JS MODEL INFERENCE (LightGBM + Temperature, LR, GNN-MLP, FastSeq-MLP)
// ============================================================================

function softmax(logits, temperature = 1.0) {
  const T = Math.max(0.25, Number(temperature) || 1.0);
  let maxV = -Infinity;
  const scaled = new Float64Array(logits.length);
  for (let i = 0; i < logits.length; i += 1) {
    const v = logits[i] / T;
    scaled[i] = v;
    if (v > maxV) maxV = v;
  }
  let sum = 0;
  const probs = new Float64Array(logits.length);
  for (let i = 0; i < logits.length; i += 1) {
    const e = Math.exp(Math.max(-40, scaled[i] - maxV));
    probs[i] = e;
    sum += e;
  }
  for (let i = 0; i < logits.length; i += 1) probs[i] /= (sum || 1);
  return probs;
}

function evalLgbTree(node, x) {
  let cur = node;
  while (Array.isArray(cur)) {
    const v = x[cur[0]];
    if (!Number.isFinite(v)) {
      cur = cur[2] === 1 ? cur[3] : cur[4];
    } else {
      cur = v <= cur[1] ? cur[3] : cur[4];
    }
  }
  return cur;
}

function predictLgbTemperatureProbs(xBase, temperature = WEIGHTS.lgbTemperature) {
  const logits = new Float64Array(N_CLASSES);
  const treesByClass = WEIGHTS.lgb.treesByClass;
  for (let c = 0; c < N_CLASSES; c += 1) {
    const trees = treesByClass[c];
    let sum = 0;
    for (let t = 0; t < trees.length; t += 1) {
      sum += evalLgbTree(trees[t], xBase);
    }
    logits[c] = sum;
  }
  return softmax(logits, temperature);
}

function predictLrProbs(xBase) {
  const { mean, scale, coef, intercept } = WEIGHTS.lr;
  const xs = new Float64Array(xBase.length);
  for (let i = 0; i < xBase.length; i += 1) {
    const s = scale[i] || 1;
    xs[i] = ((Number.isFinite(xBase[i]) ? xBase[i] : 0) - mean[i]) / s;
  }
  const logits = new Float64Array(N_CLASSES);
  for (let c = 0; c < N_CLASSES; c += 1) {
    const w = coef[c];
    let acc = intercept[c];
    for (let i = 0; i < xs.length; i += 1) acc += w[i] * xs[i];
    logits[c] = acc;
  }
  return softmax(logits, 1.0);
}

function predictMlpProbs(mlp, x) {
  const { mean, scale, W, b } = mlp;
  let cur = new Float64Array(x.length);
  for (let i = 0; i < x.length; i += 1) {
    const s = scale[i] || 1;
    cur[i] = ((Number.isFinite(x[i]) ? x[i] : 0) - mean[i]) / s;
  }
  for (let layer = 0; layer < W.length; layer += 1) {
    const mat = W[layer];
    const bias = b[layer];
    const outDim = bias.length;
    const isLast = layer === W.length - 1;
    const next = new Float64Array(outDim);
    for (let j = 0; j < outDim; j += 1) next[j] = bias[j];
    for (let i = 0; i < cur.length; i += 1) {
      const xi = cur[i];
      if (xi === 0) continue;
      const row = mat[i];
      for (let j = 0; j < outDim; j += 1) next[j] += xi * row[j];
    }
    if (!isLast) {
      for (let j = 0; j < outDim; j += 1) if (next[j] < 0) next[j] = 0;
    }
    cur = next;
  }
  return softmax(cur, 1.0);
}

/**
 * Applies Regularized Phase-Split LOGO calibration + deterministic hybrid guards
 * to a 10-class probability vector for one ply.
 *
 * Guardrail:
 * - book, brilliant, best are anchored (0 offset).
 * - great, miss, blunder offsets are tied globally across the whole game.
 * - ONLY excellent, good, inaccuracy, mistake receive separate ply < 10 vs
 *   ply >= 10 offsets (dEarly4).
 */
function applyHybridPhaseDecision(probs, {
  ply0,
  calibration,
  isEcoBook,
  isForcedSingle,
  deliveredMate,
  walkedIntoMate,
  winBeforeElo,
  isV2Brilliant
}) {
  const dGlobal = calibration.dGlobal;
  const dEarly4 = calibration.dEarly4;
  const isEarly = ply0 < WEIGHTS.phaseSplitPly;

  let bestIdx = CLASS_TO_IDX.good;
  let bestScore = -Infinity;
  for (let c = 0; c < N_CLASSES; c += 1) {
    if (c === CLASS_TO_IDX.book || c === CLASS_TO_IDX.brilliant) continue;
    const p = Math.max(1e-7, Math.min(1.0, probs[c]));
    const score = Math.log(p) + (dGlobal[c] || 0) + (isEarly ? (dEarly4[c] || 0) : 0);
    if (score > bestScore) {
      bestScore = score;
      bestIdx = c;
    }
  }

  if (isForcedSingle) return 'forced';
  if (isEcoBook) return 'book';
  if (isV2Brilliant) return 'brilliant';
  if (deliveredMate && !['best', 'great', 'brilliant'].includes(CLASSES[bestIdx])) return 'best';
  return CLASSES[bestIdx];
}

// ============================================================================
// 4. GAME-LEVEL HYBRID FEATURE EXTRACTION & CLASSIFICATION
// ============================================================================

function materialCountsFromFen(fen) {
  const placement = String(fen || '').split(' ')[0] || '';
  let wMat = 0;
  let bMat = 0;
  for (let i = 0; i < placement.length; i += 1) {
    const ch = placement[i];
    const lower = ch.toLowerCase();
    const val = PIECE_CP[lower];
    if (!val) continue;
    if (ch === lower) bMat += val;
    else wMat += val;
  }
  return { wMat, bMat, total: wMat + bMat };
}

function hasMultiPvAlternatives(records, evalsBefore) {
  const needed = Math.min(2, records.length);
  if (needed <= 0) return false;
  let multiPvCount = 0;
  for (let i = 0; i < records.length; i += 1) {
    const ev = evalsBefore[i] || records[i]?.engineBefore;
    if (Array.isArray(ev?.alternatives) && ev.alternatives.length >= 2) {
      multiPvCount += 1;
      if (multiPvCount >= needed) return true;
    }
  }
  return false;
}

function vectorFromMap(map, names) {
  const vec = new Float64Array(names.length);
  for (let i = 0; i < names.length; i += 1) {
    const v = map[names[i]];
    vec[i] = Number.isFinite(v) ? v : 0;
  }
  return vec;
}

/**
 * Classifies an entire game's `records` using the Pure-JS Hybrid Classifier.
 *
 * Automatically selects:
 * - **Tri-Blend Mode (`0.45 * p_lgb(T) + 0.35 * p_lr + 0.20 * p_gnn`)** when
 *   MultiPV=2..3 alternatives are present and `fastMode !== true`.
 * - **Fast-Mode 1-PV Fallback (`#17b` 1-PV + `[%clk]` + `[t±3]` Seq MLP)** when
 *   `fastMode === true` OR when MultiPV=2..3 alternatives are absent.
 */
function classifyGameHybrid(records, helpers, {
  evalsBefore = null,
  evalsAfter = null,
  whiteElo = 1200,
  blackElo = 1200,
  pgn = '',
  clocksByPly = null,
  fastMode = false,
  lgbTemperature = WEIGHTS.lgbTemperature
} = {}) {
  if (!Array.isArray(records) || records.length === 0) return [];
  const profile = helpers.CLASSIFICATION_PROFILES.chesscom;
  const beforeArr = evalsBefore || records.map((r) => r.engineBefore || {});
  const afterArr = evalsAfter || records.map((r) => r.engineAfter || {});
  const useFastMode = Boolean(fastMode) || !hasMultiPvAlternatives(records, beforeArr);

  // Parse clocks if PGN is provided (for #17b Fast-Mode)
  const parsedClocks = clocksByPly || parsePgnMainlineClocks(pgn);
  const clocksArr = records.map((r, i) => {
    if (Number.isFinite(Number(r.clock))) return Number(r.clock);
    if (parsedClocks && parsedClocks[i] != null) return parsedClocks[i];
    return null;
  });
  const moveTimesArr = records.map((r) => (Number.isFinite(Number(r.moveTime)) ? Number(r.moveTime) : null));
  const clockFeats = buildClockFeatures(clocksArr, moveTimesArr);

  // Pass 1: Extract per-ply features + V2 rule signals sequentially
  const enriched = records.map((r) => ({ ...r }));
  const rowMaps = [];
  const metaRows = [];
  const maxGameElo = Math.max(Number(whiteElo) || 1200, Number(blackElo) || 1200);
  const kMax = chesscomExpectedPointsK(maxGameElo);
  let prevOppEpMaxDrop = 0;
  let prevOppEpMaxBefore = 0.5;
  let prevOppEpMaxAfter = 0.5;
  let prevOppCpl = 0;
  let prevOppHungMat = 0;
  let prevEcoBook = 0;

  for (let i = 0; i < enriched.length; i += 1) {
    const rec = enriched[i];
    const before = beforeArr[i] || {};
    const after = afterArr[i] || {};
    const isWhite = rec.color === 'w';
    const sign = isWhite ? 1 : -1;
    const rawPlayerElo = rec.playerElo ?? (isWhite ? whiteElo : blackElo);
    const v2PlayerElo = Number.isFinite(Number(rawPlayerElo)) && Number(rawPlayerElo) > 0 ? Number(rawPlayerElo) : null;
    const playerElo = v2PlayerElo ?? 1200;
    const oppElo = isWhite ? (Number(blackElo) || 1200) : (Number(whiteElo) || 1200);
    const maxElo = Math.max(playerElo, oppElo, maxGameElo);
    const kMaxPly = maxElo === maxGameElo ? kMax : chesscomExpectedPointsK(maxElo);
    const kPl = chesscomExpectedPointsK(playerElo);

    const existingV2 = rec.classification;
    const canReuseV2 = Boolean(
      existingV2
      && existingV2.profile === 'chesscom'
      && (existingV2.ratingPolicy?.playerElo ?? null) === (v2PlayerElo === null ? null : Math.round(v2PlayerElo))
    );
    const v2 = canReuseV2
      ? existingV2
      : helpers.classifyMoveWithProfile(rec, i, enriched, before, after, 'chesscom', { playerElo: v2PlayerElo });
    rec.classification = v2;

    let legalMoves = 20;
    let deliveredMate = /#/.test(rec.san || '') ? 1 : 0;
    try {
      const chBefore = new Chess(rec.prevFen);
      legalMoves = chBefore.moves().length;
      if (!deliveredMate && rec.fen) {
        const chAfter = new Chess(rec.fen);
        if (chAfter.isCheckmate()) deliveredMate = 1;
      }
    } catch (_err) {
      // Keep safe defaults on malformed FENs.
    }

    const beforeCp = v2.beforeCp;
    const afterCp = deliveredMate ? (isWhite ? 10000 : -10000) : v2.afterCp;
    const beforePlayerCp = sign * beforeCp;
    const afterPlayerCp = deliveredMate ? 10000 : (sign * afterCp);
    const cplSigned = deliveredMate ? 0 : Math.max(-500, Math.min(2000, beforePlayerCp - afterPlayerCp));
    const cplRaw = deliveredMate ? 0 : Math.max(0, Math.min(2000, beforePlayerCp - afterPlayerCp));
    const cplClamped = Math.min(1000, cplRaw);

    const epMaxB = sigClamp(kMaxPly * beforePlayerCp);
    const epMaxA = deliveredMate ? 1 : sigClamp(kMaxPly * afterPlayerCp);
    const epMaxDrop = Math.max(0, epMaxB - epMaxA) * 100;
    const epPlB = sigClamp(kPl * beforePlayerCp);
    const epPlA = deliveredMate ? 1 : sigClamp(kPl * afterPlayerCp);
    const epPlDrop = Math.max(0, epPlB - epPlA) * 100;
    const ep28B = sigClamp(0.0028 * beforePlayerCp);
    const ep28A = deliveredMate ? 1 : sigClamp(0.0028 * afterPlayerCp);
    const ep28Drop = Math.max(0, ep28B - ep28A) * 100;
    const winBefore = sigClamp(0.00368208 * beforePlayerCp);
    const winAfter = deliveredMate ? 1 : sigClamp(0.00368208 * afterPlayerCp);
    const winDrop = Math.max(0, winBefore - winAfter) * 100;
    const ep20Drop = Math.max(0, sigClamp(0.0020 * beforePlayerCp) - (deliveredMate ? 1 : sigClamp(0.0020 * afterPlayerCp))) * 100;

    // Long-mate-aware mate signals (works for any mate distance, not only <= 10).
    const inferMate = (ev, whiteCp) => {
      if (ev && ev.mate !== undefined && ev.mate !== null && Number.isFinite(Number(ev.mate))) {
        return Number(ev.mate);
      }
      if (Math.abs(whiteCp) >= 5000) {
        const dist = Math.max(1, Math.round((10000 - Math.abs(whiteCp)) / 100));
        return whiteCp > 0 ? dist : -dist;
      }
      return null;
    };
    const mBRaw = inferMate(before, beforeCp);
    const mARaw = deliveredMate ? (isWhite ? 1 : -1) : inferMate(after, afterCp);
    const mB = mBRaw != null ? sign * mBRaw : null;
    const mA = mARaw != null ? sign * mARaw : null;
    const mateBSign = mB == null ? 0 : (mB >= 0 ? 1 : -1);
    const mateASign = mA == null ? 0 : (mA >= 0 ? 1 : -1);
    const mateBInv = mB == null ? 0 : (mB === 0 ? 1 : 1 / mB);
    const mateAInv = mA == null ? 0 : (mA === 0 ? 1 : 1 / mA);
    const missedMate = (mateBSign > 0 && mateASign <= 0 && !deliveredMate) ? 1 : 0;
    const walkedIntoMate = (mateBSign >= 0 && mateASign < 0) ? 1 : 0;
    const preservedMate = (mateBSign > 0 && (mateASign > 0 || deliveredMate)) ? 1 : 0;

    const alts = Array.isArray(before.alternatives) ? before.alternatives : [];
    const bestUci = before.bestMoveUci || alts[0]?.bestMoveUci || '';
    const bestPv = (Array.isArray(before.pv) && before.pv.length ? before.pv : alts[0]?.pv) || [];
    const isForcedSingle = (legalMoves === 1
      || v2.type === 'forced'
      || rec.forcedMoveDerived === true
      || rec.engineBefore?.forcedMoveDerived === true
      || before?.forcedMoveDerived === true) ? 1 : 0;
    const isTop1 = (rec.uci === bestUci || isForcedSingle === 1) ? 1 : 0;
    const isTop2 = (!isTop1 && alts[1] && alts[1].bestMoveUci === rec.uci) ? 1 : 0;
    const isTop3 = (!isTop1 && !isTop2 && alts[2] && alts[2].bestMoveUci === rec.uci) ? 1 : 0;
    const playedRank = isTop1 ? 1 : isTop2 ? 2 : isTop3 ? 3 : 4;

    const alt2Cp = (alts[1] && Number.isFinite(alts[1].rawCp)) ? sign * alts[1].rawCp : null;
    const alt3Cp = (alts[2] && Number.isFinite(alts[2].rawCp)) ? sign * alts[2].rawCp : null;
    const alt2GapCp = alt2Cp != null ? Math.max(0, Math.min(2000, beforePlayerCp - alt2Cp)) : -1;
    const alt2GapEpMax = alt2Cp != null ? Math.max(0, epMaxB - sigClamp(kMaxPly * alt2Cp)) * 100 : -1;
    const alt3GapEpMax = alt3Cp != null ? Math.max(0, epMaxB - sigClamp(kMaxPly * alt3Cp)) * 100 : -1;
    const secondEpMax = alt2Cp != null ? sigClamp(kMaxPly * alt2Cp) : -1;
    const afterMinusAlt2Cp = alt2Cp != null ? Math.max(-1000, Math.min(1000, afterPlayerCp - alt2Cp)) : 0;
    const afterMinusAlt2EpMax = alt2Cp != null ? (epMaxA - sigClamp(kMaxPly * alt2Cp)) * 100 : 0;

    const replyPv = (Array.isArray(after.pv) && after.pv.length)
      ? after.pv
      : (after.bestMoveUci ? [after.bestMoveUci] : []);
    const replyMatchesPv1 = (isTop1 && bestPv.length >= 2 && replyPv.length >= 1 && replyPv[0] === bestPv[1]) ? 1 : 0;
    const cplOverAlt2Gap = alt2GapCp >= 0 ? Math.min(10, cplRaw / Math.max(5, alt2GapCp)) : 0;

    const pvSim = simPvMaterialDelta(rec.prevFen, rec.uci, replyPv);
    const bestSim = simBestMovePv(rec.prevFen, bestUci, bestPv);
    const isCapture = rec.captured || /x/.test(rec.san || '') ? 1 : 0;
    const isCheck = /[+#]/.test(rec.san || '') ? 1 : 0;
    const isPromotion = /=/.test(rec.san || '') || (rec.uci && rec.uci.length === 5) ? 1 : 0;
    const prevRec = i > 0 ? enriched[i - 1] : null;
    const prevIsCapture = prevRec && (prevRec.captured || /x/.test(prevRec.san || ''));
    const isRecapture = (isCapture && prevIsCapture && prevRec.uci && rec.uci
      && prevRec.uci.slice(2, 4) === rec.uci.slice(2, 4)) ? 1 : 0;
    const pc = materialCountsFromFen(rec.prevFen);
    const matBalanceBefore = isWhite ? (pc.wMat - pc.bMat) : (pc.bMat - pc.wMat);

    const isEcoBook = helpers.isBookMove(enriched, i, cplClamped, profile.book) ? 1 : 0;
    const savesOrTurns = ((secondEpMax >= 0 && epMaxB >= 0.42 && secondEpMax <= 0.28)
      || (secondEpMax >= 0 && epMaxB >= 0.68 && secondEpMax <= 0.54)) ? 1 : 0;

    const map = {
      before_player_cp: Math.max(-2000, Math.min(2000, beforePlayerCp)),
      after_player_cp: Math.max(-2000, Math.min(2000, afterPlayerCp)),
      abs_before_cp: Math.min(2000, Math.abs(beforePlayerCp)),
      abs_after_cp: Math.min(2000, Math.abs(afterPlayerCp)),
      cpl_signed: cplSigned,
      cpl_raw: cplRaw,
      log_cpl: Math.log1p(cplClamped),
      ep_max_before: epMaxB,
      ep_max_after: epMaxA,
      ep_max_drop: epMaxDrop,
      ep_max_drop_ratio: epMaxDrop / Math.max(5, epMaxB * 100),
      ep_pl_drop: epPlDrop,
      ep28_drop: ep28Drop,
      win_before: winBefore,
      win_after: winAfter,
      win_drop: winDrop,
      ep20_drop: ep20Drop,
      max_elo: maxElo,
      spl_ep_gt2: sigClamp((epMaxDrop - 2.0) / 0.5),
      spl_ep_gt5: sigClamp((epMaxDrop - 5.0) / 1.0),
      spl_ep_gt10: sigClamp((epMaxDrop - 10.0) / 1.8),
      spl_ep_gt20: sigClamp((epMaxDrop - 20.0) / 3.0),
      mate_b_sign: mateBSign,
      mate_a_sign: mateASign,
      mate_b_inv: mateBInv,
      mate_a_inv: mateAInv,
      missed_mate: missedMate,
      walked_into_mate: walkedIntoMate,
      preserved_mate: preservedMate,
      is_top1: isTop1,
      is_top2: isTop2,
      is_top3: isTop3,
      played_rank: playedRank,
      is_top1_cpl0: (isTop1 && cplSigned <= 0) ? 1 : 0,
      not_top1_cpl0: (!isTop1 && cplSigned <= 0) ? 1 : 0,
      top1_x_ep_max_drop: isTop1 ? epMaxDrop : 0,
      top1_x_cpl: isTop1 ? cplSigned : 0,
      alt2_gap_cp: alt2GapCp,
      alt2_gap_ep_max: alt2GapEpMax,
      alt3_gap_ep_max: alt3GapEpMax,
      after_minus_alt2_cp: afterMinusAlt2Cp,
      after_minus_alt2_ep_max: afterMinusAlt2EpMax,
      second_ep_max: secondEpMax,
      reply_matches_pv1: replyMatchesPv1,
      cpl_over_alt2_gap: cplOverAlt2Gap,
      moved_piece_cp: pvSim.movedVal,
      captured_piece_cp: pvSim.capVal,
      is_capture: isCapture,
      is_check: isCheck,
      is_promotion: isPromotion,
      is_recapture: isRecapture,
      mat_balance_before: matBalanceBefore,
      total_mat_before: pc.total,
      pv1_loss: pvSim.pv1Loss,
      pv2_net_loss: pvSim.pv2NetLoss,
      pv4_net_loss: pvSim.pv4NetLoss,
      moved_hung: pvSim.movedHung,
      net_trade_loss_pv2: pvSim.pv2NetLoss - pvSim.capVal,
      best_cap_val: bestSim.bestCapVal,
      best_net_gain2: bestSim.bestNetGain2,
      ply: i,
      ply_norm: Math.min(1, (i + 1) / 80),
      legal_moves: legalMoves,
      is_forced_single: isForcedSingle,
      is_eco_book: isEcoBook,
      is_eco_prev: prevEcoBook,
      player_elo: playerElo,
      opp_elo: oppElo,
      prev_opp_ep_max_drop: prevOppEpMaxDrop,
      prev_opp_ep_max_before: prevOppEpMaxBefore,
      prev_opp_ep_max_after: prevOppEpMaxAfter,
      prev_opp_cpl: prevOppCpl,
      prev_opp_hung_mat: prevOppHungMat,
      opp_err_unpunished_max: (prevOppEpMaxDrop >= 7.0 && epMaxDrop >= 7.0) ? 1 : 0,
      winning_collapse: (epMaxB >= 0.70 && epMaxA <= 0.55) ? 1 : 0,
      losing_collapse: (epMaxB >= 0.45 && epMaxA <= 0.25) ? 1 : 0,
      saves_or_turns: savesOrTurns,
      ...clockFeats[i]
    };

    if (!useFastMode) {
      Object.assign(map, extractPieceGraphFeatures(rec.prevFen, rec.fen, rec.uci));
    }

    const isFastMateQueenSac = Boolean(
      useFastMode
      && isForcedSingle === 0
      && isTop1 === 1
      && isCheck === 1
      && !deliveredMate
      && mateBSign > 0
      && mateASign > 0
      && (mB == null || mA == null || mA <= mB)
      && pvSim.movedVal >= 900
      && pvSim.pv2NetLoss >= 500
    );

    rowMaps.push(map);
    metaRows.push({
      v2,
      ply0: i,
      isEcoBook: isEcoBook === 1,
      isForcedSingle: isForcedSingle === 1,
      deliveredMate: deliveredMate === 1,
      walkedIntoMate: walkedIntoMate === 1,
      winBeforeElo: epMaxB,
      isV2Brilliant: v2.type === 'brilliant' || isFastMateQueenSac
    });

    prevOppEpMaxDrop = epMaxDrop;
    prevOppEpMaxBefore = epMaxB;
    prevOppEpMaxAfter = epMaxA;
    prevOppCpl = cplClamped;
    prevOppHungMat = pvSim.pv2NetLoss >= 200 ? pvSim.pv2NetLoss : 0;
    prevEcoBook = isEcoBook;
  }

  // Pass 2: Add [t-3..t+3] game trajectory window when running #17b Fast-Mode
  if (useFastMode) {
    const n = rowMaps.length;
    for (let i = 0; i < n; i += 1) {
      const m = rowMaps[i];
      for (const ch of TRAJ_CHANNELS) {
        for (const lag of [-3, -2, -1, 1, 2, 3]) {
          const j = i + lag;
          const suffix = lag > 0 ? `p${lag}` : `m${Math.abs(lag)}`;
          m[`traj_${ch}_t${suffix}`] = (j >= 0 && j < n) ? (rowMaps[j][ch] ?? 0) : 0;
        }
      }
    }
  }

  // Pass 3: Run Tri-Blend OR Fast-Mode #17b inference + Phase-Split LOGO calibration
  const [wLgb, wLr, wGnn] = WEIGHTS.blendWeights;
  const gnnFeatNames = [...WEIGHTS.features.base, ...WEIGHTS.features.gnn];
  const classifications = [];

  for (let i = 0; i < rowMaps.length; i += 1) {
    const m = rowMaps[i];
    const meta = metaRows[i];
    let probs;
    let mode;
    let calibration;

    if (useFastMode) {
      const xSeq = vectorFromMap(m, WEIGHTS.features.seq1pv);
      probs = predictMlpProbs(WEIGHTS.fastSeqMlp, xSeq);
      mode = 'fast-1pv-seq17b';
      calibration = WEIGHTS.fastCalibration;
    } else {
      const xBase = vectorFromMap(m, WEIGHTS.features.base);
      const xGnn = vectorFromMap(m, gnnFeatNames);
      const pLgb = predictLgbTemperatureProbs(xBase, lgbTemperature);
      const pLr = predictLrProbs(xBase);
      const pGnn = predictMlpProbs(WEIGHTS.gnnMlp, xGnn);
      probs = new Float64Array(N_CLASSES);
      for (let c = 0; c < N_CLASSES; c += 1) {
        probs[c] = wLgb * pLgb[c] + wLr * pLr[c] + wGnn * pGnn[c];
      }
      mode = 'triblend-phase-split';
      calibration = WEIGHTS.triCalibration;
    }

    const type = applyHybridPhaseDecision(probs, { ...meta, calibration });
    const openingInfo = type === 'book' && !meta.v2.openingName && typeof helpers.identifyOpening === 'function'
      ? helpers.identifyOpening(enriched, i)
      : null;
    const cls = {
      ...meta.v2,
      type,
      baseType: type === 'forced' ? 'forced' : (meta.v2.baseType || type),
      ...(openingInfo ? { openingName: openingInfo.name, eco: openingInfo.eco } : {}),
      profile: useFastMode ? 'chesscom-fast' : 'chesscom-hybrid',
      hybridMode: mode,
      phaseBucket: meta.ply0 < WEIGHTS.phaseSplitPly ? 'early' : 'main'
    };
    classifications.push(cls);
  }

  return classifications;
}

module.exports = {
  ML_WEIGHTS_META: Object.freeze({
    version: WEIGHTS.version,
    classes: WEIGHTS.classes,
    blendWeights: WEIGHTS.blendWeights,
    lgbTemperature: WEIGHTS.lgbTemperature,
    phaseSplitPly: WEIGHTS.phaseSplitPly,
    phaseSplitClasses: WEIGHTS.phaseSplitClasses,
    triCalibration: WEIGHTS.triCalibration,
    fastCalibration: WEIGHTS.fastCalibration
  }),
  extractPieceGraphFeatures,
  parsePgnMainlineClocks,
  predictLgbTemperatureProbs,
  predictLrProbs,
  predictMlpProbs,
  applyHybridPhaseDecision,
  classifyGameHybrid
};
