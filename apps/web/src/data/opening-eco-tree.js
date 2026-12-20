// Full documented ECO variation catalog grouped by opening family & sub-variation.
// Pulls ALL matching lines directly from the bundled 3,865 CC0 Lichess ECO catalog
// (@openchesscoach/core) and lazily parses moves + per-move strategic annotations.

import core from '@openchesscoach/core';
import { parseSanLine } from './openings-guide.js';
import { annotateOpeningMoves } from '../utils/opening-move-annotator.js';

const { ECO_CATALOG = [] } = core;

const FAMILY_MATCHERS = Object.freeze({
  sicilian: {
    label: 'Sicilian Defense',
    ecoRanges: [['B20', 'B99']],
    nameRe: /^Sicilian Defense/i,
    stripRe: /^Sicilian Defense(?::\s*)?/i,
  },
  french: {
    label: 'French Defense',
    ecoRanges: [['C00', 'C19']],
    nameRe: /^French Defense/i,
    stripRe: /^French Defense(?::\s*)?/i,
  },
  'caro-kann': {
    label: 'Caro-Kann Defense',
    ecoRanges: [['B10', 'B19']],
    nameRe: /^Caro-Kann Defense/i,
    stripRe: /^Caro-Kann Defense(?::\s*)?/i,
  },
  italian: {
    label: 'Italian Game',
    ecoRanges: [['C50', 'C59']],
    nameRe: /^Italian Game|^Giuoco Piano|^Two Knights/i,
    stripRe: /^(?:Italian Game|Giuoco Piano|Two Knights Defense)(?::\s*)?/i,
  },
  'ruy-lopez': {
    label: 'Ruy Lopez',
    ecoRanges: [['C60', 'C99']],
    nameRe: /^Ruy Lopez/i,
    stripRe: /^Ruy Lopez(?::\s*)?/i,
  },
  'queens-gambit': {
    label: "Queen's Gambit",
    ecoRanges: [['D06', 'D69']],
    nameRe: /^Queen's Gambit/i,
    stripRe: /^Queen's Gambit(?::\s*|\s+)/i,
  },
  london: {
    label: 'London System',
    ecoRanges: [['D00', 'D05'], ['A45', 'A49']],
    nameRe: /London System/i,
    stripRe: /^.*?London System(?::\s*)?/i,
  },
  'kings-indian': {
    label: "King's Indian Defense",
    ecoRanges: [['E60', 'E99']],
    nameRe: /^King's Indian/i,
    stripRe: /^King's Indian (?:Defense|Attack)(?::\s*)?/i,
  },
  scandinavian: {
    label: 'Scandinavian Defense',
    ecoRanges: [['B01', 'B01']],
    nameRe: /^Scandinavian Defense/i,
    stripRe: /^Scandinavian Defense(?::\s*)?/i,
  },
  alekhine: {
    label: 'Alekhine Defense',
    ecoRanges: [['B02', 'B05']],
    nameRe: /^Alekhine Defense/i,
    stripRe: /^Alekhine Defense(?::\s*)?/i,
  },
  slav: {
    label: 'Slav & Semi-Slav Defense',
    ecoRanges: [['D10', 'D19'], ['D43', 'D49']],
    nameRe: /Slav Defense/i,
    stripRe: /^(?:Semi-)?Slav Defense(?::\s*)?/i,
  },
  'pirc-modern': {
    label: 'Pirc & Modern Defense',
    ecoRanges: [['B06', 'B09']],
    nameRe: /^(?:Pirc|Modern) Defense/i,
    stripRe: /^(?:Pirc|Modern) Defense(?::\s*)?/i,
  },
});

const SUB_FAMILY_CACHE = new Map();
const PARSED_CACHE = new Map();

function inRanges(eco, ranges) {
  const code = String(eco || '').toUpperCase();
  return ranges.some(([lo, hi]) => code >= lo && code <= hi);
}

function prettyLine(sans = []) {
  let out = '';
  sans.forEach((san, i) => {
    out += i % 2 === 0 ? `${i / 2 + 1}. ${san} ` : `${san} `;
  });
  return out.trim();
}

function makeSubFamily(rawName, stripRe) {
  const rest = String(rawName || '').replace(stripRe, '').trim();
  if (!rest) return 'Main Line';
  const parts = rest.split(/[:,]/).map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return 'Main Line';
  if (/^(declined|accepted|exchange)$/i.test(parts[0]) && parts[1]) {
    return `${parts[0]} · ${parts[1]}`;
  }
  return parts[0];
}

function makeVarId(slug, eco, rawName, idx) {
  const norm = String(rawName || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug}-${eco.toLowerCase()}-${norm}-${idx}`;
}

/**
 * Returns every documented CC0 ECO line belonging to an opening family slug,
 * grouped into clean sub-variation families (e.g., Najdorf 33, Dragon 43, ...).
 */
export function getOpeningEcoCatalog(slug) {
  const key = String(slug || '').trim().toLowerCase();
  if (SUB_FAMILY_CACHE.has(key)) return SUB_FAMILY_CACHE.get(key);
  const matcher = FAMILY_MATCHERS[key];
  if (!matcher) return { slug: key, label: '', total: 0, lines: [], groups: [] };

  const lines = [];
  const groupCounts = new Map();

  ECO_CATALOG.forEach((row, idx) => {
    const eco = row[0];
    const name = row[1];
    const movesText = row[2];
    if (!inRanges(eco, matcher.ecoRanges) && !matcher.nameRe.test(name)) return;
    if (!matcher.nameRe.test(name)) return;
    const subFamily = makeSubFamily(name, matcher.stripRe);
    const shortName = name.replace(matcher.stripRe, '').trim() || name;
    groupCounts.set(subFamily, (groupCounts.get(subFamily) || 0) + 1);
    lines.push({
      id: makeVarId(key, eco, name, idx),
      eco,
      fullName: name,
      name: shortName,
      subFamily,
      rawMoves: movesText,
    });
  });

  const groups = [...groupCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  const payload = {
    slug: key,
    label: matcher.label,
    total: lines.length,
    lines,
    groups,
  };
  SUB_FAMILY_CACHE.set(key, payload);
  return payload;
}

/**
 * Lazily parses any ECO variation entry into legal moves, FEN positions,
 * and rich per-move annotations.
 */
export function hydrateEcoVariation(entry) {
  if (!entry) return null;
  if (PARSED_CACHE.has(entry.id)) return PARSED_CACHE.get(entry.id);
  const parsed = parseSanLine(entry.rawMoves);
  const annotatedMoves = annotateOpeningMoves(parsed.moves, {
    variationName: entry.name || entry.fullName,
    ecoCode: entry.eco,
  });
  const result = {
    id: entry.id,
    name: entry.name || entry.fullName,
    ecoName: entry.fullName || entry.name,
    eco: entry.eco,
    subFamily: entry.subFamily || 'Main Line',
    lineSan: prettyLine(annotatedMoves.map((m) => m.san)),
    movesSan: annotatedMoves.map((m) => m.san),
    movesUci: annotatedMoves.map((m) => m.uci),
    moves: annotatedMoves,
    positions: parsed.positions,
    finalFen: parsed.finalFen,
  };
  PARSED_CACHE.set(entry.id, result);
  return result;
}

/**
 * Match any curated opening course (from CURATED_OPENING_COURSES) to its
 * full parent ECO family slug so Guided Courses expose the whole variation tree.
 */
export function findEcoSlugForCourse(course) {
  if (!course) return '';
  const hay = `${course.id || ''} ${course.name || ''} ${course.variation || ''}`.toLowerCase();
  if (hay.includes('sicilian')) return 'sicilian';
  if (hay.includes('french')) return 'french';
  if (hay.includes('caro-kann') || hay.includes('caro kann')) return 'caro-kann';
  if (hay.includes('ruy lopez') || hay.includes('spanish')) return 'ruy-lopez';
  if (hay.includes('italian') || hay.includes('giuoco') || hay.includes('evans') || hay.includes('two knights')) return 'italian';
  if (hay.includes("queen's gambit") || hay.includes('queens gambit') || hay.includes('qgd') || hay.includes('qga')) return 'queens-gambit';
  if (hay.includes('slav')) return 'slav';
  if (hay.includes("king's indian") || hay.includes('kings indian')) return 'kings-indian';
  if (hay.includes('london')) return 'london';
  if (hay.includes('scandinavian')) return 'scandinavian';
  if (hay.includes('alekhine')) return 'alekhine';
  if (hay.includes('pirc') || hay.includes('modern')) return 'pirc-modern';
  return '';
}

export const SUPPORTED_ECO_SLUGS = Object.freeze(Object.keys(FAMILY_MATCHERS));
