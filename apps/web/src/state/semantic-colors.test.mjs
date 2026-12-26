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

test('semantic bg fills are distinct across tiers and required meaning mapping holds', () => {
  for (const theme of SEMANTIC_THEMES) {
    const bgs = SEMANTIC_TIERS.map((tier) => SEMANTIC_PALETTES[theme][tier].bg);
    assert.equal(new Set(bgs).size, bgs.length, `${theme} tiers use distinct fills`);
  }
  // Brilliant=cyan/teal, great=royal blue, best=emerald, excellent=fresh green,
  // good=sage, book=tan, inaccuracy=yellow/gold, mistake=orange, miss=coral, blunder=red.
  const c = (tier) => SEMANTIC_PALETTES['forest-club'][tier];
  assert.equal(c('brilliant').bg, '#22D3EE');
  assert.equal(c('great').bg, '#2563EB');
  assert.equal(c('best').bg, '#10B981');
  assert.equal(c('excellent').bg, '#22C55E');
  assert.equal(c('good').bg, '#8FBF6A');
  assert.equal(c('book').bg, '#B08968');
  assert.equal(c('inaccuracy').bg, '#FACC15');
  assert.equal(c('mistake').bg, '#F97316');
  assert.equal(c('miss').bg, '#FB7185');
  assert.equal(c('blunder').bg, '#DC2626');
  assert.equal(c('forced').bg, '#94A3B8');
});

test('aliases resolve to the documented canonical tiers', () => {
  assert.equal(SEMANTIC_ALIASES.positive, 'best');
  assert.equal(SEMANTIC_ALIASES.elite, 'great');
  assert.equal(SEMANTIC_ALIASES.caution, 'inaccuracy');
  assert.equal(SEMANTIC_ALIASES.warning, 'mistake');
  assert.equal(SEMANTIC_ALIASES.mixed, 'mistake');
  assert.equal(SEMANTIC_ALIASES.danger, 'blunder');
  assert.equal(SEMANTIC_ALIASES.weakness, 'blunder');
  assert.equal(SEMANTIC_ALIASES.bad, 'blunder');
  assert.equal(canonicalTier('only-move'), 'excellent');
  assert.equal(canonicalTier('only-legal-move'), 'forced');
  assert.equal(canonicalTier('forced'), 'forced');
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
  const requiredAliases = ['positive', 'elite', 'caution', 'warning', 'mixed', 'danger', 'weakness', 'bad'];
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
  }
});
