// RW.CAL-SYNC: GET /api/cal/<series>.ics and /api/cal/all.ics?series=f1,wec&wec=lmgt3, the subscribed calendar feeds
// (lib/cal/feed.ts). A calendar app fetches them by itself, with no sign-in, so they hold only what the public race
// calendars hold: no result, no user data. The CDN keeps each answer 15 minutes, so a crowd of apps polling costs few
// Firestore reads. When a season cannot be read the answer is 503, never a short feed: a calendar app would delete the
// events a short feed leaves out, and on a 503 it keeps the copy it has.
import type { Express, Request, Response } from 'express';
import type { FirestoreRest } from 'pwa-kit/push/server';
import type { SeasonDoc, SeriesId } from '../../src/lib/raceData.js';
import { firestoreFromEnvironment } from '../firestoreEnv.js';
import { buildFeed, feedYears, parseFeedRequest } from './feed.js';

export const CAL_ROUTE = '/api/cal/:file';
/** How long the CDN and the apps may keep a feed: 15 minutes, then a stale copy while it is fetched again. */
export const FEED_CACHE = 'public, max-age=900, s-maxage=900, stale-while-revalidate=3600';

export type SeasonReader = (series: SeriesId, year: number) => Promise<SeasonDoc | null>;

export function firestoreSeasons(db: FirestoreRest): SeasonReader {
  return async (series, year) => ((await db.get(`series/${series}/seasons/${year}`))?.data as SeasonDoc | undefined) ?? null;
}

/** The reader from the environment, or the names of what is missing (never a value). */
export function seasonReaderFromEnvironment(env: NodeJS.ProcessEnv = process.env): SeasonReader | { missing: string[] } {
  const fire = firestoreFromEnvironment(env);
  return 'missing' in fire ? fire : firestoreSeasons(fire.db);
}

/** The site's address for the links back into the app: PUBLIC_ORIGIN when set, else the request's own host. */
export function originOf(req: Request, env: NodeJS.ProcessEnv): string | null {
  const set = env.PUBLIC_ORIGIN?.trim().replace(/\/+$/, '');
  if (set && /^https?:\/\//.test(set)) return set;
  const host = req.get('x-forwarded-host') ?? req.get('host');
  if (!host) return null;
  const proto = (req.get('x-forwarded-proto') ?? req.protocol ?? 'https').split(',')[0].trim();
  return `${proto}://${host}`;
}

export function registerCalendarRoute(
  app: Express,
  env: NodeJS.ProcessEnv = process.env,
  reader: () => SeasonReader | { missing: string[] } = () => seasonReaderFromEnvironment(env),
  now: () => number = Date.now,
): void {
  app.get(CAL_ROUTE, async (req: Request, res: Response) => {
    const feed = parseFeedRequest(String(req.params.file ?? ''), req.query as { series?: unknown; wec?: unknown });
    if (!feed) return void res.status(404).type('text/plain').send('No such calendar. Ask for <series>.ics or all.ics.');
    const read = reader();
    if ('missing' in read) {
      res.setHeader('Cache-Control', 'no-store');
      return void res.status(503).json({ error: `The calendar feeds are not set up: ${read.missing.join(', ')} missing` });
    }
    const at = now();
    try {
      const seasons = await Promise.all(feed.series.flatMap((s) => feedYears(at).map((y) => read(s, y))));
      // No season at all (a wrong or empty database answers every read with nothing) would be an empty feed, and the
      // calendar app would delete every event; a missing next season alone is normal, so only all-missing is an error.
      if (seasons.every((s) => s === null)) throw new Error(`No season found for ${feed.name}`);
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', `inline; filename="rawe-ceek-${feed.name}.ics"`);
      res.setHeader('Cache-Control', FEED_CACHE);
      res.send(buildFeed({ req: feed, seasons, now: at, origin: originOf(req, env) }));
    } catch (e) {
      console.error('A calendar feed could not be read', e);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Retry-After', '900');
      res.status(503).json({ error: 'The calendar could not be read just now; the app keeps the copy it has' });
    }
  });
}
