// RW.NOTIFY: the notification sender on a fake clock and a fake push. The user, 2026-11-26: "upcoming week schedule on
// monday morning 9am), reminder before the session (1 day, 1 hour), results of a finished session"; each sent once.
import { createECDH, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import express from 'express';
import { generateVapidKeys, memorySubscriptions } from 'pwa-kit/push/server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ledgerOf, isoWeek, plan, planResultReads, recorded, topicOf, RESULT_NO_NAMES, wallClock, type Ledger, type PlanInput } from '../lib/notify/plan';
import { authorised, depsFromEnvironment, pushSender, registerNotifyRoute, NOTIFY_ROUTE } from '../lib/notify/route';
import { runNotify, yearsOf, type NotifySend, type NotifyStore, type SendSummary } from '../lib/notify/run';
import { SESSION_KINDS } from '../src/lib/ids';
import { dayFromSearch, dayLink, defaultNotificationSettings, normaliseSettings, withSwitch, type NotificationSettings } from '../src/lib/notifySettings';
import type { ResultDoc, Round, SeasonDoc, Session } from '../src/lib/raceData';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const at = (iso: string) => Date.parse(iso);

const session = (id: string, kind: Session['kind'], startUtc: string, more: Partial<Session> = {}): Session => ({
  id,
  kind,
  name: { practice: 'Practice 1', qualifying: 'Qualifying', 'sprint-qualifying': 'Sprint Qualifying', sprint: 'Sprint', race: 'Race', hyperpole: 'Hyperpole' }[kind],
  startUtc,
  endUtc: null,
  localDate: startUtc.slice(0, 10),
  timeConfidence: 'confirmed',
  status: 'upcoming',
  resultsState: 'none',
  ...more,
});

const round = (n: number, name: string, sessions: Session[]): Round => ({
  round: n,
  name,
  circuitName: 'Circuit',
  city: 'City',
  country: 'Country',
  countryCode: 'AE',
  timeZone: 'Asia/Dubai',
  lat: null,
  long: null,
  startDate: sessions[0].localDate,
  endDate: sessions[sessions.length - 1].localDate,
  status: 'scheduled',
  source: { name: 'test', url: 'https://example.com', fetchedAt: '2026-12-01T00:00:00Z' },
  sessions,
});

// A weekend in the week of Monday 14 December 2026: F1 and F2 at the same place
const F1_RACE = '2026-12-20T13:00:00Z';
const f1: SeasonDoc = {
  series: 'f1',
  season: 2026,
  rounds: [
    round(24, 'Abu Dhabi Grand Prix', [
      session('r24-fp1', 'practice', '2026-12-18T09:30:00Z'),
      session('r24-q', 'qualifying', '2026-12-19T14:00:00Z'),
      session('r24-race', 'race', F1_RACE),
    ]),
  ],
};
const f2: SeasonDoc = {
  series: 'f2',
  season: 2026,
  rounds: [round(14, 'Yas Marina', [session('f2-q', 'qualifying', '2026-12-18T12:00:00Z'), session('f2-race', 'race', '2026-12-20T09:00:00Z', { timeConfidence: 'tbc' })])],
};

const settings = (change: (s: NotificationSettings) => NotificationSettings = (s) => s) => change(defaultNotificationSettings('Europe/Budapest'));
const input = (now: number, more: Partial<PlanInput> = {}): PlanInput => ({ now, settings: settings(), seasons: [f1, f2], results: {}, ledger: { sent: [] }, ...more });
const keysOf = (p: { notices: { key: string }[] }) => p.notices.map((n) => n.key);

describe('the settings', () => {
  it('are all on by default, for every series and kind, practice left out of the reminders', () => {
    const d = defaultNotificationSettings();
    for (const s of Object.values(d.series)) expect(s).toEqual({ week: true, long: true, short: true, result: true });
    expect(Object.keys(d.series)).toEqual(['f1', 'f2', 'f3', 'f1academy', 'wec', 'fe']);
    expect(d.week).toEqual({ weekday: 1, time: '09:00' });
    expect([d.leadLongMinutes, d.leadShortMinutes]).toEqual([1440, 60]);
    expect(d.sessionTypes).toEqual(SESSION_KINDS.filter((k) => k !== 'practice'));
    expect(d.quietHours.enabled).toBe(false);
    expect(d.resultNames).toBe(false);
  });

  it('fall back to the defaults for anything missing or broken', () => {
    expect(normaliseSettings(null, 'Asia/Tokyo').timeZone).toBe('Asia/Tokyo');
    expect(normaliseSettings({ timeZone: 'Mars/Base' }).timeZone).toBe('Europe/Budapest');
    const s = normaliseSettings({ series: { f1: { short: false, week: 'yes' } }, week: { weekday: 9, time: '25:00' }, sessionTypes: ['race', 'nonsense'] });
    expect(s.series.f1).toEqual({ week: true, long: true, short: false, result: true });
    expect(s.week).toEqual({ weekday: 1, time: '09:00' });
    expect(s.sessionTypes).toEqual(['race']);
    expect(s.resultNames).toBe(false);
    expect(normaliseSettings({ resultNames: true }).resultNames).toBe(true);
    expect(normaliseSettings({ resultNames: 'yes' }).resultNames).toBe(false);
    expect(withSwitch(s, 'f2', 'result', false).series.f2?.result).toBe(false);
  });

  it('link a notification to its day, and read the day back', () => {
    expect(dayLink('2026-12-20')).toBe('/?day=2026-12-20');
    expect(dayFromSearch('?day=2026-12-20')).toBe('2026-12-20');
    expect(dayFromSearch('?day=tomorrow')).toBeNull();
  });
});

describe('the clock', () => {
  it('reads a moment in a zone, and the ISO week of a date', () => {
    expect(wallClock(at('2026-12-14T08:00:00Z'), 'Europe/Budapest')).toEqual({ date: '2026-12-14', minutes: 9 * 60, weekday: 1 });
    expect(wallClock(at('2026-12-14T08:00:00Z'), 'Not/AZone').minutes).toBe(8 * 60);
    expect(isoWeek('2026-12-14')).toBe('2026-W51');
    expect(isoWeek('2027-01-01')).toBe('2026-W53');
    expect(isoWeek('2026-01-01')).toBe('2026-W01');
  });

  it('reads the season years a run needs', () => {
    expect(yearsOf(at('2026-07-01T10:00:00Z'), 'UTC')).toEqual([2026]);
    expect(yearsOf(at('2026-12-28T10:00:00Z'), 'UTC')).toEqual([2026, 2027]);
  });
});

describe('the week ahead, on Monday at 09:00', () => {
  const monday9 = at('2026-12-14T08:00:00Z'); // 09:00 in Budapest (CET)

  it('goes from 09:00 on Monday in the settings zone, not a minute before', () => {
    expect(keysOf(plan(input(monday9 - MIN)))).not.toContain('week:2026-W51');
    const p = plan(input(monday9));
    const week = p.notices.find((n) => n.kind === 'week');
    expect(week?.key).toBe('week:2026-W51');
    expect(p.week).toBe('2026-W51');
    // practice is not on by default; the qualifying and races of both series are
    expect(week?.title).toBe('The week ahead: 4 sessions, 2 weekends');
    expect(week?.body).toContain('Fri 18 Dec');
    expect(week?.body).toContain('13:00 Formula 2 Qualifying');
    expect(week?.body).toContain('Race (time to be confirmed)');
    expect(week?.body).not.toContain('Practice');
    expect(week?.url).toBe('/?day=2026-12-18');
  });

  it('goes once a week: a second run, or one later on Monday, sends no second one', () => {
    const p = plan(input(monday9));
    const ledger = recorded({ sent: [] }, keysOf(p), monday9, p.week);
    expect(plan(input(monday9 + 15 * MIN, { ledger })).notices.filter((n) => n.kind === 'week')).toEqual([]);
    expect(plan(input(monday9 + 5 * HOUR, { ledger })).notices.filter((n) => n.kind === 'week')).toEqual([]);
  });

  it('does not go on another day, and goes at 09:00 local after a change of clocks', () => {
    expect(plan(input(monday9 + DAY)).notices.filter((n) => n.kind === 'week')).toEqual([]);
    // Monday 30 March 2026 is summer time in Budapest: 09:00 is 07:00 UTC
    const summer = plan(input(at('2026-03-30T07:00:00Z'), { seasons: [] }));
    expect(summer.week).toBe('2026-W14');
    expect(plan(input(at('2026-03-30T06:59:00Z'), { seasons: [] })).week).toBeUndefined();
  });

  it('sends nothing in a week with no session, and counts the week as done', () => {
    const p = plan(input(monday9, { seasons: [] }));
    expect(p.notices).toEqual([]);
    expect(p.week).toBe('2026-W51');
  });

  it('leaves out a series whose week switch is off', () => {
    const s = settings((d) => withSwitch(d, 'f2', 'week', false));
    const week = plan(input(monday9, { settings: s })).notices.find((n) => n.kind === 'week');
    expect(week?.body).not.toContain('Formula 2');
    expect(week?.title).toBe('The week ahead: 2 sessions, 1 weekend');
  });
});

describe('the reminders, 1 day and 1 hour before', () => {
  const race = at(F1_RACE);
  const longKey = `long:f1/2026/r24-race@${F1_RACE}`;
  const shortKey = `short:f1/2026/r24-race@${F1_RACE}`;
  const onlyF1 = { seasons: [f1] };

  it('reminds a day before, from the day before for six hours', () => {
    expect(keysOf(plan(input(race - DAY - MIN, onlyF1)))).not.toContain(longKey);
    const p = plan(input(race - DAY, onlyF1));
    const n = p.notices.find((x) => x.key === longKey);
    expect(n?.title).toBe('Tomorrow: Formula 1 Race');
    expect(n?.body).toBe('Formula 1, Abu Dhabi Grand Prix: Race, Sun 20 Dec, 14:00 (in 24 h)');
    expect(n?.url).toBe('/?day=2026-12-20');
    expect(keysOf(plan(input(race - DAY + 6 * HOUR + MIN, onlyF1)))).not.toContain(longKey);
  });

  it('reminds an hour before, 15 minutes early for the late schedule, with the minutes left', () => {
    expect(keysOf(plan(input(race - 76 * MIN, onlyF1)))).not.toContain(shortKey);
    const n = plan(input(race - 75 * MIN, onlyF1)).notices.find((x) => x.key === shortKey);
    expect(n?.title).toBe('Formula 1 Race starts 14:00');
    expect(n?.body).toBe('Formula 1, Abu Dhabi Grand Prix: Race, in 1 h 15 min');
    expect(n?.urgency).toBe('high');
    expect(n?.ttl).toBe(75 * 60);
    // a schedule that came 30 minutes late still sends it, and says so
    expect(plan(input(race - 30 * MIN, onlyF1)).notices.find((x) => x.key === shortKey)?.body).toContain('in 30 min');
    // not after the start, and no day reminder when the hour one is due
    expect(plan(input(race + MIN, onlyF1)).notices.filter((x) => x.kind === 'short')).toEqual([]);
    expect(keysOf(plan(input(race - 70 * MIN, onlyF1)))).not.toContain(longKey);
  });

  it('sends each reminder once, and again only for a moved session', () => {
    const first = plan(input(race - 75 * MIN, onlyF1));
    const ledger = recorded({ sent: [] }, keysOf(first), race - 75 * MIN);
    expect(keysOf(plan(input(race - 60 * MIN, { ...onlyF1, ledger })))).not.toContain(shortKey);
    const moved: SeasonDoc = { ...f1, rounds: [round(24, 'Abu Dhabi Grand Prix', [session('r24-race', 'race', '2026-12-20T13:30:00Z')])] };
    expect(keysOf(plan(input(race - 45 * MIN, { seasons: [moved], ledger })))).toContain('short:f1/2026/r24-race@2026-12-20T13:30:00Z');
  });

  it('keeps to the switches, the kinds of session, and skips cancelled sessions and unknown times', () => {
    const noShort = settings((d) => withSwitch(d, 'f1', 'short', false));
    expect(plan(input(race - 75 * MIN, { ...onlyF1, settings: noShort })).notices).toEqual([]);
    const fp1 = at('2026-12-18T09:30:00Z');
    expect(plan(input(fp1 - 75 * MIN, onlyF1)).notices).toEqual([]);
    const withPractice = settings((d) => ({ ...d, sessionTypes: [...d.sessionTypes, 'practice'] }));
    expect(keysOf(plan(input(fp1 - 75 * MIN, { ...onlyF1, settings: withPractice })))).toEqual([`short:f1/2026/r24-fp1@2026-12-18T09:30:00Z`]);
    const odd: SeasonDoc = {
      ...f1,
      rounds: [round(24, 'Abu Dhabi Grand Prix', [session('a', 'race', F1_RACE, { status: 'cancelled' }), session('b', 'race', F1_RACE, { timeConfidence: 'placeholder' })])],
    };
    expect(plan(input(race - 75 * MIN, { seasons: [odd] })).notices).toEqual([]);
  });

  it('holds everything in the quiet hours, when they are on', () => {
    const quiet = settings((d) => ({ ...d, quietHours: { enabled: true, start: '12:00', end: '14:00' } }));
    const p = plan(input(race - 75 * MIN, { ...onlyF1, settings: quiet }));
    expect(p).toEqual({ notices: [], quiet: true });
  });
});

describe('the results of a finished session', () => {
  const race = at(F1_RACE);
  const done: SeasonDoc = { ...f1, rounds: [round(24, 'Abu Dhabi Grand Prix', [session('r24-race', 'race', F1_RACE, { status: 'completed', resultsState: 'final' })])] };
  const result = (fetchedAt: string, summary?: string): ResultDoc => ({
    state: 'final',
    fetchedAt,
    rows: [
      { position: 2, driverName: 'Lando Norris', team: 'McLaren', timeOrGap: '+1.2' },
      { position: 1, driverName: 'Charles Leclerc', team: 'Ferrari', timeOrGap: '1:26:00' },
      { position: 3, driverName: 'Oscar Piastri', team: 'McLaren', timeOrGap: '+3.4' },
    ],
    ...(summary ? { summary } : {}),
  });

  it('reads the results of the finished sessions not sent yet', () => {
    expect(planResultReads({ now: race + 2 * HOUR, settings: settings(), seasons: [done], ledger: { sent: [] } })).toEqual([{ series: 'f1', season: 2026, sessionId: 'r24-race' }]);
    expect(planResultReads({ now: race + 2 * HOUR, settings: settings(), seasons: [done], ledger: { sent: [{ key: 'result:f1/2026/r24-race', at: race }] } })).toEqual([]);
    expect(planResultReads({ now: race + 2 * HOUR, settings: settings((d) => withSwitch(d, 'f1', 'result', false)), seasons: [done], ledger: { sent: [] } })).toEqual([]);
  });

  it('sends a result once it is in, with no winner named by default', () => {
    const now = race + 2 * HOUR;
    const p = plan(input(now, { seasons: [done], results: { 'f1/2026/r24-race': result('2026-12-20T15:00:00Z', 'Leclerc wins from Norris') } }));
    expect(p.notices).toHaveLength(1);
    expect(p.notices[0].title).toBe('Formula 1 Race: results');
    expect(p.notices[0].body).toBe(`Abu Dhabi Grand Prix. ${RESULT_NO_NAMES}`);
    expect(p.notices[0].body).not.toMatch(/Leclerc|Norris|Piastri/);
  });

  it('names the winners when the settings ask for them: the top three or the summary', () => {
    const now = race + 2 * HOUR;
    const names = settings((d) => ({ ...d, resultNames: true }));
    const p = plan(input(now, { settings: names, seasons: [done], results: { 'f1/2026/r24-race': result('2026-12-20T15:00:00Z') } }));
    expect(p.notices[0].body).toBe('Abu Dhabi Grand Prix. 1. Charles Leclerc (Ferrari), 2. Lando Norris (McLaren), 3. Oscar Piastri (McLaren)');
    const s = plan(input(now, { settings: names, seasons: [done], results: { 'f1/2026/r24-race': result('2026-12-20T15:00:00Z', 'Leclerc wins from Norris') } }));
    expect(s.notices[0].body).toBe('Abu Dhabi Grand Prix. Leclerc wins from Norris');
  });

  describe('a winner the source gave no name (RW.SYNC.NO-NAME-PARSERS)', () => {
    const now = race + 2 * HOUR;
    const names = settings((d) => ({ ...d, resultNames: true }));
    const withWinner = (winner: string, second: string, summary?: string): ResultDoc => ({
      ...result('2026-12-20T15:00:00Z', summary),
      rows: [
        { position: 1, driverName: winner, team: 'Ferrari', timeOrGap: '1:26:00' },
        { position: 2, driverName: second, team: 'McLaren', timeOrGap: '+1.2' },
        { position: 3, driverName: 'Oscar Piastri', team: 'McLaren', timeOrGap: '+3.4' },
      ],
    });
    const body = (doc: ResultDoc, shown: boolean) =>
      plan(input(now, { ...(shown ? { settings: names } : {}), seasons: [done], results: { 'f1/2026/r24-race': doc } })).notices[0].body;

    it('names nobody while the winners are hidden, the default, whatever the rows and the summary hold', () => {
      const hidden = `Abu Dhabi Grand Prix. ${RESULT_NO_NAMES}`;
      expect(body(withWinner('Unknown driver', 'Lando Norris'), false)).toBe(hidden);
      expect(body(withWinner('Unknown driver', 'Lando Norris', 'Unknown driver (Ferrari) won the Race'), false)).toBe(hidden);
    });

    it('says only that the results are in when the winner has no name and the winners are shown', () => {
      expect(body(withWinner('Unknown driver', 'Lando Norris'), true)).toBe('Abu Dhabi Grand Prix. The results are in.');
      expect(body(withWinner('', 'Lando Norris'), true)).toBe('Abu Dhabi Grand Prix. The results are in.');
    });

    it('does not tell a stored summary that names "Unknown driver"', () => {
      const old = withWinner('Unknown driver', 'Lando Norris', 'Unknown driver (Ferrari) won the Race, ahead of Lando Norris and Oscar Piastri.');
      expect(body(old, true)).toBe('Abu Dhabi Grand Prix. The results are in.');
      expect(body(old, true)).not.toContain('Unknown driver');
    });

    it('leaves a runner-up with no name out of the top three', () => {
      expect(body(withWinner('Charles Leclerc', 'Unknown driver'), true)).toBe('Abu Dhabi Grand Prix. 1. Charles Leclerc (Ferrari), 3. Oscar Piastri (McLaren)');
    });
  });

  it('sends no old result (a first run, or a sync after days away)', () => {
    const p = plan(input(race + 2 * DAY, { seasons: [done], results: { 'f1/2026/r24-race': result('2026-12-20T15:00:00Z') } }));
    expect(p.notices).toEqual([]);
  });
});

describe('the record of what went', () => {
  it('keeps three weeks and drops the broken', () => {
    const now = at('2026-12-20T00:00:00Z');
    const l = recorded({ sent: [{ key: 'old', at: now - 22 * DAY }, { key: 'new', at: now - DAY }], week: '2026-W50' }, ['x'], now);
    expect(l.sent.map((s) => s.key)).toEqual(['new', 'x']);
    expect(l.week).toBe('2026-W50');
    expect(ledgerOf({ sent: [{ key: 'a', at: 1 }, { key: 2 }, null], week: 5 })).toEqual({ sent: [{ key: 'a', at: 1 }] });
    expect(ledgerOf(null)).toEqual({ sent: [] });
  });

  it('gives each notification a topic the push service takes', () => {
    const t = topicOf('short', `short:f1/2026/r24-race@${F1_RACE}`);
    expect(t).toMatch(/^[A-Za-z0-9_-]{1,32}$/);
    expect(topicOf('short', `short:f1/2026/r24-race@${F1_RACE}`)).toBe(t);
  });
});

/** Firestore in memory: the documents survive a new store over them, as a restart reads the same database. */
function fakeStore(docs: Map<string, unknown>, log: string[] = []): NotifyStore {
  return {
    settings: () => Promise.resolve(docs.get('settings/notifications') ?? null),
    season: (series, year) => Promise.resolve((docs.get(`series/${series}/seasons/${year}`) as SeasonDoc | undefined) ?? null),
    result: (series, year, id) => Promise.resolve((docs.get(`series/${series}/seasons/${year}/results/${id}`) as ResultDoc | undefined) ?? null),
    ledger: () => Promise.resolve(docs.get('notifyState/ledger') ?? null),
    saveLedger: (l) => {
      log.push(`save ${l.sent.length}`);
      docs.set('notifyState/ledger', JSON.parse(JSON.stringify(l)) as Ledger);
      return Promise.resolve();
    },
  };
}

function fakeSend(answer: (key: string) => SendSummary, log: string[] = []): NotifySend & { keys: string[] } {
  const keys: string[] = [];
  const send = ((n) => {
    keys.push(n.key);
    log.push(`send ${n.key}`);
    return Promise.resolve(answer(n.key));
  }) as NotifySend & { keys: string[] };
  send.keys = keys;
  return send;
}

describe('a run of the sender', () => {
  const race = at(F1_RACE);
  const seed = () => new Map<string, unknown>([['series/f1/seasons/2026', f1]]);
  const ok = (): SendSummary => ({ devices: 2, sent: 2, gone: 0, failed: 0 });

  it('sends what is due once: not again on a second run, nor after a restart', async () => {
    const docs = seed();
    const log: string[] = [];
    const send = fakeSend(ok, log);
    const first = await runNotify({ store: fakeStore(docs, log), send, now: race - 75 * MIN });
    expect(first.sent).toEqual([`short:f1/2026/r24-race@${F1_RACE}`]);
    expect(log[0]).toBe('save 1'); // the record first, then the push
    const again = await runNotify({ store: fakeStore(docs), send, now: race - 75 * MIN });
    const restarted = await runNotify({ store: fakeStore(docs), send, now: race - 60 * MIN });
    expect([again.sent, restarted.sent]).toEqual([[], []]);
    expect(send.keys).toHaveLength(1);
  });

  it('gives a notification no device took back to the next run, and drops one with no device', async () => {
    const docs = seed();
    const failing = fakeSend(() => ({ devices: 1, sent: 0, gone: 0, failed: 1 }));
    const r = await runNotify({ store: fakeStore(docs), send: failing, now: race - 75 * MIN });
    expect(r.retry).toEqual([`short:f1/2026/r24-race@${F1_RACE}`]);
    const working = fakeSend(ok);
    expect((await runNotify({ store: fakeStore(docs), send: working, now: race - 60 * MIN })).sent).toHaveLength(1);

    const empty = seed();
    const none = fakeSend(() => ({ devices: 0, sent: 0, gone: 0, failed: 0 }));
    expect((await runNotify({ store: fakeStore(empty), send: none, now: race - 75 * MIN })).noDevice).toHaveLength(1);
    expect((await runNotify({ store: fakeStore(empty), send: none, now: race - 60 * MIN })).due).toBe(0);
  });

  it('applies the stored settings', async () => {
    const docs = seed();
    docs.set('settings/notifications', withSwitch(defaultNotificationSettings(), 'f1', 'short', false));
    const send = fakeSend(ok);
    expect((await runNotify({ store: fakeStore(docs), send, now: race - 75 * MIN })).due).toBe(0);
  });

  it('sends the week once, and records a week with nothing on without sending', async () => {
    const docs = seed();
    const send = fakeSend(ok);
    const monday9 = at('2026-12-14T08:00:00Z');
    expect((await runNotify({ store: fakeStore(docs), send, now: monday9 })).sent).toEqual(['week:2026-W51']);
    expect((await runNotify({ store: fakeStore(docs), send, now: monday9 + 15 * MIN })).sent).toEqual([]);
    const quiet = new Map<string, unknown>();
    const r = await runNotify({ store: fakeStore(quiet), send, now: monday9 });
    expect(r.due).toBe(0);
    expect((quiet.get('notifyState/ledger') as Ledger).week).toBe('2026-W51');
  });
});

describe('the push to the devices (pwa-kit/push/server, a fake push service)', () => {
  const device = (endpoint: string) => {
    const ecdh = createECDH('prime256v1');
    ecdh.generateKeys();
    return { deviceId: endpoint.slice(-8), endpoint, p256dh: ecdh.getPublicKey('base64url'), auth: randomBytes(16).toString('base64url'), owner: 'owner1' };
  };

  it('sends to every device and removes one the push service says is gone', async () => {
    const subs = memorySubscriptions();
    await subs.save(device('https://fcm.googleapis.com/fcm/send/device-a1'));
    await subs.save(device('https://web.push.apple.com/device-b2'));
    const keys = generateVapidKeys();
    const vapid = { ...keys, subject: 'mailto:owner@example.com' };
    const calls: { url: string; headers: Record<string, string> }[] = [];
    const fakeFetch = ((url: string | URL | Request, init?: RequestInit) => {
      const href = typeof url === 'string' ? url : url instanceof URL ? url.href : url.url;
      calls.push({ url: href, headers: init?.headers as Record<string, string> });
      return Promise.resolve(new Response(null, { status: href.includes('apple') ? 410 : 201 }));
    }) as typeof fetch;
    const send = pushSender(subs, vapid, fakeFetch);
    const r = await send({ key: 'k', kind: 'short', title: 'Formula 1 Race starts 14:00', body: 'in 52 min', tag: 'k', url: '/?day=2026-12-20', ttl: 3000, urgency: 'high', topic: 'short-abc' });
    expect(r).toEqual({ devices: 2, sent: 1, gone: 1, failed: 0 });
    expect(subs.all().map((s) => s.endpoint)).toEqual(['https://fcm.googleapis.com/fcm/send/device-a1']);
    const headers = Object.fromEntries(Object.entries(calls[0].headers).map(([k, v]) => [k.toLowerCase(), v]));
    expect(headers.ttl).toBe('3000');
    expect(headers.urgency).toBe('high');
    expect(headers.topic).toBe('short-abc');
  });
});

describe('the endpoint', () => {
  let server: Server;
  let base = '';
  const env: NodeJS.ProcessEnv = { CRON_SECRET: 'a-test-secret-of-24-chars' };
  let deps: ReturnType<typeof depsFromEnvironment> = { missing: ['VAPID_PRIVATE_KEY'] };

  beforeAll(async () => {
    const app = express();
    registerNotifyRoute(app, env, () => deps, () => at(F1_RACE) - 75 * MIN);
    server = await new Promise<Server>((done) => {
      const s = app.listen(0, '127.0.0.1', () => done(s));
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    await new Promise((done) => server.close(done));
  });

  const call = (auth?: string) => fetch(`${base}${NOTIFY_ROUTE}`, { method: 'POST', headers: auth ? { Authorization: auth } : {} });

  it('compares the secret in constant time and refuses without it', async () => {
    expect(authorised('Bearer abc', 'abc')).toBe(true);
    expect(authorised('Bearer abd', 'abc')).toBe(false);
    expect(authorised(undefined, undefined)).toBe(false);
    expect((await call()).status).toBe(401);
    expect((await call('Bearer wrong')).status).toBe(401);
  });

  it('names a missing setting, never a value', async () => {
    deps = { missing: ['VAPID_PRIVATE_KEY'] };
    const r = await call(`Bearer ${env.CRON_SECRET}`);
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: 'The notification sender is not set up: VAPID_PRIVATE_KEY missing' });
  });

  it('runs and answers what it did', async () => {
    const send = fakeSend(() => ({ devices: 1, sent: 1, gone: 0, failed: 0 }));
    deps = { store: fakeStore(new Map([['series/f1/seasons/2026', f1]])), send };
    const r = await call(`Bearer ${env.CRON_SECRET}`);
    expect(r.status).toBe(200);
    const body = (await r.json()) as { sent: string[] };
    expect(body.sent).toEqual([`short:f1/2026/r24-race@${F1_RACE}`]);
    expect(r.headers.get('cache-control')).toBe('no-store');
  });

  it('says what the environment lacks, by name', () => {
    const d = depsFromEnvironment({});
    expect('missing' in d && d.missing.join(' ')).toMatch(/VAPID_PRIVATE_KEY.*FIREBASE_SERVICE_ACCOUNT/);
  });
});

// RW.SCHEDULE.VERCEL-LIMIT: Vercel allows a team 5,000 scheduled runs a billing period (https://vercel.com/docs/schedules/limits,
// read 2026-12-18); two 15-minute schedules on one team (2 x 2,976 in 31 days) went over it. SmakMal declares the one schedule
// and calls this route, so this app declares none: a second one here would bring the overrun back.
describe('the one schedule (RW.SCHEDULE.VERCEL-LIMIT)', () => {
  const root = path.join(import.meta.dirname, '..');
  it('vercel.json declares no schedule here: SmakMal\'s one schedule calls POST /api/notify/run', () => {
    const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8')) as { schedules?: unknown; crons?: unknown };
    expect(vercel.schedules).toBeUndefined();
    expect(vercel.crons).toBeUndefined();
    expect(NOTIFY_ROUTE).toBe('/api/notify/run');
  });

  it('.env.example says whose schedule calls it and which secret to share', () => {
    const example = fs.readFileSync(path.join(root, '.env.example'), 'utf8').replace(/\r\n/g, '\n');
    expect(example).toContain('RAWE_CEEK_CRON_SECRET');
    expect(example).toContain('\nCRON_SECRET=\n');
  });
});
