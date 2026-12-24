// Single source of truth for navigation, the command palette and the mobile
// More menu. Every entry here is a real destination in the finalized hub
// architecture; legacy thin routes are intentionally absent.

export const PALETTE_GROUP_ORDER = Object.freeze([
  'WORKSPACE',
  'TRAINING',
  'DATABASE',
  'STUDY DRILLS',
  'SETTINGS'
]);

export const ROUTE_MANIFEST = Object.freeze([
  {
    id: 'dashboard',
    description: 'Daily chess training plan, performance overview and quick import from Chess.com or Lichess.',
    path: '/dashboard',
    title: 'Dashboard',
    label: 'Dashboard',
    subtitle: 'Overview · Today’s plan',
    group: 'WORKSPACE',
    icon: 'home',
    hint: 'h',
    keywords: ['dashboard', 'today', 'home', 'overview', 'summary', 'daily plan', 'plan']
  },
  {
    id: 'more',
    description: 'More ChessCrate tools, drills, and settings organized by workflow.',
    path: '/more',
    title: 'More',
    label: 'More',
    subtitle: 'All tools, drills and settings',
    group: 'WORKSPACE',
    icon: 'compass',
    hint: 'w',
    keywords: ['more', 'all tools', 'menu', 'hub', 'workflow', 'settings', 'drills', 'features']
  },
  {
    id: 'review',
    description: 'Review chess games with Stockfish 19, move-by-move grades, accuracy and key moments.',
    path: '/review',
    title: 'Game Review',
    label: 'Game Review',
    subtitle: 'Review games · Practice mistakes',
    group: 'WORKSPACE',
    icon: 'chart',
    hint: 'r',
    keywords: ['review', 'game review', 'pgn', 'import', 'analyse', 'analyze', 'stockfish', 'games', 'practice']
  },
  {
    id: 'library',
    description: 'Search saved chess games, reviews and storage usage from your local chess library.',
    path: '/library',
    title: 'Game Library',
    label: 'Game Library',
    subtitle: 'Search saved games · Storage manager',
    group: 'WORKSPACE',
    icon: 'file',
    hint: 'l',
    keywords: ['library', 'game library', 'saved', 'archive', 'history', 'collection', 'search', 'storage']
  },
  {
    id: 'analysis',
    description: 'Free chess analysis board with Stockfish 19 engine lines, move grades and PGN or FEN loading.',
    path: '/analysis',
    title: 'Analysis',
    label: 'Analysis',
    subtitle: 'Free board · Engine lines and moves',
    group: 'WORKSPACE',
    icon: 'cpu',
    hint: 'i',
    keywords: ['analysis', 'analysis board', 'board', 'engine', 'variations', 'lines', 'fen', 'pgn']
  },
  {
    id: 'puzzles',
    description: 'Chess tactics, Woodpecker Method sprints, Mate Drill, Quiet Moves and Intuition Storm training.',
    path: '/puzzles',
    title: 'Puzzles',
    label: 'Puzzles',
    subtitle: 'Tactics · Woodpecker · Mate Drill · Quiet Moves · Intuition Storm',
    group: 'TRAINING',
    icon: 'target',
    hint: 'p',
    keywords: ['puzzles', 'puzzle', 'tactics', 'tactical', 'solver', 'woodpecker', 'mate', 'mate drill', 'quiet moves', 'intuition storm', 'pattern', 'sprint', 'training', 'train']
  },
  {
    id: 'audit',
    description: 'Blunder Fix: a clickable 8x8 blunder heatmap and spaced repetition queue built from your own games.',
    path: '/audit',
    title: 'Blunder Fix',
    label: 'Blunder Fix',
    subtitle: 'Blunder Grid · Spaced Repetition Queue',
    group: 'TRAINING',
    icon: 'wrench',
    hint: 'f',
    keywords: ['blunder fix', 'blunder', 'blunders', 'mistake', 'mistakes', 'audit', 'blunder grid', 'spaced repetition', 'queue', 'fix mistakes', 'remediation', 'training', 'train']
  },
  {
    id: 'openings',
    description: 'Opening guide, repertoire trainer, Opening Weakness Finder, GM models and Play vs Book.',
    path: '/openings',
    title: 'Openings',
    label: 'Openings',
    subtitle: 'Opening Guide · Trainer · Models · Play',
    group: 'DATABASE',
    icon: 'book',
    hint: 'o',
    keywords: ['openings', 'opening', 'guide', 'opening guide', 'dossier', 'opening dossier', 'repertoire', 'opening dna', 'dna', 'weakness', 'weakness finder', 'opening weakness', 'gm models', 'models', 'matrix', 'position matrix', 'book', 'theory', 'lines', 'eco', 'courses', 'database', 'structure', 'pawn structure', 'position']
  },
  {
    id: 'endgames',
    description: 'Classic endgame studies, play vs Maia, endgame drills and conversion training.',
    path: '/endgames',
    title: 'Endgames',
    label: 'Endgames',
    subtitle: 'Classic Endgames · Play vs Maia · Endgame Drills · Conversion',
    group: 'TRAINING',
    icon: 'trophy',
    hint: 'e',
    keywords: ['endgames', 'endgame', 'endgame trainer', 'maia', 'endgame drills', 'conversion', 'conversion trainer', 'rook endgame', 'pawn endgame', 'study games']
  },
  {
    id: 'shield',
    description: 'Blunder Shield: two-choice chess dilemmas that train you to pick the safe move under pressure.',
    path: '/puzzles?mode=shield',
    title: 'Blunder Fix',
    label: 'Blunder Fix Drill',
    subtitle: 'Two-choice trap vs safe move dilemmas',
    group: 'TRAINING',
    icon: 'shield',
    hint: 'b',
    keywords: ['shield', 'blunder shield', 'blunder', 'trap', 'dilemma', 'safe move', 'defence', 'defense']
  },
  {
    id: 'sparring',
    description: 'Practice chess games against Maia bots at multiple skill levels and review your results.',
    path: '/sparring',
    title: 'Play vs Bot',
    label: 'Play vs Bot',
    subtitle: 'Casual practice games vs Maia bots',
    group: 'TRAINING',
    icon: 'bot',
    hint: 's',
    keywords: ['sparring', 'spar', 'play vs bot', 'play bot', 'bot', 'maia', 'practice game', 'play']
  },
  {
    id: 'dna',
    description: 'Chess DNA: your playing style profile, five weakness pillars, deep reports and activity heatmap.',
    path: '/dna',
    title: 'Chess DNA',
    label: 'Chess DNA',
    subtitle: 'Style radar · Strengths profile',
    group: 'WORKSPACE',
    icon: 'activity',
    hint: 'd',
    keywords: ['chess dna', 'dna', 'profile', 'style', 'stats', 'report', 'elo', 'progress', 'overview']
  },
  {
    id: 'pacing',
    description: 'Clock and Pacing report: time management, seconds per move and time-trouble patterns.',
    path: '/pacing',
    title: 'Clock & Pacing',
    label: 'Clock & Pacing',
    subtitle: 'Pacing · Time management report',
    group: 'WORKSPACE',
    icon: 'clock',
    hint: 'k',
    keywords: ['clock', 'pacing', 'time', 'time management', 'time trouble', 'tank', 'flag', 'scramble', 'speed', 'tempo']
  },
  {
    id: 'coach',
    description: 'ChessCrate Coach: ask questions about your games with local, Ollama or bring-your-own-key AI.',
    path: '/coach',
    title: 'ChessCrate Coach',
    label: 'ChessCrate Coach',
    subtitle: 'Ask questions about games and positions',
    group: 'WORKSPACE',
    icon: 'bot',
    hint: 'c',
    keywords: ['coach', 'chesscrate coach', 'opencoach', 'chat', 'ai', 'ask', 'explain', 'question', 'fork', 'answer']
  },
  {
    id: 'gm-games',
    description: 'Grandmaster Games: guess the move in classic games and compare your choices with Stockfish 19.',
    path: '/gm-games',
    title: 'Grandmaster Games',
    label: 'Grandmaster Games',
    subtitle: 'Guess the Move · Stockfish comparison',
    group: 'STUDY DRILLS',
    icon: 'compass',
    hint: 'g',
    keywords: ['grandmaster games', 'gm games', 'gm', 'master', 'master games', 'guess the move', 'guess', 'guess move', 'classic games', 'telemetry']
  },
  {
    id: 'maneuvers',
    description: 'Maneuvers: play multi-move grandmaster piece reroutes one move at a time.',
    path: '/maneuvers',
    title: 'Maneuvers',
    label: 'Maneuvers',
    subtitle: 'Play multi-move GM piece reroutes',
    group: 'STUDY DRILLS',
    icon: 'activity',
    hint: 'm',
    keywords: ['maneuvers', 'maneuver', 'maneuvers flow', 'reroute', 'knight route', 'piece maneuver', 'plan']
  },
  {
    id: 'visualization',
    description: 'Blindfold: board visualization exercises that train coordinates, memory and calculation.',
    path: '/visualization',
    title: 'Blindfold',
    label: 'Blindfold',
    subtitle: 'Blindfold board visualization',
    group: 'STUDY DRILLS',
    icon: 'eye',
    hint: 'v',
    keywords: ['blindfold', 'visualization', 'visualization grid', 'vision', 'board vision', 'coordinates', 'mental', 'calculation', 'memory']
  },
  {
    id: 'prophylaxis',
    description: 'Prophylaxis: a structured thinking-process drill for spotting threats and candidate moves.',
    path: '/prophylaxis',
    title: 'Prophylaxis',
    label: 'Prophylaxis',
    subtitle: 'Thinking process · Spot threats and candidates',
    group: 'STUDY DRILLS',
    icon: 'shield',
    hint: 'y',
    keywords: ['prophylaxis', 'thinking', 'thinking process', 'candidate', 'candidate moves', 'opponent', 'threat', 'threats', 'prevent', 'strategy', 'positional']
  },
  {
    id: 'eval-drill',
    description: 'Eval Drill: judge chess positions with evaluation symbols and improve positional assessment.',
    path: '/eval-drill',
    title: 'Eval Drill',
    label: 'Eval Drill',
    subtitle: 'Judge positions with evaluation symbols',
    group: 'STUDY DRILLS',
    icon: 'chart',
    hint: 'q',
    keywords: ['eval', 'eval drill', 'evaluate', 'evaluation', 'judge', 'symbols', 'advantage']
  },
  {
    id: 'settings',
    description: 'ChessCrate settings for review engine, connected accounts, data, coach, appearance and navigation.',
    path: '/settings',
    title: 'Settings',
    label: 'Settings',
    subtitle: 'Engine · Accounts · Appearance',
    group: 'SETTINGS',
    icon: 'settings',
    hint: ',',
    keywords: ['settings', 'preferences', 'config', 'configure']
  },
  {
    id: 'settings-navigation',
    description: 'Navigation settings for the sidebar, top bar, folders, shortcuts and grid.',
    path: '/settings/navigation',
    title: 'Navigation Settings',
    label: 'Navigation',
    subtitle: 'Sidebar, folders, shortcuts and grid',
    group: 'SETTINGS',
    icon: 'compass',
    hint: 'n',
    keywords: ['navigation', 'navigation settings', 'settings navigation', 'sidebar', 'folders', 'shortcuts', 'top bar', 'layout', 'grid']
  },
  {
    id: 'settings-review',
    description: 'Review and engine settings for Stockfish depth, speed and review behaviour.',
    path: '/settings/review',
    title: 'Review & Engine Settings',
    label: 'Review & Engine',
    subtitle: 'Engine depth, speed and review behaviour',
    group: 'SETTINGS',
    icon: 'sliders',
    hint: 'j',
    keywords: ['review settings', 'engine settings', 'settings review', 'engine', 'depth', 'stockfish', 'review & engine', 'sliders']
  },
  {
    id: 'settings-accounts',
    description: 'Connected accounts for Chess.com and Lichess, sync controls and account settings.',
    path: '/settings/accounts',
    title: 'Connected Accounts',
    label: 'Accounts',
    subtitle: 'Chess.com, Lichess, sync and batch settings',
    group: 'SETTINGS',
    icon: 'user',
    hint: 'u',
    keywords: ['accounts', 'connected accounts', 'settings accounts', 'chesscom', 'chess.com', 'lichess', 'connect account', 'sync', 'token', 'username']
  },
  {
    id: 'settings-data',
    description: 'Data and storage settings for local backup, restore, storage protection and reset.',
    path: '/settings/data',
    title: 'Data & Storage',
    label: 'Data & Storage',
    subtitle: 'Backup, restore, storage protection and reset',
    group: 'SETTINGS',
    icon: 'database',
    hint: 'z',
    keywords: ['data', 'storage', 'data & storage', 'settings data', 'settings storage', 'backup', 'export', 'import', 'restore', 'reset', 'wipe', 'local storage']
  },
  {
    id: 'settings-coach',
    description: 'ChessCrate Coach settings for AI features, local Ollama and bring-your-own-key providers.',
    path: '/settings/coach',
    title: 'ChessCrate Coach Settings',
    label: 'ChessCrate Coach Settings',
    subtitle: 'ChessCrate Coach features and provider',
    group: 'SETTINGS',
    icon: 'bot',
    hint: 'x',
    keywords: ['coach settings', 'settings coach', 'coach', 'chesscrate coach', 'opencoach', 'ai', 'provider', 'local coach']
  },
  {
    id: 'settings-appearance',
    description: 'Appearance settings for boards, pieces, layout and themes including Custom Studio.',
    path: '/settings/appearance',
    title: 'Appearance',
    label: 'Appearance',
    subtitle: 'Themes, board style, pieces and layout',
    group: 'SETTINGS',
    icon: 'palette',
    hint: 'a',
    keywords: ['appearance', 'settings appearance', 'theme', 'themes', 'style', 'styles', 'board style', 'pieces', 'colors', 'colours', 'layout', 'liquid glass']
  }
]);

export const ROUTE_MANIFEST_BY_ID = Object.freeze(
  Object.fromEntries(ROUTE_MANIFEST.map((entry) => [entry.id, entry]))
);

export function manifestEntry(id) {
  return ROUTE_MANIFEST_BY_ID[id] || null;
}

export function manifestSearchItems() {
  return ROUTE_MANIFEST.map((entry) => ({
    ...entry,
    keywords: [...entry.keywords]
  }));
}

// Structured groups for the mobile More menu. Items are ids from ROUTE_MANIFEST.
export const MOBILE_MORE_GROUPS = Object.freeze([
  {
    title: 'Play & Review',
    ids: ['dashboard', 'review', 'library', 'analysis', 'puzzles', 'audit', 'openings', 'endgames', 'shield']
  },
  {
    title: 'Practice',
    ids: ['sparring', 'coach', 'gm-games', 'maneuvers', 'visualization', 'prophylaxis', 'eval-drill']
  },
  {
    title: 'Progress',
    ids: ['dna', 'pacing']
  },
  {
    title: 'Settings',
    ids: ['settings', 'settings-navigation', 'settings-review', 'settings-accounts', 'settings-data', 'settings-coach', 'settings-appearance']
  }
]);

export function buildMobileMoreMenuGroups() {
  return MOBILE_MORE_GROUPS.map((group) => ({
    title: group.title,
    items: group.ids.map((id) => manifestEntry(id)).filter(Boolean)
  })).filter((group) => group.items.length > 0);
}

// Labels for legacy paths/ids so redirects and old bookmarks resolve cleanly.
export const LEGACY_ROUTE_ID_ALIASES = Object.freeze({
  telemetry: 'gm-games',
  daily: 'dashboard',
  account: 'settings-accounts',
  styles: 'settings-appearance',
  leaderboard: 'dna',
  courses: 'dashboard',
  'puzzle-analysis': 'analysis',
  woodpecker: 'puzzles',
  'mate-drill': 'puzzles',
  'quiet-moves': 'puzzles',
  'intuition-storm': 'puzzles',
  shield: 'puzzles',
  'opening-weakness': 'openings',
  matrix: 'openings',
  training: 'audit',
  conversion: 'endgames'
});
