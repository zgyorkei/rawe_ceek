import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { prefsStore, usePrefs } from '../../lib/prefs';

// RW.MENU.PAGES-IN-HAMBURGER: the hamburger menu's state, shared by every page that has the menu (the calendar and the
// PageFrame of Series, About and This PC): the width the frame is in (wide or narrow), whether the menu is open (the
// folded or open side menu on a wide frame, which is a setting kept on the device; the drawer on a narrow one, which
// closes by itself), and the Escape key.

/** The width from which the calendar and its menu use the wide layout (the design's frame rule). */
export const WIDE_FROM = 860;

/** Whether the frame is wide: 860 px of its own width, so the Chrome app window and the phone each get their layout. */
export function useWide(ref: React.RefObject<HTMLElement | null>): boolean {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.innerWidth >= WIDE_FROM);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width >= WIDE_FROM));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return wide;
}

export interface MenuState {
  wide: boolean;
  /** Whether the menu shows its full width: the wide side menu unfolded, or the narrow drawer open. */
  open: boolean;
  /** Whether the narrow drawer is open (the scrim under it shows then). */
  drawer: boolean;
  toggle: () => void;
  /** Close the drawer (a page was chosen, the scrim was tapped). The wide side menu stays as the user left it. */
  close: () => void;
}

export function useMenu(rootRef: React.RefObject<HTMLElement | null>): MenuState {
  const prefs = usePrefs();
  const wide = useWide(rootRef);
  const [drawerOpen, setDrawer] = useState(false);
  const drawer = !wide && drawerOpen;

  useEffect(() => {
    if (!drawer) return undefined;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [drawer]);

  const toggle = useCallback(() => (wide ? prefsStore.set((p) => ({ menuOpen: !p.menuOpen })) : setDrawer((d) => !d)), [wide]);
  const close = useCallback(() => setDrawer(false), []);
  return { wide, open: wide ? prefs.menuOpen : drawerOpen, drawer, toggle, close };
}
