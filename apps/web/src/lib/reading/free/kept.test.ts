import { describe, expect, it } from 'vitest';
import { asked, type FreeKept, freeKeptFor, freeLeft, keepFree, keptFrom, usedUp, without } from './kept.ts';

const CHART = {
  envelope: {},
  timing: {},
  request: { ticks: [], voice: 'gentle', question: '', child: false },
} as never;
const entry = (reading: string, expires = '2026-12-31T10:30:00.000Z'): FreeKept => ({
  reading,
  profile: 'p',
  token: `token-${reading}`,
  provider: 'anthropic',
  model: 'claude-opus-5-5',
  expires,
  questions: 3,
  used: 0,
  chart: CHART,
});
const NOW = new Date('2026-12-24T10:30:00Z');

describe('what this device keeps of a free reading for its questions (free-reading spec §2 step 5)', () => {
  it('keeps a reading’s token and chart, in place of any it kept for the same reading', () => {
    const list = keepFree([entry('a'), entry('b')], { ...entry('a'), token: 'newer' }, NOW);
    expect(list.map((e) => [e.reading, e.token])).toEqual([
      ['b', 'token-b'],
      ['a', 'newer'],
    ]);
  });

  it('lets go of what it kept for readings past their 7 days', () => {
    const list = keepFree([entry('old', '2026-12-20T00:00:00.000Z')], entry('a'), NOW);
    expect(list.map((e) => e.reading)).toEqual(['a']);
  });

  it('gives a reading’s entry while its questions are open, and none after', () => {
    const list = [entry('a')];
    expect([freeKeptFor(list, 'a', NOW)?.token, freeKeptFor(list, 'a', new Date('2027-01-01T00:00:00Z'))]).toEqual([
      'token-a',
      null,
    ]);
  });

  it('reads back only entries of the right shape, and none past their 7 days', () => {
    const stored: unknown = [entry('a'), { reading: 'b' }, 'nonsense', entry('c', '2026-12-01T00:00:00.000Z')];
    expect([keptFrom(stored, NOW).map((e) => e.reading), keptFrom(undefined, NOW)]).toEqual([['a'], []]);
  });

  it('counts a question once its answer began, as the Worker does, and empties the count when it says no more', () => {
    const list = [entry('a')];
    const once = asked(list, 'a');
    expect([
      freeLeft(list[0] as FreeKept),
      freeLeft(once[0] as FreeKept),
      freeLeft(usedUp(list, 'a')[0] as FreeKept),
    ]).toEqual([3, 2, 0]);
  });

  it('lets go of a reading’s entry when the reading is deleted', () => {
    expect(without([entry('a'), entry('b')], 'a').map((e) => e.reading)).toEqual(['b']);
  });
});
