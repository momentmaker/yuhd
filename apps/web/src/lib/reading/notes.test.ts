import { readFileSync } from 'node:fs';
import type { TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { EXACT, WINDOW } from '../chart/testing.ts';
import { readingIds } from './citations.ts';
import exactTimingJson from './fixtures/exact-timing-1y.json';
import windowTimingJson from './fixtures/window-timing-1y.json';
import { placeNow, promptFacts, traditionOf, whatThisIs } from './notes.ts';

const snapshot = (name: string): string => readFileSync(new URL(`./__prompts__/${name}.md`, import.meta.url), 'utf8');
const EXACT_PROMPT = snapshot('exact');

describe('promptFacts', () => {
  it("reads a tag's line as the prompt gave it: its section, the fact before the tags and the note after them", () => {
    // #given the prompt for the Tokyo test chart
    // #when its facts are read
    const facts = promptFacts(EXACT_PROMPT);
    // #then the type's line keeps its strategy as the fact and its time note as the detail
    expect(facts.get('hd:type:manifestor')).toEqual([
      {
        line: expect.any(Number),
        section: 'Human Design',
        fact: 'Type: Manifestor (Strategy: to inform before acting)',
        detail: expect.stringMatching(/^Holds if the birth time is right within/),
      },
    ]);
  });

  it('names one line for every tag it carries, so tags on one line are one row of the chart', () => {
    const facts = promptFacts(EXACT_PROMPT);
    const [house] = facts.get('jy:moon:house:9') ?? [];
    const [dignity] = facts.get('jy:moon:dignity:exalted') ?? [];
    expect([house?.section, house?.fact.startsWith('Moon: Taurus 27°'), house?.line]).toEqual([
      'Jyotish: the birth chart (D1)',
      true,
      dignity?.line,
    ]);
  });

  it('keeps every line a tag appears on, such as a transit now and its next ingress', () => {
    const lines = (promptFacts(EXACT_PROMPT).get('jy:transit:jupiter:leo') ?? []).map((f) => f.section);
    expect(lines).toEqual(['Now, as of December 18, 2026', 'The next 12 months']);
  });

  it('reads only fact lines: a tag in the prose about citations names no fact', () => {
    const prompt =
      '## Citations\n\nFor example ⟦hd:type:generator⟧.\n\n## The charts\n\n### BaZi\n\n- Day master: 庚 gēng ⟦bz:day-master:geng⟧';
    expect([...promptFacts(prompt).keys()]).toEqual(['bz:day-master:geng']);
  });
});

describe('traditionOf', () => {
  it("names each tag's tradition by its prefix, and the sky's for anything else", () => {
    expect(
      ['hd:type:manifestor', 'jy:moon:house:9', 'bz:luck:yi-you', 'sky:saturn-return:1', 'xx:y'].map(traditionOf),
    ).toEqual(['hd', 'jy', 'bz', 'sky', 'sky']);
  });
});

describe('whatThisIs', () => {
  it.each([
    ['exact', EXACT, exactTimingJson],
    ['window', WINDOW, windowTimingJson],
  ])('has a line for every ID the %s chart and its year can be cited by', (_name, envelope, timing) => {
    // #given every ID a reading of the chart may cite
    const ids = readingIds(envelope, timing as unknown as TimingReport);
    // #when each is looked up
    // #then none is without a "what this is" line
    expect(ids.filter((id) => whatThisIs(id) === null)).toEqual([]);
  });

  it('says what a contact, a house lord, a transit, a hidden stem and a dasha are', () => {
    expect(
      [
        'jy:contact:saturn:moon',
        'jy:house:10:lord:mercury',
        'jy:transit:saturn:aries',
        'bz:hidden:year:ding',
        'jy:dasha:jupiter:mars',
      ].map((id) => whatThisIs(id)?.split(' ').slice(0, 3).join(' ')),
    ).toEqual(['A contact is', 'Each house is', 'A transit is', 'Each earthly branch', 'Each maha dasha']);
  });

  it('has no line for an ID yuhd never writes', () => {
    expect(whatThisIs('hd:mood:sunny')).toBeNull();
  });
});

describe('placeNow', () => {
  const here = new Set(['jy:moon:house:9', 'jy:transit:saturn:pisces', 'jy:house:1:lord:mercury']);
  const lit = new Set(['jy:moon:house:9']);

  it('links a placement the chart page can light, and says when the chart now reads one differently', () => {
    expect([placeNow('jy:moon:house:9', here, lit), placeNow('jy:moon:house:10', here, lit)]).toEqual([
      'link',
      'changed',
    ]);
  });

  it('offers no link for a placement the chart still has but draws no row for, and no warning either', () => {
    expect([placeNow('jy:house:1:lord:mercury', here, lit), placeNow('jy:transit:saturn:pisces', here, lit)]).toEqual([
      'here',
      'here',
    ]);
  });

  it('calls a moment of the sky that has passed past, not changed', () => {
    expect(
      [
        'jy:transit:jupiter:cancer',
        'jy:contact:saturn:moon',
        'bz:annual:2026:bing-wu',
        'sky:saturn-return:1',
        'jy:dasha:jupiter:mars',
      ].map((id) => placeNow(id, here, lit)),
    ).toEqual(['past', 'past', 'past', 'past', 'past']);
  });

  it('calls a maha dasha or a luck pillar the chart no longer has changed: they belong to the chart, not the year', () => {
    expect([placeNow('jy:dasha:venus', here, lit), placeNow('bz:luck:jia-shen', here, lit)]).toEqual([
      'changed',
      'changed',
    ]);
  });
});
