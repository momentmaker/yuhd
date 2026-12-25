import { readFileSync } from 'node:fs';
import type { TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { EXACT, WINDOW } from '../chart/testing.ts';
import { readingIds } from './citations.ts';
import exactTimingJson from './fixtures/exact-timing-1y.json';
import windowTimingJson from './fixtures/window-timing-1y.json';
import {
  isOfTheEarth,
  isTradition,
  labelOf,
  onGlobe,
  placeNow,
  promptFacts,
  readingFacts,
  traditionOf,
  whatThisIs,
} from './notes.ts';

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

describe('labelOf', () => {
  it.each([
    ['jy:dasha:jupiter:ketu', "Antar dasha: Ketu, in Jupiter's maha dasha"],
    ['jy:dasha:jupiter:rahu:ketu', 'Pratyantar dasha: Ketu, in Jupiter and Rahu'],
    ['jy:transit:jupiter:aries', "Jupiter's transit of Aries"],
    ['hd:gate:1.4', 'Gate 1, line 4'],
    ['jy:moon:nakshatra:mrigashira', 'Moon in Mrigashira'],
    ['jy:lagna:nakshatra:uttara-phalguni', 'Ascendant in Uttara Phalguni'],
    ['sky:saturn-return:3', 'Saturn return 3'],
  ])('names %s, which no prompt line names, in words', (id, label) => {
    expect(labelOf(id)).toBe(label);
  });

  it('names nothing it would have to guess at', () => {
    expect([labelOf('jy:dasha:pluto:ketu'), labelOf('hd:gate:x.4'), labelOf('bz:pillar:day')]).toEqual([
      null,
      null,
      null,
    ]);
  });
});

describe('readingFacts', () => {
  it('names a cited placement no prompt line names from its ID, on a line of its own', () => {
    // #given a reading citing an antar dasha neither prompt prints
    const facts = readingFacts(null, '- Moon: Taurus 27° ⟦jy:moon:house:9⟧', [
      'jy:dasha:jupiter:ketu',
      'jy:moon:house:9',
    ]);
    // #then it is named in words, apart from the Moon's line
    expect([facts.get('jy:dasha:jupiter:ketu')?.[0]?.fact, facts.get('jy:moon:house:9')?.[0]?.fact]).toEqual([
      "Antar dasha: Ketu, in Jupiter's maha dasha",
      'Moon: Taurus 27°',
    ]);
  });

  it("numbers today's chart lines apart from the reading's own, so a row of one is never taken for the other", () => {
    // #given a reading's prompt and today's, each with one fact on its first line
    const own = '- Type: Manifestor ⟦hd:type:manifestor⟧';
    const chart = '- Moon: Taurus 27° ⟦jy:moon:house:9⟧\n- Type: Generator ⟦hd:type:manifestor⟧';
    // #when the reading's facts are gathered
    const facts = readingFacts(own, chart);
    // #then the two first lines are told apart, and the reading's own prompt names a tag both carry
    expect([
      facts.get('hd:type:manifestor')?.[0]?.line === facts.get('jy:moon:house:9')?.[0]?.line,
      facts.get('hd:type:manifestor')?.[0]?.fact,
    ]).toEqual([false, 'Type: Manifestor']);
  });

  it("reads a reading pasted with no prompt from today's chart", () => {
    expect(readingFacts(null, '- Moon: Taurus 27° ⟦jy:moon:house:9⟧').get('jy:moon:house:9')?.[0]?.fact).toBe(
      'Moon: Taurus 27°',
    );
  });
});

describe('isTradition', () => {
  it("tells a tradition's short name from any other word", () => {
    expect(['hd', 'jy', 'bz', 'sky', 'none', ''].map(isTradition)).toEqual([true, true, true, true, false, false]);
  });
});

describe('the facts of where a birth sky belongs', () => {
  const HERE = new Set(['sky:strong:mercury', 'jy:rising-at:one:aries']);

  it('says in a plain line what each kind is', () => {
    expect(whatThisIs('sky:strong:mercury')).toMatch(/strongest/);
    expect(whatThisIs('sky:near:one:mercury')).toMatch(/200 km/);
    expect(whatThisIs('sky:overhead:mars')).toMatch(/straight above/);
    expect(whatThisIs('jy:rising-at:one:aries')).toMatch(/eastern horizon/);
    expect(whatThisIs('bz:direction:east')).toMatch(/direction/);
    expect(whatThisIs('sky:saturn-return:1')).toMatch(/Turning points/);
  });

  it('stands on the globe as a line or a place, and nowhere on it when it is neither', () => {
    expect([
      onGlobe('sky:strong:mercury'),
      onGlobe('sky:overhead:moon'),
      onGlobe('sky:near:one:venus'),
      onGlobe('jy:rising-at:home:sagittarius'),
    ]).toEqual([
      { kind: 'line', body: 'mercury' },
      { kind: 'line', body: 'moon' },
      { kind: 'line', body: 'venus' },
      { kind: 'place', slot: 'home' },
    ]);
    expect(['bz:direction:center', 'sky:saturn-return:1', 'jy:mercury:sign:sagittarius'].map(onGlobe)).toEqual([
      null,
      null,
      null,
    ]);
    expect(['bz:direction:center', 'sky:strong:mercury'].every(isOfTheEarth)).toBe(true);
    expect(['bz:favorable:earth', 'jy:mercury:sign:sagittarius'].some(isOfTheEarth)).toBe(false);
  });

  it('is here while the chart still gives it, and reads differently, not past, once the birth is changed', () => {
    expect(placeNow('sky:strong:mercury', HERE, new Set())).toBe('here');
    expect(placeNow('sky:near:one:mercury', HERE, new Set())).toBe('changed');
    expect(placeNow('jy:rising-at:one:virgo', HERE, new Set())).toBe('changed');
    expect(placeNow('sky:saturn-return:1', HERE, new Set())).toBe('past');
  });

  it('is read from the prompt line that states it', () => {
    const facts = promptFacts(snapshot('belong'));
    expect(facts.get('sky:strong:mercury')?.[0]).toMatchObject({
      section: 'The birth sky over the Earth',
      fact: expect.stringMatching(/^Mercury rising, for words/),
      detail: expect.stringMatching(/^Close to Los Angeles/),
    });
    expect(facts.get('jy:rising-at:one:aries')?.[0]?.fact).toBe('Lisbon, a place they wonder about: Aries rising');
  });
});
