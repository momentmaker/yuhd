import type { Inline } from '../reading/markdown.ts';
import type { MasterReading } from './reading.ts';

/** A stretch of words, as plain text reads them; `cite` marks the placements a run of tags names. */
export type Run = { text: string; em: boolean; strong: boolean; cite: boolean };
export type ArticleBlock =
  { kind: 'p' | 'quote' | 'h3'; runs: Run[] } | { kind: 'list'; ordered: boolean; start?: number; items: Run[][] };
export type ArticlePage = { title: string; blocks: ArticleBlock[] };

/**
 * A master's reading as plain text, for a visitor whose browser runs no script (spec §6.2): the book's pages, each mark
 * shown as the placements it names, a run of tags gathered into one note as the book gathers them into one mark.
 */
export function articleOf(model: Pick<MasterReading, 'book' | 'facts'>): ArticlePage[] {
  const factOf = (id: string): string => model.facts.get(id)?.[0]?.fact ?? id;
  const runsOf = (nodes: readonly Inline[], em = false, strong = false): Run[] => {
    const runs: Run[] = [];
    let cites: string[] = [];
    /** A space between tags, held while they gather, given back after their note if words follow (a deferred minor). */
    let space = '';
    const flush = (): void => {
      if (cites.length > 0)
        runs.push({ text: ` (${[...new Set(cites)].join('; ')})`, em: false, strong: false, cite: true });
      cites = [];
    };
    for (const node of nodes) {
      if (node.kind === 'citation') {
        cites.push(node.status === 'found' ? factOf(node.id) : node.raw);
        space = '';
        continue;
      }
      if (node.kind === 'text' && node.text.trim() === '' && cites.length > 0) {
        space = node.text;
        continue;
      }
      flush();
      if (space) runs.push({ text: space, em: false, strong: false, cite: false });
      space = '';
      if (node.kind === 'text') runs.push({ text: node.text, em, strong, cite: false });
      else runs.push(...runsOf(node.children, em || node.kind === 'em', strong || node.kind === 'strong'));
    }
    flush();
    return runs;
  };
  return model.book.pages.map((page, i) => ({
    title: page.title ?? (i === 0 ? 'Opening' : `Page ${i + 1}`),
    blocks: page.blocks.flatMap((block): ArticleBlock[] => {
      if (block.kind === 'paragraph') return [{ kind: 'p', runs: runsOf(block.children) }];
      if (block.kind === 'quote') return [{ kind: 'quote', runs: runsOf(block.children) }];
      if (block.kind === 'heading') return [{ kind: 'h3', runs: runsOf(block.children) }];
      if (block.kind === 'list') {
        const items = block.items.map((item) => runsOf(item));
        return [
          block.ordered
            ? { kind: 'list', ordered: true, start: block.start, items }
            : { kind: 'list', ordered: false, items },
        ];
      }
      return [];
    }),
  }));
}
