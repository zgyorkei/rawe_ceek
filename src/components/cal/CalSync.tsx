import { useState } from 'react';
import type { Prefs } from '../../lib/calendar';
import { CAL_APPS, LATEST_NOTE, REFRESH_NOTE, calAppStore, feedName, feedOrigin, feedPath, subscribeLink, useCalApp, useFeedSecret, type CalApp } from '../../lib/calSync';
import { FEED_SECRET_MIN, feedSecretStore } from '../../lib/feedSecret';
import { SERIES_IDS, SERIES_NAMES, type SeriesId } from '../../lib/ids';
import ExternalLink from '../ExternalLink';
import GoogleCal from './GoogleCal';

// RW.CAL-SYNC: one click puts a series (or all the series shown) into the user's own calendar as a subscription, which
// the calendar app fetches again by itself, so a moved session moves there too. Google's and Outlook.com's pages open
// in a Chrome tab (ExternalLink); a webcal:// link hands over to Apple Calendar or the Outlook app. The feed is private
// (RW.CAL-SYNC.FEED-PRIVATE): its link carries a secret the user pastes once on each device, kept on that device only,
// so the buttons wait for it and build the link here, never on the server.

const origin = () => (typeof location === 'undefined' ? null : feedOrigin(location));

function CalIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15" rx="1.5" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4M12 12.5v5M9.5 15h5" />
    </svg>
  );
}

function SubscribeLink({ app, href, label, className, children }: { app: CalApp; href: string; label: string; className: string; children: React.ReactNode }) {
  // a webcal:// link opens an app on this device, not another site: no new tab for it
  return app === 'apple' ? (
    <a className={className} href={href} aria-label={label} title={label}>{children}</a>
  ) : (
    <ExternalLink className={className} href={href} aria-label={label} title={label}>{children}</ExternalLink>
  );
}

const NO_SECRET = 'Paste your feed secret under Your calendar first: the calendar feed is private';

const appName = (app: CalApp) => CAL_APPS.find((a) => a.id === app)?.label ?? app;

/** The feed's secret, pasted once on this device (RAWE_FEED_SECRET on the server) and kept here only; never sent to the site. */
function FeedSecretField({ secret }: { secret: string | null }) {
  const [text, setText] = useState('');
  const [refused, setRefused] = useState(false);
  if (secret) {
    return (
      <div className="cal-app cal-secret">
        <span>Feed secret</span>
        <div>
          <em>Kept on this device</em>
          <button type="button" onClick={() => feedSecretStore.clear()}>Forget</button>
        </div>
      </div>
    );
  }
  return (
    <form
      className="cal-app cal-secret"
      onSubmit={(e) => {
        e.preventDefault();
        const ok = feedSecretStore.set(text);
        setRefused(!ok);
        if (ok) setText('');
      }}
    >
      <label>
        <span>Feed secret</span>
        <input type="password" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" spellCheck={false} placeholder="Paste it once per device" aria-invalid={refused} />
      </label>
      <button type="submit" disabled={!text.trim()}>Keep on this device</button>
      {refused && <small role="alert">That is not the secret: it is at least {FEED_SECRET_MIN} letters, digits, - or _.</small>}
    </form>
  );
}

/** The button beside a series in the rail: subscribe the user's calendar to that series. */
export function CalAdd({ series, prefs }: { series: SeriesId; prefs: Prefs }) {
  const app = useCalApp();
  const secret = useFeedSecret();
  const base = origin();
  const label = `Add ${SERIES_NAMES[series]} to ${appName(app)}`;
  if (!base || !secret) {
    return (
      <button type="button" className="cal-add" disabled aria-label={label} title={base ? NO_SECRET : "The calendar feeds need the site's public address: open the deployed site, or set VITE_PUBLIC_ORIGIN"}>
        <CalIcon />
      </button>
    );
  }
  const url = `${base}${feedPath(series, { wecClass: prefs.wecClass, secret })}`;
  return (
    <SubscribeLink app={app} href={subscribeLink(app, url, feedName(series))} label={label} className="cal-add">
      <CalIcon />
    </SubscribeLink>
  );
}

/** Under the series: all the series shown in one calendar, the app the buttons open, and how fresh it stays. */
export function CalSyncPanel({ prefs }: { prefs: Prefs }) {
  const app = useCalApp();
  const secret = useFeedSecret();
  const base = origin();
  const shown = SERIES_IDS.filter((id) => prefs.shown[id]);
  const url = base && secret ? `${base}${feedPath('all', { series: shown, wecClass: prefs.wecClass, secret })}` : null;
  return (
    <section className="cal-sync" aria-label="Your calendar">
      <div className="menu-h">Your calendar</div>
      <label className="cal-app">
        <span>Calendar app</span>
        <select value={app} onChange={(e) => calAppStore.set(e.target.value as CalApp)}>
          {CAL_APPS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </select>
      </label>
      <FeedSecretField secret={secret} />
      {url && shown.length > 0 ? (
        <SubscribeLink app={app} href={subscribeLink(app, url, feedName('all'))} label={`Add the ${shown.length} series shown to ${appName(app)}`} className="cal-all">
          <CalIcon />
          <span>Add my {shown.length === SERIES_IDS.length ? 'series' : `${shown.length} series`}</span>
        </SubscribeLink>
      ) : (
        <button type="button" className="cal-all" disabled>
          <CalIcon />
          <span>{!shown.length ? 'Show a series first' : !secret ? 'Paste the secret first' : 'Add my series'}</span>
        </button>
      )}
      <p className="cal-note">
        One click per series (the calendar button beside each), or all shown at once. The calendar fetches it again by itself, so a moved session moves there too; no results go in. {REFRESH_NOTE[app]} {LATEST_NOTE}
        {!base && ' The buttons need the site\'s public address: open the deployed site, or set VITE_PUBLIC_ORIGIN.'}
        {' The feed is private: its link holds the secret, which stays on this device.'}
      </p>
      <GoogleCal />
    </section>
  );
}
