import { SolarTerm } from 'tyme4ts';
import { describe, expect, it } from 'vitest';
import { termClock, trueSolarOffsetMinutes, unixMsOfWallClock } from '../../src/bazi/clocks.ts';
import { sixtyIndex, stemBranchId } from '../../src/bazi/names.ts';
import { clashesOf, pillarIdsAt, pillarOf } from '../../src/bazi/pillars.ts';
import { solarTimeOf, wallClockOfSolarTime } from '../../src/bazi/tyme.ts';
import { momentFromUnixMs, shiftMoment } from '../../src/core/time.ts';
import inputs from '../fixtures/inputs.json';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();

describe('ten gods and hidden stems for a jia day master', () => {
  it('reads geng-chen as qi-sha with hidden wu, yi, gui', () => {
    const p = pillarOf({ stem: 'geng', branch: 'chen' }, 'jia', false);
    expect(p.tenGod).toBe('qi-sha');
    expect(p.hidden.map((h) => `${h.stem}:${h.tenGod}`)).toEqual(['wu:pian-cai', 'yi:jie-cai', 'gui:zheng-yin']);
  });

  it('reads ding-hai as shang-guan with hidden ren, jia', () => {
    const p = pillarOf({ stem: 'ding', branch: 'hai' }, 'jia', false);
    expect([p.tenGod, ...p.hidden.map((h) => h.stem)]).toEqual(['shang-guan', 'ren', 'jia']);
  });

  it('gives the day stem no ten god', () => {
    expect(pillarOf({ stem: 'jia', branch: 'xu' }, 'jia', true).tenGod).toBeNull();
  });

  it('gives element and polarity of the stem and the branch element', () => {
    const p = pillarOf({ stem: 'jia', branch: 'xu' }, 'jia', true);
    expect([p.element, p.polarity, p.branchElement]).toEqual(['wood', 'yang', 'earth']);
  });
});

describe('clashes', () => {
  it('finds chen-xu between year and day and between day and hour', () => {
    const ids = {
      year: { stem: 'geng', branch: 'chen' },
      month: { stem: 'ding', branch: 'hai' },
      day: { stem: 'jia', branch: 'xu' },
      hour: { stem: 'wu', branch: 'chen' },
    } as const;
    expect(clashesOf(ids)).toEqual([
      ['year', 'day'],
      ['day', 'hour'],
    ]);
  });
});

describe('term clock, not true solar time, sets the month (old engine bug)', () => {
  const edges = inputs.cases.filter((c) => (c.tags as string[]).includes('term-edge'));

  it('changes the month between the cases 3 minutes either side of each jie', () => {
    const same: string[] = [];
    let jieCount = 0;
    for (let i = 0; i < edges.length; i += 2) {
      const afterMoment = momentOf(core, edges[i + 1].utc);
      if (!solarTimeOf(termClock(afterMoment)).getTerm().isJie()) continue;
      jieCount++;
      const before = pillarIdsAt(core, momentOf(core, edges[i].utc), 0, '23:00').month;
      const after = pillarIdsAt(core, afterMoment, 0, '23:00').month;
      if (stemBranchId(before) === stemBranchId(after)) same.push(edges[i].id);
    }
    expect([jieCount, same]).toEqual([12, []]);
  });

  it('does not depend on the birthplace longitude', () => {
    const moved = edges.filter((c) => {
      const m = momentOf(core, c.utc);
      return (
        stemBranchId(pillarIdsAt(core, m, -170, '23:00').month) !==
        stemBranchId(pillarIdsAt(core, m, 170, '23:00').month)
      );
    });
    expect(moved.map((c) => c.id)).toEqual([]);
  });
});

describe('a jie located with SolarTerm', () => {
  const jie = SolarTerm.fromName(2000, '立春');
  const clock = jie.getJulianDay().getSolarTime();
  const at = momentFromUnixMs(unixMsOfWallClock(wallClockOfSolarTime(clock), 480));

  it('changes the month between 1 s before and 1 s after the term', () => {
    const before = pillarIdsAt(core, shiftMoment(at, -1), 0, '23:00').month;
    const after = pillarIdsAt(core, shiftMoment(at, 1), 0, '23:00').month;
    expect([stemBranchId(before), stemBranchId(after)]).toEqual(['ding-chou', 'wu-yin']);
  });
});

describe('23:00 true solar time at ±1 s', () => {
  const target = Date.UTC(2000, 5, 15, 23, 0, 0);
  let unixMs = target;
  for (let i = 0; i < 4; i++) {
    const m = { jdUt: unixMs / 86_400_000 + 2440587.5, unixMs };
    unixMs = target - trueSolarOffsetMinutes(core, m, 0) * 60_000;
  }
  const at = { jdUt: unixMs / 86_400_000 + 2440587.5, unixMs };
  const before = shiftMoment(at, -1);
  const after = shiftMoment(at, 1);

  it('rolls the day over at 23:00 by default', () => {
    const step =
      sixtyIndex(pillarIdsAt(core, after, 0, '23:00').day) - sixtyIndex(pillarIdsAt(core, before, 0, '23:00').day);
    expect((step + 60) % 60).toBe(1);
  });

  it('keeps the day until midnight with the 00:00 convention', () => {
    expect(pillarIdsAt(core, after, 0, '00:00').day).toEqual(pillarIdsAt(core, before, 0, '00:00').day);
  });

  it('starts the zi hour at 23:00 either way', () => {
    expect(pillarIdsAt(core, after, 0, '00:00').hour.branch).toBe('zi');
    expect(pillarIdsAt(core, before, 0, '00:00').hour.branch).toBe('hai');
  });
});

describe('births near the date line', () => {
  it('follow each place solar date: Suva is one day after Apia at the same instant', () => {
    const m = momentOf(core, '2000-06-15T00:00:00Z');
    const suva = pillarIdsAt(core, m, 178.44, '23:00').day;
    const apia = pillarIdsAt(core, m, -171.76, '23:00').day;
    expect((sixtyIndex(suva) - sixtyIndex(apia) + 60) % 60).toBe(1);
  });
});
