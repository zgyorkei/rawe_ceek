import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { applyBackup, backupFileName, backupText, changesOf, makeBackup, readBackup, type SettingChange, type SettingsBackup } from '../lib/backup';
import { calAppStore } from '../lib/calSync';
import { firebase, watchUser } from '../lib/firebase';
import { watchNotificationSettings } from '../lib/notifyDevice';
import type { NotificationSettings } from '../lib/notifySettings';
import { prefsStore } from '../lib/prefs';
import { saveNotificationSettings } from '../lib/raceData';

// RW.BACKUP: Export settings saves the user's own settings as one JSON file where the user picks (Chrome's save dialog
// on a PC; a download where the browser has none), and Import settings reads such a file, says what it would change,
// and applies it on Apply. The notification settings go in and out only while signed in (they are the account's);
// this device's choices always do. src/lib/backup.ts holds the format and its checks.

type FilePickerWindow = Window & {
  showSaveFilePicker?: (o: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<{
    createWritable(): Promise<{ write(data: Blob): Promise<void>; close(): Promise<void> }>;
  }>;
};

/** Saves the text as a file: the save dialog where there is one, else a download. Resolves false when the user cancels. */
async function saveFile(name: string, text: string): Promise<boolean> {
  const blob = new Blob([text], { type: 'application/json' });
  const w = window as FilePickerWindow;
  if (typeof w.showSaveFilePicker === 'function') {
    try {
      const handle = await w.showSaveFilePicker({ suggestedName: name, types: [{ description: 'Rawe Ceek settings', accept: { 'application/json': ['.json'] } }] });
      const out = await handle.createWritable();
      await out.write(blob);
      await out.close();
      return true;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return false;
      throw err;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

export default function SettingsBackup() {
  const fb = firebase();
  const [user, setUser] = useState<User | null>(null);
  const [notifications, setNotifications] = useState<NotificationSettings | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  const [pending, setPending] = useState<{ backup: SettingsBackup; changes: SettingChange[]; name: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => (fb ? watchUser(fb, setUser) : undefined), [fb]);
  useEffect(() => {
    if (!fb || !user) {
      setNotifications(null);
      return undefined;
    }
    return watchNotificationSettings(fb.db, (s) => setNotifications(s), () => setNotifications(null));
  }, [fb, user]);

  const current = () => ({ prefs: prefsStore.now(), calApp: calAppStore.now(), notifications });

  const onExport = async () => {
    const now = new Date();
    const backup = makeBackup({ ...current(), now });
    try {
      const saved = await saveFile(backupFileName(now), backupText(backup));
      setSaid(saved ? `Saved ${backupFileName(now)}${backup.notifications ? ', with the notification settings' : ' (sign in under Series settings to include the notification settings)'}.` : 'Not saved.');
    } catch (err) {
      setSaid(`Not saved: ${(err as Error).message}`);
    }
  };

  const onPick = async (file: File | undefined) => {
    setPending(null);
    if (!file) return;
    const read = readBackup(await file.text());
    if (fileRef.current) fileRef.current.value = '';
    if (!read.ok) {
      setSaid(`Not imported: ${read.error}`);
      return;
    }
    setSaid(null);
    setPending({ backup: read.backup, changes: changesOf(current(), read.backup), name: file.name });
  };

  const onApply = () => {
    if (!pending) return;
    const result = applyBackup(pending.backup, {
      setPrefs: (prefs) => prefsStore.set(prefs),
      setCalApp: (app) => calAppStore.set(app),
      ...(fb && user ? { saveNotifications: (s: NotificationSettings) => saveNotificationSettings(fb.db, s) } : {}),
    });
    const note = result.notifications === 'sign in first' ? ' The notification settings in the file were left as they are: sign in under Series settings and import again to take them.' : '';
    setSaid(`Imported ${pending.name}.${note}`);
    setPending(null);
  };

  return (
    <section className="backup" aria-labelledby="backup-title">
      <h2 id="backup-title">Your settings</h2>
      <p>
        Export saves this device&rsquo;s choices (the series shown, the view, the theme, the calendar app) and, while signed in, the notification
        settings, as one file. Import reads such a file, shows what it changes and applies it when you say so. The file holds no key, token or
        password.
      </p>
      <p className="backup-actions">
        <button type="button" onClick={() => void onExport()}>Export settings</button>{' '}
        <button type="button" onClick={() => fileRef.current?.click()}>Import settings</button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          aria-label="Settings file to import"
          data-backup-file=""
          onChange={(e) => void onPick(e.target.files?.[0])}
        />
      </p>
      {pending && (
        <div className="backup-confirm" role="dialog" aria-labelledby="backup-confirm-title">
          <h3 id="backup-confirm-title">Import {pending.name}?</h3>
          {pending.changes.length === 0 ? (
            <p>It holds the settings you have now: nothing would change.</p>
          ) : (
            <table className="backup-changes">
              <thead>
                <tr><th scope="col">Setting</th><th scope="col">Now</th><th scope="col">From the file</th></tr>
              </thead>
              <tbody>
                {pending.changes.map((c) => (
                  <tr key={c.what}><th scope="row">{c.what}</th><td>{c.from}</td><td>{c.to}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          {pending.backup.notifications && !user && <p>The file&rsquo;s notification settings need a sign-in (under Series settings); without one they are left as they are.</p>}
          <p>
            <button type="button" onClick={onApply} disabled={pending.changes.length === 0}>Apply</button>{' '}
            <button type="button" onClick={() => setPending(null)}>Cancel</button>
          </p>
        </div>
      )}
      {said && <p role="status">{said}</p>}
    </section>
  );
}
