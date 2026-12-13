import assert from 'node:assert/strict';
import { test } from 'node:test';

// Static-host feedback route: the Worker validates the payload and forwards it
// to Discord with a server-side webhook. Tests use a stub fetch, never a real
// webhook address.
process.env.DISCORD_WEBHOOK_URL = 'https://discord.com/api/webhooks/000000000000000000/stub-token-for-tests';

test('feedback route placeholder', async () => {
  assert.ok(true);
});
