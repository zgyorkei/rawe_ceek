import { useMemo } from 'react';
import { daySessions, type DayItem } from '../../lib/calendar';
import { SERIES } from '../../lib/series';
import { fmtLongDay, monthGrid, monthOf } from '../../lib/time';
import { artOf } from '../../lib/circuitArt';
import { Flag, Place, SessionRow, TrackBg, seriesStyle, useCal } from './Bits';
import { PhotoCredit } from './PhotoCredit';

// The month (RW.RESEARCH 2.4 and the user's pick A on RW.DESIGN): on a wide window full day cells, each race day with
// the flag, the city and the country on one row, the race name under it, the track outline and the faded corner
// picture behind, and the day's sessions one by one bottom left with their results control. On a narrow window a
// compact month (flag and series dots) and the selected day as a large card under it.

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** Session rows a wide cell lists before "+ n more" (the design's density, RW.DESIGN Q11). */
export const CELL_MAX = 5;

interface MonthProps {
  month: string;
  today: string;
  index: Map<string, DayItem[]>;
}

/** The day's leading round (the menu's order: Formula 1 first) and the other venues racing that day. */
function leadAndOthers(items: DayItem[]) {
  const lead = items[0];
  const others = items.filter((i) => i.round.circuitKey !== lead.round.circuitKey || i.round.city !== lead.round.city);
  return { lead, others };
}

function DayContent({ day, items, card = false }: { day: string; items: DayItem[]; card?: boolean }) {
  const { openDay } = useCal();
  const { lead, others } = leadAndOthers(items);
  const rows = daySessions(items);
  const max = card ? rows.length : CELL_MAX;
  const shown = rows.slice(0, rows.length > max ? max - 1 : max);
  const label = `${fmtLongDay(day)}, ${lead.round.name}, ${lead.round.city}, ${lead.round.country}: open the program and the weather`;
  // The picture's credit: the small info mark beside the day number (a sibling of the day's button: a button cannot hold one).
  const credit = artOf(lead.round)?.picture != null;
  return (
    <>
      <TrackBg round={lead.round} series={lead.series} />
      <button type="button" className={`hd${credit ? ' cr' : ''}`} onClick={() => openDay(day)} aria-label={label}>
        <Flag code={lead.round.countryCode} />
        <Place round={lead.round} />
        <span className="dn">{card ? fmtLongDay(day) : Number(day.slice(8, 10))}</span>
      </button>
      {credit && <PhotoCredit round={lead.round} variant="mark" />}
      <span className="rn">{lead.round.name}</span>
      {others.length > 0 && (
        <span className="rn2">
          also{' '}
          {others.map((o, i) => (
            <span key={`${o.series}-${o.round.round}`} style={seriesStyle(o.series)}>
              {i > 0 ? ', ' : ''}
              {SERIES[o.series].code} {o.round.city}
            </span>
          ))}
        </span>
      )}
      <ul className="sl">
        {shown.map(({ item, session }) => <SessionRow key={`${item.series}-${session.id}`} item={item} session={session} variant={card ? 'card' : 'cell'} />)}
        {rows.length > shown.length && (
          <li className="more">
            <button type="button" onClick={() => openDay(day)}>+ {rows.length - shown.length} more</button>
          </li>
        )}
      </ul>
    </>
  );
}

export function MonthWide({ month, today, index }: MonthProps) {
  const { openDay } = useCal();
  const days = useMemo(() => monthGrid(month), [month]);
  return (
    <div className="month">
      <div className="dow" aria-hidden="true">{DOW.map((d) => <span key={d}>{d}</span>)}</div>
      <div className="grid" role="grid" aria-label="Month">
        {days.map((day) => {
          const items = index.get(day);
          const out = monthOf(day) !== month;
          const cls = `cell${out ? ' out' : ''}${day === today ? ' today' : ''}${items ? ' ev' : ''}`;
          if (!items) return <div key={day} className={cls} role="gridcell"><span className="dn">{Number(day.slice(8, 10))}</span></div>;
          return (
            <div key={day} className={cls} role="gridcell" onClick={(e) => { if (e.target === e.currentTarget) openDay(day); }}>
              <DayContent day={day} items={items} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function MonthNarrow({ month, today, index, selected, onSelect }: MonthProps & { selected: string | null; onSelect: (day: string) => void }) {
  const { openDay } = useCal();
  const days = useMemo(() => monthGrid(month), [month]);
  const items = selected ? index.get(selected) : undefined;
  return (
    <div className="month narrow">
      <div className="dow" aria-hidden="true">{DOW.map((d) => <span key={d}>{d.slice(0, 2)}</span>)}</div>
      <div className="cgrid">
        {days.map((day) => {
          const its = index.get(day);
          const out = monthOf(day) !== month;
          const series = its ? [...new Set(its.map((i) => i.series))] : [];
          const cls = `cc${out ? ' out' : ''}${day === today ? ' today' : ''}${its ? ' ev' : ''}${day === selected ? ' sel' : ''}`;
          const label = `${fmtLongDay(day)}${its ? `: ${its.map((i) => `${SERIES[i.series].name} ${i.round.city}`).join(', ')}` : ''}`;
          return (
            <button key={day} type="button" className={cls} aria-label={label} aria-pressed={day === selected} onClick={() => onSelect(day)} disabled={!its && out}>
              <span className="dn">{Number(day.slice(8, 10))}</span>
              {its && <Flag code={its[0].round.countryCode} />}
              {series.length > 0 && <span className="dots">{series.map((s) => <i key={s} style={seriesStyle(s)} />)}</span>}
            </button>
          );
        })}
      </div>
      <div className="daycard">
        {selected && items ? (
          <div className="cell ev card">
            <DayContent day={selected} items={items} card />
            <div className="go"><button type="button" onClick={() => openDay(selected)}>Program and weather</button></div>
          </div>
        ) : (
          <p className="empty">{selected ? `${fmtLongDay(selected)}: no session of the shown series.` : 'Choose a day with a flag.'}</p>
        )}
      </div>
    </div>
  );
}
