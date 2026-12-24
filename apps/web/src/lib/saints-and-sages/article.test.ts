import { describe, expect, it } from 'vitest';
import { articleOf } from './article.ts';
import { masterPages } from './load.ts';

const yogananda = masterPages().find((p) => p.master.slug === 'yogananda');
if (!yogananda) throw new Error('no Yogananda page');
const article = articleOf(yogananda.model);

describe('a master’s reading as plain text, for a visitor with no JavaScript (spec §6.2)', () => {
  it('keeps every page, under its title', () => {
    expect(article.map((p) => p.title)).toEqual(['The core', 'His gifts', 'Calling', 'Purpose']);
  });

  it('shows each mark as the placement it names, in place of its tag', () => {
    const runs = article.flatMap((p) => p.blocks).flatMap((b) => (b.kind === 'list' ? b.items.flat() : b.runs));
    expect(runs.some((r) => r.cite && r.text.includes('壬 rén'))).toBe(true);
    expect(runs.every((r) => !r.text.includes('⟦'))).toBe(true);
  });

  it('gathers a run of tags into one note of the placements, as the book gathers them into one mark', () => {
    const first = article.flatMap((p) => p.blocks).find((b) => b.kind !== 'list' && b.runs.some((r) => r.cite));
    if (!first || first.kind === 'list') throw new Error('expected a paragraph with marks');
    const cites = first.runs.filter((r) => r.cite);
    expect(cites.length).toBeGreaterThan(0);
    expect(cites.every((r) => r.text.startsWith(' (') && r.text.endsWith(')'))).toBe(true);
  });

  it('keeps the reading’s emphasis', () => {
    expect(
      articleOf({
        ...yogananda.model,
        book: {
          title: 'T',
          pages: [
            {
              title: 'P',
              blocks: [
                { kind: 'paragraph', children: [{ kind: 'em', children: [{ kind: 'text', text: 'quietly' }] }] },
              ],
            },
          ],
        },
      })[0]?.blocks[0],
    ).toEqual({ kind: 'p', runs: [{ text: 'quietly', em: true, strong: false, cite: false }] });
  });

  it('keeps the space between a mark and the emphasis after it (a deferred minor)', () => {
    // #given a mark, a space, then emphasized words
    const [page] = articleOf({
      ...yogananda.model,
      book: {
        title: 'T',
        pages: [
          {
            title: 'P',
            blocks: [
              {
                kind: 'paragraph',
                children: [
                  { kind: 'text', text: 'Calm' },
                  { kind: 'citation', id: 'not:in:his:chart', raw: 'not:in:his:chart', status: 'not-in-chart' },
                  { kind: 'text', text: ' ' },
                  { kind: 'em', children: [{ kind: 'text', text: 'deep' }] },
                ],
              },
            ],
          },
        ],
      },
    });
    const [block] = page?.blocks ?? [];
    // #then the words read as written, the note between them and a space after it
    expect(block?.kind === 'list' ? null : block?.runs.map((r) => r.text).join('')).toBe(
      'Calm (not:in:his:chart) deep',
    );
  });
});
