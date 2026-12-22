// RW.CAL-SYNC.GOOGLE-API: the sessions written into the user's own Google Calendar. The user, 2026-12-12: "raweceek
// proposal: Write the events into the user's Google Calendar through the Google Calendar API - okay".
//
// The Calendar API is a fake in memory (fakeGoogle below): it answers as Google's does for the calls the writer makes,
// keeps a deleted event as status "cancelled" (an insert of its id gets 409), and records every call. No live call to
// Google, ever, from a test.
import { describe, expect, it } from 'vitest';
import demo from './fixtures/demo/race-data.json';
import { buildFeed, parseFeedRequest, type FeedRequest } from '../lib/cal/feed';
import { memoryStore } from '../service/sync/firestore.mjs';
import type { DocStore } from '../service/sync/firestore.mjs';
import {
  CALENDAR_API,
  GOOGLE_AUTH_URL,
  GOOGLE_SCOPE,
  GOOGLE_STATE_PATH,
  GOOGLE_TOKEN_URL,
  base32hex,
  calendarTitle,
  consentUrl,
  exchangeCode,
  googleConfig,
  googleRoutes,
  googleWriter,
  patchBody,
  pkcePair,
  planSeries,
  scrub,
  seriesEvents,
  sessionEvent,
  sessionUid,
} from '../service/sync/google.mjs';
import type { GoogleEvent } from '../service/sync/google.mjs';
import { SERIES_NAMES, paths } from '../service/sync/sync.mjs';
import type { ResultDoc, Round, SeasonDoc, Session } from '../src/lib/raceData';

const NOW = new Date('2026-12-01T10:00:00Z');
// made-up values that only look like the real ones: the tests check none of them leaks into a status, a log or an error.
// Each is joined at run time, so no source line holds a credential-like literal (a secret scanner reads one as a leak).
const made = (what: string) => ['made-up', what, 'for-specs'].join('-');
const ACCESS = made('access');
const OAUTH_SECRET = made('oauth-secret');
const GRANTED_REFRESH = made('granted-refresh');
const ENV = { RAWE_CEEK_GOOGLE_CLIENT_ID: `${made('client-id')}.apps.example`, RAWE_CEEK_GOOGLE_CLIENT_SECRET: made('secret'), RAWE_CEEK_GOOGLE_REFRESH_TOKEN: made('refresh') };
const SECRETS = Object.values(ENV);
/** The text of a form body (the token endpoint is sent a URL-encoded string or a URLSearchParams). */
const formText = (body: RequestInit['body']) => (typeof body === 'string' ? body : body instanceof URLSearchParams ? body.toString() : '');

const session = (id: string, kind: Session['kind'], startUtc: string, more: Partial<Session> = {}): Session => ({
  id, kind, name: kind === 'race' ? 'Race' : kind === 'qualifying' ? 'Qualifying' : 'Practice 1', startUtc, endUtc: null, localDate: startUtc.slice(0, 10),
  timeConfidence: 'confirmed', status: 'upcoming', resultsState: 'none', ...more,
});
const round = (sessions: Session[], more: Partial<Round> = {}): Round => ({
  round: 24, name: 'Abu Dhabi Grand Prix', circuitName: 'Yas Marina Circuit', city: 'Abu Dhabi', country: 'United Arab Emirates', countryCode: 'AE', timeZone: 'Asia/Dubai',
  lat: null, long: null, startDate: '2026-12-04', endDate: '2026-12-06', status: 'scheduled', source: { name: 'Jolpica', url: 'https://api.jolpi.ca', fetchedAt: '2026-11-30T08:00:00Z' }, sessions, ...more,
});
const f1 = (sessions: Session[], season = 2026): SeasonDoc => ({ series: 'f1', season, rounds: [round(sessions)] });

const quali = session('r24-q', 'qualifying', '2026-12-05T14:00:00Z');
const race = session('r24-race', 'race', '2026-12-06T13:00:00Z');

interface FakeEvent { id: string; status: string; [k: string]: unknown }

/** Google's Calendar API and token endpoint, in memory, as far as the writer uses them. */
function fakeGoogle(o: { tokenError?: string; failInsertAt?: number; rateLimitAfter?: number; listHidesDeleted?: boolean } = {}) {
  const calendars = new Map<string, { summary: string; events: Map<string, FakeEvent> }>();
  const calls: { method: string; url: string; body?: unknown }[] = [];
  let made = 0;
  let writes = 0;
  const json = (status: number, body: unknown) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const error = (status: number, reason: string, message: string) => json(status, { error: { code: status, message, errors: [{ reason, message }] } });
  /** A patch: objects merged, null clears (Google's patch semantics). */
  const merge = (to: Record<string, unknown>, from: Record<string, unknown>) => {
    for (const [k, v] of Object.entries(from)) {
      if (v === null) delete to[k];
      else if (typeof v === 'object' && !Array.isArray(v) && typeof to[k] === 'object' && to[k] !== null) merge(to[k] as Record<string, unknown>, v as Record<string, unknown>);
      else to[k] = structuredClone(v);
    }
  };
  const fakeFetch = (async (input: string | URL | Request, init: RequestInit = {}) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const method = init.method ?? 'GET';
    const body: unknown = typeof init.body === 'string' && init.body.startsWith('{') ? JSON.parse(init.body) : init.body;
    calls.push({ method, url: url.toString(), ...(body !== undefined ? { body } : {}) });
    if (url.toString() === GOOGLE_TOKEN_URL) {
      const form = new URLSearchParams(formText(init.body));
      if (o.tokenError) return json(400, { error: o.tokenError, error_description: `Bad Request for ${form.get('refresh_token')}` });
      expect(form.get('grant_type')).toBe('refresh_token');
      return json(200, { access_token: ACCESS, expires_in: 3599, token_type: 'Bearer' });
    }
    expect(url.origin + url.pathname.slice(0, '/calendar/v3'.length)).toBe(CALENDAR_API);
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${ACCESS}`);
    const parts = url.pathname.slice('/calendar/v3/'.length).split('/').map(decodeURIComponent);
    const isWrite = method !== 'GET';
    if (isWrite && o.rateLimitAfter !== undefined && writes >= o.rateLimitAfter) return error(403, 'rateLimitExceeded', 'Rate Limit Exceeded');
    if (isWrite) writes++;
    if (parts.length === 1 && parts[0] === 'calendars' && method === 'POST') {
      const id = `cal${++made}@group.calendar.google.com`;
      calendars.set(id, { summary: (body as { summary: string }).summary, events: new Map() });
      return json(200, { id, summary: (body as { summary: string }).summary });
    }
    const cal = calendars.get(parts[1]);
    if (!cal) return error(404, 'notFound', 'Not Found');
    if (parts.length === 3 && method === 'GET') {
      expect(url.searchParams.get('showDeleted')).toBe('true');
      // Google lists a deleted event for a while only; it keeps its id much longer (an insert of it gets 409)
      const all = [...cal.events.values()].filter((e) => !(o.listHidesDeleted && e.status === 'cancelled'));
      const size = Number(url.searchParams.get('maxResults'));
      const from = Number(url.searchParams.get('pageToken') || 0);
      const page = all.slice(from, from + Math.min(size, 3)); // three to a page: the paging is followed
      return json(200, { items: page.map((e) => ({ id: e.id, status: e.status, extendedProperties: e.extendedProperties })), ...(from + 3 < all.length ? { nextPageToken: String(from + 3) } : {}) });
    }
    if (parts.length === 3 && method === 'POST') {
      const e = body as FakeEvent;
      if (!/^[a-v0-9]{5,1024}$/.test(e.id)) return error(400, 'invalid', 'Invalid resource id value.');
      if (o.failInsertAt !== undefined && cal.events.size === o.failInsertAt) return error(500, 'backendError', 'Backend Error');
      if (cal.events.has(e.id)) return error(409, 'duplicate', 'The requested identifier already exists.');
      cal.events.set(e.id, structuredClone(e));
      return json(200, e);
    }
    const ev = cal.events.get(parts[3]);
    if (parts.length === 4 && method === 'PATCH') {
      if (!ev) return error(404, 'notFound', 'Not Found');
      merge(ev, body as Record<string, unknown>);
      return json(200, ev);
    }
    if (parts.length === 4 && method === 'DELETE') {
      if (!ev) return error(404, 'notFound', 'Not Found');
      if (ev.status === 'cancelled') return error(410, 'deleted', 'Resource has been deleted');
      ev.status = 'cancelled';
      return json(204, null);
    }
    return error(400, 'badRequest', `no such call in the fake: ${method} ${url.pathname}`);
  }) as typeof globalThis.fetch;
  const live = (calendarId: string) => [...(calendars.get(calendarId)?.events.values() ?? [])].filter((e) => e.status !== 'cancelled');
  return { fetch: fakeFetch, calls, calendars, live, writes: () => calls.filter((c) => c.method !== 'GET' && c.url !== GOOGLE_TOKEN_URL) };
}

function setup(o: { env?: NodeJS.ProcessEnv; google?: ReturnType<typeof fakeGoogle>; store?: () => DocStore | null; writesPerRun?: number; now?: () => Date } = {}) {
  const store = memoryStore();
  const google = o.google ?? fakeGoogle();
  const logs: string[] = [];
  const writer = googleWriter({
    store: o.store ?? (() => store),
    env: o.env ?? ENV,
    fetch: google.fetch,
    now: o.now ?? (() => NOW),
    log: { info: (m) => logs.push(m), warn: (m) => logs.push(m) },
    ...(o.writesPerRun ? { writesPerRun: o.writesPerRun } : {}),
  });
  const put = (doc: SeasonDoc) => store.set(paths.season(doc.series, doc.season), doc as never);
  const write = async (trigger: 'schedule' | 'after-sync' | 'write-now' = 'schedule') => {
    const started = writer.write(trigger, new AbortController().signal);
    if (started === false) throw new Error('a write was under way');
    return started;
  };
  const f1Calendar = () => (store.docs.get(GOOGLE_STATE_PATH) as { calendars: Record<string, { id: string }> } | undefined)?.calendars.f1?.id ?? '';
  return { store, google, logs, writer, put, write, f1Calendar };
}

const idOf = (s: Session, season = 2026) => base32hex(sessionUid('f1', season, s.id));

describe('the writer', () => {
  it("makes the app's own calendar on the first run and adds each session, keyed by the feed's UID", async () => {
    const t = setup();
    await t.put(f1([quali, race]));
    const run = await t.write();
    expect(run).toMatchObject({ ok: true, added: 2, moved: 0, cancelled: 0, unchanged: 0, more: false, calendarsMade: ['Rawe Ceek: Formula 1'], errors: [] });
    const calendarId = t.f1Calendar();
    expect(calendarId).toMatch(/@group\.calendar\.google\.com$/);
    // one calendar, the series' own, never the primary: a series with no data gets none
    expect([...t.google.calendars.values()].map((c) => c.summary)).toEqual(['Rawe Ceek: Formula 1']);
    expect(t.google.calls.some((c) => c.url.includes('/calendars/primary'))).toBe(false);
    const events = t.google.live(calendarId);
    expect(events.map((e) => e.id).sort()).toEqual([idOf(quali), idOf(race)].sort());
    const raceEvent = t.google.calendars.get(calendarId)!.events.get(idOf(race))!;
    expect(raceEvent).toMatchObject({
      summary: 'F1 Race: Abu Dhabi Grand Prix',
      location: 'Yas Marina Circuit, Abu Dhabi, United Arab Emirates',
      start: { dateTime: '2026-12-06T13:00:00Z' },
      end: { dateTime: '2026-12-06T15:00:00Z' },
      status: 'confirmed',
      transparency: 'transparent',
      extendedProperties: { private: { raweCeekUid: 'f1-2026-r24-race@rawe-ceek', raweCeekSeason: '2026' } },
    });
    expect(raceEvent.description).toContain('Track time: Sun 6 Dec, 17:00 (Asia/Dubai).');
    expect(t.writer.status()).toMatchObject({ on: true, lastWrite: { added: 2 }, lastError: null, calendars: [{ series: 'f1', title: 'Rawe Ceek: Formula 1' }] });
  });

  it('writes nothing again on a rerun: no duplicate, no second calendar', async () => {
    const t = setup();
    await t.put(f1([quali, race]));
    await t.write();
    const before = t.google.writes().length;
    const again = await t.write('after-sync');
    expect(again).toMatchObject({ ok: true, added: 0, moved: 0, cancelled: 0, unchanged: 2, calendarsMade: [] });
    expect(t.google.writes().length).toBe(before);
    expect(t.google.calendars.size).toBe(1);
    expect(t.google.calendars.get(t.f1Calendar())!.events.size).toBe(2);
  });

  it('patches the same event when a time moves', async () => {
    const t = setup();
    await t.put(f1([quali, race]));
    await t.write();
    await t.put(f1([quali, { ...race, startUtc: '2026-12-06T14:00:00Z' }]));
    const run = await t.write();
    expect(run).toMatchObject({ ok: true, added: 0, moved: 1, cancelled: 0, unchanged: 1 });
    const patches = t.google.writes().filter((c) => c.method === 'PATCH');
    expect(patches).toHaveLength(1);
    expect(patches[0].url).toContain(`/events/${idOf(race)}`);
    const events = t.google.calendars.get(t.f1Calendar())!.events;
    expect(events.size).toBe(2);
    expect(events.get(idOf(race))).toMatchObject({ start: { dateTime: '2026-12-06T14:00:00Z' }, end: { dateTime: '2026-12-06T16:00:00Z' } });
    expect(String(events.get(idOf(race))!.description)).toContain('18:00 (Asia/Dubai)');
  });

  it('turns a placeholder day into a timed event, the date cleared (a patch merges, so the old field is sent as null)', async () => {
    const t = setup();
    const tba = { ...race, timeConfidence: 'placeholder' as const, startUtc: '2026-12-06T12:00:00Z' };
    await t.put(f1([tba]));
    await t.write();
    const events = t.google.calendars.get(t.f1Calendar())!.events;
    expect(events.get(idOf(race))).toMatchObject({ summary: 'F1 Race: Abu Dhabi Grand Prix (time to be announced)', start: { date: '2026-12-06' }, end: { date: '2026-12-07' }, status: 'tentative' });
    await t.put(f1([race]));
    expect(await t.write()).toMatchObject({ moved: 1 });
    expect(events.get(idOf(race))!.start).toEqual({ dateTime: '2026-12-06T13:00:00Z' });
    expect(events.get(idOf(race))!.end).toEqual({ dateTime: '2026-12-06T15:00:00Z' });
    expect(events.get(idOf(race))).toMatchObject({ summary: 'F1 Race: Abu Dhabi Grand Prix', status: 'confirmed' });
  });

  it('cancels the event of a session gone from a season that was read, and of a session cancelled', async () => {
    const t = setup();
    const sprint = session('r24-sprint', 'sprint', '2026-12-05T10:00:00Z');
    await t.put(f1([sprint, quali, race]));
    await t.write();
    await t.put(f1([{ ...quali, status: 'cancelled' }, race]));
    const run = await t.write();
    expect(run).toMatchObject({ ok: true, added: 0, moved: 0, cancelled: 2, unchanged: 1 });
    const events = t.google.calendars.get(t.f1Calendar())!.events;
    expect(events.get(idOf(sprint))!.status).toBe('cancelled');
    expect(events.get(idOf(quali))!.status).toBe('cancelled');
    expect(events.get(idOf(race))!.status).toBe('confirmed');
    // and a rerun leaves them be
    expect(await t.write()).toMatchObject({ added: 0, moved: 0, cancelled: 0, unchanged: 2 });
  });

  for (const [how, listHidesDeleted, calls] of [['patched back, as the list still shows it', false, ['PATCH']], ['inserted, 409, then patched, once the list no longer shows it', true, ['POST', 'PATCH']]] as const) {
    it(`brings a cancelled event back under the same id when its session returns: ${how}`, async () => {
      const t = setup({ google: fakeGoogle({ listHidesDeleted }) });
      await t.put(f1([quali, race]));
      await t.write();
      await t.put(f1([race]));
      expect(await t.write()).toMatchObject({ cancelled: 1 });
      const before = t.google.writes().length;
      await t.put(f1([quali, race]));
      const run = await t.write();
      expect(run).toMatchObject({ ok: true, added: 1, moved: 0, errors: [] });
      expect(t.google.writes().slice(before).map((c) => c.method)).toEqual(calls);
      const events = t.google.calendars.get(t.f1Calendar())!.events;
      expect(events.size).toBe(2);
      expect(events.get(idOf(quali))!.status).toBe('confirmed');
    });
  }

  it('keeps the events of a season that could not be read', async () => {
    const t = setup();
    await t.put(f1([race], 2026));
    await t.put(f1([session('r1-race', 'race', '2027-03-07T05:00:00Z')], 2027));
    expect(await t.write()).toMatchObject({ added: 2 });
    t.store.docs.delete(paths.season('f1', 2027));
    expect(await t.write()).toMatchObject({ ok: true, cancelled: 0, unchanged: 1 });
    expect(t.google.live(t.f1Calendar())).toHaveLength(2);
  });

  it('makes the calendar again when the user removed it in Google Calendar', async () => {
    const t = setup();
    await t.put(f1([race]));
    await t.write();
    const first = t.f1Calendar();
    t.google.calendars.delete(first);
    const run = await t.write();
    expect(run).toMatchObject({ ok: true, added: 1, calendarsMade: ['Rawe Ceek: Formula 1'] });
    expect(t.f1Calendar()).not.toBe(first);
    expect(t.google.calendars.size).toBe(1);
  });

  it('follows the pages of the list, so a long season is never written twice', async () => {
    const t = setup();
    const many = Array.from({ length: 8 }, (_, i) => session(`r24-p${i}`, 'practice', `2026-12-0${(i % 3) + 4}T0${i}:00:00Z`));
    await t.put(f1(many));
    expect(await t.write()).toMatchObject({ added: 8 });
    expect(await t.write()).toMatchObject({ added: 0, unchanged: 8 });
    expect(t.google.calls.filter((c) => c.method === 'GET' && c.url.includes('pageToken=')).length).toBeGreaterThan(0);
  });

  it('stops at its budget, the nearest sessions first, and the next run goes on', async () => {
    const t = setup({ writesPerRun: 2 });
    const past = session('r23-race', 'race', '2026-11-29T16:00:00Z');
    await t.put(f1([past, race, quali]));
    const first = await t.write();
    expect(first).toMatchObject({ ok: true, added: 2, more: true });
    expect(t.google.live(t.f1Calendar()).map((e) => e.id)).toEqual([idOf(quali), idOf(race)]);
    expect(await t.write()).toMatchObject({ added: 1, more: false, unchanged: 2 });
  });

  it('stops when Google asks to slow down, says so, and goes on in the next run', async () => {
    const google = fakeGoogle({ rateLimitAfter: 2 }); // the calendar and one event
    const t = setup({ google });
    await t.put(f1([quali, race]));
    const run = await t.write();
    expect(run!.ok).toBe(false);
    expect(run!.more).toBe(true);
    expect(run!.added).toBe(1);
    expect(run!.errors[0].message).toMatch(/403 \(rateLimitExceeded\).*slow down/);
  });

  it('writes every series asked for, each in a calendar of its own, the WEC class picked', async () => {
    const t = setup({ env: { ...ENV, RAWE_CEEK_GOOGLE_SERIES: 'wec, f1', RAWE_CEEK_GOOGLE_WEC_CLASS: 'lmgt3' } });
    await t.put(f1([race]));
    const wec: SeasonDoc = {
      series: 'wec', season: 2026, rounds: [round([
        session('hq', 'hyperpole', '2026-11-06T10:00:00Z', { class: 'hypercar', name: 'Hyperpole Hypercar' }),
        session('gq', 'hyperpole', '2026-11-06T11:00:00Z', { class: 'lmgt3', name: 'Hyperpole LMGT3' }),
        session('race', 'race', '2026-11-07T11:00:00Z', { name: '8 Hours of Bahrain' }),
      ], { name: '8 Hours of Bahrain', timeZone: 'Asia/Bahrain' })],
    };
    await t.put(wec);
    await t.put({ series: 'f2', season: 2026, rounds: [round([race])] });
    expect(await t.write()).toMatchObject({ ok: true, added: 3, calendarsMade: ['Rawe Ceek: Formula 1', 'Rawe Ceek: FIA WEC'] });
    const titles = [...t.google.calendars.values()].map((c) => c.summary);
    expect(titles).toEqual(['Rawe Ceek: Formula 1', 'Rawe Ceek: FIA WEC']);
    const wecId = (t.store.docs.get(GOOGLE_STATE_PATH) as { calendars: Record<string, { id: string }> }).calendars.wec.id;
    expect(t.google.live(wecId).map((e) => (e.extendedProperties as { private: { raweCeekUid: string } }).private.raweCeekUid).sort()).toEqual(['wec-2026-gq@rawe-ceek', 'wec-2026-race@rawe-ceek']);
    expect(t.writer.status()).toMatchObject({ series: ['f1', 'wec'], wecClass: 'lmgt3' });
  });

  it('records one series failing and goes on with the next', async () => {
    const google = fakeGoogle({ failInsertAt: 0 });
    const t = setup({ google, env: { ...ENV, RAWE_CEEK_GOOGLE_SERIES: 'f1,f2' } });
    await t.put(f1([race]));
    await t.put({ series: 'f2', season: 2026, rounds: [round([race])] });
    const run = await t.write();
    expect(run!.ok).toBe(false);
    expect(run!.errors).toHaveLength(2); // the fake fails the first event of every calendar
    expect(run!.errors.map((e) => e.series)).toEqual(['f1', 'f2']);
    expect(t.writer.status().lastError?.message).toMatch(/^Formula 1: adding an event to Rawe Ceek: Formula 1: Google answered 500 \(backendError\)/);
  });

  it('says what to do when Google refuses the refresh token, and never shows it', async () => {
    const t = setup({ google: fakeGoogle({ tokenError: 'invalid_grant' }) });
    await t.put(f1([race]));
    const run = await t.write();
    expect(run!.ok).toBe(false);
    expect(run!.errors).toHaveLength(1); // the token is refused once: no call for the other series
    expect(run!.errors[0].message).toContain('invalid_grant');
    expect(run!.errors[0].message).toContain('npm run google-consent');
    const seen = JSON.stringify([run, t.writer.status(), t.logs]);
    for (const s of SECRETS) expect(seen).not.toContain(s);
  });

  it('says what to set when the key file of the data is not set, and calls no one', async () => {
    const t = setup({ store: () => null });
    const run = await t.write();
    expect(run!.ok).toBe(false);
    expect(run!.errors[0].message).toBe('RAWE_CEEK_FIREBASE_KEY_FILE is not set on this PC: the season data cannot be read');
    expect(t.google.calls).toEqual([]);
  });

  it('runs one write at a time', async () => {
    const t = setup();
    await t.put(f1([race]));
    const first = t.writer.write('schedule', new AbortController().signal);
    expect(first).not.toBe(false);
    expect(t.writer.status().running).toMatchObject({ trigger: 'schedule' });
    expect(t.writer.write('write-now', new AbortController().signal)).toBe(false);
    await first;
    expect(t.writer.status().running).toBeNull();
  });
});

describe('off without its variables', () => {
  it('is off, says which variable is missing, and calls neither Google nor the store', async () => {
    let asked = 0;
    const t = setup({ env: {}, store: () => (asked++, memoryStore()) });
    expect(await t.writer.write('schedule', new AbortController().signal)).toBeNull();
    expect(t.google.calls).toEqual([]);
    expect(asked).toBe(0);
    expect(t.writer.status()).toMatchObject({
      on: false,
      why: 'RAWE_CEEK_GOOGLE_CLIENT_ID, RAWE_CEEK_GOOGLE_CLIENT_SECRET and RAWE_CEEK_GOOGLE_REFRESH_TOKEN are not set on this PC',
      missing: ['RAWE_CEEK_GOOGLE_CLIENT_ID', 'RAWE_CEEK_GOOGLE_CLIENT_SECRET', 'RAWE_CEEK_GOOGLE_REFRESH_TOKEN'],
      lastWrite: null,
      lastError: null,
    });
  });

  it('names only the variable that is missing, and a blank one counts as missing', () => {
    expect(googleConfig({ ...ENV, RAWE_CEEK_GOOGLE_REFRESH_TOKEN: '  ' })).toEqual({ on: false, missing: ['RAWE_CEEK_GOOGLE_REFRESH_TOKEN'], why: 'RAWE_CEEK_GOOGLE_REFRESH_TOKEN is not set on this PC' });
  });

  it('reads the optional series and class, and says what it left out', () => {
    const cfg = googleConfig({ ...ENV, RAWE_CEEK_GOOGLE_SERIES: 'fe;nascar,F1', RAWE_CEEK_GOOGLE_WEC_CLASS: 'lmp2' });
    expect(cfg).toMatchObject({ on: true, series: ['f1', 'fe'], wecClass: 'hypercar' });
    expect(cfg.on && cfg.notes).toEqual(['RAWE_CEEK_GOOGLE_SERIES: nascar left out (no such series)', 'RAWE_CEEK_GOOGLE_WEC_CLASS: "lmp2" is no class, hypercar is used']);
    expect(googleConfig({ ...ENV, RAWE_CEEK_GOOGLE_SERIES: 'nascar' })).toMatchObject({ on: false, missing: [] });
    expect(googleConfig(ENV)).toMatchObject({ on: true, series: Object.keys(SERIES_NAMES) });
  });

  it('keeps every secret out of the status and of a message', () => {
    const t = setup();
    const status = JSON.stringify(t.writer.status());
    for (const s of SECRETS) expect(status).not.toContain(s);
    const cfg = googleConfig(ENV);
    const message = scrub(new Error(`Google said no to ${ENV.RAWE_CEEK_GOOGLE_REFRESH_TOKEN} for ${ENV.RAWE_CEEK_GOOGLE_CLIENT_ID}`), cfg);
    for (const s of SECRETS) expect(message).not.toContain(s);
    expect(message).toContain('[hidden]');
  });
});

describe('the routes', () => {
  /** Calls the routes as the kit's server would, and gives the answer or `next`. */
  function call(routes: ReturnType<typeof googleRoutes>, method: string, url: string) {
    return new Promise<{ status: number; body: unknown; next: boolean }>((resolve) => {
      let status = 0;
      const res = {
        writeHead(s: number) {
          status = s;
          return res;
        },
        end(text: string) {
          resolve({ status, body: JSON.parse(text), next: false });
        },
      };
      routes({ method, url } as never, res as never, () => resolve({ status: 0, body: undefined, next: true }));
    });
  }

  it('gives the status, starts a write (202), refuses a second while one runs (409)', async () => {
    const t = setup();
    await t.put(f1([race]));
    const routes = googleRoutes(t.writer, new AbortController().signal);
    const status = await call(routes, 'GET', '/google/status');
    expect(status).toMatchObject({ status: 200, body: { on: true, why: null, everyMinutes: 15, lastWrite: null } });
    expect(await call(routes, 'POST', '/google/write-now')).toEqual({ status: 202, body: { started: true }, next: false });
    const busy = await call(routes, 'POST', '/google/write-now');
    expect(busy.status).toBe(409);
    expect(busy.body).toMatchObject({ started: false, running: { trigger: 'write-now' } });
    await new Promise((r) => setTimeout(r, 20));
    expect(t.writer.status().lastWrite).toMatchObject({ trigger: 'write-now', added: 1 });
  });

  it('answers 503 with the reason while off, and leaves every other route to the next handler', async () => {
    const t = setup({ env: {} });
    const routes = googleRoutes(t.writer, new AbortController().signal);
    expect(await call(routes, 'POST', '/google/write-now')).toEqual({ status: 503, body: { started: false, why: 'RAWE_CEEK_GOOGLE_CLIENT_ID, RAWE_CEEK_GOOGLE_CLIENT_SECRET and RAWE_CEEK_GOOGLE_REFRESH_TOKEN are not set on this PC' }, next: false });
    expect((await call(routes, 'GET', '/google/write-now')).next).toBe(true);
    expect((await call(routes, 'GET', '/status')).next).toBe(true);
  });
});

describe('the same words as the feed', () => {
  const docs = (demo as { docs: Record<string, unknown> }).docs;
  const seasons = Object.entries(docs).filter(([p]) => /^series\/[^/]+\/seasons\/\d+$/.test(p)).map(([, d]) => d as SeasonDoc);
  const ask = (file: string, query: Record<string, string> = {}) => parseFeedRequest(file, query) as FeedRequest;
  /** The feed's events, unescaped, by UID. */
  function feedEvents(text: string) {
    const out = new Map<string, Record<string, string>>();
    let cur: Record<string, string> | null = null;
    for (const l of text.replace(/\r\n /g, '').split('\r\n')) {
      if (l === 'BEGIN:VEVENT') cur = {};
      else if (l === 'END:VEVENT' && cur) {
        out.set(cur.UID, cur);
        cur = null;
      } else if (cur) {
        const i = l.indexOf(':');
        cur[l.slice(0, i).split(';')[0]] = l.slice(i + 1).replace(/\\n/g, '\n').replace(/\\([,;\\])/g, '$1');
      }
    }
    return out;
  }
  const ics = (t: { date: string } | { dateTime: string }) => ('date' in t ? t.date.replace(/-/g, '') : t.dateTime.replace(/[-:]/g, ''));

  it("gives every session of the demo data the feed's UID, summary, place, description, times and status", () => {
    let compared = 0;
    for (const [series, wecClass] of [['f1', 'hypercar'], ['f2', 'hypercar'], ['f3', 'hypercar'], ['f1academy', 'hypercar'], ['wec', 'hypercar'], ['wec', 'lmgt3'], ['fe', 'hypercar']] as const) {
      const feed = feedEvents(buildFeed({ req: ask(`${series}.ics`, { wec: wecClass }), seasons, now: NOW.getTime(), origin: null }));
      const mine = seriesEvents(series, seasons, wecClass);
      expect(mine.size, series).toBe(feed.size);
      for (const e of mine.values()) {
        const uid = e.extendedProperties.private.raweCeekUid;
        const f = feed.get(uid);
        expect(f, uid).toBeDefined();
        expect(e.id).toBe(base32hex(uid));
        expect(e.summary).toBe(f!.SUMMARY);
        expect(e.location ?? '').toBe(f!.LOCATION ?? '');
        expect(e.description).toBe(f!.DESCRIPTION);
        expect(ics(e.start)).toBe(f!.DTSTART);
        expect(ics(e.end)).toBe(f!.DTEND);
        expect(e.status.toUpperCase()).toBe(f!.STATUS);
        compared++;
      }
    }
    expect(compared).toBeGreaterThan(100);
  });

  it('gives an id Google takes: base32hex, 5 to 1024 characters, the same for the same session', () => {
    const ids = new Set<string>();
    for (const series of Object.keys(SERIES_NAMES) as (keyof typeof SERIES_NAMES)[]) {
      for (const e of seriesEvents(series, seasons, 'hypercar').values()) {
        expect(e.id).toMatch(/^[a-v0-9]{5,1024}$/);
        ids.add(e.id);
      }
    }
    expect(ids.size).toBeGreaterThan(100);
    // RFC 4648's own test vectors, base32hex in lower case without the padding
    expect(['', 'f', 'fo', 'foo', 'foob', 'fooba', 'foobar'].map(base32hex)).toEqual(['', 'co', 'cpng', 'cpnmu', 'cpnmuog', 'cpnmuoj1', 'cpnmuoj1e8']);
  });
});

describe('no winners, ever', () => {
  const docs = (demo as { docs: Record<string, unknown> }).docs;
  const seasons = Object.entries(docs).filter(([p]) => /^series\/[^/]+\/seasons\/\d+$/.test(p)).map(([, d]) => d as SeasonDoc);
  const results = Object.entries(docs).filter(([p]) => /\/results\//.test(p)).map(([, d]) => d as ResultDoc);

  it('carries no name, result or summary from any result of the demo data, in any event written', async () => {
    expect(results.length).toBeGreaterThan(5);
    const names = new Set(results.flatMap((r) => r.rows.map((row) => row.driverName)).filter((n) => n.length > 3));
    const summaries = results.map((r) => r.summary).filter((s): s is string => !!s);
    expect(names.size).toBeGreaterThan(20);
    // the whole demo data (results too) in the store, every series written, as the service would
    const t = setup({ writesPerRun: 100_000, now: () => new Date('2026-06-01T10:00:00Z') });
    for (const [path, doc] of Object.entries(docs)) if (/^series\//.test(path)) t.store.docs.set(path, doc as never);
    const run = await t.write();
    expect(run!.errors).toEqual([]);
    const bodies = t.google.writes().filter((c) => /\/events/.test(c.url)).map((c) => JSON.stringify(c.body));
    expect(bodies.length).toBeGreaterThan(100);
    expect(bodies.length).toBe(run!.added);
    const text = bodies.join('\n').replace(/"(id|raweCeekUid|raweCeekHash)":"[^"]*"/g, '');
    for (const n of names) expect(text, n).not.toContain(n);
    for (const s of summaries) expect(text).not.toContain(s.slice(0, 40));
    expect(text).not.toMatch(/\bwin(s|ner)?\b|\bP1\b|podium/i);
    expect(seasons.length).toBeGreaterThan(5);
  });
});

describe('the plan', () => {
  const event = (s: Session, more: Partial<Session> = {}): GoogleEvent => sessionEvent('f1', 2026, round([s]), { ...s, ...more });

  it('inserts what is new, patches what changed, deletes what is gone, and leaves the rest', () => {
    const a = event(quali);
    const b = event(race);
    const moved = event(race, { startUtc: '2026-12-06T14:00:00Z' });
    const have = new Map([[a.id, { id: a.id, status: 'confirmed', extendedProperties: a.extendedProperties }], ['gone', { id: 'gone', status: 'confirmed', extendedProperties: { private: { raweCeekUid: 'x', raweCeekSeason: '2026' } } }]]);
    expect(planSeries(new Map([[a.id, a], [b.id, b]]), have, new Set(['2026']), NOW.getTime()).steps.map((s) => [s.op, s.id])).toEqual([['delete', 'gone'], ['insert', b.id]]); // a gone session counts as now: before the later ones
    const have2 = new Map([[b.id, { id: b.id, status: 'confirmed', extendedProperties: b.extendedProperties }]]);
    expect(planSeries(new Map([[b.id, moved]]), have2, new Set(['2026']), NOW.getTime())).toMatchObject({ steps: [{ op: 'patch', id: b.id }], unchanged: 0 });
    expect(planSeries(new Map([[b.id, b]]), have2, new Set(['2026']), NOW.getTime())).toEqual({ steps: [], unchanged: 1 });
    // a season not read keeps its events
    expect(planSeries(new Map(), have, new Set(['2027']), NOW.getTime()).steps).toEqual([]);
  });

  it('never inserts a session that is cancelled', () => {
    const c = event(race, { status: 'cancelled' });
    expect(planSeries(new Map([[c.id, c]]), new Map(), new Set(['2026']), NOW.getTime()).steps).toEqual([]);
  });

  it('clears what a patch would otherwise keep: the date of a day now timed, a place gone', () => {
    const e = sessionEvent('f1', 2026, round([race], { circuitName: undefined, city: undefined, country: undefined }), race);
    expect(e.location).toBeUndefined();
    const body = patchBody(e);
    expect(body).not.toHaveProperty('id');
    expect(body).toMatchObject({ location: null, start: { date: null, dateTime: '2026-12-06T13:00:00Z' }, end: { date: null, dateTime: '2026-12-06T15:00:00Z' } });
  });

  it('names the calendar as the feed does', () => {
    expect(calendarTitle('f1academy')).toBe('Rawe Ceek: F1 Academy');
  });
});

describe('the one-time consent', () => {
  it('makes a PKCE pair as RFC 7636 says (its appendix B example)', () => {
    const seed = Buffer.from([116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37, 77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121]);
    expect(pkcePair(seed)).toEqual({ verifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk', challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM' });
    const { verifier } = pkcePair();
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('asks for the one scope, offline, with the challenge, the state and the loopback address', () => {
    const url = new URL(consentUrl({ clientId: 'id.apps.example', redirectUri: 'http://127.0.0.1:53111', challenge: 'chal', state: 'st' }));
    expect(`${url.origin}${url.pathname}`).toBe(GOOGLE_AUTH_URL);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      client_id: 'id.apps.example', redirect_uri: 'http://127.0.0.1:53111', response_type: 'code', scope: GOOGLE_SCOPE,
      code_challenge: 'chal', code_challenge_method: 'S256', state: 'st', access_type: 'offline', prompt: 'consent',
    });
    expect(GOOGLE_SCOPE).toBe('https://www.googleapis.com/auth/calendar.app.created');
  });

  it('trades the code for the refresh token, with the verifier', async () => {
    const sent: URLSearchParams[] = [];
    const fetch = (async (url: string, init: RequestInit) => {
      expect(url).toBe(GOOGLE_TOKEN_URL);
      sent.push(new URLSearchParams(formText(init.body)));
      return new Response(JSON.stringify({ access_token: ACCESS, refresh_token: GRANTED_REFRESH, scope: GOOGLE_SCOPE, expires_in: 3599 }), { status: 200 });
    }) as typeof globalThis.fetch;
    expect(await exchangeCode({ clientId: 'id', clientSecret: OAUTH_SECRET, code: 'c0de', verifier: 'v', redirectUri: 'http://127.0.0.1:1', fetch })).toEqual({ refreshToken: GRANTED_REFRESH, scope: GOOGLE_SCOPE });
    expect(Object.fromEntries(sent[0])).toEqual({ client_id: 'id', client_secret: OAUTH_SECRET, code: 'c0de', code_verifier: 'v', grant_type: 'authorization_code', redirect_uri: 'http://127.0.0.1:1' });
  });

  it('says what to do when Google gives no refresh token, or refuses the code', async () => {
    const answer = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
    const o = { clientId: 'id', clientSecret: OAUTH_SECRET, code: 'c', verifier: 'v', redirectUri: 'http://127.0.0.1:1' };
    await expect(exchangeCode({ ...o, fetch: answer(200, { access_token: ACCESS }) })).rejects.toThrow(/myaccount\.google\.com\/connections/);
    await expect(exchangeCode({ ...o, fetch: answer(401, { error: 'invalid_client' }) })).rejects.toThrow(/RAWE_CEEK_GOOGLE_CLIENT_ID and RAWE_CEEK_GOOGLE_CLIENT_SECRET/);
  });

  it('names a time-limited grant (refresh_token_expires_in), and only then', async () => {
    const answer = (body: unknown) => (async () => new Response(JSON.stringify(body), { status: 200 })) as unknown as typeof fetch;
    const o = { clientId: 'id', clientSecret: OAUTH_SECRET, code: 'c', verifier: 'v', redirectUri: 'http://127.0.0.1:1' };
    const limited = await exchangeCode({ ...o, fetch: answer({ refresh_token: GRANTED_REFRESH, scope: GOOGLE_SCOPE, refresh_token_expires_in: 86_400 }) });
    expect(limited.expiresInSeconds).toBe(86_400);
    const lasting = await exchangeCode({ ...o, fetch: answer({ refresh_token: GRANTED_REFRESH, scope: GOOGLE_SCOPE, refresh_token_expires_in: 'never' }) });
    expect('expiresInSeconds' in lasting).toBe(false);
  });
});
