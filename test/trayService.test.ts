import fs from 'node:fs';
import path from 'node:path';
import { EXIT_ACTION_ID, DEFAULT_SERVICE_PORT } from 'pwa-kit/service';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { APP } from '../app.config';
import { startTrayService, TRAY_APP_NAME, TRAY_COUNT, useTrayService } from '../src/lib/trayService';

// PWA.SERVICE.EXIT.RW: the page's link to the local service's tray. By desktop-kit's README ("Exit (DK.TRAY.EXIT)", point
// 4) an app comes back from the tray's Exit only when a window of it opens and its page's event stream
// (GET /tray/<app>/events) connects: without this link the icon and rawe-ceek-daily stay off after an Exit.

// the hook's effect, run by the spec: React's useEffect would need a rendered component, and the app has no DOM test
// environment, so the spec takes the effect and its cleanup and runs them as React does
const effects = vi.hoisted(() => [] as { run: () => void | (() => void); deps: readonly unknown[] | undefined }[]);
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useEffect: (run: () => void | (() => void), deps?: readonly unknown[]) => {
    effects.push({ run, deps });
  },
}));

const ROOT = path.resolve(import.meta.dirname, '..');
const text = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const BASE = `http://127.0.0.1:${DEFAULT_SERVICE_PORT}`;

interface Call {
  url: string;
  method: string;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * A fake of the local service behind a fake fetch (as pwa-kit's test/service.test.ts has): /health, the app's event
 * stream (a stream the spec writes to, errored as fetch does when its signal aborts) and the POST of the state.
 */
function fakeService() {
  const calls: Call[] = [];
  const streams: { ctl: ReadableStreamDefaultController<Uint8Array>; signal?: AbortSignal }[] = [];
  const fetch = async (input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = init.method ?? 'GET';
    calls.push({ url, method, body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined, signal: init.signal ?? undefined });
    const { pathname } = new URL(url);
    if (pathname === '/health') return new Response('{"ok":true}', { status: 200 });
    if (pathname.endsWith('/events') && method === 'GET') {
      let ctl!: ReadableStreamDefaultController<Uint8Array>;
      const body = new ReadableStream<Uint8Array>({ start: (c) => { ctl = c; } });
      init.signal?.addEventListener('abort', () => {
        try { ctl.error(new DOMException('The operation was aborted.', 'AbortError')); } catch { /* already ended */ }
      });
      streams.push({ ctl, signal: init.signal ?? undefined });
      return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
    }
    if (method === 'POST') return new Response('{"ok":true}', { status: 200 });
    return new Response('', { status: 404 });
  };
  return {
    fetch: vi.fn(fetch) as unknown as typeof globalThis.fetch,
    calls,
    streams,
    posts: () => calls.filter((c) => c.method === 'POST'),
    eventCalls: () => calls.filter((c) => c.url.endsWith('/events')),
    /** Writes text into the latest event stream, as the service's bytes. */
    write: (s: string) => streams[streams.length - 1].ctl.enqueue(new TextEncoder().encode(s)),
  };
}

/** A fake window: the first close() marks it closed, as a window going away is. */
function fakeWindow() {
  const w = { closed: false, close: vi.fn(() => { w.closed = true; }) };
  vi.stubGlobal('window', w);
  return w;
}

const until = (check: () => void) => vi.waitFor(check, { timeout: 5000, interval: 5 });
const open: { close(): void }[] = [];
/** startTrayService with a short backoff, closed after the spec. */
function link(options: Parameters<typeof startTrayService>[0]) {
  const c = startTrayService({ retryMs: 5, ...options });
  open.push(c);
  return c;
}

afterEach(() => {
  for (const c of open.splice(0)) c.close();
  effects.length = 0;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the app\'s tray name and count', () => {
  it('is rawe-ceek: the app\'s id, desktop-kit\'s tray key (desktop-kit.app.json says the same)', () => {
    expect(TRAY_APP_NAME).toBe('rawe-ceek');
    expect(TRAY_APP_NAME).toBe(APP.name);
    expect(TRAY_APP_NAME).toMatch(/^[a-z0-9][a-z0-9-]{0,47}$/);
    const setup = JSON.parse(text('desktop-kit.app.json')) as { app: string };
    expect(setup.app).toBe(TRAY_APP_NAME);
  });

  it('is 0: the app has no number of its own for the icon', () => {
    expect(TRAY_COUNT).toBe(0);
  });
});

describe('the link (a fake service)', () => {
  it('connects as rawe-ceek: the health probe, then the event stream, then its state', async () => {
    const s = fakeService();
    const c = link({ fetch: s.fetch });
    await until(() => expect(c.connected).toBe(true));
    await until(() => expect(s.posts()).toHaveLength(1));
    expect(s.calls.map((x) => `${x.method} ${x.url}`)).toEqual([
      `GET ${BASE}/health`,
      `GET ${BASE}/tray/rawe-ceek/events`,
      `POST ${BASE}/tray/rawe-ceek`,
    ]);
    expect(s.posts()[0].body).toEqual({ count: 0 });
    expect(s.streams).toHaveLength(1);
  });

  it('ends the stream on close: the service counts the page as closed', async () => {
    const s = fakeService();
    const c = link({ fetch: s.fetch });
    await until(() => expect(c.connected).toBe(true));
    c.close();
    await until(() => expect(s.streams[0].signal?.aborted).toBe(true));
    expect(c.connected).toBe(false);
  });

  it('is silent where the service is not there (a phone, another PC, the service stopped): no throw, no unhandled rejection, tries again', async () => {
    const failures: unknown[] = [];
    const onRejection = (reason: unknown): void => { failures.push(reason); };
    process.on('unhandledRejection', onRejection);
    let tries = 0;
    const absent = ((): Promise<Response> => {
      tries += 1;
      return Promise.reject(new TypeError('fetch failed'));
    }) as unknown as typeof fetch;
    const errors = vi.spyOn(console, 'error');
    const warns = vi.spyOn(console, 'warn');
    const c = link({ fetch: absent });
    await until(() => expect(tries).toBeGreaterThanOrEqual(2));
    expect(c.connected).toBe(false);
    expect(() => c.close()).not.toThrow();
    await new Promise((r) => setTimeout(r, 30));
    process.off('unhandledRejection', onRejection);
    expect(failures).toEqual([]);
    expect(errors).not.toHaveBeenCalled();
    expect(warns).not.toHaveBeenCalled();
  });
});

describe('the tray\'s Exit', () => {
  // what the service sends for one Exit (desktop-kit's DK.TRAY.EXIT): `exit`, then the old `action` quit for an older page
  const EXIT = `event: exit\ndata: {"app":"${TRAY_APP_NAME}"}\n\n`;
  const LEGACY_QUIT = 'event: action\ndata: {"id":"quit"}\n\n';

  it('closes the window, with no onAction of the app\'s own (this is what the vendored kit does: pwa-kit 0.8.0 or later)', async () => {
    expect(EXIT_ACTION_ID).toBe('quit');
    const w = fakeWindow();
    const s = fakeService();
    const c = link({ fetch: s.fetch });
    await until(() => expect(c.connected).toBe(true));
    s.write(EXIT + LEGACY_QUIT);
    await until(() => expect(w.close).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 30));
    expect(w.close).toHaveBeenCalledTimes(1);
  });

  it('is followed by a new link when a window of the app opens again: its page connects, which is what brings the app back', async () => {
    const w = fakeWindow();
    const s = fakeService();
    const first = link({ fetch: s.fetch });
    await until(() => expect(first.connected).toBe(true));
    s.write(EXIT);
    await until(() => expect(w.close).toHaveBeenCalledTimes(1));
    first.close();
    const again = link({ fetch: s.fetch });
    await until(() => expect(again.connected).toBe(true));
    expect(s.eventCalls().map((x) => x.url)).toEqual([`${BASE}/tray/rawe-ceek/events`, `${BASE}/tray/rawe-ceek/events`]);
  });
});

describe('the root\'s hook', () => {
  it('opens no link while it is not enabled (a phone or a tablet)', () => {
    const s = fakeService();
    vi.stubGlobal('fetch', s.fetch);
    useTrayService(false);
    expect(effects).toHaveLength(1);
    expect(effects[0].deps).toEqual([false]);
    const cleanup = effects[0].run();
    expect(cleanup).toBeUndefined();
    expect(s.calls).toEqual([]);
  });

  it('opens one link while enabled, as rawe-ceek, and closes it when the page goes', async () => {
    const s = fakeService();
    vi.stubGlobal('fetch', s.fetch);
    useTrayService(true);
    expect(effects[0].deps).toEqual([true]);
    const cleanup = effects[0].run();
    expect(typeof cleanup).toBe('function');
    await until(() => expect(s.streams).toHaveLength(1));
    expect(s.eventCalls().map((x) => x.url)).toEqual([`${BASE}/tray/rawe-ceek/events`]);
    (cleanup as () => void)();
    await until(() => expect(s.streams[0].signal?.aborted).toBe(true));
    expect(s.eventCalls()).toHaveLength(1);
  });
});

describe('the app and the vendored kit', () => {
  it('calls the hook once, from the app\'s root, for a PC only', () => {
    const app = text('src/App.tsx');
    expect(app.match(/useTrayService\(/g)).toHaveLength(1);
    expect(app).toContain('useTrayService(thisPcShown());');
    expect(app).toContain("from './lib/trayService'");
  });

  it('keeps the link in one file, through pwa-kit/service, never a hand-made request to /tray', () => {
    const files = fs.readdirSync(path.join(ROOT, 'src'), { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && /\.tsx?$/.test(e.name))
      .map((e) => path.join(e.parentPath, e.name));
    const using = files.filter((f) => /connectService|\/tray\b/.test(fs.readFileSync(f, 'utf8')));
    expect(using.map((f) => path.relative(ROOT, f).replace(/\\/g, '/'))).toEqual(['src/lib/trayService.ts']);
  });

  it('vendors pwa-kit 0.8.0 or later: the version whose link closes the window on the tray\'s Exit', () => {
    const pkg = JSON.parse(text('package.json')) as { dependencies: Record<string, string> };
    const tarball = /^file:vendor\/(pwa-kit-(\d+)\.(\d+)\.(\d+)\.tgz)$/.exec(pkg.dependencies['pwa-kit']);
    expect(tarball, pkg.dependencies['pwa-kit']).not.toBeNull();
    const [, file, major, minor] = tarball!;
    expect(fs.existsSync(path.join(ROOT, 'vendor', file))).toBe(true);
    expect(Number(major) > 0 || Number(minor) >= 8).toBe(true);
    const installed = JSON.parse(text('node_modules/pwa-kit/package.json')) as { version: string };
    expect(file).toBe(`pwa-kit-${installed.version}.tgz`);
  });
});
