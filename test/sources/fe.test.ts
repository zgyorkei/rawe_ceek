import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ShapeError } from '../../service/sync/http.mjs';
import type { Get } from '../../service/sync/http.mjs';
import {
  BASE,
  FIRST_SEASON,
  NAME,
  calendarUrl,
  parseCalendarPage,
  parseResultRows,
  parseSchedule,
  parseStandings,
  resultsWindowMinutes,
  seasonResultsUrl,
  sessionKindOf,
  siteSeason,
  source,
  standingsUrl,
  tabIdsOf,
} from '../../service/sync/sources/fe.mjs';
import type { Round, Session } from '../../src/lib/raceData';

// The Formula E source against recorded pages of fiaformulae.com (test/fixtures/fe, trimmed). The calendar and the
// race pages' schedule fixtures are season 13 pages recorded 2026-12-03 (the 2027 season: 21 rounds, Mexico City with
// its session times, the others with the date only). No season 13 race has run yet, so the results and standings
// fixtures are season 12 pages recorded the same day and served here under season 13 URLs (the London race, the Miami
// qualifying and free practice 1, the two standings tables); the empty season 13 pages (no tabs, no rows, no table)
// are recorded too. A fake getter maps each URL to its file; any other URL is a 404. No network.

const fixture = (name: string) => readFileSync(new URL(`../fixtures/fe/${name}`, import.meta.url), 'utf8');

const EN = `${BASE}/en`;
const CAL = calendarUrl;
const SEASON_URL = `${EN}/results-and-standings?season=13`;
const ROUND_3 = `${SEASON_URL}&round=3-miami`;
const ROUND_3_FP1 = `${ROUND_3}&session=free-practice-1`;
const ROUND_1_EMPTY = `${SEASON_URL}&round=1-mexico-city`;
const DRIVERS = `${EN}/results-and-standings?tab=drivers&season=13`;
const TEAMS = `${EN}/results-and-standings?tab=teams&season=13`;
const RACE_PAGES = ['mexicocity', 'austin', 'miami', 'sao-paulo', 'great-britain', 'madrid'];

const FILES: Record<string, string> = {
  [CAL]: 'calendar.html',
  [`${EN}/mexicocity`]: 'mexicocity.html',
  [`${EN}/austin`]: 'austin.html',
  [`${EN}/miami`]: 'miami.html',
  [`${EN}/sao-paulo`]: 'sao-paulo.html',
  [`${EN}/great-britain`]: 'great-britain.html',
  [`${EN}/madrid`]: 'madrid.html',
  [SEASON_URL]: 'results-race-london.html',
  [ROUND_3]: 'results-qualifying-miami.html',
  [ROUND_3_FP1]: 'results-practice-miami.html',
  [ROUND_1_EMPTY]: 'empty-round.html',
  [DRIVERS]: 'standings-drivers.html',
  [TEAMS]: 'standings-teams.html',
};

/** Seven months before the first round. */
const NOW = new Date('2026-12-03T14:00:00Z');

type Answer = { status: number; text: string };

/** A getter over the fixtures; `answers` replaces or adds URLs. */
function fake(answers: Record<string, Answer> = {}) {
  const calls: string[] = [];
  const get: Get = async (url) => {
    calls.push(url);
    const a = answers[url];
    if (a) return { ...a, url };
    const file = FILES[url];
    return file ? { status: 200, text: fixture(file), url } : { status: 404, text: '<html>404</html>', url };
  };
  return { deps: { get, now: () => NOW }, calls };
}

/** A fixture page as an answer, with `edit` applied to its text. */
const page = (file: string, edit: (text: string) => string = (t) => t): Answer => ({ status: 200, text: edit(fixture(file)) });

const sessionOf = (round: Round, id: string): Session => {
  const s = round.sessions.find((x) => x.id === id);
  if (!s) throw new Error(`no session ${id}`);
  return s;
};

/** A session of a round's own race, as another kind and id: the site's results page does not care what the calendar said. */
const asSession = (round: Round, id: string, kind: Session['kind']): Session => ({ ...sessionOf(round, `r${round.round}-race`), id, kind });

async function calendar2027() {
  const rounds = await source.calendar(2027, fake().deps);
  if (!rounds) throw new Error('no 2027 calendar');
  return rounds;
}

describe('Formula E calendar', () => {
  it('reads the calendar page, then each distinct race page once, one at a time', async () => {
    const { deps, calls } = fake();
    const rounds = (await source.calendar(2027, deps)) ?? [];
    expect(calls).toEqual([CAL, `${EN}/mexicocity`, `${EN}/austin`, `${EN}/miami`, `${EN}/sao-paulo`, `${EN}/great-britain`, `${EN}/madrid`]);
    expect(rounds).toHaveLength(21);
    expect(rounds.map((r) => r.round)).toEqual(Array.from({ length: 21 }, (_, i) => i + 1));
    expect(rounds.every((r) => r.status === 'scheduled' && r.lat === null && r.long === null)).toBe(true);
    expect(rounds.every((r) => r.source.name === NAME && r.source.fetchedAt === NOW.toISOString())).toBe(true);
  });

  it('puts every round on its circuit, from the city and not from the site\'s location name', async () => {
    const rounds = await calendar2027();
    expect(rounds.map((r) => [r.round, r.name, r.circuitKey])).toEqual([
      [1, 'Mexico City', 'rodriguez'],
      [2, 'Austin', 'americas'],
      [3, 'Miami', 'miami_ia'],
      [4, 'São Paulo', 'anhembi'],
      [5, 'Sanya', 'sanya'],
      [6, 'Jeddah', 'jeddah'],
      [7, 'Jeddah', 'jeddah'],
      [8, 'Monaco', 'monaco'],
      [9, 'Monaco', 'monaco'],
      [10, 'Berlin', 'tempelhof'],
      [11, 'Berlin', 'tempelhof'],
      [12, 'London', 'brands_hatch'],
      [13, 'London', 'brands_hatch'],
      [14, 'Zandvoort', 'zandvoort'],
      [15, 'Zandvoort', 'zandvoort'],
      [16, 'Madrid', 'jarama'],
      [17, 'Madrid', 'jarama'],
      [18, 'Shanghai', 'shanghai'],
      [19, 'Shanghai', 'shanghai'],
      [20, 'Tokyo', 'odaiba'],
      [21, 'Tokyo', 'odaiba'],
    ]);
    // the site calls Austin's venue "Americas" and Miami's "Miami IA": the printed circuit name is ours
    expect(rounds[1]).toMatchObject({ circuitName: 'Circuit of the Americas', city: 'Austin', countryCode: 'US', timeZone: 'America/Chicago' });
    expect(rounds[2]).toMatchObject({ circuitName: 'Miami International Autodrome', city: 'Miami', countryCode: 'US', timeZone: 'America/New_York' });
    expect(rounds[3]).toMatchObject({ city: 'Sao Paulo', countryCode: 'BR', timeZone: 'America/Sao_Paulo' });
    expect(rounds[19]).toMatchObject({ circuitName: 'Tokyo', countryCode: 'JP', timeZone: 'Asia/Tokyo' });
  });

  it("reads Mexico City's sessions as the circuit's local clock, in UTC-6 in January", async () => {
    const mexico = (await calendar2027())[0];
    expect(mexico).toMatchObject({
      circuitName: 'Autodromo Hermanos Rodriguez',
      countryCode: 'MX',
      timeZone: 'America/Mexico_City',
      startDate: '2027-01-15',
      endDate: '2027-01-16',
      source: { name: NAME, url: `${EN}/mexicocity`, fetchedAt: NOW.toISOString() },
    });
    expect(mexico.sessions.map((s) => [s.id, s.kind, s.name, s.startUtc, s.endUtc, s.localDate])).toEqual([
      ['r1-p1', 'practice', 'Practice 1', '2027-01-15T22:15:00Z', '2027-01-15T23:00:00Z', '2027-01-15'],
      ['r1-p2', 'practice', 'Practice 2', '2027-01-16T13:30:00Z', '2027-01-16T14:15:00Z', '2027-01-16'],
      ['r1-q', 'qualifying', 'Qualifying', '2027-01-16T16:00:00Z', '2027-01-16T17:10:00Z', '2027-01-16'],
      ['r1-race', 'race', 'E Prix', '2027-01-16T21:05:00Z', '2027-01-16T22:00:00Z', '2027-01-16'],
    ]);
    expect(mexico.sessions.every((s) => s.timeConfidence === 'confirmed' && s.resultsState === 'none' && s.status === 'upcoming')).toBe(true);
  });

  it('gives a round with a date only one race session at the local noon of its race day, to be confirmed', async () => {
    const [, austin, , saoPaulo, , jeddah] = await calendar2027();
    expect(austin.sessions).toEqual([
      {
        id: 'r2-race',
        kind: 'race',
        name: 'E-Prix',
        startUtc: '2027-02-06T18:00:00Z',
        endUtc: null,
        localDate: '2027-02-06',
        timeConfidence: 'tbc',
        status: 'upcoming',
        resultsState: 'none',
      },
    ]);
    expect(austin).toMatchObject({ startDate: '2027-02-06', endDate: '2027-02-06', source: { url: `${EN}/austin` } });
    expect(sessionOf(saoPaulo, 'r4-race')).toMatchObject({ startUtc: '2027-03-13T15:00:00Z', timeConfidence: 'tbc' });
    // Jeddah's race day is a Friday, and its zone is UTC+3
    expect(sessionOf(jeddah, 'r6-race')).toMatchObject({ startUtc: '2027-04-16T09:00:00Z', localDate: '2027-04-16', timeConfidence: 'tbc' });
  });

  it('reads a double header page once and gives each of its rounds its own session', async () => {
    const { deps, calls } = fake();
    const rounds = (await source.calendar(2027, deps)) ?? [];
    expect(calls.filter((u) => u === `${EN}/great-britain`)).toHaveLength(1);
    expect(calls.filter((u) => u === `${EN}/madrid`)).toHaveLength(1);
    const [london1, london2] = rounds.slice(11, 13);
    expect(london1.sessions.map((s) => [s.id, s.localDate])).toEqual([['r12-race', '2027-05-29']]);
    expect(london2.sessions.map((s) => [s.id, s.localDate])).toEqual([['r13-race', '2027-05-30']]);
    expect(london1.source.url).toBe(`${EN}/great-britain`);
    expect(london2.source.url).toBe(`${EN}/great-britain`);
    expect(sessionOf(london1, 'r12-race').startUtc).toBe('2027-05-29T11:00:00Z');
    expect(rounds[15].source.url).toBe(`${EN}/madrid`);
    expect(rounds[16].source.url).toBe(`${EN}/madrid`);
  });

  it('names the calendar page as the source of a round whose card links no race page', async () => {
    const sanya = (await calendar2027())[4];
    expect(sanya.source.url).toBe(CAL);
    expect(sanya.sessions.map((s) => s.id)).toEqual(['r5-race']);
  });

  it('leaves a round with its date only when its race page is gone', async () => {
    const { deps } = fake({ [`${EN}/mexicocity`]: { status: 404, text: '' } });
    const mexico = ((await source.calendar(2027, deps)) ?? [])[0];
    expect(mexico.source.url).toBe(CAL);
    expect(mexico.sessions.map((s) => [s.id, s.timeConfidence, s.startUtc])).toEqual([['r1-race', 'tbc', '2027-01-16T18:00:00Z']]);
  });

  it('answers null for a season before the first one read, without a request', async () => {
    const { deps, calls } = fake();
    expect(await source.calendar(2026, deps)).toBeNull();
    expect(await source.calendar(2025, deps)).toBeNull();
    expect(calls).toEqual([]);
    expect(FIRST_SEASON).toBe(2027);
    expect(siteSeason(2027)).toBe(13);
  });

  it('answers null when the site shows another season than the one asked for', async () => {
    const other = page('calendar.html', (t) => t.replace('"name":"2027 Season calendar"', '"name":"2028 Season calendar"'));
    expect(await source.calendar(2027, fake({ [CAL]: other }).deps)).toBeNull();
  });

  it('never asks for the site\'s /api/', async () => {
    const all = fake();
    await source.calendar(2027, all.deps);
    const rounds = (await source.calendar(2027, all.deps)) ?? [];
    await source.results(2027, rounds[2], asSession(rounds[2], 'r3-q', 'qualifying'), all.deps);
    await source.standings(2027, all.deps);
    expect(all.calls.length).toBeGreaterThan(10);
    expect(all.calls.some((u) => u.includes('/api/'))).toBe(false);
    expect(all.calls.every((u) => u.startsWith(`${BASE}/en/`))).toBe(true);
  });
});

describe('Formula E calendar, shapes it does not know', () => {
  it('throws a ShapeError for a city that is not in the circuit map', async () => {
    const unknown = page('calendar.html', (t) => t.replace(/Tokyo/g, 'Nowhere'));
    await expect(source.calendar(2027, fake({ [CAL]: unknown }).deps)).rejects.toBeInstanceOf(ShapeError);
    await expect(source.calendar(2027, fake({ [CAL]: unknown }).deps)).rejects.toThrow(/Nowhere/);
  });

  it("throws a ShapeError when a session's weekday does not match its date", async () => {
    const wrong = page('mexicocity.html', (t) => t.replace('Fri 15 Jan', 'Thu 15 Jan'));
    await expect(source.calendar(2027, fake({ [`${EN}/mexicocity`]: wrong }).deps)).rejects.toBeInstanceOf(ShapeError);
  });

  it('throws a ShapeError when the calendar page has no calendar-schema script, or it is not JSON', async () => {
    const bare = page('calendar.html', (t) => t.replace('id="calendar-schema"', 'id="other"'));
    await expect(source.calendar(2027, fake({ [CAL]: bare }).deps)).rejects.toBeInstanceOf(ShapeError);
    const broken = page('calendar.html', (t) => t.replace('{"@context"', '{oops'));
    await expect(source.calendar(2027, fake({ [CAL]: broken }).deps)).rejects.toBeInstanceOf(ShapeError);
  });

  it('throws a ShapeError when a schedule card heading is not "Round N"', async () => {
    const odd = page('mexicocity.html', (t) => t.replace('<h3>Round 1</h3>', '<h3>Stage 1</h3>'));
    await expect(source.calendar(2027, fake({ [`${EN}/mexicocity`]: odd }).deps)).rejects.toBeInstanceOf(ShapeError);
  });

  it('throws a ShapeError when a session is none of practice, qualifying or race', async () => {
    const odd = page('mexicocity.html', (t) => t.replace('<th scope="row">Qualifying</th>', '<th scope="row">Shakedown</th>'));
    await expect(source.calendar(2027, fake({ [`${EN}/mexicocity`]: odd }).deps)).rejects.toThrow(/Shakedown/);
  });

  it('throws a ShapeError when no linked race page has a schedule section', async () => {
    const answers: Record<string, Answer> = {};
    for (const slug of RACE_PAGES) answers[`${EN}/${slug}`] = page(`${slug}.html`, (t) => t.replace('data-testid="schedule"', 'data-testid="other"'));
    await expect(source.calendar(2027, fake(answers).deps)).rejects.toBeInstanceOf(ShapeError);
  });

  it('throws on a server error, but a missing race page only costs its times', async () => {
    await expect(source.calendar(2027, fake({ [CAL]: { status: 502, text: '' } }).deps)).rejects.toThrow(/HTTP 502/);
    await expect(source.calendar(2027, fake({ [`${EN}/austin`]: { status: 503, text: '' } }).deps)).rejects.toThrow(/HTTP 503/);
  });

  it('answers null while the calendar page is missing', async () => {
    expect(await source.calendar(2027, fake({ [CAL]: { status: 404, text: '' } }).deps)).toBeNull();
  });
});

describe('Formula E results', () => {
  it("reads the race from the results page's default view when that shows the round, in one request", async () => {
    const { deps, calls } = fake();
    const rounds = await calendar2027();
    const madrid = rounds[16]; // round 17: the recorded default view is round 17's race
    const doc = await source.results(2027, madrid, sessionOf(madrid, 'r17-race'), deps);
    expect(calls).toEqual([SEASON_URL]);
    expect(doc).toMatchObject({ state: 'provisional', fetchedAt: NOW.toISOString(), source: { name: NAME, url: SEASON_URL } });
    expect(doc?.rows).toHaveLength(8);
    expect(doc?.rows[0]).toEqual({ position: 1, driverCode: 'BAR', driverName: 'Taylor Barnard', team: 'DS PENSKE', timeOrGap: '42:19.363', points: 25 });
    expect(doc?.rows[1]).toMatchObject({ position: 2, driverCode: 'DEV', driverName: 'Nyck De Vries', team: 'MAHINDRA RACING', timeOrGap: '+0.614', points: 21 });
    expect(doc?.rows[4]).toMatchObject({ position: 17, driverName: 'Zane Maloney', timeOrGap: '+1:03.794' });
    expect(doc?.rows[5]).toMatchObject({ position: 18, driverName: 'Jake Dennis', timeOrGap: '1 Lap' });
  });

  it('stores a car that was not classified with no position and "NC", not its time', async () => {
    const madrid = (await calendar2027())[16];
    const doc = await source.results(2027, madrid, sessionOf(madrid, 'r17-race'), fake().deps);
    const unclassified = (doc?.rows ?? []).filter((r) => r.position === null);
    expect(unclassified.map((r) => [r.driverCode, r.driverName, r.timeOrGap, r.points])).toEqual([
      ['ERI', 'Joel Eriksson', 'NC', 0],
      ['DIG', 'Lucas Di Grassi', 'NC', 0],
    ]);
  });

  it("follows the round's tile when the default view shows another round, then reads the qualifying best laps", async () => {
    const { deps, calls } = fake();
    const miami = (await calendar2027())[2];
    const doc = await source.results(2027, miami, asSession(miami, 'r3-q', 'qualifying'), deps);
    expect(calls).toEqual([SEASON_URL, ROUND_3]);
    expect(doc?.source?.url).toBe(ROUND_3);
    expect(doc?.rows).toHaveLength(5);
    expect(doc?.rows[0]).toEqual({ position: 1, driverCode: 'MUE', driverName: 'Nico Müller', team: 'PORSCHE FORMULA E TEAM', timeOrGap: '55.455' });
    expect(doc?.rows[1]).toMatchObject({ position: 2, driverName: 'Felipe Drugovich', timeOrGap: '55.584' });
  });

  it("follows the session's tab when the round's page opens on another one", async () => {
    const { deps, calls } = fake();
    const miami = (await calendar2027())[2];
    const doc = await source.results(2027, miami, asSession(miami, 'r3-p1', 'practice'), deps);
    expect(calls).toEqual([SEASON_URL, ROUND_3, ROUND_3_FP1]);
    expect(doc?.source?.url).toBe(ROUND_3_FP1);
    expect(doc?.rows[0]).toMatchObject({ position: 1, driverCode: 'TIC', driverName: 'Dan Ticktum', team: 'CUPRA KIRO', timeOrGap: '55.503' });
    expect(doc?.rows[1]).toMatchObject({ driverName: 'Taylor Barnard', timeOrGap: '55.596' });
  });

  it('answers null when the tab of the session is not served', async () => {
    const { deps, calls } = fake();
    const miami = (await calendar2027())[2];
    // the Miami page links a race tab, but the fake serves no page behind it (a 404)
    expect(await source.results(2027, miami, sessionOf(miami, 'r3-race'), deps)).toBeNull();
    expect(calls).toEqual([SEASON_URL, ROUND_3, `${ROUND_3}&session=race`]);
  });

  it('answers null for a season with no race run: no tabs, no rows', async () => {
    const empty = page('empty-results.html');
    const { deps, calls } = fake({ [SEASON_URL]: empty });
    const mexico = (await calendar2027())[0];
    expect(await source.results(2027, mexico, sessionOf(mexico, 'r1-race'), deps)).toBeNull();
    expect(calls).toEqual([SEASON_URL, ROUND_1_EMPTY]);
  });

  it('answers null for a season before the first one read, without a request', async () => {
    const { deps, calls } = fake();
    const mexico = (await calendar2027())[0];
    const before = calls.length;
    expect(await source.results(2026, mexico, sessionOf(mexico, 'r1-race'), deps)).toBeNull();
    expect(calls.length).toBe(before);
  });

  it('answers null when the results page is missing, and throws on a server error', async () => {
    const mexico = (await calendar2027())[0];
    const gone = fake({ [SEASON_URL]: { status: 404, text: '' } });
    expect(await source.results(2027, mexico, sessionOf(mexico, 'r1-race'), gone.deps)).toBeNull();
    const down = fake({ [SEASON_URL]: { status: 500, text: '' } });
    await expect(source.results(2027, mexico, sessionOf(mexico, 'r1-race'), down.deps)).rejects.toThrow(/HTTP 500/);
  });

  it("throws a ShapeError when the round's page shows another round than its tile promised", async () => {
    const wrong = page('results-race-london.html');
    const miami = (await calendar2027())[2];
    const { deps } = fake({ [ROUND_3]: wrong });
    await expect(source.results(2027, miami, asSession(miami, 'r3-q', 'qualifying'), deps)).rejects.toBeInstanceOf(ShapeError);
  });

  it('keeps a car with an empty name cell as "Unknown driver": the calendar, the other rows and one warning (RW.SYNC.F2-RESULT-NO-NAME)', async () => {
    const blank = (t: string) => {
      const at = t.indexOf('Taylor Barnard');
      const start = t.lastIndexOf('<th', at);
      const end = t.indexOf('</th>', at);
      expect(start).toBeGreaterThan(0);
      return `${t.slice(0, start)}<th scope="row"></th>${t.slice(end + '</th>'.length)}`;
    };
    const warnings: string[] = [];
    const deps = { ...fake({ [SEASON_URL]: page('results-race-london.html', blank) }).deps, warn: (m: string) => warnings.push(m) };
    const rounds = (await source.calendar(2027, deps)) ?? [];
    expect(rounds).toHaveLength(21);
    const madrid = rounds[16];
    const doc = await source.results(2027, madrid, sessionOf(madrid, 'r17-race'), deps);
    expect(doc?.rows).toHaveLength(8);
    expect(doc?.rows[0]).toEqual({ position: 1, driverName: 'Unknown driver', team: 'DS PENSKE', timeOrGap: '42:19.363', points: 25 });
    expect(doc?.rows[1]).toMatchObject({ position: 2, driverName: 'Nyck De Vries' });
    expect(warnings).toEqual(['round 17, session r17-race, result row 1 has no driver name: kept as "Unknown driver"']);
  });

  it('throws a ShapeError for a result row that is too short', () => {
    const full = fixture('results-race-london.html');
    const tail = '<td>6</td><td>42:19.363</td><td>25</td><td>25</td></tr>';
    expect(full).toContain(tail);
    const short = full.replace(tail, '<td>6</td></tr>');
    expect(() => parseResultRows(short)).toThrow(ShapeError);
    expect(() => parseResultRows(short)).toThrow(/cells/);
  });
});

describe('Formula E standings', () => {
  it('reads both standings pages', async () => {
    const { deps, calls } = fake();
    const { drivers, teams } = await source.standings(2027, deps);
    expect(calls).toEqual([DRIVERS, TEAMS]);
    expect(drivers).toMatchObject({ kind: 'drivers', afterRound: 17 });
    expect(drivers?.rows).toHaveLength(5);
    expect(drivers?.rows.slice(0, 4).map((r) => [r.position, r.name, r.team, r.points])).toEqual([
      [1, 'Pascal Wehrlein', 'PORSCHE FORMULA E TEAM', 169],
      [2, 'Jake Dennis', 'ANDRETTI FORMULA E', 164],
      [3, 'Mitch Evans', 'JAGUAR TCS RACING', 160],
      [4, 'Oliver Rowland', 'NISSAN FORMULA E TEAM', 137],
    ]);
    expect(drivers?.rows[4].position).toBe(5);
    expect(teams).toMatchObject({ kind: 'teams', afterRound: 17 });
    expect(teams?.rows).toHaveLength(5);
    // a team row has no team of its own
    expect(teams?.rows[0]).toEqual({ position: 1, name: 'JAGUAR TCS RACING', points: 288 });
    expect(teams?.rows[1]).toEqual({ position: 2, name: 'PORSCHE FORMULA E TEAM', points: 271 });
    expect(teams?.rows[2]).toEqual({ position: 3, name: 'MAHINDRA RACING', points: 252 });
    expect(teams?.rows[3]).toEqual({ position: 4, name: 'ANDRETTI FORMULA E', points: 229 });
  });

  // RW.SYNC.NO-NAME-PARSERS: a standings row with no name is kept while it has points, else left out; the table is still written
  /** The row of `who` (the text of its name link) with its name cell and/or its points cell emptied. */
  function blanked(html: string, who: string, cut: { name?: boolean; points?: boolean }): string {
    const at = html.indexOf(`>${who}</a>`);
    expect(at).toBeGreaterThan(0);
    let out = html;
    // the points cell comes after the name cell: cut it first, so `at` still points into the name cell
    if (cut.points) {
      const rowEnd = out.indexOf('</tr>', at);
      const cell = out.lastIndexOf('<td>', rowEnd);
      out = `${out.slice(0, cell)}<td></td>${out.slice(rowEnd)}`;
    }
    if (cut.name) {
      const start = out.lastIndexOf('<td', at);
      out = `${out.slice(0, start)}<td></td>${out.slice(out.indexOf('</td>', at) + '</td>'.length)}`;
    }
    return out;
  }

  it('keeps a driver with no name as "Unknown driver" while he has points, else leaves him out: the table and the warnings', () => {
    const html = fixture('standings-drivers.html');
    const base = parseStandings(html, 'drivers')!;
    const edited = blanked(blanked(html, 'Jake Dennis', { name: true }), 'Mitch Evans', { name: true, points: true });
    const warnings: string[] = [];
    const doc = parseStandings(edited, 'drivers', (m) => warnings.push(m));
    expect(doc?.afterRound).toBe(base.afterRound);
    expect(doc?.rows).toHaveLength(base.rows.length - 1);
    expect(doc?.rows[0]).toEqual(base.rows[0]);
    expect(doc?.rows[1]).toEqual({ position: 2, name: 'Unknown driver', team: 'ANDRETTI FORMULA E', points: 164 });
    expect(doc?.rows[2]).toEqual(base.rows[3]);
    expect(warnings).toEqual([
      'drivers standings row 2 has no driver name: kept as "Unknown driver"',
      'drivers standings row 3 has no driver name or points: left out',
    ]);
  });

  it('keeps a team with no name as "Unknown team" while it has points', async () => {
    const html = fixture('standings-teams.html');
    const base = parseStandings(html, 'teams')!;
    const warnings: string[] = [];
    const deps = { ...fake({ [TEAMS]: { status: 200, text: blanked(html, 'JAGUAR TCS RACING', { name: true }) } }).deps, warn: (m: string) => warnings.push(m) };
    const { teams } = await source.standings(2027, deps);
    expect(teams?.rows[0]).toEqual({ position: 1, name: 'Unknown team', points: 288 });
    expect(teams?.rows.slice(1)).toEqual(base.rows.slice(1));
    expect(warnings).toEqual(['teams standings row 1 has no team name: kept as "Unknown team"']);
  });

  it('answers null when every row has no name and no points, and throws a ShapeError for a named row with no points', () => {
    const html = fixture('standings-drivers.html');
    const base = parseStandings(html, 'drivers')!;
    const warnings: string[] = [];
    const bare = base.rows.reduce((h, r) => blanked(h, r.name, { name: true, points: true }), html);
    expect(parseStandings(bare, 'drivers', (m) => warnings.push(m))).toBeNull();
    expect(warnings).toHaveLength(base.rows.length);
    expect(() => parseStandings(blanked(html, 'Jake Dennis', { points: true }), 'drivers')).toThrow(ShapeError);
  });

  it('answers nulls for the season before a race has run: the pages have no table', async () => {
    const { deps } = fake({ [DRIVERS]: page('empty-drivers.html'), [TEAMS]: page('empty-teams.html') });
    expect(await source.standings(2027, deps)).toEqual({ drivers: null, teams: null });
    expect(parseStandings(fixture('empty-drivers.html'), 'drivers')).toBeNull();
  });

  it('answers nulls for a season before the first one read, without a request', async () => {
    const { deps, calls } = fake();
    expect(await source.standings(2026, deps)).toEqual({ drivers: null, teams: null });
    expect(calls).toEqual([]);
  });

  it('answers a null for a missing page, and throws a ShapeError when the header has no round column', async () => {
    const { deps } = fake({ [TEAMS]: { status: 404, text: '' } });
    const { drivers, teams } = await source.standings(2027, deps);
    expect(drivers).not.toBeNull();
    expect(teams).toBeNull();
    const headless = fixture('standings-drivers.html').replace(/RD\d+/g, 'XX');
    expect(() => parseStandings(headless, 'drivers')).toThrow(ShapeError);
  });
});

describe('the pure helpers', () => {
  it('builds the addresses of the pages from the key year', () => {
    expect(seasonResultsUrl(2027)).toBe(SEASON_URL);
    expect(standingsUrl('drivers', 2027)).toBe(DRIVERS);
    expect(standingsUrl('teams', 2027)).toBe(TEAMS);
  });

  it('makes a slug and a kind from a session name', () => {
    expect(sessionKindOf('Practice 2', 0)).toEqual({ kind: 'practice', slug: 'p2' });
    expect(sessionKindOf('Free Practice', 0)).toEqual({ kind: 'practice', slug: 'p1' });
    expect(sessionKindOf('Qualifying', 2)).toEqual({ kind: 'qualifying', slug: 'q' });
    expect(sessionKindOf('E Prix', 2)).toEqual({ kind: 'race', slug: 'race' });
    expect(sessionKindOf('Race', 2)).toEqual({ kind: 'race', slug: 'race' });
    expect(() => sessionKindOf('Shakedown', 0)).toThrow(ShapeError);
  });

  it('names the result tabs the site may use for a session', async () => {
    const mexico = (await calendar2027())[0];
    expect(tabIdsOf(sessionOf(mexico, 'r1-race'))).toEqual(['session-race']);
    expect(tabIdsOf(sessionOf(mexico, 'r1-q'))).toEqual(['session-qualifying']);
    expect(tabIdsOf(sessionOf(mexico, 'r1-p1'))).toEqual(['session-free-practice-1', 'session-free-practice']);
    expect(tabIdsOf(sessionOf(mexico, 'r1-p2'))).toEqual(['session-free-practice-2']);
  });

  it('reads the schedule section by round number, and the calendar page by its cards', () => {
    const schedule = parseSchedule(fixture('great-britain.html'));
    expect([...(schedule?.keys() ?? [])]).toEqual([12, 13]);
    expect(schedule?.get(12)).toEqual({ day: '2027-05-29', rows: [] });
    expect(parseSchedule(fixture('calendar.html'))).toBeNull();
    const cal = parseCalendarPage(fixture('calendar.html'));
    expect(cal.season).toBe(2027);
    expect(cal.events).toHaveLength(21);
    expect(cal.events[0]).toMatchObject({ round: 1, name: 'R01 Mexico City E-Prix', city: 'Mexico City', startDate: '2027-01-15', endDate: '2027-01-16' });
    expect(cal.links.get(1)).toEqual([`${EN}/mexicocity`]);
    expect(cal.links.get(12)).toEqual([`${EN}/great-britain`]);
    expect(cal.links.get(5)).toEqual([]);
  });

  it('polls results 30 minutes after every session, practice too', async () => {
    const mexico = (await calendar2027())[0];
    expect(mexico.sessions.map((s) => resultsWindowMinutes(s))).toEqual([30, 30, 30, 30]);
    expect(source.resultsWindowMinutes).toBe(resultsWindowMinutes);
    expect(source.series).toBe('fe');
  });
});
