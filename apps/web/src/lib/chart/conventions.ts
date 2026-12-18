import type { ChartEnvelope, ConventionsOverride } from '@yuhd/engine';

type System = 'jyotish' | 'humanDesign' | 'bazi';
export type ConventionChoice = {
  system: System;
  field: string;
  label: string;
  options: { value: string | number; label: string }[];
  current: string | number;
  isDefault: boolean;
};

/** A copy of the engine's DEFAULT_CONVENTIONS, kept here so the page bundle never pulls the engine index; a test pins them together. */
export const DEFAULTS = {
  jyotish: { ayanamsa: 'lahiri', node: 'mean', dashaYearDays: 365.256364 },
  humanDesign: { node: 'true' },
  bazi: { dayRollover: '23:00', luckStart: 'default' },
} as const;

const TABLE: readonly Omit<ConventionChoice, 'current' | 'isDefault'>[] = [
  {
    system: 'jyotish',
    field: 'ayanamsa',
    label: 'Ayanamsa',
    options: [
      { value: 'lahiri', label: 'Lahiri' },
      { value: 'true-citra', label: 'True Chitra' },
      { value: 'raman', label: 'Raman' },
      { value: 'krishnamurti', label: 'Krishnamurti' },
      { value: 'true-pushya', label: 'True Pushya' },
    ],
  },
  {
    system: 'jyotish',
    field: 'node',
    label: 'Node (Jyotish)',
    options: [
      { value: 'mean', label: 'Mean' },
      { value: 'true', label: 'True' },
    ],
  },
  {
    system: 'jyotish',
    field: 'dashaYearDays',
    label: 'Dasha year',
    options: [
      { value: 365.256364, label: 'Sidereal year (365.256364 days)' },
      { value: 365.25, label: 'Julian year (365.25 days)' },
      { value: 365.2425, label: 'Gregorian year (365.2425 days)' },
    ],
  },
  {
    system: 'humanDesign',
    field: 'node',
    label: 'Node (Human Design)',
    options: [
      { value: 'true', label: 'True' },
      { value: 'mean', label: 'Mean' },
    ],
  },
  {
    system: 'bazi',
    field: 'dayRollover',
    label: 'Day begins',
    options: [
      { value: '23:00', label: 'At 23:00 (zi hour)' },
      { value: '00:00', label: 'At midnight' },
    ],
  },
  {
    system: 'bazi',
    field: 'luckStart',
    label: 'Luck pillar start',
    options: [
      { value: 'default', label: '3 days = 1 year' },
      { value: 'china95', label: 'China 95' },
      { value: 'lunar-sect1', label: 'Lunar, sect 1' },
      { value: 'lunar-sect2', label: 'Lunar, sect 2' },
    ],
  },
];

function conventionValue(source: Readonly<Record<System, object>>, system: System, field: string): string | number {
  const section = source[system] as Readonly<Record<string, string | number | undefined>> | undefined;
  const value = section?.[field];
  if (value === undefined) throw new Error(`Missing convention ${system}.${field}`);
  return value;
}

const defaultOf = (system: System, field: string): string | number => conventionValue(DEFAULTS, system, field);

export function conventionChoices(envelope: ChartEnvelope): ConventionChoice[] {
  return TABLE.map((row) => {
    const current = conventionValue(envelope.conventions, row.system, row.field);
    return { ...row, current, isDefault: current === defaultOf(row.system, row.field) };
  });
}

export function withChoice(
  override: ConventionsOverride,
  system: System,
  field: string,
  value: string | number,
): ConventionsOverride {
  const next: Record<string, Record<string, string | number>> = JSON.parse(JSON.stringify(override));
  const section = { ...(next[system] ?? {}), [field]: value };
  if (value === defaultOf(system, field)) delete section[field];
  if (Object.keys(section).length > 0) next[system] = section;
  else delete next[system];
  return next as ConventionsOverride;
}

export function conventionsLine(envelope: ChartEnvelope, override: ConventionsOverride): string {
  const c = envelope.conventions;
  const ayanamsa = TABLE[0]?.options.find((o) => o.value === c.jyotish.ayanamsa)?.label ?? c.jyotish.ayanamsa;
  const years: Record<number, string> = {
    365.256364: 'sidereal-year',
    365.25: 'Julian-year',
    365.2425: 'Gregorian-year',
  };
  const parts = [
    `${ayanamsa} ayanamsa`,
    `Jyotish ${c.jyotish.node} node`,
    `${years[c.jyotish.dashaYearDays] ?? `${c.jyotish.dashaYearDays}-day`} dashas`,
    `Human Design ${c.humanDesign.node} node`,
    `BaZi day from ${c.bazi.dayRollover}`,
    `engine ${envelope.engine.version} (${envelope.engine.commit.slice(0, 7)})`,
  ];
  const changed = Object.values(override).some((section) =>
    Object.values(section ?? {}).some((value) => value !== undefined),
  );
  return `${parts.join(' · ')}${changed ? ' · changed from default' : ''}`;
}
