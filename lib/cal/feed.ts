// RW.CAL-SYNC: the subscribed calendar feeds (iCalendar, RFC 5545), one per series and one for all the user's series,
// served by api/ from the season documents in Firestore (docs/research/RW.CAL-SYNC.md). The user, 2026-11-26: "user
// should be able to sync each series to their own calendar with a single click" and "race times might change later, so a
// steady sync must be held".
//
// What keeps a changed time in step: every session is one event with a UID that never changes (the series, the season
// and the session's own id, never its time), so a calendar app that fetches the feed again moves the same event instead
// of adding a second one. SEQUENCE is a stable hash of the event's own lines (RW.REVIEW1.NITS): it stays the same while
// the event is the same and changes when the time, name, place, status or link changes, never because another session
// of the season did. (A hash is not a counter: it does not only rise. A subscribed feed is read whole by the calendar
// app, which takes what it finds; a counter would need the sync to store one on each session.) LAST-MODIFIED is when the
// source was read. Times are UTC (a trailing Z), so each calendar shows them in its owner's zone; the track's own time
// is in the description.
//
// A session whose own data is unreadable (a date that is no date) is left out of the feed and logged, never the whole
// feed: only when every session is left out is it an error, since the calendar app would delete them all.
//
// What it never carries: a result, a position or a winner's name (winners are hidden by default, the user's answer to
// RW.DESIGN Q2). The builder is not even handed a result document.
import type { Round, SeasonDoc, Session } from '../../src/lib/raceData.js';
import { SERIES_IDS, SERIES_NAMES, isSeriesId, type SeriesId } from '../../src/lib/ids.js';

export type FeedClass = 'hypercar' | 'lmgt3';

export interface FeedRequest {
  /** The file asked for, without .ics: a series id, or `all`. */
  name: SeriesId | 'all';
  series: SeriesId[];
  wecClass: FeedClass;
}

/** What the calendar apps are asked to keep to (Apple and Outlook's desktop app read these; Google keeps its own pace). */
export const REFRESH = 'PT1H';
/** The LAST-MODIFIED of a round whose fetch time is not a date. */
const EPOCH = Date.UTC(2026, 0, 1);
const DOMAIN = 'rawe-ceek';

/** `f1.ics`, `all.ics?series=f1,wec&wec=lmgt3` as a request, or null for a name that is no feed. */
export function parseFeedRequest(file: string, query: { series?: unknown; wec?: unknown }): FeedRequest | null {
  const m = /^([a-z0-9]+)\.ics$/.exec(file);
  if (!m) return null;
  const wecClass: FeedClass = query.wec === 'lmgt3' ? 'lmgt3' : 'hypercar';
  if (m[1] === 'all') {
    const asked = typeof query.series === 'string' ? query.series.split(',').map((s) => s.trim()).filter(isSeriesId) : [];
    const series = SERIES_IDS.filter((id) => asked.length === 0 || asked.includes(id));
    return { name: 'all', series, wecClass };
  }
  return isSeriesId(m[1]) ? { name: m[1], series: [m[1]], wecClass } : null;
}

/** The seasons a feed holds: this year and the next, and last year as well in January. */
export function feedYears(now: number): number[] {
  const d = new Date(now);
  const y = d.getUTCFullYear();
  return d.getUTCMonth() === 0 ? [y - 1, y, y + 1] : [y, y + 1];
}

/** The calendar's name in the app: "Rawe Ceek: Formula 1", or "Rawe Ceek: F1, F2 and WEC". */
export function feedTitle(req: FeedRequest): string {
  if (req.name !== 'all') return `Rawe Ceek: ${SERIES_NAMES[req.name]}`;
  if (req.series.length === SERIES_IDS.length) return 'Rawe Ceek: all series';
  const codes = req.series.map(code);
  return `Rawe Ceek: ${codes.length > 1 ? `${codes.slice(0, -1).join(', ')} and ${codes[codes.length - 1]}` : codes[0] ?? 'no series'}`;
}

const CODES: Record<SeriesId, string> = { f1: 'F1', f2: 'F2', f3: 'F3', f1academy: 'F1 Academy', wec: 'WEC', fe: 'Formula E' };
const code = (id: SeriesId) => CODES[id];

/** The WEC class a session belongs to is the one picked; the others always show (the views' own rule). */
const shown = (series: SeriesId, s: Session, wecClass: FeedClass) => series !== 'wec' || !s.class || s.class === 'none' || s.class === wecClass;

/** How long a session lasts when the source gives no end: from its kind, and a WEC race from its name ("6 Hours of Spa"). */
export function defaultMinutes(series: SeriesId, s: Session, round: Round): number {
  switch (s.kind) {
    case 'practice':
    case 'qualifying':
      return 60;
    case 'sprint-qualifying':
      return 45;
    case 'hyperpole':
      return 30;
    case 'sprint':
      return series === 'f1' ? 60 : 45;
    case 'race': {
      if (series === 'wec') {
        const hours = /(\d+)\s*Hours/i.exec(`${s.name} ${round.name}`);
        return hours ? Number(hours[1]) * 60 : 360;
      }
      return series === 'f1' ? 120 : 60;
    }
    default:
      return 60;
  }
}

/** One instant as iCalendar UTC: 20261206T130000Z. */
export const icsTime = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const icsDate = (localDate: string) => localDate.replace(/-/g, '');

/** Text with RFC 5545's escapes: backslash, semicolon, comma and newline. */
export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** A content line folded at 75 octets (RFC 5545 3.1), never inside a UTF-8 character. */
export function fold(line: string): string {
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let start = 0;
  let limit = 75;
  while (start < bytes.length) {
    let end = Math.min(start + limit, bytes.length);
    // step back off a continuation byte (10xxxxxx), so a character stays whole
    while (end < bytes.length && (bytes[end] & 0xc0) === 0x80) end--;
    parts.push(bytes.subarray(start, end).toString('utf8'));
    start = end;
    limit = 74; // the leading space of a continuation line counts
  }
  return parts.join('\r\n ');
}

/** The track's own clock for a session: "Sun 6 Dec, 17:00 (Asia/Dubai)". */
export function trackTime(startUtc: string, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(startUtc));
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    return `${get('weekday')} ${get('day')} ${get('month')}, ${get('hour')}:${get('minute')} (${timeZone})`;
  } catch {
    return `${startUtc.slice(11, 16)} UTC`;
  }
}

const nextDay = (localDate: string) => new Date(Date.parse(`${localDate}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** A 31-bit FNV-1a hash of the text's UTF-8: the same text gives the same number in every process and every run. */
export function stableHash(text: string): number {
  let h = 0x811c9dc5;
  for (const byte of Buffer.from(text, 'utf8')) {
    h ^= byte;
    h = Math.imul(h, 0x01000193);
  }
  return h & 0x7fffffff;
}

/** The session's event: the stable UID, the times, and words without any result. Throws on a date that is no date. */
function event(series: SeriesId, season: number, round: Round, s: Session, ctx: { stamp: string; origin: string | null }): string[] {
  const modifiedAt = Date.parse(round.source.fetchedAt);
  const modified = Number.isFinite(modifiedAt) ? modifiedAt : EPOCH;
  const placeholder = s.timeConfidence === 'placeholder';
  const tentative = placeholder || s.timeConfidence === 'tbc';
  const cancelled = s.status === 'cancelled' || round.status === 'cancelled';
  const what = `${code(series)} ${s.name}`;
  const note = placeholder ? ' (time to be announced)' : s.timeConfidence === 'tbc' ? ' (time to be confirmed)' : '';
  const start = Date.parse(s.startUtc);
  const end = s.endUtc && Date.parse(s.endUtc) > start ? Date.parse(s.endUtc) : start + defaultMinutes(series, s, round) * 60_000;
  const place = [round.circuitName, round.city, round.country].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  const desc = [
    `${SERIES_NAMES[series]}, round ${round.round}: ${round.name}.`,
    placeholder ? `The day is set; the time is not out yet.` : `Track time: ${trackTime(s.startUtc, round.timeZone)}.`,
    'Times can still move: this calendar follows them. No results here.',
  ].join('\n');
  const uid = `UID:${series}-${season}-${s.id}@${DOMAIN}`;
  // the event's own lines: all but the three that follow the fetch (the stamp, the fetch time, the sequence)
  const own = [
    ...(placeholder ? [`DTSTART;VALUE=DATE:${icsDate(s.localDate)}`, `DTEND;VALUE=DATE:${icsDate(nextDay(s.localDate))}`] : [`DTSTART:${icsTime(start)}`, `DTEND:${icsTime(end)}`]),
    `SUMMARY:${escapeText(`${what}: ${round.name}${note}`)}`,
    ...(place ? [`LOCATION:${escapeText(place)}`] : []),
    `DESCRIPTION:${escapeText(desc)}`,
    `CATEGORIES:${escapeText(SERIES_NAMES[series])}`,
    `STATUS:${cancelled ? 'CANCELLED' : tentative ? 'TENTATIVE' : 'CONFIRMED'}`,
    'TRANSP:TRANSPARENT',
    ...(ctx.origin ? [`URL:${ctx.origin}/?day=${s.localDate}`] : []),
  ];
  return [
    'BEGIN:VEVENT',
    uid,
    `DTSTAMP:${ctx.stamp}`,
    `LAST-MODIFIED:${icsTime(modified)}`,
    `SEQUENCE:${stableHash([uid, ...own].join('\n'))}`,
    ...own,
    'END:VEVENT',
  ];
}

export interface FeedInput {
  req: FeedRequest;
  /** The season documents read for the feed's series and years; null where there is none. */
  seasons: readonly (SeasonDoc | null)[];
  now: number;
  /** The site's address, for each event's link back to its day; null to leave the link out. */
  origin: string | null;
  /** Where a session left out for unreadable data is told (default: the server's error log). */
  log?: (message: string) => void;
}

/** The whole feed as text, CRLF lines, folded. A session with an unreadable date is left out and logged. */
export function buildFeed({ req, seasons, now, origin, log = (m) => console.error(m) }: FeedInput): string {
  const stamp = icsTime(now);
  const title = feedTitle(req);
  const events: { start: string; lines: string[] }[] = [];
  let skipped = 0;
  for (const doc of seasons) {
    if (!doc || !req.series.includes(doc.series)) continue;
    for (const round of doc.rounds) {
      for (const s of round.sessions) {
        if (!shown(doc.series, s, req.wecClass)) continue;
        try {
          // the sort key is text, and stays text for a placeholder whose startUtc is missing or not a string
          events.push({ start: typeof s.startUtc === 'string' ? s.startUtc : '', lines: event(doc.series, doc.season, round, s, { stamp, origin }) });
        } catch (e) {
          skipped++;
          log(`A calendar feed leaves out ${doc.series} ${doc.season} round ${round.round} session ${s.id}: ${e instanceof Error ? e.message : String(e)} (startUtc ${JSON.stringify(s.startUtc)}, localDate ${JSON.stringify(s.localDate)})`);
        }
      }
    }
  }
  // every session unreadable would be an empty feed, and the calendar app would delete the events it has
  if (skipped > 0 && events.length === 0) throw new Error(`Every session of ${req.name} has an unreadable date (${skipped})`);
  events.sort((a, b) => a.start.localeCompare(b.start));
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Rawe Ceek//Race calendar//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeText(title)}`,
    `NAME:${escapeText(title)}`,
    `X-WR-CALDESC:${escapeText('The sessions of the series, with their times kept up to date. Unofficial; no results.')}`,
    `REFRESH-INTERVAL;VALUE=DURATION:${REFRESH}`,
    `X-PUBLISHED-TTL:${REFRESH}`,
    ...events.flatMap((e) => e.lines),
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
