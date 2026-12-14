import { useSyncExternalStore } from 'react';
import { DEFAULT_PREFS, type Prefs } from './calendar';
import { SERIES_IDS } from './raceData';
import { parseThemeChoice } from './theme';

// The viewer's choices on this device (which series show, the WEC class, Hide winners, the view, the rail open or
// folded, the theme): kept in localStorage, so the phone and each PC keep their own, and read through one small store.
// index.html reads the theme from the same key before the first paint (src/lib/theme.ts).

export const PREFS_KEY = 'rw.prefs.v1';
const KEY = PREFS_KEY;

/** Stored choices over the defaults; anything unknown or broken falls back to the default. */
export function parsePrefs(raw: string | null): Prefs {
  if (!raw) return DEFAULT_PREFS;
  try {
    const o = JSON.parse(raw) as Partial<Prefs>;
    const shown = { ...DEFAULT_PREFS.shown };
    for (const id of SERIES_IDS) if (typeof o.shown?.[id] === 'boolean') shown[id] = o.shown[id];
    return {
      shown,
      wecClass: o.wecClass === 'lmgt3' ? 'lmgt3' : 'hypercar',
      hideWinners: typeof o.hideWinners === 'boolean' ? o.hideWinners : DEFAULT_PREFS.hideWinners,
      view: o.view === 'month' || o.view === 'weekend' || o.view === 'list' ? o.view : 'auto',
      menuOpen: typeof o.menuOpen === 'boolean' ? o.menuOpen : DEFAULT_PREFS.menuOpen,
      theme: parseThemeChoice(o.theme),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

const listeners = new Set<() => void>();
let current: Prefs | null = null;

function read(): Prefs {
  if (!current) {
    let raw: string | null;
    try {
      raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(KEY);
    } catch {
      raw = null;
    }
    current = parsePrefs(raw);
  }
  return current;
}

export const prefsStore = {
  now: read,
  // an arrow property, not a method: it is handed to useSyncExternalStore and followTheme apart from the store
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  set(change: Partial<Prefs> | ((p: Prefs) => Partial<Prefs>)) {
    const p = read();
    current = { ...p, ...(typeof change === 'function' ? change(p) : change) };
    try {
      localStorage.setItem(KEY, JSON.stringify(current));
    } catch {
      // private mode or a full storage: the choice holds for this page only
    }
    for (const l of listeners) l();
  },
};

export function usePrefs(): Prefs {
  return useSyncExternalStore(prefsStore.subscribe, prefsStore.now, () => DEFAULT_PREFS);
}
