// RW.CAL-SYNC: GET /api/cal/<secret>/<series>.ics and /api/cal/<secret>/all.ics?series=f1,wec&wec=lmgt3, the subscribed
// calendar feeds (lib/cal/feed.ts). A calendar app fetches them by itself, with no sign-in, so the feed holds only what
// the public race calendars hold: no result, no user data.
//
// RW.CAL-SYNC.FEED-PRIVATE, the user's decision (12 Dec 2026): the feed is private, behind a secret link, because it
// republishes the race schedule and the sources' terms limit redistribution (firestore.rules). It answers only on a URL
// that carries the secret of RAWE_FEED_SECRET (lib/cal/secret.ts, compared in constant time). Without the secret, with
// a wrong one, with none set on the server, or on the old public path /api/cal/<series>.ics, the answer is one and the
// same 404 as any route that does not exist (not 401, so the feed's existence is not told), never cached. The 200 is
// sent private, so no shared cache holds it, and the secret in the path makes every URL its own cache key besides.
//
// When a season cannot be read the answer is 503, never a short feed: a calendar app would delete the events a short
// feed leaves out, and on a 503 it keeps the copy it has.
import type { Express, Request, Response } from 'express';
import type { FirestoreRest } from 'pwa-kit/push/server';
import type { SeasonDoc, SeriesId } from '../../src/lib/raceData.js';
import { firestoreFromEnvironment } from '../firestoreEnv.js';
import { buildFeed, feedYears, parseFeedRequest } from './feed.js';
import { FEED_SECRET_ENV, feedSecretFromEnvironment, secretMatches } from './secret.js';

/**
 * Every path under /api/cal, matched by a regular expression with no capture group on purpose: Express 4 decodes each
 * route parameter (a '*' too) before the handler runs, and a bad escape such as %zz would then be a 400 that tells a route
 * is here. With no parameter, the handler reads the raw path itself and a bad escape is the same 404 as any other miss.
 */
export const CAL_ROUTE = /^\/api\/cal\/.*$/i;
/**
 * How long a calendar app may keep a feed: 15 minutes. private: no CDN or proxy keeps it; the secret is in the path, so
 * a cache that did would still key it by the full URL, and a 404 for a wrong secret (no-store) is never kept for the right one.
 */
export const FEED_CACHE = 'private, max-age=900';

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

/** The answer for a feed that cannot be read: a 503, so a calendar app keeps the copy it has. */
function unreadable(res: Response, e: unknown): void {
  console.error('A calendar feed could not be read', e);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Retry-After', '900');
  res.status(503).json({ error: 'The calendar could not be read just now; the app keeps the copy it has' });
}

/**
 * The one answer for a route that does not exist: the same bytes for a wrong or missing feed secret as for any other
 * unknown /api path (lib/api.ts uses it too), and never cached.
 */
export function noSuchRoute(res: Response): void {
  res.setHeader('Cache-Control', 'no-store');
  res.status(404).json({ error: 'no such route' });
}

export function registerCalendarRoute(
  app: Express,
  env: NodeJS.ProcessEnv = process.env,
  reader: () => SeasonReader | { missing: string[] } = () => seasonReaderFromEnvironment(env),
  now: () => number = Date.now,
): void {
  let said = false;
  const serve = async (req: Request, res: Response): Promise<void> => {
    // the secret first, before any file name is read or anything is fetched: /api/cal/<secret>/<file>, read from the raw path
    const secret = feedSecretFromEnvironment(env);
    if (!secret) {
      if (!said) console.error(`The calendar feed is off: ${FEED_SECRET_ENV} is not set, or is shorter than 32 characters or not made of letters, digits, - and _`);
      said = true;
      return noSuchRoute(res);
    }
    const parts = req.path.split('/'); // ['', 'api', 'cal', <secret>, <file>]
    if (parts.length !== 5 || !secretMatches(parts[3], secret)) return noSuchRoute(res);
    const feed = parseFeedRequest(parts[4], req.query);
    if (!feed) {
      // only the owner, who holds the secret, gets to read this
      res.setHeader('Cache-Control', 'no-store');
      return void res.status(404).type('text/plain').send('No such calendar. Ask for <series>.ics or all.ics.');
    }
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
      // the URL holds the secret: it is not passed on in a Referer, and a search engine keeps it out
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.send(buildFeed({ req: feed, seasons, now: at, origin: originOf(req, env) }));
    } catch (e) {
      unreadable(res, e);
    }
  };
  // Express 4 ignores the promise a handler returns: handle it here, so a throw outside the try gets the same answer
  // (when the response has not started) instead of an unhandled rejection
  app.get(CAL_ROUTE, (req: Request, res: Response) => {
    serve(req, res).catch((e: unknown) => {
      if (res.headersSent) console.error('A calendar feed could not be read', e);
      else unreadable(res, e);
    });
  });
}
