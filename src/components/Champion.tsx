import { useEffect, useMemo, useRef, useState } from 'react';
import head1 from '../../art/final/head/3d/head-3d@1x.webp?url';
import head2 from '../../art/final/head/3d/head-3d@2x.webp?url';
import head3 from '../../art/final/head/3d/head-3d@3x.webp?url';
import {
  CALC_MAX_SESSIONS, ME, RACE_POINTS, SPRINT_POINTS, championView, gapLabel, gapWords, leftWords, ordinal, pickSeasons, pointsFor, sameDriver, sessionLabel, shortDate, surname, whatIf,
  type ChampionView, type Picks, type Scenario,
} from '../lib/champion';
import { prefsStore, usePrefs } from '../lib/prefs';
import type { ResultDoc, StandingsDoc } from '../lib/raceData';
import type { RaceData } from '../lib/useRaceData';
import { CloseButton } from './cal/Sheet';

// The floating Lego Leclerc button and its window (RW.CHAMPION). The user, 2026-11-26: "a floating button, with a lego
// head looking like charles leclerc (render it via blender ...), that clicked shows a detail window showing how charles
// leclerc can become world driver's champion". The head is RW.ART.FINAL's Blender render (art/final/head/3d). The
// window is the form the user kept on RW.DESIGN (Q8, "This form as it is"): a centred panel on a PC-sized window, the
// whole screen on a phone, with the sum, the standings and gap table, worked examples and a calculator made of selects.
// One component for the desktop app, the Chrome app and the phone. It follows the standings table and the season
// document while it is open, so a new result changes it without a reload. It obeys Hide winners (RW.CHAMPION.RIVALS, the
// user, 12 Dec 2026: "3. Leclerc window - yes"): while winners are hidden it reads no standings or result and shows only
// why, with a button that turns Hide winners off.

const HOUR = 3_600_000;
const scoredDone = (s: { kind: string; status: string; resultsState: string }) => (s.kind === 'race' || s.kind === 'sprint') && s.status !== 'cancelled' && (s.status === 'completed' || s.resultsState !== 'none');

/**
 * The window's data: the standings (listened to) and the race and sprint results of the season, read once each. With
 * `hidden` (Hide winners on) nothing is read and the view is the one that says why.
 */
function useChampion(data: RaceData, hidden: boolean): ChampionView | null {
  const hour = Math.floor(data.now() / HOUR);
  const { current, next } = useMemo(() => pickSeasons(data.seasons, hour * HOUR + HOUR - 1), [data.seasons, hour]);
  const year = current?.season ?? null;
  const [standings, setStandings] = useState<{ year: number; table: StandingsDoc | null } | null>(null);
  const [results, setResults] = useState<Record<string, ResultDoc | null>>({});
  const read = useRef(new Map<string, string>());

  useEffect(() => {
    if (year === null || hidden) return undefined;
    return data.watchStandings('f1', year, (table) => setStandings({ year, table }));
  }, [data.watchStandings, year, hidden]);

  // each finished race and sprint once, and again when its result moves from provisional to final
  const wanted = useMemo(() => (current?.rounds ?? []).flatMap((r) => r.sessions.filter(scoredDone).map((s) => `${s.id}|${s.resultsState}`)), [current]);
  const afterRound = standings?.table?.afterRound ?? 0;
  useEffect(() => {
    if (year === null || hidden) return undefined;
    let live = true;
    const todo = wanted.filter((k) => read.current.get(`${year}/${k.split('|')[0]}`) !== k);
    if (todo.length === 0) return undefined;
    void Promise.all(
      todo.map(async (k) => {
        const id = k.split('|')[0];
        const doc = await data.readResult('f1', year, id).catch(() => null);
        return [id, doc, k] as const;
      }),
    ).then((pairs) => {
      if (!live) return;
      for (const [id, , k] of pairs) read.current.set(`${year}/${id}`, k);
      setResults((m) => ({ ...m, ...Object.fromEntries(pairs.map(([id, doc]) => [`${year}/${id}`, doc])) }));
    });
    return () => { live = false; };
  }, [data.readResult, year, wanted, afterRound, hidden]);

  return useMemo(() => {
    if (hidden) return championView({ season: null, standings: null, results: {}, next: null, hideWinners: true });
    if (year === null) return championView({ season: null, standings: null, results: {}, next: null });
    if (!standings || standings.year !== year) return null;
    const mine: Record<string, ResultDoc | null> = {};
    for (const [k, v] of Object.entries(results)) if (k.startsWith(`${year}/`)) mine[k.slice(String(year).length + 1)] = v;
    return championView({ season: current, standings: standings.table, results: mine, next });
  }, [hidden, year, standings, results, current, next]);
}

export function ChampionButton({ data }: { data: RaceData }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="fab" aria-haspopup="dialog" aria-label="Can Charles Leclerc still become champion?" onClick={() => setOpen(true)}>
        <img className="head" src={head1} srcSet={`${head1} 64w, ${head2} 128w, ${head3} 192w`} sizes="34px" width={34} height={34} alt="" />
        <span>Champion?</span>
      </button>
      {open && <ChampionWindow data={data} onClose={() => setOpen(false)} />}
    </>
  );
}

function ChampionWindow({ data, onClose }: { data: RaceData; onClose: () => void }) {
  const { hideWinners } = usePrefs();
  const view = useChampion(data, hideWinners);
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.querySelector<HTMLElement>('button.x')?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      before?.focus();
    };
  }, []);
  return (
    <div className="champ-layer" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} className="champ" role="dialog" aria-modal="true" aria-labelledby="champ-h">
        <header className="chh">
          <img className="head" src={head2} width={30} height={30} alt="" />
          <h2 id="champ-h">Can Charles Leclerc still be champion?</h2>
          <CloseButton onClose={onClose} />
        </header>
        <div className="chb" aria-live="polite">
          {view ? <ChampionBody view={view} /> : <p className="mut">Reading the standings...</p>}
        </div>
      </div>
    </div>
  );
}

function ChampionBody({ view }: { view: ChampionView }) {
  const [picks, setPicks] = useState<Picks>([]);
  if (view.state === 'hidden') {
    return (
      <>
        <p className="ch-head hidden"><b>{view.headline}</b></p>
        {view.lines.map((l) => <p key={l} className="ch-sub">{l}</p>)}
        <button type="button" className="pbtn show" onClick={() => prefsStore.set({ hideWinners: false })}>Turn off Hide winners</button>
      </>
    );
  }
  const calc = view.left.sessions.length > 0 && view.left.sessions.length <= CALC_MAX_SESSIONS && !!view.me && view.state !== 'final' && view.state !== 'clinched';
  const tryIt = (s: Scenario) => {
    setPicks(view.left.sessions.map((_, i) => ({ [view.me?.name ?? ME]: s.finishes[i] })));
    requestAnimationFrame(() => document.querySelector('.rw .calc')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };
  const lead = view.state === 'out' ? view.lines[0] : null;
  return (
    <>
      <p className={`ch-head ${view.state}`}>
        <b>{view.headline}</b>
        {lead ? ` ${lead}` : null}
      </p>
      {(lead ? view.lines.slice(1) : view.lines).map((l) => <p key={l} className="ch-sub">{l}</p>)}
      {view.sum && (
        <div className="sum">
          <code>{view.sum.formula}</code>
          <span>{view.sum.words}</span>
        </div>
      )}
      {view.goal && <p className="third">{view.goal}</p>}
      {view.table.length > 0 && <Ladder view={view} />}
      {view.scenarios.length > 0 && (
        <div className="ex">
          {view.scenarios.map((s) => (
            <div key={s.id} className="exc">
              <h4>{s.title}</h4>
              <b>{s.total} points</b>
              <p>{limitWords(s)}</p>
              {calc && <button type="button" onClick={() => tryIt(s)}>Try it below</button>}
            </div>
          ))}
        </div>
      )}
      {calc && <Calculator view={view} picks={picks} setPicks={setPicks} />}
      {view.history && <Decided view={view} />}
      {view.preview && view.state !== 'preseason' && (
        <div className="fut">
          <h3>Season {view.preview.year}</h3>
          <p>{view.preview.text} The window shows the title maths again from the first race.</p>
        </div>
      )}
      <p className="mut">
        Points: races 25-18-15-12-10-8-6-4-2-1, sprints 8 to 1, no point for the fastest lap. Countback on equal points: the most wins, then 2nd places, then 3rd places, Grand Prix places only (the rule does not say whether a sprint win counts; Grand Prix places alone give Jolpica&rsquo;s order).
        {!view.complete && ' Some race results are not on this device yet, so the countback past the wins may miss places.'}
        {' '}From the standings the PC&rsquo;s sync reads from Jolpica after every race. The words are templates over the numbers: no AI on Formula 1 content.
      </p>
    </>
  );
}

function limitWords(s: Scenario): string {
  if (s.limits.length === 0) return 'No one else can reach it.';
  return s.limits.map((l) => (l.most < 0 ? `${surname(l.name)} is already past ${s.total}.` : `${surname(l.name)} may add at most ${l.most} point${l.most === 1 ? '' : 's'}.`)).join(' ');
}

function Ladder({ view }: { view: ChampionView }) {
  const mePlace = view.me ? view.table.indexOf(view.me) : -1;
  const shown = view.table.filter((_, i) => i < Math.max(8, mePlace + 2));
  const caption = view.state === 'final' ? `Final standings ${view.year}` : `Standings ${view.year}${view.after ? ` after round ${view.after.round}, ${view.after.event}` : ''}`;
  // gaps[i] is row i: points to the leader and to Charles. The "Gap to Charles" column shows on every screen, phones too:
  // on a phone the wins column folds into the driver cell, so the two gap columns fit 390 px (RW.CHAMPION.RIVALS).
  const vs = view.gaps.length > 0;
  return (
    <>
      <table className={`ladder${vs ? ' has-vs' : ''}`}>
        <caption>{caption}</caption>
        <thead>
          <tr>
            <th>#</th><th>Driver</th><th>Pts</th>
            <th className="lead">Gap to<br />leader</th>
            {vs && <th className="vs">Gap to<br />Charles</th>}
            <th className="wdc">Wins / 2nd / 3rd</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((d, i) => {
            const g = view.gaps[i];
            const wins = `${d.places[0] ?? 0} / ${d.places[1] ?? 0} / ${d.places[2] ?? 0}`;
            return (
              <tr key={d.name} className={d === view.me ? 'me' : undefined}>
                <td>{i + 1}</td>
                <td>
                  {d.name}
                  {d.team ? <small className="tm"> {d.team}</small> : null}
                  <small className="wd">Wins / 2nd / 3rd: {wins}</small>
                </td>
                <td>{d.points}</td>
                <td className="lead">{g && i ? gapLabel(g.toLeader) : ''}</td>
                {vs && (
                  <td className={`vs${g && !g.me ? (g.toMe > 0 ? ' ahead' : g.toMe < 0 ? ' behind' : '') : ''}`} title={g && !g.me ? gapWords(g.toMe) : undefined} aria-label={g && !g.me ? gapWords(g.toMe) : undefined}>
                    {g && !g.me ? gapLabel(g.toMe) : ''}
                  </td>
                )}
                <td className="wdc">{wins}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {view.left.sessions.length > 0 && (
        <p className="mut">
          Left: {view.left.sessions.map((s) => `${sessionLabel(s)} ${shortDate(s.localDate).replace(/ \d{4}$/, '')}`).join(', ')}. {leftWords(view.left)}, {view.left.maxPoints} points at most.
        </p>
      )}
    </>
  );
}

function Calculator({ view, picks, setPicks }: { view: ChampionView; picks: Picks; setPicks: (p: Picks) => void }) {
  const me = view.me?.name ?? ME;
  const who = [me, ...view.fight];
  const set = (i: number, name: string, place: number) => setPicks(view.left.sessions.map((_, j) => (j === i ? { ...(picks[j] ?? {}), [name]: place } : { ...(picks[j] ?? {}) })));
  const out = whatIf(view.table, view.left.sessions, picks);
  const mine = out.rows.find((r) => sameDriver(r.name, me));
  const shown = out.rows.filter((r) => r.rank <= Math.max(7, (mine?.rank ?? 0) + 1));
  return (
    <div className="calc">
      <p className="mut">Pick the finishing places{view.fight.length ? ` of ${who.map(surname).join(', ')}` : ''} in what is left. The other drivers are held at their points.</p>
      {view.left.sessions.map((s, i) => (
        <fieldset key={s.sessionId}>
          <legend>{sessionLabel(s)}, {shortDate(s.localDate)}</legend>
          {who.map((name) => (
            <label key={name} className={`pk${name === me ? ' me' : ''}`}>
              <span>{surname(name)}</span>
              <select value={picks[i]?.[name] ?? 0} onChange={(e) => set(i, name, Number(e.target.value))}>
                <option value={0}>outside the points</option>
                {(s.kind === 'race' ? RACE_POINTS : SPRINT_POINTS).map((_, p) => (
                  <option key={p} value={p + 1}>P{p + 1} ({pointsFor(s.kind, p + 1)} pts)</option>
                ))}
              </select>
            </label>
          ))}
        </fieldset>
      ))}
      <div className="calc-out" aria-live="polite">
        {out.clashes.length ? (
          <p className="warn">{out.clashes.join('. ')}. Change one place.</p>
        ) : mine ? (
          <p className={`verdict ${mine.rank === 1 ? 'ok' : view.place !== null && mine.rank <= view.place ? 'ok' : 'no'}`}>
            Charles ends <b>{ordinal(mine.rank)}</b> with {mine.points} points{mine.rank === 1 ? ': champion.' : '.'}
          </p>
        ) : null}
        <table className="ladder small">
          <tbody>
            {shown.map((r) => (
              <tr key={r.name} className={sameDriver(r.name, me) ? 'me' : undefined}>
                <td>{r.rank}</td>
                <td>{r.name}</td>
                <td>{r.points}</td>
                <td>{r.added ? `+${r.added}` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Decided({ view }: { view: ChampionView }) {
  const lines = view.history?.lines ?? [];
  const from = Math.max(0, lines.findIndex((l) => l.state === 'out') - 3);
  return (
    <table className="ladder small decided">
      <caption>When it was decided</caption>
      <thead>
        <tr><th>Round</th><th>Leader</th><th>Charles</th><th>Gap</th><th>Most left</th><th>Charles</th></tr>
      </thead>
      <tbody>
        {lines.slice(from).map((l) => (
          <tr key={l.round} className={l === view.history?.outSince ? 'me' : undefined}>
            <td>{l.round}</td>
            <td>{surname(l.leader)} {l.leaderPoints}</td>
            <td>{l.me}</td>
            <td>{l.gap}</td>
            <td>{l.maxLeft}</td>
            <td>{l.state === 'out' ? 'out' : l.state === 'countback' ? 'countback' : 'alive'}{l.clinched && l === view.history?.clinchedAt ? `, ${surname(l.leader)} champion` : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
