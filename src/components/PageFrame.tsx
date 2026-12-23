import { useRef } from 'react';
import { usePrefs } from '../lib/prefs';
import { HamburgerButton, MENU_ID, MenuScrim } from './cal/MenuParts';
import { SeriesMenu } from './cal/SeriesMenu';
import { useMenu } from './cal/useMenu';
import '../calendar.css';

// RW.MENU.PAGES-IN-HAMBURGER: the calendar's frame (the top bar with the hamburger button, the hamburger menu with the
// pages, the series and the theme) around the Series settings, About and This PC pages, so the menu and its button are on
// every page and the user can always get back (the user, 21 Dec 2026: "the series settings screen, about and the calendar
// should be accessible via the hamburger menu"). Same code on the Chrome app and the desktop app (the parity rule); the
// calendar page has its own bar (the views, the month) but the same hook, button, menu and scrim.

export default function PageFrame({ title, children }: { title: string; children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const prefs = usePrefs();
  const menu = useMenu(rootRef);
  return (
    <div ref={rootRef} className="rw" data-mode={menu.wide ? 'wide' : 'narrow'} data-menu={menu.open ? 'open' : 'closed'} data-view="page">
      <header className="bar">
        <HamburgerButton menu={menu} />
        <span className="brand">Rawe Ceek</span>
        <span className="pgname">{title}</span>
      </header>
      <div className="shell">
        <SeriesMenu prefs={prefs} id={MENU_ID} onNavigate={menu.close} />
        <main className="view page" aria-label={title}>
          <div className="page-in">{children}</div>
        </main>
        <MenuScrim menu={menu} />
      </div>
    </div>
  );
}
