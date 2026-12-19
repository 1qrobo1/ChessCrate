#!/usr/bin/env node
'use strict';

// Cost probe for the depth-14 rebuild that the depth-22 experiment needs.
// Times a handful of production-shaped searches (MultiPV 3 before / MultiPV 1
// after, depth 14) so the full run's duration can be estimated honestly instead
// of guessed. Prints timings only; no positions, FENs or game text.

const core = require('@openchesscoach/core');
const { analyzeBatch, shutdown } = require('../apps/api/src/engine');

// Opera Game (Morphy-Duke, Paris 1858) -- a legal, well-known ordering only.
const SAN = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#';

const { Chess } = require('chess.js');
const game = new Chess();
const fens = [];
for (const san of SAN.split(' ')) {
  fens.push(game.fen());
  game.move(san);
}

async function main() {
  const samples = Math.min(6, fens.length);
  const times = [];
  for (let i = 0; i < samples; i += 1) {
    const started = Date.now();
    await analyzeBatch(fens[i], 14, undefined, undefined, 3);
    times.push(Date.now() - started);
    console.log('search ' + (i + 1) + '/' + samples + ': ' + times[i] + 'ms');
  }
  const mean = times.reduce((sum, value) => sum + value, 0) / times.length;
  console.log('mean depth-14 MultiPV-3 search: ' + mean.toFixed(0) + 'ms');
  console.log('projected for 100 games x ~65 plies x 2 searches (' + (100 * 65 * 2) + ' searches): '
    + ((100 * 65 * 2 * mean) / 60000).toFixed(0) + ' min single-threaded');
  shutdown();
}

main().catch((error) => { console.error('probe failed: ' + error.message); shutdown(); process.exit(1); });
