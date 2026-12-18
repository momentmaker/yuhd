/*
 * Vimshottari model follows @prisri/jyotish (ISC, https://github.com/prisriorg/jyotish): the first
 * mahadasha starts at its true start (birth minus the elapsed share of the lord's years) and its
 * antardashas run in full from there. All arithmetic is on Julian days, never rounded to midnight.
 */
import { norm360 } from '../core/angles.ts';
import { DASHA_SEQUENCE, DASHA_YEARS, type Graha } from './tables.ts';

export type DashaPeriod = { lord: Graha; startJd: number; endJd: number };
export type MahaPeriod = DashaPeriod & { antars: DashaPeriod[] };

const TOTAL_YEARS = 120;

function sequenceFrom(lord: Graha): Graha[] {
  const start = DASHA_SEQUENCE.indexOf(lord);
  return DASHA_SEQUENCE.map((_, i) => DASHA_SEQUENCE[(start + i) % DASHA_SEQUENCE.length]);
}

function nakshatraPosition(moonSiderealLon: number): number {
  return (norm360(moonSiderealLon) * 27) / 360;
}

export function birthLordOf(moonSiderealLon: number): Graha {
  return DASHA_SEQUENCE[Math.floor(nakshatraPosition(moonSiderealLon)) % DASHA_SEQUENCE.length];
}

export function subPeriods(period: DashaPeriod): DashaPeriod[] {
  const span = period.endJd - period.startJd;
  let start = period.startJd;
  return sequenceFrom(period.lord).map((lord, i, lords) => {
    const end = i === lords.length - 1 ? period.endJd : start + (span * DASHA_YEARS[lord]) / TOTAL_YEARS;
    const sub = { lord, startJd: start, endJd: end };
    start = end;
    return sub;
  });
}

export function vimshottari(birthJdUt: number, moonSiderealLon: number, yearDays: number): MahaPeriod[] {
  const position = nakshatraPosition(moonSiderealLon);
  const elapsed = position - Math.floor(position);
  const first = birthLordOf(moonSiderealLon);
  let start = birthJdUt - elapsed * DASHA_YEARS[first] * yearDays;
  return sequenceFrom(first).map((lord) => {
    const maha = { lord, startJd: start, endJd: start + DASHA_YEARS[lord] * yearDays };
    start = maha.endJd;
    return { ...maha, antars: subPeriods(maha) };
  });
}
