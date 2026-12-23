import { describe, expect, it } from 'vitest';
import { addressedAsYou, draftChecks, namesHim, yearsAfter } from './checks.ts';

describe('addressedAsYou', () => {
  it('finds the sentences that speak to the reader', () => {
    // #given a reading that slips from "he" into "you"
    const text =
      '# A title\n\n## The core\n\nHe was steady as water ⟦bz:day-master:ren⟧. Your Moon is in Taurus ⟦jy:moon:sign:taurus⟧.';
    // #then the slip is found, and the sentence about him is not
    expect(addressedAsYou(text)).toEqual(['Your Moon is in Taurus ⟦jy:moon:sign:taurus⟧.']);
  });

  it('lets a quotation speak to someone', () => {
    const text = '## The core\n\nHe told his students, “You must go within,” and meant it ⟦hd:authority:splenic⟧.';
    expect(addressedAsYou(text)).toEqual([]);
  });

  it('ignores a heading', () => {
    expect(addressedAsYou('# What you would have seen\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.')).toEqual([]);
  });
});

describe('yearsAfter', () => {
  it('finds the years after the death that the words name', () => {
    expect(yearsAfter('His luck turned in 1890, and again in 1900 and 2027.', '1895-09-26')).toEqual([1900, 2027]);
  });

  it('reads no year inside a tag', () => {
    expect(yearsAfter('The year turned ⟦bz:annual:2026:bing-wu⟧.', '1895-09-26')).toEqual([]);
  });

  it('counts the year of the death itself as his', () => {
    expect(yearsAfter('In 1895 he grew quiet.', '1895-09-26')).toEqual([]);
  });
});

describe('namesHim', () => {
  it('finds a sentence that names him, though the prompt never did', () => {
    // #given a draft that has recognized whose chart it is
    const text =
      '## The core\n\nLike Yogananda, he was drawn west ⟦jy:rahu:sign:virgo⟧. He was steady ⟦hd:type:manifestor⟧.';
    // #then the sentence naming him is found
    expect(namesHim(text, 'Paramahansa Yogananda')).toEqual([
      'Like Yogananda, he was drawn west ⟦jy:rahu:sign:virgo⟧.',
    ]);
  });

  it('reads the Lahiri ayanamsa as the zodiac it is, not as his name', () => {
    const text = '## The core\n\nIn the Lahiri ayanamsa his Sun stood in Virgo ⟦jy:sun:sign:virgo⟧.';
    expect(namesHim(text, 'Lahiri Mahasaya')).toEqual([]);
  });
});

describe('draftChecks', () => {
  it('gathers the words, the marks and every flag a maintainer reads before keeping a draft', () => {
    // #given a short draft with one mark in the chart, one not, and a slip into "you"
    const text =
      '# Title\n\n## The core\n\nHe was steady ⟦hd:type:manifestor⟧. You were born in 2030 ⟦hd:type:generator⟧.';
    // #when it is checked against the facts he may cite
    const checks = draftChecks(text, new Set(['hd:type:manifestor']), {
      died: '1952-03-07',
      name: 'Paramahansa Yogananda',
    });
    // #then the counts and flags say so
    expect(checks).toMatchObject({
      marks: { found: 1, total: 2, notInChart: 1 },
      addressed: ['You were born in 2030 ⟦hd:type:generator⟧.'],
      lateYears: [2030],
    });
  });
});
