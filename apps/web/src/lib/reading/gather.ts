import type { CitationStatus } from './citations.ts';
import type { Inline } from './markdown.ts';
import { type PromptFact, TRADITION_NAMES, type Tradition, traditionOf } from './notes.ts';

/** A run of tags drawn as one point of light: found tags of one tradition side by side, or one tag yuhd can't use. */
export type Mark = {
  kind: 'mark';
  /** Null for a tag yuhd can't read: it belongs to no tradition. */
  tradition: Tradition | null;
  status: CitationStatus;
  /** Its tags' IDs, one per row of the chart they name. */
  ids: string[];
  /** The first tag as it was written, for a tag yuhd can't use. */
  raw: string;
};
export type Gathered =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; children: Gathered[] }
  | { kind: 'em'; children: Gathered[] }
  | Mark;

/**
 * A reading's inline nodes with each run of tags gathered (spec §3.5, the comps' decision 3). Found tags of one
 * tradition side by side share one mark and name each row of the chart once (`rowOf` says which row an ID names); a tag
 * not in the chart, or one yuhd can't read, keeps a mark of its own. Only spaces may stand between the tags of a run.
 */
export function gather(nodes: readonly Inline[], rowOf: (id: string) => string): Gathered[] {
  const out: Gathered[] = [];
  let i = 0;
  while (i < nodes.length) {
    const node = nodes[i];
    i += 1;
    if (!node) continue;
    if (node.kind === 'text') {
      out.push(node);
      continue;
    }
    if (node.kind !== 'citation') {
      out.push({ kind: node.kind, children: gather(node.children, rowOf) });
      continue;
    }
    const run = [node];
    while (i < nodes.length) {
      const next = nodes[i];
      if (next?.kind === 'citation') run.push(next);
      else if (!(next?.kind === 'text' && next.text.trim() === '' && nodes[i + 1]?.kind === 'citation')) break;
      i += 1;
    }
    let last: Mark | null = null;
    for (const tag of run) {
      const tradition = tag.status === 'malformed' ? null : traditionOf(tag.id);
      if (last && tag.status === 'found' && last.status === 'found' && tradition === last.tradition) {
        if (!last.ids.some((id) => rowOf(id) === rowOf(tag.id))) last.ids.push(tag.id);
        continue;
      }
      if (last) out.push({ kind: 'text', text: ' ' });
      last = { kind: 'mark', tradition, status: tag.status, ids: [tag.id], raw: tag.raw };
      out.push(last);
    }
  }
  return out;
}

/** A mark's name for a button: its tradition and the facts it rests on, as the prompt gave them. */
export function markName(mark: Mark, facts: ReadonlyMap<string, readonly PromptFact[]>): string {
  if (mark.status === 'not-in-chart') return `A tag not in your chart: ⟦${mark.raw}⟧`;
  if (mark.status === 'malformed' || !mark.tradition) return `A tag yuhd can't read: ⟦${mark.raw}⟧`;
  const named = mark.ids.map((id) => facts.get(id)?.[0]?.fact ?? id);
  return `${TRADITION_NAMES[mark.tradition]}: ${named.join('; ')}`;
}
