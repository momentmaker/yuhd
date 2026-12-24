import { describe, expect, it } from 'vitest';
import { indexEntries } from './index-entries.ts';
import { masterPages } from './load.ts';

describe('indexEntries', () => {
  it('gives the index what each entry shows and draws, and nothing of the book', () => {
    const [first] = indexEntries(masterPages());
    expect(first).toMatchObject({
      slug: 'lahiri-mahasaya',
      name: 'Lahiri Mahasaya',
      born: 1828,
      died: 1895,
      title: 'The Corrector Who Waited to Be Asked',
      opening: 'These charts describe a man whose mind leaned toward diagnosis.',
      count: { found: 69, total: 69 },
    });
    expect(first?.moon).toHaveLength(2);
    expect(Object.keys(first ?? {})).not.toContain('envelope');
  });
});
