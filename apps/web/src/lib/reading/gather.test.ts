import { describe, expect, it } from 'vitest';
import { type Gathered, gather, markName } from './gather.ts';
import type { Inline } from './markdown.ts';
import type { PromptFact } from './notes.ts';

const t = (text: string): Inline => ({ kind: 'text', text });
const found = (id: string): Inline => ({ kind: 'citation', id, raw: id, status: 'found' });
const missing = (id: string): Inline => ({ kind: 'citation', id, raw: id, status: 'not-in-chart' });
const unreadable = (raw: string): Inline => ({ kind: 'citation', id: raw, raw, status: 'malformed' });
/** The Moon's sign, house and dignity share one line of the prompt; everything else has a line of its own. */
const rowOf = (id: string): string => (id.startsWith('jy:moon:') ? 'moon' : id);

describe('gather', () => {
  it("draws a run of one tradition's found tags as one mark, naming each row of the chart once", () => {
    // #given a claim ending in the Moon's house and dignity, which share a row, and Jupiter's dignity
    const nodes = [
      t('Steady '),
      found('jy:moon:house:9'),
      t(' '),
      found('jy:moon:dignity:exalted'),
      t(' '),
      found('jy:jupiter:dignity:exalted'),
      t('.'),
    ];
    // #when the run is gathered
    // #then one Jyotish mark carries the Moon's row and Jupiter's
    expect(gather(nodes, rowOf)).toEqual<Gathered[]>([
      t('Steady ') as Gathered,
      {
        kind: 'mark',
        tradition: 'jy',
        status: 'found',
        ids: ['jy:moon:house:9', 'jy:jupiter:dignity:exalted'],
        raw: 'jy:moon:house:9',
      },
      t('.') as Gathered,
    ]);
  });

  it('gives each tradition in a run its own mark', () => {
    const marks = gather([found('hd:type:manifestor'), t(' '), found('jy:moon:house:9')], rowOf).filter(
      (n) => n.kind === 'mark',
    );
    expect(marks.map((m) => m.kind === 'mark' && m.tradition)).toEqual(['hd', 'jy']);
  });

  it("keeps a tag that isn't in the chart, and one yuhd can't read, in marks of their own", () => {
    // #given a found tag, one not in the chart and one that is no ID, side by side
    const nodes = [found('hd:type:manifestor'), t(' '), missing('hd:type:generator'), t(' '), unreadable('??')];
    // #when they are gathered
    const marks = gather(nodes, rowOf).flatMap((n) => (n.kind === 'mark' ? [[n.status, n.tradition]] : []));
    // #then each stands alone, and the unreadable one belongs to no tradition
    expect(marks).toEqual([
      ['found', 'hd'],
      ['not-in-chart', 'hd'],
      ['malformed', null],
    ]);
  });

  it('ends a run at any word between tags', () => {
    const nodes = [found('jy:moon:house:9'), t(' and '), found('jy:jupiter:dignity:exalted')];
    expect(gather(nodes, rowOf).map((n) => n.kind)).toEqual(['mark', 'text', 'mark']);
  });

  it('gathers inside bold and italics too', () => {
    const [strong] = gather(
      [{ kind: 'strong', children: [t('Bold '), found('jy:moon:house:9'), t(' '), found('jy:moon:sign:taurus')] }],
      rowOf,
    );
    expect(strong?.kind === 'strong' && strong.children.map((n) => n.kind)).toEqual(['text', 'mark']);
  });
});

describe('markName', () => {
  const facts = new Map<string, readonly PromptFact[]>([
    [
      'jy:moon:house:9',
      [
        {
          line: 1,
          section: 'Jyotish: the birth chart (D1)',
          fact: 'Moon: Taurus 27° (house 9 · exalted)',
          detail: null,
        },
      ],
    ],
    [
      'jy:jupiter:dignity:exalted',
      [{ line: 2, section: 'Jyotish: the birth chart (D1)', fact: 'Jupiter: Cancer 18° (exalted)', detail: null }],
    ],
  ]);

  it('names a mark for its tradition and the facts it rests on', () => {
    const [mark] = gather([found('jy:moon:house:9'), t(' '), found('jy:jupiter:dignity:exalted')], rowOf);
    expect(mark?.kind === 'mark' && markName(mark, facts)).toBe(
      'Jyotish: Moon: Taurus 27° (house 9 · exalted); Jupiter: Cancer 18° (exalted)',
    );
  });

  it('names a tag not in the chart, and one yuhd cannot read, as such', () => {
    const marks = gather([missing('hd:type:generator'), t(' '), unreadable('??')], rowOf).filter(
      (n) => n.kind === 'mark',
    );
    expect(marks.map((m) => m.kind === 'mark' && markName(m, facts))).toEqual([
      'A tag not in your chart: ⟦hd:type:generator⟧',
      "A tag yuhd can't read: ⟦??⟧",
    ]);
  });
});
