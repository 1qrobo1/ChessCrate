import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  START_FEN,
  CLASSIFIER_OPTIONS,
  buildLinePreview,
  normalizeEngineLines,
  classifyAnalysisMove,
  applyMoveToHistory,
  parseAnalysisInput,
  groupMovesIntoRows,
  summarizeClassifications
} from './analysis-board.js';

test('buildLinePreview translates UCI PV into sequential board FENs and SAN prefixes', () => {
  const steps = buildLinePreview(START_FEN, ['e2e4', 'e7e5', 'g1f3', 'b8c6']);
  assert.equal(steps.length, 4);
  assert.equal(steps[0].san, 'e4');
  assert.equal(steps[0].prefix, '1.');
  assert.equal(steps[1].san, 'e5');
  assert.equal(steps[1].prefix, '');
  assert.equal(steps[2].san, 'Nf3');
  assert.equal(steps[2].prefix, '2.');
  assert.equal(steps[3].san, 'Nc6');
  assert.notEqual(steps[3].fenAfter, START_FEN);

  // Starting from Black to move prefixes first step with "1..."
  const blackSteps = buildLinePreview(steps[0].fenAfter, ['c7c5', 'g1f3']);
  assert.equal(blackSteps[0].prefix, '1...');
  assert.equal(blackSteps[0].san, 'c5');
  assert.equal(blackSteps[1].prefix, '2.');
});

test('normalizeEngineLines extracts top 3 deduplicated lines with scores and preview steps', () => {
  const lines = normalizeEngineLines(START_FEN, {
    depth: 18,
    alternatives: [
      { rank: 1, rawCp: 32, bestMoveUci: 'e2e4', pv: ['e2e4', 'e7e5', 'g1f3'] },
      { rank: 2, rawCp: 24, bestMoveUci: 'd2d4', pv: ['d2d4', 'd7d5', 'c2c4'] },
      { rank: 3, rawCp: 18, bestMoveUci: 'g1f3', pv: ['g1f3', 'd7d5', 'd2d4'] },
      { rank: 4, rawCp: 10, bestMoveUci: 'c2c4', pv: ['c2c4', 'e7e5'] }
    ]
  }, 3);

  assert.equal(lines.length, 3);
  assert.deepEqual(lines.map((l) => l.rank), [1, 2, 3]);
  assert.deepEqual(lines.map((l) => l.bestMoveSan), ['e4', 'd4', 'Nf3']);
  assert.equal(lines[0].score, '+0.32');
  assert.equal(lines[0].steps.length, 3);
});

test('classifyAnalysisMove classifies played moves and reflects rating-adaptive Elo with only one active classifier', () => {
  assert.deepEqual(CLASSIFIER_OPTIONS.map((opt) => opt.value), ['chesscom']);
  const fenBefore = START_FEN;
  const fenAfter = 'rnbqkbnr/pppppppp/8/8/8/3P4/PPP1PPPP/RNBQKBNR b KQkq - 0 1';
  const moves = Array.from({ length: 22 }, (_, idx) => ({
    ply: idx + 1,
    moveNumber: Math.floor(idx / 2) + 1,
    color: idx % 2 === 0 ? 'w' : 'b',
    uci: 'd2d3',
    san: 'd3',
    from: 'd2',
    to: 'd3',
    captured: false,
    fenBefore,
    fenAfter
  }));

  const beforeEval = { rawCp: 0, bestMoveUci: 'e2e4', alternatives: [{ bestMoveUci: 'e2e4', rawCp: 0 }] };
  const afterEval = { rawCp: -65, bestMoveUci: 'd7d5', alternatives: [] };

  const beginner = classifyAnalysisMove({
    moves,
    moveIndex: 21,
    beforeEval,
    afterEval,
    profile: 'chesscom',
    playerElo: 600
  });
  const master = classifyAnalysisMove({
    moves,
    moveIndex: 21,
    beforeEval,
    afterEval,
    profile: 'chesscom',
    playerElo: 2400
  });

  // Move index 21 is Black; let's test index 20 (White) where -65 is a White drop.
  const whiteBeginner = classifyAnalysisMove({
    moves,
    moveIndex: 20,
    beforeEval,
    afterEval,
    profile: 'chesscom',
    playerElo: 600
  });
  const whiteMaster = classifyAnalysisMove({
    moves,
    moveIndex: 20,
    beforeEval,
    afterEval,
    profile: 'chesscom',
    playerElo: 2400
  });

  assert.equal(whiteBeginner.type, 'good');
  assert.equal(whiteMaster.type, 'inaccuracy');
  assert.equal(whiteBeginner.bestMoveSan, 'e4');
  assert.equal(whiteMaster.ratingPolicy?.tier, 'master');
  assert.ok(beginner && master);
});

test('applyMoveToHistory, parseAnalysisInput, groupMovesIntoRows, and summarizeClassifications work end-to-end', () => {
  const afterE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
  const step1 = applyMoveToHistory({
    moves: [],
    currentPly: -1,
    move: { from: 'e2', to: 'e4', san: 'e4', color: 'w' },
    fenBefore: START_FEN,
    fenAfter: afterE4
  });
  assert.equal(step1.moves.length, 1);
  assert.equal(step1.currentPly, 0);
  assert.equal(step1.entry.uci, 'e2e4');

  const pgnParsed = parseAnalysisInput('1. e4 e5 2. Nf3 Nc6 *');
  assert.equal(pgnParsed.ok, true);
  assert.equal(pgnParsed.moves.length, 4);
  assert.equal(groupMovesIntoRows(pgnParsed.moves).length, 2);

  const fenParsed = parseAnalysisInput('6k1/5ppp/8/8/8/3Q4/5PPP/4R1K1 w - - 0 24');
  assert.equal(fenParsed.ok, true);
  assert.equal(fenParsed.kind, 'fen');

  assert.equal(parseAnalysisInput('').ok, false);
  assert.equal(parseAnalysisInput('not a valid fen or pgn 12345').ok, false);

  const summary = summarizeClassifications([
    { classification: { type: 'best' } },
    { classification: { type: 'good' } },
    { classification: { type: 'good' } },
    { classification: null }
  ]);
  assert.equal(summary.classified, 3);
  assert.equal(summary.counts.good, 2);
  assert.equal(summary.counts.best, 1);
});

const ANALYSIS_WEB_SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readAnalysisSource = (relativePath) => readFileSync(path.join(ANALYSIS_WEB_SRC, relativePath), 'utf8');
function cssRule(css, selector, bodyPattern = null) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matches = [...css.matchAll(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`, 'g'))].map((match) => match[1]);
  assert.ok(matches.length > 0, `expected CSS rule for ${selector}`);
  if (!bodyPattern) return matches[0];
  const selected = matches.find((body) => bodyPattern.test(body));
  assert.ok(selected, `expected CSS rule for ${selector} matching ${bodyPattern}`);
  return selected;
}

test('analysis mobile workspace exposes Analysis / Classifier / Moves tabs with proper ARIA and default Analysis', () => {
  const jsx = readAnalysisSource('pages/analysis-board.jsx');
  assert.match(jsx, /MOBILE_ANALYSIS_TABS\s*=\s*\['analysis', 'classifier', 'moves'\]/);
  assert.match(jsx, /useState\('analysis'\)/, 'mobile defaults to the Analysis tab');
  assert.match(jsx, /role="tablist"/);
  assert.equal((jsx.match(/role="tab"/g) || []).length, 3, 'exactly three mobile tabs');
  assert.match(jsx, /id="ab-mobile-tab-analysis"/);
  assert.match(jsx, /id="ab-mobile-tab-classifier"/);
  assert.match(jsx, /id="ab-mobile-tab-moves"/);
  assert.match(jsx, /aria-controls="ab-mobile-panel-analysis"/);
  assert.match(jsx, /aria-controls="ab-mobile-panel-classifier"/);
  assert.match(jsx, /aria-controls="ab-mobile-panel-moves"/);
  assert.match(jsx, /aria-selected=\{mobileTab === 'analysis'\}/);
  assert.match(jsx, /aria-selected=\{mobileTab === 'classifier'\}/);
  assert.match(jsx, /aria-selected=\{mobileTab === 'moves'\}/);
  assert.match(jsx, /data-testid="ab-mobile-tab-analysis"[\s\S]*?<span className="ab-mobile-tab-label">Analysis<\/span>/);
  assert.match(jsx, /data-testid="ab-mobile-tab-classifier"[\s\S]*?<span className="ab-mobile-tab-label">Classifier<\/span>/);
  assert.match(jsx, /data-testid="ab-mobile-tab-moves"[\s\S]*?<span className="ab-mobile-tab-label">Moves<\/span>/);

  for (const panel of ['analysis', 'classifier', 'moves']) {
    assert.match(jsx, new RegExp(`id="ab-mobile-panel-${panel}" role="tabpanel" aria-labelledby="ab-mobile-tab-${panel}"`));
  }
  const order = [
    'id="ab-mobile-panel-analysis"',
    'data-testid="analysis-top-lines"',
    'id="ab-mobile-panel-classifier"',
    'data-testid="analysis-move-classifier"',
    'id="ab-mobile-panel-moves"',
    'data-testid="ab-move-list"'
  ].map((needle) => {
    const at = jsx.indexOf(needle);
    assert.ok(at >= 0, `missing ${needle}`);
    return at;
  });
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'each tab panel owns its expected content in order');
  assert.match(jsx, /title=\{pvTitle\}/, 'PV line exposes the full continuation via title');
  assert.match(jsx, /line\.steps\.map\(\(step\) =>/, 'PV title is built from every step');
});

test('analysis CSS keeps PV lines single-line ellipsized and switches mobile panels', () => {
  const css = readAnalysisSource('pages/analysis-board.css');
  const lineMoves = cssRule(css, '.ab-line-moves');
  assert.match(lineMoves, /white-space:\s*nowrap/);
  assert.match(lineMoves, /overflow:\s*hidden/);
  assert.match(lineMoves, /text-overflow:\s*ellipsis/);
  assert.match(lineMoves, /min-width:\s*0/);
  assert.match(lineMoves, /line-height:\s*28px/);
  assert.doesNotMatch(lineMoves, /flex-wrap:\s*wrap/);
  assert.match(cssRule(css, '.ab-line-moves', /line-height:\s*36px/), /line-height:\s*36px/, 'mobile PV line-height matches the 36px step controls');
  assert.match(cssRule(css, '.ab-line-row'), /min-width:\s*0/);
  assert.match(cssRule(css, '.ab-line-top'), /min-width:\s*0/);
  assert.match(cssRule(css, '.ab-pv-step'), /white-space:\s*nowrap/);
  assert.match(cssRule(css, '.ab-pv-step'), /text-overflow:\s*ellipsis/);
  assert.match(cssRule(css, '.ab-pv-step'), /min-width:\s*0/);
  assert.match(cssRule(css, '.ab-pv-step'), /vertical-align:\s*top/);
  assert.doesNotMatch(css, /\.ab-line-moves\s*\{[^}]*overflow-x:\s*auto/, 'mobile PV strip is not horizontally scrollable');

  assert.match(
    cssRule(css, '.ab-mobile-tabs', /grid-template-columns:/),
    /grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/
  );
  assert.match(cssRule(css, '.ab-mobile-tab-btn'), /min-height:\s*44px/);
  assert.match(css, /\.ab-panel\.ab-mobile-tab-analysis \.ab-panel-head\s*\{\s*display:\s*flex;/);
  assert.match(css, /\.ab-panel\.ab-mobile-tab-analysis \.ab-tabpanel-analysis[\s\S]*?display:\s*flex;/);
  assert.match(css, /\.ab-panel\.ab-mobile-tab-classifier \.ab-tabpanel-classifier[\s\S]*?display:\s*flex;/);
  assert.match(css, /\.ab-panel\.ab-mobile-tab-moves \.ab-tabpanel-moves[\s\S]*?display:\s*flex;/);
});
