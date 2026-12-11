// RW.CAL-SYNC: the subscribed calendar feeds (iCalendar, RFC 5545), one per series and one for all the user's series,
// served by api/ from the season documents in Firestore (docs/research/RW.CAL-SYNC.md). The user, 2026-11-26: "user
// should be able to sync each series to their own calendar with a single click" and "race times might change later, so a
// steady sync must be held".
//
// What keeps a changed time in step: every session is one event with a UID that never changes (the series, the season
// and the session's own id, never its time), so a calendar app that fetches the feed again moves the same event instead
// of adding a second one; SEQUENCE and LAST-MODIFIED rise with each write of the season by the PC's sync. Times are UTC
// (a trailing Z), so each calendar shows them in its owner's zone; the track's own time is in the description.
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
/** Minutes of SEQUENCE are counted from here, so the number stays small and only ever rises. */
const SEQUENCE_EPOCH = Date.UTC(2026, 0, 1);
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

/** The session's event: the stable UID, the times, and words without any result. */
function event(series: SeriesId, season: number, round: Round, s: Session, ctx: { stamp: string; origin: string | null }): string[] {
  const modifiedAt = Date.parse(round.source.fetchedAt);
  const modified = Number.isFinite(modifiedAt) ? modifiedAt : SEQUENCE_EPOCH;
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
  return [
    'BEGIN:VEVENT',
    `UID:${series}-${season}-${s.id}@${DOMAIN}`,
    `DTSTAMP:${ctx.stamp}`,
    `LAST-MODIFIED:${icsTime(modified)}`,
    `SEQUENCE:${Math.max(0, Math.floor((modified - SEQUENCE_EPOCH) / 60_000))}`,
    ...(placeholder ? [`DTSTART;VALUE=DATE:${icsDate(s.localDate)}`, `DTEND;VALUE=DATE:${icsDate(nextDay(s.localDate))}`] : [`DTSTART:${icsTime(start)}`, `DTEND:${icsTime(end)}`]),
    `SUMMARY:${escapeText(`${what}: ${round.name}${note}`)}`,
    ...(place ? [`LOCATION:${escapeText(place)}`] : []),
    `DESCRIPTION:${escapeText(desc)}`,
    `CATEGORIES:${escapeText(SERIES_NAMES[series])}`,
    `STATUS:${cancelled ? 'CANCELLED' : tentative ? 'TENTATIVE' : 'CONFIRMED'}`,
    'TRANSP:TRANSPARENT',
    ...(ctx.origin ? [`URL:${ctx.origin}/?day=${s.localDate}`] : []),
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
}

/** The whole feed as text, CRLF lines, folded. */
export function buildFeed({ req, seasons, now, origin }: FeedInput): string {
  const stamp = icsTime(now);
  const title = feedTitle(req);
  const events: { start: string; lines: string[] }[] = [];
  for (const doc of seasons) {
    if (!doc || !req.series.includes(doc.series)) continue;
    for (const round of doc.rounds) {
      for (const s of round.sessions) {
        if (!shown(doc.series, s, req.wecClass)) continue;
        events.push({ start: s.startUtc, lines: event(doc.series, doc.season, round, s, { stamp, origin }) });
      }
    }
  }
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
