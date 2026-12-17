import { APP } from '../../app.config';
import { isSeriesId, SERIES_NAMES } from './ids';
import { ownServices, SYNC_SERVICE, type GoogleCalRun, type GoogleCalStatus, type GoogleWriteNowResult, type ServiceHealth } from './localService';

// RW.CAL-SYNC.GOOGLE-API: the lines of the calendar panel's "Google Calendar" part, the same in the desktop app and the
// Chrome app (one page, D13). The writer runs in the data sync's service (service/sync/google.mjs), so it answers only
// on the PC that holds the lease; on any other device the part says where it runs.

/** The setup page in the repository, named in the part (the site does not serve it). */
export const GOOGLE_SETUP_DOC = 'docs/GOOGLE-CALENDAR-SETUP.md';

const CLIP = 240;
const clip = (s: string) => (s.length > CLIP ? `${s.slice(0, CLIP - 3)}...` : s);
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const seriesName = (id: string) => (isSeriesId(id) ? SERIES_NAMES[id] : id);
const listed = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}` : xs[0] ?? '');

/** A date and time in the reader's own zone. */
export const localWhen = (iso: string) => new Date(iso).toLocaleString();

/** Where the writer is, from the service's health: here (ask its status), or a sentence saying why not. */
export type GooglePlace = { kind: 'asking' } | { kind: 'here' } | { kind: 'away'; text: string };

export function googlePlace(health: ServiceHealth | null | undefined): GooglePlace {
  if (health === undefined) return { kind: 'asking' };
  if (health === null) {
    return {
      kind: 'away',
      text: `It runs in ${APP.name}'s local service on your PC, which does not answer here (on a phone that is expected). ${GOOGLE_SETUP_DOC} sets it up.`,
    };
  }
  if (!ownServices(health).some((s) => s.name === SYNC_SERVICE)) return { kind: 'away', text: `The sync (${SYNC_SERVICE}) is not added on this PC: the writing runs with it.` };
  if (health.app?.holdsLease !== true) {
    const holder = health.app?.holder?.name;
    return {
      kind: 'away',
      text: holder
        ? `It runs with the sync on ${holder}: its status and Write now are in this panel there.`
        : 'It runs with the sync on the PC that holds the lease, and none holds it yet.',
    };
  }
  return { kind: 'here' };
}

/** The first line: on, or off and why. */
export function googleCalHead(s: GoogleCalStatus): string {
  return s.on ? 'Google Calendar: on' : `Google Calendar: off (${s.why ?? 'not set up on this PC'})`;
}

/** What it writes, while it is on. */
export function googleWhatLine(s: GoogleCalStatus): string | null {
  if (!s.on) return null;
  const names = s.series.map((id) => (id === 'wec' ? `${seriesName(id)} (${s.wecClass === 'lmgt3' ? 'LMGT3' : 'Hypercar'})` : seriesName(id)));
  return `${listed(names)}, each in a calendar of its own, every ${s.everyMinutes} minutes and after each sync. No results go in.`;
}

const BY: Record<GoogleCalRun['trigger'], string> = { schedule: '', 'after-sync': ', after the sync', 'write-now': ', by Write now' };

/** The last write: when it ended and what it changed. */
export function googleRunLine(run: GoogleCalRun | null, when: (iso: string) => string = localWhen): string {
  if (!run) return 'Last write: none yet.';
  const changed = run.added + run.moved + run.cancelled;
  const what = changed ? `${run.added} added, ${run.moved} moved, ${run.cancelled} cancelled` : run.ok ? 'nothing to change' : 'nothing written';
  const made = run.calendarsMade.length ? `, ${plural(run.calendarsMade.length, 'calendar')} made` : '';
  const more = run.more ? ', more in the next run' : '';
  const errors = run.errors.length ? `, ${plural(run.errors.length, 'error')}` : '';
  return `Last write: ${when(run.endedAt)}, ${what}${made}${more}${errors}${BY[run.trigger]}.`;
}

/** The last error of any write, kept until a later one. */
export function googleErrorLine(s: GoogleCalStatus, when: (iso: string) => string = localWhen): string {
  return s.lastError ? `Last error: ${when(s.lastError.at)}: ${clip(s.lastError.message)}` : 'Last error: none.';
}

/** What Write now got, once it is pressed. */
export function googleAskedLine(r: GoogleWriteNowResult | null): string | null {
  if (r === 'started') return 'Writing now.';
  if (r === 'running') return 'A write is under way already.';
  if (r === 'off') return 'It is off on this PC.';
  if (r === 'unreachable') return 'The service did not answer.';
  return null;
}
