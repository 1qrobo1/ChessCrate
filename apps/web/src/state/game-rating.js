// Per-game Game Rating (estimated performance Elo) and Game Quality tier.
//
// Pure module: no React, no DOM, no engine calls. Both metrics are derived
// from data a saved review already carries (summaries + per-move
// classifications) and the calibrated benchmark file
// `apps/web/src/data/elo-benchmarks.json` (Chess.com rapid/blitz games, see
// scripts/calibrate-elo-baselines.mjs).
//
// ---------------------------------------------------------------------------
// Game Rating (`computeGameRating`)
// ---------------------------------------------------------------------------
// 1. Smoothed benchmark curves. The raw bracket means in elo-benchmarks.json
//    are not strictly monotone across neighbouring brackets (small-sample
//    noise: accuracy 1000-1199 = 77.46% vs 1200-1399 = 76.23%, ACPL
//    1000-1199 = 84.74 vs 1200-1399 = 85.30, blunders 800-999 = 0.872 vs
//    1000-1199 = 0.791). We therefore run pool-adjacent-violators (isotonic
//    regression, weighted by bracket sample size) over the bracket centers so
//    each metric curve is monotone: accuracy non-decreasing, ACPL, blunders
//    per game and mistakes per game non-increasing. Every bracket on a
//    pooled block receives the block mean.
// 2. Per-metric Elo. Each available game metric is inverted through its
//    monotone piecewise-linear curve to an Elo estimate. Values beyond the
//    benchmark range clamp to the first/last bracket center (500..2550);
//    values on a pooled plateau map to the middle of the plateau's Elo span.
// 3. Empirical performance Elo = weighted mean of the available metric Elos
//    (accuracy 0.45, ACPL 0.35, blunders per game 0.12, mistakes per game
//    0.08; weights renormalize when a metric is missing).
// 4. PGN rating anchor. When a valid numeric `WhiteElo`/`BlackElo` exists the
//    empirical Elo is blended with that known rating:
//        final = anchorWeight * knownRating + (1 - anchorWeight) * empirical
//    `anchorWeight` is high for short games (a 10-move game says little about
//    strength, so trust the published rating: 0.85) and falls smoothly to
//    0.22 for long games (70+ rated moves let performance swing the
//    estimate); decisive games from 24 rated moves multiply the anchor by
//    0.88 so a long win/loss swings more than a draw. Without a PGN rating
//    the result is the pure empirical performance Elo.
// 5. Asymmetric blunder dampening. The benchmark curves treat blunders per
//    game smoothly (0 blunders maps to the curve ceiling, 1-2 blunders sit on
//    the floor), which lets one or two blunders hide behind a high accuracy
//    (e.g. an opponent blunder that was never punished) and lets collapsed
//    games drift well above the player's published rating. After anchoring:
//      - 0 blunders: no penalty (strong upside preserved);
//      - 1 blunder: -100 (extra -50 for a high blunder rate, >= 8% of moves);
//      - 2 blunders (Rough): -200, plus load/rate additions, and the final
//        estimate is capped at knownRating + 100 (never +200..300);
//      - 3+ blunders (Collapsed): -250 (plus per-extra-blunder, severe-error
//        load and rate additions, capped) and the final estimate is capped
//        at the published rating (`knownRating`).
//    `blunderRate = blunders / nonBookMoves` (falling back to the default
//    rated length when moves are unknown); `severeLoad = blunders + misses +
//    mistakes`. Penalties are monotone in blunder count and error load.
// 6. Clamp to [100, 3200] and round to the nearest 50.
//
// `computeGameRating` returns a number, or `null` for empty / unreviewed /
// malformed inputs (never NaN or Infinity).
//
// ---------------------------------------------------------------------------
// Game Quality (`computeGameQuality`)
// ---------------------------------------------------------------------------
// A deterministic tier from the side's non-book move classification counts
// and how many rated (non-book) moves the side made. Boundaries are strict
// and evaluated in this order:
//   - nonBookMoves < 8                                -> Too Short (neutral)
//   - 3+ blunders                                     -> Collapsed
//   - 2 blunders                                      -> Rough
//   - 1 blunder                                       -> Mixed
//   - 0 blunders & (mistakes + misses) >= 2           -> Mixed
//   - 0 blunders & (mistakes + misses) === 1          -> Good
//   - 0 blunders, 0 mistakes, 0 misses, 0 inaccuracies:
//       * nonBookMoves >= 10                          -> Perfect
//       * 8-9 rated moves                             -> Clean
//   - 0 blunders, 0 mistakes, 0 misses, 1-2 inaccuracies -> Clean
//   - 0 blunders, 0 mistakes, 0 misses, 3+ inaccuracies  -> Good
// `accuracy` is accepted in the options bag for callers that already have it
// (the Quality tooltip shows it alongside the tier), but tier boundaries
// depend only on move classifications so they stay deterministic.
// Returns `{ tier, label, tone, reason }` where `reason` is a concise
// breakdown such as "0 blunders · 1 mistake · 2 inaccuracies"; `null` only
// when `classificationCounts` is not an object.

import { isForcedMove } from '@openchesscoach/core';
import eloBenchmarks from '../data/elo-benchmarks.json' with { type: 'json' };

export const GAME_RATING_MIN = 100;
export const GAME_RATING_MAX = 3200;
export const GAME_RATING_STEP = 50;

// Relative weight of each metric in the empirical performance Elo.
export const GAME_RATING_WEIGHTS = Object.freeze({
  accuracy: 0.45,
  acpl: 0.35,
  blundersPerGame: 0.12,
  mistakesPerGame: 0.08
});

export const GAME_QUALITY_MIN_MOVES = 8;
export const GAME_QUALITY_PERFECT_MIN_MOVES = 10;

// Default rated-move count when a caller does not pass one (blends like a
// medium-length game).
export const GAME_LENGTH_DEFAULT = 30;

const EPSILON = 1e-9;

const RATING_CURVE_SPECS = Object.freeze([
  { key: 'accuracy', higherIsBetter: true, aliases: ['accuracy', 'acc'] },
  { key: 'acpl', higherIsBetter: false, aliases: ['acpl', 'averageCentipawnLoss'] },
  { key: 'blundersPerGame', higherIsBetter: false, aliases: ['blundersPerGame', 'blunders'] },
  { key: 'mistakesPerGame', higherIsBetter: false, aliases: ['mistakesPerGame', 'mistakes'] }
]);

const METRIC_BOUNDS = Object.freeze({
  accuracy: [0, 100],
  acpl: [0, 3000],
  blundersPerGame: [0, 200],
  mistakesPerGame: [0, 200]
});

const NON_BOOK_TYPES = Object.freeze(['good', 'excellent', 'best', 'great', 'brilliant', 'only-move', 'inaccuracy', 'mistake', 'miss', 'blunder']);

function finiteNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function firstFinite(source, keys) {
  if (!source || typeof source !== 'object') return null;
  for (const key of keys) {
    const value = finiteNumber(source[key]);
    if (value !== null) return value;
  }
  return null;
}

// Exported for tests and for UI code that needs to parse PGN rating headers.
export function parseKnownRating(value) {
  const number = finiteNumber(value);
  return number !== null && number > 0 ? number : null;
}

// Same bracket-center rule as dna-elo.js: the wide 2400+ bracket is anchored
// at min + 150; regular inclusive bands use their midpoint (400-499 -> 450,
// 400-599 -> 500). This keeps 100-point and legacy 200-point JSON aligned.
export function benchmarkBracketCenter(bracket) {
  const min = finiteNumber(bracket?.min);
  const max = finiteNumber(bracket?.max);
  if (min === null || max === null || max < min) return null;
  if (max - min >= 1000) return min + 150;
  return (min + max) / 2 + 0.5;
}

const ALL_BENCHMARK_BRACKETS = (() => {
  const keys = Array.isArray(eloBenchmarks?.meta?.bracketKeys)
    ? eloBenchmarks.meta.bracketKeys
    : Object.keys(eloBenchmarks?.brackets || {});
  return keys
    .map((key) => ({ key, ...(eloBenchmarks?.brackets?.[key] || {}) }))
    .map((bracket) => ({ ...bracket, center: benchmarkBracketCenter(bracket) }))
    .filter((bracket) => bracket.center !== null)
    .sort((left, right) => left.center - right.center);
})();

// Only brackets that carry finite means for every curve metric contribute, so
// all four curves share one aligned center list.
const CURVE_BRACKETS = ALL_BENCHMARK_BRACKETS.filter((bracket) => RATING_CURVE_SPECS.every((spec) => (
  finiteNumber(bracket?.[spec.key]?.mean) !== null
)));

export const BENCHMARK_CENTERS = Object.freeze(CURVE_BRACKETS.map((bracket) => bracket.center));

// Pool-adjacent-violators (weighted isotonic regression). `values` is aligned
// with the brackets; `weights` defaults to 1 per point. The returned series is
// non-decreasing when `higherIsBetter` is true and non-increasing otherwise.
export function poolAdjacentViolators(values, weights = null, higherIsBetter = true) {
  const list = Array.isArray(values) ? values : [];
  const sign = higherIsBetter ? 1 : -1;
  const blocks = [];
  for (let index = 0; index < list.length; index += 1) {
    const value = finiteNumber(list[index]);
    if (value === null) continue;
    const rawWeight = Array.isArray(weights) ? finiteNumber(weights[index]) : null;
    const weight = rawWeight !== null && rawWeight > 0 ? rawWeight : 1;
    blocks.push({ weight, sum: weight * sign * value, count: 1 });
    while (blocks.length > 1) {
      const last = blocks[blocks.length - 1];
      const previous = blocks[blocks.length - 2];
      if (previous.sum / previous.weight <= last.sum / last.weight + EPSILON) break;
      blocks.splice(blocks.length - 2, 2, {
        weight: previous.weight + last.weight,
        sum: previous.sum + last.sum,
        count: previous.count + last.count
      });
    }
  }
  const smoothed = [];
  for (const block of blocks) {
    const value = (sign * block.sum) / block.weight;
    for (let index = 0; index < block.count; index += 1) smoothed.push(value);
  }
  return smoothed;
}

function buildMetricCurve(metric, higherIsBetter) {
  const values = [];
  const weights = [];
  for (const bracket of CURVE_BRACKETS) {
    values.push(finiteNumber(bracket[metric].mean));
    const weight = finiteNumber(bracket[metric].n) ?? finiteNumber(bracket.n) ?? 1;
    weights.push(Math.max(1, weight));
  }
  return Object.freeze(poolAdjacentViolators(values, weights, higherIsBetter));
}

// Monotone benchmark curves keyed by metric (same order as BENCHMARK_CENTERS).
export const SMOOTHED_CURVES = Object.freeze(RATING_CURVE_SPECS.reduce((curves, spec) => {
  curves[spec.key] = buildMetricCurve(spec.key, spec.higherIsBetter);
  return curves;
}, {}));

// Piecewise-linear smoothed metric value at any Elo (flat extrapolation past
// the first/last bracket center).
export function smoothedMetricAtElo(metric, elo) {
  const values = SMOOTHED_CURVES[metric];
  const x = finiteNumber(elo);
  if (!values || x === null) return null;
  const centers = BENCHMARK_CENTERS;
  if (!centers.length) return null;
  if (x <= centers[0]) return values[0];
  if (x >= centers[centers.length - 1]) return values[values.length - 1];
  for (let index = 0; index < centers.length - 1; index += 1) {
    if (x > centers[index + 1]) continue;
    const span = centers[index + 1] - centers[index];
    const ratio = span > 0 ? (x - centers[index]) / span : 0;
    return values[index] + ratio * (values[index + 1] - values[index]);
  }
  return values[values.length - 1];
}

// Invert a monotone smoothed curve: the Elo whose smoothed metric equals
// `value`. Clamps to the first/last bracket center outside the benchmark
// range; a value sitting exactly on a pooled plateau maps to the midpoint of
// that plateau's Elo span. Because each curve is monotone, this function is
// monotone in `value` (higher accuracy -> higher Elo; higher ACPL, blunders
// or mistakes -> lower Elo).
export function eloForMetricValue(metric, value) {
  const spec = RATING_CURVE_SPECS.find((entry) => entry.key === metric);
  const values = SMOOTHED_CURVES[metric];
  const target = finiteNumber(value);
  if (!spec || !values || target === null) return null;
  const centers = BENCHMARK_CENTERS;
  const count = Math.min(centers.length, values.length);
  if (!count) return null;
  const sign = spec.higherIsBetter ? 1 : -1;
  // Oriented so that larger always means "better" (non-decreasing).
  const oriented = [];
  for (let index = 0; index < count; index += 1) oriented.push(sign * values[index]);
  const y = sign * target;
  if (y <= oriented[0]) return centers[0];
  if (y >= oriented[count - 1]) return centers[count - 1];
  let left = 0;
  while (left < count && oriented[left] < y - EPSILON) left += 1;
  if (left >= count) return centers[count - 1];
  if (Math.abs(oriented[left] - y) <= EPSILON) {
    // Plateau (pooled brackets share one value): return the plateau midpoint.
    let right = left;
    while (right + 1 < count && Math.abs(oriented[right + 1] - oriented[left]) <= EPSILON) right += 1;
    return (centers[left] + centers[right]) / 2;
  }
  const lower = Math.max(0, left - 1);
  const span = oriented[left] - oriented[lower];
  const ratio = span > EPSILON ? (y - oriented[lower]) / span : 0;
  const clamped = Math.max(0, Math.min(1, ratio));
  return centers[lower] + clamped * (centers[left] - centers[lower]);
}

// Validate a side's raw metrics; out-of-range or non-numeric values are
// dropped (never coerced into 0) and the whole object is null when nothing
// usable remains.
export function normalizeSideMetrics(sideStats) {
  if (!sideStats || typeof sideStats !== 'object' || Array.isArray(sideStats)) return null;
  const metrics = {};
  let usable = false;
  for (const spec of RATING_CURVE_SPECS) {
    const raw = firstFinite(sideStats, spec.aliases);
    if (raw === null) {
      metrics[spec.key] = null;
      continue;
    }
    const [min, max] = METRIC_BOUNDS[spec.key];
    if (raw < min || raw > max) {
      metrics[spec.key] = null;
      continue;
    }
    metrics[spec.key] = raw;
    usable = true;
  }
  return usable ? metrics : null;
}

// Weighted mean of the per-metric inverted Elos (weights renormalized over
// the metrics that are present).
export function empiricalRatingFromMetrics(metrics) {
  let weightedSum = 0;
  let weightTotal = 0;
  for (const spec of RATING_CURVE_SPECS) {
    const value = metrics?.[spec.key];
    const weight = GAME_RATING_WEIGHTS[spec.key];
    if (value === null || value === undefined || !valueIsFinite(value) || !(weight > 0)) continue;
    const elo = eloForMetricValue(spec.key, value);
    if (elo === null) continue;
    weightedSum += elo * weight;
    weightTotal += weight;
  }
  if (!(weightTotal > 0)) return null;
  return weightedSum / weightTotal;
}

function valueIsFinite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

// How much to trust the published PGN rating over the single-game
// performance: 0.85 for games up to 12 rated moves, easing down to 0.22 at
// 70+ rated moves; decisive games from 24 rated moves get 12% less anchor.
export function anchorWeightForGame(moves, decisive = false) {
  const parsed = finiteNumber(moves);
  const ratedMoves = parsed === null ? GAME_LENGTH_DEFAULT : Math.max(0, parsed);
  const t = Math.max(0, Math.min(1, (ratedMoves - 12) / (70 - 12)));
  const ease = t * t * (3 - 2 * t);
  let weight = 0.85 - 0.63 * ease;
  if (decisive && ratedMoves >= 24) weight *= 0.88;
  return Math.max(0.15, Math.min(0.9, weight));
}

function isDecisiveResult(result) {
  const text = String(result ?? '').trim();
  return text === '1-0' || text === '0-1';
}

// Resolve the known rating from `knownRating` / `rating` options, the side
// stats object itself, or whiteElo/blackElo + color.
function resolveKnownRating(sideStats, options) {
  const direct = parseKnownRating(
    options?.knownRating ?? options?.rating ?? options?.playerElo
      ?? sideStats?.knownRating ?? sideStats?.rating ?? sideStats?.playerElo
  );
  if (direct !== null) return direct;
  const color = options?.color ?? sideStats?.color;
  if (color === 'w' || color === 'white') return parseKnownRating(options?.whiteElo ?? sideStats?.whiteElo);
  if (color === 'b' || color === 'black') return parseKnownRating(options?.blackElo ?? sideStats?.blackElo);
  return null;
}

function resolveRatedMoves(sideStats, options) {
  return finiteNumber(
    options?.moves ?? options?.nonBookMoves ?? options?.ratedMoves ?? options?.plies
      ?? sideStats?.moves ?? sideStats?.nonBookMoves ?? sideStats?.ratedMoves
  );
}

function nonNegativeCount(value) {
  const number = finiteNumber(value);
  return number === null ? null : Math.max(0, Math.round(number));
}

// Classification counts used for the asymmetric blunder dampening. Callers
// can pass raw counts through `options` (preferred: buildSideGameSummary does
// this) or alongside the metric fields; otherwise the per-game blunder and
// mistake values double as single-game counts.
function resolveDampeningCounts(sideStats, metrics, options) {
  const read = (keys) => {
    const fromOptions = nonNegativeCount(firstFinite(options, keys));
    if (fromOptions !== null) return fromOptions;
    return nonNegativeCount(firstFinite(sideStats, keys));
  };
  return {
    blunders: read(['blunders', 'blunderCount', 'blunder']) ?? nonNegativeCount(metrics?.blundersPerGame) ?? 0,
    mistakes: read(['mistakes', 'mistakeCount', 'mistake']) ?? nonNegativeCount(metrics?.mistakesPerGame) ?? 0,
    misses: read(['misses', 'missCount', 'miss']) ?? 0
  };
}

// Downward adjustment for blunder-heavy games. Returns the subtraction from
// the anchored estimate and an optional ceiling relative to the PGN anchor.
function blunderDampening(counts, ratedMoves) {
  const blunders = counts.blunders;
  if (!(blunders > 0)) return { penalty: 0, capAboveAnchor: null };
  const moveBase = ratedMoves !== null && ratedMoves > 0 ? ratedMoves : GAME_LENGTH_DEFAULT;
  const blunderRate = blunders / moveBase;
  const severeLoad = blunders + counts.mistakes + counts.misses;
  if (blunders === 1) {
    const highRate = blunderRate >= 0.08 ? 50 : 0;
    return { penalty: 100 + highRate, capAboveAnchor: null };
  }
  if (blunders === 2) {
    const loadAdd = severeLoad >= 4 ? 25 : 0;
    const rateAdd = blunderRate > 0.05 ? Math.min(50, (blunderRate - 0.05) * 500) : 0;
    return { penalty: 200 + loadAdd + rateAdd, capAboveAnchor: 100 };
  }
  const extraBlunderAdd = Math.min(150, (blunders - 3) * 25);
  const loadAdd = Math.min(150, Math.max(0, severeLoad - 3) * 25);
  const rateAdd = blunderRate > 0.05 ? Math.min(75, (blunderRate - 0.05) * 500) : 0;
  return { penalty: 250 + extraBlunderAdd + loadAdd + rateAdd, capAboveAnchor: 0 };
}

function applyAnchorCap(estimate, knownRating, capAboveAnchor) {
  if (knownRating === null || capAboveAnchor === null) return estimate;
  const ceiling = Math.floor((knownRating + capAboveAnchor) / GAME_RATING_STEP) * GAME_RATING_STEP;
  return Math.min(estimate, ceiling);
}

/**
 * Estimate a single game's performance Elo for one side.
 *
 * @param {object} sideStats `{ accuracy, acpl, blundersPerGame | blunders, mistakesPerGame | mistakes, moves? }`
 * @param {object} [options] `{ knownRating?, rating?, result?, moves?, nonBookMoves?, whiteElo?, blackElo?, color? }`
 * @returns {number|null} Elo clamped to [100, 3200] and rounded to the nearest 50, or null.
 */
export function computeGameRating(sideStats, options = {}) {
  const metrics = normalizeSideMetrics(sideStats);
  if (!metrics) return null;
  const empirical = empiricalRatingFromMetrics(metrics);
  if (empirical === null || !Number.isFinite(empirical)) return null;
  const safeOptions = options && typeof options === 'object' ? options : {};
  const knownRating = resolveKnownRating(sideStats, safeOptions);
  const moves = resolveRatedMoves(sideStats, safeOptions);
  let estimate = empirical;
  if (knownRating !== null) {
    const result = safeOptions.result ?? sideStats?.result;
    const weight = anchorWeightForGame(moves, isDecisiveResult(result));
    estimate = weight * knownRating + (1 - weight) * empirical;
  }
  const dampening = blunderDampening(
    resolveDampeningCounts(sideStats, metrics, safeOptions),
    moves
  );
  estimate -= dampening.penalty;
  estimate = applyAnchorCap(estimate, knownRating, dampening.capAboveAnchor);
  if (!Number.isFinite(estimate)) return null;
  const clamped = Math.max(GAME_RATING_MIN, Math.min(GAME_RATING_MAX, estimate));
  return Math.round(clamped / GAME_RATING_STEP) * GAME_RATING_STEP;
}

function countValue(counts, keys) {
  for (const key of keys) {
    const value = finiteNumber(counts?.[key]);
    if (value !== null) return Math.max(0, Math.round(value));
  }
  return 0;
}

function plural(count, singular, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

function qualityReason(blunders, mistakes, misses, inaccuracies) {
  const parts = [plural(blunders, 'blunder'), plural(mistakes, 'mistake')];
  if (misses > 0) parts.push(plural(misses, 'miss', 'misses'));
  parts.push(plural(inaccuracies, 'inaccuracy', 'inaccuracies'));
  return parts.join(' · ');
}

function qualityResult(tier, label, tone, reason) {
  return { tier, label, tone, reason };
}

// Total of the non-book classification counts; used only when the caller
// does not pass `nonBookMoves`.
function countsTotal(counts) {
  let total = 0;
  for (const type of NON_BOOK_TYPES) {
    const value = finiteNumber(counts?.[type]);
    if (value !== null && value > 0) total += value;
  }
  return total;
}

/**
 * Deterministic Game Quality tier for one side.
 *
 * @param {object} classificationCounts Counts keyed by classification type (blunder, mistake, miss, inaccuracy, ...).
 * @param {object} [options] `{ nonBookMoves?, accuracy? }`
 * @returns {{tier: string, label: string, tone: string, reason: string}|null}
 */
export function computeGameQuality(classificationCounts, options = {}) {
  if (!classificationCounts || typeof classificationCounts !== 'object' || Array.isArray(classificationCounts)) return null;
  const safeOptions = options && typeof options === 'object' ? options : {};
  const explicitMoves = finiteNumber(safeOptions.nonBookMoves ?? safeOptions.moves);
  const nonBookMoves = explicitMoves !== null && explicitMoves >= 0 ? Math.floor(explicitMoves) : countsTotal(classificationCounts);
  const blunders = countValue(classificationCounts, ['blunder', 'blunders']);
  const mistakes = countValue(classificationCounts, ['mistake', 'mistakes']);
  const misses = countValue(classificationCounts, ['miss', 'misses']);
  const inaccuracies = countValue(classificationCounts, ['inaccuracy', 'inaccuracies']);
  const heavy = mistakes + misses;
  const reason = qualityReason(blunders, mistakes, misses, inaccuracies);

  if (nonBookMoves < GAME_QUALITY_MIN_MOVES) {
    return qualityResult(
      'too-short',
      'Too Short',
      'neutral',
      `Only ${plural(nonBookMoves, 'rated move')} · needs ${GAME_QUALITY_MIN_MOVES}+ · ${reason}`
    );
  }
  if (blunders >= 3) return qualityResult('collapsed', 'Collapsed', 'severe', reason);
  if (blunders === 2) return qualityResult('rough', 'Rough', 'poor', reason);
  if (blunders === 1) return qualityResult('mixed', 'Mixed', 'mixed', reason);
  if (heavy >= 2) return qualityResult('mixed', 'Mixed', 'mixed', reason);
  if (heavy === 1) return qualityResult('good', 'Good', 'solid', reason);
  if (inaccuracies === 0) {
    if (nonBookMoves >= GAME_QUALITY_PERFECT_MIN_MOVES) {
      return qualityResult('perfect', 'Perfect', 'elite', reason);
    }
    return qualityResult('clean', 'Clean', 'strong', reason);
  }
  if (inaccuracies <= 2) return qualityResult('clean', 'Clean', 'strong', reason);
  return qualityResult('good', 'Good', 'solid', reason);
}

// ---------------------------------------------------------------------------
// Review adapters (shared by the /review summary card and tests)
// ---------------------------------------------------------------------------

const ELO_HEADER_KEYS = Object.freeze({ w: 'WhiteElo', b: 'BlackElo' });
const ELO_PGN_TAGS = Object.freeze({ w: 'WhiteElo', b: 'BlackElo' });

// Validate a PGN Elo tag value; "?" / "-" / blank / non-numeric read as null.
export function parsePgnElo(value) {
  return parseKnownRating(value);
}

// Reads `WhiteElo`/`BlackElo` from review headers first, then from the PGN
// text (some imports store only the raw PGN), then the fallback rating
// (e.g. `game.whiteRating` parsed by the game library).
export function resolveReviewRating(review, color, fallbackRating = null) {
  const side = color === 'b' || color === 'black' ? 'b' : 'w';
  const headerValue = parsePgnElo(review?.headers?.[ELO_HEADER_KEYS[side]]);
  if (headerValue !== null) return headerValue;
  const pgn = typeof review?.pgn === 'string' ? review.pgn : '';
  if (pgn) {
    const match = pgn.match(new RegExp(`\\[${ELO_PGN_TAGS[side]}\\s+"([^"]*)"\\]`));
    if (match) {
      const pgnValue = parsePgnElo(match[1]);
      if (pgnValue !== null) return pgnValue;
    }
  }
  return parsePgnElo(fallbackRating);
}

function accuracyFromReview(review, color, nonBookMoves) {
  const summaryAccuracy = finiteNumber(review?.summaries?.[color]?.accuracy);
  if (summaryAccuracy !== null && summaryAccuracy >= 0 && summaryAccuracy <= 100) return summaryAccuracy;
  const values = [];
  for (const record of nonBookMoves) {
    const value = finiteNumber(record?.classification?.accuracy);
    if (value !== null && value >= 0 && value <= 100) values.push(value);
  }
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function acplFromReview(review, nonBookMoves, color) {
  let sum = 0;
  let count = 0;
  for (const record of nonBookMoves) {
    const loss = finiteNumber(record?.classification?.centipawnLoss);
    if (loss === null) continue;
    sum += Math.max(0, loss);
    count += 1;
  }
  if (count > 0) return sum / count;
  // Fallback for legacy / synthetic records without centipawnLoss: derive
  // from the engine eval before and after the move (White's perspective).
  let derivedSum = 0;
  let derivedCount = 0;
  for (const record of nonBookMoves) {
    const before = finiteNumber(record?.classification?.beforeCp);
    const after = finiteNumber(record?.classification?.afterCp);
    if (before === null || after === null) continue;
    const moverIsWhite = record?.color === 'w';
    const loss = moverIsWhite ? before - after : after - before;
    derivedSum += Math.max(0, loss);
    derivedCount += 1;
  }
  if (derivedCount > 0) return derivedSum / derivedCount;
  // Last resort: the stored summary string (e.g. "84.7").
  const stored = finiteNumber(review?.summaries?.[color]?.averageCentipawnLoss);
  return stored !== null && stored >= 0 ? stored : null;
}

/**
 * Collect everything the Game Rating and Game Quality need for one color of
 * a saved review. Returns `null` when the review has no usable data for that
 * side.
 *
 * @param {object} review Saved review (`{ headers, records, summaries, pgn }`).
 * @param {'w'|'b'} color Side to summarise.
 * @param {object} [options] `{ knownRating?: number|string, result?: string }`
 * @returns {{ color: 'w'|'b', accuracy: number|null, acpl: number|null, blunders: number, mistakes: number, misses: number, inaccuracies: number, classificationCounts: object, nonBookMoves: number, knownRating: number|null, result: string, sideStats: object, rating: number|null, quality: object|null }|null}
 */
export function buildSideGameSummary(review, color, options = {}) {
  if (!review || typeof review !== 'object') return null;
  if (color !== 'w' && color !== 'b') return null;
  const records = Array.isArray(review.records) ? review.records : [];
  const sideRecords = records.filter((record) => record && record.color === color);
  // Forced ("Only Legal Move") plies are excluded from every rated metric:
  // accuracy, ACPL, classification counts, non-book move count, and Game Quality.
  const nonBook = sideRecords.filter((record) => (
    record?.classification?.type !== 'book'
    && record?.classification?.type !== 'forced'
    && !isForcedMove(record)
  ));
  const classificationCounts = {};
  for (const record of nonBook) {
    const type = record?.classification?.type;
    if (typeof type !== 'string' || !type) continue;
    classificationCounts[type] = (classificationCounts[type] || 0) + 1;
  }
  const accuracy = accuracyFromReview(review, color, nonBook);
  const acpl = acplFromReview(review, nonBook, color);
  const nonBookMoves = nonBook.length;
  const blunders = classificationCounts.blunder || 0;
  const mistakes = classificationCounts.mistake || 0;
  const result = String(options?.result ?? review?.headers?.Result ?? '').trim();
  const knownRating = resolveReviewRating(review, color, options?.knownRating ?? null);
  if (!nonBookMoves && accuracy === null && acpl === null) return null;
  const sideStats = {
    accuracy,
    acpl,
    blundersPerGame: nonBookMoves ? blunders : null,
    mistakesPerGame: nonBookMoves ? mistakes : null,
    moves: nonBookMoves
  };
  const rating = computeGameRating(sideStats, {
    knownRating,
    result,
    moves: nonBookMoves,
    blunders,
    mistakes,
    misses: classificationCounts.miss || 0
  });
  const quality = computeGameQuality(classificationCounts, { nonBookMoves, accuracy });
  return {
    color,
    accuracy,
    acpl,
    blunders,
    mistakes,
    misses: classificationCounts.miss || 0,
    inaccuracies: classificationCounts.inaccuracy || 0,
    classificationCounts,
    nonBookMoves,
    knownRating,
    result,
    sideStats,
    rating,
    quality
  };
}
