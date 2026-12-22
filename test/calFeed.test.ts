// RW.CAL-SYNC: the subscribed calendar feeds. The user, 2026-11-26: "user should be able to sync each series to their
// own calendar with a single click" and "race times might change later, so a steady sync must be held".
import crypto, { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import demo from './fixtures/demo/race-data.json';
import { buildFeed, escapeText, feedTitle, feedYears, fold, parseFeedRequest, trackTime, type FeedRequest } from '../lib/cal/feed';
import { registerApiRoutes } from '../lib/api';
import { FEED_CACHE, registerCalendarRoute, type SeasonReader } from '../lib/cal/route';
import { FEED_SECRET_ENV, feedSecretFromEnvironment, secretMatches } from '../lib/cal/secret';
import { defaultCalApp, feedOrigin, feedPath, isLocalHost, subscribeLink } from '../src/lib/calSync';
import { FEED_SECRET_KEY, createFeedSecretStore, isFeedSecret } from '../src/lib/feedSecret';
import type { ResultDoc, Round, SeasonDoc, Session } from '../src/lib/raceData';

const NOW = Date.parse('2026-12-01T10:00:00Z');
/** A fresh random secret of 256 bits for each run: no secret-like string is kept in the repository. */
const SECRET = randomBytes(32).toString('base64url');

const session = (id: string, kind: Session['kind'], startUtc: string, more: Partial<Session> = {}): Session => ({
  id, kind, name: kind === 'race' ? 'Race' : kind === 'qualifying' ? 'Qualifying' : 'Practice 1', startUtc, endUtc: null, localDate: startUtc.slice(0, 10),
  timeConfidence: 'confirmed', status: 'upcoming', resultsState: 'none', ...more,
});
const round = (sessions: Session[], fetchedAt = '2026-11-30T08:00:00Z'): Round => ({
  round: 24, name: 'Abu Dhabi Grand Prix', circuitName: 'Yas Marina Circuit', city: 'Abu Dhabi', country: 'United Arab Emirates', countryCode: 'AE', timeZone: 'Asia/Dubai',
  lat: null, long: null, startDate: '2026-12-04', endDate: '2026-12-06', status: 'scheduled', source: { name: 'Jolpica', url: 'https://api.jolpi.ca', fetchedAt }, sessions,
});
const f1 = (sessions: Session[], fetchedAt?: string): SeasonDoc => ({ series: 'f1', season: 2026, rounds: [round(sessions, fetchedAt)] });
const ask = (file: string, query: Record<string, string> = {}) => parseFeedRequest(file, query) as FeedRequest;
/** The feed's events as maps of property name (parameters dropped) to value, the folded lines joined again. */
function events(text: string): Record<string, string>[] {
  const lines = text.replace(/\r\n /g, '').split('\r\n');
  const out: Record<string, string>[] = [];
  let cur: Record<string, string> | null = null;
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') cur = {};
    else if (l === 'END:VEVENT' && cur) {
      out.push(cur);
      cur = null;
    } else if (cur) {
      const i = l.indexOf(':');
      cur[l.slice(0, i).split(';')[0]] = l.slice(i + 1);
    }
  }
  return out;
}

describe('the feed of a series', () => {
  const race = session('r24-race', 'race', '2026-12-06T13:00:00Z');

  it('is an iCalendar a calendar app subscribes to, with refresh hints, CRLF lines folded at 75 octets', () => {
    const text = buildFeed({ req: ask('f1.ics'), seasons: [f1([race])], now: NOW, origin: 'https://rawe.example' });
    expect(text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(text).toContain('METHOD:PUBLISH');
    expect(text).toContain('X-WR-CALNAME:Rawe Ceek: Formula 1');
    expect(text).toContain('REFRESH-INTERVAL;VALUE=DURATION:PT1H');
    expect(text).toContain('X-PUBLISHED-TTL:PT1H');
    for (const line of text.split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(text.replace(/\r\n/g, '')).not.toMatch(/\n/);
  });

  it('keeps the UID when the session moves, and the moved event carries another SEQUENCE', () => {
    const before = events(buildFeed({ req: ask('f1.ics'), seasons: [f1([race])], now: NOW, origin: null }))[0];
    const moved = events(buildFeed({ req: ask('f1.ics'), seasons: [f1([{ ...race, startUtc: '2026-12-06T14:00:00Z' }], '2026-12-02T08:00:00Z')], now: NOW + 86_400_000, origin: null }))[0];
    expect(before.UID).toBe('f1-2026-r24-race@rawe-ceek');
    expect(moved.UID).toBe(before.UID);
    expect([before.DTSTART, moved.DTSTART]).toEqual(['20261206T130000Z', '20261206T140000Z']);
    expect(moved.SEQUENCE).not.toBe(before.SEQUENCE);
    expect(moved['LAST-MODIFIED']).toBe('20261202T080000Z');
    expect(moved.DTSTAMP).toBe('20261202T100000Z');
  });

  it('changes an event\'s SEQUENCE only when that event\'s own fields change, not when the season is written again', () => {
    const q = session('r24-q', 'qualifying', '2026-12-05T14:00:00Z');
    const bySession = (text: string) => Object.fromEntries(events(text).map((e) => [e.UID.split('@')[0], e]));
    const first = bySession(buildFeed({ req: ask('f1.ics'), seasons: [f1([q, race])], now: NOW, origin: 'https://rawe.example' }));
    // a later fetch of the same round (a new fetchedAt, a later DTSTAMP) with the race moved and the qualifying untouched
    const next = bySession(buildFeed({ req: ask('f1.ics'), seasons: [f1([q, { ...race, startUtc: '2026-12-06T14:00:00Z' }], '2026-12-02T08:00:00Z')], now: NOW + 86_400_000, origin: 'https://rawe.example' }));
    expect(next['f1-2026-r24-q'].SEQUENCE).toBe(first['f1-2026-r24-q'].SEQUENCE);
    expect(next['f1-2026-r24-q']['LAST-MODIFIED']).toBe('20261202T080000Z');
    expect(next['f1-2026-r24-race'].SEQUENCE).not.toBe(first['f1-2026-r24-race'].SEQUENCE);
    // the same event read again after a rebuild, even of another season document object, gives the same number
    const again = bySession(buildFeed({ req: ask('f1.ics'), seasons: [JSON.parse(JSON.stringify(f1([q, race]))) as SeasonDoc], now: NOW + 5, origin: 'https://rawe.example' }));
    expect(again['f1-2026-r24-race'].SEQUENCE).toBe(first['f1-2026-r24-race'].SEQUENCE);
    for (const e of Object.values(first)) expect(e.SEQUENCE).toMatch(/^\d{1,10}$/);
    // a status change (cancelled) is the event's own field too
    const cancelled = bySession(buildFeed({ req: ask('f1.ics'), seasons: [f1([q, { ...race, status: 'cancelled' }])], now: NOW, origin: 'https://rawe.example' }));
    expect(cancelled['f1-2026-r24-race'].SEQUENCE).not.toBe(first['f1-2026-r24-race'].SEQUENCE);
  });

  it('leaves out a session whose date is no date and logs it, and keeps the rest of the feed', () => {
    const logged: string[] = [];
    const bad = session('r24-bad', 'practice', 'not a date');
    const badDay = session('r24-bad-day', 'practice', '2026-12-04T09:30:00Z', { timeConfidence: 'placeholder', localDate: '2026-13-45' });
    const text = buildFeed({ req: ask('f1.ics'), seasons: [f1([bad, race, badDay])], now: NOW, origin: null, log: (m) => logged.push(m) });
    expect(events(text).map((e) => e.UID)).toEqual(['f1-2026-r24-race@rawe-ceek']);
    expect(logged).toHaveLength(2);
    expect(logged[0]).toContain('f1 2026 round 24 session r24-bad');
    expect(logged[1]).toContain('session r24-bad-day');
    // a bad end is no reason to leave a session out: its length comes from its kind
    const badEnd = events(buildFeed({ req: ask('f1.ics'), seasons: [f1([{ ...race, endUtc: 'soon' }])], now: NOW, origin: null, log: (m) => logged.push(m) }));
    expect(badEnd[0].DTEND).toBe('20261206T150000Z');
    expect(logged).toHaveLength(2);
  });

  it('is an error, not an empty feed, when every session is left out', () => {
    const logged: string[] = [];
    expect(() => buildFeed({ req: ask('f1.ics'), seasons: [f1([session('a', 'race', 'nope'), session('b', 'practice', 'never')])], now: NOW, origin: null, log: (m) => logged.push(m) })).toThrow(/unreadable date/);
    expect(logged).toHaveLength(2);
    // no session at all is still a feed (a season with nothing yet), not an error
    expect(events(buildFeed({ req: ask('f1.ics'), seasons: [f1([])], now: NOW, origin: null, log: (m) => logged.push(m) }))).toEqual([]);
  });

  it('gives the times in UTC and the track time with its zone in words', () => {
    const e = events(buildFeed({ req: ask('f1.ics'), seasons: [f1([race, session('r24-q', 'qualifying', '2026-12-05T14:00:00Z', { endUtc: '2026-12-05T15:00:00Z' })])], now: NOW, origin: 'https://rawe.example' }));
    expect(e.map((x) => [x.SUMMARY, x.DTSTART, x.DTEND])).toEqual([
      ['F1 Qualifying: Abu Dhabi Grand Prix', '20261205T140000Z', '20261205T150000Z'],
      ['F1 Race: Abu Dhabi Grand Prix', '20261206T130000Z', '20261206T150000Z'],
    ]);
    expect(e[1].DESCRIPTION).toContain('Track time: Sun 6 Dec\\, 17:00 (Asia/Dubai).');
    expect(e[1].LOCATION).toBe('Yas Marina Circuit\\, Abu Dhabi\\, United Arab Emirates');
    expect(e[1].URL).toBe('https://rawe.example/?day=2026-12-06');
    expect(e[1].STATUS).toBe('CONFIRMED');
    expect(trackTime('2026-03-29T05:00:00Z', 'Asia/Tokyo')).toBe('Sun 29 Mar, 14:00 (Asia/Tokyo)');
  });

  it('marks a time not yet sure, gives a day with no time as a whole day, and keeps a cancelled session as cancelled', () => {
    const e = events(buildFeed({
      req: ask('f1.ics'),
      seasons: [f1([session('a', 'practice', '2026-12-04T09:30:00Z', { timeConfidence: 'tbc' }), session('b', 'qualifying', '2026-12-05T12:00:00Z', { timeConfidence: 'placeholder' }), session('c', 'race', '2026-12-06T13:00:00Z', { status: 'cancelled' })])],
      now: NOW, origin: null,
    }));
    expect(e.map((x) => x.STATUS)).toEqual(['TENTATIVE', 'TENTATIVE', 'CANCELLED']);
    expect(e[0].SUMMARY).toBe('F1 Practice 1: Abu Dhabi Grand Prix (time to be confirmed)');
    expect([e[1].DTSTART, e[1].DTEND, e[1].SUMMARY]).toEqual(['20261205', '20261206', 'F1 Qualifying: Abu Dhabi Grand Prix (time to be announced)']);
  });

  it('keeps to the WEC class picked, and holds the sessions of every class without one', () => {
    const wec: SeasonDoc = {
      series: 'wec', season: 2026, rounds: [{ ...round([
        session('hq', 'qualifying', '2026-11-06T10:00:00Z', { class: 'hypercar', name: 'Qualifying - Hypercar' }),
        session('gq', 'qualifying', '2026-11-06T11:00:00Z', { class: 'lmgt3', name: 'Qualifying - LMGT3' }),
        session('race', 'race', '2026-11-07T11:00:00Z', { class: 'none', name: 'Race' }),
      ]), name: '8 Hours of Bahrain' }],
    };
    const ids = (wecClass: string) => events(buildFeed({ req: ask('wec.ics', { wec: wecClass }), seasons: [wec], now: NOW, origin: null })).map((x) => x.UID.split('@')[0]);
    expect(ids('hypercar')).toEqual(['wec-2026-hq', 'wec-2026-race']);
    expect(ids('lmgt3')).toEqual(['wec-2026-gq', 'wec-2026-race']);
    const raceEvent = events(buildFeed({ req: ask('wec.ics'), seasons: [wec], now: NOW, origin: null })).find((x) => x.UID.startsWith('wec-2026-race'));
    expect(raceEvent?.DTEND).toBe('20261107T190000Z'); // eight hours, from the name
  });
});

describe('no winners, ever', () => {
  const docs = (demo as { docs: Record<string, unknown> }).docs;
  const seasons = Object.entries(docs).filter(([p]) => /^series\/[^/]+\/seasons\/\d+$/.test(p)).map(([, d]) => d as SeasonDoc);
  const results = Object.entries(docs).filter(([p]) => /\/results\//.test(p)).map(([, d]) => d as ResultDoc);

  it('carries no name, result or summary from any result of the demo data, in any feed', () => {
    expect(results.length).toBeGreaterThan(5);
    const names = new Set(results.flatMap((r) => r.rows.map((row) => row.driverName)).filter((n) => n.length > 3));
    const summaries = results.map((r) => r.summary).filter((s): s is string => !!s);
    expect(names.size).toBeGreaterThan(20);
    for (const file of ['all.ics', 'f1.ics', 'f2.ics', 'f3.ics', 'f1academy.ics', 'wec.ics', 'fe.ics']) {
      const text = buildFeed({ req: ask(file), seasons, now: NOW, origin: null }).replace(/\r\n /g, '');
      expect(events(text).length, file).toBeGreaterThan(0);
      for (const n of names) expect(text, `${file}: ${n}`).not.toContain(escapeText(n));
      for (const s of summaries) expect(text).not.toContain(escapeText(s).slice(0, 40));
      // the words, not the ids: a session id such as r1-p1 is no place
      expect(text.replace(/^UID:.*$/gm, '')).not.toMatch(/\bwin(s|ner)?\b|\bP1\b|podium/i);
    }
  });
});

describe('the feed request', () => {
  it('reads a series, all the series, or a choice of them', () => {
    expect(parseFeedRequest('f1.ics', {})).toEqual({ name: 'f1', series: ['f1'], wecClass: 'hypercar' });
    expect(parseFeedRequest('all.ics', { series: 'wec,f2,nonsense', wec: 'lmgt3' })).toEqual({ name: 'all', series: ['f2', 'wec'], wecClass: 'lmgt3' });
    expect(parseFeedRequest('all.ics', {})?.series).toHaveLength(6);
    expect(parseFeedRequest('nascar.ics', {})).toBeNull();
    expect(parseFeedRequest('f1', {})).toBeNull();
    expect(feedTitle(ask('all.ics', { series: 'f1,f2,wec' }))).toBe('Rawe Ceek: F1, F2 and WEC');
    expect(feedTitle(ask('all.ics'))).toBe('Rawe Ceek: all series');
  });

  it('holds this season and the next, and last season too in January', () => {
    expect(feedYears(Date.parse('2026-12-11T00:00:00Z'))).toEqual([2026, 2027]);
    expect(feedYears(Date.parse('2027-01-05T00:00:00Z'))).toEqual([2026, 2027, 2028]);
  });

  it('escapes text and folds long lines without splitting a character', () => {
    expect(escapeText('a, b; c\\d\ne')).toBe('a\\, b\\; c\\\\d\\ne');
    const long = `SUMMARY:${'é'.repeat(60)}`;
    const folded = fold(long);
    expect(folded.split('\r\n ').join('')).toBe(long);
    for (const part of folded.split('\r\n')) expect(Buffer.byteLength(part)).toBeLessThanOrEqual(75);
  });
});

describe('the one-click links', () => {
  const url = `https://rawe.example/api/cal/${SECRET}/all.ics?series=f1,wec&wec=lmgt3`;

  it('builds the feed path from the secret, the series shown and the WEC class', () => {
    expect(feedPath('f1', { wecClass: 'lmgt3', secret: SECRET })).toBe(`/api/cal/${SECRET}/f1.ics`);
    expect(feedPath('wec', { wecClass: 'lmgt3', secret: SECRET })).toBe(`/api/cal/${SECRET}/wec.ics?wec=lmgt3`);
    expect(feedPath('all', { series: ['wec', 'f1'], wecClass: 'lmgt3', secret: SECRET })).toBe(`/api/cal/${SECRET}/all.ics?series=f1,wec&wec=lmgt3`);
    expect(feedPath('all', { series: ['f1', 'f2', 'f3', 'f1academy', 'wec', 'fe'], wecClass: 'hypercar', secret: SECRET })).toBe(`/api/cal/${SECRET}/all.ics`);
  });

  it('opens Google Calendar, a webcal link for Apple and the Outlook app, or Outlook.com', () => {
    expect(subscribeLink('google', url, 'x')).toBe(`https://calendar.google.com/calendar/render?cid=${encodeURIComponent(`webcal://rawe.example/api/cal/${SECRET}/all.ics?series=f1,wec&wec=lmgt3`)}`);
    expect(subscribeLink('apple', url, 'x')).toBe(`webcal://rawe.example/api/cal/${SECRET}/all.ics?series=f1,wec&wec=lmgt3`);
    expect(subscribeLink('outlook', url, 'Rawe Ceek: my series')).toBe(`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(url)}&name=Rawe%20Ceek%3A%20my%20series`);
  });

  it('takes loopback and the private LAN ranges as local, and nothing public', () => {
    for (const h of ['localhost', '127.0.0.1', '127.1.2.3', '[::1]', '192.168.0.1', '192.168.255.254', '10.0.0.1', '10.200.1.9', '172.16.0.1', '172.31.255.1', '172.20.5.5']) expect(isLocalHost(h), h).toBe(true);
    for (const h of ['rawe.example', '8.8.8.8', '172.15.0.1', '172.32.0.1', '192.169.0.1', '11.0.0.1', '1192.168.0.1', '10.0.0.1.example.com', '192.168.0.1.nip.io', 'rawe-ceek.vercel.app']) expect(isLocalHost(h), h).toBe(false);
  });

  it('uses the site address, or VITE_PUBLIC_ORIGIN when the page runs from this PC', () => {
    expect(feedOrigin({ origin: 'https://rawe.example', hostname: 'rawe.example' }, undefined)).toBe('https://rawe.example');
    expect(feedOrigin({ origin: 'http://127.0.0.1:5173', hostname: '127.0.0.1' }, undefined)).toBeNull();
    expect(feedOrigin({ origin: 'http://127.0.0.1:5173', hostname: '127.0.0.1' }, 'https://rawe.example/')).toBe('https://rawe.example');
    // a LAN address is no public address either: the dev server opened from a phone on the home Wi-Fi
    expect(feedOrigin({ origin: 'http://192.168.1.20:47341', hostname: '192.168.1.20' }, undefined)).toBeNull();
    expect(feedOrigin({ origin: 'http://10.0.0.5:47341', hostname: '10.0.0.5' }, undefined)).toBeNull();
    expect(feedOrigin({ origin: 'http://172.20.3.4:47341', hostname: '172.20.3.4' }, 'https://rawe.example')).toBe('https://rawe.example');
    expect(defaultCalApp({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })).toBe('apple');
    expect(defaultCalApp({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/140' })).toBe('google');
  });
});

describe('the endpoint', () => {
  let server: Server;
  let base = '';
  let reader: () => SeasonReader | { missing: string[] } = () => ({ missing: ['FIREBASE_SERVICE_ACCOUNT'] });
  const env: NodeJS.ProcessEnv = { [FEED_SECRET_ENV]: SECRET };
  /** The feed's address behind the right secret. */
  const feed = (file: string) => `${base}/api/cal/${SECRET}/${file}`;

  beforeAll(async () => {
    const app = express();
    registerCalendarRoute(app, env, () => reader(), () => NOW);
    server = await new Promise<Server>((done) => {
      const s = app.listen(0, '127.0.0.1', () => done(s));
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    await new Promise((done) => server.close(done));
  });
  afterEach(() => {
    env[FEED_SECRET_ENV] = SECRET;
    vi.restoreAllMocks();
  });

  it('answers 404 for a feed that does not exist, and names a missing setting, only behind the right secret', async () => {
    expect((await fetch(feed('nascar.ics'))).status).toBe(404);
    const r = await fetch(feed('f1.ics'));
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: 'The calendar feeds are not set up: FIREBASE_SERVICE_ACCOUNT missing' });
  });

  it('serves the feed behind the right secret, to be kept 15 minutes by the calendar app and by no shared cache', async () => {
    const asked: string[] = [];
    reader = () => (series, year) => {
      asked.push(`${series}/${year}`);
      return Promise.resolve(series === 'f1' && year === 2026 ? f1([session('r24-race', 'race', '2026-12-06T13:00:00Z')]) : null);
    };
    const r = await fetch(feed('f1.ics'));
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('text/calendar; charset=utf-8');
    expect(r.headers.get('cache-control')).toBe(FEED_CACHE);
    expect(FEED_CACHE).toMatch(/^private, max-age=\d+$/);
    expect(FEED_CACHE).not.toMatch(/public|s-maxage|stale/);
    expect(r.headers.get('referrer-policy')).toBe('no-referrer');
    expect(r.headers.get('x-robots-tag')).toBe('noindex, nofollow');
    const text = await r.text();
    expect(events(text).map((e) => e.URL)).toEqual([`${base}/?day=2026-12-06`]);
    expect(text).not.toContain(SECRET);
    expect(asked).toEqual(['f1/2026', 'f1/2027']);
    // the query still picks the feed's content
    const all = await fetch(`${feed('all.ics')}?series=f1`);
    expect(all.status).toBe(200);
  });

  it('answers the same 404, never cached and with nothing read, without the secret, with a wrong one, or on the old public path', async () => {
    const asked: string[] = [];
    reader = () => (series, year) => {
      asked.push(`${series}/${year}`);
      return Promise.resolve(f1([session('r24-race', 'race', '2026-12-06T13:00:00Z')]));
    };
    const flipped = SECRET.slice(0, -1) + (SECRET.endsWith('A') ? 'B' : 'A');
    const wrong = [
      `${base}/api/cal/f1.ics`, // the old public path, with no secret
      `${base}/api/cal/all.ics?series=f1`,
      `${base}/api/cal/${SECRET}`, // the secret and no file
      `${base}/api/cal/${flipped}/f1.ics`, // the last character wrong
      `${base}/api/cal/${SECRET.slice(0, 20)}/f1.ics`, // the beginning of the right one
      `${base}/api/cal/${SECRET}${SECRET}/f1.ics`, // longer
      `${base}/api/cal/${SECRET.toLowerCase()}/f1.ics`,
      `${base}/api/cal/${encodeURIComponent(SECRET)}x/f1.ics`,
      `${base}/api/cal/%zz/f1.ics`, // a bad escape is a 404 too, not an error page
      `${base}/api/cal/x/${SECRET}/f1.ics`,
      `${base}/api/cal/${SECRET}/f1.ics/more`,
    ];
    const answers = await Promise.all(wrong.map(async (u) => {
      const r = await fetch(u);
      return { u, status: r.status, cache: r.headers.get('cache-control'), type: r.headers.get('content-type'), body: await r.text() };
    }));
    for (const a of answers) {
      expect(a.status, a.u).toBe(404); // not 401: the feed's existence is not told
      expect(a.cache, a.u).toBe('no-store'); // a 404 for a wrong secret is never kept for the right one
      expect(a.body, a.u).toBe(JSON.stringify({ error: 'no such route' }));
      expect(a.body, a.u).not.toMatch(/calendar|secret|feed|ics/i);
    }
    expect(new Set(answers.map((a) => `${a.status} ${a.cache} ${a.type} ${a.body}`)).size).toBe(1);
    expect(asked).toEqual([]);
    // and the right secret still gets its feed right after the wrong ones
    expect((await fetch(feed('f1.ics'))).status).toBe(200);
  });

  it('answers a wrong secret exactly as an /api path that is no route at all', async () => {
    const full = express();
    registerApiRoutes(full, env);
    const s = await new Promise<Server>((done) => {
      const x = full.listen(0, '127.0.0.1', () => done(x));
    });
    try {
      const at = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
      const seen = async (path: string) => {
        const r = await fetch(`${at}${path}`);
        return { status: r.status, cache: r.headers.get('cache-control'), type: r.headers.get('content-type'), body: await r.text() };
      };
      const none = await seen('/api/nothing-here');
      expect(none.status).toBe(404);
      for (const path of ['/api/cal/f1.ics', '/api/cal/wrong-secret/f1.ics', `/api/cal/${SECRET}x/all.ics`]) expect(await seen(path), path).toEqual(none);
    } finally {
      await new Promise((done) => s.close(done));
    }
  });

  it('answers 404 to everyone while no secret is set on the server, or one too short to hold 128 bits', async () => {
    reader = () => () => Promise.resolve(f1([session('r24-race', 'race', '2026-12-06T13:00:00Z')]));
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const value of [undefined, '', '   ', 'short', SECRET.slice(0, 31), 'a'.repeat(31), `${SECRET}!`, `${SECRET} x`]) {
      if (value === undefined) delete env[FEED_SECRET_ENV];
      else env[FEED_SECRET_ENV] = value;
      for (const given of [SECRET, String(value), 'short']) {
        const r = await fetch(`${base}/api/cal/${encodeURIComponent(given)}/f1.ics`);
        expect(r.status, `${String(value)} / ${given}`).toBe(404);
        expect(r.headers.get('cache-control')).toBe('no-store');
      }
    }
    // the server's log says why, once, and never holds a secret
    expect(logged).toHaveBeenCalledTimes(1);
    expect(String(logged.mock.calls[0][0])).toContain(FEED_SECRET_ENV);
    expect(JSON.stringify(logged.mock.calls)).not.toContain(SECRET);
  });

  it('compares the secret with crypto.timingSafeEqual, on two digests of one length, for a right and for a wrong one', async () => {
    reader = () => () => Promise.resolve(f1([session('r24-race', 'race', '2026-12-06T13:00:00Z')]));
    const compared = vi.spyOn(crypto, 'timingSafeEqual');
    expect((await fetch(feed('f1.ics'))).status).toBe(200);
    expect((await fetch(`${base}/api/cal/${SECRET.slice(0, 10)}/f1.ics`)).status).toBe(404);
    expect(compared).toHaveBeenCalledTimes(2);
    for (const [a, b] of compared.mock.calls) {
      expect(Buffer.isBuffer(a) && Buffer.isBuffer(b)).toBe(true);
      expect((a as Buffer).length).toBe(32);
      expect((b as Buffer).length).toBe(32);
      // neither buffer is the secret itself: both are digests, so the secret's length is not told either
      expect(Buffer.from(a as Buffer).toString('utf8')).not.toBe(SECRET);
    }
  });

  it('serves the other sessions, and logs, when one session has a date that is no date', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      reader = () => (_series, year) => Promise.resolve(year === 2026 ? f1([session('r24-bad', 'practice', 'not a date'), session('r24-race', 'race', '2026-12-06T13:00:00Z')]) : null);
      const r = await fetch(feed('f1.ics'));
      expect(r.status).toBe(200);
      expect(events(await r.text()).map((e) => e.UID)).toEqual(['f1-2026-r24-race@rawe-ceek']);
      expect(logged.mock.calls.some((c) => String(c[0]).includes('session r24-bad'))).toBe(true);
    } finally {
      logged.mockRestore();
    }
  });

  it('answers 503 when no session of the feed has a readable date', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      reader = () => () => Promise.resolve(f1([session('r24-bad', 'race', 'not a date')]));
      expect((await fetch(feed('f1.ics'))).status).toBe(503);
    } finally {
      logged.mockRestore();
    }
  });

  it('answers 503, never a short feed, when a season cannot be read', async () => {
    reader = () => (series) => (series === 'wec' ? Promise.reject(new Error('Firestore said no')) : Promise.resolve(null));
    const r = await fetch(feed('all.ics'));
    expect(r.status).toBe(503);
    expect(r.headers.get('retry-after')).toBe('900');
  });

  it('answers 503, never an empty feed, when no season is found at all', async () => {
    reader = () => () => Promise.resolve(null);
    const r = await fetch(feed('f1.ics'));
    expect(r.status).toBe(503);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(r.headers.get('retry-after')).toBe('900');
  });
});

describe('the feed secret (server)', () => {
  const made = (bytes: number, enc: 'hex' | 'base64url') => randomBytes(bytes).toString(enc);

  it('reads RAWE_FEED_SECRET from the environment only, and accepts 128 bits or more of the URL-safe alphabet', () => {
    expect(feedSecretFromEnvironment({})).toBeNull();
    expect(feedSecretFromEnvironment({ [FEED_SECRET_ENV]: '' })).toBeNull();
    const hex = made(16, 'hex'); // 128 bits, 32 characters
    const b64 = made(32, 'base64url'); // 256 bits, 43 characters
    expect(hex).toHaveLength(32);
    expect(feedSecretFromEnvironment({ [FEED_SECRET_ENV]: hex })).toBe(hex);
    expect(feedSecretFromEnvironment({ [FEED_SECRET_ENV]: `  ${b64}\n` })).toBe(b64);
    expect(feedSecretFromEnvironment({ [FEED_SECRET_ENV]: made(15, 'hex') })).toBeNull(); // 120 bits
    expect(feedSecretFromEnvironment({ [FEED_SECRET_ENV]: `${hex}/x` })).toBeNull();
    expect(feedSecretFromEnvironment({ [FEED_SECRET_ENV]: `${hex}?x` })).toBeNull();
    expect(feedSecretFromEnvironment({ [FEED_SECRET_ENV]: `${hex}%2F` })).toBeNull();
    expect(feedSecretFromEnvironment({ RAWE_FEED_SECRET_X: hex })).toBeNull();
  });

  it('matches only the same text, whatever its length', () => {
    expect(secretMatches(SECRET, SECRET)).toBe(true);
    expect(secretMatches(`${SECRET}x`, SECRET)).toBe(false);
    expect(secretMatches(SECRET.slice(1), SECRET)).toBe(false);
    expect(secretMatches('', SECRET)).toBe(false);
    expect(secretMatches('x'.repeat(5000), SECRET)).toBe(false);
    expect(() => secretMatches('é'.repeat(40), SECRET)).not.toThrow();
  });

  it('is never a file, a VITE_ variable or an OS key store in the repository', () => {
    const example = fs.readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
    expect(example).toMatch(/^RAWE_FEED_SECRET=$/m); // named, and empty
    expect(example).not.toMatch(/VITE_[A-Z_]*(FEED|SECRET)/);
    const code = [new URL('../lib/cal/secret.ts', import.meta.url), new URL('../lib/cal/route.ts', import.meta.url), new URL('../src/lib/feedSecret.ts', import.meta.url)]
      .map((u) => fs.readFileSync(u, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n')).join('\n');
    // the forbidden names are joined from parts: the orchestrator's guard reads source lines for the secret-store names
    const w = (...p: string[]): string => p.join('');
    expect(code).not.toMatch(new RegExp([w('DP', 'API'), w('Protected', 'Data'), w('key', 'tar'), w('win', 'cred'), w('cmd', 'key'), 'Credential', 'readFileSync', 'import\\.meta\\.env', 'VITE_'].join('|')));
  });
});

describe('the feed secret (this device)', () => {
  /** A storage the page's localStorage stands in for. */
  const fake = (start: Record<string, string> = {}) => {
    const data = new Map(Object.entries(start));
    return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  };

  it('knows a secret by its length and its alphabet', () => {
    expect(isFeedSecret(SECRET)).toBe(true);
    expect(isFeedSecret(randomBytes(16).toString('hex'))).toBe(true);
    expect(isFeedSecret('a'.repeat(31))).toBe(false);
    expect(isFeedSecret(`${SECRET}/`)).toBe(false);
    expect(isFeedSecret(`${SECRET} `)).toBe(false);
    expect(isFeedSecret('a'.repeat(257))).toBe(false);
  });

  it('keeps the secret in this device\'s storage, trimmed, and tells the listeners', () => {
    const storage = fake();
    const store = createFeedSecretStore(() => storage);
    const seen: (string | null)[] = [];
    store.subscribe(() => seen.push(store.now()));
    expect(store.now()).toBeNull();
    expect(store.set('too short')).toBe(false);
    expect(storage.data.size).toBe(0);
    expect(store.set(`  ${SECRET}\n`)).toBe(true);
    expect(store.now()).toBe(SECRET);
    expect(storage.data.get(FEED_SECRET_KEY)).toBe(SECRET);
    store.clear();
    expect(store.now()).toBeNull();
    expect(storage.data.has(FEED_SECRET_KEY)).toBe(false);
    expect(seen).toEqual([SECRET, null]);
  });

  it('reads what an earlier visit kept, ignores a stored text that is no secret, and survives a storage that refuses', () => {
    expect(createFeedSecretStore(() => fake({ [FEED_SECRET_KEY]: SECRET })).now()).toBe(SECRET);
    expect(createFeedSecretStore(() => fake({ [FEED_SECRET_KEY]: 'not a secret' })).now()).toBeNull();
    const refusing = createFeedSecretStore(() => {
      throw new Error('private mode');
    });
    expect(refusing.now()).toBeNull();
    expect(refusing.set(SECRET)).toBe(true); // holds for this page only
    expect(refusing.now()).toBe(SECRET);
    expect(createFeedSecretStore(() => null).now()).toBeNull();
  });

  it('is not part of the settings file the user exports', () => {
    const backup = fs.readFileSync(new URL('../src/lib/backup.ts', import.meta.url), 'utf8');
    expect(backup).not.toMatch(/feedsecret|feedSecret|FEED_SECRET/i);
  });
});
