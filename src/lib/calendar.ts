import type { Round, SeasonDoc, SeriesId, Session, SessionKind } from './raceData';
import { SERIES_IDS } from './raceData';
import { seriesOrder } from './series';
import type { ThemeChoice } from './theme';
import { addDays, daysBetween } from './time';

// The views' logic over the season documents (RW.RESEARCH 2.3 and the user's picks on RW.DESIGN, 26 Nov 2026): which
// sessions show, on which calendar day, grouped into race weekends; what each results control says; and the view the
// Auto choice opens. Pure functions over plain data, so the tests read them without a browser.

export type WecClass = 'hypercar' | 'lmgt3';
export type ViewChoice = 'auto' | 'month' | 'weekend' | 'list';
export type View = Exclude<ViewChoice, 'auto'>;

/** What the viewer chose, kept on the device (src/lib/prefs.ts). */
export interface Prefs {
  shown: Record<SeriesId, boolean>;
  /** The WEC's class switch: Hypercar by default (RW.RESEARCH 2.3, rule 7). */
  wecClass: WecClass;
  /** "Hide winners": on by default, so no winner shows anywhere before a result is opened (RW.DESIGN Q2). */
  hideWinners: boolean;
  view: ViewChoice;
  /** The series rail on a wide window: open with the names, or folded to the car and the code. */
  menuOpen: boolean;
  /** Light or dark: System by default, the device's own setting, live (RW.THEME.LIGHT.MAKE, src/lib/theme.ts). */
  theme: ThemeChoice;
}

export const DEFAULT_PREFS: Prefs = {
  shown: Object.fromEntries(SERIES_IDS.map((id) => [id, true])) as Record<SeriesId, boolean>,
  wecClass: 'hypercar',
  hideWinners: true,
  view: 'auto',
  menuOpen: true,
  theme: 'system',
};

/** One round of one series, with the season it belongs to. */
export interface Entry {
  series: SeriesId;
  season: number;
  round: Round;
}

/** A WEC session of the other class is left out; a session of no class (practice, the race) always shows. */
export function sessionShown(series: SeriesId, s: Session, wecClass: WecClass): boolean {
  if (series !== 'wec' || !s.class || s.class === 'none') return true;
  return s.class === wecClass;
}

/** The rounds of the shown series, in date order and then the menu's order. */
export function entriesOf(seasons: readonly SeasonDoc[], prefs: Pick<Prefs, 'shown'>): Entry[] {
  const out: Entry[] = [];
  for (const doc of seasons) {
    if (!prefs.shown[doc.series]) continue;
    for (const round of doc.rounds ?? []) out.push({ series: doc.series, season: doc.season, round });
  }
  return out.sort((a, b) => a.round.startDate.localeCompare(b.round.startDate) || seriesOrder(a.series) - seriesOrder(b.series) || a.round.round - b.round.round);
}

/** One series' sessions on one calendar day (the circuit's date, RW.RESEARCH 2.3 rule 1). */
export interface DayItem extends Entry {
  sessions: Session[];
}

/** The sessions of each day, by the circuit-local date, filtered by the WEC class. A day with no session is absent. */
export function dayIndex(entries: readonly Entry[], wecClass: WecClass): Map<string, DayItem[]> {
  const index = new Map<string, DayItem[]>();
  for (const e of entries) {
    const byDay = new Map<string, Session[]>();
    for (const s of e.round.sessions) {
      if (!sessionShown(e.series, s, wecClass)) continue;
      const list = byDay.get(s.localDate) ?? [];
      list.push(s);
      byDay.set(s.localDate, list);
    }
    for (const [day, sessions] of byDay) {
      sessions.sort((a, b) => a.startUtc.localeCompare(b.startUtc));
      const items = index.get(day) ?? [];
      items.push({ ...e, sessions });
      index.set(day, items);
    }
  }
  return index;
}

/** A day's sessions of every series, in start order, each with its entry. */
export function daySessions(items: readonly DayItem[]): { item: DayItem; session: Session }[] {
  return items.flatMap((item) => item.sessions.map((session) => ({ item, session }))).sort((a, b) => a.session.startUtc.localeCompare(b.session.startUtc));
}

/** A race weekend at one venue: the rounds of every shown series that race there on overlapping dates. */
export interface Weekend {
  key: string;
  circuitKey: string | null;
  startDate: string;
  endDate: string;
  entries: Entry[];
}

/** The entry that names the weekend: Formula 1 first, then the menu's order (its race name and its picture lead). */
export const leadOf = (w: Weekend) => w.entries[0];

/**
 * The rounds grouped into weekends: same circuit and overlapping dates (as the sync's sharedWith marks them), or the
 * next day (Formula E's double headers: round 6 on Friday and round 7 on Saturday at one venue are one weekend).
 */
export function weekendsOf(entries: readonly Entry[]): Weekend[] {
  const out: Weekend[] = [];
  for (const e of entries) {
    const key = e.round.circuitKey ?? null;
    const w = key ? out.find((x) => x.circuitKey === key && e.round.startDate <= addDays(x.endDate, 1) && x.startDate <= addDays(e.round.endDate, 1)) : undefined;
    if (w) {
      w.entries.push(e);
      if (e.round.startDate < w.startDate) w.startDate = e.round.startDate;
      if (e.round.endDate > w.endDate) w.endDate = e.round.endDate;
    } else {
      out.push({ key: `${e.series}-${e.season}-${e.round.round}`, circuitKey: key, startDate: e.round.startDate, endDate: e.round.endDate, entries: [e] });
    }
  }
  for (const w of out) w.entries.sort((a, b) => seriesOrder(a.series) - seriesOrder(b.series));
  return out.sort((a, b) => a.startDate.localeCompare(b.startDate) || seriesOrder(leadOf(a).series) - seriesOrder(leadOf(b).series));
}

/** The weekend an entry belongs to. */
export const weekendOfEntry = (weekends: readonly Weekend[], e: Pick<Entry, 'series' | 'season'> & { round: Pick<Round, 'round'> }) =>
  weekends.find((w) => w.entries.some((x) => x.series === e.series && x.season === e.season && x.round.round === e.round.round)) ?? null;

/** The calendar days a weekend covers, first to last. */
export function weekendDays(w: Pick<Weekend, 'startDate' | 'endDate'>): string[] {
  const n = Math.max(0, daysBetween(w.startDate, w.endDate));
  return Array.from({ length: n + 1 }, (_, i) => addDays(w.startDate, i));
}

/**
 * The weekends racing now: from the day before the first session's day to the last day (a Thursday practice before a
 * Friday start still counts). The Auto view shows these as weekend cards; with none it shows the month.
 */
export const weekendsNow = (weekends: readonly Weekend[], today: string) => weekends.filter((w) => addDays(w.startDate, -1) <= today && today <= w.endDate);

/** The view the Auto choice opens. */
export const autoView = (weekends: readonly Weekend[], today: string): View => (weekendsNow(weekends, today).length ? 'weekend' : 'month');

/** The next weekend from a day on (today's included), or null after the last. */
export const nextWeekend = (weekends: readonly Weekend[], today: string) => weekends.find((w) => w.endDate >= today) ?? null;

/**
 * What a session's results control shows (RW.RESEARCH 2.3 rule 4): 'live' while it runs, 'final' or 'provisional' once a
 * classification is stored (a button that opens it), 'pending' once it has finished and the source has none yet, and
 * null before the start or where the source keeps no results (no control at all).
 */
export type ResultsControl = 'live' | 'final' | 'provisional' | 'pending' | null;

export function resultsControl(s: Session, now: number): ResultsControl {
  if (s.status === 'cancelled') return null;
  if (s.resultsState === 'final') return 'final';
  if (s.resultsState === 'provisional') return 'provisional';
  const start = Date.parse(s.startUtc);
  const end = s.endUtc ? Date.parse(s.endUtc) : start + 2 * 3_600_000;
  if (now >= start && now < end) return 'live';
  // 'none' is a session the source keeps no classification for (most practice sessions): no control once it is over
  if (now >= end) return s.resultsState === 'pending' ? 'pending' : null;
  return null;
}

/** The session kinds as the rows colour them (timing tower colours: practice grey, qualifying cyan, sprint magenta, race amber). */
export function kindClass(kind: SessionKind): 'practice' | 'quali' | 'sprint' | 'race' {
  if (kind === 'race') return 'race';
  if (kind === 'sprint') return 'sprint';
  if (kind === 'qualifying' || kind === 'sprint-qualifying' || kind === 'hyperpole') return 'quali';
  return 'practice';
}

/** A session's state as the rows style it. */
export function stateClass(s: Session, now: number): 'up' | 'live' | 'pending' | 'prov' | 'final' | 'cancelled' {
  if (s.status === 'cancelled') return 'cancelled';
  const c = resultsControl(s, now);
  if (c === 'live') return 'live';
  if (c === 'final') return 'final';
  if (c === 'provisional') return 'prov';
  if (c === 'pending' || Date.parse(s.startUtc) <= now) return 'pending';
  return 'up';
}

/** The notes after a session's name: its WEC class, and a time the source has not confirmed. */
export function sessionNotes(series: SeriesId, s: Session): string[] {
  const notes: string[] = [];
  if (series === 'wec' && s.class && s.class !== 'none') {
    const label = s.class === 'lmgt3' ? 'LMGT3' : s.class === 'lmp2' ? 'LMP2' : 'Hypercar';
    // the source's own name often says it already ('Qualifying - HYPERCAR')
    if (!s.name.toLowerCase().includes(label.toLowerCase())) notes.push(label);
  }
  if (s.timeConfidence === 'tbc') notes.push('time to be confirmed');
  if (s.timeConfidence === 'placeholder') notes.push('time not final');
  if (s.status === 'cancelled') notes.push('cancelled');
  return notes;
}

/** The months a set of weekends spans, for the month navigation's limits ('YYYY-MM'). */
export function monthSpan(weekends: readonly Weekend[]): { first: string; last: string } | null {
  if (!weekends.length) return null;
  return { first: weekends[0].startDate.slice(0, 7), last: weekends.reduce((m, w) => (w.endDate > m ? w.endDate : m), weekends[0].endDate).slice(0, 7) };
}
