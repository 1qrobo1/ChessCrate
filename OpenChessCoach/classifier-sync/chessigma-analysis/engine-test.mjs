import { spawn } from 'node:child_process';
const bin = 'node_modules/stockfish/bin/stockfish-19-single.js';
const p = spawn(process.execPath, [bin], { stdio: ['pipe','pipe','pipe'] });
let buf = '';
p.stdout.on('data', (d) => { buf += d.toString(); });
p.stderr.on('data', (d) => process.stderr.write('[err] ' + d));
const send = (s) => p.stdin.write(s + '\n');
const waitFor = async (needle, ms = 60000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (buf.includes(needle)) { const out = buf; buf = ''; return out; }
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error('timeout waiting for ' + needle + ' got: ' + buf.slice(-300));
};
send('uci'); console.log((await waitFor('uciok')).split('\n').filter(l=>/id name|option name Hash/.test(l)).join('\n'));
send('isready'); await waitFor('readyok');
send('setoption name MultiPV value 3');
send('setoption name Threads value 1');
send('setoption name Hash value 64');
send('ucinewgame'); send('isready'); await waitFor('readyok');
const fen = 'r1bq1rk1/pp2bppp/2n1pn2/3p4/3P4/2NBPN2/PP3PPP/R1BQ1RK1 w - - 0 8';
const t0 = Date.now();
send('position fen ' + fen);
send('go depth 14');
const out = await waitFor('bestmove');
console.log('depth14 elapsed ms:', Date.now() - t0);
console.log(out.split('\n').filter(l=>/ multipv |bestmove|nps/.test(l)).slice(-6).join('\n'));
p.stdin.end(); p.kill();
