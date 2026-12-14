// The light theme (RW.THEME.LIGHT.MAKE): the user's picks on RW.THEME.LIGHT.DESIGN, 12 Dec 2026, Q1 "D. Overcast" and
// Q2 "Follow the system, with a switch to override it". The page's theme is data-theme on <html>, "light" or "dark";
// src/styles.css and src/calendar.css read it through their colour tokens. The choice (System, Light or Dark) is a
// per-device setting, kept with the calendar's other choices in localStorage (src/lib/prefs.ts, rw.prefs.v1), so the
// phone and each PC keep their own. index.html sets the theme before the first paint from the same key, so the page
// never shows the wrong theme on load; followTheme keeps it in step after that, live with the system's setting.

export type ThemeChoice = 'system' | 'light' | 'dark';
export type Theme = 'light' | 'dark';

export const THEME_CHOICES: readonly ThemeChoice[] = ['system', 'light', 'dark'];
export const THEME_LABELS: Record<ThemeChoice, string> = { system: 'System', light: 'Light', dark: 'Dark' };

/** The system's light setting. Without one (no preference, or an old browser) the app is dark: dark first (RW.DESIGN Q12). */
export const LIGHT_QUERY = '(prefers-color-scheme: light)';

/** The browser's bar colour of each theme (the meta theme-color the PWA states is the dark one). */
export const THEME_BAR: Record<Theme, string> = { light: '#e6e9ed', dark: '#1f2a24' };

/** A stored choice, or System for anything else. */
export const parseThemeChoice = (v: unknown): ThemeChoice => (v === 'light' || v === 'dark' ? v : 'system');

/** The theme a choice gives: the system's while it follows the system. */
export const resolveTheme = (choice: ThemeChoice, systemLight: boolean): Theme => (choice === 'system' ? (systemLight ? 'light' : 'dark') : choice);

/** Puts a theme on the page: data-theme on <html> and the browser's bar colour. */
export function applyTheme(doc: Pick<Document, 'documentElement' | 'querySelector'>, theme: Theme): void {
  const root = doc.documentElement;
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
  const bar = doc.querySelector('meta[name="theme-color"]');
  if (bar && bar.getAttribute('content') !== THEME_BAR[theme]) bar.setAttribute('content', THEME_BAR[theme]);
}

/** Where the choice is read and watched: the prefs store, or a stand-in in the tests. */
export interface ThemeSource {
  now: () => ThemeChoice;
  subscribe: (listener: () => void) => () => void;
}

/**
 * Keeps the page's theme with the choice and, while the choice is System, with the system's setting as it changes.
 * Returns the stop.
 */
export function followTheme(win: { matchMedia: (query: string) => MediaQueryList; document: Pick<Document, 'documentElement' | 'querySelector'> }, source: ThemeSource): () => void {
  const system = win.matchMedia(LIGHT_QUERY);
  const apply = () => applyTheme(win.document, resolveTheme(source.now(), system.matches));
  apply();
  system.addEventListener('change', apply);
  const stop = source.subscribe(apply);
  return () => {
    system.removeEventListener('change', apply);
    stop();
  };
}
