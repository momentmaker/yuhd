import { norm360 } from '../core/angles.ts';
import { isoFromJd, type Moment } from '../core/time.ts';
import type { Ayanamsa, Body, PositionCore, Zodiac } from '../core/types.ts';
import { type Dignity, dignityOf } from './dignity.ts';
import {
  dasamsaIndex,
  degreeInSign,
  houseLords,
  nakshatraOf,
  navamsaIndex,
  signIndex,
  wholeSignHouse,
} from './placements.ts';
import { GRAHAS, type Graha, NAKSHATRAS, type Nakshatra, type PlanetGraha, SIGNS, type Sign } from './tables.ts';
import { type MahaPeriod, vimshottari } from './vimshottari.ts';

export type JyotishConventions = {
  ayanamsa: Ayanamsa;
  node: 'mean' | 'true';
  dashaYearDays: 365.256364 | 365.25 | 365.2425;
};
export type GrahaPlacement = {
  graha: Graha;
  lon: number | null;
  sign: Sign | null;
  degree: number | null;
  nakshatra: Nakshatra | null;
  pada: number | null;
  house: number | null;
  d9: Sign | null;
  vargottama: boolean | null;
  d10: Sign | null;
  dignity: Dignity | null;
  retrograde: boolean | null;
};
export type LagnaPlacement = { lon: number; sign: Sign; nakshatra: Nakshatra; pada: number; d9: Sign; d10: Sign };
export type DashaRange = { earliestUtc: string; latestUtc: string };
export type DashaOut = { lord: Graha; startUtc: string; endUtc: string; startRange: DashaRange | null };
export type MahaOut = DashaOut & { antars: DashaOut[] };
export type JyotishChart = {
  ayanamsaDeg: number;
  lagna: LagnaPlacement | null;
  grahas: GrahaPlacement[];
  houseLords: { house: number; lord: PlanetGraha }[] | null;
  dashas: MahaOut[] | null;
};

export function grahaLongitude(
  core: PositionCore,
  jdUt: number,
  graha: Graha,
  conventions: JyotishConventions,
): { lon: number; speed: number } {
  const zodiac: Zodiac = { kind: 'sidereal', ayanamsa: conventions.ayanamsa };
  const node: Body = conventions.node === 'mean' ? 'mean-node' : 'true-node';
  if (graha === 'rahu' || graha === 'ketu') {
    const rahu = core.position(jdUt, node, zodiac);
    return { lon: norm360(rahu.lon + (graha === 'ketu' ? 180 : 0)), speed: rahu.speed };
  }
  const p = core.position(jdUt, graha, zodiac);
  return { lon: p.lon, speed: p.speed };
}

export function placementOf(graha: Graha, lon: number, speed: number, lagnaSign: number | null): GrahaPlacement {
  const sign = signIndex(lon);
  const { index, pada } = nakshatraOf(lon);
  const d9 = navamsaIndex(lon);
  return {
    graha,
    lon,
    sign: SIGNS[sign],
    degree: degreeInSign(lon),
    nakshatra: NAKSHATRAS[index],
    pada,
    house: lagnaSign === null ? null : wholeSignHouse(sign, lagnaSign),
    d9: SIGNS[d9],
    vargottama: d9 === sign,
    d10: SIGNS[dasamsaIndex(lon)],
    dignity: dignityOf(graha, lon),
    retrograde: speed < 0,
  };
}

export function grahaPlacements(
  core: PositionCore,
  jdUt: number,
  conventions: JyotishConventions,
  lagnaSign: number | null,
): GrahaPlacement[] {
  return GRAHAS.map((graha) => {
    const { lon, speed } = grahaLongitude(core, jdUt, graha, conventions);
    return placementOf(graha, lon, speed, lagnaSign);
  });
}

function lagnaOf(lon: number): LagnaPlacement {
  const { index, pada } = nakshatraOf(lon);
  return {
    lon,
    sign: SIGNS[signIndex(lon)],
    nakshatra: NAKSHATRAS[index],
    pada,
    d9: SIGNS[navamsaIndex(lon)],
    d10: SIGNS[dasamsaIndex(lon)],
  };
}

export function dashasOut(anchor: Moment, mahas: readonly MahaPeriod[]): MahaOut[] {
  const iso = (jd: number): string => isoFromJd(anchor, jd);
  return mahas.map((maha) => ({
    lord: maha.lord,
    startUtc: iso(maha.startJd),
    endUtc: iso(maha.endJd),
    startRange: null,
    antars: maha.antars.map((a) => ({
      lord: a.lord,
      startUtc: iso(a.startJd),
      endUtc: iso(a.endJd),
      startRange: null,
    })),
  }));
}

export function computeJyotish(
  core: PositionCore,
  birth: Moment,
  place: { lat: number; lon: number } | null,
  conventions: JyotishConventions,
): JyotishChart {
  const zodiac: Zodiac = { kind: 'sidereal', ayanamsa: conventions.ayanamsa };
  const lagnaLon = place ? core.ascendant(birth.jdUt, place.lat, place.lon, zodiac).asc : null;
  const lagnaSign = lagnaLon === null ? null : signIndex(lagnaLon);
  const grahas = grahaPlacements(core, birth.jdUt, conventions, lagnaSign);
  const moonLon = grahaLongitude(core, birth.jdUt, 'moon', conventions).lon;
  return {
    ayanamsaDeg: core.ayanamsa(birth.jdUt, conventions.ayanamsa),
    lagna: lagnaLon === null ? null : lagnaOf(lagnaLon),
    grahas,
    houseLords: lagnaSign === null ? null : houseLords(lagnaSign),
    dashas: dashasOut(birth, vimshottari(birth.jdUt, moonLon, conventions.dashaYearDays)),
  };
}
