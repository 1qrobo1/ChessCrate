// Yields to the browser event loop without the nested-timer clamp that
// setTimeout(0) chains hit in Firefox and Chromium (where each yield can cost
// several milliseconds, adding up over hundreds of chunks). Prefer
// scheduler.yield(), then a reused MessageChannel, and fall back to setTimeout
// outside the browser (Node unit tests).
let channel = null;
const waiters = [];

function browserChannel() {
  if (channel) return channel;
  if (typeof MessageChannel !== 'function') return null;
  channel = new MessageChannel();
  channel.port1.onmessage = () => {
    const resolve = waiters.shift();
    if (resolve) resolve();
  };
  return channel;
}

export function yieldToEventLoop() {
  if (typeof window !== 'undefined') {
    if (typeof globalThis.scheduler?.yield === 'function') {
      return globalThis.scheduler.yield();
    }
    const ch = browserChannel();
    if (ch) {
      return new Promise((resolve) => {
        waiters.push(resolve);
        ch.port2.postMessage(0);
      });
    }
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}
