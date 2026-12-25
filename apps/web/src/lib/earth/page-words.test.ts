import { describe, expect, it } from 'vitest';
import {
  chanceWords,
  globeCaption,
  globeWords,
  lineCitiesWords,
  lineTag,
  placeWords,
  skyWords,
  standingCaption,
  stayWords,
} from './page-words.ts';
import { CHICAGO, EARTH, LOS_ANGELES, tokyoBelonging } from './testing.ts';

const AT = new Date('1990-12-30T13:49:32Z');
const exact = tokyoBelonging();
const range = tokyoBelonging({ report: EARTH.range });
const day = tokyoBelonging({ report: EARTH.day });
const lineOf = (belonging: typeof exact, body: string) => {
  const line = belonging.lines.find((l) => l.body === body);
  if (!line) throw new Error(`no ${body}`);
  return line;
};
const placeOf = (belonging: typeof exact, slot: string) => {
  const place = belonging.places.find((p) => p.slot === slot);
  if (!place) throw new Error(`no ${slot}`);
  return place;
};

describe('the captions', () => {
  it('say the clock at the birthplace, and how sure it is', () => {
    const born = { name: 'Tokyo', timeZone: 'Asia/Tokyo' };
    expect(globeCaption(exact, AT, born)).toBe('the earth as you were born, 10:49\u00a0PM in Tokyo');
    expect(globeCaption(range, AT, born)).toBe('the earth as you were born, about 10:49\u00a0PM in Tokyo');
    expect(globeCaption(day, AT, born)).toBe('the earth on the day you were born, its hour not certain');
  });

  it('say the clock where the visitor stands, at the same moment', () => {
    expect(standingCaption(exact, AT, { name: 'Lisbon', timeZone: 'Europe/Lisbon' })).toBe(
      'Lisbon, 1:49\u00a0PM, the moment you were born',
    );
  });
});

describe('globeWords', () => {
  it('say what the seven lines are, then what a chosen one is for', () => {
    expect(globeWords(exact, null)).toBe(
      'Seven lines: where each planet stood at its strongest as you were born. Choose one, or turn the Earth.',
    );
    expect(globeWords(exact, 'mercury')).toMatch(
      /^Mercury was rising everywhere on this line, where Jyotish counts it strongest: for words, study, trade\./,
    );
    expect(globeWords(exact, 'sun')).toMatch(/^The Sun was at its highest everywhere on this line/);
  });

  it('say what the stitched thread is, once there is a life to draw', () => {
    const lived = { stays: [{ ...CHICAGO, from: 2004, to: 2012 }], felt: null };
    const places = { home: null, wonder: [], lived };
    const thread = 'The stitched thread is yours: the cities of your life, in order.';
    expect(globeWords(tokyoBelonging({ places }), null)).toBe(
      `Seven lines: where each planet stood at its strongest as you were born. ${thread} Choose a line, or turn the Earth.`,
    );
    expect(globeWords(tokyoBelonging({ report: EARTH.range, places }), null)).toContain(thread);
  });

  it('name the large city a body stood straight above, only when there was one', () => {
    for (const line of exact.lines) {
      const words = globeWords(exact, line.body);
      expect(words.includes('straight above')).toBe(line.above !== null);
      if (line.above) expect(words).toContain(line.above.name);
    }
  });

  it('say how wide a band is for a time known within 15 minutes, and claim no line for one known less', () => {
    expect(globeWords(range, null)).toContain('up to 420\u00a0km each way');
    expect(globeWords(range, 'mercury')).toMatch(/^Mercury was rising somewhere in this band/);
    expect(globeWords(day, null)).toMatch(/there are no lines/);
  });
});

describe('the list', () => {
  it('names a line’s cities, or how far the nearest is', () => {
    for (const line of exact.lines) {
      const words = lineCitiesWords(line, exact);
      if (line.cities.length > 0) expect(words).toContain(line.cities[0]?.name);
      else
        expect(words).toBe(
          `Far from large cities. The nearest is ${line.nearest?.name}, ${Math.round((line.nearest?.km ?? 0) / 10) * 10}\u00a0km away.`.replace(
            /(\d)(\d{3})\u00a0/,
            '$1,$2\u00a0',
          ),
        );
    }
    const banded = range.lines.find((line) => line.cities.length === 0);
    expect(banded && lineCitiesWords(banded, range)).toBe('No large city is close through the whole of its band.');
  });

  it('marks the ruling planet and the current chapter', () => {
    expect(lineTag(lineOf(exact, 'mercury'))).toBe('your ruling planet');
    expect(exact.lines.filter((line) => line.chapterUntil).map(lineTag)).toEqual([
      expect.stringMatching(/^your chapter until \d{4}$/),
    ]);
    const until = (earliestUtc: string, latestUtc: string) => ({ earliestUtc, latestUtc });
    const mercury = lineOf(exact, 'mercury');
    expect(lineTag({ ...mercury, chapterUntil: until('2046-05-01T00:00:00Z', '2046-05-01T00:00:00Z') })).toBe(
      'your ruling planet, and your chapter until 2046',
    );
    expect(
      lineTag({ ...mercury, ruler: false, chapterUntil: until('2028-11-01T00:00:00Z', '2029-02-01T00:00:00Z') }),
    ).toBe('your chapter until 2028 or 2029');
    expect(lineTag(lineOf(exact, 'venus'))).toBeNull();
  });

  it('says of each place what holds there, and no more', () => {
    expect(placeWords(placeOf(exact, 'born'), exact)).toMatch(
      /^where you were born\. Virgo rising\. No strong line is close: .+ is nearest, [\d,]+\u00a0km away\.$/,
    );
    expect(placeWords(placeOf(day, 'home'), day)).toBe('where you live. Its rising sign depends on the birth time.');
    const near = { ...placeOf(exact, 'one'), close: ['venus' as const, 'sun' as const], agrees: true };
    expect(placeWords(near, { ...exact, direction: { element: 'wood', toward: 'east' } })).toBe(
      'a place you wonder about. Aries rising. Close to the strong lines of Venus and the Sun. It also lies east of your birthplace, your BaZi direction: two traditions point the same way.',
    );
  });
});

describe('places lived in', () => {
  const dhaka = { name: 'Dhaka', label: 'Dhaka, Dhaka Division, Bangladesh', lat: 23.71, lon: 90.41 };
  const stayIn = (place: typeof dhaka, from: number, to: number, report = EARTH.exact) => {
    const lived = { stays: [{ ...place, from, to }], felt: null };
    const stay = tokyoBelonging({ report, places: { home: null, wonder: [], lived } }).lived?.stays[0];
    if (!stay) throw new Error('no stay');
    return stayWords(stay);
  };

  it('say the years, the chapter and the line that was its planet’s', () => {
    expect(stayIn(dhaka, 2015, 2019)).toMatch(
      /^2015 to 2019, in your Jupiter chapter, and Jupiter’s line runs \d+\u00a0km away\.$/,
    );
    expect(stayIn(LOS_ANGELES, 2010, 2018)).toMatch(
      /^2010 to 2018, across your Rahu and Jupiter chapters\. Mercury’s line runs \d+\u00a0km away\.$/,
    );
  });

  it('say so when no line is close, and why Rahu’s and Ketu’s chapters have none', () => {
    expect(stayIn(CHICAGO, 2004, 2012)).toBe(
      '2004 to 2012, in your Rahu chapter. No strong line is close. Rahu has no line of its own.',
    );
    expect(stayIn(CHICAGO, 2013, 2013)).toBe('2013. No strong line is close.');
  });

  it('give no distance for a birth time known within a range', () => {
    expect(stayIn(dhaka, 2015, 2019, EARTH.range)).not.toContain('km');
  });

  it('give chance its due, for as many places as were named', () => {
    expect(chanceWords(1)).toContain('about 8 in 100');
    expect(chanceWords(5)).toContain('about 28 in 100');
    expect(chanceWords(5)).toContain('about 6');
  });
});

describe('skyWords', () => {
  it('say what stood over a place and which sign was rising', () => {
    expect(skyWords(placeOf(exact, 'one'), exact)).toMatch(
      /^.+ stood over Lisbon\. .+ (was|were) below the horizon\. In Jyotish, Aries was rising\.$/,
    );
  });

  it('leave out a sign the birth time could change', () => {
    expect(skyWords({ ...placeOf(exact, 'one'), rising: null }, exact)).not.toContain('Jyotish');
  });
});
