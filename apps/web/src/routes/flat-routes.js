import { ROUTE_MANIFEST_BY_ID } from './route-manifest.js';

/**
 * Flat top-level routing registry for ChessCrate's Command-Driven architecture.
 *
 * Every destination lives at a single, non-nested top-level path so users can
 * jump anywhere via Ctrl+K (Cmd+K) or direct URL without deep path hierarchies.
 * Canonical destinations live in route-manifest.js; this module maps paths to
 * sections and titles for the shell.
 */

/**
 * Strictly restrained left-sidebar destinations.
 * Discovery of all flat training, analysis, and database routes lives in the
 * global Ctrl+K / Cmd+K Command Palette.
 */
export const MINIMAL_SIDEBAR_ROUTES = Object.freeze([
  { id: 'dashboard', label: 'Dashboard', path: '/dashboard', icon: 'home' },
  { id: 'review', label: 'Review', path: '/review', icon: 'chart' },
  { id: 'settings', label: 'Settings', path: '/settings', icon: 'settings' }
]);

const KNOWN_SECTIONS = new Set([
  'dashboard',
  'review',
  'daily',
  'library',
  'puzzles',
  'woodpecker',
  'shield',
  'training',
  'conversion',
  'openings',
  'coach',
  'sparring',
  'leaderboard',
  'dna',
  'account',
  'courses',
  'settings',
  'analysis',
  'sandbox',
  'endgames',
  'puzzle-analysis',
  'styles',
  'gm-games',
  'telemetry',
  'prophylaxis',
  'audit',
  'pacing',
  'visualization',
  'matrix',
  'mate-drill',
  'quiet-moves',
  'eval-drill',
  'intuition-storm',
  'maneuvers',
  'opening-weakness',
  'more'
]);

const SETTINGS_TAB_BY_SECTION = Object.freeze({
  'settings-navigation': 'navigation',
  'settings-review': 'review',
  'settings-accounts': 'accounts',
  'settings-data': 'data',
  'settings-coach': 'coach',
  'settings-appearance': 'appearance'
});

export const SETTINGS_SECTION_TABS = Object.freeze({ ...SETTINGS_TAB_BY_SECTION });

export function settingsTabForSection(section) {
  return SETTINGS_TAB_BY_SECTION[section] || null;
}

const ROUTE_ALIASES = Object.freeze({
  opening: 'openings',
  puzzle: 'puzzles',
  game: 'review',
  games: 'review',
  play: 'review',
  'immersive-review': 'review',
  telemetry: 'gm-games',
  'settings-navigation': 'settings',
  'settings-review': 'settings',
  'settings-accounts': 'settings',
  'settings-data': 'settings',
  'settings-coach': 'settings',
  'settings-appearance': 'settings'
});

export function pathToSection(pathname = '/') {
  const raw = String(pathname || '');
  const [pathPart, queryPart = ''] = raw.split('#')[0].split('?');
  const cleaned = pathPart.replace(/^\/+|\/+$/g, '');
  if (cleaned === 'settings' || cleaned.startsWith('settings/')) return 'settings';
  if (cleaned === 'puzzles') {
    try {
      if (new URLSearchParams(queryPart).get('mode') === 'shield') return 'shield';
    } catch (_error) { /* fall through to puzzles */ }
  }
  const resolved = ROUTE_ALIASES[cleaned] || cleaned || 'dashboard';
  return KNOWN_SECTIONS.has(resolved) ? resolved : 'dashboard';
}

export function sectionToPath(targetSection, settingsTarget) {
  if (!targetSection) return '/dashboard';
  if (typeof targetSection === 'string' && targetSection.startsWith('/')) {
    return targetSection;
  }
  if (SETTINGS_TAB_BY_SECTION[targetSection]) return `/settings/${SETTINGS_TAB_BY_SECTION[targetSection]}`;
  if (targetSection === 'immersive-review') return '/immersive-review';
  if (targetSection === 'shield') return '/puzzles?mode=shield';
  if (targetSection === 'settings') {
    return settingsTarget ? `/settings/${settingsTarget}` : '/settings/review';
  }
  const normalized = ROUTE_ALIASES[targetSection] || targetSection;
  return `/${normalized}`;
}

const SECTION_TITLES = Object.freeze({
  dashboard: 'Dashboard',
  review: 'Game Review',
  daily: 'Daily Plan',
  library: 'Game Library',
  puzzles: 'Puzzles',
  woodpecker: 'Woodpecker Sprints',
  shield: 'Blunder Fix',
  training: 'Blunder Fix',
  conversion: 'Endgames',
  sparring: 'Play vs Bot',
  openings: 'Openings',
  coach: 'ChessCrate Coach',
  leaderboard: 'Leaderboard',
  dna: 'Chess DNA',
  account: 'Player Account',
  courses: 'Courses',
  settings: 'Settings',
  'settings-navigation': 'Navigation',
  'gm-games': 'Grandmaster Games',
  analysis: 'Analysis',
  sandbox: 'Sandbox',
  endgames: 'Endgames',
  'puzzle-analysis': 'Puzzle Analysis',
  styles: 'Style Studio',
  telemetry: 'Grandmaster Games',
  prophylaxis: 'Prophylaxis',
  audit: 'Blunder Fix',
  pacing: 'Clock & Pacing',
  visualization: 'Blindfold',
  matrix: 'Openings',
  'mate-drill': 'Mate Drill',
  'quiet-moves': 'Quiet Moves',
  'eval-drill': 'Eval Drill',
  'intuition-storm': 'Intuition Storm',
  maneuvers: 'Maneuvers',
  'opening-weakness': 'Openings',
  more: 'More'
});

export const SITE_ORIGIN = 'https://chesscrate.1qrobo1.workers.dev';

const DEFAULT_ROUTE_DESCRIPTION = 'Free local-first chess game review and training with Stockfish 19, 7-piece Syzygy tablebases, an 8x8 blunder heatmap, Woodpecker sprints, Maia sparring and offline storage — no signup.';

// Legacy section ids resolve to the canonical route-manifest entry so every
// title, description and canonical URL comes from one manifest.
const SECTION_TO_MANIFEST_ID = Object.freeze({
  sandbox: 'analysis',
  'immersive-review': 'review',
  'puzzle-analysis': 'analysis',
  'opening-weakness': 'openings',
  matrix: 'openings',
  woodpecker: 'puzzles',
  'mate-drill': 'puzzles',
  'quiet-moves': 'puzzles',
  'intuition-storm': 'puzzles',
  shield: 'shield',
  training: 'audit',
  conversion: 'endgames',
  telemetry: 'gm-games',
  daily: 'dashboard',
  courses: 'dashboard',
  leaderboard: 'dna',
  account: 'settings-accounts',
  styles: 'settings-appearance',
  more: 'dashboard'
});

const SETTINGS_PATH_TO_MANIFEST_ID = Object.freeze({
  '/settings/navigation': 'settings-navigation',
  '/settings/review': 'settings-review',
  '/settings/accounts': 'settings-accounts',
  '/settings/account': 'settings-accounts',
  '/settings/data': 'settings-data',
  '/settings/coach': 'settings-coach',
  '/settings/appearance': 'settings-appearance'
});

/**
 * Single source of per-route SEO metadata: browser title, meta description
 * and canonical URL derived from route-manifest.js.
 */
export function routeMetadataForSection(section, pathname = '') {
  const cleanPath = String(pathname || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  let manifestId = null;
  if (section === 'settings' && cleanPath.startsWith('/settings')) {
    manifestId = SETTINGS_PATH_TO_MANIFEST_ID[cleanPath] || 'settings';
  } else {
    manifestId = SECTION_TO_MANIFEST_ID[section] || section;
  }
  const entry = ROUTE_MANIFEST_BY_ID[manifestId] || null;
  const title = `${(entry && entry.title) || SECTION_TITLES[section] || 'Workspace'} — ChessCrate`;
  const description = (entry && entry.description) || DEFAULT_ROUTE_DESCRIPTION;
  const canonicalPath = entry && entry.path ? entry.path.split('?')[0] : '/';
  return {
    title,
    description,
    canonical: `${SITE_ORIGIN}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`
  };
}

export function titleForSection(section) {
  return routeMetadataForSection(section).title;
}
