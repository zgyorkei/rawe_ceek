import art from '../art/circuits.json';
import type { Round } from './raceData';

// The circuits' art (scripts/circuit-art.mjs writes src/art/circuits.json): the outline drawn behind a day, the
// approved corner's picture faded behind it (25 to 40 percent, with a scrim; RW.RESEARCH 4.8), the coordinates for
// the weather, and each file's credit. A round finds its circuit by the sync's circuitKey.

export interface Outline {
  viewBox: string;
  d: string;
  transform: string | null;
  layout: string;
  source: string;
  page: string;
}

export interface Picture {
  src: string;
  title: string;
  page: string;
  author: string;
  licence: string;
  licenceUrl: string | null;
  width: number;
  height: number;
  change: string;
}

export interface CircuitArt {
  name: string;
  city: string;
  country: string;
  countryCode: string;
  timeZone: string;
  lat: number | null;
  long: number | null;
  coordsSource: string | null;
  outline: Outline | null;
  /** The corner the user approved (RW.CORNERS.REVIEW; Formula E's own venues on RW.VIEWS.FE-ART), or null where he picked the outline alone. */
  corner: string | null;
  picture: Picture | null;
}

export const CIRCUIT_ART = (art as unknown as { circuits: Record<string, CircuitArt> }).circuits;

/** A round's circuit art, or null for a circuit the table does not have. */
export const artOf = (round: Pick<Round, 'circuitKey'>): CircuitArt | null => (round.circuitKey ? CIRCUIT_ART[round.circuitKey] ?? null : null);

/** Where the weather is asked for: the round's own point (Formula 1's source gives it), else the circuit table's. */
export function placeOf(round: Pick<Round, 'circuitKey' | 'lat' | 'long'>): { lat: number; long: number } | null {
  if (round.lat !== null && round.long !== null && Number.isFinite(round.lat) && Number.isFinite(round.long)) return { lat: round.lat, long: round.long };
  const a = artOf(round);
  return a && a.lat !== null && a.long !== null ? { lat: a.lat, long: a.long } : null;
}

/** The flag's file: flag-icons' 4x3 set, never emoji (RW.RESEARCH 4.5). */
export const flagSrc = (countryCode: string) => `/flags/${countryCode.toLowerCase()}.svg`;

/** One credit line for a picture: the file, its author, the licence and the change (CC BY's three duties). */
export const pictureCredit = (p: Picture) => `"${p.title}" by ${p.author}, ${p.licence}, via Wikimedia Commons; ${p.change}.`;

/** An address the credit may link to: only http and https (a file's page and its licence), never anything else. */
export const webAddress = (u: string | null): string | null => (u && /^https?:\/\/\S+$/i.test(u) ? u : null);

/**
 * A picture's credit split into what the info mark shows (RW.VIEWS.PHOTO-CREDITS.MAKE, the user's pick A): `short` is
 * the line the list banner and the weekend card show at first, the rest is the full credit a tap opens (the file, its
 * author, the licence with its link, the file's page and the change made; CC BY's duties). A public domain file has
 * no licence link (`licenceUrl` null) and still gets the same credit.
 */
export interface CreditParts {
  title: string;
  author: string;
  licence: string;
  licenceUrl: string | null;
  page: string | null;
  short: string;
  via: string;
}

export const creditParts = (p: Picture): CreditParts => ({
  title: p.title,
  author: p.author,
  licence: p.licence,
  licenceUrl: webAddress(p.licenceUrl),
  page: webAddress(p.page),
  short: `Photo: ${p.author}, ${p.licence}`,
  via: `Via Wikimedia Commons; ${p.change}.`,
});

/**
 * The credits the About page lists (RW.RESEARCH 4.10): F1DB's outlines share one line there, so `outlines` holds the
 * others, each from its own Commons file with its author and licence.
 */
export function allCredits(): { outlines: { key: string; name: string; outline: Outline }[]; pictures: { key: string; corner: string | null; picture: Picture }[] } {
  const outlines = Object.entries(CIRCUIT_ART)
    .filter(([, c]) => c.outline && !c.outline.source.startsWith('F1DB'))
    .map(([key, c]) => ({ key, name: c.name, outline: c.outline as Outline }));
  const pictures = Object.entries(CIRCUIT_ART)
    .filter(([, c]) => c.picture)
    .map(([key, c]) => ({ key, corner: c.corner, picture: c.picture as Picture }));
  return { outlines, pictures };
}
