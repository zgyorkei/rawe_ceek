// RW.CAL-SYNC.GOOGLE-API: the sessions written into the user's own Google Calendar through the Calendar API, a route
// beside the iCalendar feed (docs/research/RW.CAL-SYNC.md, section 3, route 1). The user, 2026-12-12: "raweceek
// proposal: Write the events into the user's Google Calendar through the Google Calendar API - okay". The feed stays as
// it is; this replaces nothing.
//
// Where: in the data sync's leased service (rawe-ceek-daily.mjs), so one machine writes: after each calendar run and
// every 15 minutes (RW.NOTIFY's pace), and on the page's "Write now".
//
// What: one calendar of the app's own per series ("Rawe Ceek: Formula 1", the feed's own names), made on the first run,
// never the user's primary calendar, so removing it in Google Calendar removes everything in it. Every session is one
// event whose id is the feed's UID in base32hex, so a rerun finds the same event: a moved time patches it, a session gone
// from a season that was read deletes it (Google keeps it as status "cancelled", and an insert of the same id later
// brings it back), never a second event. The words are the feed's (lib/cal/feed.ts; test/googleCal.test.ts holds the
// two in step): times in UTC, the track's time in words, never a result.
//
// Secrets: only from the environment variables the user sets (docs/GOOGLE-CALENDAR-SETUP.md). Without them the writer is
// off and says which one is missing; it never fails the sync. No value of theirs goes into a status, a log line or an
// error: every message is scrubbed of them and passed through desktop-kit's publicMessage.
//
// The scope, from Google's Calendar API scopes page (https://developers.google.com/workspace/calendar/api/auth, updated
// 2026-09-03): calendar.app.created, "Make secondary Google calendars, and see, create, change, and delete events on
// them", the narrowest one that fits calendars the app makes (calendar.events is "View and edit events on all your
// calendars").

import { createHash, randomBytes } from 'node:crypto';
import { publicMessage } from 'desktop-kit/service';
import { FIREBASE_KEY_FILE_VARIABLE } from './firestore.mjs';
import { SERIES_NAMES, paths } from './sync.mjs';

/** @typedef {import('./firestore.mjs').DocStore} DocStore */
/** @typedef {keyof typeof SERIES_NAMES} SeriesId */
/** @typedef {'hypercar' | 'lmgt3'} WecClass */
/**
 * The parts of a season document the writer reads (src/lib/raceData.ts SeasonDoc, Round and Session).
 * @typedef {{ id: string, kind: string, name: string, class?: string, startUtc: string, endUtc?: string | null, localDate: string, timeConfidence: string, status: string }} Session
 * @typedef {{ round: number, name: string, circuitName?: string, city?: string, country?: string, timeZone: string, status: string, sessions: Session[] }} Round
 * @typedef {{ series: SeriesId, season: number, rounds: Round[] }} SeasonDoc
 */

export const GOOGLE_CLIENT_ID_VARIABLE = 'RAWE_CEEK_GOOGLE_CLIENT_ID';
export const GOOGLE_CLIENT_SECRET_VARIABLE = 'RAWE_CEEK_GOOGLE_CLIENT_SECRET';
export const GOOGLE_REFRESH_TOKEN_VARIABLE = 'RAWE_CEEK_GOOGLE_REFRESH_TOKEN';
/** Optional: the series to write, such as "f1,wec" (all six when unset). */
export const GOOGLE_SERIES_VARIABLE = 'RAWE_CEEK_GOOGLE_SERIES';
/** Optional: the WEC class whose sessions go in, hypercar (the feed's default) or lmgt3. */
export const GOOGLE_WEC_CLASS_VARIABLE = 'RAWE_CEEK_GOOGLE_WEC_CLASS';
const SECRET_VARIABLES = [GOOGLE_CLIENT_ID_VARIABLE, GOOGLE_CLIENT_SECRET_VARIABLE, GOOGLE_REFRESH_TOKEN_VARIABLE];

export const GOOGLE_SCOPE = 'https://www.googleapis.com/auth/calendar.app.created';
export const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
export const CALENDAR_API = 'https://www.googleapis.com/calendar/v3';
/** How often the service writes (RW.NOTIFY's schedule, vercel.json's every 15 minutes). */
export const GOOGLE_EVERY_MS = 15 * 60_000;
/** Inserts, patches and deletes of one run at most; the rest follows in the next run (a first run has hundreds). */
export const GOOGLE_WRITES_PER_RUN = 250;
/** Where the calendars the app made are kept (not a secret: an id names a calendar, it opens nothing), so a lease that moves to another PC finds them. */
export const GOOGLE_STATE_PATH = 'meta/googleCalendar';

const SERIES_ORDER = /** @type {SeriesId[]} */ (Object.keys(SERIES_NAMES));
const isSeries = (/** @type {string} */ s) => /** @type {string[]} */ (SERIES_ORDER).includes(s);
const listed = (/** @type {string[]} */ xs) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

/**
 * The writer's settings from the environment, or why it is off. Never a value of a secret in `why` or `notes`.
 * @typedef {{ on: true, clientId: string, clientSecret: string, refreshToken: string, series: SeriesId[], wecClass: WecClass, notes: string[] }} GoogleOn
 * @typedef {{ on: false, why: string, missing: string[] }} GoogleOff
 * @param {NodeJS.ProcessEnv} [env] @returns {GoogleOn | GoogleOff}
 */
export function googleConfig(env = process.env) {
  const get = (/** @type {string} */ name) => env[name]?.trim() ?? '';
  const missing = SECRET_VARIABLES.filter((n) => !get(n));
  if (missing.length) return { on: false, missing, why: `${listed(missing)} ${missing.length > 1 ? 'are' : 'is'} not set on this PC` };
  const asked = get(GOOGLE_SERIES_VARIABLE).toLowerCase().split(/[\s,;]+/).filter(Boolean);
  const unknown = asked.filter((s) => !isSeries(s));
  const series = asked.length ? SERIES_ORDER.filter((s) => asked.includes(s)) : [...SERIES_ORDER];
  if (!series.length) return { on: false, missing: [], why: `${GOOGLE_SERIES_VARIABLE} names no series (the ids are ${SERIES_ORDER.join(', ')})` };
  const cls = get(GOOGLE_WEC_CLASS_VARIABLE).toLowerCase();
  const wecClass = cls === 'lmgt3' ? 'lmgt3' : 'hypercar';
  const notes = [
    ...(unknown.length ? [`${GOOGLE_SERIES_VARIABLE}: ${unknown.join(', ')} left out (no such series)`] : []),
    ...(cls && cls !== 'lmgt3' && cls !== 'hypercar' ? [`${GOOGLE_WEC_CLASS_VARIABLE}: "${cls}" is no class, hypercar is used`] : []),
  ];
  return { on: true, clientId: get(GOOGLE_CLIENT_ID_VARIABLE), clientSecret: get(GOOGLE_CLIENT_SECRET_VARIABLE), refreshToken: get(GOOGLE_REFRESH_TOKEN_VARIABLE), series, wecClass, notes };
}

/** A message with every secret value of `cfg` taken out, then desktop-kit's redaction (tokens, keys, long strings). @param {unknown} e @param {GoogleOn | GoogleOff | null} cfg */
export function scrub(e, cfg) {
  let text = e instanceof Error ? e.message : String(e);
  if (cfg?.on) for (const v of [cfg.clientId, cfg.clientSecret, cfg.refreshToken]) if (v) text = text.split(v).join('[hidden]');
  return publicMessage(text);
}

// ---------------------------------------------------------------------------------------------------------------------
// The events: lib/cal/feed.ts's words, for Google (the service runs plain node, so it keeps this copy; the test compares
// every event of the demo data with the feed's).

const B32HEX = '0123456789abcdefghijklmnopqrstuv';
/** Text as base32hex (RFC 4648 section 7, lower case, no padding): what Google allows in an event id. @param {string} text */
export function base32hex(text) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of Buffer.from(text, 'utf8')) {
    value = ((value << 8) | byte) & 0x1fff;
    bits += 8;
    while (bits >= 5) {
      out += B32HEX[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32HEX[(value << (5 - bits)) & 31];
  return out;
}

/** The feed's UID of a session: never its time, so a moved session keeps it. @param {SeriesId} series @param {number} season @param {string} sessionId */
export const sessionUid = (series, season, sessionId) => `${series}-${season}-${sessionId}@rawe-ceek`;

/** The seasons the feed holds: this year and the next, and last year as well in January (feed.ts feedYears). @param {number} now */
export function feedYears(now) {
  const d = new Date(now);
  const y = d.getUTCFullYear();
  return d.getUTCMonth() === 0 ? [y - 1, y, y + 1] : [y, y + 1];
}

/** The calendar's name, the feed's own (feed.ts feedTitle). @param {SeriesId} series */
export const calendarTitle = (series) => `Rawe Ceek: ${SERIES_NAMES[series]}`;

const CODES = /** @type {Record<SeriesId, string>} */ ({ f1: 'F1', f2: 'F2', f3: 'F3', f1academy: 'F1 Academy', wec: 'WEC', fe: 'Formula E' });

/** The WEC class picked shows, the others not; every other series shows all (feed.ts shown). @param {SeriesId} series @param {Session} s @param {WecClass} wecClass */
const shown = (series, s, wecClass) => series !== 'wec' || !s.class || s.class === 'none' || s.class === wecClass;

/** How long a session lasts when the source gives no end (feed.ts defaultMinutes). @param {SeriesId} series @param {Session} s @param {Round} round */
export function defaultMinutes(series, s, round) {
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

/** The track's own clock, "Sun 6 Dec, 17:00 (Asia/Dubai)" (feed.ts trackTime). @param {string} startUtc @param {string} timeZone */
export function trackTime(startUtc, timeZone) {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(startUtc));
    const get = (/** @type {string} */ t) => parts.find((p) => p.type === t)?.value ?? '';
    return `${get('weekday')} ${get('day')} ${get('month')}, ${get('hour')}:${get('minute')} (${timeZone})`;
  } catch {
    return `${startUtc.slice(11, 16)} UTC`;
  }
}

const nextDay = (/** @type {string} */ localDate) => new Date(Date.parse(`${localDate}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const utc = (/** @type {number} */ ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

/**
 * An event as the writer sends it (Calendar API v3, Events resource).
 * @typedef {{ date: string } | { dateTime: string }} EventTime
 * @typedef {{ id: string, summary: string, location?: string, description: string, start: EventTime, end: EventTime,
 *   status: 'confirmed' | 'tentative' | 'cancelled', transparency: 'transparent',
 *   extendedProperties: { private: { raweCeekUid: string, raweCeekSeason: string, raweCeekHash: string } } }} GoogleEvent
 */

/** A short hash of what the writer owns in an event: a change of any of it (a moved time) is a patch. @param {Omit<GoogleEvent, 'id' | 'extendedProperties'>} e */
const contentHash = (e) =>
  createHash('sha256').update(JSON.stringify([e.summary, e.location ?? '', e.description, e.start, e.end, e.status, e.transparency])).digest('hex').slice(0, 16);

/**
 * One session as its Google event: the feed's UID (as the id, in base32hex, and in the private properties), the times in
 * UTC (a placeholder time a whole day, its local date), the feed's summary, place and description, no result.
 * @param {SeriesId} series @param {number} season @param {Round} round @param {Session} s @returns {GoogleEvent}
 */
export function sessionEvent(series, season, round, s) {
  const uid = sessionUid(series, season, s.id);
  const placeholder = s.timeConfidence === 'placeholder';
  const tentative = placeholder || s.timeConfidence === 'tbc';
  const cancelled = s.status === 'cancelled' || round.status === 'cancelled';
  const note = placeholder ? ' (time to be announced)' : s.timeConfidence === 'tbc' ? ' (time to be confirmed)' : '';
  const start = Date.parse(s.startUtc);
  const end = s.endUtc && Date.parse(s.endUtc) > start ? Date.parse(s.endUtc) : start + defaultMinutes(series, s, round) * 60_000;
  const place = [round.circuitName, round.city, round.country].filter((x, i, a) => x && a.indexOf(x) === i).join(', ');
  const content = {
    summary: `${CODES[series]} ${s.name}: ${round.name}${note}`,
    ...(place ? { location: place } : {}),
    description: [
      `${SERIES_NAMES[series]}, round ${round.round}: ${round.name}.`,
      placeholder ? `The day is set; the time is not out yet.` : `Track time: ${trackTime(s.startUtc, round.timeZone)}.`,
      'Times can still move: this calendar follows them. No results here.',
    ].join('\n'),
    start: placeholder ? { date: s.localDate } : { dateTime: utc(start) },
    end: placeholder ? { date: nextDay(s.localDate) } : { dateTime: utc(end) },
    status: /** @type {GoogleEvent['status']} */ (cancelled ? 'cancelled' : tentative ? 'tentative' : 'confirmed'),
    transparency: /** @type {const} */ ('transparent'),
  };
  return { id: base32hex(uid), ...content, extendedProperties: { private: { raweCeekUid: uid, raweCeekSeason: String(season), raweCeekHash: contentHash(content) } } };
}

/**
 * Every session of one series in the seasons read, as its event, by id.
 * @param {SeriesId} series @param {readonly (SeasonDoc | null)[]} seasons @param {WecClass} wecClass @returns {Map<string, GoogleEvent>}
 */
export function seriesEvents(series, seasons, wecClass) {
  /** @type {Map<string, GoogleEvent>} */
  const out = new Map();
  for (const doc of seasons) {
    if (!doc || doc.series !== series) continue;
    for (const round of doc.rounds ?? []) {
      for (const s of round.sessions ?? []) {
        if (!shown(series, s, wecClass)) continue;
        const e = sessionEvent(series, doc.season, round, s);
        out.set(e.id, e);
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------
// The Calendar API, over fetch (no client library: one token call and four event calls).

/** A refusal from Google, with its HTTP status and reason. */
export class GoogleError extends Error {
  /** @param {string} message @param {number} status @param {string} [reason] */
  constructor(message, status, reason = '') {
    super(message);
    this.name = 'GoogleError';
    this.status = status;
    this.reason = reason;
  }
}

/** Whether Google asked to slow down (403 rateLimitExceeded and the like, or 429). @param {unknown} e */
const slowDown = (e) => e instanceof GoogleError && (e.status === 429 || (e.status === 403 && /rate|quota|usageLimits/i.test(e.reason)));
/** Whether the token itself was refused: every further call would be too. @param {unknown} e */
const authFailed = (e) => e instanceof GoogleError && (e.status === 401 || e.reason === 'token');

/** Why the token endpoint said no, in words that say what to do. @param {number} status @param {{ error?: string }} body */
function tokenProblem(status, body) {
  const code = typeof body?.error === 'string' ? body.error : '';
  if (code === 'invalid_grant') {
    return `Google refused the refresh token (invalid_grant): it was revoked, unused for six months, or made while the consent screen was in Testing (7 days). Run npm run google-consent again and set ${GOOGLE_REFRESH_TOKEN_VARIABLE}.`;
  }
  if (code === 'invalid_client' || code === 'unauthorized_client') {
    return `Google refused the OAuth client (${code}): check ${GOOGLE_CLIENT_ID_VARIABLE} and ${GOOGLE_CLIENT_SECRET_VARIABLE}.`;
  }
  return `Google's token endpoint answered ${status}${code ? ` (${code})` : ''}.`;
}

/**
 * A Calendar API client: an access token from the refresh token (kept until a minute before it ends), then JSON calls.
 * @param {{ clientId: string, clientSecret: string, refreshToken: string, fetch?: typeof fetch, signal?: AbortSignal, now?: () => number }} o
 */
export function calendarClient(o) {
  const f = o.fetch ?? fetch;
  const now = o.now ?? Date.now;
  /** @type {{ token: string, until: number } | null} */
  let access = null;
  const token = async () => {
    if (access && access.until > now()) return access.token;
    const body = new URLSearchParams({ client_id: o.clientId, client_secret: o.clientSecret, refresh_token: o.refreshToken, grant_type: 'refresh_token' });
    const r = await f(GOOGLE_TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString(), signal: o.signal });
    const data = /** @type {{ access_token?: string, expires_in?: number, error?: string }} */ (await r.json().catch(() => ({})));
    if (!r.ok || typeof data.access_token !== 'string') throw new GoogleError(tokenProblem(r.status, data), r.status, 'token');
    access = { token: data.access_token, until: now() + Math.max(60, Number(data.expires_in) || 3600) * 1000 - 60_000 };
    return access.token;
  };
  /**
   * @param {string} what the call in words, for an error ("listing the events of Rawe Ceek: Formula 1")
   * @param {string} method @param {string} path @param {{ query?: Record<string, string>, body?: unknown, accept?: number[] }} [c]
   * @returns {Promise<{ status: number, data: any }>}
   */
  const call = async (what, method, path, c = {}) => {
    const url = `${CALENDAR_API}${path}${c.query ? `?${new URLSearchParams(c.query)}` : ''}`;
    /** @type {Record<string, string>} */
    const headers = { Authorization: `Bearer ${await token()}` };
    if (c.body !== undefined) headers['Content-Type'] = 'application/json';
    const r = await f(url, { method, headers, ...(c.body !== undefined ? { body: JSON.stringify(c.body) } : {}), signal: o.signal });
    const data = r.status === 204 ? null : await r.json().catch(() => null);
    if (!r.ok && !(c.accept ?? []).includes(r.status)) {
      const reason = String(data?.error?.errors?.[0]?.reason ?? data?.error?.status ?? '');
      const said = typeof data?.error?.message === 'string' ? `: ${data.error.message}` : '';
      throw new GoogleError(`${what}: Google answered ${r.status}${reason ? ` (${reason})` : ''}${said}`, r.status, reason);
    }
    return { status: r.status, data };
  };
  return { call };
}

/** @typedef {ReturnType<typeof calendarClient>} CalendarClient */
/** An event as the list gives it (the fields asked for). @typedef {{ id: string, status?: string, extendedProperties?: { private?: Record<string, string> } }} ListedEvent */

/** The events of one calendar the app wrote (with the deleted ones, status "cancelled"), by id. @param {CalendarClient} client @param {string} calendarId @param {string} title */
async function listEvents(client, calendarId, title) {
  /** @type {Map<string, ListedEvent>} */
  const out = new Map();
  let pageToken = '';
  for (let page = 0; page < 50; page++) {
    const query = { showDeleted: 'true', maxResults: '2500', fields: 'items(id,status,extendedProperties),nextPageToken', ...(pageToken ? { pageToken } : {}) };
    const { data } = await client.call(`listing the events of ${title}`, 'GET', `/calendars/${encodeURIComponent(calendarId)}/events`, { query });
    for (const e of /** @type {ListedEvent[]} */ (data?.items ?? [])) if (e.extendedProperties?.private?.raweCeekUid) out.set(e.id, e);
    pageToken = typeof data?.nextPageToken === 'string' ? data.nextPageToken : '';
    if (!pageToken) break;
  }
  return out;
}

/**
 * What one series needs: the events to insert, to bring back, to patch and to delete, the nearest sessions first.
 * @param {Map<string, GoogleEvent>} want @param {Map<string, ListedEvent>} have
 * @param {Set<string>} seasonsRead the seasons whose document was read: only their events can be gone
 * @param {number} now
 */
export function planSeries(want, have, seasonsRead, now) {
  /** @type {{ op: 'insert' | 'restore' | 'patch' | 'delete', id: string, event?: GoogleEvent, at: number }[]} */
  const steps = [];
  let unchanged = 0;
  const at = (/** @type {GoogleEvent} */ e) => Date.parse('dateTime' in e.start ? e.start.dateTime : `${e.start.date}T00:00:00Z`);
  for (const [id, e] of want) {
    const old = have.get(id);
    if (!old) {
      if (e.status !== 'cancelled') steps.push({ op: 'insert', id, event: e, at: at(e) });
      continue;
    }
    if (e.status === 'cancelled') {
      if (old.status === 'cancelled') unchanged++;
      else steps.push({ op: 'delete', id, at: at(e) });
      continue;
    }
    // a deleted event (Google keeps it, status "cancelled") whose session is back: patched back to life, the same id
    if (old.status === 'cancelled') steps.push({ op: 'restore', id, event: e, at: at(e) });
    else if (old.status === e.status && old.extendedProperties?.private?.raweCeekHash === e.extendedProperties.private.raweCeekHash) unchanged++;
    else steps.push({ op: 'patch', id, event: e, at: at(e) });
  }
  for (const [id, old] of have) {
    if (want.has(id) || old.status === 'cancelled') continue;
    // a session gone from a season that was read; a season not read (none yet, or failed) keeps its events
    if (seasonsRead.has(old.extendedProperties?.private?.raweCeekSeason ?? '')) steps.push({ op: 'delete', id, at: now });
  }
  // the sessions still to come first, the nearest first; then the past ones, the latest first
  steps.sort((a, b) => (a.at >= now) !== (b.at >= now) ? (a.at >= now ? -1 : 1) : a.at >= now ? a.at - b.at : b.at - a.at);
  return { steps, unchanged };
}

/**
 * An event's body for a patch: all the writer owns, without its id. A patch merges objects, so what the event no longer
 * has is sent as null (Google's way to clear a field): a placeholder day that got its time drops its date, a place gone
 * drops the location.
 * @param {GoogleEvent} e
 */
export const patchBody = (e) => {
  /** @type {Partial<GoogleEvent>} */
  const rest = { ...e };
  delete rest.id;
  const time = (/** @type {EventTime} */ t) => ('dateTime' in t ? { date: null, dateTime: t.dateTime } : { date: t.date, dateTime: null });
  return { ...rest, location: e.location ?? null, start: time(e.start), end: time(e.end) };
};

// ---------------------------------------------------------------------------------------------------------------------
// The writer as the service runs it.

/**
 * How one write ended, as the page shows it.
 * @typedef {{ trigger: GoogleTrigger, startedAt: string, endedAt: string, ok: boolean, added: number, moved: number,
 *   cancelled: number, unchanged: number, more: boolean, calendarsMade: string[], errors: { series: SeriesId | null, message: string }[] }} GoogleRun
 * @typedef {'schedule' | 'after-sync' | 'write-now'} GoogleTrigger
 */

/**
 * What GET /google/status answers: never a client id, a secret or a token; only whether the variables are set.
 * @typedef {object} GoogleStatus
 * @property {boolean} on
 * @property {string | null} why Why it is off (the variables not set), or null.
 * @property {string[]} missing The variables not set (names only).
 * @property {SeriesId[]} series The series written.
 * @property {WecClass} wecClass
 * @property {string[]} notes What the optional variables left out.
 * @property {number} everyMinutes
 * @property {{ trigger: GoogleTrigger, startedAt: string } | null} running
 * @property {GoogleRun | null} lastWrite The last write that ended.
 * @property {{ at: string, message: string } | null} lastError The last error of any write, kept until a later one.
 * @property {{ series: SeriesId, title: string }[]} calendars The calendars the app made.
 */

/**
 * @param {{ store: () => DocStore | null, env?: NodeJS.ProcessEnv, fetch?: typeof fetch, now?: () => Date,
 *   log?: { info(m: string): void, warn(m: string): void }, writesPerRun?: number }} o
 */
export function googleWriter(o) {
  const env = o.env ?? process.env;
  const now = o.now ?? (() => new Date());
  const writesPerRun = o.writesPerRun ?? GOOGLE_WRITES_PER_RUN;
  /** @type {GoogleStatus['running']} */
  let running = null;
  /** @type {GoogleRun | null} */
  let lastWrite = null;
  /** @type {GoogleStatus['lastError']} */
  let lastError = null;
  /** @type {GoogleStatus['calendars']} */
  let calendars = [];

  /** @param {GoogleOn} cfg @param {GoogleTrigger} trigger @param {string} startedAt @param {AbortSignal} signal @returns {Promise<GoogleRun>} */
  const work = async (cfg, trigger, startedAt, signal) => {
    /** @type {GoogleRun} */
    const run = { trigger, startedAt, endedAt: startedAt, ok: true, added: 0, moved: 0, cancelled: 0, unchanged: 0, more: false, calendarsMade: [], errors: [] };
    const fail = (/** @type {SeriesId | null} */ series, /** @type {unknown} */ e) => {
      const message = scrub(e, cfg);
      run.errors.push({ series, message });
      o.log?.warn(`Google Calendar${series ? `, ${SERIES_NAMES[series]}` : ''}: ${message}`);
    };
    const store = o.store();
    if (!store) {
      fail(null, `${FIREBASE_KEY_FILE_VARIABLE} is not set on this PC: the season data cannot be read`);
      return run;
    }
    const client = calendarClient({ ...cfg, fetch: o.fetch, signal });
    const state = /** @type {{ calendars?: Record<string, { id: string, title: string }> }} */ ((await store.get(GOOGLE_STATE_PATH)) ?? {});
    const known = { ...(state.calendars ?? {}) };
    let budget = writesPerRun;
    const years = feedYears(now().getTime());
    for (const series of cfg.series) {
      signal.throwIfAborted();
      const title = calendarTitle(series);
      try {
        /** @type {(SeasonDoc | null)[]} */
        const seasons = [];
        for (const y of years) seasons.push(/** @type {SeasonDoc | null} */ (await store.get(paths.season(series, y))));
        const want = seriesEvents(series, seasons, cfg.wecClass);
        const seasonsRead = new Set(seasons.flatMap((d) => (d ? [String(d.season)] : [])));
        /** @type {Map<string, ListedEvent> | null} */
        let have = null;
        let calendarId = known[series]?.id ?? '';
        if (calendarId) {
          // the calendar removed in Google Calendar (404, or 410): it is made again while the variables are set
          try {
            have = await listEvents(client, calendarId, title);
          } catch (e) {
            if (!(e instanceof GoogleError) || (e.status !== 404 && e.status !== 410)) throw e;
            calendarId = '';
          }
        }
        if (!calendarId) {
          if (want.size === 0) continue; // nothing of this series yet: no empty calendar
          const description = `The sessions of ${SERIES_NAMES[series]}, written by Rawe Ceek's sync on your PC. Times are kept up to date; no results. Removing this calendar removes them all.`;
          const { data } = await client.call(`making the calendar ${title}`, 'POST', '/calendars', { body: { summary: title, description } });
          calendarId = String(data?.id ?? '');
          if (!calendarId) throw new Error(`making the calendar ${title}: Google gave no id`);
          known[series] = { id: calendarId, title };
          run.calendarsMade.push(title);
          // kept at once, so a run that stops later never makes a second calendar
          await store.set(GOOGLE_STATE_PATH, { calendars: known, updatedAt: now().toISOString() });
          have = new Map();
        }
        const { steps, unchanged } = planSeries(want, have ?? new Map(), seasonsRead, now().getTime());
        run.unchanged += unchanged;
        const events = `/calendars/${encodeURIComponent(calendarId)}/events`;
        for (const step of steps) {
          if (budget <= 0) {
            run.more = true;
            break;
          }
          signal.throwIfAborted();
          budget--;
          if (step.op === 'delete') {
            await client.call(`cancelling an event in ${title}`, 'DELETE', `${events}/${step.id}`, { accept: [404, 410] });
            run.cancelled++;
          } else if ((step.op === 'patch' || step.op === 'restore') && step.event) {
            const r = await client.call(`moving an event in ${title}`, 'PATCH', `${events}/${step.id}`, { body: patchBody(step.event), accept: [404, 410] });
            // gone for good from Google (a deleted event it no longer keeps): added again under the same id
            if (r.status === 404 || r.status === 410) await client.call(`adding an event to ${title}`, 'POST', events, { body: step.event });
            if (step.op === 'restore') run.added++;
            else run.moved++;
          } else if (step.event) {
            // an id Google still keeps (deleted, or written by a run that stopped): 409, so the same event is patched back
            const r = await client.call(`adding an event to ${title}`, 'POST', events, { body: step.event, accept: [409] });
            if (r.status === 409) await client.call(`adding an event to ${title}`, 'PATCH', `${events}/${step.id}`, { body: patchBody(step.event) });
            run.added++;
          }
        }
      } catch (e) {
        if (signal.aborted) throw e;
        if (slowDown(e)) {
          run.more = true;
          fail(series, `${scrub(e, cfg)} Google asked to slow down: the next run goes on.`);
          break;
        }
        fail(series, e);
        if (authFailed(e)) break;
      }
      if (run.more) break;
    }
    calendars = Object.entries(known).flatMap(([series, c]) => (isSeries(series) && cfg.series.includes(/** @type {SeriesId} */ (series)) ? [{ series: /** @type {SeriesId} */ (series), title: c.title }] : []));
    return run;
  };

  /**
   * One write, or false while one is under way, or null when the writer is off (the status says why).
   * @param {GoogleTrigger} trigger @param {AbortSignal} signal @returns {false | Promise<GoogleRun | null>}
   */
  const write = (trigger, signal) => {
    if (running) return false;
    const cfg = googleConfig(env);
    if (!cfg.on) return Promise.resolve(null);
    const startedAt = now().toISOString();
    running = { trigger, startedAt };
    return (async () => {
      /** @type {GoogleRun} */
      let run;
      try {
        run = await work(cfg, trigger, startedAt, signal);
      } catch (e) {
        if (signal.aborted) {
          running = null;
          return null;
        }
        const message = scrub(e, cfg);
        o.log?.warn(`Google Calendar: ${message}`);
        run = { trigger, startedAt, endedAt: startedAt, ok: false, added: 0, moved: 0, cancelled: 0, unchanged: 0, more: false, calendarsMade: [], errors: [{ series: null, message }] };
      }
      run.endedAt = now().toISOString();
      run.ok = run.errors.length === 0;
      lastWrite = run;
      if (run.errors.length) lastError = { at: run.endedAt, message: run.errors.map((e) => (e.series ? `${SERIES_NAMES[e.series]}: ${e.message}` : e.message)).join('; ') };
      running = null;
      const changed = run.added + run.moved + run.cancelled;
      if (changed || run.errors.length || run.calendarsMade.length) {
        o.log?.info(`Google Calendar: ${run.added} added, ${run.moved} moved, ${run.cancelled} cancelled${run.more ? ', more in the next run' : ''}${run.errors.length ? `, ${run.errors.length} error(s)` : ''}`);
      }
      return run;
    })();
  };

  return {
    write,
    /** @returns {GoogleStatus} */
    status: () => {
      const cfg = googleConfig(env);
      return {
        on: cfg.on,
        why: cfg.on ? null : cfg.why,
        missing: cfg.on ? [] : cfg.missing,
        series: cfg.on ? cfg.series : [],
        wecClass: cfg.on ? cfg.wecClass : 'hypercar',
        notes: cfg.on ? cfg.notes : [],
        everyMinutes: GOOGLE_EVERY_MS / 60_000,
        running,
        lastWrite,
        lastError,
        calendars,
      };
    },
  };
}

/**
 * The writer's routes, mounted with the sync's at /services/rawe-ceek-daily/:
 *   GET  /google/status     the writer's status (GoogleStatus)
 *   POST /google/write-now  202 when a write started, 409 while one is under way, 503 while it is off (and why)
 * @param {ReturnType<typeof googleWriter>} writer @param {AbortSignal} signal
 * @returns {NonNullable<import('desktop-kit/service').RunningService['http']>}
 */
export function googleRoutes(writer, signal) {
  return (req, res, next) => {
    const send = (/** @type {number} */ status, /** @type {unknown} */ body) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    const path = (req.url ?? '').split('?')[0];
    if (req.method === 'GET' && path === '/google/status') return send(200, writer.status());
    if (req.method === 'POST' && path === '/google/write-now') {
      const status = writer.status();
      if (!status.on) return send(503, { started: false, why: status.why });
      const started = writer.write('write-now', signal);
      if (!started) return send(409, { started: false, running: writer.status().running });
      started.catch(() => undefined);
      return send(202, { started: true });
    }
    return next();
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// The one-time consent (scripts/google-consent.mjs): the installed-app loopback flow with PKCE, from Google's "OAuth 2.0
// for iOS & Desktop Apps" (https://developers.google.com/identity/protocols/oauth2/native-app, updated 2026-12-10).

const base64url = (/** @type {Buffer} */ b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

/** A PKCE pair: a 43-character verifier and its S256 challenge. @param {Buffer} [seed] 32 random bytes (the tests give their own) */
export function pkcePair(seed = randomBytes(32)) {
  const verifier = base64url(seed);
  const challenge = base64url(createHash('sha256').update(verifier).digest());
  return { verifier, challenge };
}

/**
 * The consent page's address: an offline grant (a refresh token) of the one scope, with PKCE and a state.
 * @param {{ clientId: string, redirectUri: string, challenge: string, state: string }} o
 */
export function consentUrl(o) {
  const q = new URLSearchParams({
    client_id: o.clientId,
    redirect_uri: o.redirectUri,
    response_type: 'code',
    scope: GOOGLE_SCOPE,
    code_challenge: o.challenge,
    code_challenge_method: 'S256',
    state: o.state,
    access_type: 'offline',
    prompt: 'consent',
  });
  return `${GOOGLE_AUTH_URL}?${q}`;
}

/**
 * The code's exchange for the tokens (the refresh token among them).
 * @param {{ clientId: string, clientSecret: string, code: string, verifier: string, redirectUri: string, fetch?: typeof fetch }} o
 * `expiresInSeconds` is set only when the token runs out by itself: Google sends refresh_token_expires_in "only when the
 * user grants time-based access" (OAuth 2.0 for iOS & Desktop Apps, the token response).
 * @returns {Promise<{ refreshToken: string, scope: string, expiresInSeconds?: number }>}
 */
export async function exchangeCode(o) {
  const body = new URLSearchParams({ client_id: o.clientId, client_secret: o.clientSecret, code: o.code, code_verifier: o.verifier, grant_type: 'authorization_code', redirect_uri: o.redirectUri });
  const r = await (o.fetch ?? fetch)(GOOGLE_TOKEN_URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() });
  const data = /** @type {{ refresh_token?: string, scope?: string, refresh_token_expires_in?: number, error?: string }} */ (await r.json().catch(() => ({})));
  if (!r.ok) throw new GoogleError(tokenProblem(r.status, data), r.status, 'token');
  if (typeof data.refresh_token !== 'string' || !data.refresh_token) {
    throw new Error('Google gave no refresh token: remove Rawe Ceek at https://myaccount.google.com/connections and run the command again.');
  }
  const expires = Number(data.refresh_token_expires_in);
  return { refreshToken: data.refresh_token, scope: String(data.scope ?? ''), ...(Number.isFinite(expires) && expires > 0 ? { expiresInSeconds: expires } : {}) };
}
