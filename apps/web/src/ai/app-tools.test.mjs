import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import {
  APP_TOOLS,
  BLOCKED_TOOL_CODE,
  TOOL_HANDLERS,
  assertToolRequestSafe,
  executeAppTool,
  executeStructuredToolResponse,
  getActiveBoardContext,
  getGameReview,
  getGeminiToolSchemas,
  getOpenAIToolSchemas,
  getPlayerOverview,
  getRecentGames,
  getToolSchemas,
  getWeaknessProfile,
  highlightBoardPlan,
  isDestructiveToolRequest,
  launchTargetedPractice,
  navigateWorkspace,
  openPositionInAnalysis,
  parseStructuredToolCalls,
  runStockfishEval,
  validateToolArguments
} from './app-tools.js';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const MID_FEN = 'r1bqk2r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 4 5';

function makeRecord(index, type, san = 'Nf3') {
  return {
    ply: index + 1,
    moveNumber: Math.floor(index / 2) + 1,
    color: index % 2 === 0 ? 'w' : 'b',
    san,
    uci: 'g1f3',
    prevFen: MID_FEN,
    fen: START_FEN,
    engineBefore: { rawCp: 20, depth: 14, bestMove: 'Nf3', bestMoveUci: 'g1f3', pvSan: ['Nf3', 'Nc6'] },
    classification: { type, winDrop: index * 2 + 1, bestMove: 'Nf3', bestMoveUci: 'g1f3' }
  };
}

const fixture = {
  library: [
    {
      id: 101,
      sourceKey: 'lichess:game-1',
      title: 'stone_bishop vs patient_queen',
      username: 'stone_bishop',
      externalId: 'game-1',
      review: {
        headers: { White: 'stone_bishop', Black: 'patient_queen', Result: '1-0', Opening: 'Italian Game', WhiteElo: '1660', BlackElo: '1604' },
        pgn: '[White "stone_bishop"]\n[Black "patient_queen"]\n\n1. e4 e5 2. Nf3 Nc6 *',
        summaries: { w: { accuracy: 84.6 }, b: { accuracy: 76.2 } },
        analysisSettings: { depth: 14, multiPv: 3, fastMode: false },
        records: [
          makeRecord(0, 'book', 'e4'),
          makeRecord(1, 'good', 'e5'),
          makeRecord(2, 'blunder', 'Nxe5'),
          makeRecord(3, 'mistake', 'Nf6'),
          makeRecord(4, 'miss', 'Bb5'),
          makeRecord(5, 'inaccuracy', 'Bc5'),
          makeRecord(6, 'great', 'd4')
        ]
      }
    },
    {
      id: 102,
      sourceKey: 'chesscom:game-2',
      title: 'stone_bishop vs quiet_pawn',
      username: 'stone_bishop',
      externalId: 'game-2',
      review: {
        headers: { White: 'quiet_pawn', Black: 'stone_bishop', Result: '0-1', Opening: 'Sicilian Defence' },
        pgn: '[White "quiet_pawn"]\n[Black "stone_bishop"]\n\n1. e4 c5 *',
        summaries: { w: { accuracy: 70 }, b: { accuracy: 81 } },
        records: [makeRecord(0, 'inaccuracy', 'e4'), makeRecord(1, 'miss', 'c5')]
      }
    }
  ],
  games: [
    {
      key: 'lichess:game-1', sourceKey: 'lichess:game-1', provider: 'lichess', providerName: 'Lichess',
      externalId: 'game-1', url: 'https://lichess.org/game-1', username: 'stone_bishop',
      white: 'stone_bishop', black: 'patient_queen', outcome: 'win', result: '1-0', userColor: 'w',
      opening: 'Italian Game', playedAt: 1_760_000_000_000, dateLabel: 'Nov 20', timeControlLabel: 'Rapid 10+0', title: 'stone_bishop vs patient_queen'
    },
    {
      key: 'chesscom:game-2', sourceKey: 'chesscom:game-2', provider: 'chesscom', providerName: 'Chess.com',
      externalId: 'game-2', url: 'https://www.chess.com/game/live/game-2', username: 'stone_bishop',
      white: 'quiet_pawn', black: 'stone_bishop', outcome: 'win', result: '0-1', userColor: 'b',
      opening: 'Sicilian Defence', playedAt: 1_760_000_500_000, dateLabel: 'Nov 20', timeControlLabel: 'Blitz 5+0', title: 'stone_bishop vs quiet_pawn'
    },
    {
      key: 'lichess:game-3', sourceKey: 'lichess:game-3', provider: 'lichess', providerName: 'Lichess',
      externalId: 'game-3', username: 'stone_bishop',
      white: 'stone_bishop', black: 'fast_rival', outcome: 'loss', result: '0-1', userColor: 'w',
      opening: 'Italian Game', playedAt: 1_760_001_000_000, dateLabel: 'Nov 21', timeControlLabel: 'Rapid 10+0', title: 'stone_bishop vs fast_rival'
    }
  ],
  progress: { rating: 1660, attempts: 42, correct: 30, solved: { a: true, b: true }, woodpeckerCyclesCompleted: 2 },
  accounts: [{ id: 'lichess:stone_bishop', username: 'stone_bishop' }],
  profile: { username: 'stone_bishop', displayName: 'Stone Bishop' },
  activeBoard: {
    fen: MID_FEN,
    playedMove: { san: 'Bg5', uci: 'c1g5', moveNumber: 4, color: 'w' },
    engineLine: ['Nf3', 'Nc6', 'Bb5'],
    engineDepth: 18,
    threat: { message: 'Black can win the bishop on g5 with Nxe4.', replySan: 'Nxe4' },
    opening: 'Italian Game',
    openingStats: { games: 10, wins: 6, draws: 2, losses: 2 },
    headers: { White: 'stone_bishop', Black: 'patient_queen', Result: '1-0' },
    orientation: 'w',
    ply: 6
  }
};

test('tool catalog exposes 12 read tools, 5 safe action tools, handlers, and OpenAI/Gemini schema parity', () => {
  assert.equal(APP_TOOLS.length, 17);
  assert.deepEqual(APP_TOOLS.filter((tool) => tool.kind === 'read').map((tool) => tool.name), [
    'get_player_overview', 'get_recent_games', 'get_game_review', 'get_weakness_profile', 'get_active_board_context',
    'inspect_position_tactics', 'get_chess_dna_profile', 'get_daily_plan_summary', 'get_endgame_progress',
    'get_blunder_and_srs_queues', 'search_opening_database', 'query_training_puzzles'
  ]);
  assert.deepEqual(APP_TOOLS.filter((tool) => tool.kind === 'action').map((tool) => tool.name), [
    'run_stockfish_eval', 'navigate_workspace', 'open_position_in_analysis', 'launch_targeted_practice', 'highlight_board_plan'
  ]);
  for (const tool of APP_TOOLS) {
    assert.equal(typeof TOOL_HANDLERS[tool.name], 'function', `${tool.name} handler exists`);
    assert.equal(typeof tool.handler, 'function', `${tool.name} metadata exposes handler`);
  }
  const openai = getOpenAIToolSchemas();
  assert.equal(openai.length, 17);
  assert.equal(openai[0].type, 'function');
  assert.ok(openai.find((entry) => entry.function.name === 'run_stockfish_eval').function.parameters.required.includes('fen'));
  assert.ok(openai.find((entry) => entry.function.name === 'inspect_position_tactics').function.parameters.required.includes('fen'));

  const gemini = getGeminiToolSchemas();
  assert.equal(gemini.length, 1);
  assert.equal(gemini[0].functionDeclarations.length, 17);
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    assert.equal(Object.prototype.hasOwnProperty.call(node, 'additionalProperties'), false, 'Gemini schema omits additionalProperties');
    Object.values(node).forEach(walk);
  };
  walk(gemini);
  assert.deepEqual(
    openai.map((entry) => entry.function.name).sort(),
    gemini[0].functionDeclarations.map((entry) => entry.name).sort()
  );
  assert.equal(getToolSchemas('gemini')[0].functionDeclarations.length, 17);
  assert.equal(getToolSchemas('raw').length, 17);
  assert.equal(getToolSchemas('openai')[0].type, 'function');
});

test('structured JSON fallback parses OpenAI tool_calls, Gemini functionCall, plain JSON, and fenced JSON', () => {
  const openai = parseStructuredToolCalls({
    tool_calls: [{ id: '1', type: 'function', function: { name: 'get_recent_games', arguments: '{"limit":3,"filter":"won"}' } }]
  });
  assert.deepEqual(openai, [{ name: 'get_recent_games', arguments: { limit: 3, filter: 'won' } }]);

  const gemini = parseStructuredToolCalls({
    candidates: [{ content: { parts: [{ functionCall: { name: 'navigate_workspace', args: { target: 'analysis' } } }] } }]
  });
  assert.deepEqual(gemini, [{ name: 'navigate_workspace', arguments: { target: 'analysis' } }]);

  const stringReply = 'Here is the request:\n```json\n{"name":"run_stockfish_eval","arguments":{"fen":"' + START_FEN + '","depth":18}}\n```';
  assert.deepEqual(parseStructuredToolCalls(stringReply), [{ name: 'run_stockfish_eval', arguments: { fen: START_FEN, depth: 18 } }]);

  assert.deepEqual(parseStructuredToolCalls([{ tool: 'highlight_board_plan', args: { arrows: ['e2e4'] } }]), [
    { name: 'highlight_board_plan', arguments: { arrows: ['e2e4'] } }
  ]);
  assert.deepEqual(parseStructuredToolCalls('not json at all'), []);
  const badJsonArgs = parseStructuredToolCalls({ name: 'run_stockfish_eval', arguments: '{oops' });
  assert.equal(badJsonArgs[0].name, 'run_stockfish_eval');
  assert.match(badJsonArgs[0].parseError, /Invalid JSON/);
});

test('get_player_overview summarises local player data without network calls', async () => {
  const direct = getPlayerOverview({}, fixture);
  assert.equal(direct.player.username, 'stone_bishop');
  assert.equal(direct.player.rating, 1660);
  assert.equal(direct.player.connectedAccounts, 1);
  assert.equal(direct.totals.savedReviews, 2);
  assert.equal(direct.totals.savedGames, 3);
  assert.equal(direct.totals.reviewedGames, 2);
  assert.equal(direct.totals.unreviewedGames, 1);
  assert.ok(direct.totals.averageAccuracy > 80 && direct.totals.averageAccuracy < 86);
  assert.deepEqual(direct.topOpening, { name: 'Italian Game', games: 2 });
  assert.equal(direct.training.attempts, 42);
  assert.equal(direct.training.solvedPositions, 2);
  assert.equal(direct.recentForm.length, 3);
  assert.match(direct.recentForm[0].title, /fast_rival/);

  const executed = await executeAppTool('get_player_overview', {}, fixture);
  assert.equal(executed.ok, true);
  assert.equal(executed.tool, 'get_player_overview');
  assert.equal(executed.data.totals.savedReviews, 2);
  assert.equal(getPlayerOverview({}, {}).message, 'No saved games or reviews yet.');
});

test('get_recent_games applies limits and filters and marks reviewed state', async () => {
  const all = getRecentGames({ limit: 10 }, fixture);
  assert.equal(all.count, 3);
  assert.equal(all.total, 3);
  assert.equal(all.games[0].title, 'stone_bishop vs fast_rival');
  assert.equal(all.games[0].reviewed, false);
  assert.equal(all.games[0].outcome, 'loss');

  const unreviewed = getRecentGames({ filter: 'unreviewed' }, fixture);
  assert.equal(unreviewed.count, 1);
  assert.equal(unreviewed.games[0].id, 'lichess:game-3');

  const reviewed = getRecentGames({ filter: 'reviewed', limit: 1 }, fixture);
  assert.equal(reviewed.count, 1);
  assert.equal(reviewed.total, 2);
  assert.equal(reviewed.games[0].reviewed, true);
  assert.equal(reviewed.games[0].accuracy, 81);

  const won = getRecentGames({ filter: 'won' }, fixture);
  assert.equal(won.count, 2);
  assert.ok(won.games.every((game) => game.outcome === 'win'));

  const lost = getRecentGames({ filter: 'lost' }, fixture);
  assert.equal(lost.count, 1);
  assert.equal(lost.games[0].outcome, 'loss');

  const fromLibraryOnly = getRecentGames({ limit: 5 }, { library: fixture.library });
  assert.equal(fromLibraryOnly.count, 2);
  assert.ok(fromLibraryOnly.games.every((game) => game.reviewed));

  const executed = await executeAppTool('get_recent_games', { limit: 2 }, fixture);
  assert.equal(executed.ok, true);
  assert.equal(executed.data.count, 2);
});

test('get_game_review finds saved reviews by id, title, index, or latest', async () => {
  const latest = getGameReview({}, fixture);
  assert.equal(latest.found, true);
  assert.equal(latest.id, '102');
  assert.equal(latest.title, 'stone_bishop vs quiet_pawn');
  assert.equal(latest.accuracy.white, 70);
  assert.equal(latest.accuracy.black, 81);
  assert.equal(latest.accuracy.player, 81);
  assert.equal(latest.opening, 'Sicilian Defence');
  assert.equal(latest.plies, 2);
  assert.deepEqual(latest.classificationCounts, { inaccuracy: 1, miss: 1 });
  assert.equal(latest.keyMistakes[0].type, 'miss');
  assert.match(latest.pgn, /1\. e4 c5/);

  const byId = getGameReview({ gameId: 'lichess:game-1' }, fixture);
  assert.equal(byId.id, '101');
  assert.equal(byId.plies, 7);
  assert.equal(byId.accuracy.player, 84.6);
  assert.equal(byId.keyMistakes.length, 4);
  assert.equal(byId.keyMistakes[0].type, 'blunder');
  assert.equal(byId.analysisSettings.depth, 14);

  const byTitle = getGameReview({ title: 'stone_bishop vs patient_queen' }, fixture);
  assert.equal(byTitle.id, '101');
  const byIndex = getGameReview({ index: 1 }, fixture);
  assert.equal(byIndex.id, '102');
  const missing = getGameReview({ title: 'does not exist' }, fixture);
  assert.equal(missing.found, false);
  const executed = await executeAppTool('get_game_review', {}, fixture);
  assert.equal(executed.ok, true);
  assert.equal(executed.data.found, true);
});

test('get_weakness_profile aggregates mistake types, opening leaks, and recommended practice', async () => {
  const profile = getWeaknessProfile({}, fixture);
  assert.equal(profile.reviewedGames, 2);
  assert.equal(profile.reviewedPlies, 9);
  assert.equal(profile.rating, 1660);
  assert.equal(profile.mistakes.total, 6);
  assert.equal(profile.totals.blunder, 1);
  assert.equal(profile.totals.mistake, 1);
  assert.equal(profile.totals.miss, 2);
  assert.equal(profile.totals.inaccuracy, 2);
  assert.equal(profile.mistakes.patterns[0].type, 'blunder');
  assert.equal(profile.mistakes.patterns[0].label, 'Blunders');
  assert.equal(profile.topWeakness.type, 'blunder');
  assert.match(profile.topWeakness.advice, /forcing moves|best reply/i);
  assert.equal(profile.recommendedPractice.target, 'training');
  assert.equal(profile.recommendedPractice.theme, 'blunder');
  assert.ok(profile.openingLeaks.some((row) => row.name === 'Italian Game'));
  assert.ok(profile.openingLeaks.some((row) => row.name === 'Sicilian Defence'));

  const empty = getWeaknessProfile({}, {});
  assert.equal(empty.topWeakness, null);
  assert.match(empty.message, /No saved games/);
  assert.equal(empty.recommendedPractice.target, 'review');

  const executed = await executeAppTool('get_weakness_profile', {}, fixture);
  assert.equal(executed.ok, true);
  assert.equal(executed.data.topWeakness.type, 'blunder');
});

test('get_active_board_context returns normalised live board context or an honest empty state', async () => {
  const board = getActiveBoardContext({}, fixture);
  assert.equal(board.available, true);
  assert.equal(board.fen, MID_FEN);
  assert.equal(board.playedMove, '4. Bg5 (c1g5)');
  assert.equal(board.engineLine, 'Nf3 Nc6 Bb5');
  assert.equal(board.engineDepth, 18);
  assert.equal(board.threat, 'Black can win the bishop on g5 with Nxe4.');
  assert.equal(board.opening, 'Italian Game');
  assert.equal(board.orientation, 'w');
  assert.equal(board.selectedPly, 6);

  const empty = getActiveBoardContext({}, {});
  assert.equal(empty.available, false);
  assert.match(empty.message, /No board position/);

  const executed = await executeAppTool('get_active_board_context', {}, fixture);
  assert.equal(executed.ok, true);
  assert.equal(executed.data.available, true);
});

test('run_stockfish_eval clamps search settings, requires valid FEN, and uses the injected local engine', async () => {
  const calls = [];
  const context = {
    runStockfishEval: async (request, options) => {
      calls.push({ request, options });
      return { bestMoveUci: 'g1f3', rawCp: 31, depth: request.depth, pv: ['g1f3', 'g8f6'] };
    },
    signal: { aborted: false }
  };
  const result = await executeAppTool('run_stockfish_eval', { fen: START_FEN, depth: 99, multiPv: 9 }, context);
  assert.equal(result.ok, true);
  assert.equal(result.data.action, 'run_stockfish_eval');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].request.depth, 24);
  assert.equal(calls[0].request.multiPv, 3);
  assert.equal(calls[0].request.fen, START_FEN);
  assert.equal(calls[0].options.signal, context.signal);
  assert.equal(result.data.evaluation.bestMoveUci, 'g1f3');

  const lowDepth = await runStockfishEval({ fen: START_FEN, depth: 1 }, context);
  assert.equal(lowDepth.depth, 6);

  const invalidFen = await executeAppTool('run_stockfish_eval', { fen: 'not a fen' }, context);
  assert.equal(invalidFen.ok, false);
  assert.equal(invalidFen.code, 'invalid_arguments');
  assert.equal(calls.length, 2);

  const missingEngine = await executeAppTool('run_stockfish_eval', { fen: START_FEN }, {});
  assert.equal(missingEngine.ok, false);
  assert.equal(missingEngine.code, 'engine_unavailable');

  const throwing = await executeAppTool('run_stockfish_eval', { fen: START_FEN }, {
    runStockfishEval: () => { throw new Error('boom'); }
  });
  assert.equal(throwing.ok, false);
  assert.equal(throwing.code, 'engine_error');
  assert.doesNotMatch(throwing.error, /boom/);

  const missingFen = await executeAppTool('run_stockfish_eval', {}, context);
  assert.equal(missingFen.code, 'invalid_arguments');
  assert.ok(validateToolArguments(APP_TOOLS.find((tool) => tool.name === 'run_stockfish_eval').parameters, {}).length > 0);
});

test('navigate_workspace opens only known in-app routes and rejects unsafe paths', async () => {
  const paths = [];
  const context = { navigate: (target) => paths.push(target) };
  const known = await executeAppTool('navigate_workspace', { target: 'analysis' }, context);
  assert.equal(known.ok, true);
  assert.equal(known.data.path, '/analysis');
  assert.deepEqual(paths, ['/analysis']);

  const settings = await navigateWorkspace({ target: 'settings', settingsTab: 'appearance' }, context);
  assert.equal(settings.path, '/settings/appearance');
  const fromPath = await navigateWorkspace({ target: '/review' }, context);
  assert.equal(fromPath.path, '/review');
  const alias = await navigateWorkspace({ target: 'chat' }, context);
  assert.equal(alias.path, '/coach');
  const accountTab = await navigateWorkspace({ target: '/settings/account' }, context);
  assert.equal(accountTab.path, '/settings/accounts');
  assert.deepEqual(paths, ['/analysis', '/settings/appearance', '/review', '/coach', '/settings/accounts']);

  for (const bad of ['https://evil.test', '//evil.test', '../etc', '/unknown', 'javascript:alert(1)']) {
    const result = await executeAppTool('navigate_workspace', { target: bad }, context);
    assert.equal(result.ok, false, `${bad} must be rejected`);
    assert.equal(result.code, 'invalid_arguments');
  }
  const unavailable = await executeAppTool('navigate_workspace', { target: 'analysis' }, {});
  assert.equal(unavailable.ok, false);
  assert.equal(unavailable.code, 'navigation_unavailable');
});

test('open_position_in_analysis builds a clean handoff and uses the injected callback', async () => {
  const handoffs = [];
  const context = { openInAnalysis: (handoff) => handoffs.push(handoff), makeId: () => 'handoff-1' };
  const result = await executeAppTool('open_position_in_analysis', {
    fen: MID_FEN, ply: 6, orientation: 'b', opening: 'Italian Game', eco: 'C50', title: 'Knight game'
  }, context);
  assert.equal(result.ok, true);
  assert.equal(result.data.action, 'open_position_in_analysis');
  assert.equal(handoffs.length, 1);
  assert.deepEqual(handoffs[0], {
    id: 'handoff-1',
    fen: MID_FEN,
    ply: 6,
    orientation: 'b',
    opening: 'Italian Game',
    eco: 'C50',
    title: 'Knight game',
    source: 'ai-tool'
  });

  const fromPgn = await openPositionInAnalysis({ pgn: '[White "A"]\n[Black "B"]\n\n1. e4 e5 *', orientation: 'w' }, context);
  assert.ok(fromPgn.pgn);
  assert.equal(fromPgn.orientation, 'w');
  assert.equal(fromPgn.ply, undefined);

  const missing = await executeAppTool('open_position_in_analysis', {}, context);
  assert.equal(missing.ok, false);
  assert.equal(missing.code, 'invalid_arguments');
  const unavailable = await executeAppTool('open_position_in_analysis', { fen: MID_FEN }, {});
  assert.equal(unavailable.ok, false);
  assert.equal(unavailable.code, 'analysis_unavailable');
});

test('launch_targeted_practice normalises targets and counts with injectable launcher', async () => {
  const launched = [];
  const context = { launchPractice: (payload) => launched.push(payload) };
  const result = await executeAppTool('launch_targeted_practice', {
    target: 'blunders', theme: 'fork', opening: 'Italian Game', eco: 'C50', fen: MID_FEN, count: 99
  }, context);
  assert.equal(result.ok, true);
  assert.equal(result.data.action, 'launch_targeted_practice');
  assert.equal(result.data.target, 'training');
  assert.equal(result.data.path, '/training');
  assert.equal(result.data.theme, 'fork');
  assert.equal(result.data.opening, 'Italian Game');
  assert.equal(result.data.eco, 'C50');
  assert.equal(result.data.fen, MID_FEN);
  assert.equal(result.data.count, 50);
  assert.deepEqual(launched, [{
    target: 'training', path: '/training', theme: 'fork', opening: 'Italian Game', eco: 'C50', fen: MID_FEN, count: 50
  }]);

  const navigated = [];
  const fallback = await launchTargetedPractice({ target: 'endgames', count: 0 }, { navigate: (path) => navigated.push(path) });
  assert.equal(fallback.path, '/endgames');
  assert.equal(fallback.count, 1);
  assert.deepEqual(navigated, ['/endgames']);

  const bad = await executeAppTool('launch_targeted_practice', { target: 'settings' }, context);
  assert.equal(bad.ok, false);
  assert.equal(bad.code, 'invalid_arguments');
  const unavailable = await executeAppTool('launch_targeted_practice', { target: 'puzzles' }, {});
  assert.equal(unavailable.ok, false);
  assert.equal(unavailable.code, 'practice_unavailable');
});

test('highlight_board_plan validates arrows and squares and applies the plan', async () => {
  const plans = [];
  const context = { highlightBoardPlan: (plan) => plans.push(plan) };
  const result = await executeAppTool('highlight_board_plan', {
    arrows: ['e2e4', { from: 'g1', to: 'f3', color: 'warning' }, { from: 'BAD', to: 'f3' }],
    squares: ['e4', 'd5'],
    plan: 'Control the centre before opening the f-file.'
  }, context);
  // One malformed arrow must be rejected rather than silently dropped.
  assert.equal(result.ok, false);
  assert.equal(result.code, 'invalid_arguments');
  assert.equal(plans.length, 0);

  const valid = await executeAppTool('highlight_board_plan', {
    arrows: [{ from: 'e2', to: 'e4' }, { from: 'g1', to: 'f3', color: 'warning' }, { from: 'd2', to: 'd4', color: 'neon' }],
    squares: ['e4', 'd5', 'e4'],
    plan: 'Control the centre before opening the f-file.'
  }, context);
  assert.equal(valid.ok, true);
  assert.equal(valid.data.action, 'highlight_board_plan');
  assert.equal(valid.data.arrows.length, 3);
  assert.deepEqual(valid.data.arrows[0], { from: 'e2', to: 'e4', color: 'primary' });
  assert.deepEqual(valid.data.arrows[1], { from: 'g1', to: 'f3', color: 'warning' });
  assert.deepEqual(valid.data.arrows[2], { from: 'd2', to: 'd4', color: 'primary' });
  assert.deepEqual(valid.data.squares, ['e4', 'd5']);
  assert.equal(valid.data.clearPrevious, true);
  assert.equal(plans.length, 1);

  const stringArrow = await highlightBoardPlan({ arrows: ['e2e4'], clearPrevious: false }, context);
  assert.deepEqual(stringArrow.arrows, [{ from: 'e2', to: 'e4', color: 'primary' }]);
  assert.equal(stringArrow.clearPrevious, false);
  const clearPreviousAccepted = await highlightBoardPlan({ arrows: ['e2e4'], clearPrevious: false }, context);
  assert.equal(clearPreviousAccepted.clearPrevious, false);

  const empty = await executeAppTool('highlight_board_plan', {}, context);
  assert.equal(empty.ok, false);
  assert.equal(empty.code, 'invalid_arguments');
  const badSquare = await executeAppTool('highlight_board_plan', { squares: ['z9'] }, context);
  assert.equal(badSquare.ok, false);
  const unavailable = await executeAppTool('highlight_board_plan', { plan: 'Improve the worst piece.' }, {});
  assert.equal(unavailable.ok, false);
  assert.equal(unavailable.code, 'board_unavailable');
  const setBoardPlan = [];
  const fallback = await highlightBoardPlan({ plan: 'Trade into a winning endgame.' }, { setBoardPlan: (plan) => setBoardPlan.push(plan) });
  assert.equal(fallback.plan, 'Trade into a winning endgame.');
  assert.equal(setBoardPlan.length, 1);
});

test('safety guard blocks destructive tools, destructive arguments, and private settings before anything runs', async () => {
  const sideEffects = [];
  const context = {
    navigate: (path) => sideEffects.push(path),
    openInAnalysis: (handoff) => sideEffects.push(handoff),
    launchPractice: (payload) => sideEffects.push(payload),
    highlightBoardPlan: (plan) => sideEffects.push(plan),
    runStockfishEval: () => { sideEffects.push('engine'); return {}; }
  };
  const blockedNames = [
    'delete_game', 'remove_review', 'wipe_storage', 'clear_all_data', 'reset_settings',
    'edit_api_key', 'setApiKey', 'deleteAccount', 'purge_history', 'drop_library', 'overwrite_review'
  ];
  for (const name of blockedNames) {
    assert.equal(assertToolRequestSafe(name, {}).safe, false, `${name} blocked by guard`);
    assert.equal(isDestructiveToolRequest(name, {}), true, `${name} classified destructive`);
    const result = await executeAppTool(name, {}, context);
    assert.equal(result.ok, false);
    assert.equal(result.code, BLOCKED_TOOL_CODE, `${name} returns blocked code`);
    assert.match(result.error, /not available/i);
  }

  const blockedArgs = [
    ['navigate_workspace', { target: 'analysis', action: 'delete' }],
    ['navigate_workspace', { target: 'analysis', wipeStorage: true }],
    ['navigate_workspace', { target: 'analysis', settings: { apiKey: 'sk-test' } }],
    ['navigate_workspace', { target: 'analysis', operation: 'edit_api_key' }],
    ['highlight_board_plan', { plan: 'delete all games' }],
    ['run_stockfish_eval', { fen: START_FEN, token: 'secret' }],
    ['get_recent_games', { filter: 'all', reset: true }]
  ];
  for (const [name, args] of blockedArgs) {
    const result = await executeAppTool(name, args, context);
    assert.equal(result.ok, false, `${name} with ${JSON.stringify(args)} is blocked`);
    assert.equal(result.code, BLOCKED_TOOL_CODE);
  }
  assert.equal(sideEffects.length, 0, 'blocked requests never invoke app callbacks');
  assert.equal(assertToolRequestSafe('highlight_board_plan', { arrows: ['e2e4'], clearPrevious: true }).safe, true);
  assert.equal(assertToolRequestSafe('get_recent_games', { limit: 5 }).safe, true);
});

test('invalid arguments, unknown tools, and multi-call structured execution return normalized envelopes', async () => {
  const unknown = await executeAppTool('make_coffee', {}, {});
  assert.equal(unknown.ok, false);
  assert.equal(unknown.code, 'unknown_tool');
  const unknownDestructive = await executeAppTool('delete_everything', {}, {});
  assert.equal(unknownDestructive.code, BLOCKED_TOOL_CODE);

  const wrongType = await executeAppTool('get_recent_games', { limit: 'many' }, {});
  assert.equal(wrongType.ok, false);
  assert.equal(wrongType.code, 'invalid_arguments');
  assert.ok(Array.isArray(wrongType.details));
  const nonObject = await executeAppTool('get_recent_games', 'limit=2', {});
  assert.equal(nonObject.ok, false);
  assert.equal(nonObject.code, 'invalid_arguments');
  const extraKey = await executeAppTool('get_player_overview', { surprise: true }, {});
  assert.equal(extraKey.ok, false);
  assert.equal(extraKey.code, 'invalid_arguments');

  const navigated = [];
  const results = await executeStructuredToolResponse(JSON.stringify([
    { name: 'get_recent_games', arguments: { limit: 1 } },
    { name: 'navigate_workspace', arguments: { target: 'analysis' } }
  ]), { ...fixture, navigate: (path) => navigated.push(path) });
  assert.equal(results.length, 2);
  assert.equal(results[0].ok, true);
  assert.equal(results[0].data.count, 1);
  assert.equal(results[1].ok, true);
  assert.deepEqual(navigated, ['/analysis']);

  const badCall = await executeStructuredToolResponse({ name: 'run_stockfish_eval', arguments: '{oops' }, {});
  assert.equal(badCall[0].ok, false);
  assert.equal(badCall[0].code, 'invalid_arguments');
});

test('registry stays browser-only with no server API or network calls in source', () => {
  const filePath = fileURLToPath(new URL('./app-tools.js', import.meta.url));
  const source = readFileSync(filePath, 'utf8');
  assert.doesNotMatch(source, /\/api\//);
  assert.doesNotMatch(source, /\bfetch\s*\(/);
  assert.doesNotMatch(source, /https?:\/\/api\./);
  const curated = Object.keys(TOOL_HANDLERS).sort();
  assert.deepEqual(curated, [
    'get_active_board_context', 'get_blunder_and_srs_queues', 'get_chess_dna_profile',
    'get_daily_plan_summary', 'get_endgame_progress', 'get_game_review',
    'get_player_overview', 'get_recent_games', 'get_weakness_profile',
    'highlight_board_plan', 'inspect_position_tactics', 'launch_targeted_practice',
    'navigate_workspace', 'open_position_in_analysis', 'query_training_puzzles',
    'run_stockfish_eval', 'search_opening_database'
  ]);
});

test('upgraded get_game_review, get_recent_games, get_active_board_context, and launch_targeted_practice work end-to-end', async () => {
  const detailed = await executeAppTool('get_game_review', {
    gameId: '101',
    classificationFilter: 'critical',
    includeMovesLimit: 5
  }, fixture);
  assert.equal(detailed.ok, true);
  assert.equal(detailed.data.moves.length, 4);
  assert.deepEqual(detailed.data.moves[0].pv, ['Nf3', 'Nc6']);
  assert.equal(typeof detailed.data.moves[0].evalBefore, 'number');

  const byOpp = getRecentGames({ opponent: 'patient_queen', color: 'w', opening: 'Italian', timeControl: 'rapid' }, fixture);
  assert.equal(byOpp.count, 1);
  assert.equal(byOpp.games[0].black, 'patient_queen');

  const active = getActiveBoardContext({}, { activeBoard: { fen: '4k3/8/8/2p5/3Q4/4P3/8/4K3 w - - 0 20' } });
  assert.equal(active.available, true);
  assert.equal(active.boardFacts.sideToMove, 'White');
  assert.ok(active.boardFacts.hangingPieces.some((p) => p.square === 'd4' && p.reason === 'lesser-attacker'));

  const launched = [];
  const prac = await executeAppTool('launch_targeted_practice', { target: 'blunder-fix', theme: 'fork', count: 12 }, {
    launchPractice: (payload) => launched.push(payload)
  });
  assert.equal(prac.ok, true);
  assert.equal(prac.data.path, '/audit');
  assert.equal(prac.data.count, 12);
  assert.equal(launched[0].count, 12);
});

test('new browser-native tools cover tactics/Syzygy, DNA, daily plan, endgames, blunder/SRS queues, ECO openings, and puzzles', async () => {
  // 1. inspect_position_tactics: lesser-attacker + offline Syzygy fallback + candidateMove classification
  const tacticsFen = '4k3/8/8/2p5/3Q4/4P3/8/4K3 w - - 0 20';
  const tac = await executeAppTool('inspect_position_tactics', {
    fen: tacticsFen,
    probeSyzygy: true,
    candidateMove: 'Qd5'
  }, {
    probeSyzygy: async () => { throw new Error('offline'); },
    runStockfishEval: async ({ fen }) => ({
      rawCp: fen.includes('3Q4') ? 600 : 580,
      bestMoveUci: 'd4d5',
      bestMove: 'Qd5',
      depth: 12
    })
  });
  assert.equal(tac.ok, true);
  assert.ok(tac.data.hangingPieces.some((p) => p.square === 'd4' && p.reason === 'lesser-attacker'));
  assert.deepEqual(tac.data.syzygy, { available: false, reason: 'offline' });
  assert.equal(tac.data.candidateEvaluation.legal, true);
  assert.equal(tac.data.candidateEvaluation.san, 'Qd5');
  assert.ok(tac.data.candidateEvaluation.classification?.type);

  // 2. get_chess_dna_profile
  const dna = await executeAppTool('get_chess_dna_profile', {}, fixture);
  assert.equal(dna.ok, true);
  assert.equal(dna.data.dimensions.length, 5);
  assert.ok('clockPressure' in dna.data);
  assert.ok('openingMistakes' in dna.data);

  // 3. get_daily_plan_summary
  const daily = await executeAppTool('get_daily_plan_summary', {}, fixture);
  assert.equal(daily.ok, true);
  assert.ok(Array.isArray(daily.data.plan) && daily.data.plan.length >= 4);
  assert.ok(daily.data.phaseAccuracy);

  // 4. get_endgame_progress
  const eg = await executeAppTool('get_endgame_progress', {}, fixture);
  assert.equal(eg.ok, true);
  assert.equal(eg.data.categories.length, 5);
  assert.ok(eg.data.totals.drills > 2300);

  // 5. get_blunder_and_srs_queues
  const queues = await executeAppTool('get_blunder_and_srs_queues', {}, fixture);
  assert.equal(queues.ok, true);
  assert.ok(queues.data.blunderFix.total >= 1);
  assert.ok(queues.data.listudySrs.decks >= 5);

  // 6. search_opening_database
  const eco = await executeAppTool('search_opening_database', { query: 'Caro-Kann', limit: 3 }, fixture);
  assert.equal(eco.ok, true);
  assert.ok(eco.data.catalogSize > 3000);
  assert.equal(eco.data.matches.length, 3);
  assert.ok(eco.data.matches[0].fen && eco.data.matches[0].fen.split(' ').length === 6);

  // 7. query_training_puzzles (no spoiler by default, optional includeSolution)
  const puzzles = await executeAppTool('query_training_puzzles', { theme: 'fork', limit: 3 }, fixture);
  assert.equal(puzzles.ok, true);
  assert.equal(puzzles.data.puzzles.length, 3);
  assert.equal(puzzles.data.puzzles[0].solutionUci, undefined);
  const withSol = await executeAppTool('query_training_puzzles', { theme: 'fork', limit: 2, includeSolution: true }, fixture);
  assert.ok(Array.isArray(withSol.data.puzzles[0].solutionUci) && withSol.data.puzzles[0].solutionUci.length > 0);
});

test('occ:open-analysis and occ:board-plan-highlight event listeners are wired and coach forwards count', () => {
  const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const mainSrc = readFileSync(path.join(webRoot, 'main.jsx'), 'utf8');
  const analysisSrc = readFileSync(path.join(webRoot, 'pages/analysis-board.jsx'), 'utf8');
  const coachSrc = readFileSync(path.join(webRoot, 'pages/coach.jsx'), 'utf8');
  assert.match(mainSrc, /addEventListener\('occ:open-analysis'/);
  assert.match(mainSrc, /addEventListener\('occ:board-plan-highlight'/);
  assert.match(mainSrc, /boardPlan=\{boardPlan\}/);
  assert.match(analysisSrc, /addEventListener\('occ:board-plan-highlight'/);
  assert.match(coachSrc, /\['theme', 'opening', 'eco', 'fen', 'count'\]/);
  assert.doesNotMatch(coachSrc, /import \{[^}]*\baskCoach\b/);
  assert.match(coachSrc, /selectedPly = null/);
});
