import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import SettingsBackup from '../src/components/SettingsBackup';
import { BACKUP_FORMAT, applyBackup, backupFileName, backupText, changesOf, makeBackup, readBackup } from '../src/lib/backup';
import { DEFAULT_PREFS, type Prefs } from '../src/lib/calendar';
import { defaultNotificationSettings } from '../src/lib/notifySettings';

// RW.BACKUP: the user's own settings exported to one JSON file and imported from one. The file holds settings only (no
// key, token or credential); a file is read whole or refused with its reason, nothing changed. Fixture files in
// test/fixtures/backup.

const fixture = (name: string) => fs.readFileSync(path.join(import.meta.dirname, 'fixtures/backup', name), 'utf8');
/** good.json as the tests below read it: only the parts they reach into are named, the rest stays unknown. */
interface RawBackup {
  version: number;
  notifications: { quietHours: Record<string, unknown>; [key: string]: unknown };
  device: { prefs: { shown: Record<string, unknown>; [key: string]: unknown }; [key: string]: unknown };
  [key: string]: unknown;
}
const goodFile = (): RawBackup => JSON.parse(fixture('good.json')) as RawBackup;
const NOW = new Date('2026-12-12T08:30:00Z');
const prefs: Prefs = { ...DEFAULT_PREFS, shown: { ...DEFAULT_PREFS.shown, f3: false }, view: 'month', theme: 'dark' };
const notifications = defaultNotificationSettings('Europe/Budapest');

/** Every key in a JSON value, by its path with list indexes as []. */
function keyPaths(value: unknown, at = ''): string[] {
  if (Array.isArray(value)) return value.flatMap((v) => keyPaths(v, `${at}[]`));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => [`${at}${at ? '.' : ''}${k}`, ...keyPaths(v, `${at}${at ? '.' : ''}${k}`)]);
  return [];
}
/** Every text in a JSON value. */
const texts = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(texts) : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : [];

describe('the export', () => {
  it('holds this device\'s choices and the notification settings, and reads back as it was written', () => {
    const backup = makeBackup({ prefs, calApp: 'apple', notifications, now: NOW });
    expect(backup).toMatchObject({ format: BACKUP_FORMAT, version: 1, exportedAt: NOW.toISOString(), device: { prefs, calApp: 'apple' }, notifications });
    const text = backupText(backup);
    expect(text.endsWith('\n')).toBe(true);
    const read = readBackup(text);
    expect(read).toEqual({ ok: true, backup });
  });

  it('holds settings only: no key, token or credential, by key or by value', () => {
    const json = JSON.parse(backupText(makeBackup({ prefs, calApp: 'google', notifications, now: NOW }))) as { device: object; [key: string]: unknown };
    const keys = keyPaths(json);
    expect(keys.filter((k) => /key|token|secret|password|credential|auth|endpoint|p256dh|uid|email/i.test(k))).toEqual([]);
    expect(texts(json).filter((t) => /^(AIza|ya29\.|eyJ|sk-|-----BEGIN)|@/.test(t))).toEqual([]);
    // the known keys, and nothing more
    const top = Object.keys(json).sort();
    expect(top).toEqual(['device', 'exportedAt', 'format', 'notifications', 'version']);
    expect(Object.keys(json.device).sort()).toEqual(['calApp', 'prefs']);
  });

  it('signed out: the device\'s choices only', () => {
    const backup = makeBackup({ prefs, calApp: 'google', notifications: null, now: NOW });
    expect('notifications' in backup).toBe(false);
    expect(readBackup(backupText(backup))).toEqual({ ok: true, backup });
  });

  it('suggests a name by the local day', () => {
    expect(backupFileName(new Date(2026, 11, 3, 23, 59))).toBe('rawe-ceek-settings-2026-12-03.json');
  });
});

describe('the import', () => {
  it('reads a whole file, and one without the notification settings', () => {
    const good = readBackup(fixture('good.json'));
    expect(good.ok).toBe(true);
    if (!good.ok) return;
    expect(good.backup.device).toEqual({
      prefs: { shown: { f1: true, f2: true, f3: false, f1academy: true, wec: true, fe: false }, wecClass: 'lmgt3', hideWinners: true, view: 'list', menuOpen: false, theme: 'light' },
      calApp: 'outlook',
    });
    expect(good.backup.notifications?.series.fe).toEqual({ week: false, long: false, short: true, result: true });
    const deviceOnly = readBackup(fixture('device-only.json'));
    expect(deviceOnly.ok && deviceOnly.backup.notifications).toBeUndefined();
  });

  it.each([
    ['not-json.json', 'The file is not JSON.'],
    ['wrong-format.json', 'This is not a Rawe Ceek settings file.'],
    ['newer-version.json', 'The file was made by a newer version of the app (version 2); update the app first.'],
    // not unknown-key.json: .gitignore's *-key.json (the Firebase key files) kept that name out of the commit
    ['unknown-top-field.json', 'The file has unknown keys: apiKey.'],
    ['token-in-prefs.json', 'device.prefs has unknown keys: token.'],
    ['bad-value.json', 'device.prefs.view is not auto, month, weekend or list.'],
    ['bad-notify.json', 'notifications.leadShortMinutes holds a value the app cannot use.'],
  ])('refuses %s, saying why', (name, error) => {
    expect(readBackup(fixture(name))).toEqual({ ok: false, error });
  });

  it('refuses other odd files: an old version, a list, a key hidden in the notification settings, a series it does not know', () => {
    const good = goodFile();
    expect(readBackup(JSON.stringify({ ...good, version: 0 }))).toEqual({ ok: false, error: "The file's version 0 is not one this app reads." });
    expect(readBackup('[]')).toEqual({ ok: false, error: 'This is not a Rawe Ceek settings file.' });
    const hidden = { ...good, notifications: { ...good.notifications, quietHours: { ...good.notifications.quietHours, token: 'x' } } };
    expect(readBackup(JSON.stringify(hidden))).toEqual({ ok: false, error: 'notifications.quietHours holds a value the app cannot use.' });
    const series = { ...good, device: { ...good.device, prefs: { ...good.device.prefs, shown: { ...good.device.prefs.shown, indycar: true } } } };
    expect(readBackup(JSON.stringify(series))).toEqual({ ok: false, error: 'device.prefs.shown has unknown series: indycar.' });
    const app = { ...good, device: { ...good.device, calApp: 'thunderbird' } };
    expect(readBackup(JSON.stringify(app))).toEqual({ ok: false, error: 'device.calApp is not google, apple or outlook.' });
  });

  it('lists what it would change, one line per setting, and nothing for the same settings', () => {
    const read = readBackup(fixture('good.json'));
    if (!read.ok) throw new Error(read.error);
    const changes = changesOf({ prefs: DEFAULT_PREFS, calApp: 'google', notifications }, read.backup);
    const what = changes.map((c) => c.what);
    expect(what).toEqual(expect.arrayContaining([
      'Formula 3 in the calendar', 'Formula E in the calendar', 'WEC class', 'View', 'Menu', 'Theme', 'Calendar app',
      'Notify Formula E: Monday 09:00: the week ahead', 'Notify Formula E: 1 day before', 'Reminders and results for', 'Quiet hours',
    ]));
    expect(changes.find((c) => c.what === 'Theme')).toEqual({ what: 'Theme', from: 'System', to: 'Light' });
    expect(changes.find((c) => c.what === 'Calendar app')).toEqual({ what: 'Calendar app', from: 'Google Calendar', to: 'Outlook.com' });
    expect(changes.find((c) => c.what === 'Quiet hours')).toEqual({ what: 'Quiet hours', from: 'off', to: '23:00 to 07:30' });
    // Hide winners is on in both: not listed
    expect(what).not.toContain('Hide winners');
    expect(changesOf({ prefs: read.backup.device.prefs, calApp: 'outlook', notifications: read.backup.notifications! }, read.backup)).toEqual([]);
    // signed out now: the notification settings are not compared
    expect(changesOf({ prefs: DEFAULT_PREFS, calApp: 'google', notifications: null }, read.backup).some((c) => c.what.startsWith('Notify'))).toBe(false);
  });

  it('reads Name the winners (resultNames, through RW.PRO-NIGHT.REVIEW1) when the file has it, and the default when it does not', () => {
    const named = makeBackup({ prefs, calApp: 'google', notifications: { ...notifications, resultNames: true }, now: NOW });
    expect(readBackup(backupText(named))).toEqual({ ok: true, backup: named });
    // good.json was made before the setting: read as off, and the confirm list says so to a user who has it on
    const read = readBackup(fixture('good.json'));
    if (!read.ok) throw new Error(read.error);
    expect('resultNames' in goodFile().notifications).toBe(false);
    expect(read.backup.notifications?.resultNames).toBe(false);
    const changes = changesOf({ prefs: read.backup.device.prefs, calApp: 'outlook', notifications: { ...read.backup.notifications!, resultNames: true } }, read.backup);
    expect(changes).toEqual([{ what: 'Name the winners in result notifications', from: 'on', to: 'off' }]);
    const good = goodFile();
    const bad ={ ...good, notifications: { ...good.notifications, resultNames: 'yes' } };
    expect(readBackup(JSON.stringify(bad))).toEqual({ ok: false, error: 'notifications.resultNames holds a value the app cannot use.' });
  });

  it('applies on confirm: this device\'s choices, and the notification settings only when signed in', () => {
    const read = readBackup(fixture('good.json'));
    if (!read.ok) throw new Error(read.error);
    const setPrefs = vi.fn();
    const setCalApp = vi.fn();
    const saveNotifications = vi.fn();
    expect(applyBackup(read.backup, { setPrefs, setCalApp, saveNotifications })).toEqual({ notifications: 'applied' });
    expect(setPrefs).toHaveBeenCalledWith(read.backup.device.prefs);
    expect(setCalApp).toHaveBeenCalledWith('outlook');
    expect(saveNotifications).toHaveBeenCalledWith(read.backup.notifications);
    expect(applyBackup(read.backup, { setPrefs, setCalApp })).toEqual({ notifications: 'sign in first' });
    const deviceOnly = readBackup(fixture('device-only.json'));
    if (!deviceOnly.ok) throw new Error(deviceOnly.error);
    expect(applyBackup(deviceOnly.backup, { setPrefs, setCalApp, saveNotifications })).toEqual({ notifications: 'not in the file' });
    expect(saveNotifications).toHaveBeenCalledTimes(1);
  });
});

describe('the About page\'s section', () => {
  it('offers Export settings and Import settings, and says the file holds no secrets', () => {
    const html = renderToString(createElement(SettingsBackup));
    expect(html).toContain('Your settings');
    expect(html).toContain('Export settings');
    expect(html).toContain('Import settings');
    expect(html).toContain('accept="application/json,.json"');
    expect(html).toContain('holds no key, token or');
  });
});
