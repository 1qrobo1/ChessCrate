import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_SRC = path.resolve(__dirname, '..');
const UI_DIRS = [
  path.join(WEB_SRC, 'pages'),
  path.join(WEB_SRC, 'components')
];

function collectSourceFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(jsx|tsx|js|ts)$/.test(entry.name) && !/\.test\./.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

function rel(filePath) {
  return path.relative(path.resolve(WEB_SRC, '../..'), filePath).replace(/\\/g, '/');
}

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

test('guardrail: no React page or component imports or calls synchronous buildTacticsReport or detectMoveMotifs', () => {
  const violations = [];
  for (const dir of UI_DIRS) {
    for (const file of collectSourceFiles(dir)) {
      const code = stripComments(fs.readFileSync(file, 'utf8'));
      const lines = code.split('\n');
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        // Allow buildTacticsReportAsync; block synchronous buildTacticsReport(
        if (/\bbuildTacticsReport\s*\(/.test(line)) {
          violations.push(`${rel(file)}:${i + 1} calls synchronous buildTacticsReport()`);
        }
        if (/import\s*\{[^}]*\bbuildTacticsReport\b(?!Async)[^}]*\}/.test(line)) {
          violations.push(`${rel(file)}:${i + 1} imports synchronous buildTacticsReport`);
        }
        if (/\bbuildBlundersReport\s*\(/.test(line)) {
          violations.push(`${rel(file)}:${i + 1} calls synchronous buildBlundersReport()`);
        }
        if (/import\s*\{[^}]*\bbuildBlundersReport\b(?!Async)[^}]*\}/.test(line)) {
          violations.push(`${rel(file)}:${i + 1} imports synchronous buildBlundersReport`);
        }
        if (/\bdetectMoveMotifs\s*\(/.test(line)) {
          violations.push(`${rel(file)}:${i + 1} calls detectMoveMotifs() directly in UI`);
        }
        if (/import\s*\{[^}]*\bdetectMoveMotifs\b[^}]*\}/.test(line)) {
          violations.push(`${rel(file)}:${i + 1} imports detectMoveMotifs directly in UI`);
        }
      }
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Synchronous heavy motif/tactics calls are forbidden in UI render paths:\n${violations.join('\n')}`
  );
});

test('guardrail: FilterBar segments always use id: instead of value:', () => {
  const violations = [];
  for (const dir of UI_DIRS) {
    for (const file of collectSourceFiles(dir)) {
      const code = stripComments(fs.readFileSync(file, 'utf8'));
      // Find each <FilterBar ... /> tag block
      const tagRegex = /<FilterBar\b[\s\S]*?\/>/g;
      let match;
      while ((match = tagRegex.exec(code)) !== null) {
        const block = match[0];
        const segmentsMatch = block.match(/segments\s*=\s*\{([\s\S]*?)\}/);
        if (!segmentsMatch) continue;
        const segmentsExpr = segmentsMatch[1];
        // Flag object literals inside segments={...} that define value: without id:
        if (/\{\s*value\s*:/.test(segmentsExpr) || /,\s*value\s*:/.test(segmentsExpr)) {
          if (!/\bid\s*:/.test(segmentsExpr)) {
            const lineNum = code.slice(0, match.index).split('\n').length;
            violations.push(`${rel(file)}:${lineNum} passes value: instead of id: in <FilterBar segments={...}>`);
          }
        }
      }
    }
  }
  assert.deepEqual(
    violations,
    [],
    `<FilterBar> segments must use { id, label } (not value:):\n${violations.join('\n')}`
  );
});

test('guardrail: no unguarded placeholder strings (Lorem ipsum, TBD, PLACEHOLDER, TODO:) in UI files', () => {
  const violations = [];
  const forbidden = [
    { name: 'Lorem ipsum', regex: /\blorem ipsum\b/i },
    { name: 'TBD', regex: /\bTBD\b/ },
    { name: 'PLACEHOLDER', regex: /\bPLACEHOLDER\b/ },
    { name: 'TODO:', regex: /\bTODO:/ }
  ];
  for (const dir of UI_DIRS) {
    for (const file of collectSourceFiles(dir)) {
      const raw = fs.readFileSync(file, 'utf8');
      const code = stripComments(raw);
      const lines = code.split('\n');
      for (let i = 0; i < lines.length; i += 1) {
        const line = lines[i];
        // Ignore legitimate HTML/JSX input placeholder="..." attributes
        const scrubbed = line.replace(/\bplaceholder\s*=\s*(?:"[^"]*"|'[^']*'|\{[^}]*\})/gi, '');
        for (const rule of forbidden) {
          if (rule.regex.test(scrubbed)) {
            violations.push(`${rel(file)}:${i + 1} contains forbidden "${rule.name}"`);
          }
        }
      }
    }
  }
  assert.deepEqual(
    violations,
    [],
    `Forbidden placeholder markers found in UI source:\n${violations.join('\n')}`
  );
});
