import { leadOf, sessionShown, weekendDays, weekendsNow, nextWeekend, type Weekend } from '../../lib/calendar';
import { SERIES } from '../../lib/series';
import { fmtDay, fmtRange } from '../../lib/time';
import { Flag, Place, SessionRow, ThreeQuarterCar, TrackBg, seriesStyle, useCal } from './Bits';
import { PhotoCredit } from './PhotoCredit';

// The weekend card (RW.RESEARCH 2.4 layout C, the user's pick on RW.DESIGN: the summary card on race weekends, two
// cards side by side on a PC when a second venue races, stacked on a phone; the header shows each series' car in the
// three-quarter view, RW.CARS.DESIGN Q5). Auto shows it while a weekend runs; chosen by hand it shows the next one.

function WeekendCard({ w }: { w: Weekend }) {
  const { prefs, openDay } = useCal();
  const lead = leadOf(w);
  const days = weekendDays(w);
  return (
    <article className="wcard" aria-label={`${lead.round.name}, ${lead.round.city}`}>
      <header className="wh">
        <TrackBg round={lead.round} series={lead.series} />
        <div className="wl">
          <Flag code={lead.round.countryCode} />
          <Place round={lead.round} />
        </div>
        <h2 className="rn">{lead.round.name}</h2>
        <span className="wd">{fmtRange(w.startDate, w.endDate)}</span>
        <PhotoCredit round={lead.round} variant="line" />
      </header>
      <div className="wser">
        {w.entries.map((e) => {
          const sessions = e.round.sessions.filter((s) => sessionShown(e.series, s, prefs.wecClass));
          const byDay = days.map((d) => ({ d, list: sessions.filter((s) => s.localDate === d).sort((a, b) => a.startUtc.localeCompare(b.startUtc)) })).filter((x) => x.list.length);
          return (
            <section key={`${e.series}-${e.round.round}`} className={`sb ser-${e.series}`} style={seriesStyle(e.series)}>
              <div className="sbh">
                <ThreeQuarterCar series={e.series} />
                <span className="sbt">
                  <b>{SERIES[e.series].name}</b>
                  <em>Round {e.round.round}{e.round.name !== lead.round.name ? `, ${e.round.name}` : ''}</em>
                </span>
              </div>
              <div className="sdays">
                {byDay.map(({ d, list }) => (
                  <div key={d} className="sd">
                    <h4><button type="button" onClick={() => openDay(d, w.key)}>{fmtDay(d)}</button></h4>
                    <ul className="sl">{list.map((s) => <SessionRow key={s.id} item={e} session={s} variant="card" />)}</ul>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
      <footer className="wf">
        <button type="button" className="pbtn" onClick={() => openDay(days.find((d) => d >= w.startDate) ?? w.startDate, w.key)}>Program and weather</button>
      </footer>
    </article>
  );
}

export function WeekendView({ weekends, today, chosen }: { weekends: Weekend[]; today: string; chosen: boolean }) {
  const now = weekendsNow(weekends, today);
  const next = nextWeekend(weekends, today);
  const cards = now.length ? now : next ? [next] : [];
  if (!cards.length) return <p className="empty">No weekend of the shown series is coming.</p>;
  return (
    <div className={`wk n${Math.min(cards.length, 3)}`}>
      {!now.length && chosen && <p className="autob soft">No race this weekend: the next one.</p>}
      <div className="cards">{cards.map((w) => <WeekendCard key={w.key} w={w} />)}</div>
    </div>
  );
}
