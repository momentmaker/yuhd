import { describe, expect, it } from 'vitest';
import { bookOf, citationsOf, pageTitles, plainText } from './book.ts';
import { parseReading } from './markdown.ts';

const IDS = new Set(['hd:type:manifestor']);
const book = (text: string) => bookOf(parseReading(text, IDS));

describe('bookOf', () => {
  it('takes the title from the first heading, and starts a page at each section', () => {
    // #given a reading with a title and two sections
    const { title, pages } = book(
      '# The one who starts\n\n## The core\n\nOne.\n\n### Aside\n\nTwo.\n\n## Your gifts\n\nThree.',
    );
    // #when it is made a book
    // #then the sections are its pages, each keeping its own blocks, a subheading included
    expect([title, pages.map((p) => [p.title, p.blocks.map((b) => b.kind)])]).toEqual([
      'The one who starts',
      [
        ['The core', ['paragraph', 'heading', 'paragraph']],
        ['Your gifts', ['paragraph']],
      ],
    ]);
  });

  it('keeps words before the first section on an untitled first page', () => {
    expect(book('# Title\n\nA few words first.\n\n## The core\n\nOne.').pages.map((p) => p.title)).toEqual([
      null,
      'The core',
    ]);
  });

  it('makes a reading with no sections one untitled page', () => {
    const { title, pages } = book('Just words, as a chat app may send them.');
    expect([title, pages.length, pages[0]?.title]).toEqual([null, 1, null]);
  });

  it('starts a page at a second title too, as a chat app may write one', () => {
    expect(book('# A\n\n## One\n\nx\n\n# B\n\ny').pages.map((p) => p.title)).toEqual(['One', 'B']);
  });

  it('gives nothing for nothing', () => {
    expect(book('')).toEqual({ title: null, pages: [] });
  });
});

describe('plainText', () => {
  it('reads the words of inline nodes, leaving out tags', () => {
    const [heading] = parseReading('## **Your** gifts ⟦hd:type:manifestor⟧', IDS);
    expect(heading?.kind === 'heading' && plainText(heading.children)).toBe('Your gifts');
  });
});

describe('pageTitles', () => {
  it('names each page by its section, an untitled first page the opening, and ends with then and now', () => {
    expect(pageTitles(book('Before.\n\n## The core\n\nOne.').pages)).toEqual(['Opening', 'The core', 'Then and now']);
  });
});

describe('citationsOf', () => {
  it('finds every tag on a page, in its paragraphs, lists and quotes, in reading order', () => {
    // #given a page with tags in a paragraph, under emphasis, in a list and in a quote
    const { pages } = bookOf(
      parseReading(
        '## The core\n\nYou begin **things ⟦hd:type:manifestor⟧**.\n\n- One ⟦jy:moon:sign:taurus⟧.\n\n> Two ⟦bad⟧.',
        IDS,
      ),
    );
    // #when its tags are read
    // #then each is found once, in order, with its status
    expect(citationsOf(pages[0]?.blocks ?? []).map((c) => [c.id, c.status])).toEqual([
      ['hd:type:manifestor', 'found'],
      ['jy:moon:sign:taurus', 'not-in-chart'],
      ['bad', 'malformed'],
    ]);
  });
});

describe('pageTitles, with the last page named', () => {
  it('ends with the title it is given, and with Then and now when given none', () => {
    const pages = [{ title: 'The core', blocks: [] }];
    expect(pageTitles(pages, 'About this reading')).toEqual(['The core', 'About this reading']);
    expect(pageTitles(pages)).toEqual(['The core', 'Then and now']);
  });
});
