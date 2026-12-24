import type { EclipticPositions } from '../chart/birth-sky.ts';
import type { SkyBody } from '../chart/links.ts';
import type { Pronoun } from '../reading/remembered.ts';
import type { MasterPage } from './load.ts';

/** One entry of the index: what it shows and what its sky draws, and nothing of the book (the comps' decision 1). */
export type IndexEntry = {
  slug: string;
  name: string;
  born: number;
  died: number;
  title: string;
  opening: string;
  count: { found: number; total: number };
  positions: EclipticPositions;
  moon: [number, number] | null;
  cited: { body: SkyBody; n: number }[];
  pronoun: Pronoun;
};

export function indexEntries(pages: readonly MasterPage[]): IndexEntry[] {
  return pages.map(({ master, chart, model }) => ({
    slug: master.slug,
    name: master.name,
    born: Number(master.born.date.slice(0, 4)),
    died: Number(master.died.date.slice(0, 4)),
    title: model.title,
    opening: model.opening,
    count: { found: model.count.found, total: model.count.total },
    positions: chart.positions,
    moon: chart.moon,
    cited: model.cited,
    pronoun: master.pronoun,
  }));
}
