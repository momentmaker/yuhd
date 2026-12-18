import { invalid, isRecord } from '../core/errors.ts';
import { AYANAMSAS } from '../core/swiss-constants.ts';
import type { Conventions } from './types.ts';

export const DEFAULT_CONVENTIONS: Conventions = {
  jyotish: { ayanamsa: 'lahiri', node: 'mean', dashaYearDays: 365.256364 },
  humanDesign: { node: 'true' },
  bazi: { dayRollover: '23:00', luckStart: 'default' },
  fixed: {
    pre1972: 'ut1',
    houses: 'whole-sign',
    vargas: 'parashara',
    designArcDeg: 88,
    baziClocks: 'utc8-terms+true-solar',
    baziBalance: 'yuhd-simple-1',
    unknownTimeKeepShare: 0.9,
  },
};

const CHOICES: Readonly<Record<string, Readonly<Record<string, readonly unknown[]>>>> = {
  jyotish: {
    ayanamsa: AYANAMSAS,
    node: ['mean', 'true'],
    dashaYearDays: [365.256364, 365.25, 365.2425],
  },
  humanDesign: { node: ['true', 'mean'] },
  bazi: { dayRollover: ['23:00', '00:00'], luckStart: ['default', 'china95', 'lunar-sect1', 'lunar-sect2'] },
};

function checkChoice(field: string, value: unknown, allowed: readonly unknown[]): void {
  if (!allowed.includes(value)) throw invalid(field, `must be one of ${allowed.join(', ')}`);
}

/** Checks a stored envelope's switchable conventions (jyotish, humanDesign, bazi) against the choices the resolver allows. */
export function validateSwitchableConventions(conventions: unknown, field: string): void {
  if (!isRecord(conventions)) throw invalid(field, 'must be an object');
  for (const [group, choices] of Object.entries(CHOICES)) {
    const values = conventions[group];
    if (!isRecord(values)) throw invalid(`${field}.${group}`, 'must be an object');
    for (const [name, allowed] of Object.entries(choices))
      checkChoice(`${field}.${group}.${name}`, values[name], allowed);
  }
}

export function resolveConventions(override?: unknown): Conventions {
  const merged = structuredClone(DEFAULT_CONVENTIONS);
  if (override === undefined || override === null) return merged;
  if (!isRecord(override)) throw invalid('conventions', 'must be an object');
  for (const [group, values] of Object.entries(override)) {
    if (group === 'fixed') throw invalid('conventions.fixed', 'fixed conventions cannot be changed');
    if (!Object.hasOwn(CHOICES, group)) throw invalid(`conventions.${group}`, 'unknown convention group');
    const choices = CHOICES[group] as Readonly<Record<string, readonly unknown[]>>;
    if (values === undefined) continue;
    if (!isRecord(values)) throw invalid(`conventions.${group}`, 'must be an object');
    for (const [field, value] of Object.entries(values)) {
      if (!Object.hasOwn(choices, field)) throw invalid(`conventions.${group}.${field}`, 'unknown convention');
      if (value === undefined) continue;
      checkChoice(`conventions.${group}.${field}`, value, choices[field] as readonly unknown[]);
      (merged[group as 'jyotish' | 'humanDesign' | 'bazi'] as Record<string, unknown>)[field] = value;
    }
  }
  return merged;
}
