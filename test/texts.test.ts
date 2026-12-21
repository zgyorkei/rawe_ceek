import { describe, expect, it } from 'vitest';
import { UNKNOWN_DRIVER as SERVICE_UNKNOWN_DRIVER } from '../service/sync/source.mjs';
import { resultSummary } from '../service/sync/texts.mjs';
import { UNKNOWN_DRIVER, namesDriver } from '../src/lib/driverName';
import type { ResultRow, Session, SessionKind } from '../src/lib/raceData';

// The one-line summary of a result (service/sync/texts.mjs) over rows a source left nameless (RW.SYNC.NO-NAME-PARSERS):
// it never says "Unknown driver won ...", as a winner or as a runner-up. A summary may be shown while winners are hidden
// only because it is left out, or names no one the source did not name; lib/notify/plan.ts keeps the hidden-by-default rule.

const sessionOf = (kind: SessionKind, name: string): Session => ({
  id: `r1-${kind}`,
  kind,
  name,
  startUtc: '2026-11-22T04:00:00Z',
  endUtc: '2026-11-22T06:00:00Z',
  localDate: '2026-11-22',
  timeConfidence: 'confirmed',
  status: 'completed',
  resultsState: 'none',
});

const GP = sessionOf('race', 'Las Vegas Grand Prix');

const row = (position: number | null, driverName: string, team = 'Team A', extra: Partial<ResultRow> = {}): ResultRow => ({
  position,
  driverName,
  team,
  timeOrGap: position === 1 ? '1:30:00.000' : '+1.000',
  ...extra,
});

describe('the driver name of a nameless row', () => {
  it('is the same text in the service and in the app', () => {
    expect(UNKNOWN_DRIVER).toBe(SERVICE_UNKNOWN_DRIVER);
    expect(UNKNOWN_DRIVER).toBe('Unknown driver');
  });

  it('names a driver for any name but "Unknown driver" and an empty one', () => {
    expect(namesDriver({ driverName: 'Max Verstappen' })).toBe(true);
    expect(namesDriver({ driverName: 'R. Camara' })).toBe(true);
    expect(namesDriver({ driverName: UNKNOWN_DRIVER })).toBe(false);
    expect(namesDriver({ driverName: '' })).toBe(false);
    expect(namesDriver({ driverName: '   ' })).toBe(false);
  });
});

describe('the summary of a result with a row that has no driver name', () => {
  it('still names a winner and the two behind him when all three have a name', () => {
    const rows = [row(2, 'Lando Norris', 'McLaren'), row(1, 'Max Verstappen', 'Red Bull'), row(3, 'Oscar Piastri', 'McLaren'), row(4, 'Charles Leclerc', 'Ferrari')];
    expect(resultSummary(GP, rows)).toBe('Max Verstappen (Red Bull) won the Las Vegas Grand Prix, ahead of Lando Norris and Oscar Piastri.');
  });

  it('leaves the line out when the winner has no name: never "Unknown driver (Team) won ..."', () => {
    const rows = [row(1, UNKNOWN_DRIVER, 'Red Bull'), row(2, 'Lando Norris', 'McLaren'), row(3, 'Oscar Piastri', 'McLaren')];
    expect(resultSummary(GP, rows)).toBeUndefined();
    expect(resultSummary(GP, [row(1, '', 'Red Bull'), row(2, 'Lando Norris')])).toBeUndefined();
    // the order of the rows does not matter, the position does
    expect(resultSummary(GP, [row(2, 'Lando Norris'), row(1, UNKNOWN_DRIVER)])).toBeUndefined();
  });

  it('leaves the line out for a pole and a fastest lap with no name too', () => {
    const rows = [row(1, UNKNOWN_DRIVER), row(2, 'Lando Norris')];
    expect(resultSummary(sessionOf('qualifying', 'Qualifying'), rows)).toBeUndefined();
    expect(resultSummary(sessionOf('sprint-qualifying', 'Sprint Qualifying'), rows)).toBeUndefined();
    expect(resultSummary(sessionOf('sprint', 'Sprint'), rows)).toBeUndefined();
    expect(resultSummary(sessionOf('practice', 'Free Practice 1'), rows)).toBeUndefined();
  });

  it('names no runner-up that has no name', () => {
    const rows = [row(1, 'Max Verstappen', 'Red Bull'), row(2, UNKNOWN_DRIVER), row(3, 'Oscar Piastri', 'McLaren')];
    expect(resultSummary(GP, rows)).toBe('Max Verstappen (Red Bull) won the Las Vegas Grand Prix, ahead of Oscar Piastri.');
    const nobody = [row(1, 'Max Verstappen', 'Red Bull'), row(2, UNKNOWN_DRIVER), row(3, UNKNOWN_DRIVER)];
    expect(resultSummary(GP, nobody)).toBe('Max Verstappen (Red Bull) won the Las Vegas Grand Prix.');
  });

  it('gives no summary for rows nobody was classified in, as before', () => {
    expect(resultSummary(GP, [row(null, 'Max Verstappen')])).toBeUndefined();
    expect(resultSummary(GP, [])).toBeUndefined();
  });

  it('leaves a class out of the WEC line when its winner has no name, and the line out when no class has one', () => {
    const hypercar = (winner: string) => row(1, winner, 'Toyota', { class: 'hypercar' });
    const lmgt3 = (winner: string) => row(1, winner, 'Manthey', { class: 'lmgt3' });
    const race = sessionOf('race', '6 Hours of Spa');
    expect(resultSummary(race, [hypercar('Brendon Hartley'), lmgt3('Klaus Bachler')])).toBe(
      'Class winners in 6 Hours of Spa: Hypercar: Brendon Hartley (Toyota); LMGT3: Klaus Bachler (Manthey).',
    );
    expect(resultSummary(race, [hypercar(UNKNOWN_DRIVER), lmgt3('Klaus Bachler')])).toBe('Class winners in 6 Hours of Spa: LMGT3: Klaus Bachler (Manthey).');
    expect(resultSummary(race, [hypercar(''), lmgt3(UNKNOWN_DRIVER)])).toBeUndefined();
  });
});
