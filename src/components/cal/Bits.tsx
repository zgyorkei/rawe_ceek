import { createContext, useContext, useEffect, useState, type CSSProperties } from 'react';
import { artOf, flagSrc } from '../../lib/circuitArt';
import { kindClass, resultsControl, sessionNotes, stateClass, type DayItem, type Entry, type Prefs, type Weekend } from '../../lib/calendar';
import { namesDriver } from '../../lib/driverName';
import type { ResultDoc, Round, SeriesId, Session } from '../../lib/raceData';
import { SERIES } from '../../lib/series';
import { clocks, fmtDay, shiftLabel, zoneName } from '../../lib/time';

// The small parts every view shares: the context (the viewer's choices, the clock, what opens the day sheet and a
// result), the flag, the track backdrop, the car drawings, the two clocks and the session row.

export interface Cal {
  prefs: Prefs;
  now: number;
  viewerZone: string;
  weekends: Weekend[];
  openDay: (day: string, weekendKey?: string) => void;
  openResult: (item: Entry, session: Session) => void;
  readResult: (series: SeriesId, season: number, sessionId: string) => Promise<ResultDoc | null>;
}

export const CalContext = createContext<Cal | null>(null);

export function useCal(): Cal {
  const c = useContext(CalContext);
  if (!c) throw new Error('useCal outside the calendar');
  return c;
}

/** The series colour as the CSS variable the rows and chips read. */
export const seriesStyle = (series: SeriesId) => ({ '--c': SERIES[series].color, '--on': SERIES[series].onColor }) as CSSProperties;

export function Flag({ code, className = 'flag' }: { code: string; className?: string }) {
  return <img className={className} src={flagSrc(code)} alt="" width={24} height={18} loading="lazy" decoding="async" />;
}

/**
 * City and country on one row (Q's follow-up on RW.DESIGN, point 1: the PC month cell shows the country too), under the
 * flag and over the date (RW.PLACE-NAME.UNDER-FLAG). Where the two do not fit one row, the country goes under the city;
 * a name too long for its box wraps between words or ends in an ellipsis (src/calendar.css `.rw .loc`), and the title
 * carries the full name. The day header's button names the place in its aria-label.
 */
export function Place({ round }: { round: Round }) {
  return (
    <span className="loc" title={`${round.city}, ${round.country}`}>
      <b>{round.city}</b>
      <em>{round.country}</em>
    </span>
  );
}

/**
 * The backdrop of a day, a card's header or a list banner: the approved corner's picture faded and tinted in the series
 * colour (25 to 40 percent, src/calendar.css `--pic-fade`), the circuit's outline in thin lines, and a scrim under the
 * text (RW.RESEARCH 4.8). Decoration only: hidden from screen readers; the credits are in the day sheet and on About.
 */
export function TrackBg({ round, series }: { round: Round; series: SeriesId }) {
  const art = artOf(round);
  if (!art) return null;
  return (
    <div className="bg" aria-hidden="true" style={seriesStyle(series)}>
      {art.picture && <img className="pic" src={art.picture.src} alt="" loading="lazy" decoding="async" />}
      {art.picture && <i className="tint" />}
      {art.outline && (
        <svg className="out" viewBox={art.outline.viewBox} preserveAspectRatio="xMidYMid meet">
          <path d={art.outline.d} transform={art.outline.transform ?? undefined} />
        </svg>
      )}
      <i className="scrim" />
    </div>
  );
}

export function SideCar({ series, className = 'car' }: { series: SeriesId; className?: string }) {
  return <img className={className} src={SERIES[series].side} alt="" decoding="async" />;
}

export function ThreeQuarterCar({ series }: { series: SeriesId }) {
  const q = SERIES[series].threeQuarter;
  return <img className="car3q" src={q.x1} srcSet={`${q.x1} 1x, ${q.x2} 2x`} alt="" decoding="async" />;
}

/**
 * The viewer's time big, the track's small (the user's pick on RW.DESIGN Q4), with '+1d' when the dates differ. A
 * month cell has room for the viewer's time only (the track's is its tooltip and is in the day sheet); the list and the
 * weekend card say "track" under it; the sheets spell it out.
 */
export function Clock({ session, round, track }: { session: Session; round: Round; track: 'none' | 'short' | 'long' }) {
  const { viewerZone } = useCal();
  const c = clocks(session.startUtc, round.timeZone, viewerZone);
  const shift = shiftLabel(c.shift);
  const trackDay = c.shift !== 0 ? `, ${fmtDay(c.trackDate)}` : '';
  return (
    <span className="tm" title={track === 'none' ? `${c.track} at the track${trackDay}` : undefined}>
      {c.viewer}
      {shift && <sup title="your date differs from the track's date">{shift}</sup>}
      {track === 'short' && <small>{c.track} track</small>}
      {track === 'long' && (
        <small>
          {c.track} at the track{trackDay} ({zoneName(round.timeZone)})
        </small>
      )}
    </span>
  );
}

const winners = new Map<string, Promise<string | null>>();

/** The winner's short name, read only when Hide winners is off and the session has a classification. */
function useWinner(item: Entry, session: Session, enabled: boolean): string | null {
  const { readResult, prefs } = useCal();
  const [name, setName] = useState<string | null>(null);
  const key = `${item.series}/${item.season}/${session.id}/${prefs.wecClass}`;
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    let p = winners.get(key);
    if (!p) {
      p = readResult(item.series, item.season, session.id).then((r) => {
        if (!r) return null;
        const rows = item.series === 'wec' ? r.rows.filter((x) => !x.class || x.class === prefs.wecClass) : r.rows;
        const first = [...rows].sort((a, b) => (a.position ?? 999) - (b.position ?? 999))[0];
        if (!first) return null;
        if (item.series === 'wec') return first.carNumber ? `#${first.carNumber}` : first.team;
        // a winner its source gave no name ("Unknown driver") names nobody: no chip, not "driver" (RW.SYNC.NO-NAME-PARSERS)
        if (first.driverCode) return first.driverCode;
        return namesDriver(first) ? first.driverName.split(' ').pop() ?? first.driverName : null;
      });
      winners.set(key, p);
    }
    p.then((n) => { if (live) setName(n); }).catch(() => undefined);
    return () => { live = false; };
  }, [enabled, key, item.series, item.season, session.id, readResult, prefs.wecClass]);
  return enabled ? name : null;
}

/** The results control of a session (RW.RESEARCH 2.3 rule 4). */
export function ResultsControl({ item, session }: { item: Entry; session: Session }) {
  const { now, openResult } = useCal();
  const c = resultsControl(session, now);
  const label = `${SERIES[item.series].code} ${session.name}`;
  if (c === 'final') return <button type="button" className="rb final" onClick={(e) => { e.stopPropagation(); openResult(item, session); }} aria-label={`Results, ${label}`}>Results</button>;
  if (c === 'provisional') return <button type="button" className="rb prov" onClick={(e) => { e.stopPropagation(); openResult(item, session); }} aria-label={`Provisional results, ${label}`}>Results (prov.)</button>;
  if (c === 'pending') return <span className="rb pending">Results soon</span>;
  if (c === 'live') return <span className="rb live">Live</span>;
  return null;
}

const STATUS_TEXT: Record<ReturnType<typeof stateClass>, string> = { up: 'upcoming', live: 'live now', pending: 'finished', prov: 'provisional result', final: 'final result', cancelled: 'cancelled' };

/** One session as a row: the series code, the clocks, the name with its notes, the winner (if shown) and the results control. */
export function SessionRow({ item, session, variant }: { item: DayItem | Entry; session: Session; variant: 'cell' | 'card' | 'list' | 'pop' }) {
  const { now, prefs } = useCal();
  const st = stateClass(session, now);
  const showWinner = !prefs.hideWinners && (st === 'final' || st === 'prov');
  const winner = useWinner(item, session, showWinner);
  const notes = sessionNotes(item.series, session);
  const Tag = variant === 'list' ? 'div' : 'li';
  return (
    <Tag className={`sr k-${kindClass(session.kind)} st-${st}${variant === 'list' ? ' lti' : ''}`} style={seriesStyle(item.series)}>
      {variant === 'list' && <span className="ld">{fmtDay(session.localDate)}</span>}
      <span className="sc">{SERIES[item.series].code}</span>
      <Clock session={session} round={item.round} track={variant === 'pop' ? 'long' : variant === 'cell' ? 'none' : 'short'} />
      <span className="nm">
        {session.name}
        {notes.map((n) => <i key={n}>{n}</i>)}
      </span>
      {variant === 'pop' && <span className="stt">{STATUS_TEXT[st]}</span>}
      {winner && <span className="win" title="Winner">P1 {winner}</span>}
      <ResultsControl item={item} session={session} />
    </Tag>
  );
}
