import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import { UI_STYLES } from '../src/state/ui-styles.js';
import {
  DEFAULT_CUSTOM_THEME,
  buildCustomThemeCssVars,
  customThemeFromStylePreset,
  normalizeCustomTheme
} from '../src/state/custom-theme.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.resolve(HERE, '../src');

const CANONICAL_SHADCN_VARS = [
  '--background',
  '--foreground',
  '--card',
  '--card-foreground',
  '--popover',
  '--popover-foreground',
  '--primary',
  '--primary-foreground',
  '--secondary',
  '--secondary-foreground',
  '--muted',
  '--muted-foreground',
  '--accent',
  '--accent-foreground',
  '--destructive',
  '--destructive-foreground',
  '--border',
  '--input',
  '--ring',
  '--radius',
  '--radius-sm',
  '--radius-md',
  '--radius-lg',
  '--radius-board',
  '--radius-pill'
];

const REQUIRED_OCC_ALIASES = {
  '--occ-bg': '--background',
  '--occ-tile': '--card',
  '--occ-tile-2': '--secondary',
  '--occ-line': '--border',
  '--occ-line-strong': '--input',
  '--occ-text': '--foreground',
  '--occ-muted': '--muted-foreground',
  '--occ-mint': '--primary',
  '--occ-mint-ink': '--primary-foreground',
  '--occ-error': '--destructive'
};

const PRESET_IDS = [...UI_STYLES.filter((style) => !style.isCustom).map((style) => style.id), 'warm-study'];

function extractStyleBlock(css, styleId) {
  const marker = `html[data-ui-style="${styleId}"]`;
  const start = css.indexOf(marker);
  if (start < 0) return null;
  let depth = 0;
  for (let i = start; i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(start, i + 1);
    }
  }
  return null;
}

function parseCustomProperties(block) {
  const out = new Map();
  for (const match of block.matchAll(/(--[a-z0-9-]+)\s*:\s*([^;{}]+);/gi)) {
    out.set(match[1], match[2].trim());
  }
  return out;
}

test('tokens.css defines the canonical shadcn variables with Obsidian Default values and --occ-* aliases', () => {
  const tokens = fs.readFileSync(path.join(SRC_DIR, 'styles/tokens.css'), 'utf8');
  const rootMatch = tokens.match(/:root\s*\{/);
  assert.ok(rootMatch, 'tokens.css must declare a :root block');
  const start = rootMatch.index;
  let depth = 0;
  let end = -1;
  for (let i = start; i < tokens.length; i += 1) {
    if (tokens[i] === '{') depth += 1;
    else if (tokens[i] === '}') {
      depth -= 1;
      if (depth === 0) { end = i + 1; break; }
    }
  }
  const vars = parseCustomProperties(tokens.slice(start, end));

  for (const name of CANONICAL_SHADCN_VARS) {
    assert.ok(vars.get(name), `tokens.css :root is missing ${name}`);
  }

  assert.equal(vars.get('--background'), '#090A0B');
  assert.equal(vars.get('--primary'), '#7EE3B0');
  assert.equal(vars.get('--primary-foreground'), '#090A0B');
  assert.equal(vars.get('--destructive'), '#FF7570');
  assert.equal(vars.get('--radius'), '12px');
  assert.equal(vars.get('--radius-sm'), 'calc(var(--radius) - 4px)');
  assert.equal(vars.get('--radius-md'), 'calc(var(--radius) - 2px)');
  assert.equal(vars.get('--radius-lg'), 'var(--radius)');
  assert.equal(vars.get('--radius-board'), '10px');
  assert.equal(vars.get('--radius-pill'), '9999px');

  // Legacy aliases remain wired to the canonical shadcn variables.
  assert.equal(vars.get('--occ-bg'), 'var(--background)');
  assert.equal(vars.get('--occ-surface'), 'var(--card)');
  assert.equal(vars.get('--occ-surface-2'), 'var(--secondary)');
  assert.equal(vars.get('--occ-line'), 'var(--border)');
  assert.equal(vars.get('--occ-line-strong'), 'var(--input)');
  assert.equal(vars.get('--occ-text'), 'var(--foreground)');
  assert.equal(vars.get('--occ-muted'), 'var(--muted-foreground)');
  assert.equal(vars.get('--occ-accent'), 'var(--primary)');
  assert.equal(vars.get('--occ-accent-ink'), 'var(--primary-foreground)');
  assert.equal(vars.get('--occ-danger'), 'var(--destructive)');
});

test('every Style Studio preset theme sets all canonical shadcn variables and --occ-* aliases', () => {
  const css = fs.readFileSync(path.join(SRC_DIR, 'ui-styles.css'), 'utf8');

  for (const styleId of PRESET_IDS) {
    const block = extractStyleBlock(css, styleId);
    assert.ok(block, `ui-styles.css is missing a block for theme "${styleId}"`);
    const vars = parseCustomProperties(block);

    for (const name of CANONICAL_SHADCN_VARS) {
      const value = vars.get(name);
      assert.ok(value, `Theme "${styleId}" is missing canonical variable ${name}`);
      assert.doesNotMatch(value, /^inherit$|^initial$|^unset$/i, `Theme "${styleId}" leaves ${name} unset`);
    }

    for (const [alias, canonical] of Object.entries(REQUIRED_OCC_ALIASES)) {
      assert.equal(
        vars.get(alias),
        `var(${canonical})`,
        `Theme "${styleId}" should alias ${alias} to var(${canonical})`
      );
    }
  }

  // Obsidian Default must match the canonical token contract.
  const obsidian = parseCustomProperties(extractStyleBlock(css, 'forest-club'));
  assert.equal(obsidian.get('--background'), '#090A0B');
  assert.equal(obsidian.get('--primary'), '#7EE3B0');
  assert.equal(obsidian.get('--primary-foreground'), '#090A0B');
  assert.equal(obsidian.get('--destructive'), '#FF7570');
  assert.equal(obsidian.get('--radius'), '12px');
  assert.equal(obsidian.get('--radius-board'), '10px');
  assert.equal(obsidian.get('--radius-pill'), '9999px');

  // Frutiger Aero Light is a light theme with its own canonical palette.
  const aero = parseCustomProperties(extractStyleBlock(css, 'frutiger-aero'));
  assert.match(aero.get('--background'), /^#(F|E|D)[0-9A-F]{5}$/i, 'Frutiger Aero Light should keep a light background');
  assert.notEqual(aero.get('--foreground'), '#FFFFFF', 'Frutiger Aero Light needs dark ink');
});

test('custom theme builder emits the full canonical shadcn contract for default, light, square, and preset seeds', () => {
  const seeds = [
    DEFAULT_CUSTOM_THEME,
    normalizeCustomTheme({ ...DEFAULT_CUSTOM_THEME, tone: 'light', bg: '#F7F4EC', text: '#1C1917' }),
    normalizeCustomTheme({ ...DEFAULT_CUSTOM_THEME, radius: 0 }),
    ...UI_STYLES.filter((style) => !style.isCustom).map((style) => customThemeFromStylePreset(style))
  ];

  for (const theme of seeds) {
    const vars = buildCustomThemeCssVars(theme);
    for (const name of CANONICAL_SHADCN_VARS) {
      assert.equal(typeof vars[name], 'string', `Custom theme "${theme.name}" is missing ${name}`);
      assert.ok(vars[name].length > 0, `Custom theme "${theme.name}" has an empty ${name}`);
    }
    assert.equal(vars['--radius-board'], '10px');
    assert.equal(vars['--radius-pill'], '9999px');
    assert.equal(vars['--radius'], `${theme.radius}px`);
    assert.equal(vars['--radius-lg'], `${theme.radius}px`);
    // The compatibility aliases continue to resolve through the shadcn layer.
    assert.equal(vars['--occ-bg'], vars['--background']);
    assert.equal(vars['--occ-tile'], vars['--card']);
    assert.equal(vars['--occ-mint'], vars['--primary']);
  }
});
