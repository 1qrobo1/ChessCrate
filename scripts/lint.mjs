#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const esbuild = require('esbuild');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TARGET_DIRS = ['apps', 'packages', 'scripts'];
const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', '.git', 'data', 'public', 'assets']);
const EXT_LOADERS = new Map([
  ['.js', 'js'],
  ['.mjs', 'js'],
  ['.cjs', 'js'],
  ['.jsx', 'jsx'],
  ['.ts', 'ts'],
  ['.tsx', 'tsx']
]);

function collectFiles(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (EXT_LOADERS.has(ext)) out.push(full);
    }
  }
}

const files = [];
for (const dir of TARGET_DIRS) {
  collectFiles(path.join(ROOT, dir), files);
}

let errors = 0;
for (const file of files) {
  const ext = path.extname(file).toLowerCase();
  const loader = EXT_LOADERS.get(ext);
  const source = fs.readFileSync(file, 'utf8');
  try {
    esbuild.transformSync(source, {
      loader,
      sourcefile: path.relative(ROOT, file),
      jsx: 'automatic'
    });
  } catch (err) {
    errors += 1;
    console.error(`LINT ERROR: ${path.relative(ROOT, file)}\n${err.message}`);
  }
}

if (errors > 0) {
  console.error(`\nLint failed: ${errors} file(s) had syntax errors across ${files.length} checked files.`);
  process.exit(1);
}
console.log(`Lint passed: ${files.length} files checked with 0 syntax errors.`);
