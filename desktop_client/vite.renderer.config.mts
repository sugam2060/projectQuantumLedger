import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Strict Content Security Policy for the packaged renderer (loaded from file://,
 * where response headers can't be set). In development the main process sends
 * a looser policy as a header instead, because Vite HMR needs inline scripts
 * and a websocket. The renderer never talks to the backend directly: every
 * request goes through the main process, so `connect-src` stays `'self'`.
 */
const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-src 'none'",
].join('; ');

const productionCsp = (): Plugin => ({
  name: 'fortis-production-csp',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: PRODUCTION_CSP,
      },
      injectTo: 'head-prepend',
    },
  ],
});

// https://vitejs.dev/config
export default defineConfig({
  plugins: [react(), tailwindcss(), productionCsp()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src/renderer'),
      '@shared': path.resolve(import.meta.dirname, 'src/types/shared'),
    },
  },
});
