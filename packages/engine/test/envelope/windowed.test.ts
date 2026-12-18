import { describe, expect, it } from 'vitest';
import type { PositionCore } from '../../src/core/types.ts';
import { resolveConventions } from '../../src/envelope/conventions.ts';
import { buildChart } from '../../src/envelope/envelope.ts';
import { validateInput } from '../../src/envelope/input.ts';
import type { BirthInput } from '../../src/envelope/types.ts';
import { computeWindowedCharts } from '../../src/envelope/windowed.ts';
import { activationsAt } from '../../src/hd/human-design.ts';
import { enumerateIds } from '../../src/ids/index.ts';
import { grahaLongitude } from '../../src/jyotish/jyotish.ts';
import { nakshatraOf } from '../../src/jyotish/placements.ts';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const runtime = await sharedRuntime();
const { core } = runtime;
const conventions = resolveConventions();
const nextDay = (day: string): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

function windowInput(startUtc: string, endUtc: string, sex: 'male' | 'female' | null): BirthInput {
  return { time: { known: false, windowStartUtc: startUtc, windowEndUtc: endUtc }, lat: 51.5, lon: 0, sex };
}

function windowed(startUtc: string, endUtc: string, sex: 'male' | 'female' | null = null) {
  const input = validateInput(core, windowInput(startUtc, endUtc, sex));
  if (input.kind !== 'window') throw new Error('expected a window');
  return computeWindowedCharts(core, input, conventions);
}

function moonNakshatraAt(utc: string): number {
  return nakshatraOf(grahaLongitude(core, momentOf(core, utc).jdUt, 'moon', conventions.jyotish).lon).index;
}

function sunActivationAt(utc: string): { gate: number; line: number } {
  const [sun] = activationsAt(core, momentOf(core, utc).jdUt, 'personality', conventions.humanDesign.node);
  return { gate: sun.gate, line: sun.line };
}

function findSunLineDay(): string {
  for (let d = 0; d < 60; d++) {
    const day = new Date(Date.UTC(2000, 5, 1 + d)).toISOString().slice(0, 10);
    const [h0, h4, h20, h24] = ['T00:00:00Z', 'T04:00:00Z', 'T20:00:00Z', 'T23:59:59Z'].map((t) =>
      sunActivationAt(`${day}${t}`),
    );
    const gateHolds = h0.gate === h24.gate;
    if (gateHolds && h0.line === h4.line && h4.line !== h20.line && h20.line === h24.line) return day;
  }
  throw new Error('no suitable day');
}

function findDay(changesMidday: boolean): string {
  for (let d = 0; d < 60; d++) {
    const day = new Date(Date.UTC(2000, 5, 1 + d)).toISOString().slice(0, 10);
    const [h0, h4, h20, h24] = ['T00:00:00Z', 'T04:00:00Z', 'T20:00:00Z', 'T23:59:59Z'].map((t) =>
      moonNakshatraAt(`${day}${t}`),
    );
    if (changesMidday && h0 === h4 && h4 !== h20 && h20 === h24) return day;
    if (!changesMidday && h0 === h24) return day;
  }
  throw new Error('no suitable day');
}

describe('a whole day with an unknown time', () => {
  const day = findDay(false);
  const charts = windowed(`${day}T00:00:00Z`, `${nextDay(day)}T00:00:00Z`, 'male');

  it('never guesses the ascendant, houses or the hour pillar', () => {
    expect([charts.jyotish.lagna, charts.jyotish.houseLords, charts.bazi.pillars.hour]).toEqual([null, null, null]);
    expect(charts.jyotish.grahas.every((g) => g.house === null)).toBe(true);
  });

  it('keeps the day master at about 96%, unless born after about 23:00', () => {
    const v = charts.variation['bz.day'];
    expect(v.kept).not.toBeNull();
    expect(v.share).toBeGreaterThan(0.94);
    expect(v.share).toBeLessThan(0.97);
    expect(v.values[1].ranges[0].fromUtc.slice(11, 13)).toMatch(/^2[23]$/);
    expect(charts.bazi.dayMaster).not.toBeNull();
  });

  it('gives dashas with a start range when the Moon stays in one nakshatra', () => {
    const first = charts.jyotish.dashas?.[0];
    expect(first?.startRange).not.toBeNull();
    expect(Date.parse(first?.startRange?.earliestUtc ?? '')).toBeLessThan(
      Date.parse(first?.startRange?.latestUtc ?? ''),
    );
  });

  it('gives luck pillars a start range when sex is given', () => {
    const range = charts.bazi.luck?.pillars[0].startRange;
    expect(charts.bazi.luck).not.toBeNull();
    expect(Date.parse(range?.earliestUtc ?? '')).toBeLessThan(Date.parse(range?.latestUtc ?? ''));
  });

  it('lists only facts that vary, with shares summing to 1', () => {
    const entries = Object.entries(charts.variation);
    expect(entries.length).toBeGreaterThan(0);
    for (const [key, v] of entries) {
      expect(v.values.length, key).toBeGreaterThan(1);
      expect(
        v.values.reduce((sum, x) => sum + x.share, 0),
        key,
      ).toBeCloseTo(1, 9);
    }
  });
});

describe('a day on which the Moon changes nakshatra between 04:00 and 20:00', () => {
  const day = findDay(true);
  const charts = windowed(`${day}T00:00:00Z`, `${nextDay(day)}T00:00:00Z`);

  it('leaves the Moon nakshatra and the dashas null', () => {
    const moon = charts.jyotish.grahas.find((g) => g.graha === 'moon');
    expect([moon?.nakshatra, charts.jyotish.dashas]).toEqual([null, null]);
    expect(charts.variation['jy.moon.nakshatra'].kept).toBeNull();
  });
});

describe('a day on which the personality Sun holds its gate but changes line between 04:00 and 20:00', () => {
  const day = findSunLineDay();
  const held = sunActivationAt(`${day}T00:00:00Z`);
  const charts = windowed(`${day}T00:00:00Z`, `${nextDay(day)}T00:00:00Z`);
  const sun = charts.humanDesign.activations.find((a) => a.side === 'personality' && a.body === 'sun');

  it('keeps the Sun gate held all day and leaves its line and longitude null', () => {
    expect([sun?.gate, sun?.line, sun?.lon]).toEqual([held.gate, null, null]);
    expect(charts.variation['hd.personality.sun.gate']).toBeUndefined();
  });

  it('keeps a channel held all day', () => {
    const heldAllDay = (charts.humanDesign.channels ?? []).filter(
      ([lo, hi]) => charts.variation[`hd.channel.${lo}-${hi}`] === undefined,
    );
    expect(heldAllDay.length).toBeGreaterThan(0);
  });

  it('cites the kept Sun gate without a line', () => {
    const ids = enumerateIds(buildChart(runtime, windowInput(`${day}T00:00:00Z`, `${nextDay(day)}T00:00:00Z`, null)));
    expect(ids).toContain(`hd:gate:${held.gate}`);
    expect(ids.filter((id) => id.startsWith(`hd:gate:${held.gate}.`) || id.startsWith('hd:personality:sun:'))).toEqual(
      [],
    );
  });
});

describe('short and maximal windows', () => {
  it('builds charts for a 5-minute window with shares summing to 1', () => {
    const charts = windowed('2000-06-15T00:00:00Z', '2000-06-15T00:05:00Z');
    const entries = Object.values(charts.variation);
    expect(charts.humanDesign.designUtc).toBeNull();
    expect(entries.length).toBe(0);
    expect([charts.jyotish.lagna, charts.jyotish.houseLords, charts.bazi.pillars.hour]).toEqual([null, null, null]);
    expect(charts.jyotish.grahas.every((g) => g.house === null)).toBe(true);
    for (const v of entries) expect(v.values.reduce((sum, x) => sum + x.share, 0)).toBeCloseTo(1, 9);
  });

  it('builds charts for a 36-hour window with shares summing to 1', () => {
    const charts = windowed('2000-06-15T00:00:00Z', '2000-06-16T12:00:00Z');
    const entries = Object.values(charts.variation);
    expect(charts.humanDesign.designUtc).toBeNull();
    expect(entries.length).toBeGreaterThan(0);
    for (const v of entries) expect(v.values.reduce((sum, x) => sum + x.share, 0)).toBeCloseTo(1, 9);
  });
});

describe('sampling cost', () => {
  const input = validateInput(core, windowInput('2000-06-15T00:00:00Z', '2000-06-16T12:00:00Z', 'male'));
  if (input.kind !== 'window') throw new Error('expected a window');
  const calls = { designCrossings: 0, trueSolarClocks: 0, ayanamsas: 0 };
  const counting: PositionCore = {
    ...core,
    sunCrossing: (target, from) => {
      calls.designCrossings += 1;
      return core.sunCrossing(target, from);
    },
    equationOfTimeMinutes: (jdUt) => {
      calls.trueSolarClocks += 1;
      return core.equationOfTimeMinutes(jdUt);
    },
    ayanamsa: (jdUt, mode) => {
      calls.ayanamsas += 1;
      return core.ayanamsa(jdUt, mode);
    },
  };
  computeWindowedCharts(counting, input, conventions);

  it('samples each layer on its own, so bisecting Human Design facts never recomputes the BaZi pillars', () => {
    expect(calls.trueSolarClocks).toBeLessThan(calls.designCrossings / 2);
  });

  it('computes no whole Jyotish chart while sampling, only the midpoint ayanamsa', () => {
    expect(calls.ayanamsas).toBe(1);
  });
});

describe('windows that straddle a boundary', () => {
  it('lists no luck pillars when a jie inside the window leaves the month pillar unkept', () => {
    const charts = windowed('2000-06-05T00:00:00Z', '2000-06-06T00:00:00Z', 'male');
    expect(charts.variation['bz.month'].kept).toBeNull();
    expect(charts.bazi.luck).toBeNull();
  });

  it('gives no element balance when a jie inside the window leaves the month pillar unkept', () => {
    const charts = windowed('2000-06-05T00:00:00Z', '2000-06-06T00:00:00Z', 'male');
    expect(charts.variation['bz.month'].kept).toBeNull();
    expect([charts.bazi.dayMaster === null, charts.bazi.balance]).toEqual([false, null]);
  });

  it('gives luck pillars a start range containing their start when the month is kept', () => {
    const charts = windowed('2000-06-05T08:00:00Z', '2000-06-06T08:00:00Z', 'male');
    const pillar = charts.bazi.luck?.pillars[0];
    const range = pillar?.startRange;
    expect(charts.variation['bz.month'].kept).not.toBeNull();
    expect(Date.parse(range?.earliestUtc ?? '')).toBeLessThan(Date.parse(range?.latestUtc ?? ''));
    expect(Date.parse(pillar?.startUtc ?? '')).toBeGreaterThanOrEqual(Date.parse(range?.earliestUtc ?? ''));
    expect(Date.parse(pillar?.startUtc ?? '')).toBeLessThanOrEqual(Date.parse(range?.latestUtc ?? ''));
  });

  it('drops the longitude when a kept-sign planet has an unkept D10 sign', () => {
    const charts = windowed('2000-06-05T00:00:00Z', '2000-06-06T00:00:00Z');
    const sun = charts.jyotish.grahas.find((g) => g.graha === 'sun');
    expect([sun?.d10, sun?.lon]).toEqual([null, null]);
  });
});
