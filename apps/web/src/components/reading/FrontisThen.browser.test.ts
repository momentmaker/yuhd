import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { EclipticPositions } from '../../lib/chart/birth-sky';
import FrontisThen from './FrontisThen.svelte';

const BIRTH: EclipticPositions = { sun: { lon: 278, lat: 0 }, jupiter: { lon: 112, lat: 0 } };
const DAY: EclipticPositions = { sun: { lon: 266, lat: 0 }, jupiter: { lon: 147, lat: 0 } };
const bodies = (root: Element, ring: string) => root.querySelectorAll(`[data-ring="${ring}"] circle.body`).length;

describe('then and now', () => {
  it('sets the sky at birth beside the sky the day the reading was written, the moving bodies named in both', async () => {
    const { container } = await render(FrontisThen, { birth: BIRTH, day: DAY, lit: ['jupiter'] });
    expect([bodies(container, 'birth'), bodies(container, 'day')]).toEqual([2, 2]);
    expect([...container.querySelectorAll('text.name')].map((t) => t.textContent)).toEqual(['Jupiter', 'Jupiter']);
  });

  it("draws the birth's ring alone until that day's sky has been worked out, and nothing with no sky at all", async () => {
    const waiting = await render(FrontisThen, { birth: BIRTH, day: null, lit: ['jupiter'] });
    expect([bodies(waiting.container, 'birth'), waiting.container.querySelector('[data-ring="day"]')]).toEqual([
      2,
      null,
    ]);
    const none = await render(FrontisThen, { birth: null, day: null, lit: ['jupiter'] });
    expect(none.container.querySelector('figure')).toBeNull();
  });
});
