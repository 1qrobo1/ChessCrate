import crypto from 'node:crypto';

export function sha256Buffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

export function normalizedFen4(fen) {
  const parts = String(fen || '').trim().split(/\s+/);
  if (parts.length < 4) return parts.join(' ');
  return parts.slice(0, 4).join(' ');
}
