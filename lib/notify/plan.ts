// RW.NOTIFY: what is due at one run of the sender, from the season documents the desktop service writes, the results it
// fetched, the owner's settings and the record of what went already. Pure: the clock, the data and the record come in,
// the notifications to send come out (RW.RESEARCH 5.4).
//
// - The week ahead: on the settings' weekday (Monday) from its time (09:00) in the settings' zone, once per ISO week,
//   the sessions of the next seven days. A wall-clock test, so a change of daylight saving time does no harm.
// - Reminders: one a day before (leadLongMinutes) and one an hour before (leadShortMinutes) each session of the kinds
//   chosen. The free Vercel schedule runs every 15 minutes, up to 15 minutes late, so the hour reminder is due 15 minutes
//   early and its text says the start time and the minutes left; it may still come about 30 minutes late (decision D8).
// - Results: once a session's result is in (fetched in the last day, so a first run or a late sync sends no history),
//   with the winners named only when the settings' resultNames is on (off by default, as the calendar hides winners).
// - Each notification has a key; the record keeps the keys sent, and a key in it is never due again (no duplicate after
//   a restart, a second run or a second fetch). A reminder's key holds the session's start, so a moved session is
//   reminded again at its new time.
import type { ResultDoc, Round, SeasonDoc, SeriesId, Session } from '../../src/lib/raceData.js';
import { SERIES_NAMES } from '../../src/lib/ids.js';
import { namesDriver, UNKNOWN_DRIVER } from '../../src/lib/driverName.js';
import { dayLink, sends, type NotificationSettings, type NotifyKind } from '../../src/lib/notifySettings.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The hour reminder is due this much before its lead, as the free schedule may run up to 15 minutes late. */
export const SHORT_EARLY_MINUTES = 15;
/** A day reminder not sent within this time after it fell due is dropped (the hour reminder still comes). */
export const LONG_WINDOW = 6 * HOUR;
/** A result fetched longer ago than this is history, not news. */
export const RESULT_FRESH = DAY;
/** How long the record keeps a key: longer than any notification can stay due. */
export const LEDGER_KEEP = 21 * DAY;
/** The most lines the week's text holds (a push is 4 KB at most; a phone shows a few lines anyway). */
export const WEEK_LINES = 14;

/** What the push carries (pwa-kit/sw reads title, body, tag and url), and how the push service should treat it. */
export interface Notice {
  key: string;
  kind: NotifyKind;
  series?: SeriesId;
  title: string;
  body: string;
  /** On the device: a newer one with the same tag replaces it, so a run that came twice shows one. */
  tag: string;
  url: string;
  /** Seconds the push service keeps it for a device that is off. */
  ttl: number;
  urgency: 'normal' | 'high';
  /** At the push service: a newer push with the same topic replaces one still waiting (32 characters at most). */
  topic: string;
}

/** What went already: each key with when (ms), and the ISO week the schedule last went for. */
export interface Ledger {
  sent: { key: string; at: number }[];
  week?: string;
}

export interface PlanInput {
  now: number;
  settings: NotificationSettings;
  seasons: SeasonDoc[];
  /** The results read for this run, by resultKey(): those planResultReads() asked for. */
  results: Record<string, ResultDoc | null>;
  ledger: Ledger;
}

/** A moment as a zone's clock shows it: the date, minutes after midnight, the ISO weekday (1 Monday ... 7 Sunday). */
export interface WallClock {
  date: string;
  minutes: number;
  weekday: number;
}

const WEEKDAYS: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

/** A moment in a zone; a zone the runtime does not know is read as UTC. */
export function wallClock(at: number, timeZone: string): WallClock {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(at);
  } catch {
    return wallClock(at, 'UTC');
  }
  const p = (type: string) => parts.find((x) => x.type === type)?.value ?? '';
  return { date: `${p('year')}-${p('month')}-${p('day')}`, minutes: Number(p('hour')) * 60 + Number(p('minute')), weekday: WEEKDAYS[p('weekday')] ?? 1 };
}

/** The ISO week of a date (YYYY-MM-DD), as 2026-W50. */
export function isoWeek(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const weekday = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - weekday); // the Thursday of its week decides the year
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / DAY + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** Whether the zone's clock is inside the quiet hours (which may run over midnight). */
export function inQuietHours(settings: NotificationSettings, now: number): boolean {
  const q = settings.quietHours;
  if (!q.enabled) return false;
  const m = wallClock(now, settings.timeZone).minutes;
  const start = minutesOf(q.start);
  const end = minutesOf(q.end);
  if (start === end) return false;
  return start < end ? m >= start && m < end : m >= start || m < end;
}

/** The key of a session's result in PlanInput.results. */
export const resultKey = (series: SeriesId, season: number, sessionId: string) => `${series}/${season}/${sessionId}`;

/** A short, stable topic for the push service: the kind and a hash of the key (A-Z a-z 0-9 - _, 32 at most). */
export function topicOf(kind: NotifyKind, key: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return `${kind}-${h.toString(36)}`.slice(0, 32);
}

const clockText = (at: number, timeZone: string) => {
  const c = wallClock(at, timeZone);
  return `${String(Math.floor(c.minutes / 60)).padStart(2, '0')}:${String(c.minutes % 60).padStart(2, '0')}`;
};

const dayText = (at: number, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short' }).format(at);

/** "in 52 min", "in 1 h 5 min", "now". */
const leftText = (ms: number) => {
  const minutes = Math.max(0, Math.round(ms / MINUTE));
  if (minutes === 0) return 'now';
  const h = Math.floor(minutes / 60);
  return h ? `in ${h} h${minutes % 60 ? ` ${minutes % 60} min` : ''}` : `in ${minutes} min`;
};

interface Item {
  series: SeriesId;
  season: number;
  round: Round;
  session: Session;
  start: number;
}

/** The sessions the settings send reminders and results for: their kind chosen, not cancelled, a time to go by. */
function itemsOf(seasons: SeasonDoc[], settings: NotificationSettings): Item[] {
  const items: Item[] = [];
  for (const season of seasons) {
    for (const round of season.rounds ?? []) {
      if (round.status === 'cancelled') continue;
      for (const session of round.sessions ?? []) {
        const start = Date.parse(session.startUtc);
        if (!Number.isFinite(start) || session.status === 'cancelled' || session.timeConfidence === 'placeholder') continue;
        if (!settings.sessionTypes.includes(session.kind)) continue;
        items.push({ series: season.series, season: season.season, round, session, start });
      }
    }
  }
  return items.sort((a, b) => a.start - b.start);
}

const label = (i: Item) => `${SERIES_NAMES[i.series]}, ${i.round.name}: ${i.session.name}`;
const tbc = (i: Item) => (i.session.timeConfidence === 'tbc' ? ' (time to be confirmed)' : '');

/** The result documents a run should read: the finished sessions of the last two days whose results have not gone. */
export function planResultReads(input: Omit<PlanInput, 'results'>): { series: SeriesId; season: number; sessionId: string }[] {
  const { now, settings, seasons, ledger } = input;
  const sent = new Set(ledger.sent.map((s) => s.key));
  return itemsOf(seasons, settings)
    .filter((i) => sends(settings, i.series, 'result') && i.start <= now && now - i.start < 2 * DAY)
    .filter((i) => i.session.status === 'completed' || i.session.resultsState === 'provisional' || i.session.resultsState === 'final')
    .filter((i) => !sent.has(`result:${resultKey(i.series, i.season, i.session.id)}`))
    .map((i) => ({ series: i.series, season: i.season, sessionId: i.session.id }));
}

function weekNotice(input: PlanInput): { notice: Notice | null; week: string } | null {
  const { now, settings, seasons, ledger } = input;
  const clock = wallClock(now, settings.timeZone);
  const week = isoWeek(clock.date);
  if (clock.weekday !== settings.week.weekday || clock.minutes < minutesOf(settings.week.time) || ledger.week === week) return null;
  const items = itemsOf(seasons, settings).filter((i) => sends(settings, i.series, 'week') && i.start >= now && i.start < now + 7 * DAY);
  // Nothing on (the winter break): the week counts as done, and no empty notification goes
  if (!items.length) return { notice: null, week };
  const lines: string[] = [];
  let day = '';
  for (const i of items.slice(0, WEEK_LINES)) {
    const d = dayText(i.start, settings.timeZone);
    if (d !== day) lines.push(d);
    day = d;
    lines.push(`  ${clockText(i.start, settings.timeZone)} ${SERIES_NAMES[i.series]} ${i.session.name}${tbc(i)}`);
  }
  if (items.length > WEEK_LINES) lines.push(`and ${items.length - WEEK_LINES} more in the app`);
  const weekends = new Set(items.map((i) => `${i.series}/${i.round.round}`)).size;
  const key = `week:${week}`;
  return {
    week,
    notice: {
      key,
      kind: 'week',
      title: `The week ahead: ${items.length} session${items.length === 1 ? '' : 's'}, ${weekends} weekend${weekends === 1 ? '' : 's'}`,
      body: lines.join('\n'),
      tag: key,
      url: dayLink(items[0].session.localDate),
      ttl: 12 * 60 * 60,
      urgency: 'normal',
      topic: topicOf('week', key),
    },
  };
}

function reminderNotices(input: PlanInput, sent: Set<string>): Notice[] {
  const { now, settings, seasons } = input;
  const notices: Notice[] = [];
  const long = settings.leadLongMinutes * MINUTE;
  const short = settings.leadShortMinutes * MINUTE;
  for (const i of itemsOf(seasons, settings)) {
    if (i.start <= now) continue;
    const id = `${resultKey(i.series, i.season, i.session.id)}@${i.session.startUtc}`;
    const at = `${dayText(i.start, settings.timeZone)}, ${clockText(i.start, settings.timeZone)}`;
    const longKey = `long:${id}`;
    if (sends(settings, i.series, 'long') && now >= i.start - long && now < i.start - long + LONG_WINDOW && i.start - now > short + SHORT_EARLY_MINUTES * MINUTE && !sent.has(longKey)) {
      notices.push({
        key: longKey,
        kind: 'long',
        series: i.series,
        title: `Tomorrow: ${SERIES_NAMES[i.series]} ${i.session.name}`,
        body: `${label(i)}, ${at} (${leftText(i.start - now)})${tbc(i)}`,
        tag: longKey,
        url: dayLink(i.session.localDate),
        ttl: 6 * 60 * 60,
        urgency: 'normal',
        topic: topicOf('long', longKey),
      });
    }
    const shortKey = `short:${id}`;
    if (sends(settings, i.series, 'short') && now >= i.start - short - SHORT_EARLY_MINUTES * MINUTE && !sent.has(shortKey)) {
      notices.push({
        key: shortKey,
        kind: 'short',
        series: i.series,
        title: `${SERIES_NAMES[i.series]} ${i.session.name} starts ${clockText(i.start, settings.timeZone)}`,
        body: `${label(i)}, ${leftText(i.start - now)}${tbc(i)}`,
        tag: shortKey,
        url: dayLink(i.session.localDate),
        // gone at the start: a reminder after it is no reminder
        ttl: Math.max(60, Math.floor((i.start - now) / 1000)),
        urgency: 'high',
        topic: topicOf('short', shortKey),
      });
    }
  }
  return notices;
}

/** A result's text while the settings hide the winners (resultNames off, the default): no name before it is opened. */
export const RESULT_NO_NAMES = 'The results are in: open the day to see them.';

/**
 * The result's text: its one-line summary (a fixed template, never AI written, D3), else the top three. It never names
 * "Unknown driver" (a row its source gave no name): a summary that does (one stored before RW.SYNC.NO-NAME-PARSERS) is not
 * told, and a winner with no name leaves the result incomplete, so the text only says the results are in.
 */
function resultText(result: ResultDoc): string {
  if (result.summary && !result.summary.includes(UNKNOWN_DRIVER)) return result.summary;
  const top = [...result.rows].filter((r) => r.position !== null).sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).slice(0, 3);
  if (top.length === 0 || !namesDriver(top[0])) return 'The results are in.';
  return top.filter(namesDriver).map((r) => `${r.position}. ${r.driverName} (${r.team})`).join(', ');
}

function resultNotices(input: PlanInput, sent: Set<string>): Notice[] {
  const { now, settings, seasons, results } = input;
  const notices: Notice[] = [];
  for (const i of itemsOf(seasons, settings)) {
    if (!sends(settings, i.series, 'result') || i.start > now) continue;
    const rk = resultKey(i.series, i.season, i.session.id);
    const result = results[rk];
    if (!result || !result.rows?.length) continue;
    const fetched = Date.parse(result.fetchedAt);
    if (!Number.isFinite(fetched) || now - fetched > RESULT_FRESH) continue;
    const key = `result:${rk}`;
    if (sent.has(key)) continue;
    notices.push({
      key,
      kind: 'result',
      series: i.series,
      title: `${SERIES_NAMES[i.series]} ${i.session.name}: ${result.state === 'final' ? 'results' : 'provisional results'}`,
      body: settings.resultNames ? `${i.round.name}. ${resultText(result)}` : `${i.round.name}. ${RESULT_NO_NAMES}`,
      tag: key,
      url: dayLink(i.session.localDate),
      ttl: 6 * 60 * 60,
      urgency: 'normal',
      topic: topicOf('result', key),
    });
  }
  return notices;
}

export interface Plan {
  notices: Notice[];
  /** The ISO week the schedule is done for after this run (sent, or nothing on), when it changed. */
  week?: string;
  /** Held by the quiet hours. */
  quiet: boolean;
}

/** What to send now. */
export function plan(input: PlanInput): Plan {
  if (inQuietHours(input.settings, input.now)) return { notices: [], quiet: true };
  const sent = new Set(input.ledger.sent.map((s) => s.key));
  const week = weekNotice(input);
  const notices = [...(week?.notice ? [week.notice] : []), ...reminderNotices(input, sent), ...resultNotices(input, sent)];
  return { notices, ...(week ? { week: week.week } : {}), quiet: false };
}

/** The record after a run: these keys sent now, the week if it changed, and the keys older than LEDGER_KEEP gone. */
export function recorded(ledger: Ledger, keys: string[], now: number, week?: string): Ledger {
  const kept = ledger.sent.filter((s) => now - s.at < LEDGER_KEEP && !keys.includes(s.key));
  const w = week ?? ledger.week;
  return { sent: [...kept, ...keys.map((key) => ({ key, at: now }))], ...(w ? { week: w } : {}) };
}

/** The record as stored, or an empty one: anything broken is dropped. */
export function ledgerOf(raw: unknown): Ledger {
  const o = (raw && typeof raw === 'object' ? raw : {}) as { sent?: unknown; week?: unknown };
  const sent = Array.isArray(o.sent)
    ? o.sent.filter((s): s is { key: string; at: number } => !!s && typeof (s as { key?: unknown }).key === 'string' && typeof (s as { at?: unknown }).at === 'number')
    : [];
  return { sent, ...(typeof o.week === 'string' ? { week: o.week } : {}) };
}
