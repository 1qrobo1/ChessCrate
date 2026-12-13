#!/usr/bin/env node
// Parse the 1qschool1 Chess.com Game Review transcriptions into a JSON corpus.
//
// The PGN export only annotates the notable plies (Brilliant, Great, Miss,
// Inaccuracy, Mistake, Blunder). Book / Best / Excellent / Good plies carry no
// annotation. The per-game stat table gives the full label counts, so this
// script checks the annotated plies against those counts before writing.
//
// Usage: node scripts/parse-chesscom-review-corpus.mjs
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, '..', 'packages', 'chess-core', 'package.json'));
const { replayPgn } = require(path.join(here, '..', 'packages', 'chess-core', 'src', 'index.js'));

const SRC = path.join(here, '..', 'OpenChessCoach', 'classifier-sync', 'chesscom-1qschool1', 'transcriptions.md');
const OUT = path.join(here, '..', 'OpenChessCoach', 'classifier-sync', 'chesscom-1qschool1', 'games.json');

const EFFECT_MAP = {
  Brilliant: 'brilliant',
  GreatFind: 'great',
  Best: 'best',
  Excellent: 'excellent',
  Good: 'good',
  Book: 'book',
  Inaccuracy: 'inaccuracy',
  Mistake: 'mistake',
  Miss: 'miss',
  Blunder: 'blunder'
};
const NAG_MAP = { 1: 'great', 2: 'mistake', 3: 'brilliant', 4: 'blunder', 6: 'inaccuracy', 9: 'miss' };
const NOTABLE_ROWS = ['Brilliant', 'Great', 'Inaccuracy', 'Mistake', 'Miss', 'Blunder'];
const QUIET_ROWS = ['Book', 'Best', 'Excellent', 'Good'];
const LABEL_TO_ROW_NORMAL = {
  brilliant: 'Brilliant',
  great: 'Great',
  book: 'Book',
  best: 'Best',
  excellent: 'Excellent',
  good: 'Good',
  inaccuracy: 'Inaccuracy',
  mistake: 'Mistake',
  miss: 'Miss',
  blunder: 'Blunder'
};

function stripVariations(text) {
  let out = '';
  let brace = 0;
  let paren = 0;
  for (const ch of text) {
    if (ch === '{') brace += 1;
    else if (ch === '}') brace = Math.max(0, brace - 1);
    if (!brace) {
      if (ch === '(') { paren += 1; continue; }
      if (ch === ')') { paren = Math.max(0, paren - 1); continue; }
    }
    if (!paren) out += ch;
  }
  return out;
}

function parseMovetext(pgn) {
  const noHeaders = pgn
    .split('\n')
    .filter((line) => !/^\s*\[/.test(line))
    .join('\n');
  const clean = stripVariations(noHeaders);
  const tokens = clean.match(/\{[^}]*\}|\S+/g) || [];
  const moves = [];
  for (const token of tokens) {
    if (token.startsWith('{')) {
      if (moves.length) moves[moves.length - 1].comments.push(token.slice(1, -1));
      continue;
    }
    if (/^\d+\.(\.\.)?$/.test(token)) continue;
    if (/^\$\d+$/.test(token)) {
      if (moves.length) moves[moves.length - 1].nags.push(Number(token.slice(1)));
      continue;
    }
    if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(token)) continue;
    moves.push({ san: token, comments: [], nags: [] });
  }
  return moves;
}

function labelOf(move) {
  const types = [];
  for (const comment of move.comments) {
    for (const m of comment.matchAll(/type;([A-Za-z]+)/g)) types.push(m[1]);
  }
  const effectLabels = [...new Set(types.filter((t) => EFFECT_MAP[t]).map((t) => EFFECT_MAP[t]))];
  const nagLabels = [...new Set(move.nags.filter((n) => NAG_MAP[n]).map((n) => NAG_MAP[n]))];
  return { effectLabels, nagLabels };
}

function parseStats(block) {
  const stats = {};
  for (const row of [...NOTABLE_ROWS, ...QUIET_ROWS]) {
    const m = block.match(new RegExp(`^\\| ${row} \\| (\\d+) \\| (\\d+) \\|$`, 'm'));
    if (m) stats[row] = [Number(m[1]), Number(m[2])];
  }
  return stats;
}

const text = fs.readFileSync(SRC, 'utf8');
const parts = text.split(/^### Game /m).slice(1);
const games = [];
const problems = [];
const coverage = [];
for (const part of parts) {
  const head = part.match(/^(\d+): (.+?) \((\d+)\) vs (.+?) \((\d+)\)\n/);
  if (!head) {
    problems.push('missing game head: ' + part.slice(0, 60));
    continue;
  }
  const index = Number(head[1]);
  const white = head[2];
  const black = head[4];
  const whiteElo = Number(head[3]);
  const blackElo = Number(head[5]);
  const pgnMatch = part.match(/\*\*PGN\*\*\n\n```\n([\s\S]*?)\n```/);
  if (!pgnMatch) {
    problems.push(`game ${index}: no PGN`);
    continue;
  }
  const pgn = pgnMatch[1];
  const stats = parseStats(part);
  const actualWhite = (pgn.match(/^\[White "([^"]*)"\]$/m) || [])[1] || white;
  const actualBlack = (pgn.match(/^\[Black "([^"]*)"\]$/m) || [])[1] || black;
  const link = (pgn.match(/^\[Link "([^"]*)"\]$/m) || [])[1] || '';
  const userColor = actualWhite === '1qschool1' ? 'w' : actualBlack === '1qschool1' ? 'b' : '?';
  if (userColor === '?') problems.push(`game ${index}: cannot find 1qschool1 in PGN players`);

  const parsed = parseMovetext(pgn);
  const rep = replayPgn(pgn);
  const records = rep.records || [];
  if (records.length !== parsed.length) {
    problems.push(`game ${index}: ${parsed.length} parsed moves vs ${records.length} replays`);
  }
  const moves = [];
  for (let i = 0; i < records.length; i += 1) {
    const rec = records[i];
    const pm = parsed[i] || { san: '', comments: [], nags: [] };
    const sanOk = pm.san === rec.san;
    const { effectLabels, nagLabels } = labelOf(pm);
    let label = effectLabels[0] || nagLabels[0] || null;
    if (effectLabels.length > 1) problems.push(`game ${index} ply ${i + 1}: several effect labels ${effectLabels}`);
    if (effectLabels[0] && nagLabels[0] && effectLabels[0] !== nagLabels[0]) {
      problems.push(`game ${index} ply ${i + 1}: NAG ${nagLabels[0]} vs effect ${effectLabels[0]}`);
    }
    moves.push({
      ply: i + 1,
      color: rec.color,
      san: rec.san,
      uci: rec.uci,
      fen: rec.fen,
      prevFen: rec.prevFen,
      label,
      nag: nagLabels[0] || null,
      sanOk
    });
  }

  const counts = { w: {}, b: {} };
  for (const move of moves) {
    if (!move.label) continue;
    counts[move.color][move.label] = (counts[move.color][move.label] || 0) + 1;
  }
  const check = [];
  const rowToLabel = Object.fromEntries(Object.entries(LABEL_TO_ROW_NORMAL).map(([label, row]) => [row, label]));
  const opponentColor = userColor === 'w' ? 'b' : 'w';
  for (const [color, col] of [[userColor, 0], [opponentColor, 1]]) {
    for (const row of NOTABLE_ROWS) {
      const expected = stats[row] ? stats[row][col] : null;
      const found = counts[color][rowToLabel[row]] || 0;
      if (expected !== null && expected !== found) {
        check.push({ game: index, color, row, expected, found });
      }
    }
    const quietExpected = QUIET_ROWS.reduce((n, row) => n + (stats[row] ? stats[row][col] : 0), 0);
    const quietFound = moves.filter((m) => m.color === color && !m.label).length;
    if (quietExpected !== quietFound) {
      check.push({ game: index, color, row: 'unlabelled', expected: quietExpected, found: quietFound });
    }
  }
  if (check.length) problems.push(...check.map((c) => `game ${c.game} ${c.color} ${c.row}: table ${c.expected} vs annotations ${c.found}`));
  const notableExpected = ['w', 'b'].reduce((n, c) => n + NOTABLE_ROWS.reduce((m, row) => m + (stats[row] ? stats[row][c === userColor ? 0 : 1] : 0), 0), 0);
  const notableFound = moves.filter((m) => m.label).length;
  coverage.push({ game: index, notableExpected, notableFound, complete: notableExpected === notableFound });

  games.push({
    index,
    link,
    white: actualWhite,
    black: actualBlack,
    whiteElo,
    blackElo,
    userColor,
    stats,
    moves
  });
}

const totals = {};
for (const game of games) {
  for (const move of game.moves) {
    const key = move.label || 'unlabelled';
    totals[key] = (totals[key] || 0) + 1;
  }
}
fs.writeFileSync(OUT, JSON.stringify({ source: path.relative(path.join(here, '..'), SRC), games, totals, problems, coverage }, null, 2) + '\n');
console.log(`games=${games.length} plies=${games.reduce((n, g) => n + g.moves.length, 0)}`);
console.log('annotated totals: ' + JSON.stringify(totals));
console.log('coverage (notable labels: annotated / table): ' + coverage.map((c) => `${c.game}:${c.notableFound}/${c.notableExpected}${c.complete ? '*' : ''}`).join(' '));
console.log(`complete games=${coverage.filter((c) => c.complete).length}/${coverage.length}`);
console.log(`problems=${problems.length}`);
for (const p of problems.slice(0, 40)) console.log('  ' + p);
console.log('wrote ' + path.relative(path.join(here, '..'), OUT));
