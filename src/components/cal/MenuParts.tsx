import type { MenuState } from './useMenu';

// RW.MENU.PAGES-IN-HAMBURGER: the two parts of the hamburger menu that stand outside the menu itself, the same on every page:
// the button in the top bar (class hb, which docs/parity/check.mjs and the screens scripts click) and the scrim under the
// narrow drawer.

export const MENU_ID = 'rw-series';

export function HamburgerButton({ menu }: { menu: Pick<MenuState, 'open' | 'toggle'> }) {
  return (
    <button type="button" className="hb" aria-expanded={menu.open} aria-controls={MENU_ID} aria-label={menu.open ? 'Fold the menu' : 'Open the menu'} onClick={menu.toggle}>
      <i /><i /><i />
    </button>
  );
}

export function MenuScrim({ menu }: { menu: Pick<MenuState, 'drawer' | 'close'> }) {
  return menu.drawer ? <button type="button" className="scrim-m" aria-label="Close the menu" onClick={menu.close} /> : null;
}
