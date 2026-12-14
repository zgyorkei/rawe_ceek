import { SERIES_IDS, SESSION_KINDS, isSeriesId, type SeriesId, type SessionKind } from './ids.js';

// The notification settings (RW.NOTIFY, RW.RESEARCH 5.4), one document settings/notifications that the owner's page
// writes and the sender (lib/notify) applies at every run, so a change needs no rewrite of anything queued. Pure: the
// page and the Vercel sender both read it (its one import keeps its .js, as Node's ES modules on Vercel need).
//
// The user, 2026-11-26: "upcoming week schedule on monday morning 9am), reminder before the session (1 day, 1 hour),
// results of a finished session". Each of the four is a switch per series, all on by default.

/** The four kinds of notification: the Monday schedule, the day and hour reminders, a finished session's results. */
export const NOTIFY_KINDS = ['week', 'long', 'short', 'result'] as const;
export type NotifyKind = (typeof NOTIFY_KINDS)[number];

export const NOTIFY_KIND_LABELS: Readonly<Record<NotifyKind, string>> = {
  week: 'Monday 09:00: the week ahead',
  long: '1 day before',
  short: '1 hour before',
  result: 'Results',
};

export type SeriesSwitches = Record<NotifyKind, boolean>;

export interface NotificationSettings {
  /** The IANA zone the Monday schedule and the times in the texts are read in: the device's, when the page saved them. */
  timeZone: string;
  /** Not asked for, so off by default: inside it nothing is sent; what is still due afterwards goes then. */
  quietHours: { enabled: boolean; start: string; end: string };
  /** The schedule's day (1 Monday ... 7 Sunday, as ISO counts) and time, in timeZone. */
  week: { weekday: number; time: string };
  leadLongMinutes: number;
  leadShortMinutes: number;
  /** The kinds of session the reminders and results are for (an F1 weekend's three practices would be noise). */
  sessionTypes: SessionKind[];
  /**
   * Whether a result notification names the winners. Off by default, as the user picked for the calendar ("A switch,
   * winners hidden by default": no winner name anywhere before a result is opened); off, the text says only that the
   * results are in. One switch for every device, as the sender cannot see a device's own Hide winners.
   */
  resultNames: boolean;
  series: Partial<Record<SeriesId, SeriesSwitches>>;
}

export const DEFAULT_TIME_ZONE = 'Europe/Budapest';

/** Every kind but practice: the reminders and results are for the sessions that decide something. */
export const DEFAULT_SESSION_TYPES: readonly SessionKind[] = SESSION_KINDS.filter((k) => k !== 'practice');

const allOn = (): SeriesSwitches => ({ week: true, long: true, short: true, result: true });

export function defaultNotificationSettings(timeZone: string = DEFAULT_TIME_ZONE): NotificationSettings {
  return {
    timeZone: isTimeZone(timeZone) ? timeZone : DEFAULT_TIME_ZONE,
    quietHours: { enabled: false, start: '22:00', end: '07:00' },
    week: { weekday: 1, time: '09:00' },
    leadLongMinutes: 24 * 60,
    leadShortMinutes: 60,
    sessionTypes: [...DEFAULT_SESSION_TYPES],
    resultNames: false,
    series: Object.fromEntries(SERIES_IDS.map((id) => [id, allOn()])),
  };
}

/** HH:MM on a 24-hour clock. */
export const isTime = (value: unknown): value is string => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

/** Whether the runtime knows the zone. */
export function isTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || !value) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

const minutesIn = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fallback;

/** The stored settings over the defaults: anything missing, unknown or broken falls back to its default. */
export function normaliseSettings(raw: unknown, fallbackZone: string = DEFAULT_TIME_ZONE): NotificationSettings {
  const d = defaultNotificationSettings(fallbackZone);
  if (!raw || typeof raw !== 'object') return d;
  const o = raw as Partial<Record<keyof NotificationSettings, unknown>>;
  const quiet = (o.quietHours ?? {}) as Partial<NotificationSettings['quietHours']>;
  const week = (o.week ?? {}) as Partial<NotificationSettings['week']>;
  const series: NotificationSettings['series'] = {};
  const stored = (o.series && typeof o.series === 'object' ? o.series : {}) as Record<string, Partial<Record<NotifyKind, unknown>> | undefined>;
  for (const id of SERIES_IDS) {
    const s = stored[id] ?? {};
    series[id] = Object.fromEntries(NOTIFY_KINDS.map((k) => [k, typeof s[k] === 'boolean' ? s[k] : true])) as SeriesSwitches;
  }
  const types = Array.isArray(o.sessionTypes) ? o.sessionTypes.filter((t): t is SessionKind => (SESSION_KINDS as readonly unknown[]).includes(t)) : null;
  return {
    timeZone: isTimeZone(o.timeZone) ? o.timeZone : d.timeZone,
    quietHours: {
      enabled: typeof quiet.enabled === 'boolean' ? quiet.enabled : d.quietHours.enabled,
      start: isTime(quiet.start) ? quiet.start : d.quietHours.start,
      end: isTime(quiet.end) ? quiet.end : d.quietHours.end,
    },
    week: { weekday: minutesIn(week.weekday, 1, 7, d.week.weekday), time: isTime(week.time) ? week.time : d.week.time },
    leadLongMinutes: minutesIn(o.leadLongMinutes, 60, 7 * 24 * 60, d.leadLongMinutes),
    leadShortMinutes: minutesIn(o.leadShortMinutes, 5, 6 * 60, d.leadShortMinutes),
    sessionTypes: types ?? d.sessionTypes,
    resultNames: typeof o.resultNames === 'boolean' ? o.resultNames : d.resultNames,
    series,
  };
}

/** Whether this series sends this kind. */
export const sends = (settings: NotificationSettings, series: string, kind: NotifyKind): boolean =>
  isSeriesId(series) && settings.series[series]?.[kind] === true;

/** The settings with one switch changed. */
export function withSwitch(settings: NotificationSettings, series: SeriesId, kind: NotifyKind, on: boolean): NotificationSettings {
  const current = settings.series[series] ?? allOn();
  return { ...settings, series: { ...settings.series, [series]: { ...current, [kind]: on } } };
}

/** The calendar's link to a day (a notification's tap): the day's sheet opens. */
export const dayLink = (day: string) => `/?day=${encodeURIComponent(day)}`;

/** The day a link asks for (YYYY-MM-DD), or null. */
export function dayFromSearch(search: string): string | null {
  const day = new URLSearchParams(search).get('day');
  return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}
