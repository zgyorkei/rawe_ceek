// The app's PWA, stated once for pwa-kit: the manifest, the head tags and the worker all come from this.
import { definePwa } from 'pwa-kit';
import { APP } from './app.config';

export default definePwa({
  app: APP.name,
  name: APP.title,
  shortName: APP.title,
  description: `${APP.title}, on the phone and as an app window on the PC.`,
  lang: 'en',
  themeColor: '#1f2a24',
  backgroundColor: '#f4f1ea',
  // The icons (RW.ICON.MAKE): PNGs rendered from the vector sources public/icon.svg and public/icon-maskable.svg by
  // `npm run icons` (scripts/icons.mjs), at the two sizes browsers ask for before they offer the install, and the
  // maskable one with its safe zone. The SVG follows as the sharp one at any size. Windows and Android install from the
  // PNGs; a generic or blank icon means a path here that answers index.html (vercel.json) or a PNG not rendered.
  icons: [
    { src: '/icon-192.png', size: 192, purpose: 'any', type: 'image/png' },
    { src: '/icon-512.png', size: 512, purpose: 'any', type: 'image/png' },
    { src: '/icon-maskable-512.png', size: 512, purpose: 'maskable', type: 'image/png' },
    { src: '/icon.svg', size: 512, purpose: 'any', type: 'image/svg+xml' },
  ],
  // iPhone and iPad take no SVG for the home screen: a 180 px PNG with no transparency.
  appleTouchIcon: '/apple-touch-icon.png',
  // The installed app's right-click list (the taskbar, the Start menu). Each url is a route of src/lib/nav.ts. The icon
  // is the 96 px PNG (Android takes no SVG for a shortcut); public/icon-series.svg is its source.
  quickActions: [
    { name: 'Series', shortName: 'Series', description: 'The series and their calendars', url: '/series', icon: '/icon-series-96.png' },
  ],
  // A launch into the open window moves it (src/lib/launch.ts) instead of opening a second one.
  launchHandler: ['navigate-existing', 'auto'],
});
