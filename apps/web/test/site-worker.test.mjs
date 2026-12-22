import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../site-worker.js';

const ORIGIN = 'https://occ.freebuff.site';

// Mirrors the hosted asset binding: known files return their real type and
// every unknown path falls back to index.html, the same way the site manifest
// ("spa": true) behaves on the platform.
function makeAssets() {
  const files = new Map([
    ['/assets/index-abc123.js', ['text/javascript; charset=utf-8', 'export const ready = true;']],
    ['/assets/puzzles-def456.js', ['text/javascript; charset=utf-8', 'export const puzzles = [];']],
    ['/stockfish/stockfish-19-lite-single.wasm', ['application/wasm', 'wasm-bytes']],
    ['/sw.js', ['text/javascript; charset=utf-8', 'self.addEventListener("fetch", () => {});']],
    ['/manifest.json', ['application/json', '{"name":"ChessCrate"}']],
    ['/sitemap.xml', ['application/xml; charset=utf-8', '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>']],
    ['/robots.txt', ['text/plain; charset=utf-8', 'User-agent: *\nAllow: /\nSitemap: https://chesscrate.1qrobo1.workers.dev/sitemap.xml\n']],
    ['/favicon.svg', ['image/svg+xml', '<svg></svg>']]
  ]);
  return {
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === '/index.html') {
        return new Response(null, { status: 307, headers: { location: '/' } });
      }
      if (url.pathname === '/gone.html') {
        return new Response('<!doctype html>gone', { status: 404, headers: { 'content-type': 'text/html' } });
      }
      const hit = files.get(url.pathname);
      if (hit) return new Response(hit[1], { status: 200, headers: { 'content-type': hit[0] } });
      return new Response('<!doctype html><html><body><div id="root"></div></body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' }
      });
    }
  };
}

function get(path, init = {}) {
  return worker.fetch(new Request(`${ORIGIN}${path}`, init), { ASSETS: makeAssets() });
}

function postFeedback(body, headers = {}) {
  return worker.fetch(new Request(`${ORIGIN}/api/feedback`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN, host: 'occ.freebuff.site', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body)
  }), { ASSETS: makeAssets() });
}

test('serves the app shell for the root and deep links', async () => {
  for (const path of ['/', '/puzzles?mode=shield', '/dashboard', '/dna', '/some/deep/route']) {
    const res = await get(path);
    assert.equal(res.status, 200, path);
    assert.match(res.headers.get('content-type') || '', /text\/html/, path);
    assert.match(await res.text(), /id="root"/, path);
  }
});

test('serves the Google Search Console verification file at its exact .html path', async () => {
  const res = await get('/google4da885b129eac811.html');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type') || '', /text\/html/);
  assert.equal(await res.text(), 'google-site-verification: google4da885b129eac811.html');

  const head = await get('/google4da885b129eac811.html', { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
});

test('serves existing static files with their real content type', async () => {
  const js = await get('/assets/index-abc123.js');
  assert.equal(js.status, 200);
  assert.match(js.headers.get('content-type') || '', /javascript/);
  assert.match(await js.text(), /ready = true/);

  const wasm = await get('/stockfish/stockfish-19-lite-single.wasm');
  assert.equal(wasm.status, 200);
  assert.equal(wasm.headers.get('content-type'), 'application/wasm');

  const manifest = await get('/manifest.json');
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers.get('content-type') || '', /application\/json/);
});

test('serves sitemap.xml and robots.txt directly, never as the SPA fallback', async () => {
  const sitemap = await get('/sitemap.xml');
  assert.equal(sitemap.status, 200);
  assert.match(sitemap.headers.get('content-type') || '', /application\/xml/);
  assert.match(await sitemap.text(), /<urlset/);

  const robots = await get('/robots.txt');
  assert.equal(robots.status, 200);
  assert.match(robots.headers.get('content-type') || '', /text\/plain/);
  assert.match(await robots.text(), /Sitemap: https:\/\/chesscrate\.1qrobo1\.workers\.dev\/sitemap\.xml/);
});

test('missing or HTML-fallback sitemap/robots return a real 404', async () => {
  const htmlOnlyAssets = {
    async fetch() {
      return new Response('<!doctype html><html><body><div id="root"></div></body></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' }
      });
    }
  };
  for (const path of ['/sitemap.xml', '/robots.txt']) {
    const res = await worker.fetch(new Request(`${ORIGIN}${path}`), { ASSETS: htmlOnlyAssets });
    assert.equal(res.status, 404, path);
    assert.match(res.headers.get('content-type') || '', /text\/plain/, path);
    assert.equal(res.headers.get('cache-control'), 'no-store', path);
    assert.doesNotMatch(await res.text(), /<html|id="root"/i, path);
  }
});

test('missing assets return a real 404 instead of the SPA HTML fallback', async () => {
  for (const path of [
    '/assets/index-old999.js',
    '/assets/chunks/removed-abc123.js',
    '/assets/missing.css',
    '/stockfish/removed.wasm',
    '/pwa-old.png',
    '/cm/old.css'
  ]) {
    const res = await get(path);
    assert.equal(res.status, 404, path);
    assert.match(res.headers.get('content-type') || '', /text\/plain/, path);
    assert.equal(res.headers.get('cache-control'), 'no-store', path);
    assert.doesNotMatch(await res.text(), /<html|id="root"/i, path);
  }
});

test('keeps an asset binding 404 as-is and leaves /index.html redirect alone', async () => {
  const gone = await get('/gone.html');
  assert.equal(gone.status, 404);
  assert.match(await gone.text(), /gone/);

  const indexHtml = await get('/index.html');
  assert.equal(indexHtml.status, 307);
  assert.equal(indexHtml.headers.get('location'), '/');
});

test('keeps the feedback and API routes intact', async () => {
  const getFeedback = await get('/api/feedback');
  assert.equal(getFeedback.status, 405);
  assert.equal(getFeedback.headers.get('allow'), 'POST');

  const options = await get('/api/feedback', { method: 'OPTIONS' });
  assert.equal(options.status, 204);
  assert.equal(options.headers.get('allow'), 'POST, OPTIONS');

  const other = await get('/api/health');
  assert.equal(other.status, 404);
  assert.deepEqual(await other.json(), { error: 'This tool is not available on the hosted site.' });
});

test('rejects cross-origin and malformed feedback', async () => {
  const crossOrigin = await postFeedback({ category: 'bug', message: 'hello there' }, { origin: 'https://evil.example' });
  assert.equal(crossOrigin.status, 403);
  assert.deepEqual(await crossOrigin.json(), { error: 'Cross-origin feedback is not allowed.' });

  const badJson = await postFeedback('not json');
  assert.equal(badJson.status, 400);

  const badCategory = await postFeedback({ category: 'nope', message: 'hello there' });
  assert.equal(badCategory.status, 400);

  const shortMessage = await postFeedback({ category: 'bug', message: 'hi' });
  assert.equal(shortMessage.status, 400);
});

test('accepts valid same-origin feedback in console mode when no webhook is set', async () => {
  const honeypot = await postFeedback({ category: 'bug', message: 'hello there', website: 'bot' });
  assert.equal(honeypot.status, 200);
  assert.deepEqual(await honeypot.json(), { ok: true });

  const ok = await postFeedback({
    category: 'bug',
    message: 'The board did not update after my move.',
    metadata: { route: '/puzzles', viewport: '1440x900' }
  });
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { ok: true, mode: 'console' });
});

let classifierRequestIp = 0;
function postClassifier(body) {
  classifierRequestIp += 1;
  return postFeedback(body, { 'cf-connecting-ip': '198.51.100.' + classifierRequestIp });
}

function classifierPayload(overrides = {}) {
  return {
    type: 'classifier-failure',
    signal: 'HIGH',
    ply: 45,
    moveSan: 'hxg6',
    fenBefore: '2r3k1/pb1r2bp/1p3qp1/n2Pp1NP/2P2p2/1P1BB2Q/P4P2/2R1K1R1 w - - 0 23',
    pgn: '[Event "Test"]\n\n1. e4 *',
    assignedGrade: 'brilliant',
    expectedGrade: 'false-brilliant',
    evalBefore: 5.93,
    evalAfter: 5.32,
    bestMove: 'g5g6',
    sacrificeDetected: true,
    pv: ['g5g6', 'f6g6'],
    explanation: 'Pure flair: hxg6 offers up the pawn.',
    note: 'not a sacrifice',
    route: '/review',
    viewport: '1440x900',
    ...overrides
  };
}

test('accepts guarded classifier-failure reports in console mode', async () => {
  const falseBrilliant = await postClassifier(classifierPayload());
  assert.equal(falseBrilliant.status, 200);
  assert.deepEqual(await falseBrilliant.json(), { ok: true, mode: 'console' });

  const missed = await postClassifier(classifierPayload({
    assignedGrade: 'best',
    expectedGrade: 'missed-brilliant',
    signal: 'HIGH',
    evalBefore: 1.2,
    sacrificeDetected: true
  }));
  assert.equal(missed.status, 200);
  assert.deepEqual(await missed.json(), { ok: true, mode: 'console' });

  const honeypot = await postClassifier(classifierPayload({ website: 'bot' }));
  assert.equal(honeypot.status, 200);
  assert.deepEqual(await honeypot.json(), { ok: true });
});

test('rejects junk brilliant classifier reports before the webhook', async () => {
  const missedOnBlunder = await postClassifier(classifierPayload({
    assignedGrade: 'blunder',
    expectedGrade: 'missed-brilliant'
  }));
  assert.equal(missedOnBlunder.status, 400);

  const missedOnBook = await postClassifier(classifierPayload({
    assignedGrade: 'book',
    expectedGrade: 'missed-brilliant'
  }));
  assert.equal(missedOnBook.status, 400);

  const missedCrushing = await postClassifier(classifierPayload({
    assignedGrade: 'best',
    expectedGrade: 'missed-brilliant',
    evalBefore: 8.6
  }));
  assert.equal(missedCrushing.status, 400);

  const falseOnBest = await postClassifier(classifierPayload({
    assignedGrade: 'best',
    expectedGrade: 'false-brilliant'
  }));
  assert.equal(falseOnBest.status, 400);

  const unknownGrade = await postClassifier(classifierPayload({ expectedGrade: 'nonsense' }));
  assert.equal(unknownGrade.status, 400);

  const missingMove = await postClassifier(classifierPayload({ moveSan: '' }));
  assert.equal(missingMove.status, 400);

  const badFen = await postClassifier(classifierPayload({ fenBefore: '' }));
  assert.equal(badFen.status, 400);

  const hugePgn = await postClassifier(classifierPayload({ pgn: 'x'.repeat(25_000) }));
  assert.equal(hugePgn.status, 400);
});

test('normalizes classifier signal so non-brilliant reports cannot claim HIGH', async () => {
  const low = await postClassifier(classifierPayload({
    assignedGrade: 'blunder',
    expectedGrade: 'wrong-blunder',
    signal: 'HIGH'
  }));
  assert.equal(low.status, 200);
  assert.deepEqual(await low.json(), { ok: true, mode: 'console' });
});
