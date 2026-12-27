// Google Search Console HTML-file verification. Cloudflare static assets
// redirect /file.html to /file by default, so the Worker answers this exact
// path directly with the verification body.
const SEARCH_CONSOLE_VERIFICATION = Object.freeze({
  '/google4da885b129eac811.html': 'google-site-verification: google4da885b129eac811.html'
});

const FEEDBACK_CATEGORIES = Object.freeze({
  bug: { label: 'Bug', color: 0xef4444 },
  'confusing-ux': { label: 'Confusing UX', color: 0xf59e0b },
  'eval-move-label': { label: 'Eval / Move Label', color: 0x38bdf8 },
  'feature-idea': { label: 'Feature Idea', color: 0x34d399 }
});
const FEEDBACK_WINDOW_MS = 10 * 60 * 1000;
const FEEDBACK_MAX_PER_WINDOW = 5;
const FEEDBACK_MAX_IP_ENTRIES = 1000;
const feedbackRateBuckets = new Map();

// Guarded Game Review classifier feedback (type: "classifier-failure").
const CLASSIFIER_EXPECTED_GRADES = Object.freeze({
  'false-brilliant': 'False Brilliant',
  'missed-brilliant': 'Missed Brilliant',
  'wrong-blunder': 'Wrong Blunder / Miss',
  'explanation-off': 'Explanation feels off'
});
const CLASSIFIER_ASSIGNED_GRADES = new Set([
  'brilliant', 'great', 'only-move', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder'
]);
const CLASSIFIER_CRUSHING_EVAL_PAWNS = 8.0;
const CLASSIFIER_PGN_LIMIT = 24_000;

function truncateText(value, max) {
  const text = String(value ?? '');
  return text.length > max ? text.slice(0, max) + '…' : text;
}

function finiteOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function sanitizeClassifierPayload(body) {
  const expectedGrade = String(body.expectedGrade || '').trim().toLowerCase();
  if (!Object.prototype.hasOwnProperty.call(CLASSIFIER_EXPECTED_GRADES, expectedGrade)) {
    return { ok: false, error: 'Classifier feedback has an unknown expected grade.' };
  }
  const assignedGrade = String(body.assignedGrade || '').trim().toLowerCase();
  if (!CLASSIFIER_ASSIGNED_GRADES.has(assignedGrade)) {
    return { ok: false, error: 'Classifier feedback has an unknown assigned grade.' };
  }
  // Context-aware gates mirror the client so junk brilliant reports never reach
  // the webhook: False Brilliant only on a Brilliant grade; Missed Brilliant
  // only on best/great moves outside an already-crushing position.
  if (expectedGrade === 'false-brilliant' && assignedGrade !== 'brilliant') {
    return { ok: false, error: 'Classifier feedback rejected: False Brilliant applies only to a Brilliant grade.' };
  }
  const evalBefore = finiteOrNull(body.evalBefore);
  const evalAfter = finiteOrNull(body.evalAfter);
  if (expectedGrade === 'missed-brilliant') {
    if (assignedGrade !== 'best' && assignedGrade !== 'great') {
      return { ok: false, error: 'Classifier feedback rejected: Missed Brilliant applies only to a Best or Great grade.' };
    }
    if (evalBefore !== null && Math.abs(evalBefore) >= CLASSIFIER_CRUSHING_EVAL_PAWNS) {
      return { ok: false, error: 'Classifier feedback rejected: Missed Brilliant is not accepted in an already-crushing position.' };
    }
  }
  const moveSan = typeof body.moveSan === 'string' ? body.moveSan.trim() : '';
  if (!moveSan || moveSan.length > 24) {
    return { ok: false, error: 'Classifier feedback needs a valid move.' };
  }
  const fenBefore = typeof body.fenBefore === 'string' ? body.fenBefore.trim() : '';
  if (!fenBefore || fenBefore.length > 200) {
    return { ok: false, error: 'Classifier feedback needs a valid FEN before the move.' };
  }
  const rawPgn = typeof body.pgn === 'string' ? body.pgn.trim() : '';
  if (rawPgn.length > CLASSIFIER_PGN_LIMIT) {
    return { ok: false, error: 'Attached game PGN is too large (max 24 KB).' };
  }
  const plyNumber = finiteOrNull(body.ply);
  const ply = plyNumber === null ? null : Math.max(0, Math.min(10_000, Math.trunc(plyNumber)));
  const bestMove = typeof body.bestMove === 'string' ? body.bestMove.trim().slice(0, 16) : '';
  const pv = Array.isArray(body.pv)
    ? body.pv.filter((move) => typeof move === 'string' && move).slice(0, 24).map((move) => move.slice(0, 12))
    : [];
  const explanation = typeof body.explanation === 'string' ? body.explanation.trim().slice(0, 2000) : '';
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : '';
  const route = String(body.route || '/').trim().slice(0, 120) || '/';
  const viewport = String(body.viewport || 'unknown').trim().slice(0, 40) || 'unknown';
  let signal = body.signal === 'HIGH' ? 'HIGH' : 'LOW';
  if (expectedGrade === 'false-brilliant') signal = 'HIGH';
  else if (expectedGrade !== 'missed-brilliant') signal = 'LOW';
  return {
    ok: true,
    payload: {
      expectedGrade,
      assignedGrade,
      signal,
      ply,
      moveSan,
      fenBefore,
      pgn: rawPgn,
      evalBefore,
      evalAfter,
      bestMove,
      sacrificeDetected: body.sacrificeDetected === true,
      pv,
      explanation,
      note,
      route,
      viewport
    }
  };
}

function json(status, data, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      ...extraHeaders
    }
  });
}

function checkFeedbackRateLimit(ipKey, now = Date.now()) {
  const key = String(ipKey || 'unknown').slice(0, 80);
  const cutoff = now - FEEDBACK_WINDOW_MS;
  const existing = feedbackRateBuckets.get(key) || [];
  const recent = existing.filter((ts) => ts > cutoff);
  if (recent.length >= FEEDBACK_MAX_PER_WINDOW) {
    feedbackRateBuckets.set(key, recent);
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((recent[0] + FEEDBACK_WINDOW_MS - now) / 1000)) };
  }
  recent.push(now);
  feedbackRateBuckets.delete(key);
  feedbackRateBuckets.set(key, recent);
  if (feedbackRateBuckets.size > FEEDBACK_MAX_IP_ENTRIES) {
    const oldestKey = feedbackRateBuckets.keys().next().value;
    if (oldestKey !== undefined) feedbackRateBuckets.delete(oldestKey);
  }
  return { allowed: true, retryAfterSec: 0 };
}

function sanitizeMetadata(raw) {
  const meta = raw && typeof raw === 'object' ? raw : {};
  return {
    route: String(meta.route || '/').trim().slice(0, 120) || '/',
    viewport: String(meta.viewport || 'unknown').trim().slice(0, 40) || 'unknown',
    pwaStandalone: meta.pwaStandalone === true,
    appVersion: String(meta.appVersion || 'beta').trim().slice(0, 40) || 'beta'
  };
}

async function handleFeedback(request, env) {
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return json(403, { error: 'Cross-origin feedback is not allowed.' });
    } catch (_error) {
      return json(403, { error: 'Cross-origin feedback is not allowed.' });
    }
  }

  const contentLength = Number(request.headers.get('content-length') || 0);
  if (contentLength > 64_000) return json(413, { error: 'Feedback payload is too large.' });

  let body;
  try {
    const text = await request.text();
    if (text.length > 64_000) return json(413, { error: 'Feedback payload is too large.' });
    body = JSON.parse(text);
  } catch (_error) {
    return json(400, { error: 'Invalid feedback payload.' });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json(400, { error: 'Invalid feedback payload.' });
  }

  if (typeof body.website === 'string' && body.website.trim().length > 0) {
    return json(200, { ok: true });
  }

  const clientIp = request.headers.get('cf-connecting-ip') || 'unknown';
  const rate = checkFeedbackRateLimit(clientIp);
  if (!rate.allowed) {
    return json(429, { error: 'Too many feedback submissions. Please wait a few minutes before sending another.' }, { 'retry-after': String(rate.retryAfterSec) });
  }

  if (body.type === 'classifier-failure') {
    return handleClassifierFeedback(body, env);
  }

  const categoryKey = String(body.category || '').trim().toLowerCase();
  const categoryInfo = FEEDBACK_CATEGORIES[categoryKey];
  if (!categoryInfo) return json(400, { error: 'Choose a valid feedback category.' });

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (message.length < 5 || message.length > 2000) {
    return json(400, { error: 'Feedback message must be between 5 and 2000 characters.' });
  }

  const contact = typeof body.contact === 'string' ? body.contact.trim().slice(0, 120) : '';
  const rawPgn = typeof body.pgn === 'string' ? body.pgn.trim() : '';
  if (rawPgn.length > 24_000) {
    return json(413, { error: 'Attached game PGN is too large (max 24 KB).' });
  }

  const metadata = sanitizeMetadata(body.metadata);
  const fields = [
    { name: 'Category', value: categoryInfo.label, inline: true },
    { name: 'Route', value: `\`${metadata.route}\``, inline: true },
    { name: 'Viewport', value: `\`${metadata.viewport}\``, inline: true },
    { name: 'PWA Standalone', value: metadata.pwaStandalone ? 'Yes' : 'No', inline: true },
    { name: 'Version', value: `\`${metadata.appVersion}\``, inline: true }
  ];
  if (contact) fields.push({ name: 'Contact', value: contact, inline: true });
  if (rawPgn) {
    const snippet = rawPgn.length > 900 ? `${rawPgn.slice(0, 900)}…` : rawPgn;
    fields.push({ name: 'Attached PGN', value: `\`\`\`pgn\n${snippet.replace(/```/g, "'''")}\n\`\`\``, inline: false });
  }

  const discordPayload = {
    username: 'ChessCrate Beta Feedback',
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: `[Beta Feedback] ${categoryInfo.label}`,
        description: message,
        color: categoryInfo.color,
        fields,
        timestamp: new Date().toISOString()
      }
    ]
  };

  return deliverWebhook(env, discordPayload, {
    tag: '[feedback]',
    data: {
      category: categoryInfo.label,
      message,
      contact: contact || null,
      hasPgn: Boolean(rawPgn),
      metadata
    }
  });
}

function handleClassifierFeedback(body, env) {
  const sanitized = sanitizeClassifierPayload(body);
  if (!sanitized.ok) return json(400, { error: sanitized.error });
  const payload = sanitized.payload;
  const label = CLASSIFIER_EXPECTED_GRADES[payload.expectedGrade];
  const fields = [
    { name: 'Move', value: `\`${payload.moveSan}\` (ply ${payload.ply ?? '?'})`, inline: true },
    { name: 'Grade', value: `Assigned \`${payload.assignedGrade}\` → expected \`${payload.expectedGrade}\``, inline: true },
    { name: 'Signal', value: payload.signal, inline: true },
    { name: 'Eval before → after', value: `${payload.evalBefore ?? 'n/a'} → ${payload.evalAfter ?? 'n/a'} pawns`, inline: true },
    { name: 'Best move', value: payload.bestMove ? `\`${payload.bestMove}\`` : 'n/a', inline: true },
    { name: 'Sacrifice detected', value: payload.sacrificeDetected ? 'Yes' : 'No', inline: true },
    { name: 'Route', value: `\`${payload.route}\``, inline: true },
    { name: 'Viewport', value: `\`${payload.viewport}\``, inline: true }
  ];
  if (payload.note) fields.push({ name: 'Note', value: truncateText(payload.note, 1000), inline: false });
  if (payload.explanation) fields.push({ name: 'Shown explanation', value: truncateText(payload.explanation, 1000), inline: false });
  fields.push({ name: 'FEN before', value: '`' + truncateText(payload.fenBefore, 1000).replace(/`/g, "'") + '`', inline: false });
  if (payload.pv.length) fields.push({ name: 'PV (UCI)', value: '`' + truncateText(payload.pv.join(' '), 1000).replace(/`/g, "'") + '`', inline: false });
  if (payload.pgn) {
    const snippet = payload.pgn.length > 900 ? `${payload.pgn.slice(0, 900)}…` : payload.pgn;
    fields.push({ name: 'PGN', value: `\`\`\`pgn\n${snippet.replace(/```/g, "'''")}\n\`\`\``, inline: false });
  }
  const discordPayload = {
    username: 'ChessCrate Beta Feedback',
    allowed_mentions: { parse: [] },
    embeds: [
      {
        title: `[Classifier Feedback] ${label} · ${payload.signal} signal`,
        description: payload.note ? payload.note : `Auto-attached move report for ${payload.moveSan} (${payload.assignedGrade} → ${payload.expectedGrade}).`,
        color: payload.signal === 'HIGH' ? 0xef4444 : 0xf59e0b,
        fields,
        timestamp: new Date().toISOString()
      }
    ]
  };
  return deliverWebhook(env, discordPayload, {
    tag: '[classifier-feedback]',
    data: {
      type: 'classifier-failure',
      signal: payload.signal,
      ply: payload.ply,
      moveSan: payload.moveSan,
      assignedGrade: payload.assignedGrade,
      expectedGrade: payload.expectedGrade,
      evalBefore: payload.evalBefore,
      evalAfter: payload.evalAfter,
      bestMove: payload.bestMove,
      sacrificeDetected: payload.sacrificeDetected,
      note: payload.note || null,
      hasPgn: Boolean(payload.pgn),
      route: payload.route,
      viewport: payload.viewport
    }
  });
}

async function deliverWebhook(env, discordPayload, consoleFallback) {
  const webhookUrl = String(env.DISCORD_WEBHOOK_URL || '').trim();
  if (!webhookUrl) {
    console.log(consoleFallback.tag, JSON.stringify(consoleFallback.data));
    return json(200, { ok: true, mode: 'console' });
  }

  let parsedWebhook;
  try {
    parsedWebhook = new URL(webhookUrl);
  } catch (_error) {
    return json(500, { error: 'Feedback webhook is misconfigured on the server.' });
  }
  if (parsedWebhook.protocol !== 'https:') {
    return json(500, { error: 'Feedback webhook must use HTTPS.' });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  try {
    const upstream = await fetch(parsedWebhook.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(discordPayload),
      signal: controller.signal
    });
    if (!upstream.ok) {
      return json(502, { error: 'Could not deliver feedback to Discord right now. Please try again.' });
    }
    return json(200, { ok: true, mode: 'discord' });
  } catch (_error) {
    return json(502, { error: 'Could not deliver feedback right now. Please try again.' });
  } finally {
    clearTimeout(timer);
  }
}

// A missing file must not fall through to the single-page-app fallback: a
// removed chunk requested by an old tab would then arrive as HTML and fail
// as a module script. Paths that look like files get a real 404 instead.
// sitemap.xml and robots.txt must come straight from the static assets with
// their declared content types; a SPA HTML fallback is always a 404 here.
const STATIC_META_FILES = Object.freeze({
  '/sitemap.xml': 'xml',
  '/robots.txt': 'text/plain'
});

function isStaticFilePath(pathname) {
  if (pathname === '/' || pathname === '/index.html') return false;
  if (pathname.startsWith('/assets/')) return true;
  const lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1);
  return /\.[a-z0-9]{1,8}$/i.test(lastSegment);
}

const SECURITY_HEADERS = Object.freeze({
  'content-security-policy': "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; connect-src 'self' https://api.chess.com https://lichess.org https://explorer.lichess.org https://generativelanguage.googleapis.com https://api.openai.com http://127.0.0.1:11434 http://localhost:11434 https://datasets-server.huggingface.co https://cloudflareinsights.com; frame-src https://www.youtube-nocookie.com; base-uri 'self'; object-src 'none'; frame-ancestors 'none'",
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
  'x-frame-options': 'DENY',
  'cross-origin-opener-policy': 'same-origin',
  'cross-origin-embedder-policy': 'credentialless'
});

function notFoundResponse() {
  return new Response('Not found', {
    status: 404,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }
  });
}

function withSecurityHeaders(response, pathname) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(name, value);
  }
  const contentType = String(headers.get('content-type') || '').toLowerCase();
  const currentCache = String(headers.get('cache-control') || '');
  const isHtmlDocument = response.status === 200 && contentType.includes('text/html');
  if (pathname.startsWith('/assets/') && response.status < 400) {
    headers.set('cache-control', 'public, max-age=31536000, immutable');
  } else if (pathname === '/sw.js') {
    headers.set('cache-control', 'no-cache');
  } else if (pathname === '/' || pathname === '/index.html' || pathname.startsWith('/stockfish/') || isHtmlDocument) {
    if (!currentCache.includes('immutable') && !currentCache.includes('no-store')) {
      headers.set('cache-control', 'public, max-age=0, must-revalidate');
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

async function assetResponse(request, env, url) {
  if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') {
    return notFoundResponse();
  }
  const response = await env.ASSETS.fetch(request);
  const requiredMetaType = STATIC_META_FILES[url.pathname];
  if (requiredMetaType) {
    const metaType = String(response.headers.get('content-type') || '').toLowerCase();
    if (response.status !== 200 || !metaType.includes(requiredMetaType)) {
      return notFoundResponse();
    }
    return response;
  }
  if (!isStaticFilePath(url.pathname)) return response;
  const contentType = String(response.headers.get('content-type') || '').toLowerCase();
  // A binding 404 is already a real 404 (keep its body as-is); only the SPA's
  // 200 text/html fallback needs to be replaced with a plain 404.
  if (response.status === 200 && contentType.includes('text/html')) {
    return notFoundResponse();
  }
  return response;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const verificationBody = SEARCH_CONSOLE_VERIFICATION[url.pathname];
    let response;
    if (verificationBody !== undefined && (request.method === 'GET' || request.method === 'HEAD')) {
      response = new Response(request.method === 'HEAD' ? null : verificationBody, {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' }
      });
    } else if (url.pathname === '/api/feedback') {
      if (request.method === 'OPTIONS') {
        response = new Response(null, { status: 204, headers: { allow: 'POST, OPTIONS' } });
      } else if (request.method !== 'POST') {
        response = json(405, { error: 'Method not allowed.' }, { allow: 'POST' });
      } else {
        response = await handleFeedback(request, env);
      }
    } else if (url.pathname.startsWith('/api/')) {
      response = json(404, { error: 'This tool is not available on the hosted site.' });
    } else {
      response = await assetResponse(request, env, url);
    }
    return withSecurityHeaders(response, url.pathname);
  }
};
