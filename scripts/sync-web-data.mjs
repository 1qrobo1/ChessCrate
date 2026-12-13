// Copy the offline data snapshots the static web app serves from the API data
// directory. The web build does not import these files, so a source archive can
// omit them; run this before every web build to make the build reproducible.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const files = [
  ['apps/api/data/offline-eco.json', 'apps/web/public/eco-openings.json'],
  ['apps/api/data/offline-puzzles.json', 'apps/web/public/offline-puzzles.json']
];

let failed = false;
for (const [source, target] of files) {
  const from = resolve(root, source);
  const to = resolve(root, target);
  if (!existsSync(from)) {
    console.error(`Missing source file: ${source}`);
    failed = true;
    continue;
  }
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
  console.log(`Copied ${source} -> ${target}`);
}

if (failed) process.exitCode = 1;
