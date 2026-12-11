// The series and the session kinds, with no import: the page, the desktop service and the Vercel sender (lib/notify)
// name the same ids. raceData.ts re-exports them for the page.

/** The six series, in the order the menu lists them. The ids are Firestore document ids. */
export const SERIES_IDS = ['f1', 'f2', 'f3', 'f1academy', 'wec', 'fe'] as const;
export type SeriesId = (typeof SERIES_IDS)[number];

export const SERIES_NAMES: Readonly<Record<SeriesId, string>> = {
  f1: 'Formula 1',
  f2: 'Formula 2',
  f3: 'Formula 3',
  f1academy: 'F1 Academy',
  wec: 'FIA WEC',
  fe: 'Formula E',
};

export const isSeriesId = (value: string): value is SeriesId => (SERIES_IDS as readonly string[]).includes(value);

export const SESSION_KINDS = ['practice', 'qualifying', 'sprint-qualifying', 'sprint', 'race', 'hyperpole'] as const;
export type SessionKind = (typeof SESSION_KINDS)[number];
