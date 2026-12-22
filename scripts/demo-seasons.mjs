// The calendar views' demo data (RW.VIEWS): the real sync (service/sync/sync.mjs) run over the recorded answers in
// test/fixtures, the ones the source tests read, at the Friday of the 2026 Qatar weekend. No network: a URL with no
// recorded answer gets a 404, as a round not published yet does. Written to test/fixtures/demo/race-data.json, which
// the page reads only in a development build opened with ?demo (src/lib/demo.ts), for the screenshots and for a look
// without a Firebase project. Run again with `node scripts/demo-seasons.mjs` after a fixture changes.
import fs from 'node:fs';
import path from 'node:path';
import { memoryStore } from '../service/sync/firestore.mjs';
import { source as f1 } from '../service/sync/sources/f1.mjs';
import { BASE as F1A, source as f1academy } from '../service/sync/sources/f1academy.mjs';
import { f2Source, f3Source } from '../service/sync/sources/fia.mjs';
import { BASE as FE, calendarUrl as feCalendar, source as fe } from '../service/sync/sources/fe.mjs';
import { icsUrl, racePageUrl, resultsUrl as wecResults, seasonUrl as wecSeason, source as wec, standingsUrl as wecStandings } from '../service/sync/sources/wec.mjs';
import { syncCalendar, syncResults, syncStandings } from '../service/sync/sync.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const FIX = path.join(ROOT, 'test/fixtures');
export const DEMO_NOW = '2026-11-27T16:30:00Z';

/** Every recorded answer, by the URL a source asks for (the source tests' own maps). @type {Record<string, string>} */
const FILES = {
  'https://api.jolpi.ca/ergast/f1/2026.json?limit=100': 'f1/jolpica-2026.json',
  'https://api.openf1.org/v1/sessions?year=2026': 'f1/openf1-sessions-2026.json',
  'https://api.jolpi.ca/ergast/f1/2026/21/results.json?limit=100': 'f1/jolpica-2026-21-results.json',
  'https://api.jolpi.ca/ergast/f1/2026/17/sprint.json?limit=100': 'f1/jolpica-2026-17-sprint.json',
  'https://api.jolpi.ca/ergast/f1/2026/21/qualifying.json?limit=100': 'f1/jolpica-2026-21-qualifying.json',
  'https://api.jolpi.ca/ergast/f1/2026/22/results.json?limit=100': 'f1/jolpica-2026-22-results-empty.json',
  'https://api.jolpi.ca/ergast/f1/2026/driverstandings.json?limit=100': 'f1/jolpica-2026-driverstandings.json',
  'https://api.jolpi.ca/ergast/f1/2026/constructorstandings.json?limit=100': 'f1/jolpica-2026-constructorstandings.json',
  [`${F1A}/Racing-Series/Calendar`]: 'f1academy/calendar.html',
  [`${F1A}/Racing-Series/Results?raceid=28`]: 'f1academy/results-28.html',
  'https://www.fiaformula2.com/en/racing/2026': 'f2/racing-2026.html',
  'https://www.fiaformula2.com/en/racing/2026/monte-carlo': 'f2/monte-carlo.html',
  'https://www.fiaformula2.com/en/racing/2026/lusail': 'f2/lusail.html',
  'https://www.fiaformula2.com/en/racing/2026/yas-marina': 'f2/yas-marina.html',
  'https://www.fiaformula3.com/en/racing/2026': 'f3/racing-2026.html',
  'https://www.fiaformula3.com/en/racing/2026/monte-carlo': 'f3/monte-carlo.html',
  'https://www.fiaformula3.com/en/racing/2026/madrid': 'f3/madrid.html',
  [feCalendar]: 'fe/calendar.html',
  [`${FE}/en/mexicocity`]: 'fe/mexicocity.html',
  [`${FE}/en/austin`]: 'fe/austin.html',
  [`${FE}/en/miami`]: 'fe/miami.html',
  [`${FE}/en/sao-paulo`]: 'fe/sao-paulo.html',
  [`${FE}/en/great-britain`]: 'fe/great-britain.html',
  [`${FE}/en/madrid`]: 'fe/madrid.html',
  [wecSeason(2026)]: 'wec/season-2026.html',
  [wecSeason(2027)]: 'wec/season-2027.html',
  [icsUrl(4948)]: 'wec/calendar-4948.ics',
  [icsUrl(4951)]: 'wec/calendar-4951.ics',
  [icsUrl(5066)]: 'wec/calendar-5066.ics',
  [racePageUrl('qatar-1812km-2027')]: 'wec/race-qatar-1812km-2027.html',
  [wecResults(5066)]: 'wec/resultats-5066.html',
  [wecResults(5066, 8291)]: 'wec/resultats-5066-8291.html',
  [wecStandings()]: 'wec/classification-2026.html',
};

// async on purpose: a missing fixture file rejects, as a failed fetch does
/** @type {import('../service/sync/http.mjs').Get} */
// eslint-disable-next-line @typescript-eslint/require-await
const get = async (url) => {
  const file = FILES[url];
  return file ? { status: 200, text: fs.readFileSync(path.join(FIX, file), 'utf8'), url } : { status: 404, text: '', url };
};

async function main() {
  const store = memoryStore();
  const deps = { store, sources: [f1, f2Source, f3Source, f1academy, wec, fe], get, now: () => new Date(DEMO_NOW) };
  const calendar = await syncCalendar(deps, [2026, 2027]);
  const results = await syncResults(deps, { seasons: [2026, 2027], backfill: true });
  // the F1 standings after round 21, for the champion window (RW.CHAMPION)
  await syncStandings(deps, f1, 2026, results);
  /** @type {Record<string, unknown>} */
  const docs = {};
  for (const [p, d] of [...store.docs.entries()].sort(([a], [b]) => a.localeCompare(b))) docs[p] = d;
  docs['meta/sync'] = { lastSyncAt: DEMO_NOW, versions: {}, sourceNotes: 'demo: the recorded answers in test/fixtures', errors: [] };
  fs.mkdirSync(path.join(FIX, 'demo'), { recursive: true });
  const out = { note: 'Written by scripts/demo-seasons.mjs from test/fixtures; do not edit by hand.', now: DEMO_NOW, docs };
  fs.writeFileSync(path.join(FIX, 'demo/race-data.json'), `${JSON.stringify(out)}\n`);
  const errors = [...calendar.errors, ...results.errors].map((e) => `${e.series} ${e.what}: ${e.message}`);
  console.log(`demo: ${Object.keys(docs).length} documents, ${errors.length} source errors${errors.length ? `\n  ${errors.join('\n  ')}` : ''}`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.stack : err);
  process.exitCode = 1;
});
