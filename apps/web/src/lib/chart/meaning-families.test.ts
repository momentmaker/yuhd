// apps/web/src/lib/chart/meaning-families.test.ts
import { describe, expect, it } from 'vitest';
import { FAMILIES, familyNamed, ruleProblems } from './meaning-families.ts';

describe('the families of meanings (3c spec §2)', () => {
  it('holds 537 keys in 24 families: Human Design 151, Jyotish 267, BaZi 119', () => {
    const count = (t: string) => FAMILIES.filter((f) => f.tradition === t).reduce((n, f) => n + f.keys.length, 0);
    expect([FAMILIES.length, count('hd'), count('jy'), count('bz')]).toEqual([24, 151, 267, 119]);
  });

  it('names each family’s keys as the chart spells them, and labels them plainly', () => {
    const label = (family: string, key: string) => familyNamed(family)?.label(key);
    expect([
      familyNamed('hd-channels')?.keys.includes('hd:channel:34-57'),
      familyNamed('bz-pillars')?.keys.includes('bz:pillar:jia-zi'),
      familyNamed('bz-pillars')?.keys.includes('bz:pillar:jia-chou'),
      familyNamed('bz-clashes')?.keys,
      label('jy-grahas-in-signs', 'jy:mars:sign:aries'),
      label('hd-gates', 'hd:gate:34'),
    ]).toEqual([
      true,
      true,
      false,
      [
        'bz:clash:year-month',
        'bz:clash:year-day',
        'bz:clash:year-hour',
        'bz:clash:month-day',
        'bz:clash:month-hour',
        'bz:clash:day-hour',
      ],
      'Mars in Aries',
      'Gate 34',
    ]);
  });
});

describe('the rules a meaning is held to (3c spec §4)', () => {
  const ok =
    'Human Design says a Projector sees others clearly and guides well when asked. The gift is insight that lands because it was invited; the caution is bitterness when advice goes unwanted. Its strategy is to wait for recognition before stepping in, so that the guidance offered finds open ears and real use.';

  it('passes a meaning that keeps them', () => {
    expect(ruleProblems('hd', ok)).toEqual([]);
  });

  it('names each rule a meaning breaks: its length, a word to the reader, its tradition unnamed, a topic readings never cover', () => {
    expect([
      ruleProblems('hd', 'Too short to say anything.'),
      ruleProblems('hd', `${ok} It suits you.`),
      ruleProblems('jy', ok),
      ruleProblems('hd', ok.replace('real use', 'a long lifespan')),
    ]).toEqual([
      ['5 words: 35 to 80', 'doesn’t name Human Design'],
      ['speaks to the reader: you'],
      ['doesn’t name Jyotish'],
      ['a topic readings never cover: lifespan'],
    ]);
  });

  it('counts health, sickness and death among the topics readings never cover, however they are worded', () => {
    // #given a sound meaning with each wording put in, #then each is named as the topic it touches
    expect(
      ['good health', 'healthy habits', 'falls sick', 'sickness', 'the dead', 'died young', 'a fatal turn'].map(
        (words) => ruleProblems('hd', ok.replace('real use', words)),
      ),
    ).toEqual(
      ['health', 'healthy', 'sick', 'sickness', 'dead', 'died', 'fatal'].map((word) => [
        `a topic readings never cover: ${word}`,
      ]),
    );
  });
});
