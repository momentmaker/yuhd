import { ChildLimit, Gender, SolarTerm, SolarTime } from 'tyme4ts';
import { describe, expect, it } from 'vitest';

const AFFECTED: [number, string][] = [
  [1701, '立冬'],
  [1704, '立秋'],
  [1708, '立秋'],
  [1712, '白露'],
  [1716, '白露'],
  [1718, '小暑'],
  [1720, '白露'],
  [1722, '寒露'],
  [1726, '寒露'],
  [1726, '立冬'],
  [1730, '寒露'],
  [1730, '立冬'],
  [1751, '寒露'],
  [1774, '白露'],
  [1781, '大雪'],
  [1784, '寒露'],
  [1817, '寒露'],
  [1824, '立秋'],
  [1829, '立冬'],
  [1836, '白露'],
  [1844, '芒种'],
  [1850, '寒露'],
  [1851, '大雪'],
  [1862, '立冬'],
  [1867, '小暑'],
  [1879, '小寒'],
  [1883, '寒露'],
  [1884, '大雪'],
  [1886, '立秋'],
  [1895, '立冬'],
  [1898, '白露'],
];
const month = (t: SolarTime): string => t.getLunarHour().getEightChar().getMonth().getName();

describe('tyme4ts getTerm() after the term, before midnight (fixed upstream in 1.5.7, issue 46)', () => {
  it('gives 1883-10-08 23:30 (UTC+8) the 壬戌 month', () => {
    const t = SolarTime.fromYmdHms(1883, 10, 8, 23, 30, 0);
    expect([t.getTerm().getName(), month(t)]).toEqual(['寒露', '壬戌']);
  });

  it('starts a male first luck pillar 辛酉 in under one day', () => {
    const limit = ChildLimit.fromSolarTime(SolarTime.fromYmdHms(1883, 10, 8, 23, 30, 0), Gender.MAN);
    expect([limit.isForward(), limit.getYearCount(), limit.getMonthCount(), limit.getDayCount()]).toEqual([
      false,
      0,
      0,
      0,
    ]);
    expect(limit.getStartDecadeFortune().getName()).toBe('辛酉');
  });

  it.each(AFFECTED)('changes the month one second after the %i %s instant', (year, name) => {
    const precise = SolarTerm.fromName(year, name).getJulianDay().getSolarTime();
    expect(month(precise.next(1))).not.toBe(month(precise.next(-1)));
  });

  it('changes the month within ±1 s of every jie, 1800-2399', () => {
    const misses: string[] = [];
    for (let year = 1800; year < 2400; year++) {
      for (let index = 1; index < 24; index += 2) {
        const precise = SolarTerm.fromIndex(year, index).getJulianDay().getSolarTime();
        if (month(precise.next(1)) === month(precise.next(-1))) misses.push(`${year}:${index}`);
      }
    }
    expect(misses).toEqual([]);
  });
});

describe.runIf(typeof process !== 'undefined' && !!process.versions?.node)('tyme4ts version', () => {
  it('is 1.5.7, the first release with the getTerm() fix', async () => {
    const { readFileSync } = await import('node:fs');
    const pkg = JSON.parse(readFileSync(new URL('../../node_modules/tyme4ts/package.json', import.meta.url), 'utf8'));
    expect(pkg.version).toBe('1.5.7');
  });
});
