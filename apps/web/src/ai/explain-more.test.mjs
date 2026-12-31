import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  buildAnalysisHandoff,
  buildExplainContextRows,
  buildExplainFollowUpPrompt,
  formatOpeningStats,
  isExplainMoreAvailable,
  normalizeExplainContext
} from './explain-more-utils.js';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const MID_FEN = 'r1bqk2r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 4 5';
const ENABLED_LOCAL = { enabled: true, features: { coachChat: true } };
const LOCAL_CONFIG = { provider: 'local' };

test('isExplainMoreAvailable hides the button whenever AI is off, unconfigured, or missing Coach Chat', () => {
  // Disabled / missing states: strictly no button and no upsell.
  assert.equal(isExplainMoreAvailable(null), false);
  assert.equal(isExplainMoreAvailable(undefined), false);
  assert.equal(isExplainMoreAvailable({ enabled: false, features: { coachChat: true } }, LOCAL_CONFIG), false);
  assert.equal(isExplainMoreAvailable({ enabled: true, features: { coachChat: false } }, LOCAL_CONFIG), false);
  assert.equal(isExplainMoreAvailable({ enabled: true, features: {} }, LOCAL_CONFIG), false);
  assert.equal(isExplainMoreAvailable({ features: { coachChat: true } }, LOCAL_CONFIG), false);

  // Local provider needs no secrets.
  assert.equal(isExplainMoreAvailable(ENABLED_LOCAL), true);
  assert.equal(isExplainMoreAvailable(ENABLED_LOCAL, LOCAL_CONFIG), true);
  assert.equal(isExplainMoreAvailable(ENABLED_LOCAL, { provider: 'builtin' }), true);

  // Cloud/Ollama providers must be configured enough to answer.
  assert.equal(isExplainMoreAvailable(ENABLED_LOCAL, { provider: 'cloud', apiKey: '' }), false);
  assert.equal(isExplainMoreAvailable(ENABLED_LOCAL, { provider: 'cloud', apiKey: '   ' }), false);
  assert.equal(isExplainMoreAvailable(ENABLED_LOCAL, { provider: 'cloud', apiKey: 'sk-test' }), true);
  assert.equal(isExplainMoreAvailable(ENABLED_LOCAL, { provider: 'ollama', baseUrl: '', model: 'llama3.2' }), false);
  assert.equal(isExplainMoreAvailable(ENABLED_LOCAL, { provider: 'ollama', baseUrl: 'http://127.0.0.1:11434', model: '' }), false);
  assert.equal(isExplainMoreAvailable(ENABLED_LOCAL, { provider: 'ollama', baseUrl: 'http://127.0.0.1:11434', model: 'llama3.2' }), true);
  assert.equal(isExplainMoreAvailable(ENABLED_LOCAL, { provider: 'unknown-cloud' }), false);
});

test('normalizeExplainContext derives FEN, move, engine line, threat, and opening stats', () => {
  const context = normalizeExplainContext({
    record: {
      moveNumber: 4,
      color: 'w',
      san: 'Bg5',
      uci: 'c1g5',
      prevFen: MID_FEN,
      classification: { bestMove: 'Be3', bestMoveSan: 'Be3', bestMoveUci: 'c1e3' },
      engineBefore: { depth: 18, pvSan: ['Be3', 'd6', 'd4'], pv: ['c1e3', 'd7d6'] }
    },
    engineScore: '0.35',
    threat: { message: 'Black can answer with Nxe4.', replySan: 'Nxe4' },
    opening: { name: 'Italian Game' },
    openingStats: { games: 10, wins: 6, draws: 2, losses: 2 },
    headers: { White: 'stone_bishop', Black: 'patient_queen', Result: '1-0' },
    pgn: '[White "stone_bishop"]\n[Black "patient_queen"]\n\n1. e4 e5 *',
    ply: 6,
    orientation: 'b'
  });
  assert.equal(context.fen, MID_FEN);
  assert.equal(context.playedMove, '4. Bg5 (c1g5)');
  assert.equal(context.bestMove, 'Be3');
  assert.equal(context.engineLine, 'Be3 d6 d4');
  assert.equal(context.engineDepth, 18);
  assert.equal(context.engineScore, '0.35');
  assert.equal(context.threat, 'Black can answer with Nxe4.');
  assert.equal(context.threatReply, 'Nxe4');
  assert.equal(context.opening.name, 'Italian Game');
  assert.equal(context.opening.games, 10);
  assert.equal(context.opening.wins, 6);
  assert.equal(context.opening.draws, 2);
  assert.equal(context.opening.losses, 2);
  assert.equal(context.opening.scorePct, 70);
  assert.equal(context.headers.White, 'stone_bishop');
  assert.equal(context.title, 'stone_bishop vs patient_queen');
  assert.equal(context.ply, 6);
  assert.equal(context.orientation, 'b');

  // Empty context stays honest and never throws.
  const empty = normalizeExplainContext();
  assert.equal(empty.fen, '');
  assert.equal(empty.playedMove, '');
  assert.equal(empty.engineLine, '');
  assert.equal(empty.threat, '');
  assert.equal(empty.opening.name, 'Unknown opening');
  assert.equal(empty.ply, null);
  assert.equal(empty.orientation, 'w');
});

test('buildExplainContextRows covers all five required live-context fields', () => {
  const rows = buildExplainContextRows({
    fen: START_FEN,
    playedMove: '1. e4 (e2e4)',
    bestMove: 'e4',
    stockfishPv: ['e4', 'e5', 'Nf3'],
    engineDepth: 16,
    engineScore: '+0.28',
    threat: 'No immediate threat.',
    opening: 'Italian Game',
    openingStats: { games: 12, wins: 7, draws: 3, losses: 2 }
  });
  assert.deepEqual(rows.map((row) => row.key), ['position', 'move', 'engine', 'threat', 'opening']);
  const byKey = Object.fromEntries(rows.map((row) => [row.key, row]));
  assert.equal(byKey.position.value, START_FEN);
  assert.equal(byKey.move.value, '1. e4 (e2e4)');
  assert.match(byKey.move.helper, /Best move: e4/);
  assert.match(byKey.engine.value, /e4 e5 Nf3/);
  assert.match(byKey.engine.value, /Stockfish 19|depth 16/);
  assert.equal(byKey.threat.value, 'No immediate threat.');
  assert.equal(byKey.opening.value, 'Italian Game');
  assert.match(byKey.opening.helper, /12 games · 7W 3D 2L/);
  assert.match(byKey.opening.helper, /71%/);

  const fallbackRows = buildExplainContextRows({});
  assert.match(fallbackRows[0].value, /No position is available/);
  assert.match(fallbackRows[2].value, /No engine line has been calculated/);
  assert.match(fallbackRows[3].value, /No clear threat/);
  assert.match(fallbackRows[4].helper, /No saved results/);
});

test('buildExplainFollowUpPrompt includes position, played move, engine line, threat, and opening', () => {
  const prompt = buildExplainFollowUpPrompt({
    fen: MID_FEN,
    playedMove: { san: 'Bg5', uci: 'c1g5', moveNumber: 4 },
    bestMove: 'Be3',
    stockfishPv: ['Be3', 'd6'],
    engineDepth: 18,
    threat: 'Black can play Nxe4.',
    opening: 'Italian Game',
    openingStats: { games: 10, wins: 6, draws: 2, losses: 2 },
    headers: { White: 'stone_bishop', Black: 'patient_queen' }
  });
  assert.match(prompt, /stone_bishop vs patient_queen/);
  assert.match(prompt, /Opening: Italian Game \(10 games · 6W 2D 2L · 70% score\)/);
  assert.match(prompt, /Move played: 4\. Bg5 \(c1g5\)/);
  assert.match(prompt, /Best move: Be3/);
  assert.match(prompt, /Stockfish 19 line at depth 18: Be3 d6/);
  assert.match(prompt, /Opponent threat: Black can play Nxe4\./);
  assert.ok(prompt.includes(`Position (FEN): ${MID_FEN}.`));
  assert.doesNotMatch(prompt, /undefined|null|\[object/i);
});

test('buildAnalysisHandoff preserves FEN, PGN, ply, orientation, and opening', () => {
  const handoff = buildAnalysisHandoff({
    fen: MID_FEN,
    pgn: '[White "stone_bishop"]\n[Black "patient_queen"]\n\n1. e4 *',
    ply: 6,
    orientation: 'b',
    opening: 'Italian Game'
  }, { id: 'test-handoff' });
  assert.deepEqual(handoff, {
    id: 'test-handoff',
    orientation: 'b',
    source: 'explain-more',
    fen: MID_FEN,
    pgn: '[White "stone_bishop"]\n[Black "patient_queen"]\n\n1. e4 *',
    ply: 6,
    opening: 'Italian Game'
  });
  const minimal = buildAnalysisHandoff({ fen: START_FEN });
  assert.equal(minimal.fen, START_FEN);
  assert.equal(minimal.orientation, 'w');
  assert.match(minimal.id, /^explain-/);
  assert.equal(minimal.ply, undefined);
  assert.equal(minimal.opening, undefined);
  assert.equal(formatOpeningStats({ name: 'Only name' }), '');
});

test('ExplainMoreButton source enforces hidden-when-disabled, uses the shared Sheet, and has both actions', () => {
  const componentPath = fileURLToPath(new URL('../components/ui/ExplainMoreButton.jsx', import.meta.url));
  const source = readFileSync(componentPath, 'utf8');
  assert.match(source, /import \{ Badge, Button, Sheet \} from '\.\/Primitives\.jsx';/);
  assert.match(source, /isExplainMoreAvailable\(resolvedSettings, resolvedConfig\)/);
  assert.match(source, /if \(!available\) return null;/);
  assert.ok(source.indexOf('if (!available) return null;') < source.indexOf('<Sheet'), 'hidden guard runs before any dialog markup');
  assert.match(source, /data-testid="explain-more-ask-coach"/);
  assert.match(source, /data-testid="explain-more-open-analysis"/);
  assert.match(source, /Ask a follow-up in Coach/);
  assert.match(source, /Open in Analysis/);
  assert.match(source, /buildExplainContextRows/);
  assert.match(source, /buildExplainFollowUpPrompt/);
  assert.match(source, /buildAnalysisHandoff/);
  assert.match(source, /event\.key === 'Escape'/);
  assert.match(source, /triggerRef\.current\?\.focus/);
  // No visible upsell or disabled trigger when AI is off.
  assert.doesNotMatch(source, /Turn on AI|Enable AI|AI is off|Upgrade/i);
  // Copy purge: no engineering/internal terms in visible text or labels.
  const banned = /IndexedDB|localStorage|WASM|WebAssembly|hydrated|streamed|onboarding|intermission|coral threat|worker pool/i;
  assert.doesNotMatch(source, banned);
});

test('normalizeExplainContext and buildExplainFollowUpPrompt inject structured board, eval, motif, Syzygy, and hanging facts', () => {
  const hangingFen = '6k1/5ppp/8/2p5/3Q4/8/5PPP/4R1K1 w - - 0 1';
  const input = {
    record: {
      moveNumber: 18,
      color: 'w',
      san: 'Qd4',
      uci: 'd1d4',
      prevFen: hangingFen,
      clock: '0:42',
      themes: ['hangingPiece', 'backRankMate'],
      classification: {
        type: 'blunder',
        beforeCp: 520,
        afterCp: -210,
        winDrop: 31.5,
        bestMove: 'Re8#',
        syzygy: { wdlBefore: 'WIN', wdlAfter: 'LOSS' }
      },
      engineBefore: { depth: 18, pvSan: ['Re8#'] }
    },
    pgn: '[White "A"]\n[Black "B"]\n\n1. e4 e5 2. Nf3 Nc6 *'
  };
  const ctx = normalizeExplainContext(input);
  assert.equal(ctx.classification, 'blunder');
  assert.equal(ctx.evalBefore, 520);
  assert.equal(ctx.evalAfter, -210);
  assert.equal(ctx.winDrop, 31.5);
  assert.deepEqual(ctx.syzygy, { wdlBefore: 'WIN', wdlAfter: 'LOSS', uniquePreserving: false, reason: '' });
  assert.deepEqual(ctx.motifs, ['hangingPiece', 'backRankMate']);
  assert.equal(ctx.clock, '0:42');
  assert.ok(ctx.boardFacts.legalMoveCount > 0);
  assert.ok(ctx.boardFacts.hangingPieces.some((p) => p.square === 'd4' && p.piece === 'queen'));

  const prompt = buildExplainFollowUpPrompt(input);
  assert.match(prompt, /Eval: \+5\.20 -> -2\.10 \(winDrop 31\.5%\)/);
  assert.match(prompt, /Syzygy TB: WIN -> LOSS/);
  assert.match(prompt, /Motifs: hangingPiece, backRankMate/);
  assert.match(prompt, /Clock: 0:42/);
  assert.match(prompt, /Recent moves: e4 e5 Nf3 Nc6\./);
  assert.match(prompt, /Hanging\/threatened pieces:.*White queen@d4/);
  assert.match(prompt, /castling:/);
});
