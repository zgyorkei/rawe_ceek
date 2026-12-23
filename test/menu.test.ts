import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { checkNav } from 'pwa-kit/nav';
import { describe, expect, it } from 'vitest';
import pwaConfig from '../pwa.config';
import { HamburgerButton, MenuScrim } from '../src/components/cal/MenuParts';
import { SeriesMenu } from '../src/components/cal/SeriesMenu';
import { WIDE_FROM } from '../src/components/cal/useMenu';
import { DEFAULT_PREFS } from '../src/lib/calendar';
import type { DeviceEnv } from '../src/lib/device';
import { DESTINATIONS, MENU_LABELS, destinationsFor, menuPages } from '../src/lib/nav';
import { SERIES_LIST } from '../src/lib/series';

// RW.MENU.PAGES-IN-HAMBURGER (the user, 21 Dec 2026: "the series settings screen, about and the calendar should be
// accessible via the hamburger menu, a phone or tablet should hide the this pc section completely"): the Pages section of
// the hamburger menu, the navigation without This PC on a phone or a tablet, and the wiring of the frame and the route.

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const PC: DeviceEnv = { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36' };
const PHONE: DeviceEnv = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1' };
const TABLET: DeviceEnv = { userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36', maxTouchPoints: 5 };

const menuMarkup = (path: string, env: DeviceEnv) =>
  renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: [path] }, createElement(SeriesMenu, { prefs: DEFAULT_PREFS, id: 'rw-series', env })));
const pageLinks = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].filter((m) => /class="[^"]*\bpg\b/.test(m[0])).map((m) => [m[1], m[2]]);

describe('the pages of the menu', () => {
  it('lists Calendar, Series settings, This PC and About on a PC, in the order of the main navigation', () => {
    expect(menuPages(PC).map((p) => [p.route, p.label])).toEqual([['/', 'Calendar'], ['/series', 'Series settings'], ['/pc', 'This PC'], ['/about', 'About']]);
  });

  it('leaves This PC out on a phone and on a tablet, in the menu and in the main navigation both', () => {
    for (const env of [PHONE, TABLET]) {
      expect(menuPages(env).map((p) => p.label)).toEqual(['Calendar', 'Series settings', 'About']);
      expect(destinationsFor(env).map((d) => d.id)).toEqual(['calendar', 'series', 'about']);
    }
    expect(destinationsFor(PC)).toBe(DESTINATIONS);
  });

  it('names a page for the menu as the user did, and every destination has a name', () => {
    expect(MENU_LABELS).toEqual({ calendar: 'Calendar', series: 'Series settings', pc: 'This PC', about: 'About' });
    for (const d of DESTINATIONS) expect(MENU_LABELS[d.id]).toBeTruthy();
  });

  it('keeps the navigation valid, and the quick actions pointing at routes it has', () => {
    expect(checkNav(DESTINATIONS, { quickActions: pwaConfig.quickActions })).toEqual([]);
    expect(checkNav(destinationsFor(PHONE), {})).toEqual([]);
  });
});

describe('the menu', () => {
  it('has the Pages section first, with a link for each page, on a PC', () => {
    const html = menuMarkup('/', PC);
    expect(html.indexOf('>Pages<')).toBeGreaterThan(-1);
    expect(html.indexOf('>Pages<')).toBeLessThan(html.indexOf('>Series<'));
    expect(pageLinks(html)).toEqual([['/', 'Calendar'], ['/series', 'Series settings'], ['/pc', 'This PC'], ['/about', 'About']]);
  });

  it('has no This PC at all on a phone or a tablet: no link, no text', () => {
    for (const env of [PHONE, TABLET]) {
      const html = menuMarkup('/series', env);
      expect(pageLinks(html)).toEqual([['/', 'Calendar'], ['/series', 'Series settings'], ['/about', 'About']]);
      expect(html).not.toContain('This PC');
      expect(html).not.toContain('/pc');
    }
  });

  it('marks the current page, and only that one', () => {
    for (const [at, label] of [['/', 'Calendar'], ['/series', 'Series settings'], ['/pc', 'This PC'], ['/about', 'About']]) {
      const html = menuMarkup(at, PC);
      const current = [...html.matchAll(/<a [^>]*aria-current="page"[^>]*>([^<]*)<\/a>/g)].map((m) => m[1]);
      expect(current).toEqual([label]);
    }
  });

  it('keeps the series switches, the calendar panel, the theme and the unofficial note as they were', () => {
    const html = menuMarkup('/about', PHONE);
    for (const text of [...SERIES_LIST.map((s) => s.name), 'Theme', 'System', 'Unofficial.']) expect(html).toContain(text);
    expect(html).toContain('aria-label="Menu"');
    expect(html).toContain('id="rw-series"');
  });
});

describe('the hamburger button and the scrim', () => {
  it('names itself for what a press does, and points at the menu', () => {
    const closed = renderToStaticMarkup(createElement(HamburgerButton, { menu: { open: false, toggle: () => undefined } }));
    expect(closed).toContain('aria-label="Open the menu"');
    expect(closed).toContain('aria-expanded="false"');
    expect(closed).toContain('aria-controls="rw-series"');
    expect(closed).toContain('class="hb"');
    const open = renderToStaticMarkup(createElement(HamburgerButton, { menu: { open: true, toggle: () => undefined } }));
    expect(open).toContain('aria-label="Fold the menu"');
    expect(open).toContain('aria-expanded="true"');
  });

  it('shows the scrim under the narrow drawer only while it is open', () => {
    expect(renderToStaticMarkup(createElement(MenuScrim, { menu: { drawer: false, close: () => undefined } }))).toBe('');
    expect(renderToStaticMarkup(createElement(MenuScrim, { menu: { drawer: true, close: () => undefined } }))).toContain('scrim-m');
  });

  it('keeps the calendar\'s own switch to the wide layout at 860 px', () => {
    expect(WIDE_FROM).toBe(860);
  });
});

describe('the wiring', () => {
  it('puts Series settings, This PC and About in the frame with the menu, and the calendar keeps its own bar on the same hook', () => {
    const app = read('src/App.tsx');
    for (const [route, title] of [['/series', 'Series settings'], ['/pc', 'This PC'], ['/about', 'About']]) {
      expect(app).toMatch(new RegExp(`path="${route}" element=\\{[^\\n]*<PageFrame title="${title}">`));
    }
    const frame = read('src/components/PageFrame.tsx');
    for (const part of ['useMenu(', '<HamburgerButton', '<SeriesMenu', '<MenuScrim']) expect(frame).toContain(part);
    const calendar = read('src/pages/Calendar.tsx');
    for (const part of ['useMenu(', '<HamburgerButton', '<SeriesMenu', '<MenuScrim']) expect(calendar).toContain(part);
  });

  it('sends /pc to the calendar on a phone or a tablet', () => {
    const app = read('src/App.tsx');
    expect(app).toMatch(/path="\/pc" element=\{thisPcShown\(\) \? <PageFrame title="This PC"><ThisPc \/><\/PageFrame> : <Navigate to="\/" replace \/>\}/);
  });

  it('words the empty calendar for a phone without naming This PC', () => {
    const calendar = read('src/pages/Calendar.tsx');
    expect(calendar).toContain("onPhoneOrTablet() ? 'The data has not synced yet: it syncs on the PC that runs Rawe Ceek.'");
    const phoneWording = /onPhoneOrTablet\(\) \? '([^']*)'/.exec(calendar)?.[1] ?? '';
    expect(phoneWording).not.toMatch(/This PC/);
    expect(read('src/pages/ThisPc.tsx')).not.toContain('On a phone that is expected');
  });
});
