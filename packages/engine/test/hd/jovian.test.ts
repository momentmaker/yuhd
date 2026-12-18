import { describe, expect, it } from 'vitest';
import { computeHumanDesign } from '../../src/hd/human-design.ts';
import type { HdSide } from '../../src/hd/types.ts';
import jovian from '../fixtures/hd-jovian.json';
import { momentOf } from '../helpers/crossing.ts';
import { activationsSha256, gateLineOf } from '../helpers/jovian.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const TYPES = ['generator', 'manifesting-generator', 'projector', 'manifestor', 'reflector'];
const AUTHORITIES = [
  'emotional',
  'sacral',
  'splenic',
  'ego-manifested',
  'ego-projected',
  'self-projected',
  'mental',
  'lunar',
];
const ERAS: [string, string][] = [
  ['1800', '1900'],
  ['1900', '1950'],
  ['1950', '2000'],
  ['2000', '2030'],
];

const charts = jovian.charts.map((ref) => ({
  ref,
  chart: computeHumanDesign(core, momentOf(core, ref.gmtUtc), { node: 'true' }),
}));

describe('Jovian Archive references', () => {
  it('has Ra Uru Hu plus at least 20 new charts', () => {
    expect(charts.length).toBeGreaterThanOrEqual(21);
  });

  it('matches the SHA-256 of all 26 activations with the true node', async () => {
    const hashes = await Promise.all(charts.map(({ chart }) => activationsSha256(chart)));
    const misses = charts.filter(({ ref }, i) => hashes[i] !== ref.activationsSha256);
    expect(misses.map(({ ref }) => ref.id)).toEqual([]);
  });

  it('covers every type and authority', () => {
    expect(new Set(charts.map(({ chart }) => chart.type))).toEqual(new Set(TYPES));
    expect(new Set(charts.map(({ chart }) => chart.authority))).toEqual(new Set(AUTHORITIES));
  });

  it('spans the eras from the 1800s to the 2020s and both hemispheres', () => {
    for (const [from, to] of ERAS) {
      expect(charts.some(({ ref }) => ref.gmtUtc >= from && ref.gmtUtc < to)).toBe(true);
    }
    expect(charts.some(({ ref }) => (ref.lat ?? 0) > 0)).toBe(true);
    expect(charts.some(({ ref }) => (ref.lat ?? 0) < 0)).toBe(true);
  });

  it('has new charts whose mean-node north node falls in a different line than the true node, which matches Jovian', () => {
    const split = charts.filter(({ ref }) => ref.id !== 'ra-uru-hu' && ref.nodeSplitSides.length > 0);
    expect(split.length).toBeGreaterThanOrEqual(1);
    const sameLine: string[] = [];
    for (const { ref, chart } of split) {
      const mean = computeHumanDesign(core, momentOf(core, ref.gmtUtc), { node: 'mean' });
      for (const side of ref.nodeSplitSides as HdSide[]) {
        if (gateLineOf(mean, side, 'north-node') === gateLineOf(chart, side, 'north-node')) {
          sameLine.push(`${ref.id} ${side}`);
        }
      }
    }
    expect(sameLine).toEqual([]);
  });
});
