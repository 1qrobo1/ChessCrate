// Browser console noise that is not an application defect.
//
// Cloudflare Web Analytics (installed in apps/web/index.html) posts its RUM
// beacon to https://cloudflareinsights.com/cdn-cgi/rum. That endpoint answers
// the CORS preflight with an Access-Control-Allow-Origin that omits the port
// (e.g. "http://127.0.0.1" for a page served from "http://127.0.0.1:5173"), so
// on a ported loopback origin both Chromium and Firefox reject the beacon POST
// and log a CORS console error plus its paired "net::ERR_FAILED" resource
// error. Production origins are portless (https://chesscrate.1qrobo1.workers.dev)
// and receive an exact Access-Control-Allow-Origin, so the beacon works there.
//
// Only those two messages, and only on loopback origins, are ignored. Every
// other console error (including CSP and COEP violations) stays fatal.

const RUM_ENDPOINT = 'cloudflareinsights.com/cdn-cgi/rum';
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost']);
const PAIRED_FAILED_RESOURCE = /^Failed to load resource: net::ERR_FAILED\b/i;

export function isLoopbackOrigin(pageUrl) {
  try {
    return LOOPBACK_HOSTS.has(new URL(pageUrl).hostname);
  } catch (_error) {
    return false;
  }
}

// Page URL is the origin the error was logged from; messageText is the raw
// Playwright console message text. Chromium names the endpoint in its CORS
// messages ("Access to XMLHttpRequest at 'https://cloudflareinsights.com/...'"
// and "Access to resource at ..."), Firefox names it in
// "Cross-Origin Request Blocked: ... reading the remote resource at ...".
export function isCloudflareRumConsoleNoise(messageText, pageUrl) {
  if (!isLoopbackOrigin(pageUrl)) return false;
  const text = String(messageText || '').trim();
  if (text.includes(RUM_ENDPOINT)) return true;
  return PAIRED_FAILED_RESOURCE.test(text);
}
