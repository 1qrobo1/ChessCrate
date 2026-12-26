import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  SEMANTIC_THEMES,
  SEMANTIC_TIERS,
  SEMANTIC_PARTS,
  SEMANTIC_ALIASES,
  SEMANTIC_PALETTES,
  SEMANTIC_SURFACES,
  canonicalTier,
  semanticColor,
  semanticCssVar,
  contrastRatio
} from './semantic-colors.js';

const here = dirname(fileURLToPath(import.meta.url));
const tokensPath = join(here, '..', 'styles', 'tokens.css');
const tokensCss = readFileSync(tokensPath, 'utf8');

/** Extract literal `--semantic-<tier>-<part>: <value>;` declarations from a CSS block. */
function extractTierTokens(block) {
  const out = {};
  const re = /--semantic-([a-z-]+)-(bg|fg|text|surface|border)\s*:\s*([^;]+);/g;
  let m;
  while ((m = re.exec(block))) {
    if (!SEMANTIC_TIERS.includes(m[1])) continue;
    out[`${m[1]}-${m[2]}`] = m[3].trim();
  }
  return out;
}

function blocks() {
  const forestStart = tokensCss.indexOf(':root[data-theme="forest-club"]');
  const frutigerStart = tokensCss.indexOf(':root[data-theme="frutiger-aero"]');
  assert.ok(forestStart > 0, 'forest-club token block exists');
  assert.ok(frutigerStart > forestStart, 'frutiger-aero token block exists');
  const defaultBlock = tokensCss.slice(tokensCss.indexOf('Semantic Color-to-Meaning Palette'), forestStart);
  const forestBlock = tokensCss.slice(forestStart, frutigerStart);
  const frutigerBlock = tokensCss.slice(frutigerStart);
  return {
    'forest-club': { defaultBlock, override: extractTierTokens(forestBlock) },
    'frutiger-aero': { override: extractTierTokens(frutigerBlock), raw: frutigerBlock }
  };
}

const norm = (v) => String(v).replace(/\s+/g, '').toLowerCase();

test('semantic tiers and parts are complete for every theme', () => {
  assert.deepEqual([...SEMANTIC_THEMES].sort(), ['forest-club', 'frutiger-aero']);
  assert.equal(SEMANTIC_TIERS.length, 11);
  assert.deepEqual([...SEMANTIC_PARTS].sort(), ['bg', 'border', 'fg', 'surface', 'text']);
  for (const theme of SEMANTIC_THEMES) {
    for (const tier of SEMANTIC_TIERS) {
      const entry = SEMANTIC_PALETTES[theme][tier];
      assert.ok(entry, `${theme} has tier ${tier}`);
      for (const part of SEMANTIC_PARTS) {
        assert.ok(entry[part], `${theme}.${tier}.${part} is defined`);
      }
    }
  }
});

test('JS palette mirrors tokens.css default + forest-club override blocks', () => {
  const { 'forest-club': forest } = blocks();
  const defaults = extractTierTokens(forest.defaultBlock);
  assert.equal(Object.keys(defaults).length, SEMANTIC_TIERS.length * SEMANTIC_PARTS.length, 'default block declares all tier tokens');
  assert.equal(Object.keys(forest.override).length, SEMANTIC_TIERS.length * SEMANTIC_PARTS.length, 'forest override declares all tier tokens');
  for (const tier of SEMANTIC_TIERS) {
    for (const part of SEMANTIC_PARTS) {
      const js = SEMANTIC_PALETTES['forest-club'][tier][part];
      const key = `${tier}-${part}`;
      assert.equal(norm(defaults[key]), norm(js), `:root ${key} matches JS`);
      assert.equal(norm(forest.override[key]), norm(js), `forest-club ${key} matches JS`);
    }
  }
});

test('JS palette mirrors tokens.css frutiger-aero override block', () => {
  const { 'frutiger-aero': frutiger } = blocks();
  assert.equal(Object.keys(frutiger.override).length, SEMANTIC_TIERS.length * SEMANTIC_PARTS.length, 'frutiger override declares all tier tokens');
  for (const tier of SEMANTIC_TIERS) {
    for (const part of SEMANTIC_PARTS) {
      const key = `${tier}-${part}`;
      assert.equal(norm(frutiger.override[key]), norm(SEMANTIC_PALETTES['frutiger-aero'][tier][part]), `frutiger-aero ${key} matches JS`);
    }
  }
});

test('badge fills and inks pass WCAG AA (>=4.5:1) in both themes', () => {
  for (const theme of SEMANTIC_THEMES) {
    for (const tier of SEMANTIC_TIERS) {
      const { bg, fg } = SEMANTIC_PALETTES[theme][tier];
      const ratio = contrastRatio(bg, fg);
      assert.ok(ratio >= 4.5, `${theme}.${tier} bg/fg contrast ${ratio.toFixed(2)} must be >= 4.5`);
    }
  }
});

test('semantic text tokens pass WCAG AA (>=4.5:1) on card/tile surfaces in both themes', () => {
  for (const theme of SEMANTIC_THEMES) {
    for (const tier of SEMANTIC_TIERS) {
      const { text } = SEMANTIC_PALETTES[theme][tier];
      for (const surface of SEMANTIC_SURFACES[theme]) {
        const ratio = contrastRatio(text, surface);
        assert.ok(ratio >= 4.5, `${theme}.${tier} text ${text} on ${surface} contrast ${ratio.toFixed(2)} must be >= 4.5`);
      }
    }
  }
});

test('forest-club semantic fills pass WCAG non-text contrast (>=3:1) against dark card surfaces', () => {
  for (const tier of SEMANTIC_TIERS) {
    const { bg } = SEMANTIC_PALETTES['forest-club'][tier];
    for (const surface of SEMANTIC_SURFACES['forest-club']) {
      const ratio = contrastRatio(bg, surface);
      assert.ok(ratio >= 3, `forest-club.${tier} fill ${bg} on ${surface} contrast ${ratio.toFixed(2)} must be >= 3`);
    }
  }
});

test('move classification fills equal the 5f5e8f5 original hexes verbatim in both themes', () => {
  // Restored values from 5f5e8f5 (apps/web/src/styles/tokens.css --clr-*).
  // These move classification hexes are the design source of truth and must
  // not be darkened/desaturated to satisfy surface-contrast heuristics:
  // frutiger-aero keeps the same badge fills as forest-club; only the derived
  // -text/-surface/-border shades differ per theme.
  const restored = {
    brilliant: { bg: '#26C2A3', fg: '#000000' },
    great: { bg: '#5C8BB0', fg: '#000000' },
    best: { bg: '#81B64C', fg: '#000000' },
    excellent: { bg: '#96BC4B', fg: '#000000' },
    good: { bg: '#96AF8B', fg: '#000000' },
    book: { bg: '#A88865', fg: '#000000' },
    inaccuracy: { bg: '#F7C631', fg: '#000000' },
    mistake: { bg: '#E6912C', fg: '#000000' },
    miss: { bg: '#FF7769', fg: '#000000' },
    blunder: { bg: '#CA3431', fg: '#FFFFFF' }
  };
  // forced keeps the existing HEAD (753da4f) neutral grey per theme.
  const expectedFor = (theme, tier) => {
    if (tier !== 'forced') return restored[tier];
    return theme === 'forest-club'
      ? { bg: '#94A3B8', fg: '#0F172A' }
      : { bg: '#64748B', fg: '#FFFFFF' };
  };
  for (const theme of SEMANTIC_THEMES) {
    for (const tier of SEMANTIC_TIERS) {
      const expected = expectedFor(theme, tier);
      assert.equal(SEMANTIC_PALETTES[theme][tier].bg, expected.bg, `${theme}.${tier} bg must match 5f5e8f5 original`);
      assert.equal(SEMANTIC_PALETTES[theme][tier].fg, expected.fg, `${theme}.${tier} fg ink`);
    }
  }
  const { 'forest-club': forest, 'frutiger-aero': frutiger } = blocks();
  const defaults = extractTierTokens(forest.defaultBlock);
  for (const tier of SEMANTIC_TIERS) {
    const expected = expectedFor('forest-club', tier);
    assert.equal(norm(defaults[`${tier}-bg`]), norm(expected.bg), `tokens.css :root ${tier}-bg matches original`);
    assert.equal(norm(defaults[`${tier}-fg`]), norm(expected.fg), `tokens.css :root ${tier}-fg ink`);
    assert.equal(norm(forest.override[`${tier}-bg`]), norm(expected.bg), `tokens.css forest-club ${tier}-bg matches original`);
    assert.equal(norm(forest.override[`${tier}-fg`]), norm(expected.fg), `tokens.css forest-club ${tier}-fg ink`);
    const frutigerExpected = expectedFor('frutiger-aero', tier);
    assert.equal(norm(frutiger.override[`${tier}-bg`]), norm(frutigerExpected.bg), `tokens.css frutiger ${tier}-bg matches original`);
    assert.equal(norm(frutiger.override[`${tier}-fg`]), norm(frutigerExpected.fg), `tokens.css frutiger ${tier}-fg ink`);
  }
  // Never revert to the old Tailwind move-classification palette.
  const oldTailwind = [
    '#22d3ee', '#2563eb', '#10b981', '#22c55e', '#8fbf6a', '#b08968',
    '#facc15', '#f97316', '#fb7185', '#dc2626', '#042f2e', '#022c22',
    '#052e16', '#10210a', '#1f1208', '#1a1400', '#1f0e00', '#2a0606'
  ];
  const paletteSource = readFileSync(join(here, 'semantic-colors.js'), 'utf8').toLowerCase();
  for (const hex of oldTailwind) {
    assert.ok(!tokensCss.toLowerCase().includes(hex), `tokens.css must not contain old Tailwind hex ${hex}`);
    assert.ok(!paletteSource.includes(hex), `semantic-colors.js must not contain old Tailwind hex ${hex}`);
  }
  // -text is a derived shade and -surface/-border are tinted from the restored
  // base RGB for every tier.
  const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  for (const theme of SEMANTIC_THEMES) {
    for (const tier of SEMANTIC_TIERS) {
      if (tier === 'forced') continue;
      const { bg, text, surface, border } = SEMANTIC_PALETTES[theme][tier];
      const [r, g, b] = rgbOf(bg);
      assert.notEqual(norm(text), norm(bg), `${theme}.${tier} text is a derived shade`);
      const prefix = `rgba(${r}, ${g}, ${b},`;
      assert.ok(surface.startsWith(prefix), `${theme}.${tier} surface tints from restored base rgb`);
      assert.ok(border.startsWith(prefix), `${theme}.${tier} border tints from restored base rgb`);
    }
  }
});

test('semantic bg fills are distinct across tiers and required meaning mapping holds', () => {
  for (const theme of SEMANTIC_THEMES) {
    const bgs = SEMANTIC_TIERS.map((tier) => SEMANTIC_PALETTES[theme][tier].bg);
    assert.equal(new Set(bgs).size, bgs.length, `${theme} tiers use distinct fills`);
  }
  // Restored 5f5e8f5 move-classification fills: brilliant=teal, great=steel blue,
  // best=leaf green, excellent=yellow-green, good=sage, book=tan,
  // inaccuracy=gold, mistake=amber, miss=salmon, blunder=brick red.
  const c = (tier) => SEMANTIC_PALETTES['forest-club'][tier];
  assert.equal(c('brilliant').bg, '#26C2A3');
  assert.equal(c('great').bg, '#5C8BB0');
  assert.equal(c('best').bg, '#81B64C');
  assert.equal(c('excellent').bg, '#96BC4B');
  assert.equal(c('good').bg, '#96AF8B');
  assert.equal(c('book').bg, '#A88865');
  assert.equal(c('inaccuracy').bg, '#F7C631');
  assert.equal(c('mistake').bg, '#E6912C');
  assert.equal(c('miss').bg, '#FF7769');
  assert.equal(c('blunder').bg, '#CA3431');
  assert.equal(c('forced').bg, '#94A3B8');
  // Both themes share the restored move fills and inks.
  for (const tier of SEMANTIC_TIERS.slice(0, 10)) {
    assert.equal(SEMANTIC_PALETTES['frutiger-aero'][tier].bg, c(tier).bg, `frutiger-aero.${tier} shares restored fill`);
    assert.equal(SEMANTIC_PALETTES['frutiger-aero'][tier].fg, c(tier).fg, `frutiger-aero.${tier} shares restored ink`);
  }
});

test('aliases resolve to the documented canonical tiers', () => {
  assert.equal(SEMANTIC_ALIASES.positive, 'best');
  assert.equal(SEMANTIC_ALIASES.strong, 'best');
  assert.equal(SEMANTIC_ALIASES.elite, 'great');
  assert.equal(SEMANTIC_ALIASES.caution, 'inaccuracy');
  assert.equal(SEMANTIC_ALIASES.warning, 'mistake');
  assert.equal(SEMANTIC_ALIASES.mixed, 'mistake');
  assert.equal(SEMANTIC_ALIASES.danger, 'blunder');
  assert.equal(SEMANTIC_ALIASES.weakness, 'blunder');
  assert.equal(SEMANTIC_ALIASES.bad, 'blunder');
  assert.equal(SEMANTIC_ALIASES.rough, 'blunder');
  assert.equal(SEMANTIC_ALIASES.neutral, 'forced');
  assert.equal(canonicalTier('only-move'), 'excellent');
  assert.equal(canonicalTier('only-legal-move'), 'forced');
  assert.equal(canonicalTier('forced'), 'forced');
  assert.equal(canonicalTier('great'), 'great');
  assert.equal(canonicalTier('strong'), 'best');
  assert.equal(canonicalTier('rough'), 'blunder');
  assert.equal(canonicalTier('neutral'), 'forced');
  for (const [alias, target] of Object.entries(SEMANTIC_ALIASES)) {
    assert.equal(canonicalTier(alias), target, `${alias} -> ${target}`);
  }
  assert.equal(semanticColor('positive', 'forest-club', 'bg'), SEMANTIC_PALETTES['forest-club'].best.bg);
  assert.equal(semanticColor('danger', 'frutiger-aero', 'text'), SEMANTIC_PALETTES['frutiger-aero'].blunder.text);
  assert.equal(semanticColor('only-move', 'forest-club', 'bg'), SEMANTIC_PALETTES['forest-club'].excellent.bg);
  assert.equal(semanticColor('not-a-tier', 'forest-club', 'bg'), '');
  assert.equal(semanticCssVar('only-move'), 'var(--semantic-excellent-text)');
  assert.equal(semanticCssVar('weakness', 'border'), 'var(--semantic-blunder-border)');
});

test('tokens.css declares every status alias and --clr-* bridge in all three blocks', () => {
  const requiredAliases = ['positive', 'strong', 'elite', 'caution', 'warning', 'mixed', 'danger', 'weakness', 'bad', 'rough', 'neutral'];
  const requiredParts = ['', '-bg', '-fg', '-surface', '-border'];
  const requiredClr = SEMANTIC_TIERS.map((tier) => `--clr-${tier}: var(--semantic-${tier}-bg);`);
  const blocksToCheck = [
    tokensCss.slice(0, tokensCss.indexOf(':root[data-theme="forest-club"]')),
    tokensCss.slice(tokensCss.indexOf(':root[data-theme="forest-club"]'), tokensCss.indexOf(':root[data-theme="frutiger-aero"]')),
    tokensCss.slice(tokensCss.indexOf(':root[data-theme="frutiger-aero"]'))
  ];
  for (const block of blocksToCheck) {
    for (const alias of requiredAliases) {
      for (const part of requiredParts) {
        assert.ok(block.includes(`--semantic-${alias}${part}:`), `alias --semantic-${alias}${part} declared`);
      }
    }
    for (const clr of requiredClr) {
      assert.ok(block.includes(clr), `bridge ${clr} declared`);
    }
    // Each alias stays wired to its canonical tier (or parent alias).
    const direct = { positive: 'best', strong: 'best', elite: 'great', caution: 'inaccuracy', warning: 'mistake', danger: 'blunder', neutral: 'forced' };
    const viaAlias = { mixed: 'warning', weakness: 'danger', bad: 'danger', rough: 'danger' };
    for (const [alias, target] of Object.entries(direct)) {
      for (const part of requiredParts) {
        const suffix = part || '-text';
        assert.ok(block.includes(`--semantic-${alias}${part}: var(--semantic-${target}${suffix});`), `alias ${alias}${part} -> ${target}${suffix}`);
      }
    }
    for (const [alias, target] of Object.entries(viaAlias)) {
      for (const part of requiredParts) {
        assert.ok(block.includes(`--semantic-${alias}${part}: var(--semantic-${target}${part});`), `alias ${alias}${part} -> ${target}${part}`);
      }
    }
  }
});
