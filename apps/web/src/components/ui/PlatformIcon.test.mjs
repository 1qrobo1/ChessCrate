import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const sourcePath = fileURLToPath(new URL('./PlatformIcon.jsx', import.meta.url));
const source = readFileSync(sourcePath, 'utf8');

test('PlatformIcon ships bundled local SVGs with no external image or favicon hotlinks', () => {
  assert.match(source, /<svg/);
  assert.match(source, /viewBox="0 0 24 24"/);
  assert.doesNotMatch(source, /\bhref\s*=/i);
  assert.doesNotMatch(source, /\bxlinkHref\b/i);
  assert.doesNotMatch(source, /<image\b/i);
  assert.doesNotMatch(source, /\bfetch\s*\(/);
  assert.doesNotMatch(source, /url\(/i);
  // The only absolute URL is the SVG XML namespace, not a network request.
  const urls = source.match(/https?:\/\/[^\s"'<>]+/g) || [];
  assert.ok(urls.every((url) => url === 'http://www.w3.org/2000/svg'), `unexpected external URLs: ${urls.join(', ')}`);
});

test('PlatformIcon keeps accessible labels, titles, sizes 14–20px, and existing test ids', () => {
  assert.match(source, /platform-icon-\$\{id\}/);
  assert.match(source, /data-testid=\{`platform-icon-\$\{id\}`\}/);
  assert.match(source, /role=\{decorative \? undefined : 'img'\}/);
  assert.match(source, /aria-label=\{decorative \? undefined : accessibleLabel\}/);
  assert.match(source, /title=\{decorative \? undefined : title \|\| accessibleLabel\}/);
  assert.match(source, /\{!decorative && <title>\{accessibleLabel\}<\/title>\}/);
  assert.match(source, /aria-hidden=\{decorative \? 'true' : undefined\}/);
  assert.match(source, /Math\.max\(14, Math\.min\(20, Number\(size\) \|\| 16\)\)/);
  assert.match(source, /width=\{pixels\}/);
  assert.match(source, /height=\{pixels\}/);
});

test('PlatformIcon normalises both providers and uses a green Chess.com pawn and currentColor Lichess knight', () => {
  assert.match(source, /provider === 'chesscom' \|\| provider === 'chess\.com'/);
  assert.match(source, /provider === 'lichess' \|\| provider === 'lichess\.org'/);
  assert.match(source, /label: 'Chess\.com'/);
  assert.match(source, /label: 'Lichess'/);
  // Chess.com emblem has the green pawn mark; Lichess knight inherits currentColor.
  assert.match(source, /#81B64C/);
  assert.match(source, /platform-icon-\$\{id\}/);
  assert.match(source, /fill="currentColor"/);
});
