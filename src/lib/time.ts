// Dates and clocks for the calendar views (RW.RESEARCH 2.3): every stored time is a UTC instant plus the circuit's IANA
// zone; the viewer's clock and the track's clock are computed here, never stored. A calendar day is a plain
// 'YYYY-MM-DD' string, compared as text; day arithmetic runs in UTC so no zone's summer time moves a day.

/** The device's own time zone (the viewer's clock), UTC when the browser cannot say. */
export function viewerZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

const formats = new Map<string, Intl.DateTimeFormat>();
function partsFormat(timeZone: string): Intl.DateTimeFormat {
  let f = formats.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    formats.set(timeZone, f);
  }
  return f;
}

/** An instant's calendar date and clock in a zone: { date: 'YYYY-MM-DD', time: 'HH:MM' }. */
export function zoned(at: string | number | Date, timeZone: string): { date: string; time: string } {
  const d = at instanceof Date ? at : new Date(at);
  const p: Record<string, string> = {};
  for (const part of partsFormat(timeZone).formatToParts(d)) p[part.type] = part.value;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

/** Today's date in a zone. */
export const todayIn = (timeZone: string, now: number = Date.now()) => zoned(now, timeZone).date;

const utcOf = (ymd: string) => Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10)));
const ymdOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** A date moved by whole days. */
export const addDays = (ymd: string, days: number) => ymdOf(utcOf(ymd) + days * 86_400_000);

/** Whole days from `a` to `b` (positive when b is later). */
export const daysBetween = (a: string, b: string) => Math.round((utcOf(b) - utcOf(a)) / 86_400_000);

/** The weekday, Monday 0 to Sunday 6. */
export const weekdayOf = (ymd: string) => (new Date(utcOf(ymd)).getUTCDay() + 6) % 7;

/** 'YYYY-MM' of a date. */
export const monthOf = (ymd: string) => ymd.slice(0, 7);

/** A month moved by whole months. */
export function addMonths(ym: string, months: number): string {
  const y = Number(ym.slice(0, 4));
  const m = Number(ym.slice(5, 7)) - 1 + months;
  const d = new Date(Date.UTC(y, m, 1));
  return d.toISOString().slice(0, 7);
}

/** The 42 days of a month's grid, Monday first: the month's own days and the days around it that fill the weeks. */
export function monthGrid(ym: string): string[] {
  const first = `${ym}-01`;
  const start = addDays(first, -weekdayOf(first));
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

const dayFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const longDayFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const monthFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long', year: 'numeric' });

/** 'Fri 27 Nov'. */
export const fmtDay = (ymd: string) => dayFormat.format(utcOf(ymd)).replace(',', '');
/** 'Friday 27 November 2026'. */
export const fmtLongDay = (ymd: string) => longDayFormat.format(utcOf(ymd)).replace(',', '');
/** 'November 2026'. */
export const fmtMonth = (ym: string) => monthFormat.format(utcOf(`${ym}-01`));

/** '27 to 29 Nov 2026', '30 Nov to 2 Dec 2026'. */
export function fmtRange(start: string, end: string): string {
  const s = new Date(utcOf(start));
  const e = new Date(utcOf(end));
  const mon = (d: Date) => d.toLocaleString('en-GB', { timeZone: 'UTC', month: 'short' });
  if (start === end) return `${s.getUTCDate()} ${mon(s)} ${s.getUTCFullYear()}`;
  if (s.getUTCMonth() === e.getUTCMonth() && s.getUTCFullYear() === e.getUTCFullYear()) return `${s.getUTCDate()} to ${e.getUTCDate()} ${mon(e)} ${e.getUTCFullYear()}`;
  return `${s.getUTCDate()} ${mon(s)} to ${e.getUTCDate()} ${mon(e)} ${e.getUTCFullYear()}`;
}

/** A session's two clocks: the viewer's (big) and the track's (small), and the day shift of the viewer's date. */
export interface Clocks {
  /** The viewer's clock, 'HH:MM'. */
  viewer: string;
  viewerDate: string;
  /** The circuit's clock, 'HH:MM'. */
  track: string;
  trackDate: string;
  /** The viewer's date minus the track's date in days: +1 shows as '+1d' (the F1 Academy Las Vegas case). */
  shift: number;
}

export function clocks(startUtc: string, trackZone: string, viewer: string): Clocks {
  const v = zoned(startUtc, viewer);
  const t = zoned(startUtc, trackZone);
  return { viewer: v.time, viewerDate: v.date, track: t.time, trackDate: t.date, shift: daysBetween(t.date, v.date) };
}

/** '+1d', '-1d' or ''. */
export const shiftLabel = (shift: number) => (shift === 0 ? '' : `${shift > 0 ? '+' : ''}${shift}d`);

/** A short name for a zone: 'Europe/Budapest' to 'Budapest'. */
export const zoneName = (zone: string) => zone.split('/').pop()?.replace(/_/g, ' ') ?? zone;
