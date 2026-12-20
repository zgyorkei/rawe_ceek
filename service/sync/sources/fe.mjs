// Formula E (RW.RESEARCH.FE, RW.DATA.FE): the official site, fiaformulae.com, read as the pages it serves, in the local
// service only (decision D4) and never its /api/ (robots.txt disallows it). There is no public API and no calendar
// file, so:
//   - the calendar is the JSON-LD ItemList in the calendar page's script id="calendar-schema" (one SportsEvent a
//     round: "R01 Mexico City E-Prix", endDate the race day, startDate the day before);
//   - the sessions are the HTML table of each race page the calendar's round cards link (a double header's two rounds
//     share one page, so it is read once): the "Track time" is the circuit's local clock with no zone, so UTC comes
//     from our table's IANA zone (circuits.mjs), and a round whose page has no times yet gets one race session at the
//     local noon of its race day, timeConfidence "tbc";
//   - the results are the server-rendered rows of results-and-standings, which holds no round's address we can guess
//     (the slug is "17-london" or "2-ciudad-de-mexico"), so the round's tile href is read first;
//   - the standings are the two tables of the same page (only the last three rounds and the total are shown).
// The site's season number is the key year minus 2014 (season 13 is 2027; the key is the year the season ends, as the
// site's own "2027 Season" has it, RW.RESEARCH.FE FE10). Only season 13 is read (FE8): earlier seasons answer null
// without a request. Nothing here goes near an AI model (decision D3 and the user's word for Formula E).

import { circuitByKey, normalise } from '../circuits.mjs';
import { ShapeError } from '../http.mjs';
import { decodeEntities, namelessRow, namelessStanding, num, roundSpan, sessionId, statusAt, textOf } from '../source.mjs';
import { localToUtc } from '../time.mjs';

/** @typedef {import('../source.mjs').Round} Round */
/** @typedef {import('../source.mjs').Session} Session */
/** @typedef {import('../source.mjs').SessionKind} SessionKind */
/** @typedef {import('../source.mjs').ResultDoc} ResultDoc */
/** @typedef {import('../source.mjs').ResultRow} ResultRow */
/** @typedef {import('../source.mjs').StandingsDoc} StandingsDoc */
/** @typedef {import('../source.mjs').SourceDeps} SourceDeps */
/** @typedef {import('../../../src/lib/raceData.ts').StandingsKind} StandingsKind */

export const NAME = 'Formula E (fiaformulae.com)';
const SRC = 'fe';
export const BASE = 'https://www.fiaformulae.com';
const HTML_ACCEPT = { accept: 'text/html' };

/** The first season read (FE8: season 13 only): the key year, and the site's number for it is the year minus 2014. */
export const FIRST_SEASON = 2027;
/** The site's season number of a key year. @param {number} season */
export const siteSeason = (season) => season - 2014;

export const calendarUrl = `${BASE}/en/calendar`;
/** The results page of a season (its default view, and the round tiles). @param {number} season */
export const seasonResultsUrl = (season) => `${BASE}/en/results-and-standings?season=${siteSeason(season)}`;
/** A standings page. @param {StandingsKind} kind @param {number} season */
export const standingsUrl = (kind, season) => `${BASE}/en/results-and-standings?tab=${kind}&season=${siteSeason(season)}`;

// ---------- the circuits ----------

/**
 * The event city (normalised) to the key of our table's circuit. The site's own location.name is unreliable
 * ("Americas", "Miami IA"), and findCircuit's F1 aliases must never route a Formula E round ("madrid" is Madring, "miami"
 * is Miami Gardens), so this is the one map; a city not in it throws a ShapeError and is added here.
 * @type {Record<string, string>}
 */
const CITY_TO_CIRCUIT = {
  'mexico city': 'rodriguez',
  austin: 'americas',
  miami: 'miami_ia',
  'sao paulo': 'anhembi',
  sanya: 'sanya',
  jeddah: 'jeddah',
  monaco: 'monaco',
  'monte carlo': 'monaco',
  berlin: 'tempelhof',
  london: 'brands_hatch',
  zandvoort: 'zandvoort',
  madrid: 'jarama',
  shanghai: 'shanghai',
  tokyo: 'odaiba',
};

/** The track's name where the site's location.name is an abbreviation (everything else is printed as the site has it). @type {Record<string, string>} */
const TRACK_NAMES = { rodriguez: 'Autodromo Hermanos Rodriguez', americas: 'Circuit of the Americas', miami_ia: 'Miami International Autodrome' };

// ---------- small readers ----------

/** @param {unknown} v @returns {v is Record<string, unknown>} */
const isRecord = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** @param {unknown} v @param {string} at @returns {Record<string, unknown>} */
function rec(v, at) {
  if (!isRecord(v)) throw new ShapeError(SRC, `${at} is not an object`);
  return v;
}

/** A value's text, trimmed, or null. @param {unknown} v */
function optText(v) {
  if (typeof v !== 'string') return null;
  const t = v.replace(/\s+/g, ' ').trim();
  return t === '' ? null : t;
}

/** @param {unknown} v @param {string} at */
function text(v, at) {
  const t = optText(v);
  if (t === null) throw new ShapeError(SRC, `${at} is missing`);
  return t;
}

/** @param {string} s */
const isoDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/**
 * A page's HTML, or null for a 404. Any other answer but a 200 throws.
 * @param {string} url @param {SourceDeps} deps
 */
async function readPage(url, deps) {
  const r = await deps.get(url, HTML_ACCEPT);
  if (r.status === 200) return r.text;
  if (r.status === 404) return null;
  throw new Error(`${SRC}: HTTP ${r.status} from ${r.url}`);
}

/** An HTML fragment's text pieces between tags, svg and img out. @param {string} html @returns {string[]} */
const pieces = (html) =>
  html
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<img\b[^>]*>/gi, ' ')
    .split(/<[^>]*>/)
    .map((t) => decodeEntities(t).replace(/\s+/g, ' ').trim())
    .filter((t) => t !== '');

/** The attributes of a start tag as a map. @param {string} tag @returns {Record<string, string>} */
function attributes(tag) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const m of tag.matchAll(/([a-zA-Z][\w:-]*)\s*=\s*"([^"]*)"/g)) out[m[1].toLowerCase()] = decodeEntities(m[2]);
  return out;
}

/** The `<a ...>` start tags of a fragment, as attribute maps. @param {string} html */
const anchorsOf = (html) => [...html.matchAll(/<a\b[^>]*>/gi)].map((m) => attributes(m[0]));

/**
 * The inner HTML of the first element whose start tag holds `needle`, up to its matching close tag of the same name
 * (nesting counted), or null.
 * @param {string} html @param {string} tagName @param {string} needle
 */
function elementWith(html, tagName, needle) {
  const re = new RegExp(`<${tagName}\\b[^>]*${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^>]*>`, 'i');
  const open = re.exec(html);
  if (!open) return null;
  const start = open.index + open[0].length;
  const tags = new RegExp(`<(/?)${tagName}\\b[^>]*>`, 'gi');
  tags.lastIndex = start;
  let depth = 1;
  for (let m = tags.exec(html); m; m = tags.exec(html)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return html.slice(start, m.index);
  }
  return null;
}

// ---------- sessions ----------

/** @param {string} url */
function absolute(url) {
  const u = new URL(url, BASE);
  if (u.host !== new URL(BASE).host) throw new ShapeError(SRC, `${url} leaves ${new URL(BASE).host}`);
  return u.href;
}

const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAY_MS = 86_400_000;

/** A date as the site prints it on a race page, "29 May 2027" or "29 May", as [year or null, month index, day], or null. @param {string} s */
function printedDay(s) {
  const m = /^(?:[A-Za-z]{3,9},?\s+)?(\d{1,2})\s+([A-Za-z]{3,9})\.?(?:\s+(\d{4}))?$/.exec(s.trim());
  if (!m) return null;
  const month = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
  return month < 0 ? null : { year: m[3] ? Number(m[3]) : null, month, day: Number(m[1]) };
}

/** The ISO date of a session's printed "Fri 15 Jan" near the round's race day, checked against its weekday. @param {string} cell @param {string} raceDay @param {string} at */
function sessionDate(cell, raceDay, at) {
  const m = /^([A-Za-z]{3})[a-z]*\.?,?\s+(.+)$/.exec(cell.trim());
  const day = m ? printedDay(m[2]) : null;
  if (!m || !day) throw new ShapeError(SRC, `${at}: ${cell} is not a session date`);
  const weekday = WEEKDAYS.indexOf(m[1].toLowerCase());
  const raceMs = Date.parse(`${raceDay}T00:00:00Z`);
  const raceYear = new Date(raceMs).getUTCFullYear();
  for (const year of day.year !== null ? [day.year] : [raceYear, raceYear - 1, raceYear + 1]) {
    const ms = Date.UTC(year, day.month, day.day);
    if (new Date(ms).getUTCDay() === weekday && Math.abs(ms - raceMs) <= 7 * DAY_MS) return new Date(ms).toISOString().slice(0, 10);
  }
  throw new ShapeError(SRC, `${at}: ${cell} is not a ${m[1]} within a week of ${raceDay}`);
}

/** A session's printed clock, "16:15" and "17:00" joined by an en dash (a hyphen or an em dash also match), or a start alone: [start, end or null], or null for "TBC". @param {string} cell @param {string} at */
function sessionClock(cell, at) {
  const t = cell.trim();
  if (/^(tbc|tba|tbd|to be confirmed|to be announced|-|\u2013|\u2014)$/i.test(t)) return null;
  const m = /^(\d{1,2}):(\d{2})(?:\s*[-\u2013\u2014]\s*(\d{1,2}):(\d{2}))?$/.exec(t);
  if (!m) throw new ShapeError(SRC, `${at}: ${cell} is not a session time`);
  const pad = (/** @type {string} */ n) => n.padStart(2, '0');
  return [`${pad(m[1])}:${m[2]}`, m[3] ? `${pad(m[3])}:${m[4]}` : null];
}

/**
 * A session's kind and slug from its name: "Practice 2": practice p2, "Qualifying": q, "E Prix": race.
 * @param {string} name @param {number} practiceSoFar
 * @returns {{ kind: SessionKind, slug: string }}
 */
export function sessionKindOf(name, practiceSoFar) {
  if (/practice/i.test(name)) return { kind: 'practice', slug: `p${num(/(\d+)/.exec(name)?.[1]) ?? practiceSoFar + 1}` };
  if (/qualif/i.test(name)) return { kind: 'qualifying', slug: 'q' };
  if (/\be[- ]?prix\b|\brace\b|unleashed/i.test(name)) return { kind: 'race', slug: 'race' };
  throw new ShapeError(SRC, `session "${name}" is none of practice, qualifying or race`);
}

/**
 * The schedule section of a race page: each round's printed day and its session rows, by round number. Null when the
 * page has no schedule section at all (not a race page).
 * @param {string} html
 * @returns {Map<number, { day: string, rows: { name: string, date: string, clock: string }[] }> | null}
 */
export function parseSchedule(html) {
  const section = elementWith(html, 'section', 'data-testid="schedule"');
  if (section === null) return null;
  /** @type {Map<number, { day: string, rows: { name: string, date: string, clock: string }[] }>} */
  const rounds = new Map();
  for (const m of section.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)) {
    const card = m[1];
    const heading = textOf(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i.exec(card)?.[1] ?? '');
    const round = num(/^Round\s+(\d+)$/i.exec(heading)?.[1]);
    if (round === null) throw new ShapeError(SRC, `a schedule card has the heading "${heading}", not "Round N"`);
    const dayText = textOf(/<header\b[\s\S]*?<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(card)?.[1] ?? '');
    const day = printedDay(dayText);
    if (!day || day.year === null) throw new ShapeError(SRC, `round ${round}: "${dayText}" is not a race day`);
    const raceDay = `${day.year}-${String(day.month + 1).padStart(2, '0')}-${String(day.day).padStart(2, '0')}`;
    const table = /<table\b[\s\S]*?<\/table>/i.exec(card)?.[0];
    if (!table) {
      if (!/<p\b[^>]*>\s*No race session information currently available\s*<\/p>/i.test(card)) {
        throw new ShapeError(SRC, `round ${round} has neither a session table nor the no-times note`);
      }
      rounds.set(round, { day: raceDay, rows: [] });
      continue;
    }
    const body = /<tbody\b[^>]*>([\s\S]*?)<\/tbody>/i.exec(table)?.[1] ?? '';
    const rows = [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((r) => {
      const name = textOf(/<th\b[^>]*scope="row"[^>]*>([\s\S]*?)<\/th>/i.exec(r[1])?.[1] ?? '');
      const cells = [...r[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => textOf(c[1]));
      if (name === '' || cells.length < 2) throw new ShapeError(SRC, `round ${round}: a session row is not a name, a date and a time`);
      return { name, date: cells[0], clock: cells[1] };
    });
    if (rows.length === 0) throw new ShapeError(SRC, `round ${round}: the session table has no rows`);
    rounds.set(round, { day: raceDay, rows });
  }
  if (rounds.size === 0) throw new ShapeError(SRC, 'the schedule section has no round card');
  return rounds;
}

/**
 * A round's sessions from its schedule rows: UTC is the printed local clock in the circuit's zone. A row printed with
 * no time yet ("TBC") is left out. A round with no row at all gets its race at the local noon of the race day.
 * @param {{ day: string, rows: { name: string, date: string, clock: string }[] } | null} schedule
 * @param {string} raceDay @param {number} round @param {string} timeZone @param {Date} now
 * @returns {Session[]}
 */
function sessionsOf(schedule, raceDay, round, timeZone, now) {
  /** @type {Session[]} */
  const sessions = [];
  /** @type {Map<string, number>} */
  const slugs = new Map();
  let practice = 0;
  for (const [i, row] of (schedule?.rows ?? []).entries()) {
    const at = `round ${round} session ${i + 1} (${row.name})`;
    const { kind, slug: base } = sessionKindOf(row.name, practice);
    if (kind === 'practice') practice += 1;
    const clock = sessionClock(row.clock, at);
    if (clock === null) continue;
    const date = sessionDate(row.date, schedule?.day ?? raceDay, at);
    const k = (slugs.get(base) ?? 0) + 1;
    slugs.set(base, k);
    const start = `${date}T${clock[0]}:00`;
    const startUtc = localToUtc(start, timeZone);
    let endUtc = null;
    if (clock[1]) {
      endUtc = localToUtc(`${date}T${clock[1]}:00`, timeZone);
      // an end before the start is the next day
      if (Date.parse(endUtc) <= Date.parse(startUtc)) endUtc = localToUtc(`${new Date(Date.parse(`${date}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10)}T${clock[1]}:00`, timeZone);
    }
    sessions.push({
      id: sessionId(round, k === 1 ? base : `${base}-${k}`),
      kind,
      name: row.name,
      startUtc,
      endUtc,
      localDate: date,
      timeConfidence: 'confirmed',
      status: statusAt({ startUtc, endUtc }, now),
      resultsState: 'none',
    });
  }
  if (sessions.length === 0) {
    const startUtc = localToUtc(`${raceDay}T12:00:00`, timeZone);
    sessions.push({
      id: sessionId(round, 'race'),
      kind: 'race',
      name: 'E-Prix',
      startUtc,
      endUtc: null,
      localDate: raceDay,
      timeConfidence: 'tbc',
      status: statusAt({ startUtc, endUtc: null }, now),
      resultsState: 'none',
    });
  }
  return sessions.sort((a, b) => Date.parse(a.startUtc) - Date.parse(b.startUtc));
}

// ---------- the calendar ----------

/**
 * The calendar page: the JSON-LD's season and events, and each round card's links by round number.
 * @param {string} html
 * @returns {{ season: number, events: { round: number, name: string, location: string | null, city: string | null, startDate: string, endDate: string }[], links: Map<number, string[]> }}
 */
export function parseCalendarPage(html) {
  const m = /<script\b[^>]*\bid="calendar-schema"[^>]*>([\s\S]*?)<\/script>/i.exec(html);
  if (!m) throw new ShapeError(SRC, 'no calendar-schema script in the calendar page');
  /** @type {unknown} */
  let data;
  try {
    data = JSON.parse(m[1]);
  } catch {
    throw new ShapeError(SRC, 'the calendar-schema script is not JSON');
  }
  const list = rec(data, 'calendar-schema');
  const season = num(/^(\d{4})\s+Season/i.exec(optText(list.name) ?? '')?.[1]);
  if (season === null) throw new ShapeError(SRC, `the calendar's name "${String(list.name)}" does not start with a season year`);
  if (!Array.isArray(list.itemListElement)) throw new ShapeError(SRC, 'calendar-schema has no itemListElement list');
  const events = list.itemListElement.map((entry, i) => {
    const at = `itemListElement[${i}]`;
    const ev = rec(rec(entry, at).item, `${at}.item`);
    const name = text(ev.name, `${at}.item.name`);
    const round = num(/^R(\d{1,2})\b/i.exec(name)?.[1]);
    if (round === null) throw new ShapeError(SRC, `${at}: "${name}" does not start with R and the round number`);
    const place = isRecord(ev.location) ? ev.location : {};
    const address = isRecord(place.address) ? place.address : {};
    const startDate = text(ev.startDate, `${at}.item.startDate`);
    const endDate = text(ev.endDate, `${at}.item.endDate`);
    if (!isoDate(startDate) || !isoDate(endDate)) throw new ShapeError(SRC, `${at}: "${startDate}" and "${endDate}" are not dates`);
    return { round, name, location: optText(place.name), city: optText(address.addressLocality), startDate, endDate };
  });
  // the round cards: "R01 · 16 January 2027", the race page among their links
  /** @type {Map<number, string[]>} */
  const links = new Map();
  for (const part of html.split('data-testid="round-card"').slice(1)) {
    const card = part.slice(0, part.search(/<\/article>/i) < 0 ? undefined : part.search(/<\/article>/i));
    const round = num(/\bR(\d{1,2})\s*[·•|-]/.exec(textOf(card))?.[1]);
    if (round === null) continue;
    const hrefs = anchorsOf(card).map((a) => a.href).filter((h) => h !== undefined);
    links.set(round, hrefs.flatMap((h) => racePageOf(h) ?? []));
  }
  return { season, events, links };
}

/** The absolute race page address a card's link is, or null (an outside host, the ways-to-watch page, anything below /en/<slug>). @param {string} href */
function racePageOf(href) {
  let u;
  try {
    u = new URL(href, BASE);
  } catch {
    return null;
  }
  if (u.host !== new URL(BASE).host) return null;
  const m = /^\/en\/([a-z0-9-]+)\/?$/i.exec(u.pathname);
  if (!m || /^(ways-to-watch|calendar|results-and-standings)$/i.test(m[1])) return null;
  return `${BASE}/en/${m[1].toLowerCase()}`;
}

/** The title of a round from the event's name: "R12 London E-Prix": "London". @param {string} name */
const roundName = (name) => name.replace(/^R\d+\s+/i, '').replace(/\s+E-?Prix\b.*$/i, '').trim();

/**
 * One event of the calendar as a Round, with the sessions its race page lists.
 * @param {ReturnType<typeof parseCalendarPage>['events'][number]} ev
 * @param {{ day: string, rows: { name: string, date: string, clock: string }[] } | null} schedule
 * @param {string} pageUrl The race page the schedule came from, else the calendar page.
 * @param {Date} now
 * @returns {Round}
 */
export function roundOf(ev, schedule, pageUrl, now) {
  const city = [ev.city, ev.location, roundName(ev.name)].map((c) => (c ? CITY_TO_CIRCUIT[normalise(c).trim()] : undefined)).find((k) => k !== undefined);
  const circuit = city ? circuitByKey(city) : null;
  if (!circuit) {
    throw new ShapeError(SRC, `R${ev.round} ${ev.name}: ${ev.city ?? ev.location ?? '?'} is not in the circuit map, so its zone is unknown`);
  }
  const sessions = sessionsOf(schedule, ev.endDate, ev.round, circuit.timeZone, now);
  return {
    round: ev.round,
    name: roundName(ev.name) || circuit.city,
    circuitName: TRACK_NAMES[circuit.key] ?? ev.location ?? circuit.city,
    city: circuit.city,
    country: circuit.country,
    countryCode: circuit.countryCode,
    timeZone: circuit.timeZone,
    circuitKey: circuit.key,
    lat: null,
    long: null,
    ...roundSpan(sessions, circuit.timeZone, now, { startDate: ev.startDate, endDate: ev.endDate }),
    source: { name: NAME, url: pageUrl, fetchedAt: now.toISOString() },
    sessions,
  };
}

// ---------- results ----------

/** The cells of a table row (td and th) as their text pieces. @param {string} row */
const cellsOf = (row) => [...row.matchAll(/<(td|th)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((c) => pieces(c[2]));

/** The rows of a table by their data-testid, each as its cells' pieces. @param {string} html @param {string} testId */
function rowsByTestId(html, testId) {
  const re = new RegExp(`<tr\\b[^>]*data-testid="${testId}"[^>]*>([\\s\\S]*?)</tr>`, 'gi');
  return [...html.matchAll(re)].map((m) => cellsOf(m[1]));
}

/** A position cell's rank: its leading digits, or null for a lone em dash (not classified). @param {string[]} cell */
const rankOf = (cell) => num(/^(\d+)/.exec(cell[0] ?? '')?.[1]);

/** @param {string[]} cell */
const joined = (cell) => cell.join(' ').trim();

/**
 * One classified car of a results table. The name cell holds the driver's name, then his three letter code, then the
 * team. Races print the leader's time and the others' gap, "1 Lap", or, for a car not classified, a time and no
 * position: that is stored as "NC", not as a finish time. Qualifying and practice print the best lap.
 * A car with no driver name is kept or left out by namelessRow.
 * @param {string[][]} cells @param {'result' | 'qualifying' | 'practice'} kind @param {string} at
 * @param {((message: string) => void) | undefined} warn @param {string} where the round and session, for the warning
 * @returns {ResultRow | null}
 */
function resultRow(cells, kind, at, warn, where) {
  const need = kind === 'result' ? 6 : 4;
  if (cells.length < need) throw new ShapeError(SRC, `${at} has ${cells.length} cells, not ${need} or more`);
  const name = cells[1][0] ?? '';
  const code = cells[1][1] && /^[A-Z]{3}$/.test(cells[1][1]) ? cells[1][1] : null;
  const team = joined(cells[2]) || cells[1][2] || '';
  const position = rankOf(cells[0]);
  const best = joined(cells[3]);
  /** @type {ResultRow} */
  const row = { position, ...(code ? { driverCode: code } : {}), driverName: name, team, timeOrGap: '' };
  if (kind === 'result') {
    row.timeOrGap = position === null ? 'NC' : joined(cells[4]);
    const points = num(joined(cells[5]));
    if (points !== null) row.points = points;
  } else {
    row.timeOrGap = best;
  }
  return name ? row : namelessRow(row, where ? `${where}, ${at}` : at, warn);
}

/**
 * The classification a results page shows: its rows, and which of the round's session tabs it is.
 * @param {string} html
 * @param {{ warn?: (message: string) => void, where?: string }} [o] where a row kept or left out for want of a driver
 *   name is said, and the round and session it is in
 * @returns {{ rows: ResultRow[], kind: 'result' | 'qualifying' | 'practice' | null }}
 */
export function parseResultRows(html, o = {}) {
  for (const kind of /** @type {const} */ (['result', 'qualifying', 'practice'])) {
    const raw = rowsByTestId(html, `results-row-${kind}`);
    if (raw.length > 0) return { rows: raw.flatMap((cells, i) => resultRow(cells, kind, `${kind} row ${i + 1}`, o.warn, o.where ?? '') ?? []), kind };
  }
  return { rows: [], kind: null };
}

/**
 * The page's round tiles and session tabs, by their data-testid.
 * @param {string} html
 */
export function parseTabs(html) {
  const anchors = anchorsOf(html);
  const tile = (/** @type {number} */ round) => anchors.find((a) => a['data-testid'] === `round-selector-tile-${round}`) ?? null;
  const selectedTile = anchors.find((a) => /^round-selector-tile-\d+$/.test(a['data-testid'] ?? '') && a['aria-current'] === 'page');
  const sessions = anchors.filter((a) => /^session-/.test(a['data-testid'] ?? ''));
  return {
    tileHref: (/** @type {number} */ round) => tile(round)?.href ?? null,
    selectedRound: num(/(\d+)$/.exec(selectedTile?.['data-testid'] ?? '')?.[1]),
    hasTabs: sessions.length > 0,
    current: sessions.find((a) => a['aria-current'] === 'page')?.['data-testid'] ?? null,
    tabHref: (/** @type {string[]} */ testIds) => sessions.find((a) => testIds.includes(a['data-testid']))?.href ?? null,
  };
}

/**
 * The tab ids the site may use for a session: "session-race", "session-qualifying", "session-free-practice-2" (and
 * "session-free-practice" for a weekend with one practice).
 * @param {Session} session
 */
export function tabIdsOf(session) {
  if (session.kind === 'race') return ['session-race'];
  if (session.kind === 'qualifying') return ['session-qualifying'];
  const k = num(/-p(\d+)(?:-\d+)?$/.exec(session.id)?.[1]) ?? 1;
  return [`session-free-practice-${k}`, ...(k === 1 ? ['session-free-practice'] : [])];
}

// ---------- standings ----------

/**
 * A standings page as a StandingsDoc, or null while the table has no rows. `afterRound` is the highest round in the
 * header's RDnn columns (the page shows the last three rounds and the total). A row with no name is kept under "Unknown
 * driver" or "Unknown team" while it has points, else left out; either way `warn` says so (namelessStanding).
 * @param {string} html @param {StandingsKind} kind @param {(message: string) => void} [warn]
 * @returns {StandingsDoc | null}
 */
export function parseStandings(html, kind, warn) {
  const testId = kind === 'drivers' ? 'standings-row-driver' : 'standings-row-team';
  const raw = rowsByTestId(html, testId);
  if (raw.length === 0) return null;
  const header = rowsByTestId(html, 'standings-header-row')[0] ?? [];
  const rounds = header.map((c) => num(/^RD(\d+)$/i.exec(c[0] ?? '')?.[1])).filter((n) => n !== null);
  if (rounds.length === 0) throw new ShapeError(SRC, `the ${kind} standings have no RDnn column in the header`);
  const rows = raw.flatMap((cells, i) => {
    const at = `${kind} standings row ${i + 1}`;
    const need = kind === 'drivers' ? 4 : 3;
    if (cells.length < need) throw new ShapeError(SRC, `${at} has ${cells.length} cells, not ${need} or more`);
    const position = rankOf(cells[0]);
    const points = num(cells[cells.length - 1][0]);
    const name = cells[1][0] || namelessStanding(kind, points, at, warn);
    if (name === null) return [];
    if (position === null || points === null) throw new ShapeError(SRC, `${at} has no position, name or points`);
    const team = kind === 'drivers' ? joined(cells[2]) : '';
    return [{ position, name, ...(team ? { team } : {}), points }];
  });
  return rows.length === 0 ? null : { kind, afterRound: Math.max(...rounds), rows };
}

// ---------- the source ----------

/**
 * How long after a session's end its results are polled: 30 minutes for every session (the site lists practice too).
 * Typed as the Source's field, so callers still pass the session (JavaScript ignores it here).
 * @type {import('../source.mjs').Source['resultsWindowMinutes']}
 */
export const resultsWindowMinutes = () => 30;

/** @type {import('../source.mjs').Source} */
export const source = {
  series: 'fe',
  name: NAME,

  async calendar(season, deps) {
    if (season < FIRST_SEASON) return null;
    const html = await readPage(calendarUrl, deps);
    if (html === null) return null;
    const page = parseCalendarPage(html);
    if (page.season !== season) return null;
    if (page.events.length === 0) return null;
    const now = deps.now();
    // each distinct race page once, one at a time; a 404 leaves its rounds with a date only
    /** @type {Map<string, ReturnType<typeof parseSchedule> | 'gone'>} */
    const pages = new Map();
    for (const ev of page.events) {
      for (const url of page.links.get(ev.round) ?? []) {
        if (pages.has(url)) continue;
        const body = await readPage(url, deps);
        pages.set(url, body === null ? 'gone' : parseSchedule(body));
      }
    }
    const read = [...pages.values()].filter((p) => p !== 'gone');
    if (read.length > 0 && read.every((p) => p === null)) {
      throw new ShapeError(SRC, `none of the ${read.length} linked race pages has a schedule section`);
    }
    const rounds = page.events.map((ev) => {
      for (const url of page.links.get(ev.round) ?? []) {
        const schedule = pages.get(url);
        const mine = schedule && schedule !== 'gone' ? schedule.get(ev.round) : undefined;
        if (mine) return roundOf(ev, mine, url, now);
      }
      return roundOf(ev, null, calendarUrl, now);
    });
    return rounds.sort((a, b) => a.round - b.round);
  },

  async results(season, round, session, deps) {
    if (season < FIRST_SEASON) return null;
    // the round's tile first: its slug is not predictable ("17-london", "2-ciudad-de-mexico")
    let url = seasonResultsUrl(season);
    let html = await readPage(url, deps);
    if (html === null) return null;
    let tabs = parseTabs(html);
    if (tabs.selectedRound !== round.round) {
      const href = tabs.tileHref(round.round);
      if (href === null) return null;
      url = absolute(href);
      html = await readPage(url, deps);
      if (html === null) return null;
      tabs = parseTabs(html);
      if (tabs.selectedRound !== round.round) throw new ShapeError(SRC, `${url} shows round ${String(tabs.selectedRound)}, not round ${round.round}`);
    }
    if (!tabs.hasTabs) return null;
    const wanted = tabIdsOf(session);
    if (tabs.current === null || !wanted.includes(tabs.current)) {
      const href = tabs.tabHref(wanted);
      if (href === null) return null;
      url = absolute(href);
      html = await readPage(url, deps);
      if (html === null) return null;
    }
    const { rows } = parseResultRows(html, { warn: deps.warn, where: `round ${round.round}, session ${session.id}` });
    if (rows.length === 0) return null;
    return { state: 'provisional', fetchedAt: deps.now().toISOString(), rows, source: { name: NAME, url } };
  },

  async standings(season, deps) {
    if (season < FIRST_SEASON) return { drivers: null, teams: null };
    const drivers = await readPage(standingsUrl('drivers', season), deps);
    const teams = await readPage(standingsUrl('teams', season), deps);
    return {
      drivers: drivers === null ? null : parseStandings(drivers, 'drivers', deps.warn),
      teams: teams === null ? null : parseStandings(teams, 'teams', deps.warn),
    };
  },

  resultsWindowMinutes,
};
