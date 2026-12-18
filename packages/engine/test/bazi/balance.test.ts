import { describe, expect, it } from 'vitest';
import { computeBalance, favorableOf, strengthOf } from '../../src/bazi/balance.ts';
import { pillarOf } from '../../src/bazi/pillars.ts';

const sampleChart = {
  year: pillarOf({ stem: 'geng', branch: 'chen' }, 'jia', false),
  month: pillarOf({ stem: 'ding', branch: 'hai' }, 'jia', false),
  day: pillarOf({ stem: 'jia', branch: 'xu' }, 'jia', true),
  hour: pillarOf({ stem: 'wu', branch: 'chen' }, 'jia', false),
};

describe('yuhd-simple-1', () => {
  const balance = computeBalance(sampleChart, 'wood');

  it('weighs stems, hidden stems and the doubled month branch to a total of 9', () => {
    expect(balance.total).toBeCloseTo(9, 9);
    expect(balance.weights.wood).toBeCloseTo(2.2, 9);
    expect(balance.weights.fire).toBeCloseTo(1.1, 9);
    expect(balance.weights.earth).toBeCloseTo(2.8, 9);
    expect(balance.weights.metal).toBeCloseTo(1.3, 9);
    expect(balance.weights.water).toBeCloseTo(1.6, 9);
  });

  it('names the strongest, weakest and missing elements', () => {
    expect([balance.strongest, balance.weakest, balance.missing]).toEqual([['earth'], ['fire'], []]);
  });

  it('finds a weak jia day master whose favorable element is its resource, water', () => {
    expect(balance.supportShare).toBeCloseTo(3.8 / 9, 9);
    expect([balance.strength, balance.favorable]).toEqual(['weak', 'water']);
  });

  it('totals 7 when the hour pillar is unknown', () => {
    expect(computeBalance({ ...sampleChart, hour: null }, 'wood').total).toBeCloseTo(7, 9);
  });
});

describe('thresholds and the favorable rule', () => {
  it.each([
    [0.551, 'strong'],
    [0.55, 'balanced'],
    [0.45, 'balanced'],
    [0.449, 'weak'],
  ] as const)('%s is %s', (share, strength) => {
    expect(strengthOf(share)).toBe(strength);
  });

  it('gives a strong day master its output element', () => {
    expect(favorableOf('strong', { wood: 7, fire: 1, earth: 1, metal: 0, water: 0 }, 'wood')).toBe('fire');
  });

  it('gives a balanced day master the lightest of output, wealth and officer, output first on a tie', () => {
    expect(favorableOf('balanced', { wood: 3, fire: 1, earth: 1, metal: 2, water: 2 }, 'wood')).toBe('fire');
    expect(favorableOf('balanced', { wood: 3, fire: 2, earth: 1, metal: 2, water: 1 }, 'wood')).toBe('earth');
  });
});
