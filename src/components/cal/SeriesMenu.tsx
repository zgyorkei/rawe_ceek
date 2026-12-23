import { NavLink } from 'react-router';
import type { Prefs } from '../../lib/calendar';
import type { DeviceEnv } from '../../lib/device';
import { menuPages } from '../../lib/nav';
import { prefsStore } from '../../lib/prefs';
import { SERIES_LIST } from '../../lib/series';
import { THEME_CHOICES, THEME_LABELS } from '../../lib/theme';
import { SideCar, seriesStyle } from './Bits';
import { CalAdd, CalSyncPanel } from './CalSync';

// The series menu (the user's words, 26 Nov 2026: "hamburger menu, collapsible, allows switching between series";
// the pick on RW.DESIGN Q3: a persistent left rail with the cars and names, folded to the small car and the series code,
// a drawer from the left on a phone). Each row shows or hides its series; the WEC row has the Hypercar and LMGT3 switch.
// Each row has RW.CAL-SYNC's one-click button that adds the series to the user's own calendar; under the rows, all the
// series shown in one calendar and the calendar app the buttons open; then the theme (RW.THEME.LIGHT.MAKE: System by
// default, the device's own light or dark setting, live; Light or Dark overrides it on this device).
// RW.MENU.PAGES-IN-HAMBURGER (the user, 21 Dec 2026: "the series settings screen, about and the calendar should be
// accessible via the hamburger menu"): at the top, the Pages section: Calendar, Series settings, About, and This PC on a
// PC, the current page marked; a tap closes the drawer (onNavigate). The menu is on every page (PageFrame.tsx).

export function SeriesMenu({ prefs, id, onNavigate, env }: { prefs: Prefs; id: string; onNavigate?: () => void; env?: DeviceEnv }) {
  return (
    <nav className="menu" id={id} aria-label="Menu">
      <div className="pages">
        <div className="menu-h" id={`${id}-pages`}>Pages</div>
        <ul aria-labelledby={`${id}-pages`}>
          {menuPages(env).map((p) => (
            <li key={p.id}>
              <NavLink to={p.route} end={p.route === '/'} className="pg" onClick={onNavigate}>{p.label}</NavLink>
            </li>
          ))}
        </ul>
      </div>
      <div className="menu-h">Series</div>
      <ul>
        {SERIES_LIST.map((s) => {
          const on = prefs.shown[s.id];
          return (
            <li key={s.id} className={`si ${on ? 'on' : 'off'}`} style={seriesStyle(s.id)}>
              <button
                type="button"
                aria-pressed={on}
                title={`${s.name}: ${on ? 'shown' : 'hidden'}`}
                onClick={() => prefsStore.set((p) => ({ shown: { ...p.shown, [s.id]: !p.shown[s.id] } }))}
              >
                <span className="cw"><SideCar series={s.id} /></span>
                <span className="cd">{s.code}</span>
                <span className="nm">{s.name}</span>
                <span className="tg">{on ? 'shown' : 'hidden'}</span>
              </button>
              <CalAdd series={s.id} prefs={prefs} />
              {s.id === 'wec' && (
                <div className="cls" role="group" aria-label="WEC class">
                  {(['hypercar', 'lmgt3'] as const).map((c) => (
                    <button key={c} type="button" className={prefs.wecClass === c ? 'on' : undefined} aria-pressed={prefs.wecClass === c} onClick={() => prefsStore.set({ wecClass: c })}>
                      {c === 'hypercar' ? 'Hypercar' : 'LMGT3'}
                    </button>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <CalSyncPanel prefs={prefs} />
      <div className="theme">
        <div className="menu-h" id={`${id}-theme`}>Theme</div>
        <div className="thm" role="group" aria-labelledby={`${id}-theme`}>
          {THEME_CHOICES.map((t) => (
            <button key={t} type="button" className={prefs.theme === t ? 'on' : undefined} aria-pressed={prefs.theme === t} onClick={() => prefsStore.set({ theme: t })}>
              {THEME_LABELS[t]}
            </button>
          ))}
        </div>
        <p className="cal-note">System follows this device&apos;s light or dark setting. The choice is kept on this device only.</p>
      </div>
      <p className="menu-f">Unofficial. Not associated with the Formula 1 companies, the FIA, Ferrari, the LEGO Group, or any team, driver or series.</p>
    </nav>
  );
}
