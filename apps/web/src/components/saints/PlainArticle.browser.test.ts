import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { ArticlePage, Run } from '../../lib/saints-and-sages/article';
import PlainArticle from './PlainArticle.svelte';

const run = (text: string, more: Partial<Run> = {}): Run => ({ text, em: false, strong: false, cite: false, ...more });
const pageOf = (blocks: ArticlePage['blocks']): ArticlePage[] => [{ title: 'The core', blocks }];

describe("a master's reading as plain text, for a browser that runs no script (spec §6.2)", () => {
  it('numbers a numbered list and bullets the rest (a deferred minor)', async () => {
    const { container } = await render(PlainArticle, {
      pages: pageOf([
        { kind: 'list', ordered: true, items: [[run('first')], [run('second')]] },
        { kind: 'list', ordered: false, items: [[run('a point')]] },
      ]),
    });
    expect([container.querySelectorAll('ol > li').length, container.querySelectorAll('ul > li').length]).toEqual([
      2, 1,
    ]);
  });

  it('keeps words both strong and emphasized as both (a deferred minor)', async () => {
    const { container } = await render(PlainArticle, {
      pages: pageOf([{ kind: 'p', runs: [run('deep', { em: true, strong: true })] }]),
    });
    expect(container.querySelector('strong > em')?.textContent).toBe('deep');
  });

  it('reads its runs as written, a mark’s note small among them', async () => {
    const { container } = await render(PlainArticle, {
      pages: pageOf([
        {
          kind: 'p',
          runs: [run('Calm'), run(' (Sun in Leo)', { cite: true }), run(' and '), run('deep', { em: true })],
        },
      ]),
    });
    const p = container.querySelector('p');
    expect([p?.textContent, p?.querySelector('small')?.textContent]).toEqual([
      'Calm (Sun in Leo) and deep',
      ' (Sun in Leo)',
    ]);
  });
});
