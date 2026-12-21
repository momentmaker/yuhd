import type { Fact } from './facts.ts';

export type FactsSystem = 'human-design' | 'jyotish' | 'bazi';
export type Fold = { title: string; holds: (fact: Fact) => boolean };

/** Approved decision 5: newcomers first; practitioners find every fact one "show" down. */
export const FOLDS: Readonly<Record<FactsSystem, readonly Fold[]>> = {
  'human-design': [
    { title: 'centers and channels', holds: (fact) => fact.kind === 'hd-center' || fact.kind === 'hd-channel' },
    { title: 'all 26 activations', holds: (fact) => fact.kind === 'hd-activation' },
  ],
  jyotish: [],
  bazi: [
    { title: 'clashes', holds: (fact) => fact.kind === 'bz-clash' },
    { title: 'luck pillars, one by one', holds: (fact) => fact.kind === 'bz-luck' && fact.key !== 'bz.luck' },
  ],
};

export function splitFacts(
  facts: readonly Fact[],
  folds: readonly Fold[],
): { main: Fact[]; folded: { title: string; facts: Fact[] }[] } {
  const folded = folds.map((fold) => ({ title: fold.title, facts: facts.filter(fold.holds) }));
  const inFold = new Set(folded.flatMap((fold) => fold.facts.map((fact) => fact.key)));
  return {
    main: facts.filter((fact) => !inFold.has(fact.key)),
    folded: folded.filter((fold) => fold.facts.length > 0),
  };
}
