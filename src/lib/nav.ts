import { navStore, type NavDestination } from 'pwa-kit/nav';
import { showsThisPc, thisPcShown, type DeviceEnv } from './device';

// The main navigation (pwa-kit/nav): a bar at the foot under 600 px (the phone), a rail from 600, and from 1200 px a
// slim top bar, so on a PC the calendar's own series rail is the only column on the left (the user's pick A on
// RW.DESIGN). On a PC the app window opens at 1400 x 900 (npm run app), so the Chrome app looks like a desktop app
// (desktop-kit's README, "The standard: the Chrome app matches the desktop app").
//
// RW.MENU.PAGES-IN-HAMBURGER: the same places are in the hamburger menu on every page (components/cal/SeriesMenu.tsx).
// This PC is not offered on a phone or a tablet, by the device and not by the window's width (lib/device.ts): not in the
// bar, the rail, the top bar or the menu, and /pc there goes to the calendar (App.tsx).

export const DESTINATIONS: readonly NavDestination[] = [
  { id: 'calendar', label: 'Calendar', route: '/' },
  { id: 'series', label: 'Series', route: '/series' },
  { id: 'pc', label: 'This PC', route: '/pc' },
  { id: 'about', label: 'About', route: '/about' },
];

/** The places this device offers: all of them on a PC, none of This PC on a phone or a tablet. */
export const destinationsFor = (env?: DeviceEnv): readonly NavDestination[] =>
  (env ? showsThisPc(env) : thisPcShown()) ? DESTINATIONS : DESTINATIONS.filter((d) => d.id !== 'pc');

/** The pages the hamburger menu lists, with the names it gives them (the user's words: Calendar, Series settings, About). */
export const MENU_LABELS: Readonly<Record<string, string>> = { calendar: 'Calendar', series: 'Series settings', pc: 'This PC', about: 'About' };

/** The pages of the menu on this device, in the order of the main navigation. */
export const menuPages = (env?: DeviceEnv): readonly { id: string; label: string; route: string }[] =>
  destinationsFor(env).map((d) => ({ id: d.id, label: MENU_LABELS[d.id] ?? d.label, route: d.route }));

export const NAV_CONFIG = { destinations: destinationsFor(), wide: 'top' } as const;

export const nav = typeof window !== 'undefined' ? navStore(NAV_CONFIG, window) : null;
