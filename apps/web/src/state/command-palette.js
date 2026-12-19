import { PALETTE_GROUP_ORDER, manifestSearchItems } from '../routes/route-manifest.js';

export const COMMAND_PALETTE_GROUP_ORDER = PALETTE_GROUP_ORDER;

// Retained as a named export for callers/tests that inspect search tuning.
// Matching no longer uses broad fuzzy scoring; see searchCommandPalette below.
export const COMMAND_PALETTE_FUSE_OPTIONS = Object.freeze({
  keys: [
    { name: 'title', weight: 0.5 },
    { name: 'keywords', weight: 0.3 },
    { name: 'subtitle', weight: 0.12 },
    { name: 'path', weight: 0.08 }
  ],
  threshold: 0.3,
  distance: 80,
  ignoreLocation: true,
  includeScore: true,
  minMatchCharLength: 2,
  findAllMatches: true,
  shouldSort: true
});

export const COMMAND_PALETTE_ITEMS = Object.freeze(
  manifestSearchItems().map((entry) => Object.freeze({
    ...entry,
    keywords: Object.freeze([...entry.keywords])
  }))
);

const STOP_WORDS = new Set(['a', 'an', 'the', 'to', 'of', 'for', 'and', 'in', 'on', 'with', 'my', 'me']);

export function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[^a-z0-9/+\s-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Optimal String Alignment (Damerau-Levenshtein) edit distance.
 * Adjacent transpositions count as one edit.
 */
export function damerauLevenshteinDistance(a, b) {
  const s = normalizeText(a).replace(/\s+/g, '');
  const t = normalizeText(b).replace(/\s+/g, '');
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      let best = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
        best = Math.min(best, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = best;
    }
  }
  return dp[m][n];
}

function buildTerms(item) {
  const title = normalizeText(item.title);
  const label = normalizeText(item.label || item.title);
  const subtitle = normalizeText(item.subtitle || '');
  const path = normalizeText(item.path || '').replace(/^\//, '').replace(/\//g, ' ');
  const id = normalizeText(item.id || '').replace(/[-_/]+/g, ' ');
  const keywordTerms = (item.keywords || []).map(normalizeText).filter(Boolean);
  const titleWords = [...new Set([...title.split(' '), ...label.split(' ')].filter(Boolean))];
  const keywordWords = [...new Set(keywordTerms.flatMap((kw) => kw.split(' ')).filter(Boolean))];
  const subtitleWords = [...new Set(subtitle.split(' ').filter(Boolean))];
  const pathWords = [...new Set([...path.split(' '), ...id.split(' ')].filter(Boolean))];
  return {
    title,
    label,
    subtitle,
    path,
    id,
    keywordTerms,
    titleWords,
    keywordWords,
    subtitleWords,
    pathWords,
    allPhrases: [title, label, subtitle, ...keywordTerms, path, id].filter(Boolean)
  };
}

function typoScore(token, words) {
  if (token.length < 4) return null;
  const maxEdits = token.length <= 5 ? 1 : 2;
  let best = null;
  for (const word of words) {
    if (word.length < 4) continue;
    if (Math.abs(word.length - token.length) > maxEdits) continue;
    // Require the same starting letter to avoid unrelated matches.
    if (word[0] !== token[0]) continue;
    const dist = damerauLevenshteinDistance(token, word);
    if (dist > maxEdits) continue;
    const ratio = dist / Math.max(token.length, word.length);
    if (ratio > 0.3) continue;
    const score = 0.34 + ratio;
    best = best === null ? score : Math.min(best, score);
  }
  return best;
}

function tokenScore(token, terms) {
  // Exact and prefix matches on the title/label always win.
  if (terms.title === token || terms.label === token) return 0;
  if (terms.titleWords.includes(token) || terms.labelWords?.includes(token)) return 0.01;
  if (token.length >= 2 && (terms.title.startsWith(token) || terms.label.startsWith(token))) return 0.04;
  if (terms.titleWords.some((word) => word.startsWith(token))) return 0.07;

  // Curated synonyms/keywords next.
  if (terms.keywordTerms.includes(token)) return 0.08;
  if (terms.keywordWords.includes(token)) return 0.1;
  if (token.length >= 2 && terms.keywordWords.some((word) => word.startsWith(token))) return 0.14;
  if (terms.keywordTerms.some((phrase) => phrase.startsWith(token))) return 0.16;

  // Subtitles and paths support discovery, but rank below explicit names.
  if (terms.subtitleWords.includes(token)) return 0.2;
  if (token.length >= 2 && terms.subtitleWords.some((word) => word.startsWith(token))) return 0.24;
  if (terms.pathWords.includes(token)) return 0.22;
  if (token.length >= 2 && terms.pathWords.some((word) => word.startsWith(token))) return 0.26;

  // Whole-word typo tolerance for fast typing.
  const titleTypo = typoScore(token, terms.titleWords);
  if (titleTypo !== null) return titleTypo;
  const keywordTypo = typoScore(token, terms.keywordWords);
  if (keywordTypo !== null) return keywordTypo;

  // Allow a phrase substring in the title/keywords (e.g. "game review").
  if (token.length >= 4 && terms.allPhrases.some((phrase) => phrase.includes(token))) return 0.3;
  return null;
}

function scoreItem(item, query, tokens, terms) {
  if (!tokens.length) return 1;
  let sum = 0;
  for (const token of tokens) {
    const score = tokenScore(token, terms);
    if (score === null) return null;
    sum += score;
  }
  let combined = sum / tokens.length;

  // Whole-query bonuses keep canonical titles ahead of incidental matches.
  if (terms.title === query || terms.label === query) combined -= 1;
  else if (terms.title.startsWith(query) || terms.label.startsWith(query)) combined -= 0.45;
  else if (terms.titleWords.includes(query) || terms.labelWords?.includes(query)) combined -= 0.16;
  else if (terms.keywordTerms.includes(query)) combined -= 0.08;
  return combined;
}

/**
 * Deterministic token/prefix/synonym search.
 * Lower score is better. Every meaningful query token must match.
 */
export function searchCommandPalette(query, items = COMMAND_PALETTE_ITEMS) {
  const normalized = normalizeText(query);
  if (!normalized) return [...items];

  const rawTokens = normalized.split(' ').filter(Boolean);
  const meaningful = rawTokens.filter((token) => !STOP_WORDS.has(token));
  const tokens = [...new Set(meaningful.length ? meaningful : rawTokens)];

  const scored = [];
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    const terms = buildTerms(item);
    terms.labelWords = terms.label.split(' ').filter(Boolean);
    const score = scoreItem(item, normalized, tokens, terms);
    if (score !== null) scored.push({ item, score, index });
  }

  return scored
    .sort((a, b) => (a.score - b.score) || (a.index - b.index))
    .map((entry) => entry.item);
}

/**
 * Groups matches under quiet headers. When searching, groups are ordered by
 * their highest-ranked match so the best result is always at the top.
 */
export function groupCommandPaletteResults(query, items = COMMAND_PALETTE_ITEMS) {
  const normalized = normalizeText(query);
  const matched = searchCommandPalette(normalized, items);
  if (!matched.length) return [];

  const buckets = new Map();
  for (const item of matched) {
    if (!buckets.has(item.group)) buckets.set(item.group, []);
    buckets.get(item.group).push(item);
  }

  if (!normalized) {
    return COMMAND_PALETTE_GROUP_ORDER
      .filter((name) => buckets.has(name))
      .map((name) => ({ name, items: buckets.get(name) }));
  }

  return [...buckets.entries()].map(([name, groupItems]) => ({
    name,
    items: groupItems
  }));
}
