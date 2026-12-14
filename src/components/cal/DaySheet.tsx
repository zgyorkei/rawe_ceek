import { artOf, pictureCredit } from '../../lib/circuitArt';
import { daySessions, weekendDays, weekendOfEntry, type DayItem, type Weekend } from '../../lib/calendar';
import type { SyncMeta } from '../../lib/raceData';
import { SERIES } from '../../lib/series';
import { fmtDay, fmtLongDay, zoneName } from '../../lib/time';
import ExternalLink from '../ExternalLink';
import { Flag, Place, SessionRow, SideCar, TrackBg, seriesStyle, useCal } from './Bits';
import { CloseButton, Sheet } from './Sheet';
import { WeatherBlock } from './Weather';

// The day's detail (the user's words, 26 Nov 2026: "clicking the day opens the program in a detail popup, with live
// weather info from the location"): the program per series with both clocks and the results controls, the weather of
// each venue racing that day, the weekend's other days, and the sources with when each was last read.

const stamp = (iso: string | undefined) => (iso ? `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC` : 'not known');

export function DaySheet({ day, items, weekend, meta, onClose, onDay }: { day: string; items: DayItem[]; weekend: Weekend | null; meta: SyncMeta | null; onClose: () => void; onDay: (day: string) => void }) {
  const { now, viewerZone, weekends } = useCal();
  const lead = items[0] ?? weekend?.entries[0];
  if (!lead) return null;
  const venues = [...new Map(items.map((i) => [i.round.circuitKey ?? i.round.city, i])).values()];
  const w = weekend ?? weekendOfEntry(weekends, lead);
  const art = artOf(lead.round);
  const titleId = `day-${day}`;
  return (
    <Sheet label={`${fmtLongDay(day)}, ${lead.round.name}`} onClose={onClose} className="day">
      <header className="ph" style={seriesStyle(lead.series)}>
        <TrackBg round={lead.round} series={lead.series} />
        <div className="pl">
          <Flag code={lead.round.countryCode} />
          <Place round={lead.round} />
        </div>
        <h2 className="rn" id={titleId}>{lead.round.name}</h2>
        <p className="pd">{fmtLongDay(day)}, {lead.round.circuitName}</p>
        <CloseButton onClose={onClose} />
      </header>
      <div className="pbody">
        <section className="prog">
          <h3>Program</h3>
          <p className="clk">Your time ({zoneName(viewerZone)}) big, the track&rsquo;s time small.</p>
          {items.length === 0 && <p className="empty">No session of the shown series on this day.</p>}
          {items.map((item) => (
            <div key={`${item.series}-${item.round.round}`} className={`ps ser-${item.series}`} style={seriesStyle(item.series)}>
              <div className="psh">
                <SideCar series={item.series} />
                <b>{SERIES[item.series].name}</b>
                <em>Round {item.round.round}{item.round.city !== lead.round.city ? `, ${item.round.city}` : ''}</em>
              </div>
              <ul className="sl">{item.sessions.map((s) => <SessionRow key={s.id} item={item} session={s} variant="pop" />)}</ul>
            </div>
          ))}
        </section>
        {venues.map((v) => (
          <WeatherBlock key={v.round.circuitKey ?? v.round.city} round={v.round} day={day} sessions={daySessions(items.filter((i) => (i.round.circuitKey ?? i.round.city) === (v.round.circuitKey ?? v.round.city))).map((x) => x.session)} now={now} />
        ))}
        {w && (
          <section className="also">
            <h3>This weekend</h3>
            <div className="days">
              {weekendDays(w).map((d) => (
                <button key={d} type="button" className={d === day ? 'on' : undefined} aria-pressed={d === day} onClick={() => onDay(d)}>{fmtDay(d)}</button>
              ))}
            </div>
            {w.entries.length > 1 && (
              <p className="also-l">
                Racing here: {w.entries.map((e) => `${SERIES[e.series].name} round ${e.round.round}`).join(', ')}.
              </p>
            )}
          </section>
        )}
        <footer className="pf">
          {(w?.entries ?? items).map((e) => (
            <p key={`${e.series}-${e.round.round}`}>
              {SERIES[e.series].name}: <ExternalLink href={e.round.source.url}>{e.round.source.name}</ExternalLink>, read {stamp(e.round.source.fetchedAt)}.
            </p>
          ))}
          {meta && <p>Last sync of the desktop service: {stamp(meta.lastSyncAt)}.</p>}
          {art?.outline && <p>Track outline: <ExternalLink href={art.outline.page}>{art.outline.source}</ExternalLink>, recoloured.</p>}
          {art?.picture && (
            <p>
              Corner: {art.corner}. Picture: <ExternalLink href={art.picture.page}>{pictureCredit(art.picture)}</ExternalLink>
              {art.picture.licenceUrl && <> (<ExternalLink href={art.picture.licenceUrl}>licence</ExternalLink>)</>}
            </p>
          )}
          {art && !art.picture && art.corner && <p>Corner: {art.corner} (no free picture of it yet).</p>}
        </footer>
      </div>
    </Sheet>
  );
}
