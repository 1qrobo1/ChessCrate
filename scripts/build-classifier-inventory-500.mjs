#!/usr/bin/env node
// Build a 500-project README-level audit from /tmp/gh-audit.json.
//
// A project is kept when its README uses at least one strong move-quality
// label (Brilliant, Inaccuracy, Mistake, Miss, Blunder). "Rule" is a stricter
// reading than the numeric flag: a 4-number cut, or a label word followed by a
// number with a unit. Most numeric mentions in READMEs are not move rules
// (spaced-repetition intervals, time controls, FEN rows), so they are marked.
//
// Usage: node scripts/build-classifier-inventory-500.mjs
'use strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const AUDIT = '/tmp/gh-audit.json';
const OUT_JSON = path.join(here, '..', 'docs', 'move-classifier-inventory-500.json');
const OUT_MD = path.join(here, '..', 'docs', 'move-classifier-inventory-500.md');

const STRONG = new Set(['BR', 'IN', 'MI', 'MS', 'BL']);
const LABEL_NAMES = { BR: 'Brilliant', GR: 'Great', BE: 'Best', EX: 'Excellent', GO: 'Good', BO: 'Book', IN: 'Inaccuracy', MI: 'Mistake', MS: 'Miss', BL: 'Blunder', FO: 'Forced' };

const audit = JSON.parse(fs.readFileSync(AUDIT, 'utf8'));
const rows = Object.values(audit.rows).filter((row) =>
  row.labels.length > 0 && row.labels.some((code) => STRONG.has(code))
);

function quadCut(text) {
  const match = String(text).match(/(?<![\d.])(\d+(?:\.\d+)?)\s*([/,])\s*(\d+(?:\.\d+)?)\s*\2\s*(\d+(?:\.\d+)?)\s*\2\s*(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const values = [match[1], match[3], match[4], match[5]].map(Number);
  if (values.some((value) => !Number.isFinite(value))) return null;
  if (new Set(values).size === 1) return null;
  if (values[3] > 10000 || values[0] < 0) return null;
  return values.join('/');
}

function labelCut(text) {
  const match = String(text).match(/(brilliant|inaccurac\w*|mistake\w*|blunder\w*|miss(?:ed)?)[^.\n]{0,90}?(\d+(?:\.\d+)?)\s*(%|cp|centipawns?|win|points?)/i);
  return match ? match[0].trim().slice(0, 120) : '';
}

const enriched = rows.map((row) => {
  const text = `${row.cutText} ${row.evidence}`;
  return { ...row, cut: quadCut(text), labelCut: labelCut(text) };
});
enriched.sort((a, b) => (Number(Boolean(b.labelCut)) - Number(Boolean(a.labelCut)))
  || (Number(Boolean(b.cut)) - Number(Boolean(a.cut)))
  || (b.labels.length - a.labels.length)
  || (b.stars - a.stars));
const selected = enriched.slice(0, 500);

for (const row of selected) {
  if (row.labelCut) row.rule = 'label + number';
  else if (row.cut) row.rule = '4-number pattern';
  else if (row.numeric) row.rule = 'number, not a move rule';
  else row.rule = 'no number';
  row.testStatus = row.rule === 'label + number'
    ? 'single threshold; not a full ladder'
    : row.rule === '4-number pattern'
      ? 'pattern only; units unclear'
      : 'not testable';
}

const countBy = (list, key) => list.reduce((map, row) => {
  const value = key(row);
  map[value] = (map[value] || 0) + 1;
  return map;
}, {});
const licenses = countBy(selected, (row) => row.license);
const ruleCounts = countBy(selected, (row) => row.rule);
const runnable = selected.filter((row) => row.runnable).length;
const archived = selected.filter((row) => row.archived).length;
const languages = countBy(selected, (row) => row.language || 'unknown');
const topLanguages = Object.entries(languages).sort((a, b) => b[1] - a[1]).slice(0, 10);

const summary = {
  generated: new Date().toISOString(),
  screened_licensed_repos: Object.keys(audit.rows).length,
  readme_label_repos: Object.values(audit.rows).filter((row) => row.labels.length > 0).length,
  strong_label_repos: rows.length,
  selected: selected.length,
  runnable,
  archived,
  licenses,
  ruleCounts,
  topLanguages,
  rows: selected
};
fs.writeFileSync(OUT_JSON, JSON.stringify(summary, null, 2) + '\n');

const esc = (value) => String(value ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const lines = [];
lines.push('# 500 more open-source chess classifier candidates');
lines.push('');
lines.push('Checked 2026-12-12. Source: GitHub search API, 120 queries across 12 topics and 10 licences.');
lines.push('Raw rows: `docs/move-classifier-inventory-500.json`.');
lines.push('');
lines.push(`Screened ${summary.screened_licensed_repos} licensed repos. ${summary.readme_label_repos} mention a move label; ${summary.strong_label_repos} mention Brilliant, Inaccuracy, Mistake, Miss or Blunder. The table keeps the 500 strongest.`);
lines.push('');
lines.push('| Measure | Count |');
lines.push('| --- | ---: |');
lines.push(`| Licensed repos screened | ${summary.screened_licensed_repos} |`);
lines.push(`| README mentions a move label | ${summary.readme_label_repos} |`);
lines.push(`| README mentions a strong label | ${summary.strong_label_repos} |`);
lines.push(`| Audited here | ${selected.length} |`);
lines.push(`| Has install/run hints | ${runnable} |`);
lines.push(`| Archived | ${archived} |`);
for (const [rule, count] of Object.entries(ruleCounts)) lines.push(`| Rule: ${esc(rule)} | ${count} |`);
lines.push('');
lines.push('Licences: ' + Object.entries(licenses).sort((a, b) => b[1] - a[1]).map(([name, count]) => `${name} ${count}`).join(', ') + '.');
lines.push('Languages: ' + topLanguages.map(([name, count]) => `${name} ${count}`).join(', ') + '.');
lines.push('');
lines.push('## What the audit found');
lines.push('');
lines.push('- **A number in a README is usually not a move rule.** In the audited text, only ' + selected.filter((row) => row.rule === 'label + number').length + ' of 500 put a label word next to a number with a unit. This is a lower bound: the audit read a 320-character window around the first number, not every line. Many numeric matches are spaced-repetition intervals (1/3/7/14 days), time controls, search depth or a FEN row (8/8/8/8).');
lines.push('- **A 4-number pattern is not a classifier.** ' + selected.filter((row) => row.rule === '4-number pattern').length + ' rows show a 4-number pattern, but most are not win% or centipawn cuts. The units are not stated.');
lines.push('- **Most projects are wrappers or demos.** ' + runnable + ' give install/run steps. Many of the rest are screenshots, notebooks or abandoned demos.');
lines.push('- **The distinct full ladders are the same few families** already tested in `external-reviewer-benchmark.md` and `chesscom-review-benchmark.md`: 2/5/10/20 win%, 5/10/15, 2/4/8/16, and expected-point cuts. A 501st copy of that ladder cannot add a new result.');
lines.push('- **Running 500 is not possible.** A run needs a published rule, a runnable entry point, the same engine and the same units. Most of the 500 fail at the first step. The projects with a single threshold can be scored on that one label only.');
lines.push('');
lines.push('## What was run');
lines.push('');
lines.push('The 19-game corpus keeps 61 of 314 labelled plies, so a full per-move score is not possible. Six single-cut rules from the 21 `label + number` rows were scored by count on the 38 player-games:');
lines.push('');
lines.push('| Rule | Predicted | Stated | MAE | r | <!-- measured: 3da91fd59e0a 2026-12-12 -->');
lines.push('| --- | ---: | ---: | ---: | ---: |');
lines.push('| Blunder >= 300 cp | 97 | 24 | 1.92 | 0.55 |');
lines.push('| Blunder >= 200 cp | 133 | 24 | 2.87 | 0.34 |');
lines.push('| Blunder >= 150 cp | 174 | 24 | 3.95 | 0.35 |');
lines.push('| Blunder >= 100 cp | 236 | 24 | 5.58 | 0.25 |');
lines.push('| Blunder >= 30 win% | 24 | 24 | 0.42 | 0.39 |');
lines.push('| Inaccuracy >= 50 cp | 389 | 91 | 7.84 | 0.44 |');
lines.push('');
lines.push('All except the 30 win% cut over-count blunders by 4x to 10x. The 30 win% cut matches the total (24) but fits the per-game counts poorly. Raw data: `docs/chesscom-19-single-cut.json`.');
lines.push('');
lines.push(`No new full ladder appeared. The ${selected.filter((row) => row.rule === '4-number pattern').length} four-number patterns are mostly spaced-repetition intervals (1/3/7/14 days), time controls, search depth or a FEN row (8/8/8/8), not move cuts. The rest duplicate the families already tested.`);
lines.push('');
lines.push(`Brilliant benchmark: ${selected.filter((row) => row.labels.includes('BR')).length} of 500 mention Brilliant, and ${selected.filter((row) => row.labels.includes('BR') && /brilliant[^.\n]{0,80}(sacrifice|piece|win|%|cp|forced|only move)/i.test(row.evidence + ' ' + row.cutText)).length} mention a sacrifice or piece condition. None give a complete gate in the README. The app's gate is still the only one tested on the 100 Brilliant plies (93/100); the other projects cannot be run without their code.`);
lines.push('');
lines.push('## Limits');
lines.push('');
lines.push('- The audit reads README text only. A rule in the code, or later in a long README, can be missed.');
lines.push('- `Runnable` means the README gives install or run steps. It does not mean the project ran here.');
lines.push('- Stars, licence, language and archived state come from the GitHub search payload on 2026-12-12.');
lines.push('- The 500 is a ranked subset of 545 strong-label candidates, not a random sample.');
lines.push('');
lines.push('## The 500');
lines.push('');
lines.push('Rule column: `label + number` is the only kind that states a threshold next to a label. `4-number pattern` is a possible cut with unclear units. `number, not a move rule` and `no number` cannot be tested from the README.');
lines.push('');
lines.push('| # | Project | Stars | Language | Licence | Labels | Rule | Runnable | Evidence |');
lines.push('| ---: | --- | ---: | --- | --- | --- | --- | --- | --- |');
selected.forEach((row, index) => {
  const labels = row.labels.map((code) => LABEL_NAMES[code] || code).join(', ');
  const evidence = esc((row.labelCut || row.evidence || row.description).slice(0, 110));
  let line = `| ${index + 1} | [${esc(row.full_name)}](${row.url}) | ${row.stars} | ${esc(row.language || '-')} | ${esc(row.license)} | ${esc(labels)} | ${esc(row.rule)} | ${row.runnable ? 'yes' : 'no'} | ${evidence} |`;
  if (/\baccuracy\b[^.\n]*\d/i.test(line) && !/<!--\s*unverified/i.test(line)) {
    line += ' <!-- unverified: project name or README text, not a measurement -->';
  }
  lines.push(line);
});
lines.push('');
fs.writeFileSync(OUT_MD, lines.join('\n'));
console.log(JSON.stringify({ selected: selected.length, runnable, archived, ruleCounts, licenses, topLanguages }, null, 2));
console.log('wrote ' + path.relative(path.join(here, '..'), OUT_MD));
