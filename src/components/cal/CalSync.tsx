import type { Prefs } from '../../lib/calendar';
import { CAL_APPS, LATEST_NOTE, REFRESH_NOTE, calAppStore, feedName, feedOrigin, feedPath, subscribeLink, useCalApp, type CalApp } from '../../lib/calSync';
import { SERIES_IDS, SERIES_NAMES, type SeriesId } from '../../lib/ids';
import ExternalLink from '../ExternalLink';
import GoogleCal from './GoogleCal';

// RW.CAL-SYNC: one click puts a series (or all the series shown) into the user's own calendar as a subscription, which
// the calendar app fetches again by itself, so a moved session moves there too. Google's and Outlook.com's pages open
// in a Chrome tab (ExternalLink); a webcal:// link hands over to Apple Calendar or the Outlook app.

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

const appName = (app: CalApp) => CAL_APPS.find((a) => a.id === app)?.label ?? app;

/** The button beside a series in the rail: subscribe the user's calendar to that series. */
export function CalAdd({ series, prefs }: { series: SeriesId; prefs: Prefs }) {
  const app = useCalApp();
  const base = origin();
  const label = `Add ${SERIES_NAMES[series]} to ${appName(app)}`;
  if (!base) {
    return (
      <button type="button" className="cal-add" disabled aria-label={label} title="The calendar feeds need the site's public address: open the deployed site, or set VITE_PUBLIC_ORIGIN">
        <CalIcon />
      </button>
    );
  }
  const url = `${base}${feedPath(series, { wecClass: prefs.wecClass })}`;
  return (
    <SubscribeLink app={app} href={subscribeLink(app, url, feedName(series))} label={label} className="cal-add">
      <CalIcon />
    </SubscribeLink>
  );
}

/** Under the series: all the series shown in one calendar, the app the buttons open, and how fresh it stays. */
export function CalSyncPanel({ prefs }: { prefs: Prefs }) {
  const app = useCalApp();
  const base = origin();
  const shown = SERIES_IDS.filter((id) => prefs.shown[id]);
  const url = base ? `${base}${feedPath('all', { series: shown, wecClass: prefs.wecClass })}` : null;
  return (
    <section className="cal-sync" aria-label="Your calendar">
      <div className="menu-h">Your calendar</div>
      <label className="cal-app">
        <span>Calendar app</span>
        <select value={app} onChange={(e) => calAppStore.set(e.target.value as CalApp)}>
          {CAL_APPS.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}
        </select>
      </label>
      {url && shown.length > 0 ? (
        <SubscribeLink app={app} href={subscribeLink(app, url, feedName('all'))} label={`Add the ${shown.length} series shown to ${appName(app)}`} className="cal-all">
          <CalIcon />
          <span>Add my {shown.length === SERIES_IDS.length ? 'series' : `${shown.length} series`}</span>
        </SubscribeLink>
      ) : (
        <button type="button" className="cal-all" disabled>
          <CalIcon />
          <span>{shown.length ? 'Add my series' : 'Show a series first'}</span>
        </button>
      )}
      <p className="cal-note">
        One click per series (the calendar button beside each), or all shown at once. The calendar fetches it again by itself, so a moved session moves there too; no results go in. {REFRESH_NOTE[app]} {LATEST_NOTE}
        {!base && ' The buttons need the site\'s public address: open the deployed site, or set VITE_PUBLIC_ORIGIN.'}
      </p>
      <GoogleCal />
    </section>
  );
}
