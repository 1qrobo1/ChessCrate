import assert from 'node:assert/strict';
import test from 'node:test';

import worker from '../../site-worker.js';

function createAssetsEnv() {
  return {
    ASSETS: {
      async fetch(request) {
        const pathname = new URL(request.url).pathname;
        if (pathname === '/assets/missing-chunk.js') {
          // emulate Cloudflare's SPA fallback serving index.html for a missing file
          return new Response('<!doctype html><html></html>', {
            status: 200,
            headers: { 'content-type': 'text/html; charset=utf-8' }
          });
        }
        if (pathname === '/assets/app-abc123.js') {
          return new Response('console.log("ok")', {
            status: 200,
            headers: { 'content-type': 'application/javascript; charset=utf-8' }
          });
        }
        if (pathname === '/analysis' || pathname === '/') {
          return new Response('<!doctype html><html></html>', {
            status: 200,
            headers: { 'content-type': 'text/html; charset=utf-8' }
          });
        }
        if (pathname === '/sw.js') {
          return new Response('self.addEventListener("install", () => {});', {
            status: 200,
            headers: { 'content-type': 'application/javascript; charset=utf-8' }
          });
        }
        return new Response('missing', { status: 404 });
      }
    }
  };
}

test('site worker returns a real 404 with no-store for missing assets', async () => {
  const response = await worker.fetch(new Request('https://chesscrate.example/assets/missing-chunk.js'), createAssetsEnv(), {});
  assert.equal(response.status, 404);
  assert.match(response.headers.get('content-type') || '', /text\/plain/);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('site worker mirrors security headers on every response', async () => {
  const env = createAssetsEnv();
  const asset = await worker.fetch(new Request('https://chesscrate.example/assets/app-abc123.js'), env, {});
  assert.equal(asset.status, 200);
  assert.equal(asset.headers.get('cache-control'), 'public, max-age=31536000, immutable');
  assert.equal(asset.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(asset.headers.get('x-frame-options'), 'DENY');
  assert.equal(asset.headers.get('strict-transport-security'), 'max-age=31536000; includeSubDomains');
  assert.equal(asset.headers.get('cross-origin-opener-policy'), 'same-origin');
  assert.equal(asset.headers.get('cross-origin-embedder-policy'), 'credentialless');
  assert.match(asset.headers.get('content-security-policy') || '', /default-src 'self'/);
  assert.match(asset.headers.get('content-security-policy') || '', /script-src 'self' 'wasm-unsafe-eval'/);

  const spa = await worker.fetch(new Request('https://chesscrate.example/analysis'), env, {});
  assert.equal(spa.status, 200);
  assert.match(spa.headers.get('content-type') || '', /text\/html/);
  assert.equal(spa.headers.get('cache-control'), 'public, max-age=0, must-revalidate');
  assert.match(spa.headers.get('content-security-policy') || '', /frame-ancestors 'none'/);

  const sw = await worker.fetch(new Request('https://chesscrate.example/sw.js'), env, {});
  assert.equal(sw.status, 200);
  assert.equal(sw.headers.get('cache-control'), 'no-cache');
  assert.match(sw.headers.get('content-security-policy') || '', /default-src 'self'/);
});
