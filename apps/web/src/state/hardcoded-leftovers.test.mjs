import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const SRC_ROOT = fileURLToPath(new URL('../', import.meta.url));

function listSourceFiles() {
  const found = [];
  (function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(css|js|jsx|mjs)$/.test(entry.name) && !/\.test\.(js|jsx|mjs)$/.test(entry.name)) {
        found.push(path.relative(SRC_ROOT, full).split(path.sep).join('/'));
      }
    }
  })(SRC_ROOT);
  return found;
}

function isCommentLine(line) {
  const trimmed = line.trim();
  return trimmed.startsWith('//')
    || trimmed.startsWith('/*')
    || trimmed.startsWith('*/')
    || trimmed.startsWith('*')
    || trimmed.startsWith('{/*')
    || trimmed.startsWith('<!--');
}

const SOURCE_FILES = listSourceFiles();

const RETIRED_TAILWIND_HEXES = [
  '22D3EE', '2563EB', '10B981', '22C55E', 'FACC15', 'F97316', 'FB7185', 'DC2626'
];
const DUPLICATED_CLASSIFICATION_HEXES = [
  'FF7570', '7EE3B0', 'CA3431', 'FF7769', 'E6912C', 'F7C631',
  '26C2A3', '5C8BB0', '81B64C', '96BC4B', '96AF8B', 'A88865', '64748B', '475569'
];
const BANNED_HEX = new RegExp('#(?:' + [...RETIRED_TAILWIND_HEXES, ...DUPLICATED_CLASSIFICATION_HEXES].join('|') + ')\\b', 'i');

// Files that are the canonical single source for color definitions and presets.
const HEX_ALLOWED_FILES = new Set([
  'styles/tokens.css',
  'state/semantic-colors.js',
  'ui-styles.css',
  'state/custom-theme.js',
  'state/ui-styles.js'
]);

test('hardcoded-leftovers guardrail scans the app source tree', () => {
  assert.ok(SOURCE_FILES.length > 100, 'expected to scan the web app source tree');
  assert.ok(SOURCE_FILES.includes('styles/tokens.css'));
  assert.ok(SOURCE_FILES.includes('state/semantic-colors.js'));
});

test('no --clr-* token definitions exist outside tokens.css', () => {
  const violations = [];
  const clrDef = /--clr-[a-z0-9-]+\s*:/;
  for (const file of SOURCE_FILES) {
    if (file === 'styles/tokens.css') continue;
    const lines = readFileSync(path.join(SRC_ROOT, file), 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      if (isCommentLine(line)) return;
      if (clrDef.test(line)) violations.push(file + ':' + (index + 1) + ' ' + line.trim());
    });
  }
  assert.deepEqual(violations, [], 'move all --clr-* definitions into styles/tokens.css');
});

test('no retired Tailwind or duplicated classification hex literals outside canonical color sources', () => {
  const violations = [];
  for (const file of SOURCE_FILES) {
    if (HEX_ALLOWED_FILES.has(file)) continue;
    const lines = readFileSync(path.join(SRC_ROOT, file), 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      if (isCommentLine(line)) return;
      if (!BANNED_HEX.test(line)) return;
      // The warm-study theme intentionally overrides the error color to coral.
      if (file === 'navigation.css' && /--occ-error\s*:\s*#FF7570/i.test(line)) return;
      violations.push(file + ':' + (index + 1) + ' ' + line.trim());
    });
  }
  assert.deepEqual(violations, [], 'use tokens.css variables or semantic-colors.js constants instead of raw hexes');
});

test('no duplicated 200-point peer bracket math remains', () => {
  const violations = [];
  const bracketMath = /Math\.floor\([^)]*\/\s*200\s*\)\s*\*\s*200/;
  const looseBracketMath = /\/\s*200\s*\)\s*\*\s*200/;
  for (const file of SOURCE_FILES) {
    const lines = readFileSync(path.join(SRC_ROOT, file), 'utf8').split(/\r?\n/);
    lines.forEach((line, index) => {
      if (isCommentLine(line)) return;
      if (bracketMath.test(line) || looseBracketMath.test(line)) {
        violations.push(file + ':' + (index + 1) + ' ' + line.trim());
      }
    });
  }
  assert.deepEqual(violations, [], 'use the shared peer-band lookup instead of inline 200-point bracket math');
});
