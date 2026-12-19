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

export function titleForSection(section) {
  return `${SECTION_TITLES[section] || 'Workspace'} — ChessCrate`;
}
