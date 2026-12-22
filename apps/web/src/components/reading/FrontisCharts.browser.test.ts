import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import { chartLight } from '../../lib/reading/frontis';
import FrontisCharts from './FrontisCharts.svelte';

const lit = (root: Element, part: string) =>
  [...root.querySelectorAll(`[data-${part}].lit`)].map((n) => n.getAttribute(`data-${part}`));

describe('the three charts that open a page', () => {
  it("lights the parts of each chart the page's tags fall on", async () => {
    // #given a page citing the G center, the Moon's sign and the day pillar
    const light = chartLight(['hd:center:g:defined', 'jy:moon:sign:taurus', 'bz:pillar:day:geng-wu'], EXACT);
    const { container } = await render(FrontisCharts, { envelope: EXACT, light, key: false });
    // #then each is lit in its chart, and nothing else is
    expect([lit(container, 'center'), lit(container, 'sign'), lit(container, 'pillar')]).toEqual([
      ['g'],
      ['taurus'],
      ['day'],
    ]);
    // #and the lit sign names its grahas
    expect(container.querySelector('.grahas')?.textContent).toContain('Mo');
  });

  it("draws each chart as it is: the defined centers, a point for each graha, the four pillars' characters", async () => {
    const { container } = await render(FrontisCharts, { envelope: EXACT, light: chartLight([], EXACT), key: false });
    const defined = EXACT.humanDesign.centers.filter((c) => c.state === 'defined').map((c) => c.center);
    const drawn = [...container.querySelectorAll('[data-center].defined')].map((n) => n.getAttribute('data-center'));
    expect(drawn.sort()).toEqual(defined.sort());
    expect(container.querySelectorAll('.graha').length).toBe(EXACT.jyotish.grahas.filter((g) => g.sign).length);
    expect(container.querySelector('[data-pillar="day"]')?.textContent).toContain('庚');
  });

  it("leads each chart's name with its tradition's mark on page one, the reading's key", async () => {
    const key = await render(FrontisCharts, { envelope: EXACT, light: chartLight([], EXACT), key: true });
    const plain = await render(FrontisCharts, { envelope: EXACT, light: chartLight([], EXACT), key: false });
    const marks = (root: Element) =>
      [...root.querySelectorAll('figcaption [data-tradition]')].map((n) => n.getAttribute('data-tradition'));
    expect([marks(key.container), marks(plain.container)]).toEqual([['hd', 'jy', 'bz'], []]);
  });

  it('dashes the centers an unknown birth time leaves uncertain, rather than draw them open', async () => {
    const { container } = await render(FrontisCharts, { envelope: WINDOW, light: chartLight([], WINDOW), key: false });
    const dashed = [...container.querySelectorAll('[data-center].uncertain')].map((n) => n.getAttribute('data-center'));
    expect(dashed.sort()).toEqual(['heart', 'solar-plexus', 'spleen']);
  });

  it('leaves the hour pillar empty, and marks no ascendant, for an unknown birth time', async () => {
    const { container } = await render(FrontisCharts, { envelope: WINDOW, light: chartLight([], WINDOW), key: false });
    expect([
      container.querySelector('[data-pillar="hour"]')?.textContent?.trim(),
      container.querySelector('[data-lagna]'),
    ]).toEqual(['', null]);
  });
});
