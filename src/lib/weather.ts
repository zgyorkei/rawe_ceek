// The live weather of the day popup (RW.RESEARCH 3, the user's pick on RW.DESIGN Q6: hourly, plus wind): Open-Meteo,
// called from the page itself (no key; the browser's own IP), one request per circuit and day, cached in the page and
// on the device for 15 minutes on a race day and 60 minutes otherwise. On a failure the last payload stays with its
// time. Free for a private app with no ads; the popup carries the link "Weather data by Open-Meteo.com" (CC BY 4.0).
// The model value is for the circuit's grid cell, not a trackside sensor, and there is no asphalt temperature.

import { addDays, daysBetween } from './time';

export const FORECAST = 'https://api.open-meteo.com/v1/forecast';
export const ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';
export const CREDIT_URL = 'https://open-meteo.com/';

/** How far ahead the forecast reaches (16 days from today, today counted). */
export const HORIZON_DAYS = 15;
/** How far back the forecast endpoint answers; older days come from the archive (ERA5), labelled modelled. */
export const PAST_DAYS = 90;

const HOURLY = ['temperature_2m', 'precipitation_probability', 'precipitation', 'weather_code', 'wind_speed_10m', 'wind_gusts_10m', 'wind_direction_10m'];
const ARCHIVE_HOURLY = ['temperature_2m', 'precipitation', 'weather_code', 'wind_speed_10m', 'wind_gusts_10m', 'wind_direction_10m'];
const DAILY = ['temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max', 'sunrise', 'sunset'];

export type WeatherSource = 'forecast' | 'archive';

/** Which endpoint a day needs from `today`, or null when it is past the forecast's reach. */
export function sourceFor(day: string, today: string): WeatherSource | null {
  const ahead = daysBetween(today, day);
  if (ahead > HORIZON_DAYS) return null;
  return ahead < -PAST_DAYS ? 'archive' : 'forecast';
}

/**
 * The request for one circuit and one day (the circuit's own date; the hours come back as Unix seconds). It reaches
 * into the next day, so a night session that ends after the circuit's midnight (Las Vegas, Lusail) keeps its hours,
 * except on the forecast's last day (`lastDay`), where Open-Meteo answers 400 to a day past its reach.
 */
export function weatherUrl(lat: number, long: number, day: string, source: WeatherSource, lastDay?: string): string {
  const next = addDays(day, 1);
  const q = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: long.toFixed(4),
    timezone: 'auto',
    timeformat: 'unixtime',
    start_date: day,
    end_date: lastDay && next > lastDay ? day : next,
    wind_speed_unit: 'kmh',
    hourly: (source === 'archive' ? ARCHIVE_HOURLY : HOURLY).join(','),
  });
  if (source === 'forecast') q.set('daily', DAILY.join(','));
  return `${source === 'archive' ? ARCHIVE : FORECAST}?${q.toString()}`;
}

export interface WeatherHour {
  /** Unix seconds. */
  t: number;
  temp: number | null;
  /** Precipitation probability in percent, null where the model has none (and always in the archive). */
  pop: number | null;
  rain: number | null;
  code: number | null;
  wind: number | null;
  gust: number | null;
  dir: number | null;
}

export interface Weather {
  source: WeatherSource;
  hours: WeatherHour[];
  day: { max: number | null; min: number | null; popMax: number | null; sunrise: number | null; sunset: number | null } | null;
  /** When the page fetched it (ms). */
  fetchedAt: number;
}

const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
/** The API's reason as text: only from a string or a number, never an object's "[object Object]". */
const reasonText = (v: unknown): string | null => (typeof v === 'string' || typeof v === 'number' ? String(v) : null);
const numAt = (v: unknown[], i: number): number | null => (typeof v[i] === 'number' && Number.isFinite(v[i]) ? v[i] : null);

/** An Open-Meteo answer as the popup reads it; throws on an error answer or a shape it does not know. */
export function parseWeather(json: unknown, source: WeatherSource, fetchedAt: number): Weather {
  const o = (json ?? {}) as Record<string, unknown>;
  if (o.error) throw new Error(`Open-Meteo: ${reasonText(o.reason) ?? 'error'}`);
  const h = (o.hourly ?? null) as Record<string, unknown> | null;
  if (!h || !Array.isArray(h.time)) throw new Error('Open-Meteo: no hourly block');
  const time = arr(h.time);
  const col = (name: string) => arr(h[name]);
  const temp = col('temperature_2m');
  const pop = col('precipitation_probability');
  const rain = col('precipitation');
  const code = col('weather_code');
  const wind = col('wind_speed_10m');
  const gust = col('wind_gusts_10m');
  const dir = col('wind_direction_10m');
  const hours: WeatherHour[] = time.map((t, i) => ({
    t: Number(t),
    temp: numAt(temp, i),
    pop: numAt(pop, i),
    rain: numAt(rain, i),
    code: numAt(code, i),
    wind: numAt(wind, i),
    gust: numAt(gust, i),
    dir: numAt(dir, i),
  }));
  const d = (o.daily ?? null) as Record<string, unknown> | null;
  const day = d
    ? {
        max: numAt(arr(d.temperature_2m_max), 0),
        min: numAt(arr(d.temperature_2m_min), 0),
        popMax: numAt(arr(d.precipitation_probability_max), 0),
        sunrise: numAt(arr(d.sunrise), 0),
        sunset: numAt(arr(d.sunset), 0),
      }
    : null;
  return { source, hours, day, fetchedAt };
}

/**
 * The hours the popup lists: from one hour before the day's first session to one hour after its last (its end, or its
 * start plus an hour). Unix seconds, whole hours.
 */
export function hourWindow(sessions: readonly { startUtc: string; endUtc: string | null }[]): { from: number; to: number } | null {
  if (!sessions.length) return null;
  const starts = sessions.map((s) => Date.parse(s.startUtc) / 1000);
  const ends = sessions.map((s) => (s.endUtc ? Date.parse(s.endUtc) : Date.parse(s.startUtc) + 3_600_000) / 1000);
  const from = Math.floor(Math.min(...starts) / 3600) * 3600 - 3600;
  const to = Math.ceil(Math.max(...ends) / 3600) * 3600 + 3600;
  return { from, to };
}

/** Whether an hour (Unix seconds, the hour's start) overlaps a session. */
export function sessionHour(t: number, sessions: readonly { startUtc: string; endUtc: string | null }[]): boolean {
  return sessions.some((s) => {
    const a = Date.parse(s.startUtc) / 1000;
    const b = s.endUtc ? Date.parse(s.endUtc) / 1000 : a + 3600;
    return t < b && t + 3600 > a;
  });
}

/** The WMO weather code as one of the popup's icons. */
export function wxKind(code: number | null): 'clear' | 'partly' | 'cloud' | 'fog' | 'rain' | 'storm' | 'snow' {
  if (code === null) return 'cloud';
  if (code <= 1) return 'clear';
  if (code === 2) return 'partly';
  if (code === 3) return 'cloud';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return 'rain';
}

/** The words for a WMO code, for the icon's label. */
export const wxWords: Record<ReturnType<typeof wxKind>, string> = { clear: 'clear', partly: 'partly cloudy', cloud: 'cloudy', fog: 'fog', rain: 'rain', storm: 'thunderstorm', snow: 'snow' };

/** A compass point for a wind direction in degrees (where the wind comes from). */
export function compass(deg: number | null): string {
  if (deg === null) return '';
  return ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

/** How long a cached answer stays fresh: 15 minutes for today, 60 for any other day (RW.RESEARCH 3.7). */
export const ttlMs = (day: string, today: string) => (day === today ? 15 : 60) * 60_000;

/** The cache key: the circuit's point at two decimals and the day. */
export const cacheKey = (lat: number, long: number, day: string) => `rw.wx.${lat.toFixed(2)},${long.toFixed(2)},${day}`;

export interface WeatherStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type WeatherResult =
  | { state: 'ok'; weather: Weather; stale: boolean }
  | { state: 'failed'; weather: Weather | null; message: string }
  | { state: 'far'; firstDay: string }
  | { state: 'no-place' };

const memory = new Map<string, Weather>();
/** When a key last failed (ms): a failed key waits at least a minute before the next call, never a loop. */
const failedAt = new Map<string, number>();

function readCache(store: WeatherStore | null, key: string): Weather | null {
  const hit = memory.get(key);
  if (hit) return hit;
  try {
    const raw = store?.getItem(key);
    if (!raw) return null;
    const w = JSON.parse(raw) as Weather;
    memory.set(key, w);
    return w;
  } catch {
    return null;
  }
}

/**
 * The weather of one circuit on one day: the cache while fresh, else one call. A failure answers the last payload, if
 * any, with the error; the next call for the same key waits at least `retryMs`.
 */
export async function loadWeather(
  o: { lat: number | null; long: number | null; day: string; today: string },
  deps: { fetch?: typeof fetch; store?: WeatherStore | null; now?: () => number; retryMs?: number } = {},
): Promise<WeatherResult> {
  if (o.lat === null || o.long === null) return { state: 'no-place' };
  const source = sourceFor(o.day, o.today);
  if (!source) return { state: 'far', firstDay: addDays(o.day, -HORIZON_DAYS) };
  const now = (deps.now ?? Date.now)();
  const store = deps.store === undefined ? (typeof localStorage === 'undefined' ? null : localStorage) : deps.store;
  const key = cacheKey(o.lat, o.long, o.day);
  const cached = readCache(store, key);
  if (cached && now - cached.fetchedAt < ttlMs(o.day, o.today)) return { state: 'ok', weather: cached, stale: false };
  const last = failedAt.get(key);
  if (last !== undefined && now - last < (deps.retryMs ?? 60_000)) {
    return cached ? { state: 'ok', weather: cached, stale: true } : { state: 'failed', weather: null, message: 'waiting before the next try' };
  }
  try {
    const r = await (deps.fetch ?? fetch)(weatherUrl(o.lat, o.long, o.day, source, addDays(o.today, HORIZON_DAYS)), { signal: AbortSignal.timeout(15_000) });
    const json: unknown = await r.json().catch(() => null);
    if (!r.ok) {
      const reason = json && typeof json === 'object' && 'reason' in json ? reasonText(json.reason) : null;
      const why = reason === null ? '' : `: ${reason}`;
      throw new Error(`Open-Meteo answered ${r.status}${why}`);
    }
    const weather = parseWeather(json, source, now);
    memory.set(key, weather);
    failedAt.delete(key);
    try {
      store?.setItem(key, JSON.stringify(weather));
    } catch {
      // a full or refused storage keeps the page's own copy only
    }
    return { state: 'ok', weather, stale: false };
  } catch (err) {
    failedAt.set(key, now);
    return { state: 'failed', weather: cached, message: err instanceof Error ? err.message : String(err) };
  }
}

/** For the tests: forget the page's copies and failures. */
export function resetWeatherMemory(): void {
  memory.clear();
  failedAt.clear();
}
