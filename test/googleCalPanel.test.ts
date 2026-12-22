// RW.CAL-SYNC.GOOGLE-API, the page's side: the calendar panel's "Google Calendar" part (src/components/cal/GoogleCal.tsx)
// asks the sync's service for the writer's status and for Write now. The lines it shows are built here
// (src/lib/googleCal.ts), the same in the desktop app and the Chrome app.
import { describe, expect, it } from 'vitest';
import { googleRoutes, googleWriter } from '../service/sync/google.mjs';
import {
  GOOGLE_SETUP_DOC,
  googleAskedLine,
  googleCalHead,
  googleErrorLine,
  googlePlace,
  googleRunLine,
  googleWhatLine,
} from '../src/lib/googleCal';
import { googleCalStatus, googleWriteNow, type GoogleCalRun, type GoogleCalStatus, type ServiceHealth } from '../src/lib/localService';

const when = (iso: string) => `<${iso}>`;
const OFF = googleWriter({ store: () => null, env: {} }).status();

function status(over: Partial<GoogleCalStatus> = {}): GoogleCalStatus {
  return {
    on: true,
    why: null,
    missing: [],
    series: ['f1', 'wec'],
    wecClass: 'hypercar',
    notes: [],
    everyMinutes: 15,
    running: null,
    lastWrite: null,
    lastError: null,
    calendars: [],
    ...over,
  };
}

function run(over: Partial<GoogleCalRun> = {}): GoogleCalRun {
  return {
    trigger: 'schedule',
    startedAt: '2026-12-01T10:00:00.000Z',
    endedAt: '2026-12-01T10:00:02.000Z',
    ok: true,
    added: 0,
    moved: 0,
    cancelled: 0,
    unchanged: 0,
    more: false,
    calendarsMade: [],
    errors: [],
    ...over,
  };
}

function health(over: Partial<ServiceHealth> = {}): ServiceHealth {
  return {
    machine: { id: 'pc1', name: 'DESK' },
    services: [{ name: 'rawe-ceek-daily', app: 'rawe-ceek', kind: 'leased', state: 'running' }],
    app: { name: 'rawe-ceek', holdsLease: true, holder: { id: 'pc1', name: 'DESK' } },
    ...over,
  };
}

describe("the page's types match the service's answer", () => {
  it('takes the status the writer gives as it is (a type check: GoogleStatus is a GoogleCalStatus)', () => {
    const s: GoogleCalStatus = OFF;
    expect(Object.keys(s).sort()).toEqual(Object.keys(status()).sort());
  });
});

describe('where the writer is', () => {
  it('asks first, then says why it is not here, or that it is', () => {
    expect(googlePlace(undefined)).toEqual({ kind: 'asking' });
    const none = googlePlace(null);
    expect(none.kind).toBe('away');
    expect(none.kind === 'away' && none.text).toContain(GOOGLE_SETUP_DOC);
    expect(googlePlace(health({ services: [] }))).toEqual({ kind: 'away', text: 'The sync (rawe-ceek-daily) is not added on this PC: the writing runs with it.' });
    expect(googlePlace(health({ app: { name: 'rawe-ceek', holdsLease: false, holder: { id: 'pc2', name: 'LAPTOP' } } }))).toEqual({
      kind: 'away',
      text: 'It runs with the sync on LAPTOP: its status and Write now are in this panel there.',
    });
    expect(googlePlace(health({ app: { name: 'rawe-ceek', holdsLease: false, holder: null } }))).toMatchObject({ kind: 'away', text: expect.stringContaining('none holds it yet') as string });
    expect(googlePlace(health())).toEqual({ kind: 'here' });
  });
});

describe('the lines', () => {
  it('says on, or off and why (the names of the variables, never a value)', () => {
    expect(googleCalHead(status())).toBe('Google Calendar: on');
    expect(googleCalHead(OFF)).toBe(
      'Google Calendar: off (RAWE_CEEK_GOOGLE_CLIENT_ID, RAWE_CEEK_GOOGLE_CLIENT_SECRET and RAWE_CEEK_GOOGLE_REFRESH_TOKEN are not set on this PC)',
    );
    expect(googleWhatLine(OFF)).toBeNull();
  });

  it('names what it writes, the WEC with its class', () => {
    expect(googleWhatLine(status())).toBe('Formula 1 and FIA WEC (Hypercar), each in a calendar of its own, every 15 minutes and after each sync. No results go in.');
    expect(googleWhatLine(status({ series: ['f2', 'f3', 'wec'], wecClass: 'lmgt3' }))).toMatch(/^Formula 2, Formula 3 and FIA WEC \(LMGT3\), /);
  });

  it('tells the last write: when, what changed, and what moved it', () => {
    expect(googleRunLine(null, when)).toBe('Last write: none yet.');
    expect(googleRunLine(run({ unchanged: 40 }), when)).toBe('Last write: <2026-12-01T10:00:02.000Z>, nothing to change.');
    expect(googleRunLine(run({ added: 3, moved: 1, trigger: 'after-sync' }), when)).toBe('Last write: <2026-12-01T10:00:02.000Z>, 3 added, 1 moved, 0 cancelled, after the sync.');
    expect(googleRunLine(run({ added: 250, more: true, calendarsMade: ['f1'], trigger: 'write-now' }), when)).toBe(
      'Last write: <2026-12-01T10:00:02.000Z>, 250 added, 0 moved, 0 cancelled, 1 calendar made, more in the next run, by Write now.',
    );
    expect(googleRunLine(run({ ok: false, errors: [{ series: null, message: 'x' }, { series: 'f1', message: 'y' }] }), when)).toBe(
      'Last write: <2026-12-01T10:00:02.000Z>, nothing written, 2 errors.',
    );
  });

  it('keeps the last error, clipped for the narrow panel', () => {
    expect(googleErrorLine(status(), when)).toBe('Last error: none.');
    expect(googleErrorLine(status({ lastError: { at: '2026-12-01T09:00:00.000Z', message: 'Formula 1: Google answered 500' } }), when)).toBe(
      'Last error: <2026-12-01T09:00:00.000Z>: Formula 1: Google answered 500',
    );
    const long = googleErrorLine(status({ lastError: { at: 'a', message: 'x'.repeat(400) } }), when);
    expect(long).toBe(`Last error: <a>: ${'x'.repeat(237)}...`);
  });

  it('answers Write now', () => {
    expect(googleAskedLine(null)).toBeNull();
    expect(googleAskedLine('started')).toBe('Writing now.');
    expect(googleAskedLine('running')).toBe('A write is under way already.');
    expect(googleAskedLine('off')).toBe('It is off on this PC.');
    expect(googleAskedLine('unreachable')).toBe('The service did not answer.');
  });
});

describe('asking the service', () => {
  /** A fetch that answers through the writer's own routes, as the sync's service mounts them. */
  function viaRoutes(routes: ReturnType<typeof googleRoutes>, seen: string[]): typeof fetch {
    return async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      const method = init?.method ?? 'GET';
      seen.push(`${method} ${url}`);
      const prefix = 'http://127.0.0.1:47380/services/rawe-ceek-daily';
      if (!url.startsWith(prefix)) return new Response(null, { status: 404 });
      let code = 404;
      let body = '';
      const res = { writeHead: (c: number) => { code = c; return res; }, end: (b?: string) => { body = b ?? ''; } };
      routes({ method, url: url.slice(prefix.length) } as never, res as never, () => { code = 404; });
      return new Response(body || null, { status: code });
    };
  }

  it('reads the status and gets off (503) from Write now while the variables are not set', async () => {
    const seen: string[] = [];
    const f = viaRoutes(googleRoutes(googleWriter({ store: () => null, env: {} }), new AbortController().signal), seen);
    expect(await googleCalStatus(f)).toMatchObject({ on: false, missing: ['RAWE_CEEK_GOOGLE_CLIENT_ID', 'RAWE_CEEK_GOOGLE_CLIENT_SECRET', 'RAWE_CEEK_GOOGLE_REFRESH_TOKEN'] });
    expect(await googleWriteNow(f)).toBe('off');
    expect(seen).toEqual([
      'GET http://127.0.0.1:47380/services/rawe-ceek-daily/google/status',
      'POST http://127.0.0.1:47380/services/rawe-ceek-daily/google/write-now',
    ]);
  });

  it('maps the answers: 202 started, 409 running, anything else or no answer unreachable', async () => {
    const answering = (status: number) => (async () => new Response(null, { status })) as unknown as typeof fetch;
    expect(await googleWriteNow(answering(202))).toBe('started');
    expect(await googleWriteNow(answering(409))).toBe('running');
    expect(await googleWriteNow(answering(404))).toBe('unreachable');
    const refusing = (async () => { throw new TypeError('Failed to fetch'); }) as unknown as typeof fetch;
    expect(await googleWriteNow(refusing)).toBe('unreachable');
    expect(await googleCalStatus(refusing)).toBeNull();
    expect(await googleCalStatus(answering(404))).toBeNull();
  });
});
