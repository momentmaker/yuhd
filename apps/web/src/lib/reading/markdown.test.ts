import { describe, expect, it } from 'vitest';
import { checkCitations } from './citations.ts';
import { type Block, type Inline, parseReading } from './markdown.ts';

const IDS = new Set(['hd:type:manifestor', 'jy:moon:sign:taurus']);
const read = (text: string): Block[] => parseReading(text, IDS);
const t = (text: string): Inline => ({ kind: 'text', text });
/** The words of a block, with each citation as its ID in brackets. */
function words(inlines: readonly Inline[]): string {
  return inlines
    .map((node) =>
      node.kind === 'text' ? node.text : node.kind === 'citation' ? `[${node.id}]` : words(node.children),
    )
    .join('');
}
/** Every citation in the tree, in reading order. */
function citations(blocks: readonly Block[]): string[] {
  const walk = (inlines: readonly Inline[]): string[] =>
    inlines.flatMap((node) =>
      node.kind === 'citation' ? [node.raw] : node.kind === 'text' ? [] : walk(node.children),
    );
  return blocks.flatMap((block) =>
    block.kind === 'list' ? block.items.flatMap(walk) : block.kind === 'rule' ? [] : walk(block.children),
  );
}

describe('parseReading: blocks', () => {
  it('reads headings to level 3, and drops closing hashes', () => {
    expect(read('# Title\n## Part ##\n#### Deep\n## C#')).toEqual([
      { kind: 'heading', level: 1, children: [t('Title')] },
      { kind: 'heading', level: 2, children: [t('Part')] },
      { kind: 'heading', level: 3, children: [t('Deep')] },
      { kind: 'heading', level: 2, children: [t('C#')] },
    ]);
  });

  it('keeps a line that only starts with a hash as text', () => {
    expect(read('#hashtag')).toEqual([{ kind: 'paragraph', children: [t('#hashtag')] }]);
  });

  it('joins the lines of a paragraph with spaces, and splits paragraphs at blank lines', () => {
    expect(read('One\ntwo\r\n\r\nThree')).toEqual([
      { kind: 'paragraph', children: [t('One two')] },
      { kind: 'paragraph', children: [t('Three')] },
    ]);
  });

  it('reads bulleted and numbered lists, with indented lines continuing an item', () => {
    expect(read('- a\n  more\n* b\n\n1. c\n2) d')).toEqual([
      { kind: 'list', ordered: false, items: [[t('a more')], [t('b')]] },
      { kind: 'list', ordered: true, start: 1, items: [[t('c')], [t('d')]] },
    ]);
  });

  it("keeps an ordered list's first number", () => {
    expect(read('3. Three\n4. Four')).toEqual([
      { kind: 'list', ordered: true, start: 3, items: [[t('Three')], [t('Four')]] },
    ]);
  });

  it('keeps one list across the blank lines between its items, as chat apps write them', () => {
    // #given a numbered and a bulleted list with a blank line between items, then a paragraph
    const text = '1. One\n\n2. Two\n\n3. Three\n\n- a\n\n- b\n\nAfter.';
    // #when it is read
    // #then each list is one list, and the paragraph after stands apart
    expect(read(text)).toEqual([
      { kind: 'list', ordered: true, start: 1, items: [[t('One')], [t('Two')], [t('Three')]] },
      { kind: 'list', ordered: false, items: [[t('a')], [t('b')]] },
      { kind: 'paragraph', children: [t('After.')] },
    ]);
  });

  it('keeps a number that starts a line inside a paragraph as words of the paragraph', () => {
    // #given a sentence wrapped just before a year
    // #when it is read
    // #then the year stays in the paragraph, since only a list starting at 1 may break into one
    expect(read('It began in\n2027. Saturn then moves.\nThen\n1. a list')).toEqual([
      { kind: 'paragraph', children: [t('It began in 2027. Saturn then moves. Then')] },
      { kind: 'list', ordered: true, start: 1, items: [[t('a list')]] },
    ]);
  });

  it('reads quotes and rules', () => {
    expect(read('> said\n> twice\n\n---\n* * *')).toEqual([
      { kind: 'quote', children: [t('said twice')] },
      { kind: 'rule' },
      { kind: 'rule' },
    ]);
  });

  it('reads a reading a chat app wrapped in a code block as the reading inside it', () => {
    // #given a reading pasted with the fence a chat app put around it
    // #when it is read
    // #then the fence leaves no trace
    expect(read('\n```markdown\n# Title\n\nBody.\n```\n')).toEqual([
      { kind: 'heading', level: 1, children: [t('Title')] },
      { kind: 'paragraph', children: [t('Body.')] },
    ]);
  });

  it('reads a title behind a byte order mark, and headings indented up to three spaces', () => {
    expect(read('\uFEFF# Title\n   ## Part\n    ## Code-like')).toEqual([
      { kind: 'heading', level: 1, children: [t('Title')] },
      { kind: 'heading', level: 2, children: [t('Part')] },
      { kind: 'paragraph', children: [t('## Code-like')] },
    ]);
  });

  it("reads a table's rows as a list, each row's cells in one line, so no word is lost", () => {
    // #given a table a chat app wrote, with a tag in a cell
    const text = '| Tradition | Says |\n| --- | :---: |\n| Human Design | Manifestor ⟦hd:type:manifestor⟧ |';
    // #when it is read
    // #then the header and each row are items, the rule under the header is gone, and the tag is drawn
    expect(read(text)).toEqual([
      {
        kind: 'list',
        ordered: false,
        items: [
          [t('Tradition · Says')],
          [
            t('Human Design · Manifestor '),
            { kind: 'citation', id: 'hd:type:manifestor', raw: 'hd:type:manifestor', status: 'found' },
          ],
        ],
      },
    ]);
  });

  it('reads a lone rule row, written with no table to sit under, as the words it is, not as an empty list', () => {
    expect(read('Before\n\n| --- | --- |\n\nAfter')).toEqual([
      { kind: 'paragraph', children: [t('Before')] },
      { kind: 'paragraph', children: [t('| --- | --- |')] },
      { kind: 'paragraph', children: [t('After')] },
    ]);
  });

  it('keeps a line of two bars as it was written, outside a table', () => {
    expect(read('A or B\n||\nC')).toEqual([{ kind: 'paragraph', children: [t('A or B || C')] }]);
  });

  it("passes over a table's empty rows, which hold no words", () => {
    expect(read('| A | B |\n| --- | --- |\n|  |  |\n||\n| C | D |')).toEqual([
      { kind: 'list', ordered: false, items: [[t('A · B')], [t('C · D')]] },
    ]);
  });

  it('gives nothing for nothing', () => {
    expect(read('')).toEqual([]);
    expect(read('\n  \n')).toEqual([]);
  });
});

describe('parseReading: inline', () => {
  it('reads bold and italics, nested', () => {
    expect(read('**bold *and* more** _it_')).toEqual([
      {
        kind: 'paragraph',
        children: [
          { kind: 'strong', children: [t('bold '), { kind: 'em', children: [t('and')] }, t(' more')] },
          t(' '),
          { kind: 'em', children: [t('it')] },
        ],
      },
    ]);
  });

  it('leaves marks that open or close nothing as text', () => {
    expect(read('2 * 3 * 4, snake_case_name, **open')).toEqual([
      { kind: 'paragraph', children: [t('2 * 3 * 4, snake_case_name, **open')] },
    ]);
  });

  it('checks each citation against the IDs, inside emphasis and headings too', () => {
    const [heading, paragraph] = read(
      '## Moon ⟦jy:moon:sign:taurus⟧\n\n**Bold ⟦hd:type:manifestor⟧** ⟦hd:type:generator⟧ ⟦??⟧',
    );
    expect(heading).toEqual({
      kind: 'heading',
      level: 2,
      children: [
        t('Moon '),
        { kind: 'citation', id: 'jy:moon:sign:taurus', raw: 'jy:moon:sign:taurus', status: 'found' },
      ],
    });
    expect(paragraph?.kind === 'paragraph' && paragraph.children).toEqual([
      {
        kind: 'strong',
        children: [
          t('Bold '),
          { kind: 'citation', id: 'hd:type:manifestor', raw: 'hd:type:manifestor', status: 'found' },
        ],
      },
      t(' '),
      { kind: 'citation', id: 'hd:type:generator', raw: 'hd:type:generator', status: 'not-in-chart' },
      t(' '),
      { kind: 'citation', id: '??', raw: '??', status: 'malformed' },
    ]);
  });

  it("keeps a link's words and drops its address, and keeps code as its text", () => {
    expect(read('See [the chart](javascript:alert(1)) and `code`.')).toEqual([
      { kind: 'paragraph', children: [t('See the chart and code.')] },
    ]);
  });

  it.each([
    ['in a code span', 'You inform first `⟦hd:type:manifestor⟧`.'],
    ["in a link's address", 'See [the chart](⟦hd:type:manifestor⟧) there.'],
    ["in a link's words", 'See [the chart ⟦hd:type:manifestor⟧](https://example.com).'],
    ['with an emphasis mark inside it', '*a ⟦x*y⟧ b* and ⟦hd:type:manifestor⟧'],
    ['crossed by a code span', 'Here `⟦a` b⟧ ends.'],
    ['in nested emphasis', '**bold ⟦hd:type:manifestor⟧** and _it ⟦??⟧_'],
  ])('draws every tag the citation check counts, %s', (_name, text) => {
    // #given a reading whose tag sits among other marks
    // #when it is read
    // #then the tree holds the same tags, in order, as the check counts
    expect(citations(read(text))).toEqual(checkCitations(text, IDS).map((c) => c.raw));
  });

  it('drops the backticks around a code span that holds a tag', () => {
    expect(read('You inform first `⟦hd:type:manifestor⟧`.')).toEqual([
      {
        kind: 'paragraph',
        children: [
          t('You inform first '),
          { kind: 'citation', id: 'hd:type:manifestor', raw: 'hd:type:manifestor', status: 'found' },
          t('.'),
        ],
      },
    ]);
  });

  it('keeps raw HTML as text', () => {
    const [block] = read('<script>alert(1)</script> <img src=x onerror=alert(1)>');
    expect(block).toEqual({
      kind: 'paragraph',
      children: [t('<script>alert(1)</script> <img src=x onerror=alert(1)>')],
    });
  });
});

describe('parseReading: hostile input', () => {
  it.each([
    ['openers with no closers', '*a '.repeat(70_000)],
    ['brackets with no ends', '['.repeat(200_000)],
    ['unclosed citations', '⟦'.repeat(200_000)],
    ['a long run of hashes', `# ${'#'.repeat(200_000)}`],
    ['deep emphasis', `${'**_'.repeat(30_000)}x${'_**'.repeat(30_000)}`],
    ['code spans around tags', '`⟦x⟧` '.repeat(30_000)],
    ['emphasis marks inside tags', '*⟦a*b⟧ '.repeat(25_000)],
    ['one long table row', `|${' a |'.repeat(50_000)}`],
  ])('reads 200 KB of %s quickly', (_name, text) => {
    const started = performance.now();
    const blocks = read(text);
    expect(performance.now() - started).toBeLessThan(1000);
    expect(blocks.length).toBeGreaterThan(0);
  });

  it('keeps every word of what it was given', () => {
    const text = 'Plain **bold** and _it_ with ⟦hd:type:manifestor⟧ and <b>tags</b>.';
    const [block] = read(text);
    expect(block?.kind === 'paragraph' && words(block.children)).toBe(
      'Plain bold and it with [hd:type:manifestor] and <b>tags</b>.',
    );
  });
});
