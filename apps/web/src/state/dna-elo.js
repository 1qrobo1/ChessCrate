// Chess DNA (Elo-based) and player performance profile builder.
// Converts the five core Chess DNA dimensions (Openings, Blunders, Tactics,
// Conversion, Clock) into calibrated Elo ratings relative to the player's
// rating baseline, plus builds the Last-30 streak strip, 12-week Activity
// heatmap, Rating curve, and Tactics collection from saved games/reviews.

import { isForcedMove } from '@openchesscoach/core';
import { buildDnaReport, buildDnaReportAsync } from './dna.js';
import { fallbackDimensionScore } from './dna-dimension-fallback.js';
import { buildAnalyzedGameDataset, buildAnalyzedGameDatasetAsync, cachedDetectMoveMotifs } from './dna-game-analyzer.js';
import { toBoardColor } from '../utils/featured-side.js';
import { yieldToEventLoop } from '../utils/event-loop-yield.js';
import { parseOptionalFiniteNumber } from '../utils/optional-number.js';
import eloBenchmarks from '../data/elo-benchmarks.json' with { type: 'json' };
import { poolAdjacentViolators } from './game-rating.js';
import { DEFAULT_FALLBACK_ELO } from '../config/app-constants.js';

export { fallbackDimensionScore };

const BENCHMARK_METRICS = eloBenchmarks?.metrics || {};
const BENCHMARK_BRACKETS = (Array.isArray(eloBenchmarks?.meta?.bracketKeys)
  ? eloBenchmarks.meta.bracketKeys
  : Object.keys(eloBenchmarks?.brackets || {}))
  .map((key) => ({ key, ...(eloBenchmarks?.brackets?.[key] || {}) }))
  .filter((bracket) => Number.isFinite(Number(bracket.min)) && Number.isFinite(Number(bracket.max)))
  .sort((left, right) => Number(left.min) - Number(right.min));

const METRIC_STD_FLOORS = Object.freeze({
  accuracy: 1,
  acpl: 5,
  blundersPerGame: 0.15,
  mistakesPerGame: 0.15,
  inaccuraciesPerGame: 0.15,
  missesPerGame: 0.15,
  blunderRatePerMove: 0.01,
  openingScore: 1,
  blundersScore: 1,
  tacticsScore: 1,
  conversionScore: 1,
  clockScore: 1,
  endgameScore: 1,
  overallScore: 1
});

const METRIC_RANGES = Object.freeze({
  accuracy: [0, 100],
  acpl: [0, 3000],
  blundersPerGame: [0, 200],
  mistakesPerGame: [0, 200],
  inaccuraciesPerGame: [0, 200],
  missesPerGame: [0, 200],
  blunderRatePerMove: [0, 1.5]
});

const ESTIMATE_METRIC_WEIGHTS = Object.freeze([
  ['accuracy', 1],
  ['acpl', 0.8],
  ['blundersPerGame', 0.7],
  ['mistakesPerGame', 0.4],
  ['inaccuraciesPerGame', 0.3],
  ['missesPerGame', 0.3],
  ['blunderRatePerMove', 0.3]
]);

const DNA_PILLAR_BENCHMARK_KEYS = Object.freeze({
  opening: 'openingScore',
  blunders: 'blundersScore',
  tactics: 'tacticsScore',
  conversion: 'conversionScore',
  clock: 'clockScore'
});

const PEER_DELTA_FORMATS = Object.freeze({
  accuracy: { suffix: '%', digits: 1 },
  acpl: { suffix: ' cp', digits: 0 },
  blundersPerGame: { suffix: ' blunders/game', digits: 1 },
  mistakesPerGame: { suffix: ' mistakes/game', digits: 1 },
  inaccuraciesPerGame: { suffix: ' inaccuracies/game', digits: 1 },
  missesPerGame: { suffix: ' misses/game', digits: 1 },
  blunderRatePerMove: { suffix: ' blunders/move', digits: 3 },
  openingScore: { suffix: ' pts', digits: 0 },
  blundersScore: { suffix: ' pts', digits: 0 },
  tacticsScore: { suffix: ' pts', digits: 0 },
  conversionScore: { suffix: ' pts', digits: 0 },
  clockScore: { suffix: ' pts', digits: 0 },
  endgameScore: { suffix: ' pts', digits: 0 },
  overallScore: { suffix: ' pts', digits: 0 }
});

export function bracketCenter(bracket) {
  const min = Number(bracket.min);
  const max = Number(bracket.max);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) return null;
  if (max - min >= 1000) return min + 150;
  // Inclusive bands use their true midpoint: 400-499 -> 450, 400-599 -> 500.
  return (min + max) / 2 + 0.5;
}

function metricStdFloor(metricKey) {
  return METRIC_STD_FLOORS[metricKey] ?? 1;
}

function formatTrimmedNumber(value, digits) {
  if (!Number.isFinite(value)) return '0';
  const fixed = Math.abs(value).toFixed(digits);
  return fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed;
}

function normalCdf(z) {
  if (!Number.isFinite(z)) return z > 0 ? 1 : 0;
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

function interpolateMetricStats(elo, metricKey) {
  const meta = BENCHMARK_METRICS[metricKey];
  if (!meta || !Number.isFinite(Number(elo))) return null;
  const points = [];
  for (const bracket of BENCHMARK_BRACKETS) {
    const stats = bracket[metricKey];
    if (!stats || !Number.isFinite(Number(stats.mean)) || !Number.isFinite(Number(stats.std))) continue;
    points.push({ center: bracketCenter(bracket), key: bracket.key, uniquePlayers: Number(bracket.uniquePlayers) || 0, stats });
  }
  if (!points.length) return null;
  const target = Number(elo);
  const read = (point, bracketKey) => ({
    key: metricKey,
    label: meta.label || metricKey,
    unit: meta.unit || '',
    direction: meta.direction || 'higher',
    mean: Number(point.stats.mean),
    std: Number(point.stats.std),
    median: Number.isFinite(Number(point.stats.median)) ? Number(point.stats.median) : Number(point.stats.mean),
    p10: Number.isFinite(Number(point.stats.p10)) ? Number(point.stats.p10) : Number(point.stats.mean),
    p25: Number.isFinite(Number(point.stats.p25)) ? Number(point.stats.p25) : Number(point.stats.mean),
    p75: Number.isFinite(Number(point.stats.p75)) ? Number(point.stats.p75) : Number(point.stats.mean),
    p90: Number.isFinite(Number(point.stats.p90)) ? Number(point.stats.p90) : Number(point.stats.mean),
    n: Math.max(1, Math.round(Number(point.stats.n) || 1)),
    elo: target,
    bracket: bracketKey,
    uniquePlayers: point.uniquePlayers || 0
  });
  if (target <= points[0].center) return read(points[0], points[0].key);
  const last = points[points.length - 1];
  if (target >= last.center) return read(last, last.key);
  for (let i = 0; i < points.length - 1; i += 1) {
    const left = points[i];
    const right = points[i + 1];
    if (target < left.center || target > right.center) continue;
    const span = Math.max(1e-6, right.center - left.center);
    const t = clamp((target - left.center) / span, 0, 1);
    const lerp = (a, b) => a + (b - a) * t;
    const l = left.stats;
    const r = right.stats;
    const mean = lerp(Number(l.mean), Number(r.mean));
    const fallback = (value, alt) => (Number.isFinite(Number(value)) ? Number(value) : alt);
    const std = Math.max(0, lerp(fallback(l.std, 0), fallback(r.std, 0)));
    return {
      key: metricKey,
      label: meta.label || metricKey,
      unit: meta.unit || '',
      direction: meta.direction || 'higher',
      mean,
      std,
      median: lerp(fallback(l.median, Number(l.mean)), fallback(r.median, Number(r.mean))),
      p10: lerp(fallback(l.p10, Number(l.mean)), fallback(r.p10, Number(r.mean))),
      p25: lerp(fallback(l.p25, Number(l.mean)), fallback(r.p25, Number(r.mean))),
      p75: lerp(fallback(l.p75, Number(l.mean)), fallback(r.p75, Number(r.mean))),
      p90: lerp(fallback(l.p90, Number(l.mean)), fallback(r.p90, Number(r.mean))),
      n: Math.max(1, Math.round(lerp(Number(l.n) || 1, Number(r.n) || 1))),
      elo: target,
      bracket: `${left.key}-${right.key}`,
      uniquePlayers: Math.max(left.uniquePlayers || 0, right.uniquePlayers || 0)
    };
  }
  return read(last, last.key);
}

/**
 * Returns the empirically calibrated Chess.com peer distribution for an Elo,
 * linearly interpolated between neighbouring bracket centres.
 */
export function getBenchmarkForElo(elo) {
  if (elo === null || elo === undefined || elo === '') return null;
  const target = Number(elo);
  if (!Number.isFinite(target)) return null;
  const clampedElo = clamp(target, 400, 2900);
  let nearest = null;
  let nearestDistance = Infinity;
  for (const bracket of BENCHMARK_BRACKETS) {
    const n = Number(bracket.n) || 0;
    if (n <= 0) continue;
    const center = bracketCenter(bracket);
    const inside = clampedElo >= Number(bracket.min) && clampedElo <= Number(bracket.max);
    const distance = inside ? -1 : Math.abs(clampedElo - center);
    if (distance < nearestDistance) {
      nearest = bracket;
      nearestDistance = distance;
    }
  }
  if (!nearest) return null;
  const metrics = {};
  for (const key of Object.keys(BENCHMARK_METRICS)) {
    const stats = interpolateMetricStats(clampedElo, key);
    if (stats) metrics[key] = stats;
  }
  const meta = eloBenchmarks?.meta || {};
  return {
    elo: clampedElo,
    bracket: nearest.key,
    label: nearest.label || nearest.key,
    n: Number(nearest.n) || 0,
    uniquePlayers: Number(nearest.uniquePlayers) || 0,
    metrics,
    meta: {
      source: meta.source || null,
      calibratedAt: meta.calibratedAt || null,
      engineVersion: meta.engineVersion || null,
      reviewDepth: Number.isFinite(Number(meta.reviewDepth)) ? Number(meta.reviewDepth) : null,
      timeClasses: Array.isArray(meta.timeClasses) ? [...meta.timeClasses] : [],
      totalGames: Number(meta.totalGames) || 0,
      totalPlayerSides: Number(meta.totalPlayerSides) || 0,
      totalUniquePlayers: Number(meta.totalUniquePlayers) || 0
    }
  };
}

/**
 * Scores one metric value against peers at a given Elo. Returns a percentile
 * (share of peers this value beats, 0-100), a direction-aware delta vs the
 * peer average, and an Above average / Typical / Below average tier.
 */
export function scoreMetricAgainstElo(metricValue, elo, metricKey) {
  const value = Number(metricValue);
  if (metricValue === null || metricValue === undefined || metricValue === '' || !Number.isFinite(value)) return null;
  if (typeof metricKey !== 'string' || !BENCHMARK_METRICS[metricKey]) return null;
  if (elo === null || elo === undefined || elo === '') return null;
  const targetElo = Number(elo);
  if (!Number.isFinite(targetElo)) return null;
  const clampedElo = clamp(targetElo, 400, 2900);
  const stats = interpolateMetricStats(clampedElo, metricKey);
  if (!stats || !Number.isFinite(stats.mean)) return null;
  const direction = stats.direction === 'lower' ? 'lower' : 'higher';
  const std = Math.max(stats.std, metricStdFloor(metricKey));
  const z = (value - stats.mean) / std;
  const cdf = normalCdf(z);
  const rawPercentile = direction === 'higher' ? cdf * 100 : (1 - cdf) * 100;
  const percentile = clamp(Number(rawPercentile.toFixed(1)), 0, 100);
  const topPercent = clamp(Number((100 - rawPercentile).toFixed(1)), 0.1, 99.9);
  const tier = percentile >= 60 ? 'Above average' : percentile <= 40 ? 'Below average' : 'Typical';
  const delta = value - stats.mean;
  const deltaSpec = PEER_DELTA_FORMATS[metricKey] || { suffix: ` ${stats.unit || ''}`.trimEnd(), digits: 1 };
  const deltaMagnitude = formatTrimmedNumber(delta, deltaSpec.digits);
  const deltaText = delta === 0
    ? `0${deltaSpec.suffix} vs ${Math.round(clampedElo)} avg`
    : `${delta > 0 ? '+' : '-'}${deltaMagnitude}${deltaSpec.suffix} vs ${Math.round(clampedElo)} avg`;
  const better = direction === 'higher' ? delta > 0 : delta < 0;
  return {
    metricKey,
    label: stats.label,
    unit: stats.unit,
    direction,
    elo: clampedElo,
    value,
    percentile,
    topPercent,
    tier,
    better,
    delta: Number(delta.toFixed(4)),
    deltaText,
    deltaLabel: deltaText,
    comparison: deltaText,
    peerMean: stats.mean,
    average: stats.mean,
    peerMedian: stats.median,
    peerP25: stats.p25,
    peerP75: stats.p75,
    peerStd: stats.std,
    n: stats.n,
    bracket: stats.bracket
  };
}

function sanitizeEstimateValue(metricKey, value) {
  if (!Number.isFinite(value)) return null;
  const range = METRIC_RANGES[metricKey];
  if (!range) return value;
  if (value < range[0] || value > range[1]) return null;
  return value;
}

const ESTIMATE_CURVE_EPSILON = 1e-9;

// Monotone (weighted isotonic) benchmark curves for every calibrated metric,
// aligned with each metric's usable bracket centers. Inverting these curves
// keeps metric -> Elo monotone even at extreme values, where a Gaussian
// likelihood over brackets with different standard deviations can invert.
const ESTIMATE_CURVES = (() => {
  const curves = {};
  for (const [metricKey, meta] of Object.entries(BENCHMARK_METRICS)) {
    const points = [];
    for (const bracket of BENCHMARK_BRACKETS) {
      const stats = bracket[metricKey];
      if (!stats || !Number.isFinite(Number(stats.mean))) continue;
      const center = bracketCenter(bracket);
      if (center === null) continue;
      const weight = Math.max(1, Number(stats.n) || Number(bracket.n) || 1);
      points.push({ center, mean: Number(stats.mean), weight });
    }
    if (!points.length) continue;
    const higherIsBetter = meta.direction !== 'lower';
    curves[metricKey] = {
      centers: points.map((point) => point.center),
      values: poolAdjacentViolators(points.map((point) => point.mean), points.map((point) => point.weight), higherIsBetter),
      higherIsBetter
    };
  }
  return curves;
})();

function metricEloForValue(metricKey, value) {
  const curve = ESTIMATE_CURVES[metricKey];
  const target = Number(value);
  if (!curve || !Number.isFinite(target)) return null;
  const { centers, values, higherIsBetter } = curve;
  const count = Math.min(centers.length, values.length);
  if (!count) return null;
  const sign = higherIsBetter ? 1 : -1;
  // Oriented so that larger always means "better" (non-decreasing).
  const oriented = [];
  for (let index = 0; index < count; index += 1) oriented.push(sign * values[index]);
  const y = sign * target;
  if (y <= oriented[0]) return centers[0];
  if (y >= oriented[count - 1]) return centers[count - 1];
  let left = 0;
  while (left < count && oriented[left] < y - ESTIMATE_CURVE_EPSILON) left += 1;
  if (left >= count) return centers[count - 1];
  if (Math.abs(oriented[left] - y) <= ESTIMATE_CURVE_EPSILON) {
    // Plateau (pooled brackets share one value): return the plateau midpoint.
    let right = left;
    while (right + 1 < count && Math.abs(oriented[right + 1] - oriented[left]) <= ESTIMATE_CURVE_EPSILON) right += 1;
    return (centers[left] + centers[right]) / 2;
  }
  const lower = Math.max(0, left - 1);
  const span = oriented[left] - oriented[lower];
  const ratio = span > ESTIMATE_CURVE_EPSILON ? (y - oriented[lower]) / span : 0;
  const clamped = Math.max(0, Math.min(1, ratio));
  return centers[lower] + clamped * (centers[left] - centers[lower]);
}

function estimateEloFromSingleMetric(metricKey, value) {
  if (!BENCHMARK_METRICS[metricKey]) return null;
  const elo = metricEloForValue(metricKey, value);
  if (elo === null) return null;
  return clamp(Math.round(elo / 5) * 5, 400, 2900);
}

function estimateEloFromScore(metricKey, score) {
  const value = Number(score);
  if (score === null || score === undefined || score === '' || !Number.isFinite(value)) return null;
  return estimateEloFromSingleMetric(metricKey, clamp(value, 0, 100));
}

/**
 * Estimates an empirical Chess.com Elo from playing metrics by inverting the
 * monotone benchmark curve for each available metric and taking the weighted
 * mean of those Elos. Returns null when no usable metric is supplied and
 * never returns NaN.
 */
export function estimateEloFromMetrics(metrics) {
  if (!metrics || typeof metrics !== 'object') return null;
  let weightedSum = 0;
  let weightTotal = 0;
  for (const [metricKey, weight] of ESTIMATE_METRIC_WEIGHTS) {
    const raw = metrics[metricKey];
    if (raw === null || raw === undefined || raw === '') continue;
    const value = sanitizeEstimateValue(metricKey, Number(raw));
    if (value === null) continue;
    const elo = metricEloForValue(metricKey, value);
    if (elo === null) continue;
    weightedSum += elo * weight;
    weightTotal += weight;
  }
  if (!(weightTotal > 0)) return null;
  const elo = weightedSum / weightTotal;
  if (!Number.isFinite(elo)) return null;
  return clamp(Math.round(elo / 5) * 5, 400, 2900);
}

export function getCalibrationMetadata() {
  const meta = eloBenchmarks?.meta || {};
  return {
    source: meta.source || null,
    calibratedAt: meta.calibratedAt || null,
    engineVersion: meta.engineVersion || null,
    reviewDepth: Number.isFinite(Number(meta.reviewDepth)) ? Number(meta.reviewDepth) : null,
    classifierProfile: meta.classifierProfile || null,
    timeClasses: Array.isArray(meta.timeClasses) ? [...meta.timeClasses] : [],
    totalGames: Number(meta.totalGames) || 0,
    totalPlayerSides: Number(meta.totalPlayerSides) || 0,
    totalUniquePlayers: Number(meta.totalUniquePlayers) || 0
  };
}

function summarizeProfileMetrics(items = []) {
  const totals = {
    blunders: 0,
    mistakes: 0,
    inaccuracies: 0,
    misses: 0,
    nonBookMoves: 0,
    errorGames: 0
  };
  let accuracySum = 0;
  let accuracyCount = 0;
  let acplSum = 0;
  let acplCount = 0;
  for (const item of Array.isArray(items) ? items : []) {
    const color = resolvePlayerColor(item);
    const summary = item?.review?.summaries?.[color];
    const accuracy = parseOptionalFiniteNumber(summary?.accuracy);
    if (accuracy !== null && accuracy >= 0 && accuracy <= 100) {
      accuracySum += accuracy;
      accuracyCount += 1;
    }
    const acpl = parseOptionalFiniteNumber(summary?.averageCentipawnLoss);
    if (acpl !== null && acpl >= 0) {
      acplSum += acpl;
      acplCount += 1;
    }
    const records = Array.isArray(item?.review?.records) ? item.review.records : [];
    const own = records.filter((record) => (
      record
      && record.color === color
      && record.classification
      && typeof record.classification.type === 'string'
      && record.classification.type !== 'forced'
      && !isForcedMove(record)
    ));
    if (!own.length) continue;
    totals.errorGames += 1;
    for (const record of own) {
      const type = record.classification.type;
      if (type === 'book') continue;
      totals.nonBookMoves += 1;
      if (type === 'blunder') totals.blunders += 1;
      else if (type === 'mistake') totals.mistakes += 1;
      else if (type === 'inaccuracy') totals.inaccuracies += 1;
      else if (type === 'miss') totals.misses += 1;
    }
  }
  const games = totals.errorGames;
  const finiteOrNull = (value) => (Number.isFinite(value) ? value : null);
  return {
    accuracy: accuracyCount ? finiteOrNull(Number((accuracySum / accuracyCount).toFixed(2))) : null,
    acpl: acplCount ? finiteOrNull(Number((acplSum / acplCount).toFixed(2))) : null,
    blundersPerGame: games ? Number((totals.blunders / games).toFixed(3)) : null,
    mistakesPerGame: games ? Number((totals.mistakes / games).toFixed(3)) : null,
    inaccuraciesPerGame: games ? Number((totals.inaccuracies / games).toFixed(3)) : null,
    missesPerGame: games ? Number((totals.misses / games).toFixed(3)) : null,
    blunderRatePerMove: totals.nonBookMoves ? Number((totals.blunders / totals.nonBookMoves).toFixed(4)) : null
  };
}

const PROFILE_PEER_SPECS = Object.freeze([
  { key: 'accuracy', label: 'Accuracy', format: (value) => `${Number(value).toFixed(1)}%` },
  { key: 'blundersPerGame', label: 'Blunders/game', format: (value) => formatTrimmedNumber(Number(value), 2) },
  { key: 'mistakesPerGame', label: 'Mistakes/game', format: (value) => formatTrimmedNumber(Number(value), 2) },
  { key: 'acpl', label: 'Avg centipawn loss', format: (value) => `${Math.round(Number(value))} cp` }
]);

export const DNA_PILLAR_ORDER = Object.freeze(['opening', 'blunders', 'tactics', 'conversion', 'clock']);

export const DNA_DIMENSION_LABELS = Object.freeze({
  opening: 'Openings',
  blunders: 'Blunders',
  tactics: 'Tactics',
  conversion: 'Conversion',
  clock: 'Clock'
});

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function roundTo5(value) {
  return Math.round(value / 5) * 5;
}

function parseHeaderDateMs(raw) {
  const value = String(raw || '').trim();
  const match = value.match(/^(\d{4})[.\-/](\d{2})[.\-/](\d{2})/);
  if (!match || match[1] === '????') return null;
  const ms = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(ms) ? ms : null;
}

export function gameTimestampMs(entry) {
  const explicit = Number(entry?.playedAt || entry?.endTime || entry?.createdAt || entry?.id);
  if (Number.isFinite(explicit) && explicit > 1e11) return explicit;
  if (Number.isFinite(explicit) && explicit > 1e8 && explicit < 1e11) return explicit * 1000;
  const headers = entry?.review?.headers || entry?.headers || {};
  const fromHeader = parseHeaderDateMs(headers.UTCDate || headers.Date);
  if (fromHeader !== null) return fromHeader;
  return null;
}

export function classifyTimeControl(raw) {
  const text = String(raw || '').trim().toLowerCase();
  if (!text) return 'other';
  if (text.includes('bullet')) return 'bullet';
  if (text.includes('blitz')) return 'blitz';
  if (text.includes('rapid')) return 'rapid';
  if (text.includes('classical')) return 'classical';
  if (text.includes('daily')) return 'daily';
  const minMatch = text.match(/^(\d+)\s*min/);
  if (minMatch) {
    const secs = Number(minMatch[1]) * 60;
    if (secs < 180) return 'bullet';
    if (secs < 600) return 'blitz';
    if (secs < 1800) return 'rapid';
    return 'classical';
  }
  const [baseStr, incStr = '0'] = text.split('+');
  const base = Number(baseStr);
  const inc = Number(incStr);
  if (!Number.isFinite(base) || base <= 0) return 'other';
  const total = base + (Number.isFinite(inc) ? inc : 0) * 40;
  if (total < 180) return 'bullet';
  if (total < 600) return 'blitz';
  if (total < 1800) return 'rapid';
  return 'classical';
}

export function filterDnaEntries(entries = [], { timeControl = 'all', rangeDays = 90, now = new Date() } = {}) {
  const cutoffMs = rangeDays && Number.isFinite(Number(rangeDays))
    ? now.getTime() - Number(rangeDays) * 86_400_000
    : 0;
  return (Array.isArray(entries) ? entries : []).filter((entry) => {
    const tcRaw = entry?.timeControl || entry?.review?.headers?.TimeControl || entry?.headers?.TimeControl || '';
    if (timeControl && timeControl !== 'all') {
      if (classifyTimeControl(tcRaw) !== timeControl) return false;
    }
    if (cutoffMs > 0) {
      const ts = gameTimestampMs(entry);
      if (ts !== null && ts < cutoffMs) return false;
    }
    return true;
  });
}

function resolvePlayerColor(item) {
  const explicit = toBoardColor(item?.userColor) || toBoardColor(item?.playerColor) || toBoardColor(item?.featuredSide);
  if (explicit === 'w' || explicit === 'b') return explicit;
  const username = String(item?.username || '').trim().toLowerCase();
  const headers = item?.review?.headers || item?.headers || {};
  if (username) {
    if (String(headers.White || '').trim().toLowerCase() === username) return 'w';
    if (String(headers.Black || '').trim().toLowerCase() === username) return 'b';
  }
  return 'w';
}

function outcomeForColor(result, color) {
  const clean = String(result || '').trim();
  if (clean === '1-0') return color === 'w' ? 'win' : 'loss';
  if (clean === '0-1') return color === 'w' ? 'loss' : 'win';
  if (clean === '1/2-1/2' || clean === '½-½') return 'draw';
  return null;
}

function playerEloFromHeaders(headers, color) {
  const raw = color === 'w' ? headers?.WhiteElo : headers?.BlackElo;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 100 && num <= 3500 ? Math.round(num) : null;
}

function opponentEloFromHeaders(headers, color) {
  const raw = color === 'w' ? headers?.BlackElo : headers?.WhiteElo;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 100 && num <= 3500 ? Math.round(num) : null;
}

/**
 * Maps a 0..100 performance score into a calibrated Elo rating anchored around
 * the player's baseline rating. A score of 65 tracks the baseline Elo; stronger
 * dimensions rise above baseline (up to +320 Elo) and weaker dimensions drop
 * below baseline (down to -380 Elo), clamped to [400, 2900].
 */
export function scoreToElo(score0to100, baselineElo = DEFAULT_FALLBACK_ELO) {
  if (score0to100 === null || score0to100 === undefined || score0to100 === '') return null;
  const num = Number(score0to100);
  if (!Number.isFinite(num)) return null;
  const anchor = Number.isFinite(Number(baselineElo)) && Number(baselineElo) >= 300
    ? Number(baselineElo)
    : DEFAULT_FALLBACK_ELO;
  const offset = (clamp(num, 0, 100) - 65) * 6.5;
  return clamp(roundTo5(anchor + offset), 400, 2900);
}

/**
 * Estimates percentile standing (Top X.X%) on a standard rapid/blitz chess pool
 * bell curve (mean ~860, sd ~310) for display next to the player's Elo.
 */
export function topPercentForElo(elo) {
  const rating = Number(elo);
  if (!Number.isFinite(rating) || rating <= 0) return null;
  const z = (rating - 860) / 310;
  const tail = 1 / (1 + Math.exp(1.702 * z));
  const pct = clamp(tail * 100, 0.1, 99.5);
  return pct < 10 ? Number(pct.toFixed(1)) : Math.round(pct);
}

/**
 * Builds the Last 30 Games outcome strip with win-streak flame flags.
 */
export function buildLast30Strip(games = [], library = []) {
  const combined = [];
  const seen = new Set();

  const pushEntry = (entry) => {
    const key = entry.sourceKey || entry.key || entry.id || `${entry.title}-${entry.ts}`;
    if (seen.has(key)) return;
    seen.add(key);
    if (!entry.outcome) return;
    combined.push(entry);
  };

  for (const game of Array.isArray(games) ? games : []) {
    const outcome = ['win', 'draw', 'loss'].includes(game?.outcome)
      ? game.outcome
      : outcomeForColor(game?.result, resolvePlayerColor(game));
    pushEntry({
      key: game?.key,
      sourceKey: game?.sourceKey,
      title: game?.opponent ? `vs ${game.opponent}` : game?.title || 'Game',
      outcome,
      ts: gameTimestampMs(game) || 0,
      rating: (() => {
        const raw = game?.userRating ?? game?.youRating ?? playerEloFromHeaders(game?.headers, resolvePlayerColor(game));
        return Number.isFinite(Number(raw)) && Number(raw) >= 100 ? Math.round(Number(raw)) : null;
      })()
    });
  }

  for (const item of Array.isArray(library) ? library : []) {
    const color = resolvePlayerColor(item);
    const headers = item?.review?.headers || {};
    const outcome = outcomeForColor(headers.Result, color);
    pushEntry({
      id: item?.id,
      sourceKey: item?.sourceKey,
      title: item?.title || `${headers.White || 'White'} vs ${headers.Black || 'Black'}`,
      outcome,
      ts: gameTimestampMs(item) || 0,
      rating: playerEloFromHeaders(headers, color)
    });
  }

  // Chronological oldest -> newest for the 30-tile strip
  combined.sort((a, b) => a.ts - b.ts);
  const slice = combined.slice(-30);

  let runStart = -1;
  let bestStreak = 0;
  let currentWinStreak = 0;
  const items = slice.map((item) => ({ ...item, onStreak: false }));

  for (let i = 0; i <= items.length; i += 1) {
    if (i < items.length && items[i].outcome === 'win') {
      if (runStart === -1) runStart = i;
    } else {
      if (runStart !== -1) {
        const len = i - runStart;
        if (len > bestStreak) bestStreak = len;
        if (len >= 3) {
          for (let j = runStart; j < i; j += 1) items[j].onStreak = true;
        }
        runStart = -1;
      }
    }
  }

  for (let i = items.length - 1; i >= 0; i -= 1) {
    if (items[i].outcome === 'win') currentWinStreak += 1;
    else break;
  }

  const won = items.filter((item) => item.outcome === 'win').length;
  const drawn = items.filter((item) => item.outcome === 'draw').length;
  const lost = items.filter((item) => item.outcome === 'loss').length;

  return {
    items,
    total: items.length,
    won,
    drawn,
    lost,
    bestStreak,
    currentWinStreak
  };
}

/**
 * Builds an 84-day (12-week) calendar activity heatmap showing daily games played
 * and analyzed games.
 */
export function buildActivityHeatmap(games = [], library = [], now = new Date(), days = 84) {
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const byDay = new Map();

  const dayKeyFromMs = (ms) => {
    if (!Number.isFinite(ms) || ms <= 0) return null;
    const d = new Date(ms);
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
  };

  const reviewedKeys = new Set();
  for (const item of Array.isArray(library) ? library : []) {
    if (item?.sourceKey) reviewedKeys.add(item.sourceKey);
    const key = dayKeyFromMs(gameTimestampMs(item));
    if (!key) continue;
    const bucket = byDay.get(key) || { played: 0, reviewed: 0 };
    bucket.reviewed += 1;
    bucket.played += 1;
    byDay.set(key, bucket);
  }

  for (const game of Array.isArray(games) ? games : []) {
    if (game?.sourceKey && reviewedKeys.has(game.sourceKey)) continue;
    const key = dayKeyFromMs(gameTimestampMs(game));
    if (!key) continue;
    const bucket = byDay.get(key) || { played: 0, reviewed: 0 };
    bucket.played += 1;
    byDay.set(key, bucket);
  }

  const cells = [];
  let totalPlayed = 0;
  let totalReviewed = 0;

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const dt = new Date(end.getTime() - offset * 86_400_000);
    const key = dayKeyFromMs(dt.getTime());
    const bucket = byDay.get(key) || { played: 0, reviewed: 0 };
    totalPlayed += bucket.played;
    totalReviewed += bucket.reviewed;
    const level = bucket.played === 0 ? 0 : bucket.played === 1 ? 1 : bucket.played <= 3 ? 2 : bucket.played <= 6 ? 3 : 4;
    cells.push({
      date: key,
      label: dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }),
      month: dt.toLocaleDateString(undefined, { month: 'short', timeZone: 'UTC' }),
      dayOfWeek: dt.getUTCDay(),
      played: bucket.played,
      reviewed: bucket.reviewed,
      level,
      isToday: offset === 0
    });
  }

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return {
    cells,
    weeks,
    totalPlayed,
    totalReviewed
  };
}

function matePatternLabel(motifs) {
  if (motifs.smotheredMate) return 'Smothered mate';
  if (motifs.backRank?.kind === 'backRankMate') return 'Back-rank mate';
  if (motifs.arabianMate) return 'Arabian mate';
  if (motifs.hookMate) return 'Hook mate';
  if (motifs.queenSupportMate) return 'Queen mate';
  return null;
}

/**
 * Extracts real positions from analyzed/reviewed games into the 4 Tactics
 * Collection buckets (Brilliant, Tactics, Hanging, Mates) using our motif engine.
 */
export function buildTacticsCollection(library = []) {
  const buckets = {
    brilliant: [],
    tactics: [],
    hanging: [],
    mates: []
  };
  const seen = { brilliant: new Set(), tactics: new Set(), hanging: new Set(), mates: new Set() };
  const items = Array.isArray(library) ? library : [];

  const addToBucket = (bucket, record) => {
    if (buckets[bucket].length >= 8) return;
    const dedupeKey = `${record.gameId}:${record.ply}`;
    if (seen[bucket].has(dedupeKey)) return;
    seen[bucket].add(dedupeKey);
    buckets[bucket].push(record);
  };

  for (let itemIdx = 0; itemIdx < items.length; itemIdx += 1) {
    const item = items[itemIdx];
    if (
      buckets.brilliant.length >= 8
      && buckets.tactics.length >= 8
      && buckets.hanging.length >= 8
      && buckets.mates.length >= 8
    ) break;
    const records = Array.isArray(item?.review?.records) ? item.review.records.filter(Boolean) : [];
    const playerColor = resolvePlayerColor(item);
    const gameKey = item?.id ?? item?.sourceKey ?? `game-${itemIdx}`;
    for (let index = 0; index < records.length; index += 1) {
      const needBrilliant = buckets.brilliant.length < 8;
      const needMates = buckets.mates.length < 8;
      const needHanging = buckets.hanging.length < 8;
      const needTactics = buckets.tactics.length < 8;
      if (!needBrilliant && !needMates && !needHanging && !needTactics) break;

      const rec = records[index];
      if (!rec?.prevFen || !rec?.fen) continue;
      const type = rec?.classification?.type || '';
      if (type === 'book' || type === 'forced' || isForcedMove(rec)) continue;
      const sanStr = String(rec.san || '');
      const beforeCpAbs = Math.abs(Number(rec.classification?.beforeCp || 0));
      const afterCpAbs = Math.abs(Number(rec.classification?.afterCp || 0));
      const possibleMate = sanStr.includes('#') || beforeCpAbs >= 9000 || afterCpAbs >= 9000;
      // Brilliant is strict: only moves classified exactly "brilliant" belong here.
      const isBrilliant = type === 'brilliant';

      // Once tactics & hanging buckets are full, only inspect brilliant or mate candidates
      if (!needTactics && !needHanging && !isBrilliant && !possibleMate) continue;

      const motifs = (needTactics || needHanging || possibleMate)
        ? cachedDetectMoveMotifs(rec, { records, index, lite: true })
        : { themes: [] };

      const entry = {
        id: `${gameKey}-${index}`,
        gameId: gameKey,
        gameTitle: item?.title || 'Analyzed game',
        review: item?.review,
        ply: index,
        moveNumber: rec.moveNumber || Math.floor(index / 2) + 1,
        color: rec.color || playerColor,
        san: sanStr,
        prevFen: rec.prevFen,
        fen: rec.fen,
        bestMoveUci: rec?.classification?.bestMoveUci || rec?.uci || '',
        classification: type,
        themes: motifs.themes || []
      };

      if (isBrilliant && needBrilliant) {
        addToBucket('brilliant', {
          ...entry,
          motifType: 'Brilliant',
          result: 'found',
          motifLabel: 'Brilliant move'
        });
      }

      if (needMates && possibleMate) {
        const namedMate = matePatternLabel(motifs);
        const missedMate = Boolean(motifs.mateBefore && motifs.mateBefore > 0 && !motifs.isCheckmate && (!motifs.mateAfter || motifs.mateAfter <= 0));
        const allowedMate = Boolean(motifs.mateAfter && motifs.mateAfter < 0 && (!motifs.mateBefore || motifs.mateBefore >= 0));
        const isMate = Boolean(motifs.isCheckmate || namedMate || /#/.test(sanStr) || missedMate || allowedMate);
        if (isMate) {
          const motifLabel = namedMate || (missedMate ? 'Missed mate' : allowedMate ? 'Allowed mate' : 'Checkmate');
          addToBucket('mates', {
            ...entry,
            motifType: motifLabel,
            result: missedMate || allowedMate ? 'missed' : 'found',
            motifLabel
          });
        }
      }

      if (needHanging) {
        const isHanging = Boolean(
          motifs.hungMovedPiece || motifs.hungOtherPiece || motifs.missedFreePiece || motifs.wonFreePiece || motifs.trappedPiece
        );
        if (isHanging) {
          const motifLabel = motifs.trappedPiece
            ? 'Trapped piece'
            : motifs.hungMovedPiece || motifs.hungOtherPiece
              ? 'Hung piece'
              : motifs.missedFreePiece
                ? `Missed ${motifs.missedFreePiece}`
                : `Won ${motifs.wonFreePiece}`;
          addToBucket('hanging', {
            ...entry,
            motifType: motifLabel,
            result: motifs.wonFreePiece && !motifs.missedFreePiece && !motifs.hungMovedPiece && !motifs.hungOtherPiece ? 'found' : 'missed',
            motifLabel
          });
        }
      }

      if (needTactics) {
        const isTactic = Boolean(
          motifs.fork || motifs.pinOrSkewer || motifs.discovered || motifs.missedFork
          || motifs.missedPinOrSkewer || motifs.missedDiscovered || motifs.allowedFork
          || motifs.allowedPinOrSkewer || motifs.allowedDiscovered
          || motifs.capturingDefender || motifs.deflection || motifs.attraction
          || motifs.overloading || motifs.interference || motifs.xrayAttack
          || motifs.intermezzo || motifs.greekGift || motifs.missedRemovingDefender
        );
        if (isTactic) {
          const label = motifs.fork ? 'Fork'
            : motifs.pinOrSkewer ? (motifs.pinOrSkewer.kind === 'skewer' ? 'Skewer' : 'Pin')
              : motifs.discovered ? 'Discovered attack'
                : motifs.deflection ? 'Deflection'
                  : motifs.capturingDefender ? 'Removing defender'
                    : motifs.intermezzo ? 'Intermezzo'
                      : motifs.overloading ? 'Overloading'
                        : motifs.xrayAttack ? 'X-ray attack'
                          : motifs.missedFork ? 'Missed fork'
                            : motifs.missedPinOrSkewer ? 'Missed pin'
                              : motifs.missedDiscovered ? 'Missed discovery'
                                : motifs.missedRemovingDefender ? 'Missed tactic'
                                  : motifs.allowedFork ? 'Allowed fork'
                                    : 'Tactic';
          const missed = Boolean(
            motifs.missedFork || motifs.missedPinOrSkewer || motifs.missedDiscovered
            || motifs.allowedFork || motifs.allowedPinOrSkewer || motifs.allowedDiscovered
            || motifs.missedRemovingDefender
          ) || ['inaccuracy', 'mistake', 'blunder', 'miss'].includes(type);
          addToBucket('tactics', { ...entry, motifType: label, result: missed ? 'missed' : 'found', motifLabel: label });
        }
      }
    }
  }

  return buckets;
}

/**
 * Chunked async variant of buildTacticsCollection: yields roughly every
 * chunkBudgetMs and returns null if the AbortSignal fires.
 */
export async function buildTacticsCollectionAsync(library = [], {
  signal = null,
  onProgress = null,
  chunkBudgetMs = 10
} = {}) {
  if (signal?.aborted) return null;
  const buckets = {
    brilliant: [],
    tactics: [],
    hanging: [],
    mates: []
  };
  const items = Array.isArray(library) ? library : [];
  const seen = { brilliant: new Set(), tactics: new Set(), hanging: new Set(), mates: new Set() };
  let sliceStart = performance.now();

  const addToBucket = (bucket, record) => {
    if (buckets[bucket].length >= 8) return;
    const dedupeKey = `${record.gameId}:${record.ply}`;
    if (seen[bucket].has(dedupeKey)) return;
    seen[bucket].add(dedupeKey);
    buckets[bucket].push(record);
  };

  for (let itemIdx = 0; itemIdx < items.length; itemIdx += 1) {
    if (signal?.aborted) return null;
    if (
      buckets.brilliant.length >= 8
      && buckets.tactics.length >= 8
      && buckets.hanging.length >= 8
      && buckets.mates.length >= 8
    ) break;
    const item = items[itemIdx];
    const records = Array.isArray(item?.review?.records) ? item.review.records.filter(Boolean) : [];
    const playerColor = resolvePlayerColor(item);
    const gameKey = item?.id ?? item?.sourceKey ?? `game-${itemIdx}`;
    for (let index = 0; index < records.length; index += 1) {
      if (signal?.aborted) return null;
      if (performance.now() - sliceStart >= chunkBudgetMs) {
        onProgress?.({ stage: 'tactics-collection', done: itemIdx + 1, total: items.length });
        await yieldToEventLoop();
        if (signal?.aborted) return null;
        sliceStart = performance.now();
      }
      const needBrilliant = buckets.brilliant.length < 8;
      const needMates = buckets.mates.length < 8;
      const needHanging = buckets.hanging.length < 8;
      const needTactics = buckets.tactics.length < 8;
      if (!needBrilliant && !needMates && !needHanging && !needTactics) break;

      const rec = records[index];
      if (!rec?.prevFen || !rec?.fen) continue;
      const type = rec?.classification?.type || '';
      if (type === 'book' || type === 'forced' || isForcedMove(rec)) continue;
      const sanStr = String(rec.san || '');
      const beforeCpAbs = Math.abs(Number(rec.classification?.beforeCp || 0));
      const afterCpAbs = Math.abs(Number(rec.classification?.afterCp || 0));
      const possibleMate = sanStr.includes('#') || beforeCpAbs >= 9000 || afterCpAbs >= 9000;
      // Brilliant is strict: only moves classified exactly "brilliant" belong here.
      const isBrilliant = type === 'brilliant';

      if (!needTactics && !needHanging && !isBrilliant && !possibleMate) continue;

      const motifs = (needTactics || needHanging || possibleMate)
        ? cachedDetectMoveMotifs(rec, { records, index, lite: true })
        : { themes: [] };

      const entry = {
        id: `${gameKey}-${index}`,
        gameId: gameKey,
        gameTitle: item?.title || 'Analyzed game',
        review: item?.review,
        ply: index,
        moveNumber: rec.moveNumber || Math.floor(index / 2) + 1,
        color: rec.color || playerColor,
        san: sanStr,
        prevFen: rec.prevFen,
        fen: rec.fen,
        bestMoveUci: rec?.classification?.bestMoveUci || rec?.uci || '',
        classification: type,
        themes: motifs.themes || []
      };

      if (isBrilliant && needBrilliant) {
        addToBucket('brilliant', {
          ...entry,
          motifType: 'Brilliant',
          result: 'found',
          motifLabel: 'Brilliant move'
        });
      }

      if (needMates && possibleMate) {
        const namedMate = matePatternLabel(motifs);
        const missedMate = Boolean(motifs.mateBefore && motifs.mateBefore > 0 && !motifs.isCheckmate && (!motifs.mateAfter || motifs.mateAfter <= 0));
        const allowedMate = Boolean(motifs.mateAfter && motifs.mateAfter < 0 && (!motifs.mateBefore || motifs.mateBefore >= 0));
        const isMate = Boolean(motifs.isCheckmate || namedMate || /#/.test(sanStr) || missedMate || allowedMate);
        if (isMate) {
          const motifLabel = namedMate || (missedMate ? 'Missed mate' : allowedMate ? 'Allowed mate' : 'Checkmate');
          addToBucket('mates', {
            ...entry,
            motifType: motifLabel,
            result: missedMate || allowedMate ? 'missed' : 'found',
            motifLabel
          });
        }
      }

      if (needHanging) {
        const isHanging = Boolean(
          motifs.hungMovedPiece || motifs.hungOtherPiece || motifs.missedFreePiece || motifs.wonFreePiece || motifs.trappedPiece
        );
        if (isHanging) {
          const motifLabel = motifs.trappedPiece
            ? 'Trapped piece'
            : motifs.hungMovedPiece || motifs.hungOtherPiece
              ? 'Hung piece'
              : motifs.missedFreePiece
                ? `Missed ${motifs.missedFreePiece}`
                : `Won ${motifs.wonFreePiece}`;
          addToBucket('hanging', {
            ...entry,
            motifType: motifLabel,
            result: motifs.wonFreePiece && !motifs.missedFreePiece && !motifs.hungMovedPiece && !motifs.hungOtherPiece ? 'found' : 'missed',
            motifLabel
          });
        }
      }

      if (needTactics) {
        const isTactic = Boolean(
          motifs.fork || motifs.pinOrSkewer || motifs.discovered || motifs.missedFork
          || motifs.missedPinOrSkewer || motifs.missedDiscovered || motifs.allowedFork
          || motifs.allowedPinOrSkewer || motifs.allowedDiscovered
          || motifs.capturingDefender || motifs.deflection || motifs.attraction
          || motifs.overloading || motifs.interference || motifs.xrayAttack
          || motifs.intermezzo || motifs.greekGift || motifs.missedRemovingDefender
        );
        if (isTactic) {
          const label = motifs.fork ? 'Fork'
            : motifs.pinOrSkewer ? (motifs.pinOrSkewer.kind === 'skewer' ? 'Skewer' : 'Pin')
              : motifs.discovered ? 'Discovered attack'
                : motifs.deflection ? 'Deflection'
                  : motifs.capturingDefender ? 'Removing defender'
                    : motifs.intermezzo ? 'Intermezzo'
                      : motifs.overloading ? 'Overloading'
                        : motifs.xrayAttack ? 'X-ray attack'
                          : motifs.missedFork ? 'Missed fork'
                            : motifs.missedPinOrSkewer ? 'Missed pin'
                              : motifs.missedDiscovered ? 'Missed discovery'
                                : motifs.missedRemovingDefender ? 'Missed tactic'
                                  : motifs.allowedFork ? 'Allowed fork'
                                    : 'Tactic';
          const missed = Boolean(
            motifs.missedFork || motifs.missedPinOrSkewer || motifs.missedDiscovered
            || motifs.allowedFork || motifs.allowedPinOrSkewer || motifs.allowedDiscovered
            || motifs.missedRemovingDefender
          ) || ['inaccuracy', 'mistake', 'blunder', 'miss'].includes(type);
          addToBucket('tactics', { ...entry, motifType: label, result: missed ? 'missed' : 'found', motifLabel: label });
        }
      }
    }
  }

  return buckets;
}

/**
 * Builds the complete Elo-based Chess DNA & player performance profile.
 * Automatically analyzes unreviewed PGN games alongside Stockfish reviews so
 * every stat is derived algorithmically from the player's actual games.
 */
export function buildDnaEloProfile({
  library = [],
  games = [],
  progress = {},
  accountSync = null,
  timeControl = 'all',
  rangeDays = 90,
  now = new Date(),
  preAnalyzedDataset = null,
  includeTacticsCollection = true,
  precomputedDnaReport = null,
  precomputedActivity = null,
  precomputedTacticsCollection = null
} = {}) {
  const dataset = preAnalyzedDataset || buildAnalyzedGameDataset({ library, games, accountSync });

  const filteredAnalyzed = filterDnaEntries(dataset.items, { timeControl, rangeDays, now });
  const filteredGames = filterDnaEntries(games, { timeControl, rangeDays, now });

  const primaryAccount = accountSync?.rows?.find((row) => row.primary) || accountSync?.rows?.[0] || null;
  const primaryId = primaryAccount?.id || accountSync?.primaryId || null;

  // Resolve the live account rating matching the active time-control filter
  const rawAccountRating = (() => {
    if (timeControl && timeControl !== 'all') {
      const perTc = primaryId && typeof accountSync?.accountRating === 'function'
        ? accountSync.accountRating(primaryId, timeControl)
        : primaryId
          ? accountSync?.cache?.[primaryId]?.ratings?.[timeControl]
          : null;
      return Number(perTc);
    }
    return Number(accountSync?.view?.rating);
  })();

  const ratingPoints = [];
  const seenRatingKeys = new Set();

  for (const game of filteredGames) {
    const rawRating = game?.userRating ?? game?.youRating ?? playerEloFromHeaders(game?.headers, resolvePlayerColor(game));
    const r = Number(rawRating);
    const ts = gameTimestampMs(game);
    const key = game?.sourceKey || game?.key || `${ts}:${r}`;
    if (Number.isFinite(r) && r >= 100 && ts && !seenRatingKeys.has(key)) {
      seenRatingKeys.add(key);
      ratingPoints.push({ date: ts, rating: Math.round(r) });
    }
  }
  for (const item of filteredAnalyzed) {
    const color = resolvePlayerColor(item);
    const r = playerEloFromHeaders(item?.review?.headers || {}, color);
    const ts = gameTimestampMs(item);
    const key = item?.sourceKey || `${ts}:${r}`;
    if (r !== null && ts && !seenRatingKeys.has(key)) {
      seenRatingKeys.add(key);
      ratingPoints.push({ date: ts, rating: r });
    }
  }
  ratingPoints.sort((a, b) => a.date - b.date);

  const totalGames = Math.max(filteredGames.length, filteredAnalyzed.length);
  const hasAnyGames = totalGames > 0;
  const isFilteredEmpty = Boolean(timeControl && timeControl !== 'all' && !hasAnyGames);
  const hasAccountRating = !isFilteredEmpty && Number.isFinite(rawAccountRating) && rawAccountRating >= 200;
  const hasRatingData = !isFilteredEmpty && (ratingPoints.length > 0 || hasAccountRating);

  const latestHeaderRating = ratingPoints.length ? ratingPoints[ratingPoints.length - 1].rating : null;
  const baselineElo = hasAccountRating
    ? Math.round(rawAccountRating)
    : latestHeaderRating
      ?? (Number.isFinite(Number(progress?.rating)) && Number(progress.rating) >= 200 && hasAnyGames
        ? Math.round(Number(progress.rating))
        : DEFAULT_FALLBACK_ELO);

  // Win rate across filtered games + analyzed reviews
  const last30 = buildLast30Strip(filteredGames, filteredAnalyzed);
  const totalWithResult = last30.won + last30.drawn + last30.lost;
  const winRate = totalWithResult > 0 ? Math.round((last30.won / totalWithResult) * 100) : null;

  // Real average accuracy across all analyzed games (Stockfish + algorithmic)
  const accuracies = [];
  let oppRatingSum = 0;
  let oppScoreSum = 0;
  let oppRatingCount = 0;

  for (const item of filteredAnalyzed) {
    const color = resolvePlayerColor(item);
    const acc = parseOptionalFiniteNumber(item?.review?.summaries?.[color]?.accuracy);
    if (acc !== null) accuracies.push(acc);
    const oppElo = opponentEloFromHeaders(item?.review?.headers || {}, color);
    const outcome = outcomeForColor(item?.review?.headers?.Result, color);
    if (oppElo !== null && outcome) {
      oppRatingSum += oppElo;
      oppScoreSum += outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0;
      oppRatingCount += 1;
    }
  }
  const averageAccuracy = accuracies.length
    ? Number((accuracies.reduce((sum, val) => sum + val, 0) / accuracies.length).toFixed(1))
    : null;

  // Base DNA report (strict evidence + date-ordered trends)
  const rawDna = precomputedDnaReport || buildDnaReport(filteredAnalyzed);
  const metricSummary = summarizeProfileMetrics(filteredAnalyzed);
  if (averageAccuracy !== null) metricSummary.accuracy = averageAccuracy;

  // Empirical Elo from the measured metrics is available before the pillars, so
  // peer comparisons target the calibrated estimate rather than the declared rating.
  const empiricalEstimate = estimateEloFromMetrics(metricSummary);
  let estimatedElo = empiricalEstimate;
  let estimatedEloSource = empiricalEstimate !== null ? 'empirical-benchmarks' : null;
  const peerElo = clamp(Math.round(estimatedElo ?? baselineElo), 400, 2900);

  // Enrich each dimension with an empirically calibrated Elo rating + trend delta
  const byId = new Map();
  for (const dim of rawDna.dimensions) {
    const fallback = dim.score === null ? fallbackDimensionScore(dim.id, filteredAnalyzed) : null;
    const effectiveScore = dim.score !== null ? dim.score : (fallback?.score ?? null);
    const benchmarkKey = DNA_PILLAR_BENCHMARK_KEYS[dim.id] || null;
    const empiricalPillarElo = benchmarkKey && effectiveScore !== null
      ? estimateEloFromScore(benchmarkKey, effectiveScore)
      : null;
    const heuristicPillarElo = effectiveScore !== null ? scoreToElo(effectiveScore, baselineElo) : null;
    const elo = empiricalPillarElo !== null ? empiricalPillarElo : heuristicPillarElo;
    const peerScore = benchmarkKey && effectiveScore !== null
      ? scoreMetricAgainstElo(effectiveScore, peerElo, benchmarkKey)
      : null;
    const eloDelta = dim.trend?.comparable && Number.isFinite(dim.trend.delta)
      ? Math.round(dim.trend.delta * 6.5)
      : null;
    const effectiveBand = dim.score !== null
      ? dim.band
      : (effectiveScore !== null
        ? (effectiveScore >= 72 ? 'strength' : effectiveScore >= 52 ? 'steady' : 'watch')
        : dim.band);

    byId.set(dim.id, {
      ...dim,
      band: effectiveBand,
      displayLabel: DNA_DIMENSION_LABELS[dim.id] || dim.label,
      score: effectiveScore,
      elo,
      pillarEloSource: empiricalPillarElo !== null
        ? 'empirical-benchmarks'
        : (heuristicPillarElo !== null ? 'heuristic' : null),
      peer: peerScore ? {
        elo: peerElo,
        metricKey: benchmarkKey,
        value: effectiveScore,
        mean: Number(peerScore.peerMean.toFixed(1)),
        median: Number(peerScore.peerMedian.toFixed(1)),
        percentile: peerScore.percentile,
        topPercent: peerScore.topPercent,
        tier: peerScore.tier,
        delta: Number(peerScore.delta.toFixed(1)),
        deltaText: peerScore.deltaText
      } : null,
      eloDelta,
      relativeToBaseline: elo !== null ? elo - baselineElo : null,
      detail: dim.score !== null ? dim.detail : (fallback?.detail || dim.detail),
      sample: dim.score !== null ? dim.sample : {
        games: fallback?.games ?? dim.sample.games,
        moves: fallback?.moves ?? dim.sample.moves
      },
      estimatedFromSmallSample: dim.score === null && fallback !== null
    });
  }

  const pillars = DNA_PILLAR_ORDER.map((id) => byId.get(id)).filter(Boolean);
  const weakestFirst = [...pillars].sort((a, b) => {
    if (a.elo === null && b.elo === null) return 0;
    if (a.elo === null) return 1;
    if (b.elo === null) return -1;
    return a.elo - b.elo;
  });

  // Compute real Estimated Elo from scored pillars blended with opponent performance rating
  const scoredElos = pillars.map((p) => p.elo).filter((v) => Number.isFinite(v));
  const performanceElo = oppRatingCount >= 2
    ? clamp(roundTo5((oppRatingSum / oppRatingCount) + 400 * (2 * (oppScoreSum / oppRatingCount) - 1)), 400, 2900)
    : null;

  if (estimatedElo === null) {
    if (scoredElos.length) {
      const pillarAvg = scoredElos.reduce((sum, v) => sum + v, 0) / scoredElos.length;
      estimatedElo = performanceElo !== null
        ? roundTo5(pillarAvg * 0.8 + performanceElo * 0.2)
        : roundTo5(pillarAvg);
      estimatedEloSource = 'pillar-average';
    } else if (averageAccuracy !== null) {
      estimatedElo = scoreToElo(averageAccuracy, baselineElo);
      estimatedEloSource = 'heuristic';
    } else if (hasRatingData) {
      estimatedElo = clamp(Math.round(baselineElo), 400, 2900);
      estimatedEloSource = 'rating-baseline';
    }
  }

  const peerComparisons = PROFILE_PEER_SPECS.flatMap((spec) => {
    const raw = metricSummary[spec.key];
    if (!Number.isFinite(raw)) return [];
    const peer = scoreMetricAgainstElo(raw, peerElo, spec.key);
    if (!peer) return [];
    return [{
      key: spec.key,
      label: spec.label,
      value: raw,
      formattedValue: spec.format(raw),
      peerElo,
      peer
    }];
  });

  const ratingStart = ratingPoints.length ? ratingPoints[0].rating : (hasAccountRating ? baselineElo : null);
  const ratingNow = ratingPoints.length ? ratingPoints[ratingPoints.length - 1].rating : (hasAccountRating ? baselineElo : null);
  const ratingHighest = ratingPoints.length ? Math.max(...ratingPoints.map((p) => p.rating)) : (hasAccountRating ? baselineElo : null);
  const ratingLowest = ratingPoints.length ? Math.min(...ratingPoints.map((p) => p.rating)) : (hasAccountRating ? baselineElo : null);
  const ratingDelta = ratingPoints.length >= 2 ? ratingNow - ratingStart : 0;

  const activity = precomputedActivity || buildActivityHeatmap(filteredGames, filteredAnalyzed, now, 84);
  const tacticsCollection = precomputedTacticsCollection
    || (includeTacticsCollection
      ? buildTacticsCollection(filteredAnalyzed)
      : { brilliant: [], tactics: [], hanging: [], mates: [] });

  const playerName = primaryAccount?.username
    || filteredAnalyzed[0]?.username
    || filteredGames[0]?.accountLabel
    || 'Your Profile';

  const stockfishInFilter = filteredAnalyzed.filter((item) => item.analysisSource !== 'algorithmic').length;
  const algorithmicInFilter = filteredAnalyzed.filter((item) => item.analysisSource === 'algorithmic').length;

  return {
    playerName,
    providerLabel: primaryAccount?.providerLabel || (rawDna.sources[0] || 'Local'),
    timeControl,
    rangeDays,
    hasAnyGames,
    totalGames,
    reviewedGames: filteredAnalyzed.length,
    stockfishGames: stockfishInFilter,
    algorithmicGames: algorithmicInFilter,
    identifiedGames: rawDna.identifiedGames,
    baselineElo,
    estimatedElo,
    estimatedEloSource,
    peerElo,
    peerComparisons,
    metrics: metricSummary,
    calibration: getCalibrationMetadata(),
    topPercent: ratingNow !== null ? topPercentForElo(ratingNow) : (estimatedElo !== null ? topPercentForElo(estimatedElo) : null),
    winRate,
    averageAccuracy,
    rating: {
      now: ratingNow,
      highest: ratingHighest,
      lowest: ratingLowest,
      delta: ratingDelta,
      points: ratingPoints
    },
    last30,
    pillars,
    weakestFirst,
    activity,
    tacticsCollection,
    commonControl: rawDna.commonControl,
    analyzedItems: filteredAnalyzed
  };
}

const nextChunk = () => yieldToEventLoop();

/**
 * Chunked async variant of buildDnaEloProfile for the /dna page. Stages yield
 * between chunks so first paint and tab switches stay responsive; returns null
 * when the AbortSignal fires. Result is identical to the synchronous builder.
 */
export async function buildDnaEloProfileAsync({
  library = [],
  games = [],
  progress = {},
  accountSync = null,
  timeControl = 'all',
  rangeDays = 90,
  now = new Date(),
  preAnalyzedDataset = null,
  includeTacticsCollection = true,
  signal = null,
  onProgress = null,
  chunkBudgetMs = 10
} = {}) {
  if (signal?.aborted) return null;
  const dataset = preAnalyzedDataset || await buildAnalyzedGameDatasetAsync({
    library,
    games,
    accountSync,
    signal,
    onProgress,
    chunkBudgetMs
  });
  if (!dataset || signal?.aborted) return null;

  await nextChunk();
  if (signal?.aborted) return null;

  const filteredAnalyzed = filterDnaEntries(dataset.items, { timeControl, rangeDays, now });
  const filteredGames = filterDnaEntries(games, { timeControl, rangeDays, now });

  const rawDna = await buildDnaReportAsync(filteredAnalyzed, { signal, onProgress, chunkBudgetMs });
  if (!rawDna || signal?.aborted) return null;

  await nextChunk();
  if (signal?.aborted) return null;

  const activity = buildActivityHeatmap(filteredGames, filteredAnalyzed, now, 84);

  await nextChunk();
  if (signal?.aborted) return null;

  const tacticsCollection = includeTacticsCollection
    ? await buildTacticsCollectionAsync(filteredAnalyzed, { signal, onProgress, chunkBudgetMs })
    : { brilliant: [], tactics: [], hanging: [], mates: [] };
  if (!tacticsCollection || signal?.aborted) return null;

  await nextChunk();
  if (signal?.aborted) return null;

  return buildDnaEloProfile({
    library,
    games,
    progress,
    accountSync,
    timeControl,
    rangeDays,
    now,
    preAnalyzedDataset: dataset,
    includeTacticsCollection,
    precomputedDnaReport: rawDna,
    precomputedActivity: activity,
    precomputedTacticsCollection: tacticsCollection
  });
}
