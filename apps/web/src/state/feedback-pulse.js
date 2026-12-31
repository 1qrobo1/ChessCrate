// Passive, low-friction contextual feedback state & privacy-safe sender.
// Reuses the existing `/api/feedback` endpoint via `submitFeedback` with a
// strict 7-day per-surface cooldown and zero PII leakage.

import { submitFeedback } from '../api/client.js';

export const FEEDBACK_PULSE_STORAGE_KEY = 'chesscrate.feedbackPulse.v1';
export const FEEDBACK_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

const SURFACE_CATEGORY = Object.freeze({
  review: 'eval-move-label',
  endgames: 'eval-move-label',
  audit: 'confusing-ux',
  openings: 'confusing-ux',
  'blunder-fix': 'confusing-ux',
  coach: 'feature-idea'
});

const PII_KEY_RE = /(api[\s_-]?key|apikey|token|secret|password|authorization|cookie|email|pgn|prompt|question|username|player|white|black|opponent)/i;

function readStore(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage?.getItem) return {};
  try {
    const parsed = JSON.parse(storage.getItem(FEEDBACK_PULSE_STORAGE_KEY) || '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch (_error) {
    return {};
  }
}

function writeStore(store, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage?.setItem) return;
  try {
    storage.setItem(FEEDBACK_PULSE_STORAGE_KEY, JSON.stringify(store));
  } catch (_error) {
    /* Quietly ignore storage quota / private mode failures. */
  }
}

/**
 * Returns true if the given surface is within its 7-day dismissal/vote cooldown.
 */
export function isFeedbackOnCooldown(surface, { now = Date.now(), storage } = {}) {
  const key = String(surface || '').trim().toLowerCase();
  if (!key) return true;
  const store = readStore(storage);
  const entry = store[key];
  if (!entry || !Number.isFinite(Number(entry.ts))) return false;
  return (now - Number(entry.ts)) < FEEDBACK_COOLDOWN_MS;
}

export function dismissFeedbackSurface(surface, { now = Date.now(), storage } = {}) {
  const key = String(surface || '').trim().toLowerCase();
  if (!key) return;
  const store = readStore(storage);
  store[key] = { action: 'dismiss', ts: now };
  writeStore(store, storage);
}

/**
 * Strip any PII, secrets, usernames, PGNs, or prompt text from diagnostic context.
 */
export function sanitizePulseContext(rawContext) {
  if (!rawContext || typeof rawContext !== 'object' || Array.isArray(rawContext)) return {};
  const clean = {};
  for (const [rawKey, rawVal] of Object.entries(rawContext)) {
    const key = String(rawKey || '').trim();
    if (!key || PII_KEY_RE.test(key)) continue;
    if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
      clean[key] = rawVal;
    } else if (typeof rawVal === 'boolean') {
      clean[key] = rawVal;
    } else if (typeof rawVal === 'string') {
      const trimmed = rawVal.trim().slice(0, 80);
      if (trimmed && !/^sk-/i.test(trimmed) && !/bearer\s+/i.test(trimmed)) {
        clean[key] = trimmed;
      }
    } else if (Array.isArray(rawVal)) {
      const safeArr = rawVal
        .filter((item) => typeof item === 'string' && item.trim() && !PII_KEY_RE.test(item))
        .map((item) => item.trim().slice(0, 40))
        .slice(0, 8);
      if (safeArr.length) clean[key] = safeArr;
    }
  }
  return clean;
}

export function buildFeedbackPulsePayload({ surface, vote, note = '', context = {}, route = '' } = {}) {
  const cleanSurface = String(surface || 'general').trim().toLowerCase();
  const cleanVote = vote === 'down' ? 'down' : 'up';
  const cleanNote = String(note || '').trim().slice(0, 500);
  const safeContext = sanitizePulseContext(context);
  const ctxSummary = Object.keys(safeContext).length ? ` ${JSON.stringify(safeContext)}` : '';
  const voteLabel = cleanVote === 'up' ? 'THUMBS UP' : 'THUMBS DOWN';
  const message = `[Pulse:${cleanSurface}] ${voteLabel}${cleanNote ? ` — ${cleanNote}` : ''}${ctxSummary}`.slice(0, 1950);
  const category = cleanVote === 'down' && cleanSurface === 'coach'
    ? 'confusing-ux'
    : (SURFACE_CATEGORY[cleanSurface] || 'feature-idea');
  return {
    category,
    message,
    metadata: {
      route: String(route || (typeof window !== 'undefined' ? window.location.pathname : '/') || '/').slice(0, 120),
      viewport: typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : 'unknown',
      pwaStandalone: false,
      appVersion: 'pulse-v1'
    }
  };
}

/**
 * Records a pulse vote locally (starting the 7-day cooldown) and quietly posts
 * to `/api/feedback`. Never throws when offline or unconfigured.
 */
export async function sendFeedbackPulse({
  surface,
  vote,
  note = '',
  context = {},
  route = '',
  now = Date.now(),
  storage,
  sendFn = submitFeedback
} = {}) {
  const key = String(surface || '').trim().toLowerCase();
  if (key) {
    const store = readStore(storage);
    store[key] = { action: vote === 'down' ? 'down' : 'up', ts: now };
    writeStore(store, storage);
  }
  const payload = buildFeedbackPulsePayload({ surface: key, vote, note, context, route });
  try {
    await sendFn(payload);
    return { ok: true, sent: true };
  } catch (_error) {
    return { ok: true, sent: false };
  }
}
