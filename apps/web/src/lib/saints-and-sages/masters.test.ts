import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { indexPlaces } from '../places/places.ts';
import { birthOf, type Master, parseChart, parseMaster, pronounWords, rememberedOf, sharedPronoun } from './masters.ts';

const places = indexPlaces(JSON.parse(readFileSync(new URL('../../data/places.json', import.meta.url), 'utf8')));
const NOW = Date.parse('2026-12-23T12:00:00Z');

/** A master as a data file holds him, for tests; pass what the test is about. */
function raw(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    slug: 'lahiri-mahasaya',
    name: 'Lahiri Mahasaya',
    aliases: ['Shyama Charan'],
    pronoun: 'he',
    sex: 'male',
    born: {
      date: '1828-09-30',
      time: { kind: 'rough', time: '09:00', widthMinutes: 60 },
      timeWords: 'about 9 in the morning',
      place: {
        query: 'Krishnanagar',
        state: 'West Bengal',
        name: 'Ghurni, now Krishnanagar',
        note: 'Born in Ghurni, now part of Krishnanagar.',
      },
      grade: 'reported',
      note: 'His own letter of 7 May 1891 gives "May 1826".',
    },
    died: { date: '1895-09-26', place: 'Benares' },
    episode: {
      title: 'My Name Should Not Be There',
      youtubeId: 'U73rphSiGJc',
      url: 'https://walktalkmeditate.com/saints-and-sages/lahiri-mahasaya',
    },
    reading: null,
    ...over,
  };
}
const born = (over: Record<string, unknown>): Record<string, unknown> => ({
  born: { ...(raw()['born'] as Record<string, unknown>), ...over },
});

describe('parseMaster', () => {
  it('reads a master as his data file holds him', () => {
    // #when a well-formed file is read
    const master = parseMaster(raw(), 'lahiri-mahasaya');
    // #then it keeps every field
    expect(master).toEqual(raw());
  });

  it('reads a kept reading’s model, date and prompt version', () => {
    const reading = { model: 'claude-opus-5-5', written: '2026-12-24', promptVersion: 1 };
    expect(parseMaster(raw({ reading }), 'lahiri-mahasaya').reading).toEqual(reading);
  });

  it('names the file and the field that is missing', () => {
    // #given a file whose birth date is missing
    const { date: _, ...rest } = raw()['born'] as Record<string, unknown>;
    // #then reading it fails, saying where
    expect(() => parseMaster(raw({ born: rest }), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: born.date is missing',
    );
  });

  it('refuses a file whose slug is not its name', () => {
    expect(() => parseMaster(raw(), 'yogananda')).toThrow(
      'yogananda.json: slug is "lahiri-mahasaya", but the file is named yogananda',
    );
  });

  it('refuses a date that is not a day of the calendar', () => {
    expect(() => parseMaster(raw(born({ date: '1828-02-30' })), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: born.date is not a YYYY-MM-DD date: 1828-02-30',
    );
  });

  it('refuses a month or a day that is not one, naming the field', () => {
    expect(() => parseMaster(raw(born({ date: '1855-13-10' })), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: born.date is not a YYYY-MM-DD date: 1855-13-10',
    );
    expect(() => parseMaster(raw({ died: { date: '1895-09-32', place: 'Benares' } }), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: died.date is not a YYYY-MM-DD date: 1895-09-32',
    );
  });

  it('refuses other names that are not a list of names', () => {
    expect(() => parseMaster(raw({ aliases: 'Shyama Charan' }), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: aliases is not a list of names',
    );
  });

  it('names the file when the birthplace has no name for the page to give', () => {
    const place = { query: 'Krishnanagar', state: 'West Bengal', note: null };
    expect(() => parseMaster(raw(born({ place })), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: born.place.name is missing',
    );
  });

  it('refuses a death before the birth', () => {
    expect(() => parseMaster(raw({ died: { date: '1820-01-01', place: 'Benares' } }), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: died.date comes before born.date',
    );
  });

  it('refuses a grade the series does not give a birth date', () => {
    expect(() => parseMaster(raw(born({ grade: 'legend' })), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: born.grade is "legend", not one of record, reported',
    );
  });

  it('refuses a birth time the site has no mode for', () => {
    const time = { kind: 'rough', time: '09:00', widthMinutes: 90 };
    expect(() => parseMaster(raw(born({ time })), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: born.time is not a birth time the site reads',
    );
  });

  it('refuses an episode link that is not a Saints & Sages page', () => {
    for (const url of ['http://walktalkmeditate.com/saints-and-sages/x', 'https://example.com/saints-and-sages/x']) {
      const episode = { title: 'x', youtubeId: 'U73rphSiGJc', url };
      expect(() => parseMaster(raw({ episode }), 'lahiri-mahasaya')).toThrow(
        'lahiri-mahasaya.json: episode.url is not a page under https://walktalkmeditate.com/saints-and-sages/',
      );
    }
  });

  it('refuses a death that has not happened yet', () => {
    expect(() => parseMaster(raw({ died: { date: '2999-01-01', place: 'Benares' } }), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: died.date is in the future',
    );
  });

  it('refuses a clock time that is not one', () => {
    const time = { kind: 'rough', time: '25:99', widthMinutes: 60 };
    expect(() => parseMaster(raw(born({ time })), 'lahiri-mahasaya')).toThrow(
      'lahiri-mahasaya.json: born.time is not a birth time the site reads',
    );
  });
});

describe('birthOf', () => {
  const master = (over: Record<string, unknown> = {}): Master => parseMaster(raw(over), 'lahiri-mahasaya');

  it('finds the birthplace in the place list, in the state the file names', () => {
    expect(birthOf(master(), places, NOW).place.label).toBe('Krishnanagar, West Bengal, India');
  });

  it('reads "about 9 in the morning" as a window of two hours', () => {
    // #when Lahiri's birth, 9:00 give or take an hour, is resolved
    const { time } = birthOf(master(), places, NOW).input;
    // #then the chart's window runs from 8 to 10 in the morning
    if (time.known) throw new Error('expected a window');
    expect(Date.parse(time.windowEndUtc) - Date.parse(time.windowStartUtc)).toBe(2 * 3_600_000);
  });

  it('builds the chart for his sex', () => {
    expect(birthOf(master(), places, NOW).input.sex).toBe('male');
  });

  it('names the master when his birthplace is not in the place list', () => {
    const lost = { search: () => [], largest: () => [], nearest: () => null };
    expect(() => birthOf(master(), lost, NOW)).toThrow(
      'Lahiri Mahasaya: Krishnanagar, West Bengal is not in the place list',
    );
  });
});

describe('rememberedOf', () => {
  it('gives the prompt the dates of his life and his pronoun, and nothing else', () => {
    expect(rememberedOf(parseMaster(raw(), 'lahiri-mahasaya'))).toEqual({
      born: '1828-09-30',
      died: '1895-09-26',
      pronoun: 'he',
    });
  });
});

describe('parseChart', () => {
  const envelope = JSON.parse(readFileSync(new URL('../chart/fixtures/window.json', import.meta.url), 'utf8'));
  const chart = { envelope, positions: { sun: { lon: 278.4, lat: 0 } }, moon: [327.1, 341.2] };

  it('reads a chart as the tools wrote it', () => {
    expect(parseChart(chart, 'yogananda')).toEqual(chart);
  });

  it('reads an exact birth time’s chart, whose Moon is a point', () => {
    expect(parseChart({ ...chart, moon: null }, 'yogananda').moon).toBeNull();
  });

  it('names the file and the field that is missing', () => {
    const { envelope: _, ...rest } = chart;
    expect(() => parseChart(rest, 'yogananda')).toThrow('yogananda.chart.json: envelope is not a chart');
  });

  it('refuses a Moon that is not two longitudes', () => {
    expect(() => parseChart({ ...chart, moon: [327.1] }, 'yogananda')).toThrow(
      'yogananda.chart.json: moon is not null or two longitudes',
    );
  });

  it('refuses positions with no Sun', () => {
    expect(() => parseChart({ ...chart, positions: {} }, 'yogananda')).toThrow(
      'yogananda.chart.json: positions has no Sun',
    );
  });
});

describe('the words a page uses of a master (a deferred minor)', () => {
  it('gives his words for a master who is he, and hers for one who is she', () => {
    expect([pronounWords('he'), pronounWords('she')]).toEqual([
      { he: 'he', his: 'his', him: 'him', His: 'His' },
      { he: 'she', his: 'her', him: 'her', His: 'Her' },
    ]);
  });

  it('speaks of all the masters together by the pronoun they share, and by none when they differ', () => {
    expect([
      sharedPronoun([{ pronoun: 'he' }, { pronoun: 'he' }]),
      sharedPronoun([{ pronoun: 'she' }]),
      sharedPronoun([{ pronoun: 'he' }, { pronoun: 'she' }]),
    ]).toEqual(['he', 'she', null]);
  });
});
