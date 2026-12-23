import type { ChartEnvelope } from '@yuhd/engine';
import { enumerateIds } from '@yuhd/engine/ids';
import type { Period } from '../chart/periods.ts';

export type Pronoun = 'he' | 'she';
/** A person who has died, read from the dates of their life (the Saints & Sages pages, spec §3). */
export type Remembered = { born: string; died: string; pronoun: Pronoun };

/** The last moment of a YYYY-MM-DD death date, in UTC: a period that begins later began after the death. */
function endOf(date: string): number {
  return Date.parse(`${date}T23:59:59.999Z`);
}

/** A period begins after a moment only if even its earliest possible start, for a rough birth time, is later. */
function beginsAfter(period: Period, ms: number): boolean {
  return Date.parse(period.startRange?.earliestUtc ?? period.startUtc) > ms;
}

/** The IDs of the luck pillars, maha dashas and antar dashas that begin after a death on `died` (YYYY-MM-DD). */
export function lateIds(envelope: ChartEnvelope, died: string): Set<string> {
  const end = endOf(died);
  const ids = new Set<string>();
  for (const p of envelope.bazi.luck?.pillars ?? []) {
    if (beginsAfter(p, end)) ids.add(`bz:luck:${p.stem}-${p.branch}`);
  }
  for (const maha of envelope.jyotish.dashas ?? []) {
    if (beginsAfter(maha, end)) ids.add(`jy:dasha:${maha.lord}`);
    for (const antar of maha.antars) {
      if (beginsAfter(antar, end)) ids.add(`jy:dasha:${maha.lord}:${antar.lord}`);
    }
  }
  return ids;
}

/** The facts a remembered reading may cite: the birth chart's, without the periods that begin after the death. */
export function rememberedIds(envelope: ChartEnvelope, died: string): string[] {
  const late = lateIds(envelope, died);
  return [...new Set(enumerateIds(envelope))].filter((id) => !late.has(id)).sort();
}
