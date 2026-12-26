// Single source of truth for semantic move/evaluation colors in JS / Canvas / SVG.
// Mirrors the `--semantic-*` tokens in `src/styles/tokens.css`. CSS consumers
// should keep using the CSS variables; JS consumers (board markers, eval dots,
// DNA charts) must read from here or from `semanticCssVar()` so there is no
// ad-hoc hex drift between the two layers.
//
// Meaning contract:
//   brilliant  = cyan / teal          great     = royal blue
//   best       = vivid emerald        excellent = fresh green
//   good       = sage / leaf green    book      = warm tan (never orange)
//   inaccuracy = yellow / gold        mistake   = orange
//   miss       = soft red / coral     blunder   = red
//   forced     = neutral grey/slate   (Only Legal Move: no choice, no score)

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
// positive=green, elite=dark blue, caution=yellow/amber,
// warning/mixed=orange, danger/weakness/bad=red, only-move=excellent.
export const SEMANTIC_ALIASES = Object.freeze({
  positive: 'best',
  elite: 'great',
  caution: 'inaccuracy',
  warning: 'mistake',
  mixed: 'mistake',
  danger: 'blunder',
  weakness: 'blunder',
  bad: 'blunder',
  'only-move': 'excellent',
  onlymove: 'excellent',
  'only-legal-move': 'forced',
  legalmove: 'forced'
});

export const SEMANTIC_PALETTES = Object.freeze({
  'forest-club': Object.freeze({
    brilliant: Object.freeze({ bg: '#22D3EE', fg: '#042F2E', text: '#67E8F9', surface: 'rgba(34, 211, 238, 0.14)', border: 'rgba(34, 211, 238, 0.45)' }),
    great: Object.freeze({ bg: '#2563EB', fg: '#FFFFFF', text: '#93C5FD', surface: 'rgba(59, 130, 246, 0.16)', border: 'rgba(96, 165, 250, 0.48)' }),
    best: Object.freeze({ bg: '#10B981', fg: '#022C22', text: '#6EE7B7', surface: 'rgba(16, 185, 129, 0.15)', border: 'rgba(52, 211, 153, 0.45)' }),
    excellent: Object.freeze({ bg: '#22C55E', fg: '#052E16', text: '#86EFAC', surface: 'rgba(34, 197, 94, 0.14)', border: 'rgba(74, 222, 128, 0.42)' }),
    good: Object.freeze({ bg: '#8FBF6A', fg: '#10210A', text: '#A7D28F', surface: 'rgba(143, 191, 106, 0.14)', border: 'rgba(143, 191, 106, 0.42)' }),
    book: Object.freeze({ bg: '#B08968', fg: '#1F1208', text: '#D6B79A', surface: 'rgba(176, 137, 104, 0.16)', border: 'rgba(176, 137, 104, 0.44)' }),
    inaccuracy: Object.freeze({ bg: '#FACC15', fg: '#1A1400', text: '#FDE047', surface: 'rgba(250, 204, 21, 0.14)', border: 'rgba(250, 204, 21, 0.44)' }),
    mistake: Object.freeze({ bg: '#F97316', fg: '#1F0E00', text: '#FDBA74', surface: 'rgba(249, 115, 22, 0.15)', border: 'rgba(249, 115, 22, 0.45)' }),
    miss: Object.freeze({ bg: '#FB7185', fg: '#2A0606', text: '#FDA4AF', surface: 'rgba(251, 113, 133, 0.15)', border: 'rgba(251, 113, 133, 0.45)' }),
    blunder: Object.freeze({ bg: '#DC2626', fg: '#FFFFFF', text: '#FCA5A5', surface: 'rgba(220, 38, 38, 0.18)', border: 'rgba(248, 113, 113, 0.5)' }),
    forced: Object.freeze({ bg: '#94A3B8', fg: '#0F172A', text: '#CBD5E1', surface: 'rgba(148, 163, 184, 0.14)', border: 'rgba(148, 163, 184, 0.42)' })
  }),
  'frutiger-aero': Object.freeze({
    brilliant: Object.freeze({ bg: '#22D3EE', fg: '#042F2E', text: '#0E7490', surface: 'rgba(14, 116, 144, 0.10)', border: 'rgba(14, 116, 144, 0.40)' }),
    great: Object.freeze({ bg: '#2563EB', fg: '#FFFFFF', text: '#1D4ED8', surface: 'rgba(29, 78, 216, 0.10)', border: 'rgba(29, 78, 216, 0.40)' }),
    best: Object.freeze({ bg: '#10B981', fg: '#022C22', text: '#047857', surface: 'rgba(4, 120, 87, 0.10)', border: 'rgba(4, 120, 87, 0.38)' }),
    excellent: Object.freeze({ bg: '#22C55E', fg: '#052E16', text: '#15803D', surface: 'rgba(21, 128, 61, 0.10)', border: 'rgba(21, 128, 61, 0.38)' }),
    good: Object.freeze({ bg: '#8FBF6A', fg: '#10210A', text: '#4D7C0F', surface: 'rgba(77, 124, 15, 0.10)', border: 'rgba(77, 124, 15, 0.35)' }),
    book: Object.freeze({ bg: '#B08968', fg: '#1F1208', text: '#7C4A1E', surface: 'rgba(124, 74, 30, 0.10)', border: 'rgba(124, 74, 30, 0.35)' }),
    inaccuracy: Object.freeze({ bg: '#FACC15', fg: '#1A1400', text: '#854D0E', surface: 'rgba(250, 204, 21, 0.18)', border: 'rgba(161, 98, 7, 0.45)' }),
    mistake: Object.freeze({ bg: '#F97316', fg: '#1F0E00', text: '#C2410C', surface: 'rgba(234, 88, 12, 0.10)', border: 'rgba(194, 65, 12, 0.40)' }),
    miss: Object.freeze({ bg: '#FB7185', fg: '#2A0606', text: '#BE123C', surface: 'rgba(190, 18, 60, 0.09)', border: 'rgba(190, 18, 60, 0.38)' }),
    blunder: Object.freeze({ bg: '#DC2626', fg: '#FFFFFF', text: '#B91C1C', surface: 'rgba(185, 28, 28, 0.09)', border: 'rgba(185, 28, 28, 0.40)' }),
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
