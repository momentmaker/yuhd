import { describe, expect, it } from 'vitest';
import { deriveFromGates } from '../../src/hd/derive.ts';
import type { HdAuthority, HdDefinition, HdType } from '../../src/hd/types.ts';

const RULE_CASES: [number[], HdType, HdAuthority, HdDefinition][] = [
  [[], 'reflector', 'lunar', 'none'],
  [[1, 41, 3], 'reflector', 'lunar', 'none'],
  [[5, 15], 'generator', 'sacral', 'single'],
  [[34, 20], 'manifesting-generator', 'sacral', 'single'],
  [[34, 20, 30, 41], 'manifesting-generator', 'emotional', 'split'],
  [[21, 45], 'manifestor', 'ego-manifested', 'single'],
  [[35, 36], 'manifestor', 'emotional', 'single'],
  [[25, 51], 'projector', 'ego-projected', 'single'],
  [[7, 31], 'projector', 'self-projected', 'single'],
  [[23, 43], 'projector', 'mental', 'single'],
  [[61, 24, 23, 43], 'projector', 'mental', 'single'],
  [[18, 58], 'projector', 'splenic', 'single'],
  [[57, 20], 'projector', 'splenic', 'single'],
  [[59, 6, 12, 22], 'manifesting-generator', 'emotional', 'single'],
  [[5, 15, 30, 41, 11, 56], 'generator', 'emotional', 'triple-split'],
];

describe('derivation from active gates (15 published rule cases)', () => {
  it.each(RULE_CASES)('gates %j give %s, %s, %s', (gates, type, authority, definition) => {
    const d = deriveFromGates(new Set(gates));
    expect([d.type, d.authority, d.definition]).toEqual([type, authority, definition]);
  });
});

describe('Ego authority (natalengine 19)', () => {
  it('is Ego Manifested when the Heart reaches the Throat directly', () => {
    expect(deriveFromGates(new Set([21, 45])).authority).toBe('ego-manifested');
  });

  it('is Ego Manifested when the Heart reaches the Throat through the G', () => {
    const d = deriveFromGates(new Set([25, 51, 1, 8]));
    expect([d.type, d.authority]).toEqual(['manifestor', 'ego-manifested']);
  });

  it.each([
    [1, 8],
    [7, 31],
    [10, 20],
    [13, 33],
  ])('is Ego Manifested when Heart reaches the Throat through the G channel %i-%i', (a, b) => {
    expect(deriveFromGates(new Set([25, 51, a, b])).authority).toBe('ego-manifested');
  });

  it('is Ego Projected, not Self-projected, for Heart to G without the Throat', () => {
    expect(deriveFromGates(new Set([25, 51])).authority).toBe('ego-projected');
  });
});

describe('authority precedence over a defined Heart', () => {
  it.each([
    [[21, 45, 34, 20], 'sacral'],
    [[26, 44], 'splenic'],
    [[21, 45, 35, 36], 'emotional'],
  ] as [number[], HdAuthority][])('gates %j give %s', (gates, authority) => {
    expect(deriveFromGates(new Set(gates)).authority).toBe(authority);
  });
});

describe('channels and centers', () => {
  it('lists active channels low gate first in table order', () => {
    expect(deriveFromGates(new Set([57, 10, 20, 34])).channels).toEqual([
      [10, 20],
      [10, 34],
      [10, 57],
      [20, 34],
      [20, 57],
      [34, 57],
    ]);
  });

  it('defines only the centers on active channels', () => {
    expect([...deriveFromGates(new Set([34, 20, 1])).definedCenters].sort()).toEqual(['sacral', 'throat']);
  });

  it('counts four separate areas as quadruple-split', () => {
    expect(deriveFromGates(new Set([5, 15, 30, 41, 11, 56, 26, 44])).definition).toBe('quadruple-split');
  });
});
