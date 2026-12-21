import type { ChartEnvelope } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { FOLDS, splitFacts } from './fact-folds.ts';
import { chartFacts, type FactGroup } from './facts.ts';
import { EXACT } from './testing.ts';

const groupOf = (envelope: ChartEnvelope, system: FactGroup['system']): FactGroup => {
  const group = chartFacts(envelope).find((g) => g.system === system);
  if (!group) throw new Error(`no ${system} facts`);
  return group;
};

describe('folding facts', () => {
  it('leads Human Design with the headline facts and folds the centers, channels and 26 activations', () => {
    const split = splitFacts(groupOf(EXACT, 'human-design').facts, FOLDS['human-design']);
    expect(split.main.map((f) => f.label)).toEqual(['Type', 'Authority', 'Profile', 'Definition', 'Incarnation cross']);
    expect(split.folded.map((f) => [f.title, f.facts.length])).toEqual([
      ['centers and channels', 12],
      ['all 26 activations', 26],
    ]);
  });

  it('leads BaZi with the pillars and the balance and folds the clashes and luck pillars', () => {
    const split = splitFacts(groupOf(EXACT, 'bazi').facts, FOLDS.bazi);
    expect(split.main).toHaveLength(8);
    expect(split.folded.map((f) => [f.title, f.facts.length])).toEqual([
      ['clashes', 4],
      ['luck pillars, one by one', 10],
    ]);
  });

  it('keeps the reason luck pillars are missing in view, and folds nothing that is empty', () => {
    const noLuck: ChartEnvelope = {
      ...EXACT,
      input: { ...EXACT.input, sex: null },
      bazi: { ...EXACT.bazi, luck: null, clashes: [] },
    };
    const split = splitFacts(groupOf(noLuck, 'bazi').facts, FOLDS.bazi);
    expect(split.main.at(-1)?.key).toBe('bz.luck');
    expect(split.folded).toEqual([]);
  });
});
