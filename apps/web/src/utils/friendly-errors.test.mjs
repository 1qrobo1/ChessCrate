import test from 'node:test';
import assert from 'node:assert/strict';
import {
  friendlyErrorMessage,
  friendlyOfflineMessage,
  friendlyPgnFenError,
  isRawTechnicalError
} from './friendly-errors.js';

test('friendlyErrorMessage hides raw JSON parse failures', () => {
  const raw = new SyntaxError("Failed to execute 'json' on 'Response': Unexpected end of JSON input");
  const message = friendlyErrorMessage(raw, 'Could not sync with Chess.com.');
  assert.equal(message, 'Could not sync with Chess.com.');
  assert.equal(isRawTechnicalError(raw), true);
});

test('friendlyErrorMessage maps network and offline failures to plain language', () => {
  const offline = new TypeError('Failed to fetch');
  assert.match(friendlyErrorMessage(offline), /offline|connection/i);
  assert.equal(isRawTechnicalError(offline), false);
  assert.match(friendlyErrorMessage({ name: 'AbortError', message: 'Aborted' }), /cancelled/i);
  assert.match(friendlyErrorMessage({ status: 429, message: 'HTTP 429' }), /busy/i);
});

test('friendlyErrorMessage keeps plain player-facing messages', () => {
  assert.equal(friendlyErrorMessage('That account is already connected.'), 'That account is already connected.');
  assert.equal(friendlyErrorMessage('', 'Fallback text.'), 'Fallback text.');
  assert.equal(friendlyOfflineMessage('Lichess'), 'Could not reach Lichess. Check your connection and try again.');
});

test('friendlyPgnFenError never exposes parser grammar internals', () => {
  const raw = 'Expected brace comment, end of input, game termination marker, move number, rest of line comment, standard algebraic notation';
  assert.equal(isRawTechnicalError(raw), true);
  assert.match(friendlyPgnFenError(raw, 'pgn'), /Could not read the moves/);
  assert.doesNotMatch(friendlyPgnFenError(raw, 'pgn'), /brace comment|game termination marker|standard algebraic/i);
  assert.match(friendlyPgnFenError('bad fen', 'fen'), /not a valid chess position/i);
});
