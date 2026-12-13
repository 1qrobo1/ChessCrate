#!/usr/bin/env node
// Audit harvested GitHub repos at README level: label words, a numeric cut,
// install/run hints and a short evidence quote. Resumable.
//
// Usage: node scripts/audit-github-classifiers.mjs
'use strict';
import fs from 'node:fs';

const IN = '/tmp/gh-harvest.json';
const OUT = '/tmp/gh-audit.json';
const README_NAMES = ['README.md', 'readme.md', 'README.rst', 'README.txt', 'README'];

const LABELS = [
  ['BR', /\bbrilliant\b/i],
  ['GR', /\bgreat\s+(?:move|moves|find|findings?)\b/i],
  ['BE', /\bbest\s+move\b/i],
  ['EX', /\bexcellent\b/i],
  ['GO', /\bgood\s+move\b/i],
  ['BO', /\bbook\s+move\b|\bopening\s+book\b/i],
  ['IN', /\binaccurac/i],
  ['MI', /\bmistake/i],
  ['MS', /\bmiss(?:ed)?\s+(?:win|mate|chance|tactic)|\bmiss\b/i],
  ['BL', /\bblunder/i],
  ['FO', /\bforced\s+move\b|\bonly\s+move\b/i]
];
const NUMERIC = [
  /\b\d+(?:\.\d+)?\s*(?:cp|centipawns?)\b/i,
  /\b\d+(?:\.\d+)?\s*%\s*(?:win|loss|drop|chance)/i,
  /\b\d+\s*\/\s*\d+\s*\/\s*\d+\s*\/\s*\d+\b/,
  /\b\d+\s*,\s*\d+\s*,\s*\d+\s*,\s*\d+\b/,
  /\b(?:win|loss|drop)[^\n]{0,40}\b\d+(?:\.\d+)?\b/i
];
const RUNNABLE = /\b(?:npm\s+(?:install|run)|pnpm\s+(?:install|run)|yarn\s+(?:install|run)|pip\s+install|python3?\s+\S+\.py|cargo\s+(?:run|build)|go\s+run|docker\s+(?:run|compose)|dotnet\s+run|flutter\s+run|make\b)/i;

const harvest = JSON.parse(fs.readFileSync(IN, 'utf8'));
const state = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { rows: {} };
const rows = state.rows;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function clean(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*_>#|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchReadme(fullName) {
  for (const name of README_NAMES) {
    const url = `https://raw.githubusercontent.com/${fullName}/HEAD/${name}`;
    try {
      const res = await fetch(url, { headers: { 'user-agent': 'occ-classifier-research' }, signal: AbortSignal.timeout(8000) });
      if (res.ok) {
        const text = await res.text();
        if (text && text.length > 40) return { url, text };
      }
    } catch (_error) { /* try the next name */ }
  }
  return null;
}

function audit(item, readme) {
  const text = readme ? readme.text : '';
  const flat = clean(text);
  const labels = LABELS.filter(([, re]) => re.test(flat)).map(([code]) => code);
  const numeric = NUMERIC.some((re) => re.test(flat));
  let cutText = '';
  for (const re of NUMERIC) {
    const match = flat.match(re);
    if (match) { cutText = flat.slice(Math.max(0, match.index - 60), match.index + 100); break; }
  }
  const firstLabel = LABELS.map(([, re]) => flat.search(re)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
  const evidence = firstLabel === undefined ? '' : flat.slice(Math.max(0, firstLabel - 60), firstLabel + 160);
  return {
    full_name: item.full_name,
    url: item.url,
    stars: item.stars,
    language: item.language,
    license: item.license,
    archived: item.archived,
    pushed_at: item.pushed_at,
    description: item.description,
    labels,
    numeric,
    cutText,
    runnable: RUNNABLE.test(flat),
    readmeUrl: readme ? readme.url : '',
    readmeBytes: text.length,
    evidence
  };
}

const items = Object.values(harvest.items);
let done = 0;
let cursor = 0;
const CONCURRENCY = 16;

async function worker() {
  while (cursor < items.length) {
    const item = items[cursor++];
    if (rows[item.full_name]) continue;
    const readme = await fetchReadme(item.full_name);
    rows[item.full_name] = audit(item, readme);
    done += 1;
    if (done % 50 === 0) {
      fs.writeFileSync(OUT, JSON.stringify(state));
      console.log(`${done} audited, ${Object.keys(rows).length} rows`);
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
fs.writeFileSync(OUT, JSON.stringify(state));
const withLabels = Object.values(rows).filter((row) => row.labels.length > 0);
console.log(`audited ${Object.keys(rows).length}; with labels ${withLabels.length}; numeric ${withLabels.filter((row) => row.numeric).length}`);
