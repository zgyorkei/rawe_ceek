// RW.CAL-SYNC: the subscribed calendar feeds. The user, 2026-11-26: "user should be able to sync each series to their
// own calendar with a single click" and "race times might change later, so a steady sync must be held".
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import demo from './fixtures/demo/race-data.json';
import { buildFeed, escapeText, feedTitle, feedYears, fold, parseFeedRequest, trackTime, type FeedRequest } from '../lib/cal/feed';
import { FEED_CACHE, registerCalendarRoute, type SeasonReader } from '../lib/cal/route';
import { defaultCalApp, feedOrigin, feedPath, subscribeLink } from '../src/lib/calSync';
import type { ResultDoc, Round, SeasonDoc, Session } from '../src/lib/raceData';

const NOW = Date.parse('2026-12-01T10:00:00Z');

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

  it('keeps the UID when the session moves, and the moved event carries a higher SEQUENCE', () => {
    const before = events(buildFeed({ req: ask('f1.ics'), seasons: [f1([race])], now: NOW, origin: null }))[0];
    const moved = events(buildFeed({ req: ask('f1.ics'), seasons: [f1([{ ...race, startUtc: '2026-12-06T14:00:00Z' }], '2026-12-02T08:00:00Z')], now: NOW + 86_400_000, origin: null }))[0];
    expect(before.UID).toBe('f1-2026-r24-race@rawe-ceek');
    expect(moved.UID).toBe(before.UID);
    expect([before.DTSTART, moved.DTSTART]).toEqual(['20261206T130000Z', '20261206T140000Z']);
    expect(Number(moved.SEQUENCE)).toBeGreaterThan(Number(before.SEQUENCE));
    expect(moved['LAST-MODIFIED']).toBe('20261202T080000Z');
    expect(moved.DTSTAMP).toBe('20261202T100000Z');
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
  const url = 'https://rawe.example/api/cal/all.ics?series=f1,wec&wec=lmgt3';

  it('builds the feed path from the series shown and the WEC class', () => {
    expect(feedPath('f1', { wecClass: 'lmgt3' })).toBe('/api/cal/f1.ics');
    expect(feedPath('wec', { wecClass: 'lmgt3' })).toBe('/api/cal/wec.ics?wec=lmgt3');
    expect(feedPath('all', { series: ['wec', 'f1'], wecClass: 'lmgt3' })).toBe('/api/cal/all.ics?series=f1,wec&wec=lmgt3');
    expect(feedPath('all', { series: ['f1', 'f2', 'f3', 'f1academy', 'wec', 'fe'], wecClass: 'hypercar' })).toBe('/api/cal/all.ics');
  });

  it('opens Google Calendar, a webcal link for Apple and the Outlook app, or Outlook.com', () => {
    expect(subscribeLink('google', url, 'x')).toBe(`https://calendar.google.com/calendar/render?cid=${encodeURIComponent('webcal://rawe.example/api/cal/all.ics?series=f1,wec&wec=lmgt3')}`);
    expect(subscribeLink('apple', url, 'x')).toBe('webcal://rawe.example/api/cal/all.ics?series=f1,wec&wec=lmgt3');
    expect(subscribeLink('outlook', url, 'Rawe Ceek: my series')).toBe(`https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(url)}&name=Rawe%20Ceek%3A%20my%20series`);
  });

  it('uses the site address, or VITE_PUBLIC_ORIGIN when the page runs from this PC', () => {
    expect(feedOrigin({ origin: 'https://rawe.example', hostname: 'rawe.example' }, undefined)).toBe('https://rawe.example');
    expect(feedOrigin({ origin: 'http://127.0.0.1:5173', hostname: '127.0.0.1' }, undefined)).toBeNull();
    expect(feedOrigin({ origin: 'http://127.0.0.1:5173', hostname: '127.0.0.1' }, 'https://rawe.example/')).toBe('https://rawe.example');
    expect(defaultCalApp({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)' })).toBe('apple');
    expect(defaultCalApp({ userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Edg/140' })).toBe('google');
  });
});

describe('the endpoint', () => {
  let server: Server;
  let base = '';
  let reader: () => SeasonReader | { missing: string[] } = () => ({ missing: ['FIREBASE_SERVICE_ACCOUNT'] });

  beforeAll(async () => {
    const app = express();
    registerCalendarRoute(app, {}, () => reader(), () => NOW);
    server = await new Promise<Server>((done) => {
      const s = app.listen(0, '127.0.0.1', () => done(s));
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    await new Promise((done) => server.close(done));
  });

  it('answers 404 for a feed that does not exist, and names a missing setting', async () => {
    expect((await fetch(`${base}/api/cal/nascar.ics`)).status).toBe(404);
    const r = await fetch(`${base}/api/cal/f1.ics`);
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: 'The calendar feeds are not set up: FIREBASE_SERVICE_ACCOUNT missing' });
  });

  it('serves the feed for the calendar apps, kept 15 minutes by the CDN', async () => {
    const asked: string[] = [];
    reader = () => (series, year) => {
      asked.push(`${series}/${year}`);
      return Promise.resolve(series === 'f1' && year === 2026 ? f1([session('r24-race', 'race', '2026-12-06T13:00:00Z')]) : null);
    };
    const r = await fetch(`${base}/api/cal/f1.ics`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('text/calendar; charset=utf-8');
    expect(r.headers.get('cache-control')).toBe(FEED_CACHE);
    const text = await r.text();
    expect(events(text).map((e) => e.URL)).toEqual([`${base}/?day=2026-12-06`]);
    expect(asked).toEqual(['f1/2026', 'f1/2027']);
  });

  it('answers 503, never a short feed, when a season cannot be read', async () => {
    reader = () => (series) => (series === 'wec' ? Promise.reject(new Error('Firestore said no')) : Promise.resolve(null));
    const r = await fetch(`${base}/api/cal/all.ics`);
    expect(r.status).toBe(503);
    expect(r.headers.get('retry-after')).toBe('900');
  });

  it('answers 503, never an empty feed, when no season is found at all', async () => {
    reader = () => () => Promise.resolve(null);
    const r = await fetch(`${base}/api/cal/f1.ics`);
    expect(r.status).toBe(503);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(r.headers.get('retry-after')).toBe('900');
  });
});
