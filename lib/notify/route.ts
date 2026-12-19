// RW.NOTIFY: the endpoint the schedule calls, POST /api/notify/run with 'Authorization: Bearer <CRON_SECRET>', every 15
// minutes (the user's pick D8), and any other caller that has the secret. Since RW.SCHEDULE.VERCEL-LIMIT the caller is
// SmakMal's one schedule (its vercel.json, its lib/schedule/route.ts), which runs SmakMal's reminders and then calls this
// route: Vercel allows a team 5,000 scheduled runs a billing period (https://vercel.com/docs/schedules/limits, read
// 2026-12-18) and two 15-minute schedules (2 x 2,976 in a 31-day period) went over it. This app declares no schedule of
// its own (a spec keeps it so). It answers what the run did, never a secret or a key; a setting that is missing is named (503).
//
// The settings, all Vercel environment variables the user sets (never a file of the repository):
//   CRON_SECRET                       at least 16 random characters; SmakMal's schedule sends it (as its RAWE_CEEK_CRON_SECRET)
//   VAPID_PRIVATE_KEY                 the private half of the site's VAPID key pair
//   VAPID_PUBLIC_KEY                  its public half (or VITE_VAPID_PUBLIC_KEY, the page's own copy of it)
//   VAPID_SUBJECT                     mailto: or https: (Apple refuses any other)
//   FIREBASE_SERVICE_ACCOUNT          the service account's JSON key (or the same in base64), to read Firestore
//   FIREBASE_PROJECT_ID, FIREBASE_DATABASE_ID   optional: by default the key's project and the page's database
import { timingSafeEqual } from 'node:crypto';
import type { Express, Request, Response } from 'express';
import { FirestoreRest, firestoreSubscriptions, pushAll, vapidFromEnv, type SubscriptionStore, type Vapid } from 'pwa-kit/push/server';
import { firestoreFromEnvironment } from '../firestoreEnv.js';
import type { ResultDoc, SeasonDoc } from '../../src/lib/raceData.js';
import { runNotify, type NotifySend, type NotifyStore } from './run.js';

export const NOTIFY_ROUTE = '/api/notify/run';

/** Where the sender keeps its record of what went: server only (firestore.rules gives a page no access). */
export const LEDGER_PATH = 'notifyState/ledger';

/** Whether the request carries the secret (compared in constant time). */
export function authorised(header: string | undefined, secret: string | undefined): boolean {
  if (!secret) return false;
  const want = Buffer.from(`Bearer ${secret}`);
  const got = Buffer.from(header ?? '');
  return got.length === want.length && timingSafeEqual(got, want);
}

/** The store on Firestore's REST API, as the service account (no Admin SDK, no client rules). */
export function firestoreNotifyStore(db: FirestoreRest): NotifyStore {
  return {
    settings: async () => (await db.get('settings/notifications'))?.data ?? null,
    season: async (series, year) => ((await db.get(`series/${series}/seasons/${year}`))?.data as SeasonDoc | undefined) ?? null,
    result: async (series, year, sessionId) => ((await db.get(`series/${series}/seasons/${year}/results/${sessionId}`))?.data as ResultDoc | undefined) ?? null,
    ledger: async () => (await db.get(LEDGER_PATH))?.data ?? null,
    saveLedger: (ledger) => db.set(LEDGER_PATH, { sent: ledger.sent, week: ledger.week ?? null }),
  };
}

/** Each notification to every device the owner turned on (pushSubscriptions/{deviceId}); the gone ones removed. */
export function pushSender(subs: SubscriptionStore, vapid: Vapid, fetchImpl?: typeof fetch): NotifySend {
  return async (notice) => {
    const { summary } = await pushAll({
      store: subs,
      push: { vapid, ttl: notice.ttl, urgency: notice.urgency, topic: notice.topic, ...(fetchImpl ? { fetch: fetchImpl } : {}) },
      message: () => ({ title: notice.title, body: notice.body, tag: notice.tag, url: notice.url }),
    });
    return { devices: summary.subscriptions, sent: summary.sent, gone: summary.gone, failed: summary.failed + summary.invalid };
  };
}

export interface NotifyDeps {
  store: NotifyStore;
  send: NotifySend;
}

/** The store and the sender from the environment, or the names of what is missing (never a value). */
export function depsFromEnvironment(env: NodeJS.ProcessEnv = process.env): NotifyDeps | { missing: string[] } {
  const missing: string[] = [];
  const vapid = vapidFromEnv(env);
  if ('missing' in vapid) missing.push(...vapid.missing);
  const fire = firestoreFromEnvironment(env);
  if ('missing' in fire) missing.push(...fire.missing);
  if ('missing' in vapid || 'missing' in fire) return { missing };
  const { db } = fire;
  return { store: firestoreNotifyStore(db), send: pushSender(firestoreSubscriptions({ db }), vapid) };
}

export function registerNotifyRoute(
  app: Express,
  env: NodeJS.ProcessEnv = process.env,
  deps: () => NotifyDeps | { missing: string[] } = () => depsFromEnvironment(env),
  now: () => number = Date.now,
): void {
  // POST from Vercel's schedule; GET too, for a scheduler that can only call a path
  const run = async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const secret = env.CRON_SECRET?.trim();
    if (!secret) return void res.status(503).json({ error: 'The notification sender is not set up: CRON_SECRET is missing' });
    if (!authorised(req.header('authorization'), secret)) return void res.status(401).json({ error: 'Not authorised' });
    const d = deps();
    if ('missing' in d) return void res.status(503).json({ error: `The notification sender is not set up: ${d.missing.join(', ')} missing` });
    try {
      res.json(await runNotify({ store: d.store, send: d.send, now: now() }));
    } catch (e) {
      console.error('The notification run failed', e);
      res.status(500).json({ error: 'The notification run failed' });
    }
  };
  // Express 4 ignores the promise a handler returns: handle it here, so a throw outside the try gets the same 500
  // (when the response has not started) instead of an unhandled rejection
  const handle = (req: Request, res: Response): void => {
    run(req, res).catch((e: unknown) => {
      console.error('The notification run failed', e);
      if (!res.headersSent) res.status(500).json({ error: 'The notification run failed' });
    });
  };
  app.post(NOTIFY_ROUTE, handle);
  app.get(NOTIFY_ROUTE, handle);
}
