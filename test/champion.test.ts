// RW.CHAMPION: the maths of the champion window on worked examples. The first set is the real 2026 table after round 21
// (RW.RESEARCH 7.1, recomputed from Jolpica on 2026-11-26), whose answers the research checked by enumeration (7.6).
import { describe, expect, it } from 'vitest';
import {
  ME, bestPlace, pickSeasons, championView, contenders, countback, gapLabel, gapWords, gapsToMe, hiddenView, history, leftWords, margins, maxPointsLeft, ordinal, pointsFor, preview, ranked, scenarios, sessionsLeft, shortDate, titleReach, whatIf,
  type Contender,
} from '../src/lib/champion';
import type { ResultDoc, Round, SeasonDoc, Session, StandingsDoc } from '../src/lib/raceData';

const sess = (id: string, kind: Session['kind'], date: string, done = false): Session => ({
  id, kind, name: kind, startUtc: `${date}T${kind === 'sprint' ? '10' : '14'}:00:00Z`, endUtc: null, localDate: date, timeConfidence: 'confirmed',
  status: done ? 'completed' : 'upcoming', resultsState: done ? 'final' : 'none',
});
const rnd = (round: number, name: string, sessions: Session[], country = 'Somewhere'): Round => ({
  round, name, circuitName: 'Circuit', city: 'City', country, countryCode: 'XX', timeZone: 'UTC', lat: null, long: null,
  startDate: sessions[0].localDate, endDate: sessions[sessions.length - 1].localDate,
  status: sessions.every((s) => s.status === 'completed') ? 'completed' : 'scheduled',
  source: { name: 'test', url: 'https://example.com', fetchedAt: '2026-11-26T00:00:00Z' }, sessions,
});
const season = (year: number, rounds: Round[]): SeasonDoc => ({ series: 'f1', season: year, rounds });
const c = (name: string, points: number, places: number[] = []): Contender => ({ name, points, places });
const standings = (afterRound: number, rows: [string, number, number?][]): StandingsDoc => ({
  kind: 'drivers', afterRound, rows: rows.map(([name, points, wins], i) => ({ position: i + 1, name, points, ...(wins !== undefined ? { wins } : {}) })),
});
const result = (order: string[]): ResultDoc => ({ state: 'final', fetchedAt: '2026-01-01T00:00:00Z', rows: order.map((driverName, i) => ({ position: i + 1, driverName, team: 'Team', timeOrGap: '' })) });

const ANT = 'Andrea Kimi Antonelli';
const VER = 'Max Verstappen';
const HAM = 'Lewis Hamilton';
const RUS = 'George Russell';
const NOR = 'Lando Norris';
const LEC = 'Charles Leclerc';
const PIA = 'Oscar Piastri';

describe('the points and the countback', () => {
  it('pays races and sprints by the 2026 table, and adds up what is left', () => {
    expect([1, 2, 3, 10, 11].map((p) => pointsFor('race', p))).toEqual([25, 18, 15, 1, 0]);
    expect([1, 2, 8, 9].map((p) => pointsFor('sprint', p))).toEqual([8, 7, 1, 0]);
    expect(pointsFor('race', null)).toBe(0);
    expect(maxPointsLeft(2, 0)).toBe(50);
    expect(maxPointsLeft(24, 10)).toBe(680);
  });

  it('breaks a tie on wins, then 2nd places, then 3rd places', () => {
    expect(countback([3, 4, 1], [3, 2, 2])).toBeGreaterThan(0); // Russell ahead of Norris on 264 (RW.RESEARCH 7.1)
    expect(countback([1, 3], [1, 3, 0])).toBe(0);
    expect(ranked([c(NOR, 264, [3, 2, 2]), c(RUS, 264, [3, 4, 1]), c(HAM, 267, [1])]).map((x) => x.name)).toEqual([HAM, RUS, NOR]);
  });

  it('says it in plain words', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd']);
    expect(shortDate('2026-10-25')).toBe('25 Oct 2026');
  });
});

// After round 21 (Las Vegas), 26 Nov 2026: Qatar and Abu Dhabi left, no sprint.
const today = [c(ANT, 402, [9, 3, 4]), c(VER, 304, [4, 5, 4]), c(HAM, 267, [1, 3, 3]), c(RUS, 264, [3, 4, 1]), c(NOR, 264, [3, 2, 2]), c(LEC, 250, [1, 3, 2]), c(PIA, 167, [0, 1, 2]), c('Isack Hadjar', 122)];
const s2026 = season(2026, [
  rnd(21, 'Las Vegas Grand Prix', [sess('r21-q', 'qualifying', '2026-11-20', true), sess('r21-race', 'race', '2026-11-21', true)]),
  rnd(22, 'Qatar Grand Prix', [sess('r22-q', 'qualifying', '2026-11-28'), sess('r22-race', 'race', '2026-11-29')]),
  rnd(23, 'Abu Dhabi Grand Prix', [sess('r23-q', 'qualifying', '2026-12-05'), sess('r23-race', 'race', '2026-12-06')]),
]);

describe('the real 2026 table after round 21: out of the title, third still open', () => {
  const left = sessionsLeft(s2026, 21);

  it('counts 2 races and no sprint left: 50 points at most', () => {
    expect([left.races, left.sprints, left.maxPoints]).toEqual([2, 0, 50]);
    expect(left.sessions.map((s) => s.sessionId)).toEqual(['r22-race', 'r23-race']);
    expect(leftWords(left)).toBe('2 races');
  });

  it('finds third the best place still possible, with Antonelli and Verstappen sure to stay ahead', () => {
    const best = bestPlace(today, ME, left);
    expect(best.place).toBe(3);
    expect(best.sure.map((x) => x.name)).toEqual([ANT, VER]);
  });

  it('gives the margins of RW.RESEARCH 7.6: 18 more than Hamilton (17 on countback), 15 more than Russell and Norris (14)', () => {
    expect(margins(today, ME, left)).toEqual([
      { name: HAM, gap: 17, more: 18 },
      { name: RUS, gap: 14, more: 15 },
      { name: NOR, gap: 14, more: 15 },
    ]);
  });

  it('works the three examples of the research, the ties settled on countback', () => {
    const ex = scenarios(today, ME, left, [HAM, RUS, NOR]);
    expect(ex.map((e) => [e.title, e.total, e.limits.map((l) => l.most)])).toEqual([
      ['Wins every race left', 300, [33, 35, 35]], // Hamilton must not take 2nd twice; Russell and Norris neither
      ['Wins one race, 2nd in the other', 293, [26, 28, 28]],
      ['2nd in every race left', 286, [19, 21, 21]],
    ]);
  });

  it('runs the calculator: a 303 beats a 300, a tie on 300 goes to Charles on wins, a place taken twice is named', () => {
    const twice2nd = whatIf(today, left.sessions, [{ [LEC]: 1, [HAM]: 2 }, { [LEC]: 1, [HAM]: 2 }]);
    expect(twice2nd.rows.slice(0, 4).map((r) => [r.name, r.points])).toEqual([[ANT, 402], [VER, 304], [HAM, 303], [LEC, 300]]);
    const tie = whatIf(today, left.sessions, [{ [LEC]: 1, [HAM]: 2 }, { [LEC]: 1, [HAM]: 3 }]);
    expect(tie.rows.find((r) => r.name === LEC)?.rank).toBe(3);
    expect(tie.rows.find((r) => r.name === HAM)).toMatchObject({ points: 300, added: 33, rank: 4 });
    expect(whatIf(today, left.sessions, [{ [LEC]: 1, [HAM]: 1 }, {}]).clashes).toEqual(['Qatar GP: Leclerc and Hamilton both 1st']);
  });

  it('shows the eliminated state with the sum on one line', () => {
    const v = championView({ season: s2026, standings: standings(21, today.map((x) => [x.name, x.points, x.places[0] ?? 0])), results: {}, next: null });
    expect(v.state).toBe('out');
    expect(v.headline).toBe('Not this season.');
    expect(v.place).toBe(3);
    expect(v.sum).toEqual({ formula: '250 + 50 = 300 < 304', words: "His best total is below Verstappen's 304, so 2nd place and the title are out of reach." });
    expect(v.lines[0]).toBe('Mathematically out: 152 behind with 50 points left.');
    expect(v.goal).toBe('3rd is still possible if he scores at least 18 more points than Hamilton (17 more on a better countback), at least 15 more points than Russell (14 more on a better countback) and at least 15 more points than Norris (14 more on a better countback) over what is left.');
    expect(v.fight).toEqual([HAM, RUS, NOR]);
    // the race result of round 21 is not here, so the countback misses its places and says so
    expect(v.complete).toBe(false);
  });
});

describe('a weekend with a sprint', () => {
  const finale = season(2026, [rnd(23, 'Abu Dhabi Grand Prix', [sess('r23-sprint', 'sprint', '2026-12-05'), sess('r23-race', 'race', '2026-12-06')])]);

  it('counts a sprint as 8 points more, and keeps the title open for a 30-point gap', () => {
    const left = sessionsLeft(finale, 22);
    expect([left.races, left.sprints, left.maxPoints]).toEqual([1, 1, 33]);
    expect(leftWords(left)).toBe('1 race and 1 sprint');
    const v = championView({ season: finale, standings: standings(22, [[VER, 300, 5], [LEC, 270, 4]]), results: {}, next: null });
    expect(v.state).toBe('alive');
    expect(v.headline).toBe('Charles can still be champion');
    expect(v.sum?.formula).toBe('270 + 33 = 303 > 300');
    expect(v.goal).toBe('Over what is left he must score at least 31 more points than Verstappen (30 more on a better countback).');
    expect(v.scenarios.map((s) => [s.title, s.total, s.limits[0].most])).toEqual([
      ['Wins every race and sprint left', 303, 2], // a 3-point Verstappen ties, and wins it on his deeper places
      ['2nd in every race and sprint left', 295, -1],
    ]);
  });

  it('leaves the race of the standings round open once its sprint is in', () => {
    const half = season(2026, [rnd(23, 'Abu Dhabi Grand Prix', [sess('r23-sprint', 'sprint', '2026-12-05', true), sess('r23-race', 'race', '2026-12-06')])]);
    const left = sessionsLeft(half, 23);
    expect([left.races, left.sprints, left.maxPoints]).toEqual([1, 0, 25]);
  });

  it('counts no cancelled session', () => {
    const off = season(2026, [rnd(23, 'Abu Dhabi Grand Prix', [{ ...sess('r23-sprint', 'sprint', '2026-12-05'), status: 'cancelled' }, sess('r23-race', 'race', '2026-12-06')])]);
    expect(sessionsLeft(off, 22).maxPoints).toBe(25);
  });
});

describe('the countback tie-break', () => {
  const last = season(2026, [rnd(23, 'Abu Dhabi Grand Prix', [sess('r23-race', 'race', '2026-12-06')])]);
  const left = sessionsLeft(last, 22);

  it('keeps him alive on countback only when a tie on points goes his way', () => {
    const v = championView({ season: last, standings: standings(22, [[VER, 325, 2], [LEC, 300, 2]]), results: {}, next: null });
    expect(v.state).toBe('countback');
    expect(v.headline).toBe('Only if he wins every race left and Verstappen scores nothing');
    expect(v.sum?.formula).toBe('300 + 25 = 325 = 325');
  });

  it('puts him out when the leader wins that tie', () => {
    const best = bestPlace([c(VER, 325, [3, 1]), c(LEC, 300, [2])], ME, left);
    expect(best.place).toBe(2);
    const v = championView({ season: last, standings: standings(22, [[VER, 325, 3], [LEC, 300, 2]]), results: {}, next: null });
    expect(v.state).toBe('out');
    expect(v.sum?.formula).toBe('300 + 25 = 325 = 325');
  });
});

describe('no longer possible: the round it was decided', () => {
  const D = (n: number) => `Driver ${n}`;
  const order = (p2: string, p3: string, p4: string) => [ANT, p2, p3, p4, RUS, D(5), D(6), D(7), D(8), LEC];
  const s = season(2026, [
    rnd(1, 'Australian Grand Prix', [sess('r1-race', 'race', '2026-03-08', true)], 'Australia'),
    rnd(2, 'Chinese Grand Prix', [sess('r2-race', 'race', '2026-03-15', true)], 'China'),
    rnd(3, 'Japanese Grand Prix', [sess('r3-race', 'race', '2026-03-29', true)], 'Japan'),
    rnd(4, 'Bahrain Grand Prix', [sess('r4-race', 'race', '2026-04-12')], 'Bahrain'),
  ]);
  const results = { 'r1-race': result(order(D(2), D(3), D(4))), 'r2-race': result(order(D(3), D(4), D(2))), 'r3-race': result(order(D(4), D(2), D(3))) };
  const table = standings(3, [[ANT, 75, 3], [D(2), 45, 0], [D(3), 45, 0], [D(4), 45, 0], [RUS, 30, 0], [D(5), 24, 0], [D(6), 18, 0], [D(7), 12, 0], [D(8), 6, 0], [LEC, 3, 0]]);

  it('reads the fight round by round from the results', () => {
    const h = history(s, results);
    expect(h.complete).toBe(true);
    expect(h.lines.map((l) => [l.round, l.gap, l.maxLeft, l.state, l.clinched])).toEqual([
      [1, 24, 75, 'alive', false],
      [2, 48, 50, 'alive', false],
      [3, 72, 25, 'out', true],
    ]);
    expect(h.outSince?.round).toBe(3);
    expect(h.clinchedAt?.round).toBe(3);
  });

  it('says since when he is out and who is champion', () => {
    const v = championView({ season: s, standings: table, results, next: null });
    expect(v.state).toBe('out');
    expect(v.lines[0]).toBe('Mathematically out since the Japanese Grand Prix (round 3, 29 Mar 2026).');
    expect(v.lines[1]).toBe('Antonelli is champion since the Japanese Grand Prix (round 3). What is still open for Charles: 6th place in the standings.');
    expect(v.place).toBe(6);
    expect(v.history?.lines).toHaveLength(3);
    expect(v.complete).toBe(true);
  });

  it('counts the countback places from the race results, the wins from the standings, and no sprint place', () => {
    const withSprint = season(2026, [...s.rounds.slice(0, 3), rnd(4, 'Bahrain Grand Prix', [sess('r4-sprint', 'sprint', '2026-04-11', true), sess('r4-race', 'race', '2026-04-12')], 'Bahrain')]);
    const all = { ...results, 'r4-sprint': result([LEC, ANT]) };
    const { list, complete } = contenders(standings(4, [[ANT, 82, 3], [LEC, 11, 0]]), withSprint, all);
    expect(list.find((x) => x.name === LEC)?.places).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 3]);
    expect(list.find((x) => x.name === ANT)?.places).toEqual([3]);
    expect(complete).toBe(true);
    expect(contenders(table, s, { 'r1-race': results['r1-race'] }).complete).toBe(false);
  });

  it('names the round the title was made sure only when every result is here', () => {
    const ended = season(2026, [...s.rounds.slice(0, 3), rnd(4, 'Bahrain Grand Prix', [sess('r4-race', 'race', '2026-04-12', true)], 'Bahrain')]);
    const partial = { 'r2-race': results['r2-race'], 'r3-race': results['r3-race'], 'r4-race': result(order(D(2), D(3), D(4))) };
    const final = standings(4, [[ANT, 100, 4], [D(2), 63, 0], [D(3), 60, 0], [D(4), 57, 0], [LEC, 4, 0]]);
    // with round 1 missing, the sums alone would say round 4, a round too late
    expect(history(ended, partial).clinchedAt?.round).toBe(4);
    const v = championView({ season: ended, standings: final, results: partial, next: null });
    expect(v.state).toBe('final');
    expect(v.lines[0]).toBe('Antonelli won the title with 100 points.');
    const whole = championView({ season: ended, standings: final, results: { ...partial, 'r1-race': results['r1-race'] }, next: null });
    expect(whole.lines[0]).toBe('Antonelli made it sure at the Japanese Grand Prix (round 3, 29 Mar 2026).');
  });
});

// RW.CHAMPION.RIVALS: the gap to each rival, the clinched state, the mirror out-of-reach state, and Hide winners.
describe('the gap to each rival', () => {
  const real = standings(21, today.map((x) => [x.name, x.points, x.places[0] ?? 0]));

  it('gives every row its gap to the leader and to Charles, signed as the driver minus the other', () => {
    const gaps = gapsToMe(today, ME);
    expect(gaps.map((g) => [g.name, g.toLeader, g.toMe, g.me])).toEqual([
      [ANT, 0, 152, false],
      [VER, -98, 54, false],
      [HAM, -135, 17, false],
      [RUS, -138, 14, false],
      [NOR, -138, 14, false],
      [LEC, -152, 0, true],
      [PIA, -235, -83, false],
      ['Isack Hadjar', -280, -128, false],
    ]);
  });

  it('has none when Charles is not in the table', () => {
    expect(gapsToMe(today.filter((x) => x.name !== LEC), ME)).toEqual([]);
    expect(gapsToMe([], ME)).toEqual([]);
  });

  it('writes a gap as +17, -83 or 0, and in words for the screen reader', () => {
    expect([152, 17, 1, 0, -1, -83].map(gapLabel)).toEqual(['+152', '+17', '+1', '0', '-1', '-83']);
    expect(gapWords(17)).toBe('17 points ahead of Charles');
    expect(gapWords(-1)).toBe('1 point behind Charles');
    expect(gapWords(0)).toBe('level with Charles');
  });

  it('comes with the view, row for row, in every state with a table', () => {
    const v = championView({ season: s2026, standings: real, results: {}, next: null });
    expect(v.gaps).toHaveLength(v.table.length);
    expect(v.gaps.map((g) => g.name)).toEqual(v.table.map((x) => x.name));
    expect(v.gaps.find((g) => g.name === HAM)).toMatchObject({ toMe: 17, toLeader: -135 });
    expect(v.gaps.filter((g) => g.me).map((g) => g.name)).toEqual([LEC]);
    // the final table after the last race too
    const done = season(2026, [rnd(23, 'Abu Dhabi Grand Prix', [sess('r23-race', 'race', '2026-12-06', true)])]);
    const fin = championView({ season: done, standings: standings(23, [[ANT, 427, 10], [LEC, 262, 1]]), results: { 'r23-race': result([ANT, LEC]) }, next: null });
    expect(fin.state).toBe('final');
    expect(fin.gaps.map((g) => g.toMe)).toEqual([165, 0]);
  });
});

describe('Charles has clinched the title', () => {
  // after round 21: a sprint and a race at Qatar, a race at Abu Dhabi left, 58 points at most
  const run = season(2026, [
    rnd(21, 'Las Vegas Grand Prix', [sess('r21-race', 'race', '2026-11-21', true)]),
    rnd(22, 'Qatar Grand Prix', [sess('r22-sprint', 'sprint', '2026-11-28'), sess('r22-race', 'race', '2026-11-29')]),
    rnd(23, 'Abu Dhabi Grand Prix', [sess('r23-race', 'race', '2026-12-06')]),
  ]);
  const left = sessionsLeft(run, 21);
  const here = { 'r21-race': result([LEC, VER, HAM]) };
  const view = (rows: [string, number, number?][], results: Record<string, ResultDoc | null> = here) => championView({ season: run, standings: standings(21, rows), results, next: null });

  it('counts the sprint round: 2 races and 1 sprint, 58 points at most', () => {
    expect([left.races, left.sprints, left.maxPoints]).toEqual([2, 1, 58]);
  });

  it('is clinched when no rival can reach his points, sprint included', () => {
    expect(titleReach([c(LEC, 400, [6]), c(VER, 340, [4]), c(HAM, 300)], ME, left, true)).toEqual({ verdict: 'clinched', closest: { name: VER, points: 340, most: 398 } });
    const v = view([[LEC, 400, 6], [VER, 340, 4], [HAM, 300, 1]]);
    expect(v.state).toBe('clinched');
    expect(v.place).toBe(1);
    expect(v.headline).toBe('Charles has clinched the title');
    expect(v.lines).toEqual(['He leads with 400 points, 60 ahead of Verstappen. 2 races and 1 sprint left: 58 points at most.']);
    expect(v.sum).toEqual({ formula: '340 + 58 = 398 < 400', words: "Verstappen can reach 398 at most, below Charles's 400, so no one can catch him." });
    expect([v.goal, v.scenarios, v.margins, v.fight]).toEqual([null, [], [], []]);
    expect(v.gaps.map((g) => g.toMe)).toEqual([0, -60, -100]);
  });

  it('is not clinched while a rival can still pass him: the sprint counts, the race alone would not', () => {
    expect(view([[LEC, 400, 6], [VER, 348, 4]]).state).toBe('alive'); // 348 + 58 = 406
    const noSprint = season(2026, [run.rounds[0], rnd(22, 'Qatar Grand Prix', [sess('r22-race', 'race', '2026-11-29')]), run.rounds[2]]);
    expect(championView({ season: noSprint, standings: standings(21, [[LEC, 400, 6], [VER, 348, 4]]), results: here, next: null }).state).toBe('clinched'); // 348 + 50 = 398
    const v = view([[LEC, 400, 6], [VER, 343, 4]]); // 343 + 58 = 401
    expect(v.state).toBe('alive');
    expect(v.headline).toBe('Charles can still be champion');
  });

  it('is not clinched when he is not the leader', () => {
    expect(view([[VER, 420, 6], [LEC, 400, 4]]).state).not.toBe('clinched');
  });

  it('settles a tie on points on the countback when every result is here', () => {
    // 342 + 58 = 400: Verstappen ties with all wins, on 4 + 2 = 6 wins against Charles's 7
    const won = view([[LEC, 400, 7], [VER, 342, 4]]);
    expect(won.complete).toBe(true);
    expect(won.state).toBe('clinched');
    expect(won.sum?.formula).toBe('342 + 58 = 400 = 400');
    expect(won.sum?.words).toBe("Even with every point left, Verstappen only ties Charles's 400, and Charles wins the countback, so no one can catch him.");
    // on 6 wins each, Verstappen's 2nd place from round 21 decides it for him
    expect(view([[LEC, 400, 6], [VER, 342, 4]]).state).toBe('alive');
  });

  it('does not call a tie on points while an earlier result is missing', () => {
    const missing = view([[LEC, 400, 7], [VER, 342, 4]], {});
    expect(missing.complete).toBe(false);
    expect(titleReach(missing.table, ME, left, false).verdict).toBe('undecided');
    expect(missing.state).toBe('alive');
    expect(missing.headline).toBe('Charles can still be champion');
    expect(missing.lines).toContain('Only a tie on points can still stop him, and the countback is not called: some race results are not on this device yet.');
    // more points than any rival can reach does not depend on the countback: still clinched
    const sure = view([[LEC, 400, 7], [VER, 340, 4]], {});
    expect(sure.complete).toBe(false);
    expect(sure.state).toBe('clinched');
  });

  it('names the round he made it sure when every result is here', () => {
    const D = (n: number) => `Driver ${n}`;
    const order = (p2: string, p3: string, p4: string) => [LEC, p2, p3, p4, RUS, D(5), D(6), D(7), D(8), ANT];
    const s = season(2026, [
      rnd(1, 'Australian Grand Prix', [sess('r1-race', 'race', '2026-03-08', true)], 'Australia'),
      rnd(2, 'Chinese Grand Prix', [sess('r2-race', 'race', '2026-03-15', true)], 'China'),
      rnd(3, 'Japanese Grand Prix', [sess('r3-race', 'race', '2026-03-29', true)], 'Japan'),
      rnd(4, 'Bahrain Grand Prix', [sess('r4-race', 'race', '2026-04-12')], 'Bahrain'),
    ]);
    const results = { 'r1-race': result(order(D(2), D(3), D(4))), 'r2-race': result(order(D(3), D(4), D(2))), 'r3-race': result(order(D(4), D(2), D(3))) };
    const table = standings(3, [[LEC, 75, 3], [D(2), 45, 0], [D(3), 45, 0], [D(4), 45, 0], [RUS, 30, 0], [D(5), 24, 0], [D(6), 18, 0], [D(7), 12, 0], [D(8), 6, 0], [ANT, 3, 0]]);
    const v = championView({ season: s, standings: table, results, next: null });
    expect(v.state).toBe('clinched');
    expect(v.sum?.formula).toBe('45 + 25 = 70 < 75');
    expect(v.lines[0]).toMatch(/^He leads with 75 points, 30 ahead of \d\. 1 race left: 25 points at most\. He made it sure at the Japanese Grand Prix \(round 3, 29 Mar 2026\)\.$/);
    // without the results the round is not named, the state stands on the points alone
    const bare = championView({ season: s, standings: table, results: {}, next: null });
    expect(bare.state).toBe('clinched');
    expect(bare.lines[0]).not.toContain('made it sure');
  });
});

describe('out of reach, with an earlier result missing', () => {
  // Qatar is done and has no result here; Abu Dhabi is the last race: 25 points at most
  const partial = season(2026, [
    rnd(22, 'Qatar Grand Prix', [sess('r22-race', 'race', '2026-11-29', true)]),
    rnd(23, 'Abu Dhabi Grand Prix', [sess('r23-race', 'race', '2026-12-06')]),
  ]);
  const view = (rows: [string, number, number?][], results: Record<string, ResultDoc | null> = {}) => championView({ season: partial, standings: standings(22, rows), results, next: null });

  it('is out when the leader is more than the points left ahead, whatever the missing result says', () => {
    const v = view([[VER, 340, 5], [LEC, 300, 2]]);
    expect(v.complete).toBe(false);
    expect(v.state).toBe('out');
    expect(v.headline).toBe('Not this season.');
    expect(v.sum?.formula).toBe('300 + 25 = 325 < 340');
    expect(v.lines.join(' ')).not.toContain('not on this device');
  });

  it('says a tie on points may go the other way when the result that decides it is missing', () => {
    const v = view([[VER, 325, 3], [LEC, 300, 2]]);
    expect(v.complete).toBe(false);
    expect(v.state).toBe('out');
    expect(v.sum?.formula).toBe('300 + 25 = 325 = 325');
    expect(v.lines).toContain('Some race results are not on this device yet, so this tie on points may go the other way.');
    // with the result here the caveat goes
    const whole = view([[VER, 325, 3], [LEC, 300, 2]], { 'r22-race': result([VER, HAM]) });
    expect(whole.complete).toBe(true);
    expect(whole.state).toBe('out');
    expect(whole.lines.join(' ')).not.toContain('not on this device');
  });

  it('says on a countback that his tie is not sure while a result is missing', () => {
    const v = view([[VER, 325, 2], [LEC, 300, 2]]);
    expect(v.state).toBe('countback');
    expect(v.complete).toBe(false);
    expect(v.lines.join(' ')).toContain('Some race results are not on this device yet, so this tie on points may go the other way.');
  });
});

describe('Hide winners (RW.CHAMPION.RIVALS, the user, 12 Dec 2026: "3. Leclerc window - yes")', () => {
  const real = standings(21, today.map((x) => [x.name, x.points, x.places[0] ?? 0]));

  it('shows no standings, gap, leader, place or title state, and says why', () => {
    const v = championView({ season: s2026, standings: real, results: {}, next: null, hideWinners: true });
    expect(v.state).toBe('hidden');
    expect(v.headline).toBe('Winners are hidden');
    expect(v.lines).toHaveLength(1);
    expect(v.lines[0]).toContain('Hide winners is on');
    expect(v.lines[0]).toContain('Turn Hide winners off');
    expect([v.table, v.gaps, v.scenarios, v.margins, v.fight]).toEqual([[], [], [], [], []]);
    expect([v.me, v.place, v.sum, v.goal, v.after, v.history, v.preview]).toEqual([null, null, null, null, null, null, null]);
    expect(v.left.sessions).toEqual([]);
    expect(JSON.stringify(v)).not.toMatch(/Antonelli|Verstappen|Hamilton|Russell|Norris|Leclerc|Piastri|Hadjar|clinched|402|304/);
  });

  it('gives the same view for a decided title, a finished season and no standings', () => {
    const decided = season(2026, [rnd(21, 'Las Vegas Grand Prix', [sess('r21-race', 'race', '2026-11-21', true)]), rnd(22, 'Qatar Grand Prix', [sess('r22-race', 'race', '2026-11-29')])]);
    const clinched = championView({ season: decided, standings: standings(21, [[LEC, 400, 7], [VER, 300, 3]]), results: {}, next: null, hideWinners: true });
    expect(clinched).toEqual({ ...hiddenView(), year: 2026 });
    const done = season(2026, [rnd(23, 'Abu Dhabi Grand Prix', [sess('r23-race', 'race', '2026-12-06', true)])]);
    expect(championView({ season: done, standings: standings(23, [[ANT, 427, 10], [LEC, 262, 1]]), results: {}, next: null, hideWinners: true })).toEqual({ ...hiddenView(), year: 2026 });
    expect(championView({ season: null, standings: null, results: {}, next: null, hideWinners: true }).state).toBe('hidden');
  });

  it('shows everything again with Hide winners off', () => {
    const on = championView({ season: s2026, standings: real, results: {}, next: null, hideWinners: false });
    const unset = championView({ season: s2026, standings: real, results: {}, next: null });
    expect(on).toEqual(unset);
    expect(on.state).toBe('out');
    expect(on.table).toHaveLength(8);
  });
});

describe('between seasons', () => {
  const done = season(2026, [rnd(23, 'Abu Dhabi Grand Prix', [sess('r23-race', 'race', '2026-12-06', true)], 'United Arab Emirates')]);
  // the 2027 calendar (RW.RESEARCH 7.7): 24 rounds from Bahrain on 14 March, 10 of them with a sprint
  const next = season(2027, Array.from({ length: 24 }, (_, i) => {
    const date = new Date(Date.UTC(2027, 2, 14 + i * 7)).toISOString().slice(0, 10);
    const sessions = [...(i >= 1 && i <= 10 ? [sess(`r${i + 1}-sprint`, 'sprint', date)] : []), sess(`r${i + 1}-race`, 'race', date)];
    return rnd(i + 1, i === 0 ? 'Bahrain Grand Prix' : `Round ${i + 1}`, sessions, i === 0 ? 'Bahrain' : 'Somewhere');
  }));

  it('shows the final table, then the next season', () => {
    const final = standings(23, [[ANT, 427, 10], [VER, 322, 4], [HAM, 285, 1], [RUS, 280, 3], [NOR, 276, 3], [LEC, 262, 1]]);
    const v = championView({ season: done, standings: final, results: {}, next });
    expect(v.state).toBe('final');
    expect(v.headline).toBe('2026 final: Antonelli champion; Charles 6th with 262 points');
    expect(v.lines[1]).toBe('Next: Season starts 14 March in Bahrain. 680 points on offer (24 x 25 + 10 x 8). Everyone, Charles included, is on 0.');
    expect(v.preview).toMatchObject({ year: 2027, races: 24, sprints: 10, maxPoints: 680 });
  });

  it('opens the new season with everyone on 0 before its first race', () => {
    expect(preview(next)?.firstDate).toBe('2027-03-14');
    const v = championView({ season: next, standings: null, results: {}, next: null });
    expect(v.state).toBe('preseason');
    expect(v.headline).toBe('Season 2027');
    expect(v.lines).toEqual(['Season starts 14 March in Bahrain. 680 points on offer (24 x 25 + 10 x 8). Everyone, Charles included, is on 0.']);
  });

  it('picks the season just ended until the next one starts, then the new one', () => {
    expect(pickSeasons([next, done], Date.parse('2026-12-11T12:00:00Z'))).toEqual({ current: done, next });
    expect(pickSeasons([next, done], Date.parse('2027-03-14T15:00:00Z')).current).toBe(next);
    expect(pickSeasons([next], Date.parse('2027-01-10T12:00:00Z'))).toEqual({ current: next, next: null });
  });

  it('waits for the standings once the season has started', () => {
    const started = season(2027, [rnd(1, 'Bahrain Grand Prix', [sess('r1-race', 'race', '2027-03-14', true)], 'Bahrain')]);
    expect(championView({ season: started, standings: null, results: {}, next: null }).state).toBe('waiting');
  });
});
