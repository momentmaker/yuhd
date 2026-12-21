import {
  type BirthInput,
  buildChart,
  type ChartEnvelope,
  enumerateIds,
  loadRuntime,
  type TimingReport,
  timing,
} from '@yuhd/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import exactJson from './fixtures/exact.json';
import timingJson from './fixtures/timing.json';
import windowJson from './fixtures/window.json';
import { GRAHA_NAMES, pillarName } from './names.ts';
import { nowStrip } from './now.ts';

const report = timingJson as unknown as TimingReport;
const exact = exactJson as unknown as ChartEnvelope;
const WINDOW = windowJson as unknown as ChartEnvelope;

describe('nowStrip', () => {
  const strip = nowStrip(report, exact, { timeZone: 'UTC' });

  it('shows the current dasha levels, luck pillar and year pillar with their dates', () => {
    expect(strip.now.map((line) => line.kind)).toEqual([
      'jy-maha',
      'jy-antar',
      'jy-pratyantar',
      'bz-luck-now',
      'bz-annual',
    ]);
    for (const line of strip.now)
      expect(line.dates).toMatch(/^[A-Z][a-z]+ \d{1,2}, \d{4} to [A-Z][a-z]+ \d{1,2}, \d{4}$/);
  });

  it('lists the next four turning points after the as-of date, in date order', () => {
    const asOf = Date.parse(report.asOfUtc);
    const expected: { at: number; label: string; value: string }[] = [];
    for (const p of report.turningPoints) {
      if (p.kind === 'maha' && Date.parse(p.atUtc) > asOf) {
        expected.push({ at: Date.parse(p.atUtc), label: 'Next maha dasha', value: GRAHA_NAMES[p.lord] });
      } else if (p.kind === 'luck' && Date.parse(p.atUtc) > asOf) {
        expected.push({ at: Date.parse(p.atUtc), label: 'Next luck pillar', value: pillarName(p.stem, p.branch) });
      } else if (p.kind === 'saturn-return' || p.kind === 'uranus-opposition') {
        const hits = p.hitsUtc.filter((hit) => Date.parse(hit) > asOf);
        const first = hits[0];
        if (!first) continue;
        expected.push({
          at: Date.parse(first),
          label: p.kind === 'saturn-return' ? `Saturn return ${p.n}` : 'Uranus opposition',
          value: hits.length > 1 ? `${hits.length} passes` : 'one pass',
        });
      }
    }
    const first4 = expected.sort((x, y) => x.at - y.at).slice(0, 4);
    expect(strip.ahead.map((line) => [line.label, line.value])).toEqual(first4.map((e) => [e.label, e.value]));
    expect(strip.ahead.length).toBeGreaterThan(0);
  });

  it('cites only IDs the engine enumerates for the chart or the timing report', () => {
    const allowed = new Set([...enumerateIds(exact), ...enumerateIds(report)]);
    const ids = [...strip.now, ...strip.ahead].flatMap((line) => line.ids);
    expect(ids.filter((id) => !allowed.has(id))).toEqual([]);
  });
});

describe('nowStrip for a birth time known only as a window', () => {
  const AS_OF = '2026-12-18T00:00:00Z';
  /** Tokyo, December 30, 1990, "evening": 6 PM to midnight. */
  const EVENING: BirthInput = {
    time: { known: false, windowStartUtc: '1990-12-30T09:00:00Z', windowEndUtc: '1990-12-30T15:00:00Z' },
    lat: 35.68,
    lon: 139.69,
    sex: 'female',
  };
  type Strip = ReturnType<typeof nowStrip>;
  /** The whole day of December 30, 1990, whose luck pillars start between May and September of their year. */
  let wholeDay: Strip;
  /** The same day, on a day inside the range the 2018 luck pillar's start could fall in. */
  let insideRange: Strip;
  /** The evening, whose dashas the engine can place, each start within about a year either way. */
  let evening: Strip;
  const lineOf = (strip: Strip, kind: string) => strip.now.find((line) => line.kind === kind);
  const aheadOf = (strip: Strip, label: string) => strip.ahead.find((line) => line.label.startsWith(label));

  beforeAll(async () => {
    const runtime = await loadRuntime();
    const eveningChart = buildChart(runtime, EVENING);
    wholeDay = nowStrip(timing(runtime, WINDOW, AS_OF, 120), WINDOW, { timeZone: 'UTC' });
    insideRange = nowStrip(timing(runtime, WINDOW, '2018-07-01T00:00:00Z', 120), WINDOW, { timeZone: 'UTC' });
    evening = nowStrip(timing(runtime, eveningChart, AS_OF, 120), eveningChart, { timeZone: 'UTC', limit: 20 });
  });

  it('quotes the current luck pillar from its range of starts, as the facts do, never a single day', () => {
    expect(lineOf(wholeDay, 'bz-luck-now')).toMatchObject({
      value: pillarName('yi', 'you'),
      dates: 'from between May and September 2018',
    });
  });

  it('says the luck pillar depends on the birth time while today is inside the range its start could fall in', () => {
    // #then both pillars it could be are named, and neither is cited as the one
    expect(lineOf(insideRange, 'bz-luck-now')).toMatchObject({
      value: `${pillarName('bing', 'xu')} or ${pillarName('yi', 'you')}`,
      dates: 'depends on your birth time',
      ids: [],
    });
  });

  it('dates the next luck pillar by the range its start could fall in', () => {
    expect(aheadOf(wholeDay, 'Next luck pillar')).toMatchObject({
      value: pillarName('jia', 'shen'),
      dates: 'between May and September 2028',
    });
  });

  it('dates the maha dasha by the range its start could fall in', () => {
    expect(lineOf(evening, 'jy-maha')).toMatchObject({
      value: 'Jupiter',
      dates: 'from between March 2013 and March 2015',
    });
  });

  it('names every antar dasha today could fall in, by the birth time, instead of one', () => {
    // #given the evening's antars: Mars starts between November 2025 and November 2027, and Rahu by October 2028
    // #then the strip names all three it could be
    expect(lineOf(evening, 'jy-antar')).toMatchObject({
      value: 'Moon, Mars, or Rahu',
      dates: 'depends on your birth time',
      ids: [],
    });
  });

  it('leaves out the pratyantar dasha, which a window cannot place', () => {
    expect(evening.now.map((line) => line.kind)).toEqual(['jy-maha', 'jy-antar', 'bz-luck-now', 'bz-annual']);
  });

  it('dates the next maha dasha by the range its start could fall in', () => {
    expect(aheadOf(evening, 'Next maha dasha')).toMatchObject({
      value: 'Saturn',
      dates: 'between March 2029 and March 2031',
    });
  });

  it('dates the Uranus opposition by the years of its passes, and leaves their number to the birth time', () => {
    // #given the evening's opposition, passing in August and December 2034 and June 2035 at the window's middle
    // #then neither its months nor how many passes it makes are given, since both move across the window
    expect(aheadOf(evening, 'Uranus opposition')).toMatchObject({
      value: 'Depends on your birth time',
      dates: '2034–2035',
    });
  });

  it('dates a Saturn return by the years of its passes, and leaves their number to the birth time', () => {
    expect(aheadOf(evening, 'Saturn return')).toMatchObject({
      value: 'Depends on your birth time',
      dates: expect.stringMatching(/^\d{4}(–\d{4})?$/),
    });
  });
});
