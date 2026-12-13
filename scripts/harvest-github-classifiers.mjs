#!/usr/bin/env node
// Harvest GitHub repositories that may contain a chess move classifier.
//
// Uses the unauthenticated search API (10 requests/minute). Results are saved
// after every query, so the run can resume. Licence, stars, language and
// archived state come from the search payload; README text is fetched later.
//
// Usage: node scripts/harvest-github-classifiers.mjs
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = '/tmp/gh-harvest.json';
const EXISTING = path.join(here, '..', 'docs', 'move-classifier-inventory.json');

const TOPICS = [
  'chess review',
  'chess analysis',
  'chess analyzer',
  'chess classifier',
  'chess blunder',
  'chess accuracy',
  'chess coach',
  'chess annotator',
  'chess move quality',
  'chess game review',
  'chess mistake',
  'chess brilliant'
];
const LICENSES = [
  'mit',
  'gpl-3.0',
  'agpl-3.0',
  'apache-2.0',
  'gpl-2.0',
  'cc0-1.0',
  'bsd-3-clause',
  'mpl-2.0',
  'lgpl-3.0',
  'unlicense'
];

const existing = new Set(JSON.parse(fs.readFileSync(EXISTING, 'utf8')).map((row) => row.full_name));
const state = fs.existsSync(OUT)
  ? JSON.parse(fs.readFileSync(OUT, 'utf8'))
  : { done: [], items: {}, errors: [] };
const done = new Set(state.done);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function search(query) {
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(query)}&per_page=100&sort=stars&order=desc`;
  const res = await fetch(url, {
    headers: { 'user-agent': 'occ-classifier-research', accept: 'application/vnd.github+json' }
  });
  if (res.status === 403 || res.status === 429) {
    const reset = Number(res.headers.get('x-ratelimit-reset') || 0) * 1000;
    const wait = Math.max(5000, reset - Date.now() + 2000);
    console.log(`rate limited on "${query}", waiting ${Math.round(wait / 1000)}s`);
    await sleep(wait);
    return search(query);
  }
  if (!res.ok) throw new Error(`${res.status} ${query}`);
  return res.json();
}

for (const topic of TOPICS) {
  for (const license of LICENSES) {
    const query = `${topic} license:${license}`;
    if (done.has(query)) continue;
    let payload;
    try {
      payload = await search(query);
    } catch (error) {
      state.errors.push({ query, error: String(error.message || error) });
      fs.writeFileSync(OUT, JSON.stringify(state));
      console.log(`error ${query}: ${error.message}`);
      await sleep(6500);
      continue;
    }
    let added = 0;
    for (const item of payload.items || []) {
      if (!item || item.fork) continue;
      const spdx = item.license?.spdx_id;
      if (!spdx || spdx === 'NOASSERTION') continue;
      if (existing.has(item.full_name)) continue;
      if (!state.items[item.full_name]) {
        state.items[item.full_name] = {
          full_name: item.full_name,
          url: item.html_url,
          description: item.description || '',
          stars: item.stargazers_count,
          language: item.language || '',
          license: spdx,
          archived: Boolean(item.archived),
          pushed_at: item.pushed_at,
          topics: item.topics || [],
          query
        };
        added += 1;
      }
    }
    state.done.push(query);
    done.add(query);
    fs.writeFileSync(OUT, JSON.stringify(state));
    console.log(`${state.done.length}/${TOPICS.length * LICENSES.length} ${query}: +${added} (total ${Object.keys(state.items).length})`);
    await sleep(6500);
  }
}
console.log(`done: ${Object.keys(state.items).length} unique licensed repos`);
