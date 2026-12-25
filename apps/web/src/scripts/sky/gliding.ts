import type { BodyName } from './astro.ts';

/** How far each body goes in a day, in degrees, on average and as seen from here. */
const DEGREES_A_DAY: Record<BodyName, number> = {
  Sun: 0.99,
  Moon: 13.18,
  Mercury: 1.2,
  Venus: 1.2,
  Mars: 0.52,
  Jupiter: 0.08,
  Saturn: 0.03,
};
/** A step the eye still follows, in degrees, and one it can't. */
const FOLLOWED = 10;
const LOST = 40;

/**
 * How much of a body shows while the sky runs through time, by the days each drawn step takes: whole while it glides,
 * nothing while it would only flash from place to place.
 */
export function gliding(name: BodyName, daysAStep: number): number {
  const step = DEGREES_A_DAY[name] * daysAStep;
  return Math.min(1, Math.max(0, (LOST - step) / (LOST - FOLLOWED)));
}
