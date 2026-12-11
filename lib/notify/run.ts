// RW.NOTIFY: one run of the sender. It reads the settings, this season's documents, the results of the sessions that
// just finished and the record of what went; plans; writes the record BEFORE it sends (a second run that starts
// meanwhile finds the keys taken, and a crash after the write sends nothing twice); sends each notification to every
// device; and gives a key back to the record when no device took it (every push failed), so the next run tries again.
// The store and the sender come in: Firestore and pwa-kit/push/server on Vercel, fakes in the tests.
import type { ResultDoc, SeasonDoc, SeriesId } from '../../src/lib/raceData.js';
import { SERIES_IDS } from '../../src/lib/ids.js';
import { normaliseSettings } from '../../src/lib/notifySettings.js';
import { ledgerOf, plan, planResultReads, recorded, resultKey, wallClock, type Notice } from './plan.js';

export interface NotifyStore {
  /** settings/notifications as stored, or null. */
  settings(): Promise<unknown>;
  season(series: SeriesId, year: number): Promise<SeasonDoc | null>;
  result(series: SeriesId, year: number, sessionId: string): Promise<ResultDoc | null>;
  /** The record of what went, as stored, or null. */
  ledger(): Promise<unknown>;
  saveLedger(ledger: { sent: { key: string; at: number }[]; week?: string }): Promise<void>;
}

/** What came of one notification sent to every device. */
export interface SendSummary {
  devices: number;
  sent: number;
  gone: number;
  failed: number;
}

export type NotifySend = (notice: Notice) => Promise<SendSummary>;

export interface RunSummary {
  at: string;
  quiet: boolean;
  due: number;
  sent: string[];
  /** Due, but no device took them: back in the queue for the next run. */
  retry: string[];
  /** Due, with no device to send to: they count as gone, as there is nobody to tell. */
  noDevice: string[];
  devices: number;
}

/** The season years a run reads: the year of yesterday to the year a week from now, in the settings' zone. */
export function yearsOf(now: number, timeZone: string): number[] {
  const from = Number(wallClock(now - 2 * 24 * 60 * 60 * 1000, timeZone).date.slice(0, 4));
  const to = Number(wallClock(now + 8 * 24 * 60 * 60 * 1000, timeZone).date.slice(0, 4));
  return from === to ? [from] : [from, to];
}

export async function runNotify(o: { store: NotifyStore; send: NotifySend; now: number }): Promise<RunSummary> {
  const { store, send, now } = o;
  const settings = normaliseSettings(await store.settings());
  const years = yearsOf(now, settings.timeZone);
  const seasons = (await Promise.all(SERIES_IDS.flatMap((s) => years.map((y) => store.season(s, y))))).filter((d): d is SeasonDoc => !!d);
  const ledger = ledgerOf(await store.ledger());

  const reads = planResultReads({ now, settings, seasons, ledger });
  const results: Record<string, ResultDoc | null> = {};
  for (const r of reads) results[resultKey(r.series, r.season, r.sessionId)] = await store.result(r.series, r.season, r.sessionId);

  const p = plan({ now, settings, seasons, results, ledger });
  const summary: RunSummary = { at: new Date(now).toISOString(), quiet: p.quiet, due: p.notices.length, sent: [], retry: [], noDevice: [], devices: 0 };
  if (!p.notices.length && (!p.week || p.week === ledger.week)) return summary;

  // Taken first: the record says they went before any push leaves
  let after = recorded(ledger, p.notices.map((n) => n.key), now, p.week);
  await store.saveLedger(after);

  for (const notice of p.notices) {
    const r = await send(notice);
    summary.devices = Math.max(summary.devices, r.devices);
    if (r.sent > 0) summary.sent.push(notice.key);
    else if (r.devices === 0 || r.gone === r.devices) summary.noDevice.push(notice.key);
    else summary.retry.push(notice.key);
  }
  if (summary.retry.length) {
    after = { ...after, sent: after.sent.filter((s) => !summary.retry.includes(s.key)) };
    // the week's schedule that no device took is due again too
    const weekRetry = summary.retry.some((k) => k.startsWith('week:'));
    if (weekRetry) after = { sent: after.sent, ...(ledger.week ? { week: ledger.week } : {}) };
    await store.saveLedger(after);
  }
  return summary;
}
