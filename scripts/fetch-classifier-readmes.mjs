#!/usr/bin/env node
// Fetch the README of every project in the 500-row inventory and keep the
// full text. The first audit stored only a 160-character window, which hid
// most stated thresholds. Resumable: skips names already in the output.
//
// Usage: node scripts/fetch-classifier-readmes.mjs
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const INVENTORY = path.join(here, '..', 'docs', 'move-classifier-inventory-500.json');
const OUT = '/tmp/classifier-readmes.json';
const NAMES = ['README.md', 'readme.md', 'README.rst', 'README.txt', 'README'];

const rows = JSON.parse(fs.readFileSync(INVENTORY, 'utf8')).rows;
const state = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const missing = rows.filter((row) => !state[row.full_name]);
let done = 0;
let cursor = 0;

async function tryUrl(url) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: { 'user-agent': 'occ-classifier-research' },
        signal: AbortSignal.timeout(12000)
      });
      if (res.ok) {
        const text = await res.text();
        if (text && text.length > 40) return text;
        return null;
      }
      if (res.status === 404) return null;
    } catch (_error) { /* retry */ }
  }
  return null;
}

async function worker() {
  while (cursor < missing.length) {
    const row = missing[cursor++];
    let text = null;
    if (row.readmeUrl) text = await tryUrl(row.readmeUrl);
    if (!text) {
      for (const name of NAMES) {
        text = await tryUrl(`https://raw.githubusercontent.com/${row.full_name}/HEAD/${name}`);
        if (text) break;
      }
    }
    state[row.full_name] = text || '';
    done += 1;
    if (done % 50 === 0) {
      fs.writeFileSync(OUT, JSON.stringify(state));
      console.log(`${done}/${missing.length} fetched`);
    }
  }
}

await Promise.all(Array.from({ length: 24 }, () => worker()));
fs.writeFileSync(OUT, JSON.stringify(state));
const all = rows.map((row) => state[row.full_name] || '');
console.log(`fetched ${all.filter(Boolean).length} of ${rows.length}; empty ${all.filter((t) => !t).length}`);
