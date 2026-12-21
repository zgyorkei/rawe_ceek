import type { Express, Request, Response } from 'express';
import express from 'express';
import { noSuchRoute, registerCalendarRoute } from './cal/route.js';
import { registerNotifyRoute } from './notify/route.js';

// The app's server routes, the same on Vercel (api/index.ts) and on this PC (server.ts). A key the routes need is
// read from the environment at run time, each time it is used: Vercel's project settings on the site, .env here. It
// is never a VITE_ variable, never in src/ and never in the page.

/** A server key by its name, or null when it is not set. */
export function serverKey(name: string, env: NodeJS.ProcessEnv = process.env): string | null {
  const value = env[name]?.trim();
  return value ? value : null;
}

export function registerApiRoutes(app: Express, env: NodeJS.ProcessEnv = process.env): void {
  app.use('/api', express.json({ limit: '1mb' }));

  // GET /api/health: the API answers; it names no key and no setting.
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // POST /api/example: the shape of a route that calls an outside service with a server key.
  app.post('/api/example', (req: Request, res: Response) => {
    const key = serverKey('EXAMPLE_API_KEY', env);
    if (!key) {
      res.status(503).json({ error: 'EXAMPLE_API_KEY is not set where the API runs' });
      return;
    }
    const body: unknown = req.body;
    const text = typeof body === 'object' && body !== null && 'text' in body && typeof body.text === 'string' ? body.text : '';
    // call the outside service here with `key`; never send the key back or log it
    res.json({ length: text.length });
  });

  // POST /api/notify/run: the notification sender, called every 15 minutes by SmakMal's one schedule (lib/notify/route.ts, RW.NOTIFY, RW.SCHEDULE.VERCEL-LIMIT)
  registerNotifyRoute(app, env);

  // GET /api/cal/<secret>/<series>.ics and /api/cal/<secret>/all.ics: the subscribed calendar feeds, private behind
  // RAWE_FEED_SECRET (lib/cal/route.ts, RW.CAL-SYNC, RW.CAL-SYNC.FEED-PRIVATE)
  registerCalendarRoute(app, env);

  // the same answer, byte for byte, as a feed asked without its secret (lib/cal/route.ts): that 404 tells nothing
  app.use('/api', (_req: Request, res: Response) => {
    noSuchRoute(res);
  });
}
