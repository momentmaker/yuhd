import { describe, expect, it } from 'vitest';
import { skyAyanamsa } from './ayanamsa.ts';
import { EXACT } from './testing.ts';

const CONVENTIONS = ['lahiri', 'raman', 'krishnamurti', 'true-citra', 'true-pushya'] as const;
const BIRTH = '1990-12-30T13:49:32Z';
/** Each convention's ayanamsa as the engine's Swiss Ephemeris 2.10.04 gives it (swe_get_ayanamsa_ex_ut). */
const ENGINE: Readonly<Record<string, Readonly<Record<(typeof CONVENTIONS)[number], number>>>> = {
  '1900-01-01T12:00:00Z': {
    lahiri: 22.4654,
    raman: 21.0191,
    krishnamurti: 22.3686,
    'true-citra': 22.4497,
    'true-pushya': 21.3343,
  },
  '1990-12-30T13:49:32Z': {
    lahiri: 23.7355,
    raman: 22.2892,
    krishnamurti: 23.6387,
    'true-citra': 23.7184,
    'true-pushya': 22.6053,
  },
  '2100-01-01T12:00:00Z': {
    lahiri: 25.2552,
    raman: 23.8089,
    krishnamurti: 25.1583,
    'true-citra': 25.2369,
    'true-pushya': 24.1264,
  },
};

describe('the ayanamsa the sky’s nakshatra scale uses', () => {
  it('is the chart’s own, where the engine worked it out for the chosen convention', () => {
    // #given the Tokyo chart, worked out with the default Lahiri ayanamsa
    // #when the sky asks for its ayanamsa
    const ayanamsa = skyAyanamsa({}, EXACT, new Date(BIRTH));
    // #then it is the one the chart carries
    expect(ayanamsa).toBe(EXACT.jyotish.ayanamsaDeg);
  });

  it.each(
    Object.entries(ENGINE).flatMap(([at, values]) =>
      CONVENTIONS.map((convention) => ({ at, convention, engine: values[convention] })),
    ),
  )(
    'before the engine answers is worked out for $convention on $at, as the engine has it',
    ({ at, convention, engine }) => {
      expect(Math.abs(skyAyanamsa({ jyotish: { ayanamsa: convention } }, null, new Date(at)) - engine)).toBeLessThan(
        0.02,
      );
    },
  );

  it('is worked out for the chosen convention while the chart still carries the one it replaced', () => {
    // #given the Lahiri chart, with Raman just chosen and not yet worked out
    const conventions = { jyotish: { ayanamsa: 'raman' as const } };
    // #when the sky asks for its ayanamsa
    const ayanamsa = skyAyanamsa(conventions, EXACT, new Date(BIRTH));
    // #then it is Raman's, not the chart's Lahiri
    expect(Math.abs(ayanamsa - (ENGINE[BIRTH]?.raman ?? 0))).toBeLessThan(0.02);
  });
});
