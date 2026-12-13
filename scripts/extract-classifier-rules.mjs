#!/usr/bin/env node
// Extract every readable move rule from the full README of each project in the
// 500-row inventory. A rule is a label word (inaccuracy, mistake, blunder,
// miss, brilliant) joined to a number with a unit (cp/centipawn, %, win%) and
// a direction. Ladders (3-5 numbers next to one label) are kept as a group.
//
// Usage: node scripts/extract-classifier-rules.mjs
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const INVENTORY = path.join(here, '..', 'docs', 'move-classifier-inventory-500.json');
const READMES = '/tmp/classifier-readmes.json';
const OUT = '/tmp/classifier-rules.json';

const rows = JSON.parse(fs.readFileSync(INVENTORY, 'utf8')).rows;
const readmes = JSON.parse(fs.readFileSync(READMES, 'utf8'));

const LABELS = [
  ['brilliant', /\bbrilliant\b/gi],
  ['great', /\bgreat\s+(?:move|moves)\b/gi],
  ['best', /\bbest\s+move\b/gi],
  ['excellent', /\bexcellent\b/gi],
  ['good', /\bgood\s+move\b/gi],
  ['inaccuracy', /\binaccurac(?:y|ies)\b/gi],
  ['mistake', /\bmistakes?\b/gi],
  ['miss', /\bmiss(?:ed)?\s+(?:win|mate|chance|tactic)\b|\bmiss\b/gi],
  ['blunder', /\bblunders?\b/gi],
  ['forced', /\bforced\s+move\b/gi]
];
const UNIT = String.raw`(\d+(?:\.\d+)?)\s*(cp|centipawns?|%|percent(?:age)?\s*points?|win\s*%|points?|win\s*points?|pawns?)`;
const WORD_NUM = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
  thirty: 30, forty: 40, fifty: 50, hundred: 100
};

function clean(text) {
  return String(text || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_>#|]/g, ' ')
    .replace(/\r/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function sentences(text) {
  return text
    .split(/(?<=[.!?])\s+|\n+|\s+[•]\s+|\s+-\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 20 && s.length < 600);
}

function metricOf(unit) {
  const u = unit.toLowerCase();
  if (/^cp$|centipawn/.test(u)) return 'cp';
  if (/pawn/.test(u)) return 'pawn';
  if (/win\s*(%|points)/.test(u) || /^win%$/.test(u)) return 'win';
  if (/point/.test(u)) return 'point';
  if (/%|percent/.test(u)) return 'win';
  return 'other';
}

function directionOf(context, index) {
  const before = context.slice(Math.max(0, index - 40), index);
  const tail = before.slice(-16);
  if (/<=|≤|at\s+most|no\s+more\s+than|less\s+than|under|below|fewer\s+than|up\s+to/.test(tail)) return 'max';
  return 'min';
}

const rules = [];
for (const row of rows) {
  const text = clean(readmes[row.full_name] || '');
  if (!text) continue;
  const seen = new Set();
  for (const sentence of sentences(text)) {
    const found = [];
    for (const [label, re] of LABELS) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(sentence))) found.push({ label, index: m.index });
    }
    if (!found.length) continue;
    const units = [];
    const unitRe = new RegExp(UNIT, 'gi');
    let um;
    while ((um = unitRe.exec(sentence))) {
      units.push({ value: Number(um[1]), unit: um[2], index: um.index, length: um[0].length });
    }
    if (!units.length) continue;
    // A ladder: 3-5 numbers in a row near a label, for example "2/5/10/20 win%".
    const ladder = sentence.match(/(\d+(?:\.\d+)?)(?:\s*[\/,]\s*(\d+(?:\.\d+)?)){2,4}/);
    if (ladder) {
      const nums = ladder[1].split ? ladder[0].split(/[\/,]/).map((n) => Number(n.trim())) : [];
      if (nums.length >= 3 && nums.length <= 5 && nums.every((n) => n > 0 && n <= 1000)) {
        const after = sentence.slice(ladder.index + ladder[0].length, ladder.index + ladder[0].length + 24);
        const before = sentence.slice(Math.max(0, ladder.index - 24), ladder.index);
        const unitWords = `${after} ${before}`;
        let metric = 'win';
        if (/cp|centipawn/i.test(unitWords)) metric = 'cp';
        else if (/point|win\s*%/i.test(unitWords)) metric = 'win';
        else if (!/%|percent|win/i.test(unitWords)) metric = 'unknown';
        const labels = [...new Set(found.map((f) => f.label))];
        const key = `ladder|${metric}|${nums.join('/')}|${labels.join(',')}`;
        if (!seen.has(key)) {
          seen.add(key);
          rules.push({
            full_name: row.full_name,
            kind: 'ladder',
            labels,
            metric,
            numbers: nums,
            text: sentence.slice(Math.max(0, ladder.index - 120), ladder.index + 160).trim()
          });
        }
        continue;
      }
    }
    for (const unit of units) {
      const windowStart = unit.index - 90;
      const windowEnd = unit.index + 90;
      const near = found.filter((f) => f.index >= windowStart && f.index <= windowEnd);
      if (!near.length) continue;
      const nearest = near.sort((a, b) => Math.abs(a.index - unit.index) - Math.abs(b.index - unit.index))[0];
      const metric = metricOf(unit.unit);
      if (metric === 'other') continue;
      const direction = directionOf(sentence, unit.index);
      const key = `${nearest.label}|${metric}|${unit.value}|${direction}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rules.push({
        full_name: row.full_name,
        kind: 'single',
        labels: [nearest.label],
        metric,
        value: unit.value,
        unit: unit.unit,
        direction,
        text: sentence.slice(Math.max(0, unit.index - 140), unit.index + 120).trim()
      });
    }
  }
}

fs.writeFileSync(OUT, JSON.stringify(rules, null, 1));
const singles = rules.filter((r) => r.kind === 'single');
const ladders = rules.filter((r) => r.kind === 'ladder');
console.log(`projects with a readable rule: ${new Set(rules.map((r) => r.full_name)).size}`);
console.log(`single statements: ${singles.length}, ladders: ${ladders.length}`);
const grouped = new Map();
for (const r of singles) {
  const key = `${r.labels[0]}|${r.metric}|${r.direction}|${r.value}`;
  if (!grouped.has(key)) grouped.set(key, []);
  grouped.get(key).push(r);
}
console.log(`distinct single cuts: ${grouped.size}`);
for (const [key, list] of [...grouped.entries()].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`${String(list.length).padStart(2)}x ${key}  e.g. ${list[0].text.slice(0, 100)}`);
}
console.log('\nladders:');
const lg = new Map();
for (const r of ladders) {
  const key = `${r.metric}|${r.numbers.join('/')}`;
  if (!lg.has(key)) lg.set(key, []);
  lg.get(key).push(r);
}
for (const [key, list] of lg.entries()) {
  console.log(`${String(list.length).padStart(2)}x ${key} labels=${[...new Set(list.flatMap((r) => r.labels))].join(',')}`);
}
console.log(`\nwrote ${OUT}`);
