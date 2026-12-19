// Browser-only local tool registry for OpenCoach.
//
// Every handler is a pure function over an injected context object. The app
// passes live state and action callbacks (navigate, openInAnalysis, engine,
// practice launcher, board highlighter) so read tools stay synchronous and
// safe actions stay explicit. No network requests and no server API calls are
// made here. Tests exercise every handler with plain objects.

export const TOOL_KIND = Object.freeze({ read: 'read', action: 'action' });

export const BLOCKED_TOOL_CODE = 'blocked_action';
export const BLOCKED_TOOL_ERROR = 'That action is not available because it could remove saved data or change private connection settings.';

const ERROR_UNKNOWN_TOOL = 'That tool is not available.';
const ERROR_INVALID_ARGS = 'The request is missing details or uses an invalid value.';

const BLOCKED_NAME_PATTERN = /(?:^|[_\-\s])(delete|remove|erase|wipe|clear|reset|destroy|drop|purge|truncate|revoke|format|overwrite)(?:$|[_\-\s])|api[\s_-]?key|secret|credential|password|access[\s_-]?token/i;
const SENSITIVE_KEY_PATTERN = /(api[\s_-]?key|apikey|secret|credential|password|access[\s_-]?token|(^|[\s_-])token([\s_-]|$)|bearer)/i;
const DESTRUCTIVE_KEY_PATTERN = /(delete|remove|erase|wipe|clear|reset|destroy|drop|purge|truncate|revoke|format|overwrite)/i;
const ALLOWED_CLEAR_KEYS = new Set(['clearPrevious']);
const CONTROL_KEYS = new Set(['action', 'operation', 'op', 'intent', 'command', 'method', 'mode', 'kind', 'tool', 'toolname', 'type']);
const DESTRUCTIVE_ACTION_VALUE = /(delete|remove|erase|wipe|clear|reset|destroy|drop|purge|truncate|revoke|format|overwrite)/i;
const DESTRUCTIVE_PHRASE = /\b(?:delete|remove|wipe|erase|destroy|purge|clear|reset|truncate|drop|revoke)[_\-\s]?(?:all|everything|games?|reviews?|library|data|storage|accounts?|drills?|settings?|keys?|cache|history)\b/i;

export const WORKSPACE_ROUTES = Object.freeze({
  dashboard: '/dashboard',
  review: '/review',
  analysis: '/analysis',
  library: '/library',
  coach: '/coach',
  training: '/training',
  puzzles: '/puzzles',
  woodpecker: '/woodpecker',
  'mate-drill': '/mate-drill',
  'quiet-moves': '/quiet-moves',
  'eval-drill': '/eval-drill',
  'intuition-storm': '/intuition-storm',
  maneuvers: '/maneuvers',
  endgames: '/endgames',
  openings: '/openings',
  'opening-weakness': '/opening-weakness',
  audit: '/audit',
  pacing: '/pacing',
  dna: '/dna',
  sparring: '/sparring',
  settings: '/settings/review',
  styles: '/styles',
  courses: '/courses',
  daily: '/daily',
  leaderboard: '/leaderboard',
  account: '/account',
  matrix: '/matrix',
  telemetry: '/telemetry',
  prophylaxis: '/prophylaxis',
  visualization: '/visualization',
  sandbox: '/sandbox',
  conversion: '/conversion',
  shield: '/shield'
});

const WORKSPACE_ALIASES = Object.freeze({
  home: 'dashboard',
  today: 'dashboard',
  game: 'review',
  games: 'review',
  play: 'review',
  'game-review': 'review',
  chat: 'coach',
  opencoach: 'coach',
  opening: 'openings',
  practice: 'training',
  blunders: 'training',
  mistakes: 'training',
  tactics: 'puzzles',
  endgame: 'endgames',
  'blunder-fix': 'training',
  'opening-dna': 'openings',
  'chess-dna': 'dna',
  'style-studio': 'styles',
  'ui-styles': 'styles'
});

const WORKSPACE_PATHS = new Set(Object.values(WORKSPACE_ROUTES));
const SETTINGS_TABS = new Set(['review', 'accounts', 'account', 'data', 'appearance', 'coach', 'navigation']);
const PRACTICE_ROUTES = Object.freeze({
  puzzles: '/puzzles',
  training: '/training',
  woodpecker: '/woodpecker',
  'mate-drill': '/mate-drill',
  'quiet-moves': '/quiet-moves',
  endgames: '/endgames',
  openings: '/openings',
  'opening-weakness': '/opening-weakness',
  audit: '/audit',
  sparring: '/sparring'
});
const PRACTICE_ALIASES = Object.freeze({
  tactics: 'puzzles',
  puzzles: 'puzzles',
  mistakes: 'training',
  blunders: 'training',
  training: 'training',
  'blunder-fix': 'training',
  woodpecker: 'woodpecker',
  'mate-drill': 'mate-drill',
  'quiet-moves': 'quiet-moves',
  endgames: 'endgames',
  endgame: 'endgames',
  openings: 'openings',
  'opening-weakness': 'opening-weakness',
  audit: 'audit',
  sparring: 'sparring'
});
const PLAN_COLORS = new Set(['primary', 'secondary', 'danger', 'success', 'warning', 'info', 'green', 'blue', 'red', 'yellow', 'orange']);
const ERROR_KEYS = new Set(['blunder', 'mistake', 'miss', 'inaccuracy']);
const ERROR_LABELS = Object.freeze({
  blunder: 'Blunders',
  mistake: 'Mistakes',
  miss: 'Missed chances',
  inaccuracy: 'Inaccuracies',
  brilliant: 'Brilliant moves',
  great: 'Great moves',
  best: 'Best moves',
  excellent: 'Excellent moves',
  good: 'Good moves',
  book: 'Book moves'
});
const ERROR_WEIGHTS = Object.freeze({ blunder: 5, mistake: 3, miss: 2, inaccuracy: 1 });

const FEN_PROP = {
  type: 'string',
  description: 'Chess position in FEN notation.',
  minLength: 8,
  maxLength: 160
};

const TOOL_DEFINITIONS = [
  {
    name: 'get_player_overview',
    kind: TOOL_KIND.read,
    description: 'Get a summary of the player’s saved games, reviews, accuracy, rating, and training totals.',
    parameters: { type: 'object', properties: {}, required: [], additionalProperties: false }
  },
  {
    name: 'get_recent_games',
    kind: TOOL_KIND.read,
    description: 'List recent saved games, with optional reviewed or result filtering.',
    parameters: {
      type: 'object',
      properties: {
        limit: { type: 'integer', description: 'How many games to return (1 to 20).', minimum: 1, maximum: 20 },
        filter: {
          type: 'string',
          description: 'Which games to list.',
          enum: ['all', 'reviewed', 'unreviewed', 'won', 'lost', 'draw']
        }
      },
      required: [],
      additionalProperties: false
    }
  },
  {
    name: 'get_game_review',
    kind: TOOL_KIND.read,
    description: 'Read a saved game review, including accuracy, move labels, key mistakes, and opening.',
    parameters: {
      type: 'object',
      properties: {
        gameId: { type: 'string', description: 'Saved game id, URL, or title.', maxLength: 240 },
        title: { type: 'string', description: 'Saved game title to match.', maxLength: 240 },
        index: { type: 'integer', description: 'One-based position in the saved review list (latest first).', minimum: 1, maximum: 100 }
      },
      required: [],
      additionalProperties: false
    }
  },
  {
    name: 'get_weakness_profile',
    kind: TOOL_KIND.read,
    description: 'Summarise recurring mistake types and opening results from saved games and reviews.',
    parameters: { type: 'object', properties: {}, required: [], additionalProperties: false }
  },
  {
    name: 'get_active_board_context',
    kind: TOOL_KIND.read,
    description: 'Read the chess position, move, engine line, threat, and opening details on the active board.',
    parameters: { type: 'object', properties: {}, required: [], additionalProperties: false }
  },
  {
    name: 'run_stockfish_eval',
    kind: TOOL_KIND.action,
    description: 'Run a local Stockfish 19 search for a chess position.',
    parameters: {
      type: 'object',
      properties: {
        fen: FEN_PROP,
        depth: { type: 'integer', description: 'Search depth from 6 to 24.', minimum: 6, maximum: 24 },
        multiPv: { type: 'integer', description: 'Number of engine lines from 1 to 3.', minimum: 1, maximum: 3 }
      },
      required: ['fen'],
      additionalProperties: false
    }
  },
  {
    name: 'navigate_workspace',
    kind: TOOL_KIND.action,
    description: 'Open a workspace page by name or path. Only known in-app pages are allowed.',
    parameters: {
      type: 'object',
      properties: {
        target: { type: 'string', description: 'Workspace name such as analysis, review, library, coach, training, or a known path.', minLength: 1, maxLength: 120 },
        settingsTab: { type: 'string', description: 'Optional settings section when opening settings.', enum: [...SETTINGS_TABS] }
      },
      required: ['target'],
      additionalProperties: false
    }
  },
  {
    name: 'open_position_in_analysis',
    kind: TOOL_KIND.action,
    description: 'Open a chess position or game on the Analysis board.',
    parameters: {
      type: 'object',
      properties: {
        fen: { ...FEN_PROP, minLength: 1 },
        pgn: { type: 'string', description: 'Game or position in PGN notation.', maxLength: 20000 },
        ply: { type: 'integer', description: 'Zero-based ply to select.', minimum: 0, maximum: 2000 },
        orientation: { type: 'string', description: 'Board side.', enum: ['w', 'b'] },
        opening: { type: 'string', description: 'Opening name.', maxLength: 160 },
        eco: { type: 'string', description: 'Opening code such as C65.', maxLength: 12 },
        title: { type: 'string', description: 'Short title for the analysis.', maxLength: 160 }
      },
      required: [],
      additionalProperties: false
    }
  },
  {
    name: 'launch_targeted_practice',
    kind: TOOL_KIND.action,
    description: 'Start a focused training activity, optionally filtered by theme, opening, or position.',
    parameters: {
      type: 'object',
      properties: {
        target: {
          type: 'string',
          description: 'Practice area to open.',
          enum: [...new Set([...Object.keys(PRACTICE_ROUTES), ...Object.keys(PRACTICE_ALIASES)])]
        },
        theme: { type: 'string', description: 'Optional theme or motif.', maxLength: 80 },
        opening: { type: 'string', description: 'Optional opening name.', maxLength: 160 },
        eco: { type: 'string', description: 'Optional opening code.', maxLength: 12 },
        fen: { ...FEN_PROP, minLength: 1 },
        count: { type: 'integer', description: 'Number of positions or items (1 to 50).', minimum: 1, maximum: 50 }
      },
      required: ['target'],
      additionalProperties: false
    }
  },
  {
    name: 'highlight_board_plan',
    kind: TOOL_KIND.action,
    description: 'Show arrows, highlighted squares, and a short plan on the board.',
    parameters: {
      type: 'object',
      properties: {
        arrows: {
          type: 'array',
          description: 'Up to four arrows to draw.',
          maxItems: 4,
          items: {
            type: 'object',
            properties: {
              from: { type: 'string', description: 'Start square, e.g. e2.' },
              to: { type: 'string', description: 'End square, e.g. e4.' },
              color: { type: 'string', description: 'Arrow color: primary, secondary, warning, danger, success, or info.' }
            },
            required: ['from', 'to'],
            additionalProperties: false
          }
        },
        squares: {
          type: 'array',
          description: 'Up to eight squares to highlight.',
          maxItems: 8,
          items: { type: 'string' }
        },
        plan: { type: 'string', description: 'Short plain-language plan for the position.', maxLength: 280 },
        clearPrevious: { type: 'boolean', description: 'Replace the current board highlights.' }
      },
      required: [],
      additionalProperties: false
    }
  }
];

export const APP_TOOLS = TOOL_DEFINITIONS.map((tool) => ({ ...tool }));

export const TOOL_BY_NAME = Object.freeze(Object.fromEntries(APP_TOOLS.map((tool) => [tool.name, tool])));

function stripSchemaForGemini(schema) {
  if (Array.isArray(schema)) return schema.map(stripSchemaForGemini);
  if (!schema || typeof schema !== 'object') return schema;
  const clean = {};
  for (const key of ['type', 'description', 'enum', 'properties', 'required', 'items', 'nullable']) {
    if (schema[key] === undefined) continue;
    if (key === 'properties') {
      clean.properties = Object.fromEntries(Object.entries(schema.properties).map(([name, value]) => [name, stripSchemaForGemini(value)]));
    } else if (key === 'items') {
      clean.items = stripSchemaForGemini(schema.items);
    } else {
      clean[key] = schema[key];
    }
  }
  return clean;
}

/** OpenAI function-calling tools array. */
export function getOpenAIToolSchemas() {
  return APP_TOOLS.map((tool) => ({
    type: 'function',
    function: {
      name: tool.name,
      description: tool.description,
      parameters: JSON.parse(JSON.stringify(tool.parameters))
    }
  }));
}

/** Gemini function-calling tools array (declarations only, no unsupported JSON Schema keys). */
export function getGeminiToolSchemas() {
  return [{
    functionDeclarations: APP_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      parameters: stripSchemaForGemini(tool.parameters)
    }))
  }];
}

export function getToolSchemas(format = 'openai') {
  const normalized = String(format || 'openai').toLowerCase();
  if (normalized === 'gemini' || normalized === 'google') return getGeminiToolSchemas();
  if (normalized === 'raw') return APP_TOOLS.map((tool) => JSON.parse(JSON.stringify(tool)));
  return getOpenAIToolSchemas();
}

/* ── Safety guard ─────────────────────────────────────────────────────────── */

function inspectArgsForBlocked(args, path = 'args', seen = new Set()) {
  if (!args || typeof args !== 'object') return null;
  if (seen.has(args)) return 'The tool arguments contain a repeated reference.';
  seen.add(args);
  if (Array.isArray(args)) {
    for (const item of args) {
      const found = inspectArgsForBlocked(item, `${path}[]`, seen);
      if (found) return found;
    }
    return null;
  }
  for (const [rawKey, value] of Object.entries(args)) {
    const key = String(rawKey);
    if (SENSITIVE_KEY_PATTERN.test(key)) return 'Sensitive settings cannot be changed by an AI tool.';
    if (!ALLOWED_CLEAR_KEYS.has(key) && DESTRUCTIVE_KEY_PATTERN.test(key)) {
      return 'Destructive actions cannot be run by an AI tool.';
    }
    if (typeof value === 'string') {
      if (CONTROL_KEYS.has(key.toLowerCase()) && DESTRUCTIVE_ACTION_VALUE.test(value)) {
        return 'Destructive actions cannot be run by an AI tool.';
      }
      if (SENSITIVE_KEY_PATTERN.test(value) && CONTROL_KEYS.has(key.toLowerCase())) {
        return 'Sensitive settings cannot be changed by an AI tool.';
      }
      if (DESTRUCTIVE_PHRASE.test(value)) {
        return 'Destructive actions cannot be run by an AI tool.';
      }
    } else if (value && typeof value === 'object') {
      const found = inspectArgsForBlocked(value, `${path}.${key}`, seen);
      if (found) return found;
    }
  }
  return null;
}

/** Hard guard for any tool request, including unknown destructive tool names. */
export function assertToolRequestSafe(name, args = {}) {
  const cleanName = String(name || '').trim();
  if (!cleanName) {
    return { safe: false, code: BLOCKED_TOOL_CODE, error: BLOCKED_TOOL_ERROR };
  }
  const normalizedName = cleanName.replace(/([a-z0-9])([A-Z])/g, '$1_$2');
  if (BLOCKED_NAME_PATTERN.test(cleanName) || BLOCKED_NAME_PATTERN.test(normalizedName)) {
    return { safe: false, code: BLOCKED_TOOL_CODE, error: BLOCKED_TOOL_ERROR };
  }
  const argsIssue = inspectArgsForBlocked(args);
  if (argsIssue) {
    return { safe: false, code: BLOCKED_TOOL_CODE, error: BLOCKED_TOOL_ERROR };
  }
  return { safe: true };
}

export function isDestructiveToolRequest(name, args = {}) {
  return !assertToolRequestSafe(name, args).safe;
}

/* ── Argument validation ──────────────────────────────────────────────────── */

function validateValue(schema, value, path, errors) {
  if (!schema || typeof schema !== 'object') return;
  if (value === undefined) return;
  const type = schema.type;
  const typeOk = type === 'object' ? Boolean(value) && typeof value === 'object' && !Array.isArray(value)
    : type === 'array' ? Array.isArray(value)
      : type === 'integer' ? Number.isInteger(value)
        : type === 'number' ? Number.isFinite(value)
          : type === 'string' ? typeof value === 'string'
            : type === 'boolean' ? typeof value === 'boolean'
              : true;
  if (!typeOk) {
    errors.push(`${path} must be ${type}.`);
    return;
  }
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) {
    errors.push(`${path} must be one of the allowed values.`);
  }
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${path} is too short.`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${path} is too long.`);
  }
  // Numeric bounds are guidance for model callers; handlers clamp values so a
  // slightly out-of-range request still produces a safe result.
  if (Array.isArray(value)) {
    if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push(`${path} has too many items.`);
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${path} has too few items.`);
    if (schema.items) value.forEach((item, index) => validateValue(schema.items, item, `${path}[${index}]`, errors));
  }
  if (type === 'object') {
    const properties = schema.properties || {};
    for (const required of schema.required || []) {
      if (value[required] === undefined || value[required] === null || value[required] === '') {
        errors.push(`${path}.${required} is required.`);
      }
    }
    for (const [key, child] of Object.entries(value)) {
      if (Object.prototype.hasOwnProperty.call(properties, key)) {
        validateValue(properties[key], child, `${path}.${key}`, errors);
      } else if (schema.additionalProperties === false) {
        errors.push(`${path}.${key} is not allowed.`);
      }
    }
  }
}

export function validateToolArguments(schema, args = {}) {
  const errors = [];
  if (schema) validateValue(schema, args, 'args', errors);
  return errors;
}

/* ── Shared normalisation helpers ─────────────────────────────────────────── */

function asArray(value) {
  return Array.isArray(value) ? value.filter(Boolean) : [];
}

function cleanText(value, maxLength = 200) {
  return String(value ?? '').trim().slice(0, maxLength);
}

function roundOne(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(number * 10) / 10 : null;
}

function clampInteger(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, Math.round(number)));
}

function getLibrary(context) {
  const source = context && (context.library || context.reviews);
  return asArray(source);
}

function getGames(context) {
  return asArray(context && context.games);
}

function getReviewBody(item) {
  return item && typeof item === 'object' && item.review && typeof item.review === 'object' ? item.review : {};
}

function getReviewRecords(item) {
  const review = getReviewBody(item);
  if (Array.isArray(review.records)) return review.records;
  if (Array.isArray(item && item.records)) return item.records;
  return [];
}

function reviewTitle(item) {
  const review = getReviewBody(item);
  const headers = review.headers || {};
  const white = cleanText(headers.White || (item && item.white), 80);
  const black = cleanText(headers.Black || (item && item.black), 80);
  const fallback = white || black ? `${white || 'White'} vs ${black || 'Black'}` : 'Saved game';
  return cleanText(item && (item.title || item.name), 160) || fallback;
}

function itemAccuracy(item, username = '') {
  const review = getReviewBody(item);
  const summaries = review.summaries || {};
  const white = Number(summaries.w && summaries.w.accuracy);
  const black = Number(summaries.b && summaries.b.accuracy);
  const headers = review.headers || {};
  const cleanUser = cleanText(username, 80).toLowerCase();
  if (cleanUser) {
    if (cleanText(headers.White, 80).toLowerCase() === cleanUser && Number.isFinite(white)) return roundOne(white);
    if (cleanText(headers.Black, 80).toLowerCase() === cleanUser && Number.isFinite(black)) return roundOne(black);
  }
  if (Number.isFinite(white) && Number.isFinite(black)) return roundOne((white + black) / 2);
  if (Number.isFinite(white)) return roundOne(white);
  if (Number.isFinite(black)) return roundOne(black);
  return null;
}

function reviewForGame(library, game) {
  if (!game) return null;
  const tokens = [game.sourceKey, game.key, game.externalId, game.url, game.id].map((value) => cleanText(value, 240)).filter(Boolean);
  const lowerTokens = new Set(tokens.map((value) => value.toLowerCase()));
  const title = cleanText(game.title, 160).toLowerCase();
  return library.find((item) => {
    if (!item) return false;
    if (item === game) return true;
    const review = getReviewBody(item);
    const headers = review.headers || {};
    const candidates = [item.sourceKey, item.externalId, item.id, item.url, item.pgnKey, game.url && review.url]
      .map((value) => cleanText(value, 240))
      .filter(Boolean)
      .map((value) => value.toLowerCase());
    if (candidates.some((value) => lowerTokens.has(value))) return true;
    if (title && reviewTitle(item).toLowerCase() === title) return true;
    const white = cleanText(headers.White, 80).toLowerCase();
    const black = cleanText(headers.Black, 80).toLowerCase();
    const gameWhite = cleanText(game.white, 80).toLowerCase();
    const gameBlack = cleanText(game.black, 80).toLowerCase();
    if (white && black && gameWhite && gameBlack && white === gameWhite && black === gameBlack) {
      if (!game.playedAt || !item.playedAt) return true;
      return Math.abs(Number(game.playedAt) - Number(item.playedAt)) < 120000;
    }
    return false;
  }) || null;
}

function classificationCounts(records) {
  const counts = {};
  for (const record of records) {
    const type = cleanText(record && record.classification && record.classification.type, 32).toLowerCase();
    if (!type) continue;
    counts[type] = (counts[type] || 0) + 1;
  }
  return counts;
}

function keyMistakes(records, limit = 5) {
  return records
    .map((record, index) => {
      const classification = record && record.classification ? record.classification : {};
      const type = cleanText(classification.type, 32).toLowerCase();
      if (!ERROR_KEYS.has(type)) return null;
      return {
        index,
        ply: Number.isFinite(Number(record.ply)) ? Number(record.ply) : index + 1,
        moveNumber: Number.isFinite(Number(record.moveNumber)) ? Number(record.moveNumber) : Math.floor(index / 2) + 1,
        color: record.color === 'b' ? 'b' : 'w',
        san: cleanText(record.san, 24),
        type,
        winDrop: Number.isFinite(Number(classification.winDrop)) ? roundOne(classification.winDrop) : 0,
        bestMove: cleanText(classification.bestMove || classification.bestMoveUci || (record.engineBefore && (record.engineBefore.bestMoveSan || record.engineBefore.bestMoveUci)), 40),
        fen: cleanText(record.prevFen || record.fen, 160)
      };
    })
    .filter(Boolean)
    .sort((a, b) => ((ERROR_WEIGHTS[b.type] || 0) - (ERROR_WEIGHTS[a.type] || 0)) || (b.winDrop - a.winDrop) || (b.ply - a.ply))
    .slice(0, limit);
}

function normalizeBoard({ fen = '', playedMove = '', engineLine = '', engineDepth = null, threat = '', opening = '', orientation = 'w', selectedPly = null, pgn = '', header = {} } = {}) {
  const cleanOrientation = orientation === 'b' ? 'b' : 'w';
  return {
    available: Boolean(cleanText(fen, 160)),
    fen: cleanText(fen, 160),
    playedMove: cleanText(playedMove, 120),
    engineLine: cleanText(engineLine, 400),
    engineDepth: Number.isFinite(Number(engineDepth)) ? Number(engineDepth) : null,
    threat: cleanText(threat, 280),
    opening: cleanText(opening, 160),
    orientation: cleanOrientation,
    selectedPly: Number.isFinite(Number(selectedPly)) ? Number(selectedPly) : null,
    pgn: cleanText(pgn, 20000),
    header: header && typeof header === 'object' ? header : {}
  };
}

/* ── Read tool handlers ───────────────────────────────────────────────────── */

export function getPlayerOverview(args = {}, context = {}) {
  const library = getLibrary(context);
  const games = getGames(context);
  const progress = (context && (context.progress || context.trainingProgress)) || {};
  const accounts = asArray(context && (context.accounts || (context.accountSync && context.accountSync.accounts)));
  const profile = (context && (context.profile || context.connectedProfile)) || {};
  const username = cleanText(profile.username || (accounts[0] && accounts[0].username), 80);
  const accuracies = library.map((item) => itemAccuracy(item, username)).filter((value) => value !== null);
  const reviewedIds = new Set();
  for (const item of library) {
    for (const token of [item.id, item.sourceKey, item.externalId, item.url]) {
      if (token !== undefined && token !== null && String(token).trim()) reviewedIds.add(String(token));
    }
  }
  let reviewedGameCount = 0;
  for (const game of games) {
    const review = reviewForGame(library, game);
    if (review) reviewedGameCount += 1;
  }
  const unreviewedGameCount = games.length ? games.filter((game) => !reviewForGame(library, game)).length : 0;
  const openingCounts = new Map();
  for (const game of games) {
    const opening = cleanText(game.opening, 120);
    if (opening) openingCounts.set(opening, (openingCounts.get(opening) || 0) + 1);
  }
  // Reviews that already match a saved game must not count that opening twice.
  for (const item of library) {
    if (games.some((game) => reviewForGame([item], game) === item)) continue;
    const review = getReviewBody(item);
    const opening = cleanText(review.opening && review.opening.name, 120) || cleanText(review.headers && review.headers.Opening, 120);
    if (opening) openingCounts.set(opening, (openingCounts.get(opening) || 0) + 1);
  }
  const topOpeningEntry = [...openingCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const sortedGames = [...games].sort((a, b) => Number(b.playedAt || 0) - Number(a.playedAt || 0));
  const recentForm = sortedGames.slice(0, 5).map((game) => ({
    title: reviewTitle(game),
    opponent: cleanText(game.opponent, 80),
    outcome: cleanText(game.outcome || '', 16),
    result: cleanText(game.result || '', 12),
    opening: cleanText(game.opening, 120),
    dateLabel: cleanText(game.dateLabel, 40),
    reviewed: Boolean(reviewForGame(library, game))
  }));
  const solved = progress.solved && typeof progress.solved === 'object' ? Object.keys(progress.solved) : [];
  const latestItem = [...library].sort((a, b) => Number(b.id || 0) - Number(a.id || 0))[0] || null;
  return {
    player: {
      username: username || 'Player',
      displayName: cleanText(profile.displayName || profile.name, 80) || username || 'Player',
      connectedAccounts: accounts.length,
      rating: Number.isFinite(Number(progress.rating)) ? Number(progress.rating) : null
    },
    totals: {
      savedReviews: library.length,
      savedGames: games.length,
      reviewedGames: games.length ? reviewedGameCount : library.length,
      unreviewedGames: unreviewedGameCount,
      averageAccuracy: accuracies.length ? roundOne(accuracies.reduce((sum, value) => sum + value, 0) / accuracies.length) : null,
      uniqueReviewedGames: reviewedIds.size
    },
    training: {
      attempts: Number(progress.attempts) || 0,
      correct: Number(progress.correct) || 0,
      solvedPositions: solved.length,
      woodpeckerCyclesCompleted: Number(progress.woodpeckerCyclesCompleted) || 0
    },
    topOpening: topOpeningEntry ? { name: topOpeningEntry[0], games: topOpeningEntry[1] } : null,
    recentForm,
    latestReview: latestItem ? {
      id: String(latestItem.id ?? ''),
      title: reviewTitle(latestItem),
      accuracy: itemAccuracy(latestItem, username)
    } : null,
    message: library.length || games.length ? '' : 'No saved games or reviews yet.'
  };
}

export function getRecentGames(args = {}, context = {}) {
  const limit = clampInteger(args && args.limit, 5, 1, 20);
  const filter = cleanText(args && args.filter, 24).toLowerCase() || 'all';
  const library = getLibrary(context);
  const rawGames = getGames(context);
  let rows = rawGames.map((game, index) => {
    const reviewItem = reviewForGame(library, game);
    const review = getReviewBody(reviewItem);
    const headers = review.headers || {};
    const title = cleanText(game.title, 160) || `${cleanText(game.white || headers.White, 80) || 'White'} vs ${cleanText(game.black || headers.Black, 80) || 'Black'}`;
    return {
      id: String(game.key || game.id || game.externalId || `game-${index + 1}`),
      title,
      opponent: cleanText(game.opponent, 80),
      white: cleanText(game.white || headers.White, 80),
      black: cleanText(game.black || headers.Black, 80),
      outcome: cleanText(game.outcome || '', 16),
      result: cleanText(game.result, 12),
      color: cleanText(game.userColor, 4),
      opening: cleanText(game.opening || (review.opening && review.opening.name) || headers.Opening, 120),
      playedAt: Number(game.playedAt) || 0,
      dateLabel: cleanText(game.dateLabel, 40),
      timeControl: cleanText(game.timeControlLabel || game.timeControl, 40),
      source: cleanText(game.providerName || game.provider || game.importSource, 40) || 'PGN',
      reviewed: Boolean(reviewItem),
      accuracy: itemAccuracy(reviewItem, cleanText(game.username, 80)),
      url: cleanText(game.url, 300)
    };
  });
  if (!rows.length) {
    rows = library.map((item, index) => {
      const review = getReviewBody(item);
      const headers = review.headers || {};
      return {
        id: String(item.id ?? `review-${index + 1}`),
        title: reviewTitle(item),
        opponent: '',
        white: cleanText(headers.White, 80),
        black: cleanText(headers.Black, 80),
        outcome: cleanText(item.outcome || '', 16),
        result: cleanText(headers.Result, 12),
        color: cleanText(item.userColor, 4),
        opening: cleanText(headers.Opening || (review.opening && review.opening.name), 120),
        playedAt: Number(item.playedAt) || 0,
        dateLabel: cleanText(headers.Date, 40),
        timeControl: cleanText(headers.TimeControl, 40),
        source: cleanText(item.importSource || item.provider, 40) || 'PGN',
        reviewed: true,
        accuracy: itemAccuracy(item, cleanText(item.username, 80)),
        url: cleanText(item.url, 300)
      };
    });
  }
  rows.sort((a, b) => (b.playedAt - a.playedAt) || a.title.localeCompare(b.title));
  if (filter === 'reviewed') rows = rows.filter((game) => game.reviewed);
  else if (filter === 'unreviewed') rows = rows.filter((game) => !game.reviewed);
  else if (filter === 'won') rows = rows.filter((game) => game.outcome === 'win' || (game.result === '1-0' && game.color === 'w') || (game.result === '0-1' && game.color === 'b'));
  else if (filter === 'lost') rows = rows.filter((game) => game.outcome === 'loss' || (game.result === '0-1' && game.color === 'w') || (game.result === '1-0' && game.color === 'b'));
  else if (filter === 'draw') rows = rows.filter((game) => game.outcome === 'draw' || game.result === '1/2-1/2' || game.result === '½-½');
  const total = rows.length;
  rows = rows.slice(0, limit);
  return {
    total,
    count: rows.length,
    filter,
    games: rows,
    message: rows.length ? '' : 'No games match that request.'
  };
}

export function getGameReview(args = {}, context = {}) {
  const library = getLibrary(context);
  const wantedId = cleanText(args && args.gameId, 240).toLowerCase();
  const wantedTitle = cleanText(args && args.title, 160).toLowerCase();
  const index = Number.isInteger(Number(args && args.index)) ? Math.max(1, Math.min(100, Math.round(Number(args.index)))) : null;
  let item = null;
  if (wantedId) {
    item = library.find((entry) => [entry.id, entry.sourceKey, entry.externalId, entry.url]
      .some((value) => value !== undefined && value !== null && String(value).toLowerCase() === wantedId)) || null;
  }
  if (!item && wantedTitle) {
    item = library.find((entry) => reviewTitle(entry).toLowerCase() === wantedTitle) || null;
  }
  if (!item && !wantedId && !wantedTitle) {
    const sorted = [...library].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
    item = index ? sorted[index - 1] || null : sorted[0] || null;
  }
  if (!item) return { found: false, message: 'No saved game review matches that request.' };
  const review = getReviewBody(item);
  const records = getReviewRecords(item);
  const headers = review.headers || {};
  const counts = classificationCounts(records);
  const mistakes = keyMistakes(records, 5);
  const summaries = review.summaries || {};
  const username = cleanText(item.username || (context && context.profile && context.profile.username), 80);
  const white = Number(summaries.w && summaries.w.accuracy);
  const black = Number(summaries.b && summaries.b.accuracy);
  const settings = review.analysisSettings || {};
  return {
    found: true,
    id: String(item.id ?? ''),
    title: reviewTitle(item),
    white: cleanText(headers.White, 80),
    black: cleanText(headers.Black, 80),
    result: cleanText(headers.Result, 12),
    opening: cleanText((review.opening && review.opening.name) || headers.Opening, 120),
    plies: records.length,
    accuracy: {
      white: Number.isFinite(white) ? roundOne(white) : null,
      black: Number.isFinite(black) ? roundOne(black) : null,
      player: itemAccuracy(item, username)
    },
    summaries,
    classificationCounts: counts,
    keyMistakes: mistakes,
    analysisSettings: {
      depth: Number.isFinite(Number(settings.depth)) ? Number(settings.depth) : null,
      multiPv: Number.isFinite(Number(settings.multiPv)) ? Number(settings.multiPv) : null,
      fastMode: Boolean(settings.fastMode)
    },
    pgn: cleanText(review.pgn || item.pgn, 20000)
  };
}

export function getWeaknessProfile(args = {}, context = {}) {
  const library = getLibrary(context);
  const games = getGames(context);
  const progress = (context && (context.progress || context.trainingProgress)) || {};
  const totals = {};
  let reviewedPlies = 0;
  let errorCount = 0;
  let errorWeight = 0;
  const openingStats = new Map();
  const ensureOpening = (name) => {
    if (!openingStats.has(name)) openingStats.set(name, { name, games: 0, wins: 0, draws: 0, losses: 0, errors: 0 });
    return openingStats.get(name);
  };

  for (const item of library) {
    const review = getReviewBody(item);
    const records = getReviewRecords(item);
    reviewedPlies += records.length;
    const headers = review.headers || {};
    const opening = cleanText((review.opening && review.opening.name) || headers.Opening, 120);
    const openingRow = opening ? ensureOpening(opening) : null;
    if (openingRow) openingRow.games += 1;
    for (const record of records) {
      const type = cleanText(record && record.classification && record.classification.type, 32).toLowerCase();
      if (!type) continue;
      totals[type] = (totals[type] || 0) + 1;
      if (ERROR_KEYS.has(type)) {
        errorCount += 1;
        errorWeight += ERROR_WEIGHTS[type] || 1;
        if (openingRow) openingRow.errors += 1;
      }
    }
  }

  for (const game of games) {
    const opening = cleanText(game.opening, 120);
    if (!opening) continue;
    const row = ensureOpening(opening);
    // Only count each game once when reviews did not already cover it.
    const matchedReview = reviewForGame(library, game);
    if (matchedReview) continue;
    row.games += 1;
    if (game.outcome === 'win') row.wins += 1;
    else if (game.outcome === 'loss') row.losses += 1;
    else if (game.outcome === 'draw') row.draws += 1;
  }
  // Add win/loss results for games that also have reviews without double-counting games.
  for (const game of games) {
    const opening = cleanText(game.opening, 120);
    if (!opening) continue;
    const matchedReview = reviewForGame(library, game);
    if (!matchedReview) continue;
    const row = ensureOpening(opening);
    if (game.outcome === 'win') row.wins += 1;
    else if (game.outcome === 'loss') row.losses += 1;
    else if (game.outcome === 'draw') row.draws += 1;
  }

  const patterns = Object.entries(totals)
    .filter(([type]) => ERROR_KEYS.has(type))
    .map(([type, count]) => ({
      type,
      label: ERROR_LABELS[type] || type,
      count,
      share: errorCount ? roundOne((count / errorCount) * 100) : 0,
      weighted: roundOne(ERROR_WEIGHTS[type] * count)
    }))
    .sort((a, b) => (b.weighted - a.weighted) || (b.count - a.count));

  const openingLeaks = [...openingStats.values()]
    .map((row) => {
      const completed = row.wins + row.draws + row.losses;
      const scorePct = completed ? roundOne(((row.wins + row.draws * 0.5) / completed) * 100) : null;
      const lossPct = completed ? roundOne((row.losses / completed) * 100) : null;
      return { ...row, scorePct, lossPct };
    })
    .sort((a, b) => ((b.lossPct ?? -1) - (a.lossPct ?? -1)) || (b.errors - a.errors) || (b.games - a.games))
    .slice(0, 5);

  const top = patterns[0] || null;
  const adviceByType = {
    blunder: 'Slow down on forcing moves and check your opponent’s best reply before you commit.',
    mistake: 'Compare candidate checks, captures, and threats before choosing a move.',
    miss: 'Scan for tactical chances for both sides before you commit.',
    inaccuracy: 'Check whether a stronger forcing move is available before you settle on a plan.'
  };
  const recommendedPractice = top
    ? {
        target: top.type === 'miss' || top.type === 'inaccuracy' ? 'puzzles' : 'training',
        theme: top.type,
        reason: `Practice ${top.label.toLowerCase()} so the pattern is easier to spot in a real game.`
      }
    : {
        target: 'review',
        theme: 'review',
        reason: 'Save and review more games to build a clearer weakness profile.'
      };

  return {
    rating: Number.isFinite(Number(progress.rating)) ? Number(progress.rating) : null,
    reviewedGames: library.length,
    reviewedPlies,
    totals,
    mistakes: {
      total: errorCount,
      weight: roundOne(errorWeight),
      patterns
    },
    topWeakness: top ? {
      type: top.type,
      label: top.label,
      count: top.count,
      share: top.share,
      advice: adviceByType[top.type] || adviceByType.mistake
    } : null,
    openingLeaks,
    recommendedPractice,
    message: library.length || games.length ? '' : 'No saved games yet.'
  };
}

export function getActiveBoardContext(args = {}, context = {}) {
  const source = (context && (context.activeBoard || context.boardContext)) || {};
  const merge = { ...(context || {}), ...(source || {}) };
  const fen = cleanText(merge.fen || merge.positionFen || merge.currentFen, 160);
  if (!fen && !cleanText(merge.pgn, 20000)) {
    return { available: false, fen: '', message: 'No board position is open right now.' };
  }
  const played = merge.playedMove || merge.move || '';
  const playedMove = typeof played === 'string'
    ? cleanText(played, 120)
    : (() => {
        const san = cleanText(played.san || played.label, 32);
        const uci = cleanText(played.uci, 8);
        if (!san && !uci) return '';
        const moveNumber = Number(played.moveNumber);
        const prefix = Number.isFinite(moveNumber) && moveNumber > 0
          ? `${Math.round(moveNumber)}${played.color === 'b' ? '...' : '.'} `
          : '';
        return `${prefix}${san || uci}${san && uci && san !== uci ? ` (${uci})` : ''}`.trim();
      })();
  const lineSource = merge.engineLine || merge.stockfishLine || merge.pvSan || merge.pv || (merge.engine && (merge.engine.pvSan || merge.engine.pv)) || '';
  const engineLine = Array.isArray(lineSource)
    ? lineSource.map((part) => (typeof part === 'string' ? part : cleanText(part.san || part.uci, 24))).filter(Boolean).join(' ')
    : cleanText(lineSource, 400);
  const threatSource = merge.threat ?? merge.opponentThreat ?? merge.threatMessage;
  let threat = '';
  if (typeof threatSource === 'string') threat = cleanText(threatSource, 280);
  else if (threatSource && typeof threatSource === 'object') {
    threat = cleanText(threatSource.message || threatSource.summary || threatSource.text, 280)
      || cleanText(threatSource.replySan || threatSource.bestReply, 80);
  }
  const openingSource = merge.opening;
  const opening = typeof openingSource === 'string'
    ? cleanText(openingSource, 160)
    : cleanText(openingSource && (openingSource.name || openingSource.label), 160) || cleanText(merge.headers && merge.headers.Opening, 160);
  return normalizeBoard({
    fen,
    playedMove,
    engineLine,
    engineDepth: merge.engineDepth ?? (merge.engine && merge.engine.depth),
    threat,
    opening,
    orientation: merge.orientation,
    selectedPly: merge.selectedPly ?? merge.ply,
    pgn: merge.pgn,
    header: merge.headers || merge.header
  });
}

/* ── Safe action handlers ─────────────────────────────────────────────────── */

export async function runStockfishEval(args = {}, context = {}) {
  const fen = cleanText(args && args.fen, 160);
  if (!/^[^\s]+\/[^\s]+\/[^\s]+\/[^\s]+\/[^\s]+\/[^\s]+\/[^\s]+\/[^\s]+\s+[wb]\s+\S+\s+\S+/.test(fen)) {
    return { ok: false, code: 'invalid_arguments', error: 'Provide a valid chess position in FEN.' };
  }
  const depth = clampInteger(args && args.depth, 14, 6, 24);
  const multiPv = clampInteger(args && args.multiPv, 1, 1, 3);
  const evaluator = context && (typeof context.runStockfishEval === 'function'
    ? context.runStockfishEval
    : context.engine && typeof context.engine.analyze === 'function'
      ? context.engine.analyze
      : null);
  if (!evaluator) {
    return { ok: false, code: 'engine_unavailable', error: 'Stockfish is not available right now.' };
  }
  try {
    const result = await evaluator({ fen, depth, multiPv }, { signal: context.signal });
    if (!result || typeof result !== 'object') {
      return { ok: false, code: 'engine_error', error: 'Stockfish did not return an evaluation for this position.' };
    }
    return { action: 'run_stockfish_eval', fen, depth, multiPv, evaluation: result };
  } catch (_error) {
    return { ok: false, code: 'engine_error', error: 'Stockfish could not evaluate that position. Check the position and try again.' };
  }
}

function resolveWorkspacePath(target, settingsTab = '') {
  const raw = cleanText(target, 120);
  if (!raw) return null;
  let tab = cleanText(settingsTab, 24).toLowerCase();
  if (raw.startsWith('/')) {
    if (raw.startsWith('//') || raw.includes('..') || raw.includes('\\') || raw.includes('?')) return null;
    const normalized = raw.length > 1 ? raw.replace(/\/+$/, '') : raw;
    if (WORKSPACE_PATHS.has(normalized)) {
      if (normalized.startsWith('/settings') && tab) {
        if (tab === 'account') tab = 'accounts';
        if (SETTINGS_TABS.has(tab)) return `/settings/${tab}`;
      }
      return normalized;
    }
    if (/^\/settings\/[a-z-]+$/i.test(normalized)) {
      const askedTab = normalized.split('/')[2].toLowerCase();
      const mapped = askedTab === 'account' ? 'accounts' : askedTab;
      return SETTINGS_TABS.has(mapped) ? `/settings/${mapped}` : null;
    }
    return null;
  }
  const key = raw.toLowerCase().replace(/\s+/g, '-');
  const route = WORKSPACE_ALIASES[key] || key;
  if (route === 'settings') {
    if (tab === 'account') tab = 'accounts';
    return tab && SETTINGS_TABS.has(tab) ? `/settings/${tab}` : WORKSPACE_ROUTES.settings;
  }
  return WORKSPACE_ROUTES[route] || null;
}

export function navigateWorkspace(args = {}, context = {}) {
  const target = cleanText((args && (args.target || args.route || args.workspace || args.path)) || '', 120);
  const settingsTab = cleanText(args && args.settingsTab, 24);
  const path = resolveWorkspacePath(target, settingsTab);
  if (!path) {
    return { ok: false, code: 'invalid_arguments', error: 'Choose a known workspace page such as analysis, review, library, or training.' };
  }
  if (!context || typeof context.navigate !== 'function') {
    return { ok: false, code: 'navigation_unavailable', error: 'Navigation is not available right now.' };
  }
  context.navigate(path);
  return { action: 'navigate_workspace', target, path };
}

export async function openPositionInAnalysis(args = {}, context = {}) {
  const fen = cleanText(args && args.fen, 160);
  const pgn = cleanText(args && args.pgn, 20000);
  if (!fen && !pgn) {
    return { ok: false, code: 'invalid_arguments', error: 'Provide a FEN or a PGN for the position.' };
  }
  const orientation = args && args.orientation === 'b' ? 'b' : 'w';
  const ply = Number.isInteger(Number(args && args.ply)) && Number(args.ply) >= 0 ? Math.round(Number(args.ply)) : null;
  const opening = cleanText(args && args.opening, 160);
  const eco = cleanText(args && args.eco, 12);
  const title = cleanText(args && args.title, 160);
  const id = typeof (context && context.makeId) === 'function'
    ? context.makeId()
    : `ai-analysis-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const handoff = {
    id,
    ...(fen ? { fen } : {}),
    ...(pgn ? { pgn } : {}),
    ...(ply !== null ? { ply } : {}),
    orientation,
    ...(opening ? { opening } : {}),
    ...(eco ? { eco } : {}),
    ...(title ? { title } : {}),
    source: 'ai-tool'
  };
  if (!context || typeof context.openInAnalysis !== 'function') {
    return { ok: false, code: 'analysis_unavailable', error: 'The Analysis board is not available right now.' };
  }
  await Promise.resolve(context.openInAnalysis(handoff));
  return { action: 'open_position_in_analysis', ...handoff, handoff };
}

export function launchTargetedPractice(args = {}, context = {}) {
  const key = cleanText(args && args.target, 40).toLowerCase().replace(/\s+/g, '-');
  const target = PRACTICE_ALIASES[key] || (PRACTICE_ROUTES[key] ? key : '');
  if (!target || !PRACTICE_ROUTES[target]) {
    return { ok: false, code: 'invalid_arguments', error: 'Choose a practice area such as puzzles, training, openings, endgames, or audit.' };
  }
  const theme = cleanText(args && args.theme, 80);
  const opening = cleanText(args && args.opening, 160);
  const eco = cleanText(args && args.eco, 12);
  const fen = cleanText(args && args.fen, 160);
  const count = clampInteger(args && args.count, 10, 1, 50);
  const practice = {
    target,
    path: PRACTICE_ROUTES[target],
    ...(theme ? { theme } : {}),
    ...(opening ? { opening } : {}),
    ...(eco ? { eco } : {}),
    ...(fen ? { fen } : {}),
    count
  };
  let launched = false;
  if (context && typeof context.launchPractice === 'function') {
    context.launchPractice(practice);
    launched = true;
  } else if (context && typeof context.navigate === 'function') {
    context.navigate(practice.path);
    launched = true;
  }
  if (!launched) {
    return { ok: false, code: 'practice_unavailable', error: 'Practice is not available right now.' };
  }
  return { action: 'launch_targeted_practice', ...practice };
}

function parseArrow(item) {
  if (typeof item === 'string') {
    const match = item.trim().match(/^([a-h][1-8])-?([a-h][1-8])[qrbnQRBN]?$/);
    if (!match) return null;
    return { from: match[1].toLowerCase(), to: match[2].toLowerCase(), color: 'primary' };
  }
  if (!item || typeof item !== 'object') return null;
  const from = cleanText(item.from, 2).toLowerCase();
  const to = cleanText(item.to, 2).toLowerCase();
  if (!/^[a-h][1-8]$/.test(from) || !/^[a-h][1-8]$/.test(to)) return null;
  const color = PLAN_COLORS.has(item.color) ? item.color : 'primary';
  return { from, to, color };
}

export function highlightBoardPlan(args = {}, context = {}) {
  const rawArrows = args && args.arrows !== undefined ? args.arrows : [];
  if (!Array.isArray(rawArrows)) {
    return { ok: false, code: 'invalid_arguments', error: 'Use a list of board arrows.' };
  }
  const arrows = [];
  for (const raw of rawArrows.slice(0, 4)) {
    const arrow = parseArrow(raw);
    if (!arrow) {
      return { ok: false, code: 'invalid_arguments', error: 'Use valid board squares for plan arrows.' };
    }
    arrows.push(arrow);
  }
  const rawSquares = args && args.squares !== undefined ? args.squares : [];
  if (!Array.isArray(rawSquares)) {
    return { ok: false, code: 'invalid_arguments', error: 'Use a list of board squares.' };
  }
  const squares = [];
  for (const raw of rawSquares) {
    const square = cleanText(raw, 2).toLowerCase();
    if (!/^[a-h][1-8]$/.test(square)) {
      return { ok: false, code: 'invalid_arguments', error: 'Use valid board squares to highlight.' };
    }
    if (!squares.includes(square)) squares.push(square);
    if (squares.length >= 8) break;
  }
  const plan = cleanText(args && args.plan, 280);
  if (!arrows.length && !squares.length && !plan) {
    return { ok: false, code: 'invalid_arguments', error: 'Provide a plan, arrows, or squares to show on the board.' };
  }
  const payload = {
    arrows,
    squares,
    plan,
    clearPrevious: args && args.clearPrevious !== undefined ? Boolean(args.clearPrevious) : true
  };
  const applyHighlight = context && (typeof context.highlightBoardPlan === 'function'
    ? context.highlightBoardPlan
    : typeof context.setBoardPlan === 'function' ? context.setBoardPlan : null);
  if (!applyHighlight) {
    return { ok: false, code: 'board_unavailable', error: 'The board is not available right now.' };
  }
  applyHighlight(payload);
  return { action: 'highlight_board_plan', ...payload };
}

export const TOOL_HANDLERS = Object.freeze({
  get_player_overview: getPlayerOverview,
  get_recent_games: getRecentGames,
  get_game_review: getGameReview,
  get_weakness_profile: getWeaknessProfile,
  get_active_board_context: getActiveBoardContext,
  run_stockfish_eval: runStockfishEval,
  navigate_workspace: navigateWorkspace,
  open_position_in_analysis: openPositionInAnalysis,
  launch_targeted_practice: launchTargetedPractice,
  highlight_board_plan: highlightBoardPlan
});

// Attach handlers onto the metadata after definitions exist, then freeze it.
for (const tool of APP_TOOLS) {
  tool.handler = TOOL_HANDLERS[tool.name];
  Object.freeze(tool.parameters);
  Object.freeze(tool);
}
Object.freeze(APP_TOOLS);

/* ── Execution + structured JSON fallback ─────────────────────────────────── */

export async function executeAppTool(name, rawArgs = {}, context = {}) {
  const cleanName = String(name || '').trim();
  const safety = assertToolRequestSafe(cleanName, rawArgs);
  if (!safety.safe) {
    return { ok: false, tool: cleanName || 'unknown', error: safety.error, code: safety.code };
  }
  const tool = TOOL_BY_NAME[cleanName];
  if (!tool) {
    return { ok: false, tool: cleanName || 'unknown', error: ERROR_UNKNOWN_TOOL, code: 'unknown_tool' };
  }
  if (rawArgs !== undefined && rawArgs !== null && (typeof rawArgs !== 'object' || Array.isArray(rawArgs))) {
    return { ok: false, tool: cleanName, error: ERROR_INVALID_ARGS, code: 'invalid_arguments' };
  }
  const args = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs) ? rawArgs : {};
  const errors = validateToolArguments(tool.parameters, args);
  if (errors.length) {
    return { ok: false, tool: cleanName, error: ERROR_INVALID_ARGS, code: 'invalid_arguments', details: errors };
  }
  try {
    const result = await tool.handler(args, context || {});
    if (result && result.ok === false) {
      return {
        ok: false,
        tool: cleanName,
        error: result.error || 'The action could not complete.',
        code: result.code || 'action_unavailable',
        data: result
      };
    }
    return { ok: true, tool: cleanName, data: result };
  } catch (error) {
    return {
      ok: false,
      tool: cleanName,
      error: error && error.message ? String(error.message) : 'The action could not complete.',
      code: (error && error.code) || 'tool_error'
    };
  }
}

function parseJsonFlexible(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const unfenced = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try { return JSON.parse(unfenced); } catch (_error) { /* try the first JSON object below */ }
  const start = unfenced.search(/[[{]/);
  if (start < 0) return null;
  const opener = unfenced[start];
  const closer = opener === '{' ? '}' : ']';
  const end = unfenced.lastIndexOf(closer);
  if (end <= start) return null;
  try { return JSON.parse(unfenced.slice(start, end + 1)); } catch (_error) { return null; }
}

function rawCallsFrom(value, depth = 0) {
  if (depth > 6 || value === null || value === undefined) return [];
  if (typeof value === 'string') {
    const parsed = parseJsonFlexible(value);
    return parsed === null ? [] : rawCallsFrom(parsed, depth + 1);
  }
  if (Array.isArray(value)) return value.flatMap((entry) => rawCallsFrom(entry, depth + 1));
  if (typeof value !== 'object') return [];
  if (value.functionCall && typeof value.functionCall === 'object') return [value.functionCall];
  if (value.function_call && typeof value.function_call === 'object') return [value.function_call];
  if (value.function && typeof value.function === 'object' && (value.function.name || value.function.arguments)) {
    return [{ name: value.function.name, arguments: value.function.arguments ?? value.function.args ?? {} }];
  }
  if (Array.isArray(value.toolCalls)) return value.toolCalls.flatMap((entry) => rawCallsFrom(entry, depth + 1));
  if (Array.isArray(value.tool_calls)) return value.tool_calls.flatMap((entry) => rawCallsFrom(entry, depth + 1));
  if (Array.isArray(value.calls)) return value.calls.flatMap((entry) => rawCallsFrom(entry, depth + 1));
  if (Array.isArray(value.parts)) return value.parts.flatMap((entry) => rawCallsFrom(entry, depth + 1));
  if (Array.isArray(value.candidates)) return value.candidates.flatMap((entry) => rawCallsFrom(entry, depth + 1));
  if (typeof value.name === 'string' || typeof value.tool === 'string') {
    return [{
      name: value.name || value.tool,
      arguments: value.arguments ?? value.args ?? value.parameters ?? value.input ?? value.params ?? {}
    }];
  }
  if (value.content && typeof value.content === 'object') return rawCallsFrom(value.content, depth + 1);
  if (typeof value.content === 'string') return rawCallsFrom(value.content, depth + 1);
  if (typeof value.text === 'string') return rawCallsFrom(value.text, depth + 1);
  return [];
}

/**
 * Structured JSON fallback for providers without native function calling.
 * Accepts OpenAI tool_calls, Gemini functionCall objects/parts, plain arrays,
 * or a JSON string (optionally inside a fenced code block).
 */
export function parseStructuredToolCalls(input) {
  const rawCalls = rawCallsFrom(input);
  const calls = [];
  for (const call of rawCalls) {
    if (!call || typeof call !== 'object') continue;
    const name = cleanText(call.name || call.tool, 80);
    if (!name) continue;
    let args = call.arguments ?? call.args ?? call.parameters ?? call.input ?? {};
    let parseError = '';
    if (typeof args === 'string') {
      const text = args.trim();
      if (!text) args = {};
      else {
        try {
          args = JSON.parse(text);
        } catch (_error) {
          args = {};
          parseError = 'Invalid JSON arguments.';
        }
      }
    }
    if (!args || typeof args !== 'object' || Array.isArray(args)) {
      args = {};
      if (!parseError) parseError = 'Tool arguments must be a JSON object.';
    }
    calls.push(parseError ? { name, arguments: {}, parseError } : { name, arguments: args });
  }
  return calls;
}

export async function executeStructuredToolResponse(input, context = {}) {
  const calls = parseStructuredToolCalls(input);
  const results = [];
  for (const call of calls) {
    if (call.parseError) {
      results.push({ ok: false, tool: call.name, error: ERROR_INVALID_ARGS, code: 'invalid_arguments', details: [call.parseError] });
    } else {
      results.push(await executeAppTool(call.name, call.arguments, context));
    }
  }
  return results;
}

export function getToolCatalogSummary() {
  return APP_TOOLS.map((tool) => ({
    name: tool.name,
    kind: tool.kind,
    description: tool.description
  }));
}
