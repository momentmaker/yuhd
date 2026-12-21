import type { ChartEnvelope, Conventions, ConventionsOverride } from '@yuhd/engine';
import { lahiriAyanamsa } from '../../scripts/sky/traditions.ts';
import { DEFAULTS } from './conventions.ts';

type Ayanamsa = Conventions['jyotish']['ayanamsa'];

/**
 * Each convention's ayanamsa less Lahiri's, from the engine's Swiss Ephemeris at J2000. Added to the home page's
 * linear Lahiri ayanamsa, each stays within 0.011° of the engine's from 1850 to 2150: a twentieth of a pixel on the
 * Sun's path.
 */
const FROM_LAHIRI: Readonly<Record<Ayanamsa, number>> = {
  lahiri: 0,
  raman: -1.4463,
  krishnamurti: -0.09685,
  'true-citra': -0.01707,
  'true-pushya': -1.13,
};

/**
 * The ayanamsa the sky's nakshatra scale is drawn with: the chart's own, where the engine worked it out for the
 * convention chosen, otherwise worked out here for that convention, so the scale never falls back to Lahiri for a
 * chart that uses another.
 */
export function skyAyanamsa(conventions: ConventionsOverride, envelope: ChartEnvelope | null, at: Date): number {
  const chosen = conventions.jyotish?.ayanamsa ?? DEFAULTS.jyotish.ayanamsa;
  if (envelope && envelope.conventions.jyotish.ayanamsa === chosen) return envelope.jyotish.ayanamsaDeg;
  return lahiriAyanamsa(at) + FROM_LAHIRI[chosen];
}
