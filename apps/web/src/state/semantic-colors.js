// Single source of truth for semantic move/evaluation colors in JS / Canvas / SVG.
// Mirrors the `--semantic-*` tokens in `src/styles/tokens.css`. CSS consumers
// should keep using the CSS variables; JS consumers (board markers, eval dots,
// DNA charts) must read from here or from `semanticCssVar()` so there is no
// ad-hoc hex drift between the two layers.
//
// Meaning contract:
//   brilliant  = teal                 great     = steel blue
//   best       = leaf green           excellent = yellow-green
//   good       = sage green           book      = warm tan (never orange)
//   inaccuracy = gold / yellow        mistake   = amber / orange
//   miss       = salmon / coral       blunder   = brick red
//   forced     = neutral grey/slate   (Only Legal Move: no choice, no score)
//
// bg/fg values are the original move-classification hexes from 5f5e8f5
// (verified verbatim against tokens.css). -text/-surface/-border are subtle
// legible shades derived from those same base hues.

export const SEMANTIC_THEMES = Object.freeze(['forest-club', 'frutiger-aero']);

export const SEMANTIC_TIERS = Object.freeze([
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
  'forced'
]);

export const SEMANTIC_PARTS = Object.freeze(['bg', 'fg', 'text', 'surface', 'border']);

// Status / classifier aliases -> canonical tier.
// positive/strong=green, elite/great=dark blue, caution=yellow/amber,
// warning/mixed=orange, danger/weakness/bad/rough=red, neutral/forced=slate,
// only-move=excellent.
export const SEMANTIC_ALIASES = Object.freeze({
  positive: 'best',
  strong: 'best',
  elite: 'great',
  caution: 'inaccuracy',
  warning: 'mistake',
  mixed: 'mistake',
  danger: 'blunder',
  weakness: 'blunder',
  bad: 'blunder',
  rough: 'blunder',
  neutral: 'forced',
  'only-move': 'excellent',
  onlymove: 'excellent',
  'only-legal-move': 'forced',
  legalmove: 'forced'
});

export const SEMANTIC_PALETTES = Object.freeze({
  'forest-club': Object.freeze({
    brilliant: Object.freeze({ bg: '#26C2A3', fg: '#000000', text: '#7DDAC8', surface: 'rgba(38, 194, 163, 0.16)', border: 'rgba(38, 194, 163, 0.45)' }),
    great: Object.freeze({ bg: '#5C8BB0', fg: '#000000', text: '#9DB9D0', surface: 'rgba(92, 139, 176, 0.16)', border: 'rgba(92, 139, 176, 0.45)' }),
    best: Object.freeze({ bg: '#81B64C', fg: '#000000', text: '#B3D394', surface: 'rgba(129, 182, 76, 0.16)', border: 'rgba(129, 182, 76, 0.45)' }),
    excellent: Object.freeze({ bg: '#96BC4B', fg: '#000000', text: '#C0D793', surface: 'rgba(150, 188, 75, 0.16)', border: 'rgba(150, 188, 75, 0.45)' }),
    good: Object.freeze({ bg: '#96AF8B', fg: '#000000', text: '#C0CFB9', surface: 'rgba(150, 175, 139, 0.16)', border: 'rgba(150, 175, 139, 0.45)' }),
    book: Object.freeze({ bg: '#A88865', fg: '#000000', text: '#CBB8A3', surface: 'rgba(168, 136, 101, 0.16)', border: 'rgba(168, 136, 101, 0.45)' }),
    inaccuracy: Object.freeze({ bg: '#F7C631', fg: '#000000', text: '#FADD83', surface: 'rgba(247, 198, 49, 0.16)', border: 'rgba(247, 198, 49, 0.45)' }),
    mistake: Object.freeze({ bg: '#E6912C', fg: '#000000', text: '#F0BD80', surface: 'rgba(230, 145, 44, 0.16)', border: 'rgba(230, 145, 44, 0.45)' }),
    miss: Object.freeze({ bg: '#FF7769', fg: '#000000', text: '#FFADA5', surface: 'rgba(255, 119, 105, 0.16)', border: 'rgba(255, 119, 105, 0.45)' }),
    blunder: Object.freeze({ bg: '#CA3431', fg: '#FFFFFF', text: '#DF8583', surface: 'rgba(202, 52, 49, 0.16)', border: 'rgba(202, 52, 49, 0.45)' }),
    forced: Object.freeze({ bg: '#94A3B8', fg: '#0F172A', text: '#CBD5E1', surface: 'rgba(148, 163, 184, 0.14)', border: 'rgba(148, 163, 184, 0.42)' })
  }),
  'frutiger-aero': Object.freeze({
    brilliant: Object.freeze({ bg: '#26C2A3', fg: '#000000', text: '#136152', surface: 'rgba(38, 194, 163, 0.12)', border: 'rgba(38, 194, 163, 0.42)' }),
    great: Object.freeze({ bg: '#5C8BB0', fg: '#000000', text: '#2E4658', surface: 'rgba(92, 139, 176, 0.12)', border: 'rgba(92, 139, 176, 0.42)' }),
    best: Object.freeze({ bg: '#81B64C', fg: '#000000', text: '#415B26', surface: 'rgba(129, 182, 76, 0.12)', border: 'rgba(129, 182, 76, 0.42)' }),
    excellent: Object.freeze({ bg: '#96BC4B', fg: '#000000', text: '#4B5E26', surface: 'rgba(150, 188, 75, 0.12)', border: 'rgba(150, 188, 75, 0.42)' }),
    good: Object.freeze({ bg: '#96AF8B', fg: '#000000', text: '#4B5846', surface: 'rgba(150, 175, 139, 0.12)', border: 'rgba(150, 175, 139, 0.42)' }),
    book: Object.freeze({ bg: '#A88865', fg: '#000000', text: '#544433', surface: 'rgba(168, 136, 101, 0.12)', border: 'rgba(168, 136, 101, 0.42)' }),
    inaccuracy: Object.freeze({ bg: '#F7C631', fg: '#000000', text: '#7C6319', surface: 'rgba(247, 198, 49, 0.12)', border: 'rgba(247, 198, 49, 0.42)' }),
    mistake: Object.freeze({ bg: '#E6912C', fg: '#000000', text: '#734916', surface: 'rgba(230, 145, 44, 0.12)', border: 'rgba(230, 145, 44, 0.42)' }),
    miss: Object.freeze({ bg: '#FF7769', fg: '#000000', text: '#803C35', surface: 'rgba(255, 119, 105, 0.12)', border: 'rgba(255, 119, 105, 0.42)' }),
    blunder: Object.freeze({ bg: '#CA3431', fg: '#FFFFFF', text: '#651A19', surface: 'rgba(202, 52, 49, 0.12)', border: 'rgba(202, 52, 49, 0.42)' }),
    forced: Object.freeze({ bg: '#64748B', fg: '#FFFFFF', text: '#475569', surface: 'rgba(100, 116, 139, 0.10)', border: 'rgba(100, 116, 139, 0.38)' })
  })
});

// Card / tile surfaces the `-text` tokens are designed to sit on.
export const SEMANTIC_SURFACES = Object.freeze({
  'forest-club': Object.freeze(['#111214', '#17181B']),
  'frutiger-aero': Object.freeze(['#FFFFFF', '#EDF7FF'])
});

export function canonicalTier(tier) {
  const key = String(tier || '').trim().toLowerCase();
  const mapped = SEMANTIC_ALIASES[key] || key;
  return SEMANTIC_TIERS.includes(mapped) ? mapped : null;
}

export function normalizeSemanticTheme(theme) {
  const key = String(theme || '').trim().toLowerCase();
  return SEMANTIC_THEMES.includes(key) ? key : 'forest-club';
}

/** Resolve the active palette theme from the DOM (`data-ui-style` / `data-theme`). */
export function detectSemanticTheme(root = typeof document !== 'undefined' ? document.documentElement : null) {
  if (!root?.getAttribute) return 'forest-club';
  const style = root.getAttribute('data-ui-style') || root.getAttribute('data-theme');
  if (style === 'frutiger-aero') return 'frutiger-aero';
  if (root.getAttribute('data-ui-tone') === 'light') return 'frutiger-aero';
  return 'forest-club';
}

/**
 * Resolve a semantic color value for JS / Canvas / SVG consumers.
 * @param {string} tier canonical tier or alias (e.g. 'positive', 'only-move')
 * @param {'forest-club'|'frutiger-aero'} [theme='forest-club']
 * @param {'bg'|'fg'|'text'|'surface'|'border'} [part='bg']
 * @returns {string} hex or rgba() string, or '' if the tier is unknown.
 */
export function semanticColor(tier, theme = 'forest-club', part = 'bg') {
  const canonical = canonicalTier(tier);
  if (!canonical) return '';
  const palette = SEMANTIC_PALETTES[normalizeSemanticTheme(theme)];
  return palette[canonical][part] || '';
}

/**
 * CSS variable reference for a semantic tier/part.
 * `semanticCssVar('best')` -> `var(--semantic-best-text)` (bare alias = text token).
 */
export function semanticCssVar(tier, part = 'text') {
  const canonical = canonicalTier(tier);
  if (!canonical) return '';
  return `var(--semantic-${canonical}-${part || 'text'})`;
}

/* ── WCAG contrast helpers (shared by consumers and the palette test) ────── */

export function parseHexColor(hex) {
  let h = String(hex || '').trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function channelLuminance(value) {
  const v = value / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(color) {
  const rgb = parseHexColor(color);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map(channelLuminance);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2.1 contrast ratio between two opaque hex colors (1..21). */
export function contrastRatio(a, b) {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const hi = Math.max(la, lb);
  const lo = Math.min(la, lb);
  return (hi + 0.05) / (lo + 0.05);
}

/* ── Shared JS color literals for Canvas/SVG consumers ────────────────────── */
/** Coral threat arrow color (mirrors --destructive / --occ-danger). */
export const CORAL_THREAT_COLOR = '#FF7570';
/** Suggested best-move arrow color: the canonical 'best' classification fill. */
export const BEST_MOVE_COLOR = SEMANTIC_PALETTES['forest-club'].best.bg;
