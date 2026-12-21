import type { BirthInput, ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { type BirthDetails, resolveBirth } from '../birth/resolve.ts';
import { birthDate, birthLine, recomputedLine, skyClock, skyLabel, warningLines } from './header-text.ts';
import { EXACT, EXACT_DETAILS, WINDOW, WINDOW_DETAILS } from './testing.ts';

const NOW = Date.parse('2026-12-18T12:00:00Z');
const ROUGH_DETAILS: BirthDetails = { ...EXACT_DETAILS, time: { kind: 'rough', time: '14:00', widthMinutes: 60 } };
const ROUGH_INPUT: BirthInput = {
  ...WINDOW.input,
  time: { known: false, windowStartUtc: '1990-12-30T04:00:00Z', windowEndUtc: '1990-12-30T06:00:00Z' },
};

describe('the header', () => {
  it('says where and when, and how the time was read', () => {
    const resolved = resolveBirth(EXACT_DETAILS, NOW);
    if (resolved.status !== 'ok') throw new Error('the Tokyo birth resolves');
    expect(birthLine(EXACT_DETAILS, resolved)).toBe(
      'Born December 30, 1990 in Tokyo, Japan. 10:49 PM, read as UTC+9 (Japan Standard Time).',
    );
    expect(birthDate('1800-01-01')).toBe('January 1, 1800');
  });

  it("reads the sky's moment on the birthplace's own clock", () => {
    expect(skyClock(EXACT_DETAILS, EXACT.input)).toBe('10:49 PM');
    expect(skyClock(WINDOW_DETAILS, WINDOW.input)).toBe('noon');
    expect(skyClock(ROUGH_DETAILS, ROUGH_INPUT)).toBe('2:00 PM');
  });

  it('names the sky for screen readers', () => {
    expect(skyLabel(EXACT_DETAILS, EXACT.input, false)).toBe(
      'The night sky over Tokyo at 10:49 PM on December 30, 1990, facing south.',
    );
    expect(skyLabel(WINDOW_DETAILS, WINDOW.input, true)).toBe(
      'The daytime sky over Tokyo at noon on December 30, 1990, facing south.',
    );
  });

  it('says an unknown or rough time in plain words', () => {
    expect(warningLines(WINDOW, WINDOW_DETAILS)).toEqual([
      'Your birth time is unknown, so the sky is drawn at noon. Facts that change during the day show each possibility; the ascendant, the houses and the hour pillar need an exact time.',
    ]);
    const rough: ChartEnvelope = { ...WINDOW, input: ROUGH_INPUT };
    expect(warningLines(rough, ROUGH_DETAILS)).toEqual([
      'Your birth time is known roughly, so the sky is drawn at 2:00 PM, the middle of your window. Facts that change within it show each possibility; the ascendant, the houses and the hour pillar need an exact time.',
    ]);
  });

  it("says the engine's other warnings in plain words, and nothing when there are none", () => {
    const warned: ChartEnvelope = {
      ...EXACT,
      warnings: [
        { code: 'high-latitude', message: 'engine text' },
        { code: 'luck-pillars-omitted', message: 'engine text' },
        { code: 'moshier-ephemeris', message: 'engine text' },
      ],
    };
    expect(warningLines(warned, EXACT_DETAILS)).toEqual([
      'Above 66° latitude the ascendant moves erratically, so take the ascendant and the houses with care.',
      'Sex was skipped, so the BaZi luck pillars are left out. They are never assumed.',
      'Some positions for this date fall outside the years the planet tables cover, so they come from the Moshier ephemeris, a formula good to about 2 arcseconds.',
    ]);
    expect(warningLines(EXACT, EXACT_DETAILS)).toEqual([]);
  });

  it('never shows an engine message for a warning code it has no words for', () => {
    const foreign = {
      ...EXACT,
      warnings: [{ code: 'from-a-newer-engine', message: 'engine text' }],
    } as unknown as ChartEnvelope;
    expect(warningLines(foreign, EXACT_DETAILS)).toEqual([
      'The engine noted something about this chart that this page has no words for yet.',
    ]);
  });

  it('says when a chart was recomputed by a newer engine', () => {
    expect(recomputedLine('0.2.0')).toBe('Recomputed with engine 0.2.0.');
  });
});
