import { bodyOfId, type SkyBody } from '../chart/links.ts';
import type { TickId } from './menu.ts';
import { type PromptFact, type Tradition, traditionOf } from './notes.ts';

/** One line of the chart a chosen question will read, as the prompt words it, led by its tradition's mark. */
export type ReadLine = { tradition: Tradition; text: string };
export type WhatItReads = { lines: ReadLine[]; bodies: SkyBody[] };

/** The tags a question reads (`menu.ts`'s `reads`, which the prompt sends), and the section they must sit in, if any. */
type Reads = { ids: readonly RegExp[]; section?: RegExp };

/** A house: its lord, and the grahas in it. */
const house = (n: number): RegExp[] => [new RegExp(`^jy:house:${n}:lord:`), new RegExp(`^jy:[a-z]+:house:${n}$`)];
const tenGods = (...gods: string[]): RegExp => new RegExp(`^bz:ten-god:[a-z]+:(hidden:)?(${gods.join('|')})$`);

const READS: Readonly<Record<TickId, Reads>> = {
  gifts: {
    ids: [
      /^hd:channel:/,
      /^jy:[a-z]+:dignity:(exalted|moolatrikona|own)$/,
      /^jy:house:1:lord:/,
      /^bz:day-master:/,
      /^bz:element:strongest:/,
    ],
  },
  shadow: { ids: [/^hd:type:/, /^jy:(rahu|ketu):sign:/, ...house(8), ...house(12), /^bz:clash:/] },
  masks: { ids: [/^hd:center:[a-z-]+:open$/, /^jy:moon:sign:/, ...house(7), tenGods('bi-jian', 'jie-cai')] },
  lineage: { ids: [/^bz:pillar:(year|month):/, ...house(4), ...house(9)] },
  love: {
    ids: [/^jy:venus:sign:/, ...house(7), /^jy:[a-z]+:d9:/, /^bz:pillar:day:/, /^hd:center:solar-plexus:defined$/],
  },
  calling: {
    ids: [/^hd:type:/, ...house(10), /^jy:[a-z]+:d10:/, tenGods('shi-shen', 'shang-guan', 'qi-sha', 'zheng-guan')],
  },
  money: { ids: [...house(2), ...house(11), tenGods('pian-cai', 'zheng-cai'), /^hd:center:heart:/] },
  energy: { ids: [/^hd:center:sacral:/, /^hd:definition:/, /^bz:element:/] },
  decide: { ids: [/^hd:authority:/, /^jy:(moon|mercury):sign:/, /^bz:strength:/] },
  chapter: { ids: [/^jy:dasha:/, /^bz:luck:/, /^bz:annual:/], section: /^Now\b/ },
  year: { ids: [/./], section: /^(The next 12 months|This chart's own moments)/ },
  turning: { ids: [/^jy:dasha:[a-z]+$/, /^bz:luck:/, /^sky:/] },
  // Its lines and places have a list of their own beside the globe; these two are what they start from.
  belong: { ids: [/^jy:house:1:lord:/, /^bz:favorable:/] },
  purpose: { ids: [/^hd:cross:/, /^jy:(rahu|ketu):sign:/, /^bz:favorable:/] },
  learn: {
    ids: [
      /^hd:profile:/,
      /^hd:center:(ajna|head):/,
      /^jy:mercury:sign:/,
      ...house(4),
      ...house(5),
      tenGods('pian-yin', 'zheng-yin'),
    ],
  },
  need: {
    ids: [
      /^hd:authority:/,
      /^hd:center:[a-z-]+:open$/,
      /^jy:moon:sign:/,
      ...house(4),
      /^bz:pillar:month:/,
      /^bz:favorable:/,
    ],
  },
  rest: { ids: [/^hd:center:sacral:/, /^hd:definition:/, /^bz:element:/] },
};

/** The menu shows this many lines at most: enough to see what a choice reads, not the chart again. */
const MAX_LINES = 8;

/**
 * What the chosen questions will read (the comps' decision 7): the chart's lines their tags sit on, in the prompt's
 * words, eight at most, shared among the questions so each shows what it reads; a line shows once, however many of its
 * tags are read. `facts` is today's chart prompt read by `promptFacts`. The bodies are for the sky band to light.
 */
export function whatItReads(ticks: readonly TickId[], facts: ReadonlyMap<string, readonly PromptFact[]>): WhatItReads {
  const entries = [...facts].flatMap(([id, lines]) => lines.map((fact) => ({ id, fact })));
  entries.sort((a, b) => a.fact.line - b.fact.line);
  const share = Math.ceil(MAX_LINES / Math.max(1, ticks.length));
  const shown = new Set<number>();
  const lines: ReadLine[] = [];
  const read: string[] = [];
  for (const tick of ticks) {
    const { ids, section } = READS[tick];
    let own = 0;
    for (const { id, fact } of entries) {
      if (!ids.some((pattern) => pattern.test(id)) || (section && !section.test(fact.section))) continue;
      read.push(id);
      if (shown.has(fact.line) || own >= share || lines.length >= MAX_LINES) continue;
      shown.add(fact.line);
      own += 1;
      lines.push({ tradition: traditionOf(id), text: fact.fact });
    }
  }
  const bodies = [...new Set(read.map(bodyOfId).filter((body) => body !== null))];
  return { lines, bodies };
}
