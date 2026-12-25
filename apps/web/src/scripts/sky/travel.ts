import { localSiderealDegrees } from './astro.ts';
import type { Place } from './places.ts';

/** Where the sky stands: its bodies' moment, the place under it, and the moment its dome is turned to. */
export type Stand = { at: number; place: Place; turnedTo: number };
/** A stand on the way, and how brightly the sky shows there. */
export type Step = Stand & { light: number };

/** The dome's turn in an hour, in degrees: a little more than the clock's 15, since a sidereal day is shorter. */
const DEGREES_AN_HOUR = 15.041067;
const HOUR_MS = 3_600_000;

const ease = (u: number): number => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

export const standAt = (at: number, place: Place): Stand => ({ at, place, turnedTo: at });

/**
 * The way from where the sky stands to another moment and place, by its share gone, 0 to 1. The bodies glide through the
 * time between; the dome turns only as far as it must, the short way, however many years go by; the horizon tilts with
 * the latitude. Crossing the equator the view turns to face the other pole, so there the sky goes dark for a moment.
 */
export function travel(from: Stand, to: { at: number; place: Place }): (share: number) => Step {
  const start = localSiderealDegrees(new Date(from.turnedTo), from.place.lon);
  const end = localSiderealDegrees(new Date(to.at), to.place.lon);
  const turn = ((start - end + 540) % 360) - 180;
  const crosses = from.place.lat >= 0 !== to.place.lat >= 0;
  return (share) => {
    if (share >= 1) return { ...standAt(to.at, to.place), light: 1 };
    const gone = ease(Math.max(0, share));
    const tilted = from.place.lat + (to.place.lat - from.place.lat) * gone;
    return {
      at: from.at + (to.at - from.at) * gone,
      place: { ...to.place, lat: crosses ? (share < 0.5 ? from.place.lat : to.place.lat) : tilted },
      turnedTo: to.at + (turn / DEGREES_AN_HOUR) * HOUR_MS * (1 - gone),
      light: crosses ? Math.max(0.05, Math.abs(1 - 2 * share)) : 1,
    };
  };
}
