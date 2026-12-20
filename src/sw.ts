// The service worker, from pwa-kit: built into dist/sw.js by pwa-kit's Vite plugin (vite.config.ts) with the build's
// file list and version. It precaches the shell, answers navigations network first (the cached page offline) and
// waits for the page's Reload before a new version takes over. Notifications (RW.NOTIFY): a push is read as
// { title, body, tag, url } and shown; a tap opens its day in the app's open window, else in a new one. The
// notification's icon and badge are PNGs (RW.ICON.MAKE: a notification takes no SVG), rendered by scripts/icons.mjs.
import { startServiceWorker } from 'pwa-kit/sw';
import pwa from '../pwa.config';

startServiceWorker(pwa, { notifications: { title: pwa.name, icon: '/icon-192.png', badge: '/favicon-32.png' } });
