import { useEffect, useState } from 'react';
import type { Db } from 'desktop-kit/sync';
import { SERIES_IDS, SERIES_NAMES, SESSION_KINDS, type SessionKind } from '../lib/ids';
import { deviceSupport, deviceZone, isOn, turnOff, turnOn, watchNotificationSettings } from '../lib/notifyDevice';
import { NOTIFY_KINDS, NOTIFY_KIND_LABELS, withSwitch, type NotificationSettings, type NotifyKind } from '../lib/notifySettings';
import { saveNotificationSettings } from '../lib/raceData';

// RW.NOTIFY: the notifications, on the Series page for the signed-in owner. This device's switch (pwa-kit/push asks
// for permission only on the tap), the four kinds per series (all on by default, as the user listed them), the kinds of
// session, and the zone the Monday schedule is read in. The settings are one document for every device.

const SESSION_LABELS: Readonly<Record<SessionKind, string>> = {
  practice: 'Practice',
  qualifying: 'Qualifying',
  'sprint-qualifying': 'Sprint qualifying',
  sprint: 'Sprint',
  race: 'Race',
  hyperpole: 'Hyperpole',
};

/** The grid's column heads: short, so the table fits a phone; the full label is each box's name. */
const SHORT: Readonly<Record<NotifyKind, string>> = { week: 'Monday', long: '1 day', short: '1 hour', result: 'Results' };

const SUPPORT_TEXT = {
  'ios-install': 'On iPhone and iPad, notifications reach only the app added to the Home Screen: About has the steps. Then open Rawe Ceek from the Home Screen and turn them on here.',
  'ios-old': 'This iPhone or iPad needs iOS 16.4 or later for notifications.',
  unsupported: 'This browser cannot take notifications from the app.',
  'not-configured': 'The site has no public VAPID key yet (VITE_VAPID_PUBLIC_KEY in the project settings on Vercel).',
  desktop: 'This window cannot take notifications: open the app from Chrome.',
} as const;

function DeviceSwitch({ db, owner }: { db: Db; owner: string }) {
  const support = deviceSupport();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (support !== 'ok') return undefined;
    let live = true;
    isOn().then((v) => { if (live) setOn(v); }).catch(() => { if (live) setOn(false); });
    return () => { live = false; };
  }, [support]);

  if (support !== 'ok') return <p className="notify-device">{SUPPORT_TEXT[support]}</p>;
  const flip = async () => {
    setBusy(true);
    setProblem(null);
    try {
      if (on) {
        await turnOff(db);
        setOn(false);
      } else {
        const r = await turnOn(db, owner);
        setOn(r === 'on');
        if (r === 'denied') setProblem('Notifications are blocked for this site: allow them in the browser’s site settings, then try again.');
      }
    } catch (err) {
      setProblem(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="notify-device">
      <p>
        This device: <strong>{on === null ? 'reading' : on ? 'on' : 'off'}</strong>{' '}
        <button type="button" className="pbtn" disabled={busy || on === null} onClick={() => void flip()}>
          {on ? 'Turn off on this device' : 'Turn on on this device'}
        </button>
      </p>
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}

export default function NotificationsPanel({ db, owner }: { db: Db; owner: string }) {
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => watchNotificationSettings(db, (s) => setSettings(s), (err) => setError(err.message)), [db]);

  const save = (next: NotificationSettings) => {
    setSettings(next);
    saveNotificationSettings(db, next);
  };
  const zone = deviceZone();

  return (
    <section className="notify" aria-labelledby="notify-title">
      <h2 id="notify-title">Notifications</h2>
      <DeviceSwitch db={db} owner={owner} />
      <p className="notify-note">
        Sent every 15 minutes by the site&rsquo;s schedule, so a notification can come up to about 30 minutes late: the 1 hour reminder goes 60 to 75
        minutes before the start and says the minutes left. Results come once the desktop service has fetched them.
      </p>
      {error && <p role="alert">{error}</p>}
      {!settings ? (
        <p>Reading the settings.</p>
      ) : (
        <>
          <table className="notify-grid">
            <thead>
              <tr>
                <th scope="col">Series</th>
                {NOTIFY_KINDS.map((k) => <th key={k} scope="col" title={NOTIFY_KIND_LABELS[k]}>{SHORT[k]}</th>)}
              </tr>
            </thead>
            <tbody>
              {SERIES_IDS.map((id) => (
                <tr key={id}>
                  <th scope="row">{SERIES_NAMES[id]}</th>
                  {NOTIFY_KINDS.map((k) => (
                    <td key={k}>
                      <input
                        type="checkbox"
                        aria-label={`${SERIES_NAMES[id]}: ${NOTIFY_KIND_LABELS[k]}`}
                        checked={settings.series[id]?.[k] === true}
                        onChange={(e) => save(withSwitch(settings, id, k, e.target.checked))}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <fieldset className="notify-kinds">
            <legend>Reminders and results for</legend>
            {SESSION_KINDS.map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={settings.sessionTypes.includes(k)}
                  onChange={(e) => save({ ...settings, sessionTypes: e.target.checked ? [...settings.sessionTypes, k] : settings.sessionTypes.filter((t) => t !== k) })}
                />{' '}
                {SESSION_LABELS[k]}
              </label>
            ))}
          </fieldset>
          <p>
            <label>
              <input type="checkbox" checked={settings.resultNames} onChange={(e) => save({ ...settings, resultNames: e.target.checked })} />{' '}
              Name the winners in result notifications
            </label>{' '}
            (off: the notification says only that the results are in, as the calendar hides winners by default)
          </p>
          <p>
            Times and the Monday schedule in <strong>{settings.timeZone}</strong>
            {settings.timeZone !== zone && (
              <>
                {' '}
                <button type="button" onClick={() => save({ ...settings, timeZone: zone })}>Use this device&rsquo;s zone ({zone})</button>
              </>
            )}
          </p>
        </>
      )}
    </section>
  );
}
