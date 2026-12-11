import { useEffect, useState } from 'react';
import type { Entry } from '../../lib/calendar';
import type { ResultDoc, Session } from '../../lib/raceData';
import { SERIES } from '../../lib/series';
import { fmtLongDay } from '../../lib/time';
import ExternalLink from '../ExternalLink';
import { Flag, Place, seriesStyle, useCal } from './Bits';
import { CloseButton, Sheet } from './Sheet';

// The results behind each results button (RW.VIEWS 2): the classification the desktop service stored, provisional or
// final, the top rows as the source prints them, the source and when it was read. Opening it is the viewer's choice,
// so the winner shows here even with Hide winners on. The WEC lists the chosen class first (the class switch).

export function ResultsSheet({ item, session, onClose }: { item: Entry; session: Session; onClose: () => void }) {
  const { readResult, prefs } = useCal();
  const [doc, setDoc] = useState<ResultDoc | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    readResult(item.series, item.season, session.id)
      .then((d) => { if (live) setDoc(d); })
      .catch((err: Error) => { if (live) setError(err.message); });
    return () => { live = false; };
  }, [readResult, item.series, item.season, session.id]);

  const isWec = item.series === 'wec';
  const rows = doc ? [...doc.rows].sort((a, b) => {
    if (isWec) {
      const ca = a.class === prefs.wecClass ? 0 : 1;
      const cb = b.class === prefs.wecClass ? 0 : 1;
      if (ca !== cb) return ca - cb;
    }
    return (a.position ?? 999) - (b.position ?? 999);
  }) : [];
  const hasPoints = rows.some((r) => r.points !== undefined);
  const hasLaps = rows.some((r) => r.laps !== undefined);
  // the WEC's classification names the crew only on some sources: no empty column
  const hasNames = rows.some((r) => r.driverName.trim() !== '');
  return (
    <Sheet label={`Results, ${SERIES[item.series].name} ${session.name}`} onClose={onClose} className="res">
      <header className="ph" style={seriesStyle(item.series)}>
        <div className="pl">
          <Flag code={item.round.countryCode} />
          <Place round={item.round} />
        </div>
        <h2 className="rn">{SERIES[item.series].code} {session.name}</h2>
        <p className="pd">{item.round.name}, {fmtLongDay(session.localDate)}</p>
        <CloseButton onClose={onClose} />
      </header>
      <div className="pbody">
        {doc === undefined && !error && <p className="load">Reading the result.</p>}
        {error && <p className="far" role="alert">The result could not be read: {error}</p>}
        {doc === null && <p className="far">No classification is stored for this session yet.</p>}
        {doc && (
          <>
            <p className={`rstate ${doc.state}`}>{doc.state === 'final' ? 'Final classification' : 'Provisional classification'}</p>
            <table className="rt">
              <caption className="vh">Classification</caption>
              <thead>
                <tr>
                  <th scope="col" className="n">Pos</th>
                  <th scope="col" className="n">No</th>
                  {hasNames && <th scope="col">{isWec ? 'Crew' : 'Driver'}</th>}
                  <th scope="col">Team</th>
                  {isWec && <th scope="col">Class</th>}
                  <th scope="col" className="n">Time or gap</th>
                  {hasLaps && <th scope="col" className="n">Laps</th>}
                  {hasPoints && <th scope="col" className="n">Pts</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={`${r.position}-${r.carNumber}-${i}`} className={isFollowed(item.series, r.carNumber, r.driverName) ? 'me' : undefined}>
                    <td className="n">{r.position ?? '-'}</td>
                    <td className="n">{r.carNumber ?? ''}</td>
                    {hasNames && <td>{r.driverName}</td>}
                    <td>{r.team}</td>
                    {isWec && <td>{r.class === 'lmgt3' ? 'LMGT3' : r.class === 'hypercar' ? 'Hypercar' : r.class ?? ''}</td>}
                    <td className="n">{r.timeOrGap}</td>
                    {hasLaps && <td className="n">{r.laps ?? ''}</td>}
                    {hasPoints && <td className="n">{r.points ?? ''}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
            {doc.source && (
              <div className="pf">
                <p>
                  Source: <ExternalLink href={doc.source.url}>{doc.source.name}</ExternalLink>, read {doc.fetchedAt.slice(0, 16).replace('T', ' ')} UTC.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}

/** The follow list (RW.RESEARCH 2.3 rule 5): Leclerc and #16 in Formula 1, the Ferrari #50 and #51 in the WEC. */
export function isFollowed(series: string, carNumber: string | undefined, driverName: string): boolean {
  if (series === 'f1') return carNumber === '16' || /leclerc/i.test(driverName);
  if (series === 'wec') return carNumber === '50' || carNumber === '51';
  return false;
}
