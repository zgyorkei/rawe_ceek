import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { autoView, dayIndex, entriesOf, monthSpan, nextWeekend, weekendsNow, weekendsOf, type Entry, type View, type ViewChoice } from '../lib/calendar';
import { dayFromSearch } from '../lib/notifySettings';
import { prefsStore, usePrefs } from '../lib/prefs';
import type { Session } from '../lib/raceData';
import { addMonths, fmtMonth, monthOf, todayIn, viewerZone } from '../lib/time';
import { useRaceData } from '../lib/useRaceData';
import { ChampionButton } from '../components/Champion';
import { CalContext, type Cal } from '../components/cal/Bits';
import { DaySheet } from '../components/cal/DaySheet';
import { ListView } from '../components/cal/ListView';
import { MonthNarrow, MonthWide } from '../components/cal/Month';
import { ResultsSheet } from '../components/cal/ResultsSheet';
import { SeriesMenu } from '../components/cal/SeriesMenu';
import { WeekendView } from '../components/cal/WeekendView';
import '../calendar.css';

// The calendar (RW.VIEWS): the series menu, the month, the weekend cards and the list, the day sheet with the live
// weather and the results behind each results button, in the look the user picked on RW.DESIGN (A, Pit wall, with
// Night glass mixed in; dark first). One component for the PC-sized window and the phone: it switches at 860 px of its
// own width, so the Chrome app window and the phone each get their layout whatever the window around it.

/** The width from which the calendar uses its wide layout (the design's frame rule). */
export const WIDE_FROM = 860;

const VIEWS: { id: ViewChoice; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'month', label: 'Month' },
  { id: 'weekend', label: 'Weekend' },
  { id: 'list', label: 'List' },
];

type Pop = { kind: 'day'; day: string; weekendKey?: string } | { kind: 'result'; item: Entry; session: Session } | null;

function useWide(ref: React.RefObject<HTMLElement | null>): boolean {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.innerWidth >= WIDE_FROM);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width >= WIDE_FROM));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return wide;
}

/** The clock for the views: once a minute is enough for 'live' and today's date. */
function useNow(now: () => number): number {
  const [t, setT] = useState(now);
  useEffect(() => {
    setT(now());
    const id = window.setInterval(() => setT(now()), 60_000);
    return () => window.clearInterval(id);
  }, [now]);
  return t;
}

export default function Calendar() {
  const data = useRaceData();
  const prefs = usePrefs();
  const rootRef = useRef<HTMLDivElement>(null);
  const wide = useWide(rootRef);
  const now = useNow(data.now);
  const zone = useMemo(() => viewerZone(), []);
  const today = todayIn(zone, now);

  const entries = useMemo(() => entriesOf(data.seasons, prefs), [data.seasons, prefs]);
  const weekends = useMemo(() => weekendsOf(entries), [entries]);
  const index = useMemo(() => dayIndex(entries, prefs.wecClass), [entries, prefs.wecClass]);
  const span = monthSpan(weekends);

  const [month, setMonth] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [pop, setPop] = useState<Pop>(null);

  // the month opens on today, or on the next weekend's month when nothing races this month any more
  const startMonth = useMemo(() => {
    const next = nextWeekend(weekends, today);
    if (!next || monthOf(next.startDate) === monthOf(today) || weekendsNow(weekends, today).length) return monthOf(today);
    return monthOf(next.startDate);
  }, [weekends, today]);
  const shownMonth = month ?? startMonth;
  useEffect(() => {
    if (selected && monthOf(selected) === shownMonth) return;
    const days = [...index.keys()].filter((d) => monthOf(d) === shownMonth).sort();
    setSelected(days.find((d) => d >= today) ?? days[0] ?? null);
  }, [shownMonth, index, today, selected]);

  // A notification's tap (RW.NOTIFY) opens /?day=YYYY-MM-DD: that day's sheet, once per link, when the day has sessions
  const { search } = useLocation();
  const linked = useRef<string | null>(null);
  useEffect(() => {
    const day = dayFromSearch(search);
    if (!day || linked.current === search || !index.has(day)) return;
    linked.current = search;
    setMonth(monthOf(day));
    setSelected(day);
    setPop({ kind: 'day', day });
  }, [search, index]);

  const view: View = prefs.view === 'auto' ? autoView(weekends, today) : prefs.view;

  const openDay = useCallback((day: string, weekendKey?: string) => setPop({ kind: 'day', day, weekendKey }), []);
  const openResult = useCallback((item: Entry, session: Session) => setPop({ kind: 'result', item, session }), []);
  const cal: Cal = useMemo(() => ({ prefs, now, viewerZone: zone, weekends, openDay, openResult, readResult: data.readResult }), [prefs, now, zone, weekends, openDay, openResult, data.readResult]);

  useEffect(() => {
    if (!drawer) return undefined;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrawer(false); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [drawer]);

  const menuOpen = wide ? prefs.menuOpen : drawer;
  const toggleMenu = () => (wide ? prefsStore.set((p) => ({ menuOpen: !p.menuOpen })) : setDrawer((d) => !d));

  let body: React.ReactNode;
  if (data.state === 'no-firebase') body = <Notice title="Firebase is not set up">{data.problem}. The README&rsquo;s &ldquo;The first setup&rdquo; names the variables.</Notice>;
  else if (data.state === 'signed-out') body = <Notice title="Sign in to read the calendar"><button type="button" className="pbtn" onClick={() => data.signIn?.()}>Sign in with Google</button>{data.problem && <p role="alert">{data.problem}</p>}</Notice>;
  else if (data.state === 'loading') body = <Notice title="Reading the calendar">The data comes from Firestore; offline, from this device&rsquo;s copy.</Notice>;
  else if (data.state === 'error') body = <Notice title="The calendar could not be read">{data.problem}</Notice>;
  else if (!data.seasons.length) body = <Notice title="No race data yet">The desktop service has not synced yet: This PC has its Fetch now.</Notice>;
  else if (view === 'list') body = <ListView weekends={weekends} today={today} />;
  else if (view === 'weekend') body = <WeekendView weekends={weekends} today={today} chosen={prefs.view === 'weekend'} />;
  else body = wide ? <MonthWide month={shownMonth} today={today} index={index} /> : <MonthNarrow month={shownMonth} today={today} index={index} selected={selected} onSelect={setSelected} />;

  const popItems = pop?.kind === 'day' ? index.get(pop.day) ?? [] : [];
  const popWeekend = pop?.kind === 'day' && pop.weekendKey ? weekends.find((w) => w.key === pop.weekendKey) ?? null : null;

  return (
    <CalContext.Provider value={cal}>
      <div ref={rootRef} className="rw" data-mode={wide ? 'wide' : 'narrow'} data-menu={menuOpen ? 'open' : 'closed'} data-view={view}>
        <header className="bar">
          <button type="button" className="hb" aria-expanded={menuOpen} aria-controls="rw-series" aria-label={menuOpen ? 'Fold the series menu' : 'Open the series menu'} onClick={toggleMenu}>
            <i /><i /><i />
          </button>
          <span className="brand">Rawe Ceek</span>
          <div className="seg" role="group" aria-label="View">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" className={`${prefs.view === v.id ? 'on' : ''}${v.id === 'auto' ? ' auto' : ''}`} aria-pressed={prefs.view === v.id} onClick={() => prefsStore.set({ view: v.id })}>
                {v.label}{v.id === 'auto' && prefs.view === 'auto' ? <small>: {view}</small> : null}
              </button>
            ))}
          </div>
          {view === 'month' ? (
            <div className="mn">
              <button type="button" aria-label="Previous month" onClick={() => setMonth(addMonths(shownMonth, -1))} disabled={!!span && shownMonth <= span.first && shownMonth <= monthOf(today)}>‹</button>
              <b aria-live="polite">{fmtMonth(shownMonth)}</b>
              <button type="button" aria-label="Next month" onClick={() => setMonth(addMonths(shownMonth, 1))} disabled={!!span && shownMonth >= span.last && shownMonth >= monthOf(today)}>›</button>
              {shownMonth !== monthOf(today) && <button type="button" className="tdy" onClick={() => setMonth(monthOf(today))}>Today</button>}
            </div>
          ) : (
            <span className="mn sp" />
          )}
          <div className="opts">
            <label className="spoil">
              <input type="checkbox" checked={prefs.hideWinners} onChange={(e) => prefsStore.set({ hideWinners: e.target.checked })} />
              Hide winners
            </label>
            {data.demo && <span className="demo" title="Recorded demo data (a development build opened with ?demo)">demo</span>}
          </div>
        </header>
        <div className="shell">
          <SeriesMenu prefs={prefs} id="rw-series" />
          <main className="view" aria-label="Calendar">{body}</main>
          {!wide && drawer && <button type="button" className="scrim-m" aria-label="Close the series menu" onClick={() => setDrawer(false)} />}
        </div>
        {data.state === 'ready' && <ChampionButton data={data} />}
        {pop?.kind === 'day' && (
          <DaySheet day={pop.day} items={popItems} weekend={popWeekend} meta={data.meta} onClose={() => setPop(null)} onDay={(d) => setPop({ kind: 'day', day: d, weekendKey: pop.weekendKey })} />
        )}
        {pop?.kind === 'result' && <ResultsSheet item={pop.item} session={pop.session} onClose={() => setPop(null)} />}
      </div>
    </CalContext.Provider>
  );
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="notice">
      <h2>{title}</h2>
      <div>{children}</div>
    </div>
  );
}
