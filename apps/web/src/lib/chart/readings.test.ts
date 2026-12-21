import type { ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { chartFacts } from './facts.ts';
import { type BodyLinks, bodyLinks, type SkyBody } from './links.ts';
import { chartMetas, monthTermOf, type Reading, readingsFor, readingsTitle } from './readings.ts';
import { EXACT, WINDOW } from './testing.ts';

const factsOf = (envelope: ChartEnvelope) =>
  new Map(chartFacts(envelope).flatMap((group) => group.facts.map((fact) => [fact.key, fact] as const)));
const linkOf = (envelope: ChartEnvelope, body: SkyBody): BodyLinks => {
  const link = bodyLinks(envelope).find((l) => l.body === body);
  if (!link) throw new Error(`no link for ${body}`);
  return link;
};
const read = (envelope: ChartEnvelope, body: SkyBody): Reading[] =>
  readingsFor(envelope, factsOf(envelope), linkOf(envelope, body));
const text = (reading: Reading | undefined): string => reading?.parts.map((part) => part.text).join('') ?? '';

describe('three readings of one body', () => {
  it('reads the Sun three ways, each citing the sky', () => {
    const [hd, jy, bz] = read(EXACT, 'sun');
    expect(text(hd)).toBe('Gate 58, line 6 at your birth; gate 48, line 2 about three months before.');
    expect(text(jy)).toBe('Sagittarius 14°, Purva Ashadha pada 1. Leo in the D9, Aries in the D10.');
    expect(text(bz)).toBe(
      '戊子 wù zǐ, the month pillar. Its month began when the Sun reached the solar term Major Snow.',
    );
    expect(hd?.cites).toEqual(['hd:gate:58', 'hd:gate:48']);
    expect(jy?.cites).toEqual(['jy:sun:sign:sagittarius']);
    expect(bz?.cites).toEqual(['bz:pillar:month:wu-zi']);
    expect(bz?.parts[0]).toEqual({ kind: 'han', text: '戊子' });
  });

  it('says plainly when a tradition does not read a body', () => {
    const [, jy, bz] = read(EXACT, 'uranus');
    expect(text(jy)).toBe('Jyotish reads the Sun, the Moon, five planets and the two nodes. Uranus is not among them.');
    expect(jy?.none).toBe(true);
    expect(text(bz)).toBe(
      'BaZi reads no planets. Its pillars come from the calendar, and only the Sun’s solar terms set one of them.',
    );
    expect(text(read(EXACT, 'earth')[1])).toBe('Jyotish reads the sky from the Earth, so it has no Earth placement.');
    expect(text(read(EXACT, 'north-node')[1])).toMatch(/^Rahu: Capricorn 5°/);
  });

  it('says what depends on the birth time instead of guessing', () => {
    const [hd, jy] = read(WINDOW, 'moon');
    expect(text(hd)).toBe(
      'At your birth, the gate depends on your birth time; about three months before, the gate depends on your birth time.',
    );
    expect(hd?.none).toBe(true);
    expect(text(jy)).toBe('Taurus. Depends on your birth time: Rohini (65%) or Mrigashira (35%).');
    expect(text(read(WINDOW, 'mercury')[0])).toBe(
      'Gate 11 at your birth, the line depending on your birth time; gate 6 about three months before, the line depending on your birth time.',
    );
  });

  it('names the solar term that began the month', () => {
    expect(monthTermOf(278.6)).toBe('Major Snow');
    expect(monthTermOf(10)).toBe('Insects Waken');
    expect(monthTermOf(15)).toBe('Clear and Bright');
  });

  it('titles the readings by the body', () => {
    expect(readingsTitle(linkOf(EXACT, 'sun'))).toBe('The Sun, read three ways');
    expect(readingsTitle(linkOf(EXACT, 'venus'))).toBe('Venus, read three ways');
    expect(readingsTitle(linkOf(EXACT, 'earth'))).toBe('Earth, read three ways');
  });

  it('sums each chart up in one quiet line', () => {
    expect(chartMetas(EXACT, factsOf(EXACT))).toEqual({
      humanDesign: 'Manifestor · Ego, manifested · 6/2',
      jyotish: 'Virgo rising · lahiri',
      bazi: 'day master 庚 gēng, yang metal · weak',
    });
    expect(chartMetas(WINDOW, factsOf(WINDOW))).toMatchObject({
      humanDesign: 'type, authority and profile depend on your birth time',
      jyotish: 'ascendant needs an exact time · lahiri',
    });
  });
});
