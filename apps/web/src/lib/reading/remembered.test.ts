import type { ChartEnvelope } from '@yuhd/engine';
import { enumerateIds } from '@yuhd/engine/ids';
import { describe, expect, it } from 'vitest';
import exactJson from '../chart/fixtures/exact.json';
import windowJson from '../chart/fixtures/window.json';
import { lateIds, rememberedIds } from './remembered.ts';

const EXACT = exactJson as unknown as ChartEnvelope;
const WINDOW = windowJson as unknown as ChartEnvelope;

describe('the facts of a life that has ended', () => {
  it('drops the luck pillars, maha dashas and antar dashas that begin after the death', () => {
    // #given the exact chart of a life that ended on January 1, 2040
    // #when its late periods are found
    const late = lateIds(EXACT, '2040-01-01');
    // #then the luck pillar of 2048 and the Mercury dasha of 2048 are late, and those of 2038 and 2029 are not
    expect(late.has('bz:luck:ren-wu')).toBe(true);
    expect(late.has('bz:luck:gui-wei')).toBe(false);
    expect(late.has('jy:dasha:mercury')).toBe(true);
    expect(late.has('jy:dasha:saturn')).toBe(false);
    expect([...late].some((id) => id.startsWith('jy:dasha:saturn:'))).toBe(true);
  });

  it('keeps a period whose start a rough birth time places either side of the death', () => {
    // #given a window whose luck pillar may begin from May 28, 2028, and a death on June 1, 2028
    // #when its late periods are found
    // #then that pillar is kept: it may have begun before the death
    expect(lateIds(WINDOW, '2028-06-01').has('bz:luck:jia-shen')).toBe(false);
  });

  it('lists every other fact of the chart', () => {
    // #given the exact chart and a death in 2040
    const ids = rememberedIds(EXACT, '2040-01-01');
    // #then it holds every fact the engine lists but the late ones, in order
    const late = lateIds(EXACT, '2040-01-01');
    expect(ids).toEqual([...new Set(enumerateIds(EXACT))].filter((id) => !late.has(id)).sort());
  });
});
