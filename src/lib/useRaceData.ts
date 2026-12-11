import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { firebase, firebaseConfig, signIn as signInWith, watchUser } from './firebase';
import { SERIES_IDS, readResult, watchSeason, watchStandings, watchSyncMeta, type ResultDoc, type SeasonDoc, type SeriesId, type StandingsDoc, type SyncMeta } from './raceData';

// The race data the views read: Firestore through desktop-kit/sync (its offline cache answers when the device is
// offline), the season documents of last year, this year and next year for every series. In a development build
// opened with ?demo the recorded data of test/fixtures/demo/race-data.json stands in, with its clock pinned to the
// moment it was recorded (scripts/demo-seasons.mjs), so the views can be looked at without a Firebase project.

export type DataState = 'loading' | 'ready' | 'signed-out' | 'no-firebase' | 'error';

export interface RaceData {
  state: DataState;
  problem: string | null;
  seasons: SeasonDoc[];
  meta: SyncMeta | null;
  /** The clock the views use: the real one, or the demo's recorded moment. */
  now: () => number;
  readResult: (series: SeriesId, season: number, sessionId: string) => Promise<ResultDoc | null>;
  /** Listens to the drivers' standings of a season (the champion window); answers the stop. */
  watchStandings: (series: SeriesId, season: number, listener: (table: StandingsDoc | null) => void) => () => void;
  signIn: (() => void) | null;
  demo: boolean;
  user: User | null;
}

interface DemoFile {
  now: string;
  docs: Record<string, unknown>;
}

/** Whether this page is the demo: a development build opened with ?demo. Never in a production build. */
export const isDemo = () => import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo');

async function loadDemo(): Promise<DemoFile | null> {
  // `if (DEV)` around the import, so a production build drops the branch and never ships the demo file
  if (import.meta.env.DEV) {
    const mod = (await import('../../test/fixtures/demo/race-data.json')) as unknown as { default: DemoFile };
    return mod.default;
  }
  return null;
}

const realNow = () => Date.now();

export function useRaceData(): RaceData {
  const demo = isDemo();
  const fb = demo ? null : firebase();
  const [user, setUser] = useState<User | null>(null);
  const [authKnown, setAuthKnown] = useState(false);
  const [byPath, setByPath] = useState<Record<string, SeasonDoc | null>>({});
  const [meta, setMeta] = useState<SyncMeta | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [demoFile, setDemoFile] = useState<DemoFile | null>(null);

  useEffect(() => {
    if (!demo) return undefined;
    let live = true;
    loadDemo()
      .then((d) => { if (live) setDemoFile(d); })
      .catch((err: Error) => { if (live) setProblem(err.message); });
    return () => { live = false; };
  }, [demo]);

  useEffect(() => {
    if (!fb) return undefined;
    return watchUser(fb, (u) => {
      setUser(u);
      setAuthKnown(true);
    });
  }, [fb]);

  useEffect(() => {
    if (!fb || !user) return undefined;
    const year = new Date().getFullYear();
    const stops: (() => void)[] = [];
    const fail = (err: Error) => setProblem(err.message);
    for (const series of SERIES_IDS) {
      for (const y of [year - 1, year, year + 1]) {
        stops.push(watchSeason(fb.db, series, y, (doc) => setByPath((m) => ({ ...m, [`${series}/${y}`]: doc })), fail));
      }
    }
    stops.push(watchSyncMeta(fb.db, setMeta, fail));
    return () => { for (const s of stops) s(); };
  }, [fb, user]);

  const seasons = useMemo(() => {
    if (demo) {
      if (!demoFile) return [];
      return Object.entries(demoFile.docs)
        .filter(([p]) => /^series\/[^/]+\/seasons\/\d+$/.test(p))
        .map(([, d]) => d as SeasonDoc);
    }
    return Object.values(byPath).filter((d): d is SeasonDoc => !!d);
  }, [demo, demoFile, byPath]);

  const demoNow = useMemo(() => {
    if (!demoFile) return realNow;
    // ?demo&at=2026-11-20T04:00:00Z looks at another moment of the recorded data (the screenshots use it)
    const at = Date.parse(new URLSearchParams(location.search).get('at') ?? '');
    const pinned = Number.isFinite(at) ? at : Date.parse(demoFile.now);
    const opened = Date.now();
    return () => pinned + (Date.now() - opened);
  }, [demoFile]);

  const read = useCallback(
    async (series: SeriesId, season: number, sessionId: string): Promise<ResultDoc | null> => {
      if (demo) return (demoFile?.docs[`series/${series}/seasons/${season}/results/${sessionId}`] as ResultDoc | undefined) ?? null;
      if (!fb) return null;
      return readResult(fb.db, series, season, sessionId);
    },
    [demo, demoFile, fb],
  );

  const standings = useCallback(
    (series: SeriesId, season: number, listener: (table: StandingsDoc | null) => void): (() => void) => {
      if (demo) {
        listener((demoFile?.docs[`series/${series}/seasons/${season}/standings/drivers`] as StandingsDoc | undefined) ?? null);
        return () => undefined;
      }
      if (!fb || !user) {
        listener(null);
        return () => undefined;
      }
      return watchStandings(fb.db, series, season, 'drivers', listener, (err) => setProblem(err.message));
    },
    [demo, demoFile, fb, user],
  );

  if (demo) {
    return {
      state: problem ? 'error' : demoFile ? 'ready' : 'loading',
      problem,
      seasons,
      meta: (demoFile?.docs['meta/sync'] as SyncMeta | undefined) ?? null,
      now: demoNow,
      readResult: read,
      watchStandings: standings,
      signIn: null,
      demo: true,
      user: null,
    };
  }
  if (!fb) return { state: 'no-firebase', problem: firebaseConfig().problem, seasons: [], meta: null, now: realNow, readResult: read, watchStandings: standings, signIn: null, demo: false, user: null };
  const signIn = () => void signInWith(fb).catch((err: Error) => setProblem(err.message));
  if (!authKnown) return { state: 'loading', problem, seasons, meta, now: realNow, readResult: read, watchStandings: standings, signIn, demo: false, user };
  if (!user) return { state: 'signed-out', problem, seasons: [], meta: null, now: realNow, readResult: read, watchStandings: standings, signIn, demo: false, user };
  return { state: problem && !seasons.length ? 'error' : 'ready', problem, seasons, meta, now: realNow, readResult: read, watchStandings: standings, signIn, demo: false, user };
}
