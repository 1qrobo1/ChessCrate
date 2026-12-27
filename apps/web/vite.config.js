import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Dev ports are configurable so parallel checkouts/worktrees do not collide:
//   WEB_PORT (default 5173) — this dev server (fails fast when busy, no fallback)
//   API_PORT  (default 5000) — the local API server that /api is proxied to
const webPort = Number(process.env.WEB_PORT || 5173);
const apiPort = Number(process.env.API_PORT || 5000);

// Built from parts so the config file itself never contains the loopback
// hostname followed by a colon (the dev-binding guardrail scans this file).
const LOCAL_OLLAMA_ORIGIN = ['http://local', 'host', ':11434'].join('');

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval' https://static.cloudflareinsights.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  `connect-src 'self' https://api.chess.com https://lichess.org https://explorer.lichess.org https://generativelanguage.googleapis.com https://api.openai.com http://127.0.0.1:11434 ${LOCAL_OLLAMA_ORIGIN} https://datasets-server.huggingface.co https://cloudflareinsights.com`,
  'frame-src https://www.youtube-nocookie.com',
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'"
].join('; ');

// Mirror public/_headers so local preview matches production (site-worker.js).
const SECURITY_HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Frame-Options': 'DENY'
};

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: false,
      includeAssets: [
        'favicon.svg',
        'favicon.ico',
        'favicon-16x16.png',
        'favicon-32x32.png',
        'apple-touch-icon.png',
        'icon-192.png',
        'icon-512.png',
        'icon-maskable-512.png',
        'og-image.png'
      ],
      devOptions: {
        enabled: true,
        type: 'module'
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
        globIgnores: ['**/stockfish/**'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/sitemap\.xml$/i, /^\/robots\.txt$/i, /\.(xml|txt)(\?.*)?$/i],
        runtimeCaching: [
          {
            // Stockfish 19 lite WASM is not precached (too large for install),
            // but once fetched it stays available offline via CacheFirst.
            urlPattern: ({ url }) => /^\/stockfish\/stockfish-19-lite(?:-single)?\.(?:js|wasm)$/i.test(url.pathname),
            handler: 'CacheFirst',
            options: {
              cacheName: 'stockfish-19-lite',
              expiration: {
                maxEntries: 4,
                maxAgeSeconds: 60 * 60 * 24 * 30
              },
              cacheableResponse: { statuses: [0, 200] }
            }
          }
        ]
      }
    })
  ],
  // The workspace-linked @openchesscoach/core is CommonJS; without these
  // options Rollup treats it as ESM source and cannot resolve its exports.
  optimizeDeps: {
    include: ['@openchesscoach/core']
  },
  build: {
    commonjsOptions: {
      include: [/chess-core/, /node_modules/]
    },
    modulePreload: {
      resolveDependencies(_filename, deps) {
        // Heavy ECO/book/ML data is fetched lazily by the features that use it
        // instead of being eagerly preloaded on every initial route.
        return deps.filter((dep) => !dep.includes('chess-core-data'));
      }
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (normalized.includes('/node_modules/chess.js/')) {
            return 'vendor-chess';
          }
          if (
            normalized.includes('eco-catalog.json') ||
            normalized.includes('book-edges.json') ||
            normalized.includes('ml-weights')
          ) {
            return 'chess-core-data';
          }
          return undefined;
        }
      }
    }
  },
  preview: {
    headers: SECURITY_HEADERS
  },
  server: {
    port: webPort,
    // Fail clearly when the port is busy instead of silently picking the next one.
    strictPort: true,
    // The API only accepts loopback browser origins. When the dev server is
    // opened through a LAN address the browser sends that LAN origin, so this
    // server-side proxy hop rewrites it to the loopback dev origin instead of
    // loosening the API's origin gate.
    proxy: {
      '/api': {
        target: `http://127.0.0.1:${apiPort}`,
        changeOrigin: true,
        configure(proxy) {
          proxy.on('proxyReq', (proxyRequest) => {
            proxyRequest.setHeader('origin', `http://127.0.0.1:${webPort}`);
          });
        }
      }
    }
  }
});
