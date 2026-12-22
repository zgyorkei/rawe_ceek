import { describe, expect, it } from 'vitest';
import service, {
  DAILY_AT,
  FIREBASE_KEY_FILE_VARIABLE,
  RESULTS_EVERY_MS,
  SOURCES,
  TRAY_FETCH_NOW,
  TRAY_LAST,
  TRAY_TITLE,
  TRAY_UNDER_WAY,
  fetchNowMessage,
  lastFetchLine,
  localTime,
  syncRoutes,
  syncRunner,
  trayFetchNow,
} from '../service/rawe-ceek-daily.mjs';
import type { TrayEntry, TrayMenu } from '../service/rawe-ceek-daily.mjs';
import { GEMINI_KEY_VARIABLE } from '../service/sync/ai.mjs';
import { memoryStore } from '../service/sync/firestore.mjs';
import type { DocStore } from '../service/sync/firestore.mjs';
import type { Source } from '../service/sync/source.mjs';
import { paths } from '../service/sync/sync.mjs';
import type { Round } from '../src/lib/raceData';

// The sync as the service runs it, over a store in memory and a fake source: the run lock, the status the page reads
// and the routes. No network, no key file, no kit: the runner is driven directly.

const NOW = new Date('2026-11-27T16:30:00Z');

const qatar: Round = {
  round: 22,
  name: 'Qatar Grand Prix',
  circuitName: 'Lusail International Circuit',
  city: 'Lusail',
  country: 'Qatar',
  countryCode: 'QA',
  timeZone: 'Asia/Qatar',
  circuitKey: 'losail',
  lat: null,
  long: null,
  startDate: '2026-11-27',
  endDate: '2026-11-29',
  status: 'scheduled',
  source: { name: 'fake', url: 'https://example.test/', fetchedAt: '' },
  sessions: [
    { id: 'r22-race', kind: 'race', name: 'Race', startUtc: '2026-11-29T16:00:00Z', endUtc: null, localDate: '2026-11-29', timeConfidence: 'confirmed', status: 'upcoming', resultsState: 'none' },
  ],
};

/** A source whose calendar waits for `release()` while `held`, so a test can look at the runner mid-run. */
function heldSource() {
  let release = () => {};
  let held = false;
  let active = 0;
  let maxActive = 0;
  const calls: number[] = [];
  const source: Source = {
    series: 'f1',
    name: 'fake f1',
    async calendar(season) {
      calls.push(season);
      active += 1;
      maxActive = Math.max(maxActive, active);
      if (held) await new Promise<void>((r) => (release = r));
      active -= 1;
      return season === 2026 ? [structuredClone(qatar)] : null;
    },
    results: async () => null,
    standings: async () => ({ drivers: null, teams: null }),
    resultsWindowMinutes: () => 180,
  };
  return {
    source,
    calls,
    hold: () => (held = true),
    release: () => {
      held = false;
      release();
    },
    maxActive: () => maxActive,
  };
}

const noNetwork = async (): Promise<never> => {
  throw new Error('no network in the unit tests');
};

function runner(o: { store?: () => DocStore | null; env?: NodeJS.ProcessEnv; source?: Source; onChange?: () => void } = {}) {
  const store = memoryStore();
  const src = heldSource();
  const r = syncRunner({
    store: o.store ?? (() => store),
    get: noNetwork,
    now: () => NOW,
    repair: () => null,
    sources: [o.source ?? src.source],
    env: o.env ?? {},
    ...(o.onChange ? { onChange: o.onChange } : {}),
  });
  return { r, store, src };
}

/** Calls the routes as the kit's server would, and gives the answer or `next`. */
function call(routes: ReturnType<typeof syncRoutes>, method: string, url: string) {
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

const tick = () => new Promise((r) => setTimeout(r, 0));
const signal = () => new AbortController().signal;

describe('syncRunner', () => {
  it('runs the daily sync into the store and records it', async () => {
    const { r, store } = runner();
    const record = await r.daily(signal());
    expect(record).toMatchObject({ kind: 'calendar', trigger: 'schedule', ok: true, errors: [] });
    expect(record!.written).toBeGreaterThan(0);
    expect(store.docs.has(paths.season('f1', 2026))).toBe(true);
    expect(store.docs.has(paths.meta())).toBe(true);
    const status = r.status();
    expect(status.running).toBeNull();
    expect(status.last).toEqual(record);
    expect(status.lastCalendar).toEqual(record);
  });

  it("records a source's warnings apart from its errors, and still writes (RW.SYNC.F2-RESULT-NO-NAME)", async () => {
    const src = heldSource();
    const calendar = src.source.calendar;
    src.source.calendar = async (season, deps) => {
      if (season === 2026) deps.warn?.('round 22, session r22-race, row 4 has no driver name, position or car number: left out');
      return calendar(season, deps);
    };
    const { r, store } = runner({ source: src.source });
    const record = await r.daily(signal());
    expect(record).toMatchObject({ ok: true, errors: [] });
    expect(record!.warnings).toEqual([
      { series: 'f1', at: NOW.toISOString(), what: 'calendar 2026', message: 'round 22, session r22-race, row 4 has no driver name, position or car number: left out' },
    ]);
    expect(store.docs.has(paths.season('f1', 2026))).toBe(true);
  });

  it('lists a warning once per run when the calendar and the standings steps both say it (RW.SYNC.NO-NAME-PARSERS)', async () => {
    const src = heldSource();
    const calendar = src.source.calendar;
    const row = 'round 22, session r22-race, row 4 has no driver name: kept as "Unknown driver"';
    const standing = 'drivers standings row 2 has no driver name: kept as "Unknown driver"';
    src.source.calendar = async (season, deps) => {
      if (season === 2026) deps.warn?.(row);
      return calendar(season, deps);
    };
    src.source.standings = (_season, deps) => {
      deps.warn?.(row);
      deps.warn?.(standing);
      return Promise.resolve({ drivers: null, teams: null });
    };
    const { r } = runner({ source: src.source });
    const record = await r.daily(signal());
    expect(record).toMatchObject({ ok: true, errors: [] });
    expect(record!.warnings.map((w) => [w.what, w.message])).toEqual([
      ['calendar 2026', row],
      ['standings 2026', standing],
    ]);
  });

  it('says what to set when no key file is set, and writes nothing', async () => {
    const { r, store } = runner({ store: () => null });
    const record = await r.daily(signal());
    expect(record!.ok).toBe(false);
    expect(record!.written).toBe(0);
    expect(record!.errors).toEqual([{ series: null, at: NOW.toISOString(), what: 'setup', message: `${FIREBASE_KEY_FILE_VARIABLE} is not set on this PC: nothing is written` }]);
    expect(store.writes).toEqual([]);
  });

  it('asks for the store again at each run, so a key file set later is taken', async () => {
    const store = memoryStore();
    let ready = false;
    const { r } = runner({ store: () => (ready ? store : null) });
    expect((await r.daily(signal()))!.ok).toBe(false);
    ready = true;
    expect((await r.daily(signal()))!.ok).toBe(true);
    expect(store.docs.has(paths.meta())).toBe(true);
  });

  it('records a failed run as the run\'s own error, with paths taken out of the message', async () => {
    const failing: DocStore = {
      get: async () => {
        throw new Error('the key file could not be read: C:\\Users\\someone\\keys\\rawe.json');
      },
      set: async () => {},
    };
    const { r } = runner({ store: () => failing });
    const record = await r.daily(signal());
    expect(record!.ok).toBe(false);
    const own = record!.errors.find((e) => e.series === null)!;
    expect(own.what).toBe('daily run');
    expect(own.message).toContain('<path>');
    expect(own.message).not.toContain('someone');
  });

  it('runs one run at a time: a results run is skipped and fetch now refused while one is under way', async () => {
    const { r, src } = runner();
    src.hold();
    const daily = r.daily(signal());
    await tick();
    expect(r.status().running).toMatchObject({ kind: 'calendar', trigger: 'schedule' });
    expect(await r.results(signal())).toBeNull();
    expect(r.fetchNow(signal())).toBe(false);
    src.release();
    expect((await daily)!.ok).toBe(true);
    expect(r.status().running).toBeNull();
    const now = r.fetchNow(signal());
    expect(now).not.toBe(false);
    expect(await now).toMatchObject({ kind: 'calendar', trigger: 'fetch-now', ok: true });
  });

  it('makes a daily run wait for the run under way, never two at once', async () => {
    const { r, src } = runner();
    src.hold();
    const first = r.fetchNow(signal()) as Promise<unknown>;
    await tick();
    const second = r.daily(signal());
    await tick();
    src.release();
    await Promise.all([first, second]);
    expect(src.maxActive()).toBe(1);
    expect(src.calls).toEqual([2026, 2027, 2026, 2027]);
    expect(r.status().lastCalendar?.trigger).toBe('schedule');
  });

  it('does not count a results run that found nothing to do', async () => {
    const { r } = runner();
    await r.daily(signal());
    const before = r.status().last;
    expect(await r.results(signal())).toBeNull();
    expect(r.status().last).toBe(before);
  });

  it('gives an aborted run up without recording it', async () => {
    const { r } = runner();
    const c = new AbortController();
    c.abort();
    await expect(r.daily(c.signal)).rejects.toThrow();
    expect(r.status().last).toBeNull();
  });
});

// RW.CAL-SYNC.GOOGLE-API: the Google Calendar write follows each calendar run, and never fails it.
describe('after a calendar run', () => {
  it('calls afterCalendar with the record of a daily run and of fetch now, not of a results run', async () => {
    const store = memoryStore();
    const seen: string[] = [];
    const r = syncRunner({
      store: () => store, get: noNetwork, now: () => NOW, repair: () => null, sources: [heldSource().source], env: {},
      afterCalendar: (record) => seen.push(`${record.kind} ${record.trigger}`),
    });
    await r.daily(signal());
    await r.results(signal());
    await r.fetchNow(signal());
    expect(seen).toEqual(['calendar schedule', 'calendar fetch-now']);
  });

  it('keeps the run ok when the write after it throws, and logs it', async () => {
    const warned: string[] = [];
    const r = syncRunner({
      store: () => memoryStore(), get: noNetwork, now: () => NOW, repair: () => null, sources: [heldSource().source], env: {},
      log: { info() {}, warn: (m) => warned.push(m) },
      afterCalendar: () => {
        throw new Error('no Google today');
      },
    });
    expect((await r.daily(signal()))!.ok).toBe(true);
    expect(warned).toEqual(['the write after the calendar run failed: no Google today']);
  });
});

describe('the status', () => {
  it('says whether the keys are set, never what they are or where', async () => {
    const keyFile = 'C:\\Users\\someone\\keys\\rawe-ceek-service.json';
    const fakeKey = 'fake-gemini-key-for-tests';
    const { r } = runner({ env: { [FIREBASE_KEY_FILE_VARIABLE]: keyFile, [GEMINI_KEY_VARIABLE]: fakeKey } });
    await r.daily(signal());
    const status = r.status();
    expect(status.keySet).toBe(true);
    expect(status.aiRepair).toBe(true);
    const text = JSON.stringify(status);
    expect(text).not.toContain('someone');
    expect(text).not.toContain('rawe-ceek-service.json');
    expect(text).not.toContain(fakeKey);
    expect(runner().r.status()).toMatchObject({ keySet: false, aiRepair: false });
  });

  it('gives the schedule and the series', () => {
    expect(runner().r.status()).toMatchObject({ schedule: { dailyAt: DAILY_AT, resultsEveryMinutes: RESULTS_EVERY_MS / 60_000 }, series: ['f1'] });
    expect(DAILY_AT).toBe('04:00');
    expect(RESULTS_EVERY_MS).toBe(5 * 60_000);
    expect(SOURCES.map((s) => s.series)).toEqual(['f1', 'f2', 'f3', 'f1academy', 'wec', 'fe']);
  });
});

describe('syncRoutes', () => {
  it('answers GET /status and GET /last', async () => {
    const { r } = runner();
    const routes = syncRoutes(r, signal());
    expect(await call(routes, 'GET', '/last')).toEqual({ status: 200, body: null, next: false });
    await r.daily(signal());
    const status = await call(routes, 'GET', '/status?x=1');
    expect(status.status).toBe(200);
    expect(status.body).toMatchObject({ running: null, keySet: false, series: ['f1'] });
    expect(await call(routes, 'GET', '/last')).toEqual({ status: 200, body: { at: NOW.toISOString(), ok: true }, next: false });
  });

  it('starts a run on POST /fetch-now (202), and answers 409 while one is under way', async () => {
    const { r, src } = runner();
    const routes = syncRoutes(r, signal());
    src.hold();
    expect(await call(routes, 'POST', '/fetch-now')).toEqual({ status: 202, body: { started: true }, next: false });
    await tick();
    const busy = await call(routes, 'POST', '/fetch-now');
    expect(busy.status).toBe(409);
    expect(busy.body).toMatchObject({ started: false, running: { kind: 'calendar', trigger: 'fetch-now' } });
    src.release();
  });

  it('passes on what is not its own', async () => {
    const routes = syncRoutes(runner().r, signal());
    expect((await call(routes, 'GET', '/fetch-now')).next).toBe(true);
    expect((await call(routes, 'DELETE', '/status')).next).toBe(true);
    expect((await call(routes, 'GET', '/other')).next).toBe(true);
  });
});

// RW.TRAY.FETCH-NOW: Fetch now on the app's tray menu (desktop-kit's ctx.tray), over a tray that records what it is given.
function fakeTray() {
  const t = {
    entries: [] as TrayEntry[],
    balloons: [] as Array<[string, string]>,
    statuses: [] as Array<string | undefined>,
    clickHandler: null as ((id: string) => void) | null,
  };
  const tray: TrayMenu = {
    setEntries: (e) => { t.entries = e; },
    onClick: (cb) => { t.clickHandler = cb; },
    notify: (title, text) => { t.balloons.push([title, text]); },
    setStatus: (text) => { t.statuses.push(text); },
  };
  return { t, tray, click: (id: string) => t.clickHandler!(id) };
}
/** Waits until a condition holds (the runner's work is a few promise turns). */
async function until(ok: () => boolean) {
  for (let i = 0; i < 200 && !ok(); i += 1) await tick();
  expect(ok()).toBe(true);
}

describe("the tray's Fetch now", () => {
  it('shows Fetch now and the last fetch, greyed, at the start', () => {
    const { r } = runner();
    const { t, tray } = fakeTray();
    trayFetchNow(tray, r, signal());
    expect(t.entries).toEqual([
      { id: TRAY_FETCH_NOW, text: 'Fetch now' },
      { id: TRAY_LAST, text: 'Last fetch: none yet', disabled: true },
    ]);
    expect(t.statuses.at(-1)).toBeUndefined();
    expect(t.clickHandler).not.toBeNull();
  });

  it("starts the This PC page's run, greys itself while it runs, and says how it ended in a balloon", async () => {
    let menu = { refresh() {} };
    const { r, src, store } = runner({ onChange: () => menu.refresh() });
    const { t, tray, click } = fakeTray();
    menu = trayFetchNow(tray, r, signal());
    src.hold();
    click(TRAY_FETCH_NOW);
    await until(() => r.status().running !== null);
    expect(r.status().running).toMatchObject({ kind: 'calendar', trigger: 'fetch-now' });
    expect(t.entries[0]).toEqual({ id: TRAY_FETCH_NOW, text: 'Fetching (calendar)...', disabled: true });
    expect(t.statuses.at(-1)).toBe('fetching (calendar)');
    // a second press while it runs: the page's own words, and no second run
    click(TRAY_FETCH_NOW);
    expect(t.balloons).toEqual([[TRAY_TITLE, TRAY_UNDER_WAY]]);
    src.release();
    await until(() => t.balloons.length === 2);
    const last = r.status().last!;
    expect(last).toMatchObject({ kind: 'calendar', trigger: 'fetch-now', ok: true });
    expect(last.written).toBeGreaterThan(0);
    expect(store.docs.has(paths.meta())).toBe(true);
    expect(t.balloons[1]).toEqual([TRAY_TITLE, `Fetch now: ${last.written} document(s) written.`]);
    expect(t.entries).toEqual([
      { id: TRAY_FETCH_NOW, text: 'Fetch now' },
      { id: TRAY_LAST, text: `Last fetch ${localTime(last.endedAt)}: ${last.written} written`, disabled: true },
    ]);
    expect(t.statuses.at(-1)).toBeUndefined();
    expect(src.maxActive()).toBe(1);
  });

  it('is greyed while a scheduled run is under way too', async () => {
    let menu = { refresh() {} };
    const { r, src } = runner({ onChange: () => menu.refresh() });
    const { t, tray } = fakeTray();
    menu = trayFetchNow(tray, r, signal());
    src.hold();
    const daily = r.daily(signal());
    await until(() => r.status().running !== null);
    expect(t.entries[0]).toMatchObject({ id: TRAY_FETCH_NOW, disabled: true });
    src.release();
    await daily;
    expect(t.entries[0]).toEqual({ id: TRAY_FETCH_NOW, text: 'Fetch now' });
    // a scheduled run sends no balloon: only a press does
    expect(t.balloons).toEqual([]);
  });

  it('says why a run failed, with what to set, never a key or a path', async () => {
    let menu = { refresh() {} };
    const { r } = runner({ store: () => null, onChange: () => menu.refresh() });
    const { t, tray, click } = fakeTray();
    menu = trayFetchNow(tray, r, signal());
    click(TRAY_FETCH_NOW);
    await until(() => t.balloons.length === 1);
    expect(t.balloons[0]).toEqual([TRAY_TITLE, `Fetch now failed: ${FIREBASE_KEY_FILE_VARIABLE} is not set on this PC: nothing is written`]);
    expect(t.entries[1]).toMatchObject({ text: expect.stringMatching(/^Last fetch \d{4}-\d\d-\d\d \d\d:\d\d: failed, 1 error\(s\)$/) as string });
  });

  it('ignores entries that are not its own, and does nothing in a kit without a tray', () => {
    const { r } = runner();
    const { t, tray, click } = fakeTray();
    trayFetchNow(tray, r, signal());
    click('other');
    expect(r.status().running).toBeNull();
    expect(t.balloons).toEqual([]);
    expect(() => trayFetchNow(undefined, r, signal()).refresh()).not.toThrow();
  });

  it('words the balloon and the last line as the This PC page does', () => {
    const base = { kind: 'calendar' as const, trigger: 'fetch-now' as const, startedAt: NOW.toISOString(), endedAt: NOW.toISOString(), warnings: [] };
    const err = { series: 'f2' as const, at: NOW.toISOString(), what: 'calendar 2026', message: 'f2: a row has no driver name' };
    expect(fetchNowMessage({ ...base, ok: true, written: 12, errors: [] })).toBe('Fetch now: 12 document(s) written.');
    expect(fetchNowMessage({ ...base, ok: true, written: 9, errors: [err] })).toBe('Fetch now: 9 document(s) written, 1 error(s): This PC lists them.');
    expect(fetchNowMessage({ ...base, ok: false, written: 0, errors: [{ ...err, message: 'x'.repeat(300) }] })).toBe(`Fetch now failed: ${'x'.repeat(179)}...`);
    expect(fetchNowMessage(null)).toBe('Fetch now: nothing to fetch.');
    expect(lastFetchLine({ ...base, ok: true, written: 9, errors: [err] })).toBe(`Last fetch ${localTime(NOW.toISOString())}: 9 written, 1 error(s)`);
    // a row kept as "Unknown driver" (RW.SYNC.F2-RESULT-NO-NAME, through REVIEW1) is counted as This PC counts it
    const warn = { ...err, what: 'results 2026 round 3', message: 'f2: a result row has no driver name: kept as Unknown driver' };
    expect(fetchNowMessage({ ...base, ok: true, written: 4, errors: [], warnings: [warn] })).toBe('Fetch now: 4 document(s) written, 1 warning(s): This PC lists them.');
    expect(fetchNowMessage({ ...base, ok: true, written: 4, errors: [err], warnings: [warn, warn] })).toBe('Fetch now: 4 document(s) written, 1 error(s), 2 warning(s): This PC lists them.');
    expect(lastFetchLine({ ...base, ok: true, written: 4, errors: [], warnings: [warn] })).toBe(`Last fetch ${localTime(NOW.toISOString())}: 4 written, 1 warning(s)`);
    expect(localTime('2026-11-27T16:30:00Z')).toMatch(/^2026-11-2[78] \d\d:\d\d$/);
  });

  it("is set up by the service's start when the kit gives a tray, and the service starts without one", () => {
    const ctx = (tray?: TrayMenu) => ({
      name: 'rawe-ceek-daily', app: 'rawe-ceek', kind: 'leased', machine: { id: 'pc', name: 'PC' },
      log: { info() {}, warn() {}, error() {} }, signal: signal(), dataDir: '.', daily() {}, every() {},
      ...(tray ? { tray } : {}),
    });
    const { t, tray } = fakeTray();
    // the service's start answers at once (it returns its routes, not a promise): the type says so, and tsc guards it
    const running = service.start(ctx(tray) as never);
    expect(running?.http).toBeTypeOf('function');
    expect(t.entries.map((e) => ('id' in e ? e.id : 'sep'))).toEqual([TRAY_FETCH_NOW, TRAY_LAST]);
    expect(service.start(ctx() as never)?.http).toBeTypeOf('function');
  });

  it('writes to Google Calendar every 15 minutes, and serves its routes beside the sync\'s (RW.CAL-SYNC.GOOGLE-API)', async () => {
    const every: Array<[number, string | undefined]> = [];
    const logged: string[] = [];
    const ctx = {
      name: 'rawe-ceek-daily', app: 'rawe-ceek', kind: 'leased', machine: { id: 'pc', name: 'PC' },
      log: { info: (m: string) => logged.push(m), warn() {}, error() {} }, signal: signal(), dataDir: '.', daily() {},
      every: (ms: number, _fn: unknown, o?: { name?: string }) => every.push([ms, o?.name]),
    };
    const http = service.start(ctx as never)!.http!;
    expect(every).toContainEqual([15 * 60_000, 'google-calendar']);
    // on or off, it says which at the start (off names the variables missing, never a value)
    expect(logged.some((m) => /^Google Calendar is (on|off)/.test(m))).toBe(true);
    const status = await call(http, 'GET', '/google/status');
    expect(status.status).toBe(200);
    expect(status.body).toHaveProperty('everyMinutes', 15);
    expect(await call(http, 'GET', '/last')).toMatchObject({ status: 200 });
    expect((await call(http, 'GET', '/other')).next).toBe(true);
  });
});
