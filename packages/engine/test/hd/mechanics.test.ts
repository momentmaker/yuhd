import { describe, expect, it } from 'vitest';
import { INCARNATION_CROSSES } from '../../src/hd/vendor/incarnation-crosses.ts';
import {
  CHANNELS,
  centerOfGate,
  channelCenters,
  countComponents,
  crossAngleOf,
  GATE_ORDER,
  gateOf,
  lineOf,
  motorReachesThroat,
} from '../../src/hd/vendor/mechanics.ts';
import { CENTERS, HD_BODIES } from '../../src/ids/vocab.ts';

const EPS = 1e-9;

describe('gate wheel', () => {
  it('starts gate 25 line 1 at 358.25 degrees', () => {
    expect([gateOf(358.25), lineOf(358.25)]).toEqual([25, 1]);
  });

  it('ends gate 36 line 6 just before 358.25 degrees', () => {
    expect([gateOf(358.25 - EPS), lineOf(358.25 - EPS)]).toEqual([36, 6]);
  });

  it('wraps through 0 degrees inside gate 25', () => {
    expect([gateOf(0), lineOf(0)]).toEqual([25, 2]);
  });

  it('starts gate 41 at 302 degrees', () => {
    expect([gateOf(302), lineOf(302), gateOf(302 - EPS), lineOf(302 - EPS)]).toEqual([41, 1, 60, 6]);
  });

  it('lists every gate once', () => {
    expect([...GATE_ORDER].sort((a, b) => a - b)).toEqual(Array.from({ length: 64 }, (_, i) => i + 1));
  });

  it('runs the gates in zodiac order from 3 degrees 52 minutes 30 seconds Aries', () => {
    const fromAries = [
      17, 21, 51, 42, 3, 27, 24, 2, 23, 8, 20, 16, 35, 45, 12, 15, 52, 39, 53, 62, 56, 31, 33, 7, 4, 29, 59, 40, 64, 47,
      6, 46, 18, 48, 57, 32, 50, 28, 44, 1, 43, 14, 34, 9, 5, 26, 11, 10, 58, 38, 54, 61, 60, 41, 19, 13, 49, 30, 55,
      37, 63, 22, 36, 25,
    ];
    const middles = fromAries.map((_, i) => gateOf(3 + 52.5 / 60 + i * 5.625 + 2.8125));
    expect(middles).toEqual(fromAries);
  });

  it.each([
    [0, 25],
    [3.8, 25],
    [3.9, 17],
    [359.99, 25],
  ])('puts %s degrees in gate %s', (lon, gate) => {
    expect(gateOf(lon)).toBe(gate);
  });
});

describe('channels', () => {
  it('has the 36 channels, low gate first, each joining two different centers', () => {
    expect(CHANNELS).toHaveLength(36);
    for (const channel of CHANNELS) {
      expect(channel[0]).toBeLessThan(channel[1]);
      const [a, b] = channelCenters(channel);
      expect(a).not.toBe(b);
    }
  });

  it('puts gate 34 in the sacral and gate 20 in the throat', () => {
    expect([centerOfGate(34), centerOfGate(20)]).toEqual(['sacral', 'throat']);
  });

  it('assigns each of the 64 gates to one of the nine centers', () => {
    const centers = Array.from({ length: 64 }, (_, i) => centerOfGate(i + 1));
    expect(new Set(centers)).toEqual(new Set(CENTERS));
  });

  it('lets a motor reach the throat through a chain of channels', () => {
    expect(motorReachesThroat([[34, 20]])).toBe(true);
    expect(motorReachesThroat([[20, 57]])).toBe(false);
    expect(
      motorReachesThroat([
        [34, 57],
        [20, 57],
      ]),
    ).toBe(true);
  });

  it('counts connected groups of defined centers', () => {
    const channels: [number, number][] = [
      [34, 20],
      [4, 63],
    ];
    expect(countComponents(new Set(['sacral', 'throat', 'ajna', 'head']), channels)).toBe(2);
    expect(countComponents(new Set(['sacral', 'throat']), [[34, 20]])).toBe(1);
  });
});

describe('vocabulary', () => {
  it('lists nine centers and thirteen bodies', () => {
    expect([CENTERS.length, HD_BODIES.length]).toEqual([9, 13]);
  });
});

describe('incarnation crosses', () => {
  it('names 64 crosses, three angles each', () => {
    expect(Object.keys(INCARNATION_CROSSES)).toHaveLength(64);
    expect(INCARNATION_CROSSES[51]).toEqual(['Penetration', 'Shock', 'The Clarion']);
  });

  it.each([
    [4, 1, 'jx'],
    [6, 2, 'lax'],
    [1, 3, 'rax'],
    [5, 1, 'lax'],
  ])('takes the angle from profile %s/%s: %s', (personality, design, angle) => {
    expect(crossAngleOf(personality, design)).toBe(angle);
  });
});
