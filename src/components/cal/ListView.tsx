import { useEffect, useRef } from 'react';
import { leadOf, nextWeekend, sessionShown, type Weekend } from '../../lib/calendar';
import { SERIES } from '../../lib/series';
import { fmtRange } from '../../lib/time';
import { Flag, Place, SessionRow, TrackBg, seriesStyle, useCal } from './Bits';
import { PhotoCredit } from './PhotoCredit';

// The list (the user's words, 26 Nov 2026): the races one under the other in date order; a weekend's first tile has
// the track graphic, the flag, the city, the country and the race name, and the tiles after it are its sessions, day
// after day. It opens scrolled to the weekend now or next.

function WeekendBlock({ w, anchor }: { w: Weekend; anchor: boolean }) {
  const { prefs, openDay } = useCal();
  const lead = leadOf(w);
  const rows = w.entries
    .flatMap((item) => item.round.sessions.filter((s) => sessionShown(item.series, s, prefs.wecClass)).map((session) => ({ item, session })))
    .sort((a, b) => a.session.startUtc.localeCompare(b.session.startUtc));
  return (
    <section className="lg" data-anchor={anchor ? 'next' : undefined} aria-label={`${lead.round.name}, ${lead.round.city}`}>
      <div className="lh">
        <TrackBg round={lead.round} series={lead.series} />
        <div className="lt">
          <Flag code={lead.round.countryCode} />
          <Place round={lead.round} />
          <h3 className="rn">{lead.round.name}</h3>
          <span className="wd">{fmtRange(w.startDate, w.endDate)}</span>
          <span className="chips">
            {w.entries.map((e) => (
              <span key={`${e.series}-${e.round.round}`} className="sc" style={seriesStyle(e.series)}>
                {SERIES[e.series].code} R{e.round.round}
              </span>
            ))}
          </span>
          <PhotoCredit round={lead.round} variant="line" />
        </div>
      </div>
      <div className="lts">
        {rows.map(({ item, session }) => (
          <div key={`${item.series}-${session.id}`} className="lrow" onClick={() => openDay(session.localDate, w.key)}>
            <SessionRow item={item} session={session} variant="list" />
          </div>
        ))}
      </div>
      <button type="button" className="pbtn" onClick={() => openDay(rows[0]?.session.localDate ?? w.startDate, w.key)}>
        Program and weather
      </button>
    </section>
  );
}

export function ListView({ weekends, today }: { weekends: Weekend[]; today: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const next = nextWeekend(weekends, today);
  useEffect(() => {
    const el = ref.current?.querySelector('[data-anchor="next"]');
    if (el instanceof HTMLElement) el.scrollIntoView({ block: 'start' });
  }, [next?.key]);
  if (!weekends.length) return <p className="empty">No race of the shown series.</p>;
  return (
    <div className="list" ref={ref}>
      {weekends.map((w) => <WeekendBlock key={w.key} w={w} anchor={w.key === next?.key} />)}
    </div>
  );
}
