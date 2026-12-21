import '@fontsource-variable/ysabeau';
import '../../styles/global.css';
import type { ChartEnvelope } from '@yuhd/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { chartFacts } from '../../lib/chart/facts';
import { EXACT, NOW, WINDOW } from '../../lib/chart/testing';
import BaziFigure from './BaziFigure.svelte';
import { svgDefsProblems } from './svg-defs.testing';

const props = { envelope: EXACT, selected: 'sun' as const, now: NOW };

beforeAll(async () => {
  await document.fonts.load('11.5px "Ysabeau Variable"');
});

/** The window fixture with each luck pillar's start somewhere from November of one year to March of the next. */
function acrossNewYear(): ChartEnvelope {
  const luck = WINDOW.bazi.luck;
  if (!luck) throw new Error('the window fixture has luck pillars');
  return {
    ...WINDOW,
    bazi: {
      ...WINDOW.bazi,
      luck: {
        ...luck,
        pillars: luck.pillars.map((p, i) => ({
          ...p,
          startRange: {
            earliestUtc: `${1997 + 10 * i}-11-02T00:00:00Z`,
            latestUtc: `${1998 + 10 * i}-03-01T00:00:00Z`,
          },
        })),
      },
    },
  };
}

/**
 * Room between two labels, in viewBox units. Below about this, neighbors read as one run of digits, and a desktop's
 * fonts can pass where Linux's, a fraction wider, overlap.
 */
const LABEL_CLEARANCE = 2;

const apart = (a: DOMRect, b: DOMRect): boolean =>
  a.x + a.width + LABEL_CLEARANCE <= b.x ||
  b.x + b.width + LABEL_CLEARANCE <= a.x ||
  a.y + a.height + LABEL_CLEARANCE <= b.y ||
  b.y + b.height + LABEL_CLEARANCE <= a.y;

const tickYears = (root: HTMLElement): (string | null)[] =>
  [...root.querySelectorAll('.luck .year')].map((year) => year.textContent);

describe('the BaZi figure', () => {
  it('draws two element balances on one page, each from its own glow', async () => {
    // #given two BaZi figures on one page
    await render(BaziFigure, props);
    await render(BaziFigure, props);
    // #then neither borrows the other's defs
    expect(svgDefsProblems()).toEqual([]);
  });

  it('stands the four pillars in the traditional order, hour to year, with the day master marked', async () => {
    const { container } = await render(BaziFigure, props);
    expect([...container.querySelectorAll('.bz-pillar')].map((p) => p.getAttribute('data-pillar'))).toEqual([
      'hour',
      'day',
      'month',
      'year',
    ]);
    expect(container.querySelector('.bz-pillar.master')?.getAttribute('data-pillar')).toBe('day');
  });

  it('lights the month pillar for the Sun, whose solar term sets it, and nothing for another body', async () => {
    const { container, rerender } = await render(BaziFigure, props);
    expect(container.querySelector('[data-lit="bz"]')?.getAttribute('data-pillar')).toBe('month');
    await rerender({ selected: 'moon' });
    expect(container.querySelector('[data-lit]')).toBeNull();
  });

  it('says the hour pillar needs an exact time on a window chart', async () => {
    const { container } = await render(BaziFigure, { ...props, envelope: WINDOW });
    expect(container.querySelector('[data-pillar="hour"]')?.textContent).toContain('needs an exact birth time');
  });

  it('lights the luck pillar the visitor is in now', async () => {
    const { container } = await render(BaziFigure, props);
    expect(container.querySelector('.luck-han.on')?.textContent).toBe('乙酉');
  });

  it('lights the pillar the now strip names in the weeks before a pillar starts, in the month it starts', async () => {
    // #given September 5, 2018: the 乙酉 pillar starts on September 22, so 丙戌 still holds
    const { container } = await render(BaziFigure, { ...props, now: new Date('2018-09-05T00:00:00Z') });
    // #then 丙戌 is lit, and the now dot sits before 乙酉's tick
    const ticks = [...container.querySelectorAll('.luck .tick')].map((tick) => Number(tick.getAttribute('x1')));
    const dot = Number(container.querySelector('.luck circle')?.getAttribute('cx'));
    expect({ lit: container.querySelector('.luck-han.on')?.textContent, beforeTick: dot < (ticks[2] ?? 0) }).toEqual({
      lit: '丙戌',
      beforeTick: true,
    });
  });

  it('lights the luck pillar a window chart is in, when every birth time in the window agrees', async () => {
    const { container } = await render(BaziFigure, { ...props, envelope: WINDOW });
    expect(container.querySelector('.luck-han.on')?.textContent).toBe('乙酉');
  });

  it('lights no luck pillar on a window chart while today is inside the range a pillar could start in', async () => {
    // #given July 1, 2018: the window's 乙酉 pillar starts between May and September 2018
    const { container } = await render(BaziFigure, {
      ...props,
      envelope: WINDOW,
      now: new Date('2018-07-01T00:00:00Z'),
    });
    // #then neither pillar it could be is lit, though today is still marked
    expect({
      lit: container.querySelectorAll('.luck-han.on, .now-span').length,
      now: container.querySelector('.bz-now') !== null,
    }).toEqual({ lit: 0, now: true });
  });

  it('labels each luck tick of an exact chart with the year its pillar starts', async () => {
    const { container } = await render(BaziFigure, props);
    expect(tickYears(container)).toEqual([
      '1998',
      '2008',
      '2018',
      '2028',
      '2038',
      '2048',
      '2058',
      '2068',
      '2078',
      '2088',
    ]);
  });

  it('labels each luck tick of a window chart with the years its start could fall in, as the facts beside it do', async () => {
    // #given a window whose luck pillars could each start in November of one year or as late as March of the next
    const envelope = acrossNewYear();
    // #when the figure is drawn beside the facts list
    const { container } = await render(BaziFigure, { ...props, envelope });
    // #then each tick names both years, and the same years the facts list gives that pillar
    const facts = (chartFacts(envelope).find((group) => group.system === 'bazi')?.facts ?? [])
      .filter((fact) => fact.key.startsWith('bz.luck.'))
      .map((fact) => fact.label.replace('Luck pillar from ', ''));
    expect({ ticks: tickYears(container).slice(0, 2), facts: facts.slice(0, 2) }).toEqual({
      ticks: ['1997–98', '2007–08'],
      facts: ['1997–1998', '2007–2008'],
    });
  });

  it('keeps a window chart’s two-year tick labels and the now label clear of each other', async () => {
    // #given a window whose luck pillars each name two years, ten ticks to the line
    const { container } = await render(BaziFigure, { ...props, envelope: acrossNewYear() });
    // #when every label under the line is measured
    const labels = [...container.querySelectorAll<SVGTextElement>('.luck .year, .luck .bz-now')].map((label) => ({
      text: label.textContent,
      box: label.getBBox(),
    }));
    // #then no two come closer than the clearance, on either axis
    const crowded = labels.flatMap((a, i) =>
      labels
        .slice(i + 1)
        .filter((b) => !apart(a.box, b.box))
        .map((b) => `${a.text} / ${b.text}`),
    );
    expect(crowded).toEqual([]);
  });

  it('draws the five elements as lights, a missing one as an empty ring, and marks the favorable one', async () => {
    const { container } = await render(BaziFigure, props);
    expect(container.querySelectorAll('.empty')).toHaveLength(1);
    expect(container.querySelector('.favorable')?.getAttribute('x')).toBe('220');
  });

  it('leaves out the luck timeline when there are no luck pillars', async () => {
    const { container } = await render(BaziFigure, {
      ...props,
      envelope: { ...EXACT, bazi: { ...EXACT.bazi, luck: null } },
    });
    expect(container.querySelector('.luck')).toBeNull();
  });
});
