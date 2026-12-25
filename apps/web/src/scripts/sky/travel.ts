import { horizontal, localSiderealDegrees, sunAt } from './astro.ts';
import type { Place } from './places.ts';

/**
 * Where the sky stands: its bodies' moment, the place under it, the moment its dome is turned to, and the Sun's height
 * its daylight goes by, in degrees.
 */
export type Stand = { at: number; place: Place; turnedTo: number; sunAlt: number };
/** A stand on the way, and how brightly the sky shows there. */
export type Step = Stand & { light: number };

/** The dome's turn in an hour, in degrees: a little more than the clock's 15, since a sidereal day is shorter. */
const DEGREES_AN_HOUR = 15.041067;
const HOUR_MS = 3_600_000;
/** On a longer way than this the Sun laps the sky faster than the eye follows, and its light would flash. */
const STEADY_LIGHT_MS = 10 * 24 * HOUR_MS;

const ease = (u: number): number => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

/** The Sun's height over a place at one moment, with the dome turned to another. */
export function sunHeight(at: number, place: Place, turnedTo: number): number {
  const sun = sunAt(new Date(at));
  return horizontal(sun.ra, sun.dec, localSiderealDegrees(new Date(turnedTo), place.lon), place.lat).alt;
}

export const standAt = (at: number, place: Place): Stand => ({
  at,
  place,
  turnedTo: at,
  sunAlt: sunHeight(at, place, at),
});

/**
 * The way from where the sky stands to another moment and place, by its share gone, 0 to 1. The bodies glide through the
 * time between; the dome turns only as far as it must, the short way, however many years go by; the horizon tilts with
 * the latitude. Crossing the equator the view turns to face the other pole, so there the sky goes dark for a moment.
 * Over a long way the daylight eases from one end's to the other's, for it would flash with every day between.
 */
export function travel(from: Stand, to: { at: number; place: Place }): (share: number) => Step {
  const start = localSiderealDegrees(new Date(from.turnedTo), from.place.lon);
  const end = localSiderealDegrees(new Date(to.at), to.place.lon);
  const turn = ((start - end + 540) % 360) - 180;
  const crosses = from.place.lat >= 0 !== to.place.lat >= 0;
  const there = standAt(to.at, to.place);
  const long = Math.abs(to.at - from.at) > STEADY_LIGHT_MS;
  return (share) => {
    if (share >= 1) return { ...there, light: 1 };
    const gone = ease(Math.max(0, share));
    const tilted = from.place.lat + (to.place.lat - from.place.lat) * gone;
    const at = from.at + (to.at - from.at) * gone;
    const place = { ...to.place, lat: crosses ? (share < 0.5 ? from.place.lat : to.place.lat) : tilted };
    const turnedTo = to.at + (turn / DEGREES_AN_HOUR) * HOUR_MS * (1 - gone);
    return {
      at,
      place,
      turnedTo,
      sunAlt: long ? from.sunAlt + (there.sunAlt - from.sunAlt) * gone : sunHeight(at, place, turnedTo),
      light: crosses ? Math.max(0.05, Math.abs(1 - 2 * share)) : 1,
    };
  };
}
