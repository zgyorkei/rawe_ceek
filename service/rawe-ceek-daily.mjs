// A leased service of desktop-kit's local service (desktop-kit/service): the data sync (RW.DATA, RW.RESEARCH 1.1 and
// 6.2). It runs on the one machine holding the app's lease (the mini PC, else the user's PC), so the sources are read
// once however many PCs have it on. Added once on each machine (README, "The local service"); off until it is
// switched on there. The top level only defines: the module is imported only while the switch has it on.
//
// The schedule: the calendars, a backfill of past results and the standings at 04:00 every day; the results every
// five minutes while a session's results are due (sync.mjs resultsDue). One run at a time: a results run that finds
// another run under way is skipped, the daily run and a "fetch now" wait for it.
//
// RW.TRAY.FETCH-NOW (the Chrome parity gap RW.CHROME-PARITY found: "There is no Fetch now in a tray"): on the PC that
// runs the sync, the app's tray menu has Fetch now (the This PC page's run, its button kept), greyed while a run is under
// way, with the last fetch on a greyed line below it, a balloon when the run ends or fails, and the run under way in
// the icon's tooltip. desktop-kit's tray gives a service its part of the menu (ctx.tray, desktop-kit's README "A
// service's own entries on the tray menu"); a kit without it (0.1.0, vendored here) leaves the menu as it is.
//
// RW.CAL-SYNC.GOOGLE-API: the same service writes the sessions into the user's own Google Calendar (sync/google.mjs):
// after each calendar run, every 15 minutes, and on the page's Write now; off, and saying why, until the user sets its
// variables. A failed write is the writer's own status, never the sync's.

import { defineService, publicMessage } from 'desktop-kit/service';
import { GEMINI_KEY_VARIABLE, geminiRepair } from './sync/ai.mjs';
import { FIREBASE_KEY_FILE_VARIABLE, writerFromEnv } from './sync/firestore.mjs';
import { GOOGLE_EVERY_MS, googleRoutes, googleWriter } from './sync/google.mjs';
import { politeGet } from './sync/http.mjs';
import { source as f1 } from './sync/sources/f1.mjs';
import { source as f1academy } from './sync/sources/f1academy.mjs';
import { source as fe } from './sync/sources/fe.mjs';
import { f2Source, f3Source } from './sync/sources/fia.mjs';
import { source as wec } from './sync/sources/wec.mjs';
import { dailySync, syncResults, writeMeta } from './sync/sync.mjs';

/** @typedef {import('./sync/firestore.mjs').DocStore} DocStore */
/** @typedef {import('./sync/source.mjs').Source} Source */
/** @typedef {import('./sync/source.mjs').Repair} Repair */
/** @typedef {import('./sync/http.mjs').Get} Get */
/** @typedef {import('./sync/sync.mjs').SyncReport} SyncReport */
/** @typedef {import('./sync/sync.mjs').SyncError} SyncError */
/** A run's error: a source's (its series named) or the run's own (series null: no key file, Firestore unreachable). @typedef {Omit<SyncError, 'series'> & { series: SyncError['series'] | null }} RunError */
/** One entry of a service's part of the tray menu. @typedef {{ id: string, text: string, disabled?: boolean } | { sep: true }} TrayEntry */
/**
 * A service's part of its app's tray menu, as desktop-kit's service host gives it (ctx.tray; absent in desktop-kit
 * 0.1.0, and every call does nothing while the tray is off or does not name the app).
 * @typedef {object} TrayMenu
 * @property {(entries: TrayEntry[]) => void} setEntries replaces the service's entries
 * @property {(cb: (id: string) => void) => void} onClick the one handler of a click on one of them, given its id
 * @property {(title: string, text: string) => void} notify a balloon from the app's icon
 * @property {(text?: string) => void} setStatus a short state added to the icon's tooltip; undefined clears it
 */

export { FIREBASE_KEY_FILE_VARIABLE };

/** The key file's path, or null when the variable is not set. The file itself is read only where the service signs in. */
export const firebaseKeyFile = (env = process.env) => env[FIREBASE_KEY_FILE_VARIABLE]?.trim() || null;

/** The sources the sync reads, one per series (RW.RESEARCH 1.1; Formula E's is RW.RESEARCH.FE's, RW.DATA.FE's fe.mjs). */
export const SOURCES = /** @type {Source[]} */ ([f1, f2Source, f3Source, f1academy, wec, fe]);

/** When the daily run starts (local time of the machine that holds the lease). */
export const DAILY_AT = '04:00';
/** How often the results run looks for a session whose results are due. */
export const RESULTS_EVERY_MS = 5 * 60_000;

/**
 * How one run ended, as the page shows it: when, which run, how many documents it wrote, what failed.
 * @typedef {{ kind: 'calendar' | 'results', trigger: 'schedule' | 'fetch-now', startedAt: string, endedAt: string, ok: boolean, written: number, errors: RunError[], warnings: RunError[] }} RunRecord
 */

/**
 * What GET /status answers: never a key, a key file's path or a key's content; only whether each is set.
 * @typedef {object} SyncStatus
 * @property {{ kind: 'calendar' | 'results', trigger: 'schedule' | 'fetch-now', startedAt: string } | null} running
 * @property {RunRecord | null} last The last run that ended (a results run that found nothing due is not counted).
 * @property {RunRecord | null} lastCalendar The last daily run (or fetch now) that ended.
 * @property {boolean} keySet Whether RAWE_CEEK_FIREBASE_KEY_FILE is set on this PC.
 * @property {boolean} aiRepair Whether the WEC's AI repair is on (RAWE_CEEK_GEMINI_API_KEY set on this PC).
 * @property {{ dailyAt: string, resultsEveryMinutes: number }} schedule
 * @property {string[]} series The series this PC's sync reads.
 */

/**
 * The sync as the service runs it, apart from the kit, so the tests can drive it: the run lock, the results' try
 * times kept between runs, and the status the routes answer.
 * @param {{ store: () => DocStore | null, get: Get, now?: () => Date, repair?: () => Repair | null, sources?: Source[],
 *   log?: { info(m: string): void, warn(m: string): void }, env?: NodeJS.ProcessEnv, onChange?: () => void,
 *   afterCalendar?: (record: RunRecord) => void }} o
 *   `store`: the writer, or null when no key file is set (it is asked again at each run until it gives one).
 *   `onChange`: called when a run starts and when it ends (the tray's entries follow it).
 *   `afterCalendar`: called when a calendar run (daily or fetch now) has ended, not awaited (the Google Calendar write).
 */
export function syncRunner(o) {
  const now = o.now ?? (() => new Date());
  const sources = o.sources ?? SOURCES;
  const env = o.env ?? process.env;
  /** @type {Map<string, number>} */
  const lastTry = new Map();
  /** @type {SyncStatus['running']} */
  let running = null;
  /** @type {RunRecord | null} */
  let last = null;
  /** @type {RunRecord | null} */
  let lastCalendar = null;
  /** @type {Promise<unknown>} */
  let chain = Promise.resolve();
  const changed = () => {
    try {
      o.onChange?.();
    } catch (e) {
      o.log?.warn(`the run's watcher failed: ${publicMessage(e)}`);
    }
  };

  /**
   * A run's work: the sync, then its record (the running state is the caller's).
   * @param {'calendar' | 'results'} kind @param {'schedule' | 'fetch-now'} trigger @param {string} startedAt
   * @param {AbortSignal} signal @returns {Promise<RunRecord | null>}
   */
  const work = async (kind, trigger, startedAt, signal) => {
    /** @type {SyncReport[]} */
    let reports = [];
    /** @type {RunError[]} */
    const failures = [];
    try {
      const store = o.store();
      if (!store) {
        failures.push({ series: null, at: startedAt, what: 'setup', message: `${FIREBASE_KEY_FILE_VARIABLE} is not set on this PC: nothing is written` });
      } else {
        const repair = o.repair?.() ?? undefined;
        const deps = { store, sources, get: o.get, now, signal, log: o.log, ...(repair ? { repair } : {}) };
        reports = kind === 'calendar' ? await dailySync(deps, { lastTry }) : [await syncResults(deps, { lastTry })];
        await writeMeta(deps, reports);
      }
    } catch (e) {
      if (signal.aborted) throw e;
      failures.push({ series: null, at: startedAt, what: kind === 'calendar' ? 'daily run' : 'results run', message: publicMessage(e) });
      o.log?.warn(`the ${kind} run failed: ${publicMessage(e)}`);
    }
    const errors = [...reports.flatMap((r) => r.errors), ...failures].map((e) => ({ ...e, message: publicMessage(e.message) }));
    // What a source kept or left out and said so (a result row with no driver name): listed, not counted as errors; a row
    // the calendar step and the results step both said is listed once per run (RW.SYNC.NO-NAME-PARSERS)
    const seen = new Set();
    const warnings = reports
      .flatMap((r) => r.warnings ?? [])
      .map((e) => ({ ...e, message: publicMessage(e.message) }))
      .filter((e) => !seen.has(`${e.series}|${e.message}`) && seen.add(`${e.series}|${e.message}`));
    const written = reports.reduce((n, r) => n + r.written.length, 0);
    if (kind === 'results' && written === 0 && errors.length === 0 && warnings.length === 0) return null;
    /** @type {RunRecord} */
    const record = { kind, trigger, startedAt, endedAt: now().toISOString(), ok: failures.length === 0, written, errors, warnings };
    last = record;
    if (kind === 'calendar') {
      lastCalendar = record;
      try {
        o.afterCalendar?.(record);
      } catch (e) {
        o.log?.warn(`the write after the calendar run failed: ${publicMessage(e)}`);
      }
    }
    o.log?.info(`the ${kind} run wrote ${written} document(s)${errors.length ? `, ${errors.length} error(s)` : ''}${warnings.length ? `, ${warnings.length} warning(s)` : ''}`);
    return record;
  };

  /**
   * One run under the lock.
   * @param {'calendar' | 'results'} kind @param {'schedule' | 'fetch-now'} trigger @param {AbortSignal} signal
   * @returns {Promise<RunRecord | null>} null when the results run found nothing to do
   */
  const run = (kind, trigger, signal) => {
    const job = async () => {
      signal.throwIfAborted();
      const startedAt = now().toISOString();
      running = { kind, trigger, startedAt };
      changed();
      try {
        return await work(kind, trigger, startedAt, signal);
      } finally {
        running = null;
        changed();
      }
    };
    const p = chain.then(job, job);
    chain = p.catch(() => undefined);
    return p;
  };

  return {
    /** The daily run (the calendars, the backfill, the standings); waits for a run under way. @param {AbortSignal} signal */
    daily: (signal) => run('calendar', 'schedule', signal),
    /** The results run; skipped (null) while another run is under way. @param {AbortSignal} signal */
    results: (signal) => (running ? Promise.resolve(null) : run('results', 'schedule', signal)),
    /**
     * The page's "Fetch now": a daily run started at once, or false while a run is under way.
     * @param {AbortSignal} signal @returns {false | Promise<RunRecord | null>}
     */
    fetchNow: (signal) => (running ? false : run('calendar', 'fetch-now', signal)),
    /** @returns {SyncStatus} */
    status: () => ({
      running,
      last,
      lastCalendar,
      keySet: firebaseKeyFile(env) !== null,
      aiRepair: Boolean(env[GEMINI_KEY_VARIABLE]?.trim()),
      schedule: { dailyAt: DAILY_AT, resultsEveryMinutes: RESULTS_EVERY_MS / 60_000 },
      series: sources.map((s) => s.series),
    }),
  };
}

/**
 * The service's routes, mounted at /services/rawe-ceek-daily/ (the kit checks the origin and answers CORS):
 *   GET  /status     the sync's status (SyncStatus)
 *   POST /fetch-now  202 when a run started, 409 while one is under way
 *   GET  /last       the last run's time and outcome, or null
 * @param {ReturnType<typeof syncRunner>} runner @param {AbortSignal} signal
 * @returns {NonNullable<import('desktop-kit/service').RunningService['http']>}
 */
export function syncRoutes(runner, signal) {
  return (req, res, next) => {
    const send = (/** @type {number} */ status, /** @type {unknown} */ body) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    const path = (req.url ?? '').split('?')[0];
    if (req.method === 'GET' && path === '/status') return send(200, runner.status());
    if (req.method === 'GET' && path === '/last') {
      const { last } = runner.status();
      return send(200, last ? { at: last.endedAt, ok: last.ok } : null);
    }
    if (req.method === 'POST' && path === '/fetch-now') {
      const started = runner.fetchNow(signal);
      if (!started) return send(409, { started: false, running: runner.status().running });
      started.catch(() => undefined);
      return send(202, { started: true });
    }
    return next();
  };
}

/** The tray entries' ids (on the menu: svc:rawe-ceek-daily:<id>). */
export const TRAY_FETCH_NOW = 'fetch-now';
export const TRAY_LAST = 'last-fetch';
/** The balloons' title. */
export const TRAY_TITLE = 'Rawe Ceek';
/** What a press while a run is under way says (the This PC page's own words). */
export const TRAY_UNDER_WAY = 'A run is under way already.';

const two = (/** @type {number} */ n) => String(n).padStart(2, '0');
/** A moment as this PC's local day and time, "YYYY-MM-DD HH:MM". @param {string} iso */
export const localTime = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
};

/** The greyed line under Fetch now: the last fetch, as This PC's "Last fetch" line says it. @param {RunRecord | null} last */
export function lastFetchLine(last) {
  if (!last) return 'Last fetch: none yet';
  const outcome = last.ok ? `${last.written} written` : 'failed';
  const warned = last.warnings?.length ?? 0;
  return `Last fetch ${localTime(last.endedAt)}: ${outcome}${last.errors.length ? `, ${last.errors.length} error(s)` : ''}${warned ? `, ${warned} warning(s)` : ''}`;
}

/** The service's part of the tray menu for a status: Fetch now (greyed while a run is under way) and the last fetch. @param {SyncStatus} status @returns {TrayEntry[]} */
export function trayEntries(status) {
  const { running } = status;
  return [
    running ? { id: TRAY_FETCH_NOW, text: `Fetching (${running.kind})...`, disabled: true } : { id: TRAY_FETCH_NOW, text: 'Fetch now' },
    { id: TRAY_LAST, text: lastFetchLine(status.last), disabled: true },
  ];
}

/** The balloon a finished Fetch now shows. @param {RunRecord | null} record */
export function fetchNowMessage(record) {
  if (!record) return 'Fetch now: nothing to fetch.';
  if (!record.ok) {
    const why = record.errors.map((e) => e.message).join('; ');
    return `Fetch now failed: ${why.length > 180 ? `${why.slice(0, 179)}...` : why}`;
  }
  // the counts as This PC's "Last fetch" line gives them (errors, then REVIEW1's warnings: rows kept as "Unknown driver")
  const warned = record.warnings?.length ?? 0;
  const counts = [record.errors.length ? `${record.errors.length} error(s)` : '', warned ? `${warned} warning(s)` : ''].filter(Boolean).join(', ');
  return `Fetch now: ${record.written} document(s) written${counts ? `, ${counts}: This PC lists them` : ''}.`;
}

/**
 * Fetch now on the app's tray menu: the entries kept in step with the runner (call `refresh` when a run starts or
 * ends), a press starts the This PC page's run, and its end, or why it did not start, is a balloon.
 * @param {TrayMenu | undefined} tray none in a kit without the tray (then nothing happens)
 * @param {ReturnType<typeof syncRunner>} runner @param {AbortSignal} signal
 * @param {{ warn(m: string): void }} [log]
 * @returns {{ refresh(): void }}
 */
export function trayFetchNow(tray, runner, signal, log) {
  if (!tray) return { refresh() {} };
  const refresh = () => {
    if (signal.aborted) return;
    const status = runner.status();
    tray.setEntries(trayEntries(status));
    tray.setStatus(status.running ? `fetching (${status.running.kind})` : undefined);
  };
  tray.onClick((id) => {
    if (id !== TRAY_FETCH_NOW) return;
    const started = runner.fetchNow(signal);
    if (!started) {
      tray.notify(TRAY_TITLE, TRAY_UNDER_WAY);
      return;
    }
    started.then(
      (record) => { if (!signal.aborted) tray.notify(TRAY_TITLE, fetchNowMessage(record)); },
      (e) => { if (!signal.aborted) log?.warn(`Fetch now from the tray failed: ${publicMessage(e)}`); },
    );
  });
  refresh();
  return { refresh };
}

export default defineService({
  name: 'rawe-ceek-daily',
  app: 'rawe-ceek',
  kind: 'leased',
  description: 'the data sync of Rawe Ceek: calendars, results and standings into Firestore, and the sessions into Google Calendar',
  start(ctx) {
    if (!firebaseKeyFile()) ctx.log.warn(`${FIREBASE_KEY_FILE_VARIABLE} is not set: the sync cannot write to Firestore`);
    /** @type {DocStore | null} */
    let store = null;
    // the tray's Fetch now (desktop-kit's ctx.tray; absent in desktop-kit 0.1.0, the vendored kit's types)
    const tray = /** @type {{ tray?: TrayMenu }} */ (/** @type {unknown} */ (ctx)).tray;
    let menu = { refresh() {} };
    const sharedStore = () => (store ??= writerFromEnv(process.env, { signal: ctx.signal }));
    // the Google Calendar writer (off until its variables are set; the status says which is missing)
    const google = googleWriter({ store: sharedStore, log: ctx.log });
    const googleNow = google.status();
    ctx.log.info(googleNow.on ? `Google Calendar is on: ${googleNow.series.join(', ')}` : `Google Calendar is off: ${googleNow.why}`);
    const googleWrite = (/** @type {import('./sync/google.mjs').GoogleTrigger} */ trigger, /** @type {AbortSignal} */ signal) => {
      const started = google.write(trigger, signal);
      return started ? started.then(() => undefined, (e) => ctx.log.warn(`Google Calendar: ${publicMessage(e)}`)) : Promise.resolve();
    };
    const runner = syncRunner({
      // made at the first run that needs it, and again after a failure (a key file fixed or set later)
      store: sharedStore,
      get: politeGet({ signal: ctx.signal }),
      repair: () => geminiRepair({ signal: ctx.signal }),
      log: ctx.log,
      onChange: () => menu.refresh(),
      afterCalendar: () => void googleWrite('after-sync', ctx.signal),
    });
    menu = trayFetchNow(tray, runner, ctx.signal, ctx.log);
    ctx.daily(DAILY_AT, async (signal) => {
      const record = await runner.daily(signal);
      // a daily run that could not start its work fails, so the lease lets the next machine try it once more
      if (record && !record.ok) throw new Error(record.errors.map((e) => e.message).join('; '));
    }, { name: 'calendar' });
    ctx.every(RESULTS_EVERY_MS, (signal) => runner.results(signal), { name: 'results' });
    ctx.every(GOOGLE_EVERY_MS, (signal) => googleWrite('schedule', signal), { name: 'google-calendar' });
    const sync = syncRoutes(runner, ctx.signal);
    const calendar = googleRoutes(google, ctx.signal);
    return { http: (req, res, next) => sync(req, res, () => calendar(req, res, next)) };
  },
});
