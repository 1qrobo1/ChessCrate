// Shared exact 100-Elo peer-band lookup backed by the calibrated 21-band
// benchmark file (400-499 ... 2300-2399, 2400+). Every surface that labels a
// player's peer bracket (DNA reports, review insights, chart fallbacks) reads
// from here so the displayed band always matches the benchmark data.

import eloBenchmarks from '../data/elo-benchmarks.json' with { type: 'json' };
import { DEFAULT_FALLBACK_ELO } from '../config/app-constants.js';

const DEFAULT_ELO = DEFAULT_FALLBACK_ELO;

const PEER_BANDS = (Array.isArray(eloBenchmarks?.meta?.bracketKeys)
  ? eloBenchmarks.meta.bracketKeys
  : Object.keys(eloBenchmarks?.brackets || {}))
  .map((key) => {
    const bracket = eloBenchmarks?.brackets?.[key];
    const min = Number(bracket?.min);
    const max = Number(bracket?.max);
    if (!Number.isFinite(min) || !Number.isFinite(max) || max < min) return null;
    return Object.freeze({
      key: String(key),
      label: bracket?.label ? String(bracket.label) : `${min}-${max}`,
      min,
      max
    });
  })
  .filter(Boolean)
  .sort((a, b) => a.min - b.min);

/**
 * Resolve an Elo rating to its calibrated 100-Elo peer band.
 * Ratings below the first band clamp to 400-499; ratings at/above 2400 clamp
 * to the open-ended 2400+ band. `tier` keeps the legacy 0..1 peer-strength
 * ramp used by peer-percentage formulas.
 */
export function peerBandForElo(baselineElo = DEFAULT_ELO) {
  const raw = Number(baselineElo);
  const elo = Number.isFinite(raw) ? raw : DEFAULT_ELO;
  let band = PEER_BANDS[0];
  for (const candidate of PEER_BANDS) {
    if (elo >= candidate.min) band = candidate;
  }
  const tier = Math.max(0, Math.min(1, (elo - 600) / 1800));
  return {
    key: band.key,
    label: band.label,
    low: band.min,
    high: band.max,
    tier
  };
}

export const PEER_BAND_KEYS = Object.freeze(PEER_BANDS.map((band) => band.key));
