import { parseClockComments } from '../utils/chess.js';
import { DRILL_CLASSIFICATION_TYPES, OPENING_PHASE_MAX_PLY } from './openingDrills.js';

// Chess DNA statistics computed only from data saved in this browser. Every
// dimension states its evidence; trend readings and the time-pressure
// threshold are heuristics and are labeled experimental. No rating model is
// involved and none is invented here.

export const MISTAKE_TYPES = Object.freeze(['blunder', 'mistake', 'miss', 'inaccuracy']);
export const TIME_PRESSURE_SECONDS = 30;

// Games whose player identity is known (import username matches a header).
export function identifiedPlayerGames(library) {
  return (Array.isArray(library) ? library : []).flatMap((item) => {
    const username = String(item.username || '').toLowerCase();
    const headers = item.review?.headers || {};
    const playerColor = username && String(headers.White || '').toLowerCase() === username ? 'w'
      : username && String(headers.Black || '').toLowerCase() === username ? 'b' : null;
    return playerColor ? [{ item, playerColor }] : [];
  });
}

export function playerRecords(identifiedGames) {
  return identifiedGames.flatMap(({ item, playerColor }) =>
    (item.review?.records || []).filter((record) => record.color === playerColor));
}

// 'M:SS' or 'H:MM:SS' clock stamps (as produced by parseClockComments) to
// seconds; null for anything malformed.
export function clockToSeconds(stamp) {
  const parts = String(stamp || '').split(':').map(Number);
  if (parts.some((part) => !Number.isFinite(part))) return null;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return null;
}

// parseClockComments documents that clock comments appear in move order with
// index === ply, so per-move remaining time can be matched to records only
// when the PGN supplies one valid clock stamp per reviewed ply.
export function timePressureReport(identifiedGames) {
  let clockGames = 0;
  let timedMoves = 0;
  let mistakes = 0;
  for (const { item, playerColor } of identifiedGames) {
    const allRecords = Array.isArray(item.review?.records) ? item.review.records.filter(Boolean) : [];
    const stamps = parseClockComments(item.review?.pgn);
    if (!stamps.length || stamps.length !== allRecords.length) continue;
    const secondsByPly = stamps.map(clockToSeconds);
    if (secondsByPly.some((seconds) => seconds === null)) continue;
    clockGames += 1;
    for (const record of allRecords.filter((entry) => entry.color === playerColor)) {
      const ply = Number(record?.ply);
      if (!Number.isInteger(ply) || ply < 0 || ply >= secondsByPly.length) continue;
      const seconds = secondsByPly[ply];
      if (seconds === null) continue;
      timedMoves += 1;
      if (seconds <= TIME_PRESSURE_SECONDS && MISTAKE_TYPES.includes(record?.classification?.type)) mistakes += 1;
    }
  }
  return { clockGames, timedMoves, mistakes, anyClocks: clockGames > 0 };
}

function gameTimestampFor(item) {
  const direct = Number(item?.playedAt || item?.endTime || item?.createdAt || item?.savedAt);
  if (Number.isFinite(direct) && direct > 1e11) return direct;
  if (Number.isFinite(direct) && direct > 1e8 && direct < 1e11) return direct * 1000;
  const rawDate = String(item?.review?.headers?.UTCDate || item?.review?.headers?.Date || item?.headers?.Date || '').trim();
  const match = rawDate.match(/^(\d{4})[.\-/](\d{2})[.\-/](\d{2})/);
  if (match && match[1] !== '????') {
    const ms = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    if (Number.isFinite(ms)) return ms;
  }
  return null;
}

// Per-game accuracy of the identified player, oldest first, plus an
// experimental direction reading (recent half versus earlier half).
export function accuracyTrend(identifiedGames) {
  const samples = identifiedGames
    .map(({ item, playerColor }) => {
      const accuracy = Number(item.review?.summaries?.[playerColor]?.accuracy);
      if (!Number.isFinite(accuracy)) return null;
      const numericId = Number(item.id);
      const idOrder = Number.isFinite(numericId) ? numericId : 0;
      const ts = gameTimestampFor(item);
      return {
        title: item.title,
        at: ts !== null ? ts : idOrder,
        _dated: ts !== null ? 1 : 0,
        _idOrder: idOrder,
        _idText: String(item.id ?? ''),
        accuracy
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a._dated !== b._dated) return a._dated - b._dated;
      if (a.at !== b.at) return a.at - b.at;
      if (a._idOrder !== b._idOrder) return a._idOrder - b._idOrder;
      return a._idText.localeCompare(b._idText);
    })
    .map(({ title, at, accuracy }) => ({ title, at, accuracy }));
  if (!samples.length) return { samples, latest: null, trend: null, delta: null };
  const latest = samples[samples.length - 1].accuracy;
  let trend = null;
  let delta = null;
  if (samples.length >= 4) {
    const half = Math.floor(samples.length / 2);
    const average = (list) => list.reduce((sum, sample) => sum + sample.accuracy, 0) / list.length;
    const early = average(samples.slice(0, samples.length - half));
    const recent = average(samples.slice(samples.length - half));
    delta = recent - early;
    trend = delta >= 2 ? 'improving' : delta <= -2 ? 'slipping' : 'steady';
  }
  return { samples, latest, trend, delta };
}

// Counts per mistake family, in canonical display order.
export function mistakeTypeCounts(records) {
  const counts = { blunder: 0, mistake: 0, miss: 0, inaccuracy: 0 };
  for (const record of records) {
    const type = record?.classification?.type;
    if (counts[type] !== undefined) counts[type] += 1;
  }
  return counts;
}

// Opening-phase errors (the same bounds the Opening Trainer drills use).
export function openingMistakeStats(identifiedGames) {
  let gamesWithOpeningError = 0;
  const positions = new Set();
  for (const { item, playerColor } of identifiedGames) {
    const error = (item.review?.records || []).find((record) =>
      record?.color === playerColor
      && Number(record?.ply) < OPENING_PHASE_MAX_PLY
      && DRILL_CLASSIFICATION_TYPES.includes(record?.classification?.type));
    if (error) {
      gamesWithOpeningError += 1;
      positions.add(error.prevFen);
    }
  }
  return { games: identifiedGames.length, gamesWithOpeningError, positions: positions.size };
}

