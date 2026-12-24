import type { Block, Inline } from './markdown.ts';

/** One page of a reading: a section, under its heading; the words before the first section have none. */
export type BookPage = { title: string | null; blocks: Block[] };
export type Book = { title: string | null; pages: BookPage[] };

export type CitationNode = Extract<Inline, { kind: 'citation' }>;

/** Every tag in some blocks, in reading order: in paragraphs, headings, lists and quotes, under emphasis too. */
export function citationsOf(blocks: readonly Block[]): CitationNode[] {
  const out: CitationNode[] = [];
  const walk = (nodes: readonly Inline[]): void => {
    for (const node of nodes) {
      if (node.kind === 'citation') out.push(node);
      else if (node.kind === 'strong' || node.kind === 'em') walk(node.children);
    }
  };
  for (const block of blocks) {
    if (block.kind === 'list') for (const item of block.items) walk(item);
    else if (block.kind !== 'rule') walk(block.children);
  }
  return out;
}

/** The words of inline nodes, without their tags, on one line. */
export function plainText(nodes: readonly Inline[]): string {
  const words = (list: readonly Inline[]): string =>
    list.map((n) => (n.kind === 'text' ? n.text : n.kind === 'citation' ? '' : words(n.children))).join('');
  return words(nodes).replace(/\s+/g, ' ').trim();
}

/**
 * A reading as a book (the comps' decision 1): its first title, then a page for each section. A later title starts a
 * page too, as a chat app may write one; anything before the first section is an untitled first page.
 */
export function bookOf(blocks: readonly Block[]): Book {
  let title: string | null = null;
  const pages: BookPage[] = [];
  for (const block of blocks) {
    if (block.kind === 'heading' && block.level === 1 && title === null && pages.length === 0) {
      title = plainText(block.children);
    } else if (block.kind === 'heading' && block.level < 3) {
      pages.push({ title: plainText(block.children), blocks: [] });
    } else {
      const page = pages.at(-1) ?? { title: null, blocks: [] };
      if (pages.length === 0) pages.push(page);
      page.blocks.push(block);
    }
  }
  return { title, pages };
}

/** The book's last page, after the reading's own (the comps' "Then and now"). */
export const LAST_PAGE = 'Then and now';

/**
 * Each page's name, for the folio and the contents, with the last page (a visitor's "Then and now", a master's "About
 * this reading"): an untitled first page opens.
 */
export function pageTitles(pages: readonly BookPage[], last: string = LAST_PAGE): string[] {
  return [...pages.map((page, i) => page.title ?? (i === 0 ? 'Opening' : `Page ${i + 1}`)), last];
}
