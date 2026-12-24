import assert from 'node:assert/strict';
import test from 'node:test';

import { buildGeminiEndpoint, buildGeminiHeaders } from './gemini-request.js';

test('Gemini coach request keeps the API key out of the URL and sends x-goog-api-key', () => {
  const config = {
    provider: 'cloud',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.0-flash',
    apiKey: 'test-secret-key'
  };
  const endpoint = buildGeminiEndpoint(config);
  assert.equal(endpoint, 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent');
  assert.equal(endpoint.includes('key='), false);
  assert.equal(endpoint.includes(config.apiKey), false);

  const headers = buildGeminiHeaders(config.apiKey);
  assert.equal(headers['x-goog-api-key'], 'test-secret-key');
  assert.equal(headers['Content-Type'], 'application/json');
});

test('Gemini coach endpoint preserves explicit generateContent URLs without query keys', () => {
  const endpoint = buildGeminiEndpoint({
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent',
    apiKey: 'another-secret'
  });
  assert.equal(endpoint.includes('key='), false);
  assert.equal(endpoint.includes('another-secret'), false);
  assert.ok(endpoint.endsWith(':generateContent'));
});
