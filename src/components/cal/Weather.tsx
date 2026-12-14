import { useEffect, useState } from 'react';
import { placeOf } from '../../lib/circuitArt';
import type { Round, Session } from '../../lib/raceData';
import { fmtDay, todayIn, zoned } from '../../lib/time';
import { CREDIT_URL, compass, hourWindow, loadWeather, sessionHour, wxKind, wxWords, type WeatherResult } from '../../lib/weather';
import ExternalLink from '../ExternalLink';

// The day sheet's weather (RW.RESEARCH 3.7, the user's pick on RW.DESIGN Q6: the hourly table as on A, plus wind):
// from one hour before the first session to one hour after the last, in track time, session hours marked.

// the colours are the theme's tokens (src/calendar.css, --wx-*), set as styles: an SVG stroke attribute cannot read them
const AMB = { stroke: 'var(--wx-sun)' };
const CY = { stroke: 'var(--wx-rain)' };
const GR = { stroke: 'var(--wx-cloud)' };

/** Thin line weather icons in the timing colours (design A). */
export function WxIcon({ code }: { code: number | null }) {
  const k = wxKind(code);
  const st = { fill: 'none', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const sun = (
    <g {...st} style={AMB}>
      <circle cx="16" cy="16" r="5" />
      <path d="M16 5v3M16 24v3M5 16h3M24 16h3M8.2 8.2l2.1 2.1M21.7 21.7l2.1 2.1M8.2 23.8l2.1-2.1M21.7 10.3l2.1-2.1" />
    </g>
  );
  const cloud = <path {...st} style={GR} d="M9 23a5 5 0 0 1 0-10 7 7 0 0 1 13.5-1.5A5.5 5.5 0 0 1 22 23z" />;
  const body = {
    clear: sun,
    partly: (<><g transform="translate(-4 -5) scale(.7)">{sun}</g><g transform="translate(2 3) scale(.88)">{cloud}</g></>),
    cloud,
    fog: (<>{cloud}<path {...st} style={GR} d="M7 25h18M10 28.5h12" /></>),
    rain: (<>{cloud}<path {...st} style={CY} d="M11 25l-1.5 4M16 25l-1.5 4M21 25l-1.5 4" /></>),
    storm: (<>{cloud}<path {...st} style={AMB} d="M17 21l-4 5h4l-2 4" /></>),
    snow: (<>{cloud}<g style={{ fill: 'var(--wx-snow)' }}><circle cx="11" cy="26.5" r="1.5" /><circle cx="16" cy="28.5" r="1.5" /><circle cx="21" cy="26.5" r="1.5" /></g></>),
  }[k];
  return (
    <svg className="wx" viewBox="0 0 32 32" role="img" aria-label={wxWords[k]}>
      {body}
    </svg>
  );
}

const round1 = (n: number | null) => (n === null ? 'n/a' : String(Math.round(n)));

export function WeatherBlock({ round, day, sessions, now }: { round: Round; day: string; sessions: Session[]; now: number }) {
  const place = placeOf(round);
  const today = todayIn(round.timeZone, now);
  const [res, setRes] = useState<WeatherResult | null>(null);
  useEffect(() => {
    let live = true;
    setRes(null);
    void loadWeather({ lat: place?.lat ?? null, long: place?.long ?? null, day, today }).then((r) => { if (live) setRes(r); });
    return () => { live = false; };
  }, [place?.lat, place?.long, day, today]);

  const title = <h3>Weather at {round.city}</h3>;
  if (!res) return <section className="wxs">{title}<p className="load">Reading the forecast.</p></section>;
  if (res.state === 'no-place') return <section className="wxs">{title}<p className="far">No coordinates for this circuit yet, so no weather.</p></section>;
  if (res.state === 'far') return <section className="wxs">{title}<p className="far">The forecast reaches 16 days ahead: it comes on {fmtDay(res.firstDay)}.</p>{credit}</section>;
  const w = res.weather;
  if (!w) return <section className="wxs">{title}<p className="far">The weather could not be read ({res.state === 'failed' ? res.message : ''}). It is tried again when the sheet opens next.</p>{credit}</section>;

  const win = hourWindow(sessions);
  const hours = win ? w.hours.filter((h) => h.t >= win.from && h.t <= win.to) : w.hours.filter((h) => zoned(h.t * 1000, round.timeZone).date === day);
  const pops = hours.map((h) => h.pop).filter((p): p is number => p !== null);
  const temps = hours.map((h) => h.temp).filter((t): t is number => t !== null);
  const gusts = hours.map((h) => h.gust).filter((g): g is number => g !== null);
  const asOf = zoned(w.fetchedAt, Intl.DateTimeFormat().resolvedOptions().timeZone).time;
  const badge = res.state === 'failed' || (res.state === 'ok' && res.stale)
    ? <span className="badge bad">as of {asOf}, the last call failed</span>
    : <span className="badge ok">{w.source === 'archive' ? 'modelled (archive)' : `forecast, read ${asOf}`}</span>;
  return (
    <section className="wxs">
      <h3>Weather at {round.city} {badge}</h3>
      <p className="wsum">
        <span>Temperature <b>{temps.length ? `${Math.round(Math.min(...temps))} to ${Math.round(Math.max(...temps))} °C` : 'n/a'}</b></span>
        <span>Rain chance up to <b>{pops.length ? `${Math.max(...pops)} %` : w.source === 'archive' ? 'not in the archive' : 'n/a'}</b></span>
        <span>Gusts up to <b>{gusts.length ? `${Math.round(Math.max(...gusts))} km/h` : 'n/a'}</b></span>
      </p>
      <table className="wxt">
        <caption className="vh">Hourly weather at the track, in track time</caption>
        <thead>
          <tr><th scope="col">Hour</th><th scope="col">Sky</th><th scope="col" className="n">Temp</th><th scope="col" className="n">Rain</th><th scope="col" className="n">Wind km/h</th></tr>
        </thead>
        <tbody>
          {hours.map((h) => {
            const ses = sessionHour(h.t, sessions);
            return (
              <tr key={h.t} className={ses ? 'ses' : undefined}>
                <th scope="row">{zoned(h.t * 1000, round.timeZone).time}{ses && <span className="vh"> session hour</span>}</th>
                <td><WxIcon code={h.code} /></td>
                <td className="n">{round1(h.temp)}°</td>
                <td className="n pp">{h.pop === null ? (h.rain !== null && h.rain > 0 ? `${h.rain} mm` : 'n/a') : <><span className="pb"><i style={{ width: `${Math.max(0, Math.min(100, h.pop))}%` }} /></span>{h.pop}%</>}</td>
                <td className="n">{round1(h.wind)}{h.gust !== null ? <small> g{Math.round(h.gust)}</small> : null} {compass(h.dir)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {credit}
    </section>
  );
}

const credit = (
  <p className="wnote">
    Hours are track time; shaded hours have a session; g is the gust. A model value for the circuit&rsquo;s grid cell, not a trackside sensor, and no
    asphalt temperature. Weather data by <ExternalLink href={CREDIT_URL}>Open-Meteo.com</ExternalLink>.
  </p>
);
