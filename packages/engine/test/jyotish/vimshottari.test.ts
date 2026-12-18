import { describe, expect, it } from 'vitest';
import { birthLordOf, subPeriods, vimshottari } from '../../src/jyotish/vimshottari.ts';

const GANDHI_BIRTH_JD = 2403972.606550926;
const EVALUATION_INJECTED_MOON = 117.964794;
const YEAR = 365.256364;
const dayOf = (jd: number): string => new Date((jd - 2440587.5) * 86_400_000).toISOString().slice(0, 10);

describe("Vimshottari from the evaluation's injected Moon, checked against PyJHora's arithmetic", () => {
  const mahas = vimshottari(GANDHI_BIRTH_JD, EVALUATION_INJECTED_MOON, YEAR);

  it('takes the birth lord from the Moon nakshatra', () => {
    expect(birthLordOf(EVALUATION_INJECTED_MOON)).toBe('mercury');
  });

  it('starts the first mahadasha at its true start, before birth', () => {
    expect(mahas[0].lord).toBe('mercury');
    expect(Math.abs(mahas[0].startJd - 2398711.0475909533) * 86_400).toBeLessThan(1);
    expect(dayOf(mahas[0].startJd)).toBe('1855-05-07');
  });

  it('runs the antardashas in full from that start, so the one at birth is right', () => {
    const running = mahas[0].antars.find((a) => a.startJd <= GANDHI_BIRTH_JD && GANDHI_BIRTH_JD < a.endJd);
    expect(running?.lord).toBe('saturn');
    expect(running && [dayOf(running.startJd), dayOf(running.endJd)]).toEqual(['1869-08-27', '1872-05-06']);
  });

  it('never rounds to midnight', () => {
    expect(mahas[0].startJd % 1).not.toBeCloseTo(0.5, 3);
  });

  it('spans 120 years of the chosen length', () => {
    expect((mahas[8].endJd - mahas[0].startJd) / YEAR).toBeCloseTo(120, 9);
  });

  it('fills each mahadasha exactly with its nine antardashas', () => {
    for (const maha of mahas) {
      expect(maha.antars).toHaveLength(9);
      expect(maha.antars[0].lord).toBe(maha.lord);
      expect(maha.antars[0].startJd).toBe(maha.startJd);
      expect(maha.antars[8].endJd).toBe(maha.endJd);
    }
  });

  it('splits any period by the 120-year proportions', () => {
    const subs = subPeriods({ lord: 'venus', startJd: 0, endJd: 120 });
    expect(subs.map((s) => s.endJd - s.startJd)).toEqual([20, 6, 10, 7, 18, 16, 19, 17, 7]);
  });

  it('scales with the year length', () => {
    const julian = vimshottari(GANDHI_BIRTH_JD, EVALUATION_INJECTED_MOON, 365.25);
    expect((julian[8].endJd - julian[0].startJd) / 365.25).toBeCloseTo(120, 9);
  });
});
