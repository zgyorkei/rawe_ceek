import f1Side from '../../art/final/cars/svg/f1-small.svg?url';
import f1aSide from '../../art/final/cars/svg/f1a-small.svg?url';
import f2Side from '../../art/final/cars/svg/f2-small.svg?url';
import f3Side from '../../art/final/cars/svg/f3-small.svg?url';
import feSide from '../../art/final/cars/svg/fe-small.svg?url';
import wecSide from '../../art/final/cars/svg/wec51-small.svg?url';
import f1Q1 from '../../art/final/cars/3q/f1-3q@1x.webp?url';
import f1Q2 from '../../art/final/cars/3q/f1-3q@2x.webp?url';
import f1aQ1 from '../../art/final/cars/3q/f1a-3q@1x.webp?url';
import f1aQ2 from '../../art/final/cars/3q/f1a-3q@2x.webp?url';
import f2Q1 from '../../art/final/cars/3q/f2-3q@1x.webp?url';
import f2Q2 from '../../art/final/cars/3q/f2-3q@2x.webp?url';
import f3Q1 from '../../art/final/cars/3q/f3-3q@1x.webp?url';
import f3Q2 from '../../art/final/cars/3q/f3-3q@2x.webp?url';
import feQ1 from '../../art/final/cars/3q/fe-3q@1x.webp?url';
import feQ2 from '../../art/final/cars/3q/fe-3q@2x.webp?url';
import wecQ1 from '../../art/final/cars/3q/wec51-3q@1x.webp?url';
import wecQ2 from '../../art/final/cars/3q/wec51-3q@2x.webp?url';
import { SERIES_IDS, SERIES_NAMES, type SeriesId } from './raceData';

// The six series as the views show them: the code in the folded rail and on each session row, the colour of the thin
// bar and the chip, and the car drawings of RW.ART.FINAL (the user's picks on RW.CARS.DESIGN, 2 Dec 2026: the side
// view in the menu, the rail and the cells, the three-quarter view in the weekend card's header; the WEC shows one
// car, the 499P #51, everywhere; Formula E white with electric blue, its chip #00B4FF with navy text).

export interface SeriesLook {
  id: SeriesId;
  name: string;
  code: string;
  color: string;
  /** Text on a chip of `color`. */
  onColor: string;
  side: string;
  threeQuarter: { x1: string; x2: string };
  /** The menu's line under the name. */
  note: string;
}

export const SERIES: Readonly<Record<SeriesId, SeriesLook>> = {
  f1: { id: 'f1', name: SERIES_NAMES.f1, code: 'F1', color: '#d40000', onColor: '#ffffff', side: f1Side, threeQuarter: { x1: f1Q1, x2: f1Q2 }, note: 'Ferrari colours' },
  f2: { id: 'f2', name: SERIES_NAMES.f2, code: 'F2', color: '#1c5fd8', onColor: '#ffffff', side: f2Side, threeQuarter: { x1: f2Q1, x2: f2Q2 }, note: 'blue' },
  f3: { id: 'f3', name: SERIES_NAMES.f3, code: 'F3', color: '#ff7a00', onColor: '#1a0d00', side: f3Side, threeQuarter: { x1: f3Q1, x2: f3Q2 }, note: 'orange' },
  f1academy: { id: 'f1academy', name: SERIES_NAMES.f1academy, code: 'F1A', color: '#ffd500', onColor: '#1a1600', side: f1aSide, threeQuarter: { x1: f1aQ1, x2: f1aQ2 }, note: 'brick racing #32' },
  wec: { id: 'wec', name: SERIES_NAMES.wec, code: 'WEC', color: '#c4161c', onColor: '#ffffff', side: wecSide, threeQuarter: { x1: wecQ1, x2: wecQ2 }, note: 'Hypercar #51' },
  fe: { id: 'fe', name: SERIES_NAMES.fe, code: 'FE', color: '#00b4ff', onColor: '#0b1f3a', side: feSide, threeQuarter: { x1: feQ1, x2: feQ2 }, note: 'white with electric blue' },
};

/** The series in the menu's order. */
export const SERIES_LIST: readonly SeriesLook[] = SERIES_IDS.map((id) => SERIES[id]);

/** The order of a series in the menu, for sorting. */
export const seriesOrder = (id: SeriesId) => SERIES_IDS.indexOf(id);
