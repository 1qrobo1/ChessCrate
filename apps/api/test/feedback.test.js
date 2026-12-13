const test = require('node:test');
const assert = require('node:assert/strict');
const { app, resetFeedbackRateLimit } = require('../src/server');

async function withServer(handler) {
  const server = await new Promise((resolve) => {
    const instance = app.listen(0, '127.0.0.1', () => resolve(instance));
  });
  try {
    return await handler(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

function sendFeedback(baseUrl, body) {
  return fetch(`${baseUrl}/api/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}

test('POST /api/feedback validates payload fields and accepts valid console-mode feedback', async () => {
  resetFeedbackRateLimit();
  const prevUrl = process.env.DISCORD_WEBHOOK_URL;
  delete process.env.DISCORD_WEBHOOK_URL;
  try {
    await withServer(async (baseUrl) => {
      const badCategory = await sendFeedback(baseUrl, { category: 'unknown', message: 'Hello world' });
      assert.equal(badCategory.status, 400);

      const shortMsg = await sendFeedback(baseUrl, { category: 'bug', message: 'hi' });
      assert.equal(shortMsg.status, 400);

      const okRes = await sendFeedback(baseUrl, {
        category: 'eval-move-label',
        message: 'Move 19 should be marked as a blunder rather than a mistake.',
        contact: 'u/chess_tester',
        pgn: '1. e4 e5 2. Nf3 Nc6 *',
        metadata: { route: '/review', viewport: '1280x720', pwaStandalone: false, appVersion: '0.9.0-beta.1' }
      });
      assert.equal(okRes.status, 200);
      const data = await okRes.json();
      assert.equal(data.ok, true);
      assert.equal(data.mode, 'console');
    });
  } finally {
    if (prevUrl !== undefined) process.env.DISCORD_WEBHOOK_URL = prevUrl;
  }
});

test('POST /api/feedback silently returns 200 for honeypot submissions without consuming rate limit', async () => {
  resetFeedbackRateLimit();
  await withServer(async (baseUrl) => {
    for (let i = 0; i < 8; i += 1) {
      const botRes = await sendFeedback(baseUrl, {
        category: 'bug',
        message: 'spam spam spam',
        website: 'https://spam.example'
      });
      assert.equal(botRes.status, 200);
      assert.equal((await botRes.json()).ok, true);
    }
  });
});

test('POST /api/feedback enforces per-IP rate limit of 5 submissions per 10 minutes', async () => {
  resetFeedbackRateLimit();
  const prevUrl = process.env.DISCORD_WEBHOOK_URL;
  delete process.env.DISCORD_WEBHOOK_URL;
  try {
    await withServer(async (baseUrl) => {
      for (let i = 0; i < 5; i += 1) {
        const res = await sendFeedback(baseUrl, {
          category: 'feature-idea',
          message: `Feature idea submission number ${i + 1}`
        });
        assert.equal(res.status, 200);
      }
      const blocked = await sendFeedback(baseUrl, {
        category: 'feature-idea',
        message: 'Sixth submission should be rate limited'
      });
      assert.equal(blocked.status, 429);
    });
  } finally {
    if (prevUrl !== undefined) process.env.DISCORD_WEBHOOK_URL = prevUrl;
  }
});

test('POST /api/feedback forwards formatted Discord embed when DISCORD_WEBHOOK_URL is configured', async () => {
  resetFeedbackRateLimit();
  const prevUrl = process.env.DISCORD_WEBHOOK_URL;
  const origFetch = global.fetch;
  let captured = null;
  process.env.DISCORD_WEBHOOK_URL = 'https://discord.com/api/webhooks/12345/fake-token';

  try {
    await withServer(async (baseUrl) => {
      global.fetch = async (url, options) => {
        if (String(url).startsWith('https://discord.com/api/webhooks/')) {
          captured = { url: String(url), body: JSON.parse(options.body) };
          return new Response(null, { status: 204 });
        }
        return origFetch(url, options);
      };

      const res = await sendFeedback(baseUrl, {
        category: 'bug',
        message: 'Board flickered after rapid resize.',
        contact: 'tester#1234',
        pgn: '1. e4 e5 *',
        metadata: { route: '/review', viewport: '375x812', pwaStandalone: true, appVersion: '0.9.0-beta.1' }
      });
      assert.equal(res.status, 200);
      const data = await res.json();
      assert.equal(data.mode, 'discord');
      assert.ok(captured);
      assert.deepEqual(captured.body.allowed_mentions, { parse: [] });
      assert.equal(captured.body.embeds[0].title, '[Beta Feedback] Bug');
      assert.equal(captured.body.embeds[0].description, 'Board flickered after rapid resize.');
      assert.ok(captured.body.embeds[0].fields.some((f) => f.name === 'Attached PGN'));
    });
  } finally {
    global.fetch = origFetch;
    if (prevUrl === undefined) delete process.env.DISCORD_WEBHOOK_URL;
    else process.env.DISCORD_WEBHOOK_URL = prevUrl;
  }
});
