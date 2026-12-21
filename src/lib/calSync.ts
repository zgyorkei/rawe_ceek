import { useSyncExternalStore } from 'react';
import { feedSecretStore } from './feedSecret';
import { SERIES_IDS, SERIES_NAMES, type SeriesId } from './ids';
import { viteEnv } from './viteEnv';

// RW.CAL-SYNC, the page's side: the one-click links that subscribe the user's own calendar to a series' feed (or to
// all the series he shows), and the calendar app they open, picked once per device. The feeds are lib/cal/feed.ts;
// how often each calendar app fetches them is docs/research/RW.CAL-SYNC.md. RW.CAL-SYNC.FEED-PRIVATE: the feed is behind
// a secret link, so each link is built here, on this device, from the secret kept on it (src/lib/feedSecret.ts); the
// secret is never in the page's code or sent to the site.

export type CalApp = 'google' | 'apple' | 'outlook';

export const CAL_APPS: readonly { id: CalApp; label: string }[] = [
  { id: 'google', label: 'Google Calendar' },
  { id: 'apple', label: 'Apple Calendar or the Outlook app' },
  { id: 'outlook', label: 'Outlook.com' },
];

/** How fresh each app keeps a subscribed calendar (RW.CAL-SYNC.md, section 2), said in the menu under the buttons. */
export const REFRESH_NOTE: Record<CalApp, string> = {
  google: 'Google Calendar fetches a subscribed calendar at its own pace, about every 8 to 24 hours, so a late time change can reach it late.',
  apple: 'Apple Calendar fetches it as often as its setting says (on a Mac: Get Info, Auto-refresh; on an iPhone: Settings, Calendar, Accounts, Fetch New Data). The Outlook app fetches it every few hours.',
  outlook: 'Outlook.com fetches it about every 3 to 6 hours, Microsoft says, and it can take more than 24 hours, so a late time change can reach it late.',
};
export const LATEST_NOTE = 'The calendar here and its notifications always have the latest time.';

/** The feed's path: `/api/cal/<secret>/f1.ics`, `/api/cal/<secret>/wec.ics?wec=lmgt3`, `/api/cal/<secret>/all.ics?series=f1,f2`. */
export function feedPath(name: SeriesId | 'all', opts: { series?: readonly SeriesId[]; wecClass: 'hypercar' | 'lmgt3'; secret: string }): string {
  const q = new URLSearchParams();
  if (name === 'all') {
    const series = SERIES_IDS.filter((id) => (opts.series ?? SERIES_IDS).includes(id));
    if (series.length !== SERIES_IDS.length) q.set('series', series.join(','));
  }
  if ((name === 'wec' || (name === 'all' && (opts.series ?? SERIES_IDS).includes('wec'))) && opts.wecClass === 'lmgt3') q.set('wec', 'lmgt3');
  const query = q.toString().replace(/%2C/g, ',');
  return `/api/cal/${opts.secret}/${name}.ics${query ? `?${query}` : ''}`;
}

/** The private ranges of a home or office network (RFC 1918): 10.x, 172.16 to 172.31, 192.168.x. */
const LAN = /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/;
const LOOPBACK = /^(localhost|127\.\d{1,3}\.\d{1,3}\.\d{1,3}|\[::1\])$/;

/**
 * A page address only this PC or its own network can open: localhost, 127.x, ::1, and a LAN address (192.168.x, 10.x,
 * 172.16 to 172.31, such as the dev server opened from a phone on the home Wi-Fi). A calendar app on the internet
 * cannot fetch a feed from there.
 */
export const isLocalHost = (hostname: string): boolean => LOOPBACK.test(hostname) || LAN.test(hostname);

/**
 * The address a calendar app on the internet can fetch the feed from: the site itself, or, when this page runs from
 * this PC or its network (127.0.0.1, the dev server the desktop app opens by default; a LAN address), VITE_PUBLIC_ORIGIN.
 * Null when there is none.
 */
export function feedOrigin(loc: { origin: string; hostname: string }, configured: string | undefined = viteEnv().VITE_PUBLIC_ORIGIN): string | null {
  const set = configured?.trim().replace(/\/+$/, '');
  if (set && /^https:\/\/[^/]+$/.test(set)) return set;
  if (isLocalHost(loc.hostname)) return null;
  return loc.origin;
}

/** The one-click link for the app: Google's add-by-URL page, a webcal:// link for Apple and the Outlook app, Outlook.com's add-from-web page. */
export function subscribeLink(app: CalApp, url: string, name: string): string {
  const webcal = url.replace(/^https?:\/\//, 'webcal://');
  if (app === 'google') return `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}`;
  if (app === 'outlook') return `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(url)}&name=${encodeURIComponent(name)}`;
  return webcal;
}

/** The calendar's name, as the feed gives it. */
export const feedName = (name: SeriesId | 'all') => (name === 'all' ? 'Rawe Ceek: my series' : `Rawe Ceek: ${SERIES_NAMES[name]}`);

/** The likely app of this device: Apple's on an iPhone, iPad or Mac, Google's elsewhere. */
export function defaultCalApp(nav: { userAgent: string; platform?: string } | undefined): CalApp {
  if (!nav) return 'google';
  return /iPhone|iPad|iPod|Macintosh/.test(nav.userAgent) || /^Mac/.test(nav.platform ?? '') ? 'apple' : 'google';
}

const KEY = 'rw.calapp.v1';
const listeners = new Set<() => void>();
let current: CalApp | null = null;

function read(): CalApp {
  if (!current) {
    let raw: string | null;
    try {
      raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
    } catch {
      raw = null;
    }
    current = raw === 'google' || raw === 'apple' || raw === 'outlook' ? raw : defaultCalApp(typeof navigator === 'undefined' ? undefined : navigator);
  }
  return current;
}

/** The app the buttons open, kept per device beside the other choices. */
export const calAppStore = {
  now: read,
  // an arrow property, not a method: it is handed to useSyncExternalStore apart from the store
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  set(app: CalApp) {
    current = app;
    try {
      localStorage.setItem(KEY, app);
    } catch {
      // private mode: the choice holds for this page only
    }
    for (const l of listeners) l();
  },
};

export const useCalApp = (): CalApp => useSyncExternalStore(calAppStore.subscribe, calAppStore.now, () => 'google');

/** The feed's secret kept on this device, or null when none is (the buttons then ask for it). */
export const useFeedSecret = (): string | null => useSyncExternalStore(feedSecretStore.subscribe, feedSecretStore.now, () => null);
