import { describe, expect, it } from 'vitest';
import { angularDifference } from '../../src/core/angles.ts';
import { bisectInstant } from '../../src/core/bisect.ts';
import { UNIX_EPOCH_JD } from '../../src/core/time.ts';
import { TROPICAL } from '../../src/core/types.ts';
import { activationsAt, computeHumanDesign, designMoment } from '../../src/hd/human-design.ts';
import type { HdSide } from '../../src/hd/types.ts';
import { GATE_WHEEL_OFFSET, gateOf, LINE_SPAN, lineOf } from '../../src/hd/vendor/mechanics.ts';
import jovian from '../fixtures/hd-jovian.json';
import inputs from '../fixtures/inputs.json';
import { momentOf } from '../helpers/crossing.ts';
import { activationsSha256, gateLineOf } from '../helpers/jovian.ts';
import { de440Of, ttFromUt, utFromTt } from '../helpers/reference.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();

describe('design instant', () => {
  it('is within 1 s of DE440 (Sun 88 degrees earlier), compared at matched TT', () => {
    const checked = inputs.cases.filter((c) => c.utc >= '1800-04-01');
    const misses = checked.filter((c) => {
      const ref = de440Of(c.id);
      const birthUt = utFromTt(core, ref.jdTt);
      const design = designMoment(core, { jdUt: birthUt, unixMs: 0 });
      return Math.abs(ttFromUt(core, design.jdUt) - ref.designJdTt) * 86_400 > 1;
    });
    expect(checked.length).toBeGreaterThan(0);
    expect(misses.map((c) => c.id)).toEqual([]);
  });
});

describe('Ra Uru Hu against Jovian Archive', () => {
  const ra = jovian.charts.find((c) => c.id === 'ra-uru-hu') as (typeof jovian.charts)[number];
  const chart = computeHumanDesign(core, momentOf(core, ra.gmtUtc), { node: 'true' });

  it('matches the SHA-256 of all 26 activations with the true node', async () => {
    expect(await activationsSha256(chart)).toBe(ra.activationsSha256);
  });

  it('derives the published type, authority, profile, definition and channels', () => {
    expect([chart.type, chart.authority, chart.profile, chart.definition]).toEqual([
      'manifestor',
      'splenic',
      { personality: 5, design: 1 },
      'single',
    ]);
    expect(chart.channels).toEqual([
      [10, 20],
      [10, 57],
      [20, 57],
      [23, 43],
      [25, 51],
    ]);
  });

  it("puts the design instant within 1 s of DE440's, using the fixture's own birth-date delta T (it drifts under 0.2 s over 88 days)", () => {
    const ref = de440Of('ra-uru-hu');
    const designUtMs = (ref.designJdTt - ref.deltaTSeconds / 86_400 - UNIX_EPOCH_JD) * 86_400_000;
    expect(Math.abs(Date.parse(chart.designUtc as string) - designUtMs)).toBeLessThan(1000);
  });

  it('names the Left Angle Cross of the Clarion', () => {
    expect(chart.cross).toEqual({ angle: 'lax', gates: [51, 57, 61, 62], name: 'The Clarion' });
  });

  it('puts the mean-node north node in a different line than the true node on both sides', () => {
    const mean = computeHumanDesign(core, momentOf(core, ra.gmtUtc), { node: 'mean' });
    const north = (c: typeof chart, side: HdSide): string => gateLineOf(c, side, 'north-node');
    expect(
      ['personality', 'design'].filter((side) => north(mean, side as HdSide) === north(chart, side as HdSide)),
    ).toEqual([]);
  });
});

describe('Ego authority regression instants', () => {
  it.each([
    ['1988-03-19T11:33:16Z', 'ego-projected'],
    ['1990-12-30T13:49:32Z', 'ego-manifested'],
    ['1969-04-29T19:28:35Z', 'ego-manifested'],
  ])('%s is %s', (utc, authority) => {
    expect(computeHumanDesign(core, momentOf(core, utc), { node: 'true' }).authority).toBe(authority);
  });
});

describe('line and gate edges at plus and minus 1 s', () => {
  it('moves the personality Sun to the next line exactly at the edge', () => {
    const start = momentOf(core, '2026-01-01T00:00:00Z');
    const sunLon = core.position(start.jdUt, 'sun', TROPICAL).lon;
    const steps = Math.ceil(angularDifference(sunLon, GATE_WHEEL_OFFSET) / LINE_SPAN + 1e-9);
    const edge = GATE_WHEEL_OFFSET + steps * LINE_SPAN;
    const at = core.sunCrossing(edge, start.jdUt);
    const sun = (jd: number) => activationsAt(core, jd, 'personality', 'true')[0];
    const before = sun(at - 1 / 86_400);
    const after = sun(at + 1 / 86_400);
    expect([before.gate, before.line]).toEqual([gateOf(edge - 1e-6), lineOf(edge - 1e-6)]);
    expect([after.gate, after.line]).toEqual([gateOf(edge + 1e-6), lineOf(edge + 1e-6)]);
  });

  it('moves the personality Moon to the next gate exactly at the edge', () => {
    const start = momentOf(core, '2026-01-01T00:00:00Z').jdUt;
    const moonGate = (jd: number) => activationsAt(core, jd, 'personality', 'true')[2].gate;
    const first = moonGate(start);
    const at = bisectInstant((jd) => moonGate(jd) === first, start, start + 1);
    expect(moonGate(at - 1 / 86_400)).toBe(first);
    expect(moonGate(at + 1 / 86_400)).not.toBe(first);
  });
});
