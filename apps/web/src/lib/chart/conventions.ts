import type { ChartEnvelope, ConventionsOverride } from '@yuhd/engine';

export type ConventionSystem = 'jyotish' | 'humanDesign' | 'bazi';
type System = ConventionSystem;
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

const SYSTEMS: readonly System[] = ['jyotish', 'humanDesign', 'bazi'];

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

/** A field of a conventions section, read without trusting its shape. */
function valueIn(section: object | undefined, field: string): unknown {
  return section ? Object.entries(section).find(([key]) => key === field)?.[1] : undefined;
}

function conventionValue(source: Readonly<Record<System, object>>, system: System, field: string): string | number {
  const value = valueIn(source[system], field);
  if (typeof value !== 'string' && typeof value !== 'number') throw new Error(`Missing convention ${system}.${field}`);
  return value;
}

const isSystem = (key: string): key is System => SYSTEMS.some((system) => system === key);

/** True when every field is a convention the engine can switch and every value one of its offered options. */
function isOverride(value: unknown): value is ConventionsOverride {
  if (typeof value !== 'object' || value === null) return false;
  return Object.entries(value).every(
    ([system, section]) =>
      isSystem(system) &&
      typeof section === 'object' &&
      section !== null &&
      Object.entries(section).every(([field, chosen]) =>
        TABLE.some(
          (row) => row.system === system && row.field === field && row.options.some((o) => o.value === chosen),
        ),
      ),
  );
}

export function conventionDefault(system: System, field: string): string | number {
  return conventionValue(DEFAULTS, system, field);
}

/** Whether the chart was worked out under these conventions: each one chosen, and the default for every other. */
export function conventionsMatch(envelope: ChartEnvelope, override: ConventionsOverride): boolean {
  return TABLE.every(
    (row) =>
      (valueIn(override[row.system], row.field) ?? conventionDefault(row.system, row.field)) ===
      valueIn(envelope.conventions[row.system], row.field),
  );
}

export function conventionChoices(envelope: ChartEnvelope): ConventionChoice[] {
  return TABLE.map((row) => {
    const current = conventionValue(envelope.conventions, row.system, row.field);
    return { ...row, current, isDefault: current === conventionDefault(row.system, row.field) };
  });
}

/** The offered option with exactly this value, typed as the engine expects it ("365.25" is not 365.25). */
function optionValue(system: System, field: string, value: string | number): string | number {
  const row = TABLE.find((r) => r.system === system && r.field === field);
  if (!row) throw new Error(`No convention ${system}.${field}`);
  const option = row.options.find((o) => o.value === value);
  if (!option) throw new Error(`${JSON.stringify(value)} is not a choice for ${system}.${field}`);
  return option.value;
}

export function withChoice(
  override: ConventionsOverride,
  system: System,
  field: string,
  value: string | number,
): ConventionsOverride {
  const typed = optionValue(system, field, value);
  const kept = Object.entries(override[system] ?? {}).filter(([key, v]) => key !== field && v !== undefined);
  const section = Object.fromEntries(typed === conventionDefault(system, field) ? kept : [...kept, [field, typed]]);
  const others = Object.entries(override)
    .filter(([key]) => key !== system)
    .map(([key, other]) => [key, { ...other }]);
  const next = Object.fromEntries(Object.keys(section).length > 0 ? [...others, [system, section]] : others);
  if (!isOverride(next)) throw new Error(`The conventions for ${system}.${field} came out malformed`);
  return next;
}

function isChanged(override: ConventionsOverride): boolean {
  return SYSTEMS.some((system) => {
    const defaults: Readonly<Record<string, string | number>> = DEFAULTS[system];
    return Object.entries(override[system] ?? {}).some(
      ([field, value]) => value !== undefined && value !== defaults[field],
    );
  });
}

/** The engine that made the chart, by version and short commit: "engine 0.1.1 (92e8d7d)". */
function engineName(envelope: ChartEnvelope): string {
  return `engine ${envelope.engine.version} (${envelope.engine.commit.slice(0, 7)})`;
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
    engineName(envelope),
  ];
  return `${parts.join(' · ')}${isChanged(override) ? ' · changed from default' : ''}`;
}

export function conventionsSummary(envelope: ChartEnvelope, override: ConventionsOverride): string {
  return `${isChanged(override) ? 'changed' : 'default'} conventions · ${engineName(envelope)}`;
}
