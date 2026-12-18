import { describe, expect, it } from 'vitest';
import { computeLuck } from '../../src/bazi/luck.ts';
import { sixtyIndex, stemBranchId } from '../../src/bazi/names.ts';
import inputs from '../fixtures/inputs.json';
import { momentOf } from '../helpers/crossing.ts';
import { sharedRuntime } from '../helpers/runtime.ts';

const { core } = await sharedRuntime();
const birth1883 = momentOf(core, '1883-10-08T15:30:00Z');

describe('luck pillars', () => {
  it('starts a male 1883-10-08 23:30 (UTC+8) chart backward with 辛酉 in under a day (tyme4ts 46)', () => {
    const luck = computeLuck(birth1883, 'male', 'default');
    expect([luck.direction, luck.startAge, stemBranchId(luck.pillars[0])]).toEqual([
      'backward',
      { years: 0, months: 0, days: 0 },
      'xin-you',
    ]);
    expect(Date.parse(luck.startUtc) - birth1883.unixMs).toBeLessThan(86_400_000);
  });

  it('runs a yin-year male backward and a yin-year female forward', () => {
    expect(computeLuck(birth1883, 'male', 'default').direction).toBe('backward');
    expect(computeLuck(birth1883, 'female', 'default').direction).toBe('forward');
  });

  it('gives ten consecutive pillars that tile time without gaps', () => {
    const luck = computeLuck(birth1883, 'female', 'default');
    expect(luck.pillars).toHaveLength(10);
    luck.pillars.forEach((p, i) => {
      if (i > 0) expect(sixtyIndex(p)).toBe((sixtyIndex(luck.pillars[i - 1]) + 1) % 60);
      if (i < 9) expect(p.endUtc).toBe(luck.pillars[i + 1].startUtc);
    });
    expect(luck.pillars[0].startUtc).toBe(luck.startUtc);
  });

  it('uses the real qiyun, not a fixed 3 years (old engine bug)', () => {
    const years = new Set(
      inputs.cases
        .filter((c) => (c.tags as string[]).includes('random'))
        .map((c) => computeLuck(momentOf(core, c.utc), 'male', 'default').startAge.years),
    );
    expect(years.size).toBeGreaterThanOrEqual(5);
  });

  it('switches the qiyun method', () => {
    const gandhi = momentOf(core, '1869-10-02T02:33:26Z');
    expect(computeLuck(gandhi, 'male', 'china95').startUtc).not.toBe(computeLuck(gandhi, 'male', 'default').startUtc);
  });
});
