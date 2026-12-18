import type { PositionCore } from '../../src/core/types.ts';
import reference from '../fixtures/de440-reference.json';
import inputs from '../fixtures/inputs.json';

export type De440Case = (typeof reference.cases)[keyof typeof reference.cases];
export type InputCase = (typeof inputs.cases)[number];

export function de440Of(id: string): De440Case {
  const found = (reference.cases as Record<string, De440Case | undefined>)[id];
  if (!found) throw new Error(`no DE440 reference for ${id}`);
  return found;
}

export function inputOf(id: string): InputCase {
  const found = inputs.cases.find((c) => c.id === id);
  if (!found) throw new Error(`no input fixture ${id}`);
  return found;
}

export function utFromTt(core: PositionCore, jdTt: number): number {
  let jdUt = jdTt;
  for (let i = 0; i < 4; i++) jdUt = jdTt - core.deltaTSeconds(jdUt) / 86_400;
  return jdUt;
}

export function ttFromUt(core: PositionCore, jdUt: number): number {
  return jdUt + core.deltaTSeconds(jdUt) / 86_400;
}
