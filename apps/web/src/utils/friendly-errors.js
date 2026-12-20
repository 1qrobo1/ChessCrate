// Plain-language error mapping shared by browser data loaders and pages.
// Never show raw JSON, parser grammar, or stack traces to a player.

const RAW_JSON_PATTERN = /failed to execute ['"]?json['"]? on ['"]?response|unexpected end of json input|unexpected token .+ in json|is not valid json|json\.parse|unexpected non-json response|response body is empty/i;
const RAW_PARSER_PATTERN = /expected .*(?:brace comment|end of input|game termination marker|move number|rest of line comment|standard algebraic|file|rank|square)|unexpected (?:character|token|move|end)|invalid (?:fen|pgn)|syntaxerror|parse error/i;
const RAW_RUNTIME_PATTERN = /cannot read propert|is not a function|undefined is not|typeerror:|referenceerror:|failed to execute '[^']+' on '[^']+'/i;
const NETWORK_PATTERN = /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_network|err_internet_disconnected|econnrefused|enotfound|network is unreachable|offline/i;
const DEFAULT_REQUEST_ERROR = 'Could not complete that request. Check your connection and try again.';

function rawMessage(error) {
  if (typeof error === 'string') return error.trim();
  return String(error?.message || error || '').trim();
}

export function isRawTechnicalError(value) {
  const raw = rawMessage(value);
  if (!raw) return false;
  return RAW_JSON_PATTERN.test(raw) || RAW_PARSER_PATTERN.test(raw) || RAW_RUNTIME_PATTERN.test(raw);
}

export function friendlyErrorMessage(error, fallback = DEFAULT_REQUEST_ERROR, options = {}) {
  const raw = rawMessage(error);
  const name = String(error?.name || '');
  const status = Number(error?.status);
  if (name === 'AbortError' || /^(?:aborted|cancelled|canceled)$/i.test(raw)) return 'The request was cancelled.';
  if (!raw) return fallback;
  if (status === 429 || /rate.?limit|too many requests|\b429\b/i.test(raw)) {
    return 'The service is busy right now. Wait a moment and try again.';
  }
  if (status === 404 || /^No .+ account named/i.test(raw)) return raw || 'We could not find that account.';
  if (isRawTechnicalError(raw)) return fallback;
  if (name === 'TypeError' || NETWORK_PATTERN.test(raw)) {
    const provider = String(options?.provider || '').toLowerCase();
    const isOnline = typeof options?.isOnline === 'boolean'
      ? options.isOnline
      : (typeof navigator === 'undefined' || navigator.onLine !== false);
    if (provider === 'chesscom' && isOnline) {
      return 'Chess.com blocked or could not be reached from this network (common on VPNs, strict ad/privacy blockers, or cloud IPs). Try disabling your VPN, importing from Lichess, or pasting a PGN.';
    }
    return 'You appear to be offline or the service could not be reached. Check your connection and try again.';
  }
  if (/timeout|timed out/i.test(raw)) return 'The request took too long. Check your connection and try again.';
  if (/\bHTTP\s*[45]\d\d\b|\bstatus\s*[45]\d\d\b/i.test(raw)) return fallback;
  return raw;
}

export function friendlyPgnFenError(error, kind = 'game', fallback = '') {
  const raw = rawMessage(error);
  const isFen = kind === 'fen' || /\bfen\b/i.test(raw);
  if (isFen) {
    return 'That FEN is not a valid chess position. Check the board layout, side to move, castling rights, and move counters.';
  }
  if (kind === 'pgn' || kind === 'game' || /pgn|move|brace|algebraic|termination|notation|game/i.test(raw)) {
    return fallback || 'Could not read the moves in that PGN. Check that it uses standard chess notation and try again.';
  }
  return friendlyErrorMessage(error, fallback || 'Could not read that chess input. Check it and try again.');
}

export function friendlyOfflineMessage(label = 'the service') {
  return `Could not reach ${label}. Check your connection and try again.`;
}
