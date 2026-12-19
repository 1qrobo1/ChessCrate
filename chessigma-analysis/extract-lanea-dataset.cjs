#!/usr/bin/env node
'use strict';

// Lane A dataset sanitizer.
//
// The authorized private dataset (C:\Base\private-fixtures\brilliant\dataset.json)
// must only ever be read for the two fields the depth-22 experiment uses: `pgn`
// and `ply`. This script performs that single read, writes a reduced copy into
// the project (chessigma-analysis/dataset.json) so every later run works from the
// sanitized file, and prints counts only -- never game text, headers, comments,
// usernames or FENs.
//
// Usage:
//   PRIVATE_DATASET=<authorized path> node chessigma-analysis/extract-lanea-dataset.cjs

const fs = require('node:fs');
const path = require('node:path');

const source = process.env.PRIVATE_DATASET;
if (!source) {
  console.error('stop: PRIVATE_DATASET is not set.');
  process.exit(1);
}
if (!fs.existsSync(source)) {
  console.error('stop: PRIVATE_DATASET file not found.');
  process.exit(1);
}

const raw = JSON.parse(fs.readFileSync(source, 'utf8'));
const entries = Array.isArray(raw) ? raw : [];
const reduced = [];
let missingPgn = 0;
let missingPly = 0;
for (const entry of entries) {
  const pgn = entry && typeof entry.pgn === 'string' ? entry.pgn : null;
  const ply = entry && entry.ply !== undefined && entry.ply !== null ? Number(entry.ply) : null;
  if (!pgn) { missingPgn += 1; continue; }
  if (ply === null || !Number.isInteger(ply)) { missingPly += 1; continue; }
  reduced.push({ pgn, ply });
}

const target = path.join(__dirname, 'dataset.json');
fs.writeFileSync(target, JSON.stringify(reduced));
console.log('source entries: ' + entries.length);
console.log('reduced entries written: ' + reduced.length);
console.log('dropped (no pgn): ' + missingPgn + ', dropped (no integer ply): ' + missingPly);
console.log('target: ' + target + ' (' + fs.statSync(target).size + ' bytes)');
console.log('fields written: pgn, ply only');
