import type { ResultDoc, SeasonDoc, StandingsDoc } from './raceData';

// The champion window's maths (RW.CHAMPION; RW.RESEARCH section 7): how Charles Leclerc can still become World
// Drivers' Champion, from the F1 standings and the rounds left in Firestore. Pure functions, no AI: the plain words are
// templates over the numbers (decision D3, no AI on Formula 1 content).
//
// The rules (FIA 2026 F1 Regulations, Section A, A2): a race pays 25-18-15-12-10-8-6-4-2-1 to the top ten, a sprint
// 8-7-6-5-4-3-2-1 to the top eight, no fastest-lap point. On equal points the countback decides: the most first places
// in a race, then second places, and so on. Grand Prix places only (the research's reading: it reproduces Jolpica's
// order); a sprint place does not count. Shortened races pay less (A2.2.1); the most points left assumes full ones.

export const RACE_POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1] as const;
export const SPRINT_POINTS = [8, 7, 6, 5, 4, 3, 2, 1] as const;
/** The driver the window is about: the user's word, "how charles leclerc can become world driver's champion". */
export const ME = 'Charles Leclerc';
/** A full grid: places the standings cannot fill are taken by drivers on no points. */
const GRID = 22;
/** The calculator shows its selects when this few sessions are left; more would be a wall of selects. */
export const CALC_MAX_SESSIONS = 4;
/** The tie of an exact total is worked out by trying every finish when this few sessions are left. */
const EXACT_TIE_SESSIONS = 4;

export type Scored = 'race' | 'sprint';

/** The points of a place in a race or a sprint: 0 outside the points or without a classified place. */
export function pointsFor(kind: Scored, position: number | null | undefined): number {
  const table: readonly number[] = kind === 'race' ? RACE_POINTS : SPRINT_POINTS;
  return position && position >= 1 && position <= table.length ? table[position - 1] : 0;
}

/** The most points a driver can still add: every race and sprint left won. */
export const maxPointsLeft = (races: number, sprints: number) => races * RACE_POINTS[0] + sprints * SPRINT_POINTS[0];

/** A driver in the fight: the points and the Grand Prix places for the countback (`places[0]` wins, `[1]` seconds...). */
export interface Contender {
  name: string;
  team?: string;
  points: number;
  places: number[];
}

export interface LeftSession {
  round: number;
  event: string;
  kind: Scored;
  sessionId: string;
  startUtc: string;
  localDate: string;
}

export interface Left {
  sessions: LeftSession[];
  races: number;
  sprints: number;
  maxPoints: number;
}

const scored = (kind: string): kind is Scored => kind === 'race' || kind === 'sprint';
const isDone = (s: { status: string; resultsState: string }) => s.status === 'completed' || s.resultsState !== 'none';

/**
 * The races and sprints the standings do not hold yet: every one of a later round, and the ones of the standings' own
 * round still to run (Jolpica's standings move to a round with its sprint, before its race). Cancelled ones pay nothing.
 */
export function sessionsLeft(season: SeasonDoc | null, afterRound: number): Left {
  const sessions: LeftSession[] = [];
  for (const r of season?.rounds ?? []) {
    if (r.status === 'cancelled' || r.round < afterRound) continue;
    for (const s of r.sessions) {
      if (!scored(s.kind) || s.status === 'cancelled') continue;
      if (r.round === afterRound && isDone(s)) continue;
      sessions.push({ round: r.round, event: r.name, kind: s.kind, sessionId: s.id, startUtc: s.startUtc, localDate: s.localDate });
    }
  }
  sessions.sort((a, b) => a.startUtc.localeCompare(b.startUtc));
  const races = sessions.filter((s) => s.kind === 'race').length;
  const sprints = sessions.length - races;
  return { sessions, races, sprints, maxPoints: maxPointsLeft(races, sprints) };
}

/** The countback: positive when `a` is ahead (more wins, then more second places, and so on). */
export function countback(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

const order = (a: Contender, b: Contender) => b.points - a.points || countback(b.places, a.places) || a.name.localeCompare(b.name);
/** The table as it stands: points, then the countback. */
export const ranked = <T extends Contender>(cs: readonly T[]): T[] => [...cs].sort(order);

const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const family = (s: string) => plain(s).split(/\s+/).pop() ?? '';
/** Whether two spellings name the same driver: the same full name, or the same family name when one is short. */
export function sameDriver(a: string, b: string): boolean {
  if (plain(a) === plain(b)) return true;
  const short = !plain(a).includes(' ') || !plain(b).includes(' ');
  return short && family(a) === family(b);
}

const bump = (places: number[], position: number) => {
  while (places.length < position) places.push(0);
  places[position - 1] += 1;
};

/**
 * The drivers with their points and countback places: the points from the standings, the wins from the standings
 * where Jolpica gives them, the other places counted from the race results. `complete` is false when a finished race
 * has no result here, so its places are missing from the countback.
 */
export function contenders(standings: StandingsDoc | null, season: SeasonDoc | null, results: Readonly<Record<string, ResultDoc | null | undefined>>): { list: Contender[]; complete: boolean } {
  const list: Contender[] = (standings?.rows ?? []).map((r) => ({ name: r.name, ...(r.team ? { team: r.team } : {}), points: r.points, places: [] }));
  let complete = true;
  for (const round of season?.rounds ?? []) {
    if (round.status === 'cancelled' || (standings && round.round > standings.afterRound)) continue;
    for (const s of round.sessions) {
      if (s.kind !== 'race' || s.status === 'cancelled' || !isDone(s)) continue;
      const res = results[s.id];
      if (!res) {
        complete = false;
        continue;
      }
      for (const row of res.rows) {
        if (!row.position) continue;
        const c = list.find((x) => sameDriver(x.name, row.driverName));
        if (c) bump(c.places, row.position);
      }
    }
  }
  for (const r of standings?.rows ?? []) {
    const c = list.find((x) => x.name === r.name);
    if (c && typeof r.wins === 'number') {
      if (c.places.length === 0) c.places.push(0);
      c.places[0] = r.wins;
    }
  }
  return { list: ranked(list), complete };
}

/** The places of a driver after the finishes given, one per session left (0 for outside the points). */
function placesAfter(places: readonly number[], left: readonly LeftSession[], finishes: readonly number[]): number[] {
  const out = [...places];
  left.forEach((s, i) => { if (s.kind === 'race' && finishes[i]) bump(out, finishes[i]); });
  return out;
}

const pointsOf = (left: readonly LeftSession[], finishes: readonly number[]) => left.reduce((sum, s, i) => sum + pointsFor(s.kind, finishes[i]), 0);

/**
 * Whether a rival who ends level with Charles would be ranked ahead of him. Charles's finishes are given; the rival
 * takes other places. With few sessions left every way of scoring exactly the points of the tie is tried; with more,
 * the answer leans to the rival unless Charles has more wins than the rival could reach.
 */
export function tieGoesToRival(rival: Contender, mine: readonly number[], left: readonly LeftSession[], myFinishes: readonly number[], need: number): boolean {
  if (need < 0) return true;
  if (left.length > EXACT_TIE_SESSIONS) {
    const racesHeCanWin = left.filter((s, i) => s.kind === 'race' && myFinishes[i] !== 1).length;
    return !(mine[0] > (rival.places[0] ?? 0) + racesHeCanWin);
  }
  const options = left.map((s, i) => {
    const max = s.kind === 'race' ? RACE_POINTS.length : SPRINT_POINTS.length;
    const out = [0];
    for (let p = 1; p <= max; p++) if (p !== myFinishes[i]) out.push(p);
    return out;
  });
  const picks: number[] = [];
  const walk = (i: number, sum: number): boolean => {
    if (sum > need) return false;
    if (i === left.length) return sum === need && countback(placesAfter(rival.places, left, picks), mine) >= 0;
    for (const p of options[i]) {
      picks[i] = p;
      if (walk(i + 1, sum + pointsFor(left[i].kind, p))) return true;
    }
    return false;
  };
  return walk(0, 0);
}

/** The most points a rival may add and still finish behind Charles, when Charles has the finishes given. */
export function mostForRival(rival: Contender, me: Contender, left: readonly LeftSession[], myFinishes: readonly number[]): number {
  const total = me.points + pointsOf(left, myFinishes);
  const need = total - rival.points;
  if (need < 0) return -1;
  return tieGoesToRival(rival, placesAfter(me.places, left, myFinishes), left, myFinishes, need) ? need - 1 : need;
}

/**
 * The best place Charles can still finish the season in, with the drivers sure to stay ahead. The witness: Charles
 * wins every session left (no other outcome serves him better), the drivers sure to stay ahead and the backmarkers take
 * the other points, and no one else passes him. When the points cannot be spread so (a rare crowd of close rivals), the
 * closest rival is let past and the spread tried again.
 */
export function bestPlace(cs: readonly Contender[], meName: string, left: Left): { place: number; ahead: Contender[]; sure: Contender[] } {
  const me = cs.find((c) => sameDriver(c.name, meName));
  if (!me) return { place: cs.length + 1, ahead: [...cs], sure: [...cs] };
  const wins = left.sessions.map(() => 1);
  const final = me.points + left.maxPoints;
  const mine = placesAfter(me.places, left.sessions, wins);
  const others = cs.filter((c) => c !== me);
  const sure = others.filter((r) => r.points > final || (r.points === final && countback(r.places, mine) >= 0));
  const caps = new Map<Contender, number>(others.filter((r) => !sure.includes(r)).map((r) => [r, mostForRival(r, me, left.sessions, wins)]));
  const extra: Contender[] = [];
  for (;;) {
    if (spreads(left.sessions, sure.length + extra.length, [...caps.values()], others.length)) break;
    // let the rival with the least room past, and try again
    let closest: Contender | null = null;
    for (const [r, cap] of caps) if (!closest || cap < (caps.get(closest) ?? 0)) closest = r;
    if (!closest) break;
    caps.delete(closest);
    extra.push(closest);
  }
  const ahead = ranked([...sure, ...extra]);
  return { place: ahead.length + 1, ahead, sure: ranked(sure) };
}

/**
 * Whether the points of the sessions left (Charles taking each win) can go to the others without a capped driver going
 * over his cap: `free` drivers may take any points, the grid is filled up with drivers on no points.
 */
function spreads(left: readonly LeftSession[], free: number, caps: readonly number[], others: number): boolean {
  const room = [...caps];
  const backmarkers = Math.max(0, GRID - 1 - others);
  for (const s of left) {
    const values = (s.kind === 'race' ? RACE_POINTS : SPRINT_POINTS).slice(1);
    const used = new Set<number>();
    let freeLeft = free + backmarkers;
    for (const v of values) {
      if (freeLeft > 0) {
        freeLeft -= 1;
        continue;
      }
      let best = -1;
      for (let i = 0; i < room.length; i++) if (!used.has(i) && room[i] >= v && (best < 0 || room[i] > room[best])) best = i;
      if (best < 0) return false;
      used.add(best);
      room[best] -= v;
    }
  }
  return true;
}

/** One row of the standings with its gaps: both signed as the row's points minus the other driver's. */
export interface Gap {
  name: string;
  points: number;
  /** Points minus the leader's: 0 for the leader, below 0 for everyone behind him. */
  toLeader: number;
  /** Points minus Charles's: above 0 when the driver is ahead of Charles, below 0 when behind him, 0 on a tie or on his own row. */
  toMe: number;
  me: boolean;
}

/** The gap of every driver in a ranked table to the leader and to Charles; none when Charles is not in the table. */
export function gapsToMe(table: readonly Contender[], meName: string): Gap[] {
  const me = table.find((c) => sameDriver(c.name, meName));
  if (!me || table.length === 0) return [];
  const top = table[0].points;
  return table.map((c) => ({ name: c.name, points: c.points, toLeader: c.points - top, toMe: c.points - me.points, me: c === me }));
}

/** A gap as the column shows it: "+17" for a driver ahead of the one asked about, "-83" for one behind, "0" for a tie. */
export const gapLabel = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `-${-n}` : '0');

/** A gap to Charles in words, for the cell's title and the screen reader. */
export function gapWords(toMe: number): string {
  if (toMe === 0) return 'level with Charles';
  return `${plural(Math.abs(toMe), 'point')} ${toMe > 0 ? 'ahead of' : 'behind'} Charles`;
}

export interface Reach {
  /**
   * `clinched`: no rival can catch Charles with every point left. `open`: one can. `undecided`: no rival can pass him,
   * but one could tie him, and a tie goes to the countback, which a missing race result leaves unknown.
   */
  verdict: 'clinched' | 'open' | 'undecided';
  /** The rival nearest to catching him: his points, and the most he can reach with every point left. */
  closest: { name: string; points: number; most: number } | null;
}

/**
 * Whether Charles has clinched the title before the last race: every rival, given every race and sprint left won
 * (`left` counts the remaining rounds with their sprints) while Charles scores nothing, still ends behind him. A rival who
 * only ties him is settled on the countback, and not called when a finished race has no result here (`complete`).
 */
export function titleReach(cs: readonly Contender[], meName: string, left: Left, complete: boolean): Reach {
  const me = cs.find((c) => sameDriver(c.name, meName));
  if (!me) return { verdict: 'open', closest: null };
  const wins = left.sessions.map(() => 1);
  let closest: Reach['closest'] = null;
  let passes = false;
  let ties = false;
  let tieLost = false;
  for (const r of ranked(cs)) {
    if (r === me) continue;
    const most = r.points + left.maxPoints;
    if (!closest || most > closest.most) closest = { name: r.name, points: r.points, most };
    if (most > me.points) passes = true;
    else if (most === me.points) {
      ties = true;
      if (countback(placesAfter(r.places, left.sessions, wins), me.places) >= 0) tieLost = true;
    }
  }
  if (passes || (ties && tieLost && complete)) return { verdict: 'open', closest };
  if (ties && !complete) return { verdict: 'undecided', closest };
  return { verdict: 'clinched', closest };
}

export interface Margin {
  name: string;
  /** The points he is behind (or ahead, negative) now. */
  gap: number;
  /** The points he must add more than the rival over the sessions left; `gap` alone is enough on a better countback. */
  more: number;
}

/** The rivals Charles must still pass to reach his best place, with the margin he needs over each. */
export function margins(cs: readonly Contender[], meName: string, left: Left): Margin[] {
  const me = cs.find((c) => sameDriver(c.name, meName));
  if (!me) return [];
  const { sure } = bestPlace(cs, meName, left);
  return ranked(cs)
    .filter((r) => r !== me && !sure.includes(r) && order(r, me) < 0)
    .map((r) => ({ name: r.name, gap: r.points - me.points, more: r.points - me.points + 1 }));
}

export interface Scenario {
  id: 'all-wins' | 'one-second' | 'all-seconds';
  title: string;
  /** Charles's place in each session left. */
  finishes: number[];
  total: number;
  /** What each rival in the fight may add at most; -1 when he is already past Charles's total. */
  limits: { name: string; most: number }[];
}

/** Two to three worked examples in the research's form: what Charles does, his total, what each rival may add. */
export function scenarios(cs: readonly Contender[], meName: string, left: Left, rivals: readonly string[]): Scenario[] {
  const me = cs.find((c) => sameDriver(c.name, meName));
  if (!me || left.sessions.length === 0) return [];
  const n = left.sessions.length;
  const lastRace = left.sessions.map((s) => s.kind).lastIndexOf('race');
  const what = left.sprints > 0 ? 'race and sprint' : 'race';
  const plans: { id: Scenario['id']; title: string; finishes: number[] }[] = [
    { id: 'all-wins', title: n === 1 ? `Wins the last ${what}` : `Wins every ${what} left`, finishes: left.sessions.map(() => 1) },
  ];
  if (left.races >= 2 && lastRace >= 0) {
    plans.push({ id: 'one-second', title: left.races === 2 && left.sprints === 0 ? 'Wins one race, 2nd in the other' : 'Wins all but one race, 2nd in that one', finishes: left.sessions.map((_, i) => (i === lastRace ? 2 : 1)) });
  }
  plans.push({ id: 'all-seconds', title: n === 1 ? `2nd in the last ${what}` : `2nd in every ${what} left`, finishes: left.sessions.map(() => 2) });
  const fight = rivals.map((name) => cs.find((c) => c.name === name)).filter((c): c is Contender => !!c);
  return plans.map((p) => ({
    ...p,
    total: me.points + pointsOf(left.sessions, p.finishes),
    limits: fight.map((r) => ({ name: r.name, most: mostForRival(r, me, left.sessions, p.finishes) })),
  }));
}

export type Picks = Record<string, number>[];
export interface WhatIfRow extends Contender {
  added: number;
  rank: number;
}

/**
 * The calculator: the table after the finishes picked, one record per session left (driver name to place, 0 or no
 * entry for outside the points). The drivers not picked are held at their points. A place given twice in one session
 * is named in `clashes`.
 */
export function whatIf(cs: readonly Contender[], left: readonly LeftSession[], picks: Picks): { rows: WhatIfRow[]; clashes: string[] } {
  const rows: WhatIfRow[] = cs.map((c) => ({ ...c, places: [...c.places], added: 0, rank: 0 }));
  const clashes: string[] = [];
  left.forEach((s, i) => {
    const seen = new Map<number, string>();
    for (const [name, place] of Object.entries(picks[i] ?? {})) {
      if (!place) continue;
      const row = rows.find((r) => r.name === name);
      if (!row) continue;
      const other = seen.get(place);
      if (other) clashes.push(`${sessionLabel(s)}: ${surname(other)} and ${surname(name)} both ${ordinal(place)}`);
      seen.set(place, name);
      const pts = pointsFor(s.kind, place);
      row.points += pts;
      row.added += pts;
      if (s.kind === 'race') bump(row.places, place);
    }
  });
  const out = ranked(rows);
  out.forEach((r, i) => { r.rank = i + 1; });
  return { rows: out, clashes };
}

export interface RoundLine {
  round: number;
  event: string;
  date: string;
  leader: string;
  leaderPoints: number;
  me: number;
  gap: number;
  races: number;
  sprints: number;
  maxLeft: number;
  state: 'alive' | 'countback' | 'out';
  /** The leader's lead over second place is more than the points left: he is champion. */
  clinched: boolean;
}

/**
 * The title fight round by round ("when it was decided"), summed from the race and sprint results. `complete` is false
 * when a finished race or sprint has no result here: the lines would be wrong, so the window leaves them out.
 */
export function history(season: SeasonDoc | null, results: Readonly<Record<string, ResultDoc | null | undefined>>, meName: string = ME): { lines: RoundLine[]; complete: boolean; outSince: RoundLine | null; clinchedAt: RoundLine | null } {
  const table = new Map<string, Contender>();
  const lines: RoundLine[] = [];
  let complete = true;
  const rounds = (season?.rounds ?? []).filter((r) => r.status !== 'cancelled').sort((a, b) => a.round - b.round);
  rounds.forEach((round, i) => {
    const counted = round.sessions.filter((s) => scored(s.kind) && s.status !== 'cancelled');
    if (counted.length === 0 || !counted.every(isDone)) return;
    for (const s of counted) {
      const res = results[s.id];
      if (!res) {
        complete = false;
        continue;
      }
      for (const row of res.rows) {
        const key = [...table.keys()].find((k) => sameDriver(k, row.driverName)) ?? row.driverName;
        const c = table.get(key) ?? { name: key, points: 0, places: [] };
        c.points += typeof row.points === 'number' ? row.points : pointsFor(s.kind as Scored, row.position);
        if (s.kind === 'race' && row.position) bump(c.places, row.position);
        table.set(key, c);
      }
    }
    const later = rounds.slice(i + 1).flatMap((r) => r.sessions.filter((s) => scored(s.kind) && s.status !== 'cancelled'));
    const races = later.filter((s) => s.kind === 'race').length;
    const sprints = later.length - races;
    const maxLeft = maxPointsLeft(races, sprints);
    const now = ranked([...table.values()]);
    const leader = now[0];
    const me = now.find((c) => sameDriver(c.name, meName));
    if (!leader || !me) return;
    const gap = leader.points - me.points;
    const myBest = me.places.length ? [...me.places] : [0];
    myBest[0] += races;
    const state: RoundLine['state'] = gap < maxLeft ? 'alive' : gap === maxLeft && countback(myBest, leader.places) > 0 ? 'countback' : 'out';
    const second = now[1];
    const clinched = !!second && leader.points - second.points > maxLeft;
    const race = counted.find((s) => s.kind === 'race');
    lines.push({ round: round.round, event: round.name, date: race?.localDate ?? round.endDate, leader: leader.name, leaderPoints: leader.points, me: me.points, gap, races, sprints, maxLeft, state, clinched });
  });
  let outSince: RoundLine | null = null;
  for (let i = lines.length - 1; i >= 0 && lines[i].state === 'out'; i--) outSince = lines[i];
  const clinchedAt = lines.find((l) => l.clinched) ?? null;
  return { lines, complete, outSince, clinchedAt };
}

// The words.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** 2026-10-25 as "25 Oct 2026". */
export const shortDate = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
/** 1 as "1st", 22 as "22nd". */
export function ordinal(n: number): string {
  const t = n % 100;
  const s = t >= 11 && t <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
}
/** "Andrea Kimi Antonelli" as "Antonelli". */
export const surname = (name: string) => name.trim().split(/\s+/).pop() ?? name;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const sessionLabel = (s: LeftSession) => `${s.event.replace(/ Grand Prix$/, ' GP')}${s.kind === 'sprint' ? ' sprint' : ''}`;
export { sessionLabel };

/** "2 races and 1 sprint" or "2 races". */
export function leftWords(left: Left): string {
  if (left.races + left.sprints === 0) return 'no race';
  const parts = [plural(left.races, 'race')];
  if (left.sprints) parts.push(plural(left.sprints, 'sprint'));
  return parts.join(' and ');
}

/**
 * `clinched`: no rival can catch Charles before the last race. `out`: the title is out of his reach. `hidden`: Hide winners
 * is on, so the window shows nothing that would give a result away.
 */
export type ChampionState = 'alive' | 'countback' | 'clinched' | 'out' | 'final' | 'preseason' | 'waiting' | 'absent' | 'hidden';

export interface Preview {
  year: number;
  firstDate: string;
  firstPlace: string;
  races: number;
  sprints: number;
  maxPoints: number;
  rounds: number;
  text: string;
}

export interface ChampionView {
  state: ChampionState;
  year: number;
  headline: string;
  /** Plain sentences under the headline. */
  lines: string[];
  /** What it takes, in one sentence: the margins over the rivals in the way. */
  goal: string | null;
  /** The one-line sum, such as `250 + 50 = 300 < 304`, and what it means. */
  sum: { formula: string; words: string } | null;
  table: Contender[];
  /** The table's gaps to the leader and to Charles, row for row (empty when Charles is not in the table). */
  gaps: Gap[];
  /** The round the standings hold after. */
  after: { round: number; event: string } | null;
  me: Contender | null;
  left: Left;
  place: number | null;
  margins: Margin[];
  scenarios: Scenario[];
  /** The rivals the calculator offers beside Charles: the ones in the fight, three at most. */
  fight: string[];
  history: ReturnType<typeof history> | null;
  preview: Preview | null;
  /** False when a finished race has no result here, so the countback misses places. */
  complete: boolean;
}

/** The next season in a line: "Season starts 14 March in Bahrain. 680 points on offer (24 x 25 + 10 x 8)...". */
export function preview(season: SeasonDoc | null): Preview | null {
  const rounds = (season?.rounds ?? []).filter((r) => r.status !== 'cancelled').sort((a, b) => a.round - b.round);
  if (!season || rounds.length === 0) return null;
  const all = sessionsLeft({ ...season, rounds }, 0);
  const first = rounds[0];
  const firstRace = first.sessions.find((s) => s.kind === 'race');
  const firstDate = firstRace?.localDate ?? first.endDate;
  const place = first.country || first.city || first.name;
  const day = `${Number(firstDate.slice(8, 10))} ${LONG_MONTHS[Number(firstDate.slice(5, 7)) - 1]}`;
  const sum = all.sprints ? `${all.races} x 25 + ${all.sprints} x 8` : `${all.races} x 25`;
  return {
    year: season.season,
    firstDate,
    firstPlace: place,
    races: all.races,
    sprints: all.sprints,
    maxPoints: all.maxPoints,
    rounds: rounds.length,
    text: `Season starts ${day} in ${place}. ${all.maxPoints} points on offer (${sum}). Everyone, Charles included, is on 0.`,
  };
}

export interface ChampionInput {
  season: SeasonDoc | null;
  standings: StandingsDoc | null;
  results: Readonly<Record<string, ResultDoc | null | undefined>>;
  next: SeasonDoc | null;
  me?: string;
  /** The "Hide winners" setting: on, the window gives no standings, gap, leader or title state (the user, 12 Dec 2026). */
  hideWinners?: boolean;
}

/** What the window says while winners are hidden, and why. It reads no standings or result. */
export function hiddenView(): ChampionView {
  return {
    state: 'hidden', year: 0, headline: 'Winners are hidden', goal: null, sum: null, table: [], gaps: [], after: null, me: null, left: sessionsLeft(null, 0), place: null, margins: [], scenarios: [], fight: [], history: null, preview: null, complete: true,
    lines: ['Hide winners is on, and the standings, the gaps, who leads and whether the title is decided would each give a result away. Turn Hide winners off to see how Charles can become champion.'],
  };
}

/** Everything the window shows, in every state (RW.RESEARCH 7.7), computed from the data: never typed in. */
export function championView(input: ChampionInput): ChampionView {
  const meName = input.me ?? ME;
  const year = input.season?.season ?? input.next?.season ?? 0;
  if (input.hideWinners) return { ...hiddenView(), year };
  const empty: Omit<ChampionView, 'state' | 'headline' | 'lines'> = {
    year, goal: null, sum: null, table: [], gaps: [], after: null, me: null, left: sessionsLeft(input.season, input.standings?.afterRound ?? 0), place: null, margins: [], scenarios: [], fight: [], history: null, preview: null, complete: true,
  };
  if (!input.standings || input.standings.rows.length === 0) {
    const upcoming = input.season ?? input.next;
    const started = (upcoming?.rounds ?? []).some((r) => r.sessions.some((s) => scored(s.kind) && isDone(s)));
    const p = started ? null : preview(upcoming);
    if (p) return { ...empty, state: 'preseason', year: p.year, headline: `Season ${p.year}`, lines: [p.text], preview: p };
    return { ...empty, state: 'waiting', headline: 'The standings are not in yet', lines: ['They come with the first race result. The window fills in by itself.'] };
  }
  const { list, complete } = contenders(input.standings, input.season, input.results);
  const left = sessionsLeft(input.season, input.standings.afterRound);
  const me = list.find((c) => sameDriver(c.name, meName)) ?? null;
  const hist = history(input.season, input.results, meName);
  const afterRound = input.standings.afterRound;
  const after = { round: afterRound, event: input.season?.rounds.find((r) => r.round === afterRound)?.name ?? `Round ${afterRound}` };
  const base = { ...empty, table: list, gaps: gapsToMe(list, meName), after, me, left, complete, history: hist.complete && hist.lines.length ? hist : null };
  const leader = list[0];
  const myPlace = me ? list.indexOf(me) + 1 : null;

  if (left.sessions.length === 0) {
    const p = preview(input.next);
    const meLine = me ? `Charles ${ordinal(myPlace ?? 0)} with ${me.points} points.` : 'Charles did not score this season.';
    return {
      ...base,
      state: 'final',
      place: myPlace,
      headline: `${year} final: ${surname(leader.name)} champion; ${meLine.replace(/\.$/, '')}`,
      lines: [hist.clinchedAt && hist.complete ? `${surname(leader.name)} made it sure at the ${hist.clinchedAt.event} (round ${hist.clinchedAt.round}, ${shortDate(hist.clinchedAt.date)}).` : `${surname(leader.name)} won the title with ${leader.points} points.`, ...(p ? [`Next: ${p.text}`] : [])],
      preview: p,
    };
  }
  if (!me) {
    return { ...base, state: 'absent', headline: 'Charles is not in this season\'s standings', lines: [`${leftWords(left)} left, ${left.maxPoints} points at most.`] };
  }

  const best = bestPlace(list, meName, left);
  const ms = margins(list, meName, left);
  const final = me.points + left.maxPoints;
  const leftLine = `${leftWords(left)} left: ${left.maxPoints} points at most.`;
  const fight = (ms.length ? ms.map((m) => m.name) : list.filter((c) => c !== me && c.points + left.maxPoints >= me.points).map((c) => c.name)).slice(0, 3);
  const examples = scenarios(list, meName, left, fight);
  const marginWords = ms.map((m) => `at least ${m.more} more points than ${surname(m.name)} (${m.gap} more on a better countback)`);
  // a tie on points is settled on the countback, which a race result missing here leaves open
  const unsure = ' Some race results are not on this device yet, so this tie on points may go the other way.';

  const reach = titleReach(list, meName, left, complete);
  if (reach.verdict === 'clinched' && reach.closest && me === leader) {
    const { closest } = reach;
    const tie = closest.most === me.points;
    const when = hist.clinchedAt && hist.complete && sameDriver(hist.clinchedAt.leader, meName) ? ` He made it sure at the ${hist.clinchedAt.event} (round ${hist.clinchedAt.round}, ${shortDate(hist.clinchedAt.date)}).` : '';
    return {
      ...base,
      state: 'clinched',
      place: 1,
      headline: 'Charles has clinched the title',
      lines: [`He leads with ${me.points} points, ${me.points - (list[1]?.points ?? 0)} ahead of ${surname(list[1]?.name ?? 'the field')}. ${leftLine}${when}`],
      sum: {
        formula: `${closest.points} + ${left.maxPoints} = ${closest.most} ${tie ? '=' : '<'} ${me.points}`,
        words: tie
          ? `Even with every point left, ${surname(closest.name)} only ties Charles's ${me.points}, and Charles wins the countback, so no one can catch him.`
          : `${surname(closest.name)} can reach ${closest.most} at most, below Charles's ${me.points}, so no one can catch him.`,
      },
    };
  }

  if (best.place === 1) {
    const onCountback = leader !== me && leader.points === final;
    const lines = me === leader
      ? [`He leads with ${me.points} points, ${me.points - (list[1]?.points ?? 0)} ahead of ${surname(list[1]?.name ?? 'the field')}. ${leftLine}`]
      : [`He is ${ordinal(myPlace ?? 0)} with ${me.points} points, ${leader.points - me.points} behind ${surname(leader.name)}. ${leftLine}`];
    if (reach.verdict === 'undecided') lines.push(`Only a tie on points can still stop him, and the countback is not called: some race results are not on this device yet.`);
    return {
      ...base,
      state: onCountback ? 'countback' : 'alive',
      place: 1,
      headline: onCountback ? `Only if he wins every ${left.sprints ? 'race and sprint' : 'race'} left and ${surname(leader.name)} scores nothing` : 'Charles can still be champion',
      lines: onCountback ? [...lines, `Level on points, the countback decides: the most wins, then the most 2nd places.${complete ? '' : unsure}`] : lines,
      sum: { formula: `${me.points} + ${left.maxPoints} = ${final} ${onCountback ? '=' : '>'} ${leader.points}`, words: onCountback ? `His best total only ties ${surname(leader.name)}'s ${leader.points}.` : `His best total is above ${surname(leader.name)}'s ${leader.points}.` },
      goal: ms.length ? `Over what is left he must score ${joinWords(marginWords)}.` : null,
      margins: ms,
      scenarios: examples,
      fight,
    };
  }

  // the driver sure to stay ahead with the fewest points: the one the one-line sum compares with
  const blocker = best.sure[best.sure.length - 1];
  const outWords = hist.outSince && hist.complete ? `Mathematically out since the ${hist.outSince.event} (round ${hist.outSince.round}, ${shortDate(hist.outSince.date)}).` : `Mathematically out: ${leader.points - me.points} behind with ${left.maxPoints} points left.`;
  const champ = hist.clinchedAt && hist.complete ? `${surname(leader.name)} is champion since the ${hist.clinchedAt.event} (round ${hist.clinchedAt.round}).` : `${surname(leader.name)} leads with ${leader.points}.`;
  const open = best.place < (myPlace ?? 0) ? `What is still open for Charles: ${ordinal(best.place)} place in the standings.` : `He is ${ordinal(myPlace ?? 0)}, the best place still open to him.`;
  const lines = [outWords, `${champ} ${open}`, `He is ${ordinal(myPlace ?? 0)} with ${me.points} points. ${leftLine}`];
  if (!complete && blocker && blocker.points === final) lines.push(unsure.trim());
  const lost = best.place === 2 ? 'the title is' : best.place === 3 ? '2nd place and the title are' : `${ordinal(best.place - 1)} place and above are`;
  const sum = blocker
    ? blocker.points > final
      ? { formula: `${me.points} + ${left.maxPoints} = ${final} < ${blocker.points}`, words: `His best total is below ${surname(blocker.name)}'s ${blocker.points}, so ${lost} out of reach.` }
      : { formula: `${me.points} + ${left.maxPoints} = ${final} = ${blocker.points}`, words: `His best total only ties ${surname(blocker.name)}'s ${blocker.points}, and ${surname(blocker.name)} wins the countback, so ${lost} out of reach.` }
    : null;
  const goal = ms.length ? `${ordinal(best.place)} is still possible if he scores ${joinWords(marginWords)} over what is left.` : null;
  return { ...base, state: 'out', place: best.place, headline: 'Not this season.', lines, goal, sum, margins: ms, scenarios: examples, fight };
}

function joinWords(parts: readonly string[]): string {
  if (parts.length <= 1) return parts[0] ?? '';
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/**
 * The season the window is about, and the one after it: the latest F1 season whose first race or sprint has started
 * (between seasons that is the one just ended, shown with its final table and the next season's opening), or before
 * any has started the first one with a calendar.
 */
export function pickSeasons(seasons: readonly SeasonDoc[], now: number): { current: SeasonDoc | null; next: SeasonDoc | null } {
  const f1 = seasons.filter((s) => s.series === 'f1' && s.rounds.length > 0).sort((a, b) => a.season - b.season);
  const started = f1.filter((s) => s.rounds.some((r) => r.status !== 'cancelled' && r.sessions.some((x) => scored(x.kind) && x.status !== 'cancelled' && Date.parse(x.startUtc) <= now)));
  const current = started[started.length - 1] ?? f1[0] ?? null;
  const next = current ? f1.find((s) => s.season === current.season + 1) ?? null : null;
  return { current, next };
}
