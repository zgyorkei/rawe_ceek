import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CIRCUITS } from '../service/sync/circuits.mjs';
import {
  DEFAULT_PREFS,
  autoView,
  dayIndex,
  daySessions,
  entriesOf,
  monthSpan,
  nextWeekend,
  resultsControl,
  sessionNotes,
  sessionShown,
  stateClass,
  weekendDays,
  weekendOfEntry,
  weekendsNow,
  weekendsOf,
} from '../src/lib/calendar';
import { CIRCUIT_ART, allCredits, artOf, placeOf } from '../src/lib/circuitArt';
import { trackOf } from '../scripts/circuit-art.mjs';
import { parsePrefs } from '../src/lib/prefs';
import type { SeasonDoc, Session } from '../src/lib/raceData';
import { addDays, addMonths, clocks, daysBetween, fmtDay, fmtRange, monthGrid, shiftLabel, todayIn, weekdayOf, zoneName, zoned } from '../src/lib/time';
import {
  ARCHIVE,
  FORECAST,
  cacheKey,
  compass,
  hourWindow,
  loadWeather,
  parseWeather,
  resetWeatherMemory,
  sessionHour,
  sourceFor,
  ttlMs,
  weatherUrl,
  wxKind,
} from '../src/lib/weather';

// RW.VIEWS: the calendar's logic, the clocks, the weather and the circuit art, over the recorded demo data
// (scripts/demo-seasons.mjs runs the real sync over the source fixtures into test/fixtures/demo/race-data.json).

const root = path.resolve(import.meta.dirname, '..');
const demo = JSON.parse(fs.readFileSync(path.join(root, 'test/fixtures/demo/race-data.json'), 'utf8')) as { now: string; docs: Record<string, unknown> };
const seasons = Object.entries(demo.docs)
  .filter(([p]) => /^series\/[^/]+\/seasons\/\d+$/.test(p))
  .map(([, d]) => d as SeasonDoc);
const NOW = Date.parse(demo.now);

const session = (o: Partial<Session>): Session => ({
  id: 'x',
  kind: 'race',
  name: 'Race',
  startUtc: '2026-11-29T16:00:00Z',
  endUtc: '2026-11-29T18:00:00Z',
  localDate: '2026-11-29',
  timeConfidence: 'confirmed',
  status: 'upcoming',
  resultsState: 'none',
  ...o,
});

describe('time', () => {
  it('computes days and months in UTC, Monday first', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(daysBetween('2026-11-27', '2026-11-29')).toBe(2);
    expect(weekdayOf('2026-11-30')).toBe(0);
    expect(weekdayOf('2026-11-29')).toBe(6);
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    const grid = monthGrid('2026-11');
    expect(grid).toHaveLength(42);
    expect(grid[0]).toBe('2026-10-26');
    expect(weekdayOf(grid[0])).toBe(0);
    expect(grid).toContain('2026-11-30');
  });

  it('formats days and ranges without dashes', () => {
    expect(fmtDay('2026-11-27')).toBe('Fri 27 Nov');
    expect(fmtRange('2026-11-27', '2026-11-29')).toBe('27 to 29 Nov 2026');
    expect(fmtRange('2026-11-30', '2026-12-02')).toBe('30 Nov to 2 Dec 2026');
    expect(fmtRange('2027-02-06', '2027-02-06')).toBe('6 Feb 2027');
    expect(zoneName('America/Los_Angeles')).toBe('Los Angeles');
  });

  it('gives the viewer and the track clock, with the day shift (the F1 Academy Las Vegas case)', () => {
    const c = clocks('2026-11-22T04:00:00Z', 'America/Los_Angeles', 'Europe/Budapest');
    expect(c).toEqual({ viewer: '05:00', viewerDate: '2026-11-22', track: '20:00', trackDate: '2026-11-21', shift: 1 });
    expect(shiftLabel(c.shift)).toBe('+1d');
    expect(shiftLabel(0)).toBe('');
    expect(zoned('2026-11-27T16:30:00Z', 'Asia/Qatar')).toEqual({ date: '2026-11-27', time: '19:30' });
    expect(todayIn('Pacific/Auckland', Date.parse('2026-11-27T16:30:00Z'))).toBe('2026-11-28');
  });
});

describe('calendar', () => {
  const entries = entriesOf(seasons, DEFAULT_PREFS);
  const weekends = weekendsOf(entries);
  const today = todayIn('Europe/Budapest', NOW);

  it('reads every series of the demo, in date order and the menu order', () => {
    expect(new Set(entries.map((e) => e.series))).toEqual(new Set(['f1', 'f2', 'f3', 'f1academy', 'wec', 'fe']));
    for (let i = 1; i < entries.length; i++) expect(entries[i - 1].round.startDate <= entries[i].round.startDate).toBe(true);
    const hidden = entriesOf(seasons, { shown: { ...DEFAULT_PREFS.shown, fe: false } });
    expect(hidden.some((e) => e.series === 'fe')).toBe(false);
  });

  it('groups the series racing at one circuit into one weekend, Formula 1 leading', () => {
    const qatar = weekends.find((w) => w.circuitKey === 'losail' && w.startDate === '2026-11-27');
    expect(qatar?.entries.map((e) => e.series)).toEqual(['f1', 'f2']);
    const vegas = weekends.find((w) => w.circuitKey === 'vegas');
    expect(vegas?.entries.map((e) => e.series)).toEqual(['f1', 'f1academy']);
    expect(weekendDays(vegas!)).toEqual(['2026-11-19', '2026-11-20', '2026-11-21']);
    expect(weekendOfEntry(weekends, { series: 'f2', season: 2026, round: { round: 13 } })?.key).toBe(qatar?.key);
  });

  it("joins Formula E's double header on two days into one weekend", () => {
    const jeddah = weekends.filter((w) => w.circuitKey === 'jeddah');
    expect(jeddah).toHaveLength(1);
    expect(jeddah[0].entries.map((e) => e.round.round)).toEqual([6, 7]);
    expect(jeddah[0].startDate).toBe('2027-04-16');
    expect(jeddah[0].endDate).toBe('2027-04-17');
  });

  it('puts each session on the circuit-local day, not the viewer day', () => {
    const index = dayIndex(entries, 'hypercar');
    // the Las Vegas race starts 04:00 UTC on Sunday 22 Nov but is Saturday night at the track
    const sat = index.get('2026-11-21') ?? [];
    expect(daySessions(sat).map((x) => x.session.id)).toContain('r21-race');
    expect(index.has('2026-11-22')).toBe(false);
  });

  it('shows the chosen WEC class only, and sessions of no class always', () => {
    const q = session({ class: 'lmgt3', kind: 'qualifying' });
    expect(sessionShown('wec', q, 'hypercar')).toBe(false);
    expect(sessionShown('wec', q, 'lmgt3')).toBe(true);
    expect(sessionShown('wec', session({ class: 'none' }), 'hypercar')).toBe(true);
    expect(sessionShown('f1', q, 'hypercar')).toBe(true);
    const monza = dayIndex(entries, 'hypercar').get('2026-11-07') ?? [];
    const ids = daySessions(monza).map((x) => x.session.id);
    expect(ids).toContain('r8-q-hypercar');
    expect(ids).not.toContain('r8-q-lmgt3');
    expect(sessionNotes('wec', session({ class: 'lmgt3' }))).toEqual(['LMGT3']);
    expect(sessionNotes('wec', session({ class: 'hypercar', name: 'Qualifying - HYPERCAR' }))).toEqual([]);
    expect(sessionNotes('f1', session({ timeConfidence: 'tbc', status: 'cancelled' }))).toEqual(['time to be confirmed', 'cancelled']);
  });

  it('opens the weekend card on a race weekend and the month otherwise', () => {
    expect(weekendsNow(weekends, today).map((w) => w.circuitKey)).toEqual(['losail']);
    expect(autoView(weekends, today)).toBe('weekend');
    // the Thursday before a Friday start counts
    expect(autoView(weekends, '2026-11-26')).toBe('weekend');
    expect(autoView(weekends, '2026-11-24')).toBe('month');
    expect(nextWeekend(weekends, '2026-11-24')?.circuitKey).toBe('losail');
    expect(nextWeekend(weekends, '2027-12-31')).toBeNull();
    expect(monthSpan(weekends)).toEqual({ first: '2026-04', last: '2027-11' });
  });

  it('gives each session the results control RW.RESEARCH 2.3 rule 4 asks for', () => {
    const t = Date.parse('2026-11-29T17:00:00Z');
    expect(resultsControl(session({}), Date.parse('2026-11-29T15:00:00Z'))).toBeNull();
    expect(resultsControl(session({}), t)).toBe('live');
    expect(resultsControl(session({ endUtc: null }), Date.parse('2026-11-29T17:59:00Z'))).toBe('live');
    expect(resultsControl(session({ resultsState: 'pending' }), Date.parse('2026-11-29T19:00:00Z'))).toBe('pending');
    expect(resultsControl(session({ resultsState: 'pending', status: 'completed' }), Date.parse('2026-11-29T19:00:00Z'))).toBe('pending');
    // a practice the source keeps no classification for gets no control, finished or not
    expect(resultsControl(session({ kind: 'practice', status: 'completed' }), Date.parse('2026-11-29T19:00:00Z'))).toBeNull();
    expect(resultsControl(session({ resultsState: 'provisional' }), t)).toBe('provisional');
    expect(resultsControl(session({ resultsState: 'final' }), t)).toBe('final');
    expect(resultsControl(session({ status: 'cancelled', resultsState: 'final' }), t)).toBeNull();
    expect(stateClass(session({}), Date.parse('2026-11-28T00:00:00Z'))).toBe('up');
    expect(stateClass(session({ kind: 'practice' }), Date.parse('2026-11-29T19:00:00Z'))).toBe('pending');
  });
});

describe('preferences', () => {
  it('keeps the defaults: every series, Hypercar, winners hidden, Auto', () => {
    expect(parsePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('not json')).toEqual(DEFAULT_PREFS);
    expect(DEFAULT_PREFS.hideWinners).toBe(true);
    expect(DEFAULT_PREFS.wecClass).toBe('hypercar');
  });

  it('reads stored choices and drops unknown values', () => {
    const p = parsePrefs(JSON.stringify({ shown: { fe: false, xx: true }, wecClass: 'lmgt3', hideWinners: false, view: 'list', menuOpen: false }));
    expect(p.shown.fe).toBe(false);
    expect(p.shown.f1).toBe(true);
    expect('xx' in p.shown).toBe(false);
    expect(p).toMatchObject({ wecClass: 'lmgt3', hideWinners: false, view: 'list', menuOpen: false });
    expect(parsePrefs(JSON.stringify({ wecClass: 'lmp2', view: 'year' }))).toMatchObject({ wecClass: 'hypercar', view: 'auto' });
  });
});

describe('weather', () => {
  const answer = {
    hourly: {
      time: [1764248400, 1764252000, 1764255600],
      temperature_2m: [24.1, 23.5, 22.8],
      precipitation_probability: [0, 5, 10],
      precipitation: [0, 0, 0.1],
      weather_code: [0, 2, 61],
      wind_speed_10m: [12.2, 14, 15.5],
      wind_gusts_10m: [20, 22.5, 30],
      wind_direction_10m: [350, 10, 200],
    },
    daily: { temperature_2m_max: [27], temperature_2m_min: [19], precipitation_probability_max: [10], sunrise: [1764215000], sunset: [1764254000] },
  };

  beforeEach(() => resetWeatherMemory());
  afterEach(() => resetWeatherMemory());

  it('asks the forecast up to 16 days ahead and the archive for old days', () => {
    expect(sourceFor('2026-11-29', '2026-11-27')).toBe('forecast');
    expect(sourceFor('2026-12-12', '2026-11-27')).toBe('forecast');
    expect(sourceFor('2026-12-13', '2026-11-27')).toBeNull();
    expect(sourceFor('2026-06-01', '2026-11-27')).toBe('archive');
    const url = new URL(weatherUrl(25.49, 51.4542, '2026-11-29', 'forecast'));
    expect(`${url.origin}${url.pathname}`).toBe(FORECAST);
    expect(url.searchParams.get('start_date')).toBe('2026-11-29');
    // the next day too: a night session past the circuit's midnight keeps its hours
    expect(url.searchParams.get('end_date')).toBe('2026-11-30');
    // but not past the forecast's last day, which Open-Meteo refuses with a 400
    expect(new URL(weatherUrl(25.49, 51.4542, '2026-12-12', 'forecast', '2026-12-12')).searchParams.get('end_date')).toBe('2026-12-12');
    expect(new URL(weatherUrl(25.49, 51.4542, '2026-12-11', 'forecast', '2026-12-12')).searchParams.get('end_date')).toBe('2026-12-12');
    expect(url.searchParams.get('timezone')).toBe('auto');
    expect(url.searchParams.get('timeformat')).toBe('unixtime');
    expect(url.searchParams.get('hourly')).toContain('wind_gusts_10m');
    expect(url.searchParams.get('hourly')).toContain('wind_direction_10m');
    const old = new URL(weatherUrl(25.49, 51.4542, '2026-06-01', 'archive'));
    expect(`${old.origin}${old.pathname}`).toBe(ARCHIVE);
    expect(old.searchParams.get('hourly')).not.toContain('precipitation_probability');
    expect(old.searchParams.has('daily')).toBe(false);
  });

  it('reads an answer and refuses an error answer', () => {
    const w = parseWeather(answer, 'forecast', 1);
    expect(w.hours).toHaveLength(3);
    expect(w.hours[2]).toEqual({ t: 1764255600, temp: 22.8, pop: 10, rain: 0.1, code: 61, wind: 15.5, gust: 30, dir: 200 });
    expect(w.day).toMatchObject({ max: 27, min: 19, popMax: 10 });
    expect(() => parseWeather({ error: true, reason: 'Latitude must be in range' }, 'forecast', 1)).toThrow(/Latitude/);
    expect(() => parseWeather({}, 'forecast', 1)).toThrow(/hourly/);
  });

  it('lists the hours from one before the first session to one after the last', () => {
    const s = [
      { startUtc: '2026-11-29T16:00:00Z', endUtc: '2026-11-29T18:00:00Z' },
      { startUtc: '2026-11-29T13:30:00Z', endUtc: null },
    ];
    const win = hourWindow(s)!;
    expect(new Date(win.from * 1000).toISOString()).toBe('2026-11-29T12:00:00.000Z');
    expect(new Date(win.to * 1000).toISOString()).toBe('2026-11-29T19:00:00.000Z');
    expect(hourWindow([])).toBeNull();
    expect(sessionHour(Date.parse('2026-11-29T17:00:00Z') / 1000, s)).toBe(true);
    expect(sessionHour(Date.parse('2026-11-29T15:00:00Z') / 1000, s)).toBe(false);
    expect(sessionHour(Date.parse('2026-11-29T14:00:00Z') / 1000, s)).toBe(true);
  });

  it('names the sky and the wind', () => {
    expect([0, 2, 3, 45, 61, 80, 95, 73, null].map(wxKind)).toEqual(['clear', 'partly', 'cloud', 'fog', 'rain', 'rain', 'storm', 'snow', 'cloud']);
    expect([0, 44, 90, 200, 350, -10, null].map(compass)).toEqual(['N', 'NE', 'E', 'S', 'N', 'N', '']);
    expect(ttlMs('2026-11-29', '2026-11-29')).toBe(15 * 60_000);
    expect(ttlMs('2026-11-30', '2026-11-29')).toBe(60 * 60_000);
    expect(cacheKey(25.49, 51.4542, '2026-11-29')).toBe('rw.wx.25.49,51.45,2026-11-29');
  });

  it('calls once, answers from the cache while fresh, and keeps the last payload when a call fails', async () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    let calls = 0;
    let fail = false;
    const fetchFn = (() => {
      calls++;
      if (fail) return Promise.reject(new Error('offline'));
      return Promise.resolve(new Response(JSON.stringify(answer), { status: 200 }));
    }) as typeof fetch;
    let t = Date.parse('2026-11-29T10:00:00Z');
    const deps = { fetch: fetchFn, store: storage, now: () => t };
    const o = { lat: 25.49, long: 51.4542, day: '2026-11-29', today: '2026-11-29' };
    const a = await loadWeather(o, deps);
    expect(a.state).toBe('ok');
    expect(calls).toBe(1);
    expect(store.has(cacheKey(25.49, 51.4542, '2026-11-29'))).toBe(true);
    t += 10 * 60_000;
    const b = await loadWeather(o, deps);
    expect(b).toMatchObject({ state: 'ok', stale: false });
    expect(calls).toBe(1);
    t += 10 * 60_000;
    fail = true;
    const c = await loadWeather(o, deps);
    expect(calls).toBe(2);
    expect(c.state).toBe('failed');
    expect(c.state === 'failed' && c.weather?.hours).toHaveLength(3);
    // a failed key waits a minute: no call in a loop
    const d = await loadWeather(o, deps);
    expect(calls).toBe(2);
    expect(d).toMatchObject({ state: 'ok', stale: true });
  });

  it('says when the day is past the forecast and when the circuit has no point', async () => {
    const fetchFn = (() => Promise.reject(new Error('not called'))) as typeof fetch;
    expect(await loadWeather({ lat: 1, long: 1, day: '2027-01-15', today: '2026-11-27' }, { fetch: fetchFn, store: null })).toEqual({ state: 'far', firstDay: '2026-12-31' });
    expect(await loadWeather({ lat: null, long: null, day: '2026-11-29', today: '2026-11-27' }, { fetch: fetchFn, store: null })).toEqual({ state: 'no-place' });
    const bad = (() => Promise.resolve(new Response(JSON.stringify({ error: true, reason: 'Parameter end_date is out of allowed range' }), { status: 400 }))) as typeof fetch;
    const r = await loadWeather({ lat: 1, long: 1, day: '2026-11-29', today: '2026-11-27' }, { fetch: bad, store: null });
    expect(r).toMatchObject({ state: 'failed', weather: null });
    expect(r.state === 'failed' && r.message).toMatch(/400: Parameter end_date/);
  });
});

describe('circuit art', () => {
  const ALLOWED = /^(Public domain|PD|CC0|CC BY(-SA)? [234]\.0)/i;

  it('has every circuit of the sync, with a point for the weather', () => {
    const keys = (CIRCUITS as { key: string }[]).map((c) => c.key);
    expect(Object.keys(CIRCUIT_ART).sort()).toEqual([...keys].sort());
    for (const k of keys) {
      const a = CIRCUIT_ART[k];
      expect(a.lat, k).not.toBeNull();
      expect(a.long, k).not.toBeNull();
      expect(Math.abs(a.lat!)).toBeLessThanOrEqual(90);
      expect(Math.abs(a.long!)).toBeLessThanOrEqual(180);
    }
  });

  it('has a flag file for every country and the flags licence', () => {
    for (const [k, a] of Object.entries(CIRCUIT_ART)) {
      expect(fs.existsSync(path.join(root, 'public/flags', `${a.countryCode.toLowerCase()}.svg`)), `${k} ${a.countryCode}`).toBe(true);
    }
    expect(fs.readFileSync(path.join(root, 'public/flags/LICENSE.txt'), 'utf8')).toMatch(/MIT/);
  });

  it('draws outlines as one path with their source', () => {
    for (const [k, a] of Object.entries(CIRCUIT_ART)) {
      if (!a.outline) continue;
      expect(a.outline.viewBox, k).toMatch(/^-?[\d.]+ -?[\d.]+ [\d.]+ [\d.]+$/);
      expect(a.outline.d.startsWith('M') || a.outline.d.startsWith('m'), k).toBe(true);
      expect(a.outline.source, k).toMatch(/F1DB|Commons/);
      expect(a.outline.page, k).toMatch(/^https:\/\//);
    }
    expect(Object.values(CIRCUIT_ART).filter((a) => a.outline)).toHaveLength(36);
  });

  it('shows a picture only for an approved corner, under a free licence, with its file and credit', () => {
    for (const [k, a] of Object.entries(CIRCUIT_ART)) {
      if (!a.picture) continue;
      expect(a.corner, k).toBeTruthy();
      expect(a.corner, k).not.toMatch(/to be confirmed/);
      expect(a.picture.licence, k).toMatch(ALLOWED);
      expect(a.picture.author, k).toBeTruthy();
      expect(a.picture.page, k).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(a.picture.change, k).toMatch(/faded/);
      expect(a.picture.src, k).toBe(`/corners/${k}.jpg`);
      expect(fs.existsSync(path.join(root, 'public', a.picture.src)), k).toBe(true);
    }
    expect(allCredits().pictures).toHaveLength(19);
  });

  it('names the Hungaroring corner as the user answered it, and no corner waits on an answer any more', () => {
    // The user, 11 Dec 2026: "the last corner leading into the start/finish line" (RW.VIEWS.HUNGARORING)
    const hungaroring = CIRCUIT_ART.hungaroring;
    expect(hungaroring.corner).toBe('The Michael Schumacher corner, Turn 14 onto the start/finish straight');
    expect(hungaroring.outline?.layout).toBe('hungaroring-3');
    // No Commons file shows Turn 14 clear of cars, boards and faces: the outline stands alone
    expect(hungaroring.picture).toBeNull();
    for (const [k, a] of Object.entries(CIRCUIT_ART)) expect(a.corner ?? '', k).not.toMatch(/to be confirmed/);
  });

  it('draws Formula E\'s venues of their own as the user picked them on RW.VIEWS.FE-ART', () => {
    // The user\'s answers, 12 Dec 2026: an outline for six venues (Tokyo none), a corner picture for three
    const outlines = { anhembi: 'Anhembi.svg', sanya: 'Sanya_Street_Circuit_2019.svg', tempelhof: 'Berlin_Tempelhof_2020_circuit.svg', jarama: 'Circuito_Permanente_del_Jarama.svg', brands_hatch: 'Brands_Hatch_2003.svg', miami_ia: 'Homestead-Miami_Speedway_track_map--Main_Road_Course.svg' };
    for (const [k, file] of Object.entries(outlines)) {
      const o = CIRCUIT_ART[k].outline;
      expect(decodeURIComponent(o?.page ?? ''), k).toContain(file);
      expect(o?.source, k).toMatch(/^".+" by .+, (CC0|Public domain|CC BY(-SA)? [\d.]+), via Wikimedia Commons; the track line only$/i);
    }
    // Formula E races Brands Hatch\'s full Grand Prix circuit, not the Indy one
    expect(CIRCUIT_ART.brands_hatch.outline?.layout).toMatch(/Grand Prix circuit/);
    expect(CIRCUIT_ART.odaiba.outline).toBeNull();
    const pictures = { tempelhof: ['The airfield with the radar tower', /Radarturm/], odaiba: ['Past Tokyo Big Sight', /Tokyo International Exhibition Center 20221216/], brands_hatch: ['Graham Hill Bend', /Graham Hill Bend/] } as const;
    for (const [k, [corner, title]] of Object.entries(pictures)) {
      expect(CIRCUIT_ART[k].corner, k).toBe(corner);
      expect(CIRCUIT_ART[k].picture?.title, k).toMatch(title);
    }
    // "None: the outline only"
    for (const k of ['anhembi', 'sanya', 'jarama', 'miami_ia']) expect([CIRCUIT_ART[k].corner, CIRCUIT_ART[k].picture], k).toEqual([null, null]);
    // The About page credits each Commons outline by its own file
    expect(allCredits().outlines.map((o) => o.key).sort()).toEqual(['anhembi', 'brands_hatch', 'jarama', 'le_mans', 'miami_ia', 'sanya', 'tempelhof']);
  });

  it('takes a Commons track line with the transforms of the groups round it, by id or by place', () => {
    const svg = '<?xml version="1.0"?><svg width="10" height="10"><g transform="translate(1,2)"><g><path id="a" d="M0 0 L1 1"/></g><g transform="scale(2)"><path d="M 2 2\n L 3 3" transform="rotate(90)"/></g></g><path id="c" d="M5 5"/></svg>';
    expect(trackOf(svg, 'a')).toEqual({ d: 'M0 0 L1 1', transform: 'translate(1,2)' });
    expect(trackOf(svg, 1)).toEqual({ d: 'M 2 2 L 3 3', transform: 'translate(1,2) scale(2) rotate(90)' });
    expect(trackOf(svg, 'c')).toEqual({ d: 'M5 5', transform: null });
    expect(trackOf(svg, 'nope')).toBeNull();
  });

  it('finds a round its circuit and its point', () => {
    expect(artOf({ circuitKey: 'losail' })?.city).toBe('Lusail');
    expect(artOf({ circuitKey: undefined })).toBeNull();
    expect(placeOf({ circuitKey: 'monaco', lat: null, long: null })).toEqual({ lat: CIRCUIT_ART.monaco.lat, long: CIRCUIT_ART.monaco.long });
    expect(placeOf({ circuitKey: 'monaco', lat: 1, long: 2 })).toEqual({ lat: 1, long: 2 });
    expect(placeOf({ circuitKey: 'nowhere', lat: null, long: null })).toBeNull();
  });
});
