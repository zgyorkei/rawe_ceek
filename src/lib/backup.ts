import { DEFAULT_PREFS, type Prefs } from './calendar';
import { CAL_APPS, type CalApp } from './calSync';
import { SERIES_IDS, SERIES_NAMES, SESSION_KINDS, isSeriesId, type SessionKind } from './ids';
import { NOTIFY_KINDS, NOTIFY_KIND_LABELS, normaliseSettings, type NotificationSettings } from './notifySettings';
import { THEME_CHOICES, THEME_LABELS } from './theme';

// RW.BACKUP (the Chrome parity gap RW.CHROME-PARITY found: "Neither has one ... the user's own data is the notification
// settings (Firestore) and this device's preferences"): the user's own settings as one JSON file, and that file read
// back. The file holds settings only: this device's choices (the shown series and the WEC class, Hide winners, the
// view, the rail, the theme, the calendar app) and, when signed in, the notification settings. Never a key, a token, a
// push subscription or a credential: every value is one of a known set (a choice, a switch, a time, a zone), and a file
// with any other key or value is refused whole, with the reason, before anything changes.

export const BACKUP_FORMAT = 'rawe-ceek-settings';
export const BACKUP_VERSION = 1;

export interface SettingsBackup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  /** When the file was made (ISO). */
  exportedAt: string;
  /** This device's choices, kept on the device (rw.prefs.v1 and rw.calapp.v1). */
  device: { prefs: Prefs; calApp: CalApp };
  /** The notification settings (settings/notifications), the same for every device; absent when made signed out. */
  notifications?: NotificationSettings;
}

/** The settings as they are now, as a file's contents. */
export function makeBackup(input: { prefs: Prefs; calApp: CalApp; notifications: NotificationSettings | null; now: Date }): SettingsBackup {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: input.now.toISOString(),
    device: { prefs: structuredClone(input.prefs), calApp: input.calApp },
    ...(input.notifications ? { notifications: structuredClone(input.notifications) } : {}),
  };
}

/** The file's text: the backup, indented, with a closing newline. */
export const backupText = (backup: SettingsBackup): string => `${JSON.stringify(backup, null, 2)}\n`;

/** The file's suggested name, by the local day: rawe-ceek-settings-2026-12-12.json. */
export function backupFileName(now: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `rawe-ceek-settings-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.json`;
}

export type BackupReading = { ok: true; backup: SettingsBackup } | { ok: false; error: string };

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const PREF_KEYS = ['shown', 'wecClass', 'hideWinners', 'view', 'menuOpen', 'theme'] as const;
const VIEWS: readonly Prefs['view'][] = ['auto', 'month', 'weekend', 'list'];
const WEC_CLASSES: readonly Prefs['wecClass'][] = ['hypercar', 'lmgt3'];
const NOTIFY_KEYS = ['timeZone', 'quietHours', 'week', 'leadLongMinutes', 'leadShortMinutes', 'sessionTypes', 'series'] as const;
// Keys a version 1 file may leave out: resultNames came with RW.SYNC.F2-RESULT-NO-NAME (through RW.PRO-NIGHT.REVIEW1)
// after the format was set; a file without it is read with the default (off), which the confirm list shows.
const NOTIFY_OPTIONAL = ['resultNames'] as const;

/** Keys a record has beyond the known ones. */
const unknownKeys = (o: Record<string, unknown>, known: readonly string[]) => Object.keys(o).filter((k) => !known.includes(k));

/** Two plain JSON values the same (key order aside). */
function same(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (isRecord(a) || isRecord(b)) {
    if (!isRecord(a) || !isRecord(b)) return false;
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].every((k) => same(a[k], b[k]));
  }
  return Object.is(a, b);
}

function readPrefs(raw: unknown): Prefs | string {
  if (!isRecord(raw)) return 'device.prefs is not a record';
  const extra = unknownKeys(raw, PREF_KEYS);
  if (extra.length) return `device.prefs has unknown keys: ${extra.join(', ')}`;
  const missing = PREF_KEYS.filter((k) => !(k in raw));
  if (missing.length) return `device.prefs lacks ${missing.join(', ')}`;
  const { shown, wecClass, hideWinners, view, menuOpen, theme } = raw;
  if (!isRecord(shown)) return 'device.prefs.shown is not a record';
  const badSeries = Object.keys(shown).filter((k) => !isSeriesId(k));
  if (badSeries.length) return `device.prefs.shown has unknown series: ${badSeries.join(', ')}`;
  if (Object.values(shown).some((v) => typeof v !== 'boolean')) return 'device.prefs.shown holds a value that is not true or false';
  if (!WEC_CLASSES.includes(wecClass as Prefs['wecClass'])) return 'device.prefs.wecClass is not hypercar or lmgt3';
  if (typeof hideWinners !== 'boolean') return 'device.prefs.hideWinners is not true or false';
  if (!VIEWS.includes(view as Prefs['view'])) return 'device.prefs.view is not auto, month, weekend or list';
  if (typeof menuOpen !== 'boolean') return 'device.prefs.menuOpen is not true or false';
  if (!(THEME_CHOICES as readonly unknown[]).includes(theme)) return 'device.prefs.theme is not system, light or dark';
  return {
    shown: { ...DEFAULT_PREFS.shown, ...(shown as Partial<Prefs['shown']>) },
    wecClass: wecClass as Prefs['wecClass'],
    hideWinners,
    view: view as Prefs['view'],
    menuOpen,
    theme: theme as Prefs['theme'],
  };
}

function readNotifications(raw: unknown): NotificationSettings | string {
  if (!isRecord(raw)) return 'notifications is not a record';
  const extra = unknownKeys(raw, [...NOTIFY_KEYS, ...NOTIFY_OPTIONAL]);
  if (extra.length) return `notifications has unknown keys: ${extra.join(', ')}`;
  const missing = NOTIFY_KEYS.filter((k) => !(k in raw));
  if (missing.length) return `notifications lacks ${missing.join(', ')}`;
  // Read as the sender reads it; anything it would replace with a default is a value it cannot use
  const read = normaliseSettings(raw);
  const given = [...NOTIFY_KEYS, ...NOTIFY_OPTIONAL.filter((k) => k in raw)];
  for (const key of given) if (!same(read[key], raw[key])) return `notifications.${key} holds a value the app cannot use`;
  return read;
}

/** A file read back: the backup, or why it is refused (nothing is changed then). */
export function readBackup(text: string): BackupReading {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'The file is not JSON.' };
  }
  if (!isRecord(raw) || raw.format !== BACKUP_FORMAT) return { ok: false, error: 'This is not a Rawe Ceek settings file.' };
  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version)) return { ok: false, error: 'The file has no version.' };
  if (raw.version > BACKUP_VERSION) return { ok: false, error: `The file was made by a newer version of the app (version ${raw.version}); update the app first.` };
  if (raw.version !== BACKUP_VERSION) return { ok: false, error: `The file's version ${raw.version} is not one this app reads.` };
  const extra = unknownKeys(raw, ['format', 'version', 'exportedAt', 'device', 'notifications']);
  if (extra.length) return { ok: false, error: `The file has unknown keys: ${extra.join(', ')}.` };
  if (typeof raw.exportedAt !== 'string' || Number.isNaN(Date.parse(raw.exportedAt))) return { ok: false, error: 'The file has no time it was made.' };
  if (!isRecord(raw.device)) return { ok: false, error: 'The file has no device settings.' };
  const deviceExtra = unknownKeys(raw.device, ['prefs', 'calApp']);
  if (deviceExtra.length) return { ok: false, error: `device has unknown keys: ${deviceExtra.join(', ')}.` };
  const prefs = readPrefs(raw.device.prefs);
  if (typeof prefs === 'string') return { ok: false, error: `${prefs}.` };
  const calApp = raw.device.calApp;
  if (!CAL_APPS.some((a) => a.id === calApp)) return { ok: false, error: 'device.calApp is not google, apple or outlook.' };
  let notifications: NotificationSettings | undefined;
  if (raw.notifications !== undefined) {
    const read = readNotifications(raw.notifications);
    if (typeof read === 'string') return { ok: false, error: `${read}.` };
    notifications = read;
  }
  return {
    ok: true,
    backup: { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: raw.exportedAt, device: { prefs, calApp: calApp as CalApp }, ...(notifications ? { notifications } : {}) },
  };
}

/** One setting the import changes, as the confirm list shows it. */
export interface SettingChange {
  what: string;
  from: string;
  to: string;
}

const onOff = (b: boolean | undefined) => (b ? 'on' : 'off');
const shownWord = (b: boolean) => (b ? 'shown' : 'hidden');
const VIEW_LABELS: Record<Prefs['view'], string> = { auto: 'Auto', month: 'Month', weekend: 'Weekend', list: 'List' };
const WEC_LABELS: Record<Prefs['wecClass'], string> = { hypercar: 'Hypercar', lmgt3: 'LMGT3' };
const calAppLabel = (id: CalApp) => CAL_APPS.find((a) => a.id === id)?.label ?? id;
const sessionList = (kinds: readonly SessionKind[]) => (kinds.length ? SESSION_KINDS.filter((k) => kinds.includes(k)).join(', ') : 'none');

/**
 * What applying the backup changes, one line per setting that differs. The notification settings are compared only when
 * both sides have them (signed in now, and in the file).
 */
export function changesOf(current: { prefs: Prefs; calApp: CalApp; notifications: NotificationSettings | null }, backup: SettingsBackup): SettingChange[] {
  const out: SettingChange[] = [];
  const add = (what: string, from: string, to: string) => {
    if (from !== to) out.push({ what, from, to });
  };
  const a = current.prefs;
  const b = backup.device.prefs;
  for (const id of SERIES_IDS) add(`${SERIES_NAMES[id]} in the calendar`, shownWord(a.shown[id]), shownWord(b.shown[id]));
  add('WEC class', WEC_LABELS[a.wecClass], WEC_LABELS[b.wecClass]);
  add('Hide winners', onOff(a.hideWinners), onOff(b.hideWinners));
  add('View', VIEW_LABELS[a.view], VIEW_LABELS[b.view]);
  add('Menu', a.menuOpen ? 'open' : 'folded', b.menuOpen ? 'open' : 'folded');
  add('Theme', THEME_LABELS[a.theme], THEME_LABELS[b.theme]);
  add('Calendar app', calAppLabel(current.calApp), calAppLabel(backup.device.calApp));
  const n = current.notifications;
  const m = backup.notifications;
  if (n && m) {
    for (const id of SERIES_IDS) for (const k of NOTIFY_KINDS) add(`Notify ${SERIES_NAMES[id]}: ${NOTIFY_KIND_LABELS[k]}`, onOff(n.series[id]?.[k]), onOff(m.series[id]?.[k]));
    add('Reminders and results for', sessionList(n.sessionTypes), sessionList(m.sessionTypes));
    add('Name the winners in result notifications', onOff(n.resultNames), onOff(m.resultNames));
    add('Notification time zone', n.timeZone, m.timeZone);
    add('Weekly schedule', `day ${n.week.weekday} at ${n.week.time}`, `day ${m.week.weekday} at ${m.week.time}`);
    add('Early reminder', `${n.leadLongMinutes} min before`, `${m.leadLongMinutes} min before`);
    add('Late reminder', `${n.leadShortMinutes} min before`, `${m.leadShortMinutes} min before`);
    add('Quiet hours', n.quietHours.enabled ? `${n.quietHours.start} to ${n.quietHours.end}` : 'off', m.quietHours.enabled ? `${m.quietHours.start} to ${m.quietHours.end}` : 'off');
  }
  return out;
}

/** Where an applied backup goes: this device's stores, and the notification settings when signed in. */
export interface ApplyTargets {
  setPrefs: (prefs: Prefs) => void;
  setCalApp: (app: CalApp) => void;
  /** Absent when signed out: the file's notification settings are then left as they are. */
  saveNotifications?: (settings: NotificationSettings) => void;
}

/** Applies a read backup; says whether its notification settings were applied, or were left for want of a sign-in. */
export function applyBackup(backup: SettingsBackup, to: ApplyTargets): { notifications: 'applied' | 'not in the file' | 'sign in first' } {
  to.setPrefs(structuredClone(backup.device.prefs));
  to.setCalApp(backup.device.calApp);
  if (!backup.notifications) return { notifications: 'not in the file' };
  if (!to.saveNotifications) return { notifications: 'sign in first' };
  to.saveNotifications(structuredClone(backup.notifications));
  return { notifications: 'applied' };
}
