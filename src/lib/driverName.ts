// A result row whose source gave no driver name is kept as "Unknown driver" (service/sync/source.mjs, RW.SYNC.F2-RESULT-NO-NAME
// and RW.SYNC.NO-NAME-PARSERS). This is the one test of whether a row names a driver, for what the app says in a line: a
// winner is never "Unknown driver" (nor an empty name, which a WEC row has until its crew is filled in).

/** The name a nameless row is kept under: the same text as UNKNOWN_DRIVER in service/sync/source.mjs (a test holds the two equal). */
export const UNKNOWN_DRIVER = 'Unknown driver';

/** Whether a row names its driver, so a line may say who it is. */
export function namesDriver(row: { driverName: string }): boolean {
  return row.driverName.trim() !== '' && row.driverName !== UNKNOWN_DRIVER;
}
