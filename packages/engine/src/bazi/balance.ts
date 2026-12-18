import type { STRENGTHS } from '../ids/vocab.ts';
import { BAZI_ELEMENTS, type BaziElement } from './names.ts';
import { PILLAR_NAMES, type Pillar, type PillarName } from './pillars.ts';

export type Strength = (typeof STRENGTHS)[number];
export type Balance = {
  method: 'yuhd-simple-1';
  weights: Record<BaziElement, number>;
  total: number;
  strongest: BaziElement[];
  weakest: BaziElement[];
  missing: BaziElement[];
  supportShare: number;
  strength: Strength;
  favorable: BaziElement;
};

const HIDDEN_WEIGHTS: Readonly<Record<number, readonly number[]>> = { 1: [1], 2: [0.7, 0.3], 3: [0.6, 0.3, 0.1] };
const GENERATES: Readonly<Record<BaziElement, BaziElement>> = {
  wood: 'fire',
  fire: 'earth',
  earth: 'metal',
  metal: 'water',
  water: 'wood',
};
const CONTROLS: Readonly<Record<BaziElement, BaziElement>> = {
  wood: 'earth',
  earth: 'water',
  water: 'fire',
  fire: 'metal',
  metal: 'wood',
};

const round = (x: number): number => Math.round(x * 1e9) / 1e9;
const resourceOf = (dm: BaziElement): BaziElement => BAZI_ELEMENTS.find((e) => GENERATES[e] === dm) as BaziElement;
const officerOf = (dm: BaziElement): BaziElement => BAZI_ELEMENTS.find((e) => CONTROLS[e] === dm) as BaziElement;

export function strengthOf(supportShare: number): Strength {
  if (supportShare > 0.55) return 'strong';
  if (supportShare < 0.45) return 'weak';
  return 'balanced';
}

export function favorableOf(
  strength: Strength,
  weights: Record<BaziElement, number>,
  dayMaster: BaziElement,
): BaziElement {
  if (strength === 'weak') return resourceOf(dayMaster);
  if (strength === 'strong') return GENERATES[dayMaster];
  const candidates = [GENERATES[dayMaster], CONTROLS[dayMaster], officerOf(dayMaster)];
  return candidates.reduce((best, e) => (weights[e] < weights[best] ? e : best));
}

export function computeBalance(pillars: Partial<Record<PillarName, Pillar | null>>, dayMaster: BaziElement): Balance {
  const raw: Record<BaziElement, number> = { wood: 0, fire: 0, earth: 0, metal: 0, water: 0 };
  for (const name of PILLAR_NAMES) {
    const pillar = pillars[name];
    if (!pillar) continue;
    raw[pillar.element] += 1;
    const split = HIDDEN_WEIGHTS[pillar.hidden.length];
    if (!split) {
      throw new Error(`${name} pillar has ${pillar.hidden.length} hidden stems; expected 1 to 3`);
    }
    const branchWeight = name === 'month' ? 2 : 1;
    pillar.hidden.forEach((hidden, i) => {
      raw[hidden.element] += (split[i] ?? 0) * branchWeight;
    });
  }
  const weights = Object.fromEntries(BAZI_ELEMENTS.map((e) => [e, round(raw[e])])) as Record<BaziElement, number>;
  const total = round(BAZI_ELEMENTS.reduce((sum, e) => sum + weights[e], 0));
  const max = Math.max(...BAZI_ELEMENTS.map((e) => weights[e]));
  const min = Math.min(...BAZI_ELEMENTS.map((e) => weights[e]));
  const supportShare = (weights[dayMaster] + weights[resourceOf(dayMaster)]) / total;
  const strength = strengthOf(supportShare);
  return {
    method: 'yuhd-simple-1',
    weights,
    total,
    strongest: BAZI_ELEMENTS.filter((e) => weights[e] === max),
    weakest: BAZI_ELEMENTS.filter((e) => weights[e] === min),
    missing: BAZI_ELEMENTS.filter((e) => weights[e] === 0),
    supportShare,
    strength,
    favorable: favorableOf(strength, weights, dayMaster),
  };
}
