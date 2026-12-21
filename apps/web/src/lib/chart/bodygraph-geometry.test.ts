import { describe, expect, it } from 'vitest';
import {
  CENTER_GATES,
  CENTER_ORDER,
  CENTERS,
  CHANNELS,
  centerOf,
  channelHalves,
  gateAnchor,
} from './bodygraph-geometry.ts';
import { EXACT } from './testing.ts';

const x = (gate: number): number => gateAnchor(gate).x;
const y = (gate: number): number => gateAnchor(gate).y;
const increasing = (values: number[]): boolean => values.every((v, i) => i === 0 || v > (values[i - 1] ?? v));

describe('the bodygraph geometry', () => {
  it('places each of the 64 gates in exactly one center', () => {
    const all = CENTER_ORDER.flatMap((center) => [...CENTER_GATES[center]]);
    expect(all).toHaveLength(64);
    expect(new Set(all).size).toBe(64);
    for (let gate = 1; gate <= 64; gate += 1) expect(all).toContain(gate);
  });

  it('draws every gate inside its own center', () => {
    for (let gate = 1; gate <= 64; gate += 1) {
      const c = CENTERS[centerOf(gate)];
      expect(Math.abs(x(gate) - c.x), `gate ${gate}`).toBeLessThanOrEqual(c.r);
      expect(Math.abs(y(gate) - c.y), `gate ${gate}`).toBeLessThanOrEqual(c.r);
    }
  });

  it('keeps the conventional order along each edge', () => {
    expect(increasing([x(64), x(61), x(63)])).toBe(true);
    expect(increasing([x(47), x(24), x(4)])).toBe(true);
    expect(increasing([x(17), x(43), x(11)])).toBe(true);
    expect(increasing([x(62), x(23), x(56)])).toBe(true);
    expect(increasing([x(31), x(8), x(33)])).toBe(true);
    expect(increasing([y(16), y(20)])).toBe(true);
    expect(increasing([y(35), y(12), y(45)])).toBe(true);
    expect(increasing([x(7), x(1), x(13)])).toBe(true);
    expect(increasing([x(15), x(2), x(46)])).toBe(true);
    expect(x(10)).toBeLessThan(x(25));
    expect(increasing([x(5), x(14), x(29)])).toBe(true);
    expect(increasing([x(42), x(3), x(9)])).toBe(true);
    expect(increasing([y(34), y(27)])).toBe(true);
    expect(increasing([x(53), x(60), x(52)])).toBe(true);
    expect(increasing([y(54), y(38), y(58)])).toBe(true);
    expect(increasing([y(19), y(39), y(41)])).toBe(true);
    expect(increasing([x(48), x(57), x(44), x(50)])).toBe(true);
    expect(increasing([x(18), x(28), x(32)])).toBe(true);
    expect(increasing([x(6), x(37), x(22), x(36)])).toBe(true);
    expect(increasing([x(49), x(55), x(30)])).toBe(true);
  });

  it('joins two different centers with each of the 36 channels, the chart’s own among them', () => {
    expect(CHANNELS).toHaveLength(36);
    for (const [a, b] of CHANNELS) expect(centerOf(a), `${a}-${b}`).not.toBe(centerOf(b));
    const keys = new Set(CHANNELS.map(([a, b]) => `${a}-${b}`));
    for (const [a, b] of EXACT.humanDesign.channels ?? []) expect(keys.has(`${a}-${b}`), `${a}-${b}`).toBe(true);
  });

  it('splits a channel into two halves that meet in its middle, and bends 20–34 around the G center', () => {
    expect(channelHalves(1, 8)).toEqual(['M260 271 L260 252.5', 'M260 234 L260 252.5']);
    expect(channelHalves(20, 34)[0]).toContain('Q');
  });
});
