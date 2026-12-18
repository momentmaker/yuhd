import { stemBranchId } from '../bazi/names.ts';
import { type PillarIds, pillarIdsAt } from '../bazi/pillars.ts';
import { type Moment, shiftMoment } from '../core/time.ts';
import type { PositionCore, Zodiac } from '../core/types.ts';
import type { KnownInput } from '../envelope/input.ts';
import type { Conventions, SensitivityKey } from '../envelope/types.ts';
import { type Derivation, deriveFromGates } from '../hd/derive.ts';
import { activationOf, activationsFor, designMoment } from '../hd/human-design.ts';
import type { Activation } from '../hd/types.ts';
import { grahaLongitude } from '../jyotish/jyotish.ts';
import { nakshatraOf, signIndex } from '../jyotish/placements.ts';
import { NAKSHATRAS, SIGNS } from '../jyotish/tables.ts';
import type { Probe } from './scanner.ts';

export const SENSITIVITY_KEYS: readonly SensitivityKey[] = [
  'hd-type',
  'hd-authority',
  'hd-profile',
  'ascendant-sign',
  'moon-nakshatra',
  'bz-hour',
  'bz-day',
  'bz-month',
  'bz-year',
];

function memo<T>(compute: (t: number) => T): (t: number) => T {
  const cache = new Map<number, T>();
  return (t) => {
    if (cache.has(t)) return cache.get(t) as T;
    const value = compute(t);
    cache.set(t, value);
    return value;
  };
}

export function sensitivityProbes(
  core: PositionCore,
  input: KnownInput,
  conventions: Conventions,
): Record<SensitivityKey, Probe> {
  const at = (t: number): Moment => shiftMoment(input.moment, t);
  const node = conventions.humanDesign.node;
  const activations = memo((t): Activation[] => {
    const m = at(t);
    return activationsFor(core, m, designMoment(core, m), node);
  });
  const gates = (t: number): string =>
    activations(t)
      .map((a) => a.gate)
      .join(',');
  const derived = memo((t): Derivation => deriveFromGates(new Set(activations(t).map((a) => a.gate))));
  const profile = (t: number): string =>
    `${activationOf(activations(t), 'personality', 'sun').line}-${activationOf(activations(t), 'design', 'sun').line}`;
  const sidereal: Zodiac = { kind: 'sidereal', ayanamsa: conventions.jyotish.ayanamsa };
  const ascendant = (t: number): string =>
    SIGNS[signIndex(core.ascendant(at(t).jdUt, input.lat, input.lon, sidereal).asc)];
  const moon = (t: number): string =>
    NAKSHATRAS[nakshatraOf(grahaLongitude(core, at(t).jdUt, 'moon', conventions.jyotish).lon).index];
  const pillars = memo((t): PillarIds => pillarIdsAt(core, at(t), input.lon, conventions.bazi.dayRollover));
  const pillar =
    (name: keyof PillarIds) =>
    (t: number): string =>
      stemBranchId(pillars(t)[name]);
  const same = (stepSeconds: number, f: (t: number) => string): Probe => ({ stepSeconds, fingerprint: f, evaluate: f });
  return {
    'hd-type': { stepSeconds: 1200, fingerprint: gates, evaluate: (t) => derived(t).type },
    'hd-authority': { stepSeconds: 1200, fingerprint: gates, evaluate: (t) => derived(t).authority },
    'hd-profile': same(3600, profile),
    'ascendant-sign': same(120, ascendant),
    'moon-nakshatra': same(3600, moon),
    'bz-hour': same(600, pillar('hour')),
    'bz-day': same(600, pillar('day')),
    'bz-month': same(3600, pillar('month')),
    'bz-year': same(3600, pillar('year')),
  };
}
