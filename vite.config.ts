/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';
import { pwa } from 'pwa-kit/vite';
import { APP } from './app.config';
import pwaConfig from './pwa.config';

// Only VITE_ variables reach the page (the Firebase web config, which is public). A server key (EXAMPLE_API_KEY and
// the like) is read at run time by api/ on Vercel and by server.ts here, never defined into the page.
export default defineConfig({
  plugins: [
    react(),
    // the manifest, the head tags and dist/sw.js from pwa-kit (pwa.config.ts, src/sw.ts); the corner pictures (about
    // 2 MB, scripts/circuit-art.mjs) are decoration fetched when a day shows them, never precached. Every icon is served
    // under a name that carries its content (/app-icons/, PWAKIT.ICONS.HASHED); the notification's icon (src/sw.ts) names
    // the plain file, so that one's plain copy stays in the precache too
    pwa({ config: pwaConfig, worker: path.resolve(import.meta.dirname, 'src/sw.ts'), skip: [/^corners\//], keepPlainIcons: ['/icon-192.png'] }),
  ],
  // the app's fixed origin on this PC: http://127.0.0.1:<port>, never another port
  server: { host: '127.0.0.1', port: APP.port, strictPort: true },
  preview: { host: '127.0.0.1', port: APP.port, strictPort: true },
  test: {
    include: ['test/**/*.test.ts'],
  },
});
