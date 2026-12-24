// Request shaping for the Gemini cloud coach. The API key travels only in the
// x-goog-api-key header so it never lands in URLs, logs, or browser history.
const DEFAULT_GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const DEFAULT_GEMINI_MODEL = 'gemini-2.0-flash';

export function buildGeminiEndpoint(config = {}) {
  const baseUrl = String(config?.baseUrl || DEFAULT_GEMINI_BASE_URL).replace(/\/+$/, '');
  const model = String(config?.model || DEFAULT_GEMINI_MODEL);
  const url = baseUrl.includes(':generateContent')
    ? baseUrl
    : `${baseUrl}/models/${encodeURIComponent(model)}:generateContent`;
  return url;
}

export function buildGeminiHeaders(apiKey) {
  return {
    'Content-Type': 'application/json',
    'x-goog-api-key': String(apiKey || '').trim()
  };
}
