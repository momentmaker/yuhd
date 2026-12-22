import { describe, expect, it, vi } from 'vitest';
import { ageOn, isChild, localDate, MAX_TICKS, type ReadingRequest, requestProblem, ticksFor, VOICES } from './menu.ts';

const request = (over: Partial<ReadingRequest> = {}): ReadingRequest => ({
  ticks: [],
  voice: 'gentle',
  question: '',
  child: false,
  ...over,
});

describe('the menu', () => {
  it("offers the overview's 13 v1 ticks, in its order, without Where you belong", () => {
    expect(ticksFor(false).map((tick) => tick.label)).toEqual([
      'Your gifts',
      'The shadow',
      'The masks',
      'Lineage',
      'How you love',
      'Calling',
      'Money and flow',
      'Energy and rest',
      'How you decide',
      'This chapter',
      'The year ahead',
      'Turning points',
      'Purpose',
    ]);
  });

  it('in child mode, asks about them and puts learning, needs and rest in place of love, money and energy', () => {
    const child = ticksFor(true);
    expect(child.map((tick) => tick.id)).toEqual([
      'gifts',
      'shadow',
      'masks',
      'lineage',
      'learn',
      'calling',
      'need',
      'rest',
      'decide',
      'chapter',
      'year',
      'turning',
      'purpose',
    ]);
    expect(child.find((tick) => tick.id === 'need')?.label).toBe('What they need from you');
    for (const tick of child) expect(tick.question).toMatch(/\b(they|them|their)\b/);
  });

  it('has three voices, gentle first', () => {
    expect(Object.keys(VOICES)).toEqual(['gentle', 'straight', 'poetic']);
  });
});

describe('ageOn', () => {
  it('counts whole years, and the birthday from its own day', () => {
    expect(ageOn('2010-06-15', '2026-06-14')).toBe(15);
    expect(ageOn('2010-06-15', '2026-06-15')).toBe(16);
  });

  it('counts a February 29 birthday from March 1 in a common year', () => {
    expect(ageOn('2008-02-29', '2025-02-28')).toBe(16);
    expect(ageOn('2008-02-29', '2025-03-01')).toBe(17);
  });

  it('is child mode under 16, and not from the 16th birthday', () => {
    expect(isChild('2010-12-21', '2026-12-20')).toBe(true);
    expect(isChild('2010-12-21', '2026-12-21')).toBe(false);
  });
});

describe('localDate', () => {
  it('is the date in the given zone', () => {
    const moment = new Date('2026-12-21T23:30:00Z');
    expect(localDate(moment, 'UTC')).toBe('2026-12-21');
    expect(localDate(moment, 'Asia/Tokyo')).toBe('2026-12-22');
  });

  it("is YYYY-MM-DD even where a runtime writes en-CA's dates month first, as an ICU update once did", () => {
    // #given a runtime whose formatted en-CA date reads 12/21/2026
    // format is a getter that hands back a bound function, so the getter is what a runtime's format replaces.
    const proto: { format: unknown } = Intl.DateTimeFormat.prototype;
    const format = vi.spyOn(proto, 'format', 'get').mockReturnValue(() => '12/21/2026');
    // #when the local date is taken
    const date = localDate(new Date('2026-12-21T12:00:00Z'), 'UTC');
    format.mockRestore();
    // #then it is still year, month, day
    expect(date).toBe('2026-12-21');
  });
});

describe('requestProblem', () => {
  it('takes the core alone, or up to three ticks', () => {
    expect(requestProblem(request())).toBeNull();
    expect(requestProblem(request({ ticks: ['gifts', 'chapter', 'year'] }))).toBeNull();
  });

  it(`refuses more than ${MAX_TICKS} ticks, or one twice`, () => {
    expect(requestProblem(request({ ticks: ['gifts', 'chapter', 'year', 'purpose'] }))).toBe('Choose at most 3.');
    expect(requestProblem(request({ ticks: ['gifts', 'gifts'] }))).toBe('Each one can be chosen once.');
  });

  it("refuses a tick from the other mode's menu", () => {
    expect(requestProblem(request({ ticks: ['love'], child: true }))).toBe("That choice isn't on this menu.");
    expect(requestProblem(request({ ticks: ['learn'] }))).toBe("That choice isn't on this menu.");
  });

  it('refuses a question over 500 characters, counted without the spaces around it', () => {
    expect(requestProblem(request({ question: `  ${'a'.repeat(500)}  ` }))).toBeNull();
    expect(requestProblem(request({ question: 'a'.repeat(501) }))).toBe(
      'Keep your question to 500 characters or fewer.',
    );
  });
});
