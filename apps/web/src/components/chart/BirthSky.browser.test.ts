import '@fontsource-variable/ysabeau';
import '@fontsource-variable/ysabeau/wght-italic.css';
import '@fontsource-variable/ysabeau-sc';
import '../../styles/global.css';
import type { ChartEnvelope } from '@yuhd/engine';
import { createRawSnippet } from 'svelte';
import { beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
  birthSky,
  eclipticPositions,
  type Horizontal,
  type BirthSky as Sky,
  skyMoment,
  skyRequest,
} from '../../lib/chart/birth-sky';
import type { SkyBody } from '../../lib/chart/links';
import { ARC_CLEARANCE, project, SKY_LABEL_FLOOR, skyLayout } from '../../lib/chart/sky-view';
import { EXACT, positionsAt, WINDOW } from '../../lib/chart/testing';
import BirthSky from './BirthSky.svelte';
import { svgDefsProblems } from './svg-defs.testing';

const FACES = ['italic 20px "Ysabeau Variable"', '20px "Ysabeau Variable"', '13px "Ysabeau SC Variable"'];

beforeAll(async () => {
  // The hero is as wide as the 1440px layouts below, so tags and drawing share one scale, as on the page.
  await page.viewport(1440, 900);
  await Promise.all(FACES.map((face) => document.fonts.load(face)));
  for (const face of FACES) expect(document.fonts.check(face), face).toBe(true);
});

function centerOf(element: Element): { x: number; y: number } {
  const box = element.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function skyOf(envelope: ChartEnvelope) {
  const request = skyRequest('true');
  return birthSky(
    envelope.input,
    eclipticPositions(request, positionsAt(skyMoment(envelope.input).toISOString(), request)),
  );
}
const layoutOf = (width: number, height: number, options: { window?: boolean; failed?: boolean } = {}) =>
  skyLayout(
    { width, height },
    { lat: 35.68, selected: null, failed: options.failed ?? false, window: options.window ?? false, pan: 0 },
  );
/** A desktop sky's crop, its altitudes drawn at 55% of its scale, as the guard lowers them under words. */
const LOWERED = { lat: 35.68, selected: null, failed: false, window: false, pan: 0, rise: (1440 / 268) * 0.55 };
const base = {
  sky: skyOf(EXACT),
  layout: layoutOf(1440, 900),
  envelope: EXACT,
  selected: 'moon' as const,
  failed: false,
  still: true,
  label: 'The night sky over Tokyo at 10:49 PM on December 30, 1990, facing south.',
  ayanamsa: EXACT.jyotish.ayanamsaDeg,
  onselect: () => {},
  onpan: () => {},
};
/** The hole the arc parts around for a word's text, if there is one: its padded box, from the sky's own corner. */
function holeOver(container: HTMLElement, word: Element): Element | undefined {
  const root = container.querySelector('.sky-hero');
  if (!root) throw new Error('the sky is drawn');
  const range = document.createRange();
  range.selectNodeContents(word);
  const text = range.getBoundingClientRect();
  const corner = root.getBoundingClientRect();
  return [...container.querySelectorAll('[data-mask="sky-parts"] g rect')].find(
    (hole) =>
      Math.abs(Number(hole.getAttribute('x')) - (text.left - corner.left - 10)) < 1 &&
      Math.abs(Number(hole.getAttribute('y')) - (text.top - corner.top - 4)) < 1 &&
      Math.abs(Number(hole.getAttribute('width')) - (text.width + 20)) < 1,
  );
}

/** A word placed on the page outside the sky's own markup, as the nav's words are, removed after the test. */
function wordOnPage(text: string, css: string): HTMLElement {
  const word = document.createElement('p');
  word.dataset['skyText'] = '';
  word.textContent = text;
  word.style.cssText = `position:absolute;margin:0;font-size:17px;${css}`;
  document.body.append(word);
  onTestFinished(() => word.remove());
  return word;
}

const tagNames = (root: HTMLElement): (string | null)[] =>
  [...root.querySelectorAll('.sky-tag .name')].map((n) => n.textContent);

function moved(sky: Sky, body: SkyBody, az: number, alt: number): Sky {
  const placement = sky.placements[body];
  if (!placement) throw new Error(`the fixture has no ${body}`);
  return { ...sky, placements: { ...sky.placements, [body]: { ...placement, az, alt } } };
}

describe('the birth sky', () => {
  it('draws two skies on one page, each from its own gradients, glows, ridges and parted words', async () => {
    // #given two birth skies on one page
    await render(BirthSky, base);
    await render(BirthSky, base);
    // #then neither borrows the other's defs
    expect(svgDefsProblems()).toEqual([]);
  });

  it('draws the night: the stars, the Moon and the planets that are up', async () => {
    const { container } = await render(BirthSky, base);
    expect(container.querySelector('svg')?.getAttribute('aria-label')).toBe(base.label);
    expect(container.querySelectorAll('g[mask] circle').length).toBeGreaterThan(50);
    expect(container.querySelector('circle[data-body="mars"]')).not.toBeNull();
    expect(container.querySelector('circle[data-body="jupiter"]')).not.toBeNull();
    expect(container.querySelector('circle[data-body="venus"]')).toBeNull();
    expect(container.querySelector('.moon')).not.toBeNull();
  });

  it('rings the selected body where it is', async () => {
    const { container } = await render(BirthSky, base);
    expect(container.querySelector('[data-marker="moon"]')?.getAttribute('r')).toBe('22');
  });

  it('marks a body below the hills on the horizon, with a tag that says so', async () => {
    const { container } = await render(BirthSky, { ...base, selected: 'sun' });
    expect(tagNames(container)).toContain('the Sun, below the hills');
  });

  it.each([
    { selected: 'sun' as const, sky: base.sky, text: 'the Sun, below the hills' },
    { selected: 'mars' as const, sky: moved(base.sky, 'mars', 20, 30), text: 'Mars, out of view' },
    { selected: 'earth' as const, sky: base.sky, text: 'Earth, under your feet' },
  ])('gives the horizon mark for "$text" the one tag allowed on the hills', async ({ selected, sky, text }) => {
    const { container } = await render(BirthSky, { ...base, selected, sky });
    expect([...container.querySelectorAll('.sky-tag.marker .name')].map((n) => n.textContent)).toEqual([text]);
  });

  describe('a selected body at the edge of the view', () => {
    const azAt = (x: number): number => base.layout.az0 + (x - base.layout.width / 2) / base.layout.scale;

    it('draws no clipped dot or tag for a body it marks out of view', async () => {
      // #given Mars just past the left edge, its ring cut off there
      const sky = moved(base.sky, 'mars', azAt(4), 30);
      // #when Mars is selected
      const { container } = await render(BirthSky, { ...base, sky, selected: 'mars' });
      // #then only the horizon mark says where it is
      expect({
        dot: container.querySelector('circle[data-body="mars"]') !== null,
        tags: tagNames(container).filter((name) => name?.startsWith('Mars')),
      }).toEqual({ dot: false, tags: ['Mars, out of view'] });
    });

    it('rings a body drawn just inside the edge where it is, with no horizon mark', async () => {
      const sky = moved(base.sky, 'mars', azAt(12), 30);
      const { container } = await render(BirthSky, { ...base, sky, selected: 'mars' });
      const dot = container.querySelector('circle[data-body="mars"]');
      const ring = container.querySelector('[data-marker="mars"]');
      expect({
        ringed: ring?.getAttribute('cx') === dot?.getAttribute('cx'),
        marker: container.querySelectorAll('.sky-tag.marker').length,
      }).toEqual({ ringed: true, marker: 0 });
    });
  });

  it('keeps every name off the hills: a body low over them is drawn without a tag', async () => {
    const sky = skyOf(EXACT);
    const mars = sky.placements.mars;
    if (!mars) throw new Error('the fixture has Mars');
    const low = { ...sky, placements: { ...sky.placements, mars: { ...mars, az: 190, alt: 3 } } };
    const { container } = await render(BirthSky, { ...base, sky: low });
    expect(container.querySelector('circle[data-body="mars"]')).not.toBeNull();
    expect(tagNames(container).filter((name) => name?.startsWith('Mars'))).toEqual([]);
    const floor = base.layout.horizonY - SKY_LABEL_FLOOR;
    const tags = [...container.querySelectorAll<HTMLElement>('.sky-tag:not(.marker)')];
    expect(tags.length).toBeGreaterThan(0);
    for (const tag of tags) {
      expect(Number.parseFloat(tag.style.top) + tag.offsetHeight, tag.textContent ?? '').toBeLessThanOrEqual(floor);
    }
  });

  describe('a bright star in a sky drawn closer together under the hero’s words', () => {
    // The words reach 284px down a 1440x900 desktop sky the guard drew at 55% of its scale, from x 63 to 634; within
    // that x-range, names keep 24px under them.
    const words = [{ left: 63, top: 75, right: 634, bottom: 284 }];
    const fitted = skyLayout({ width: 1440, height: 900 }, { ...LOWERED, over: 284, peak: 77.7, words });
    const bright = base.sky.stars.find((star) => star.mag < 0.6);
    const starAt = (x: number, alt: number): Sky => {
      if (!bright) throw new Error('the fixture has a bright star');
      return { ...base.sky, stars: [{ ...bright, az: fitted.az0 + (x - fitted.width / 2) / fitted.scale, alt }] };
    };
    const starIn = async (sky: Sky) => {
      const { container } = await render(BirthSky, { ...base, sky, layout: fitted });
      return {
        dots: container.querySelectorAll('g[mask] circle').length,
        names: [...container.querySelectorAll('.sky-tag.star .name')].map((n) => n.textContent),
      };
    };
    const overTheFoot = project(fitted, { az: 0, alt: 85 }).y < fitted.over + ARC_CLEARANCE;

    it('is named under the words', async () => {
      expect(await starIn(starAt(1000, 40))).toEqual({ dots: 1, names: [bright?.name] });
    });

    it('is drawn among the words, over their foot, with no name', async () => {
      // #given the star 85° up, which the sky's upper scale draws over the words' foot, within their x-range
      const sky = starAt(400, 85);
      // #when the sky is drawn
      const star = await starIn(sky);
      // #then its dot is there and its name is not
      expect({ overTheFoot, star }).toEqual({ overTheFoot: true, star: { dots: 1, names: [] } });
    });

    it('is named right of the words, though over their foot, as the comp names Betelgeuse', async () => {
      // #given the same star 85° up, right of the words
      const sky = starAt(1000, 85);
      // #when the sky is drawn
      const star = await starIn(sky);
      // #then it keeps its name
      expect({ overTheFoot, star }).toEqual({ overTheFoot: true, star: { dots: 1, names: [bright?.name] } });
    });
  });

  it('draws Pluto over the bodies’ band like a star, among the hero’s words, with no name', async () => {
    // #given a 1440x900 sky drawn closer together under words reaching 284px down, and Pluto 86° up, over the band
    const fitted = skyLayout({ width: 1440, height: 900 }, { ...LOWERED, over: 284, peak: 77.7 });
    const sky = moved(base.sky, 'pluto', fitted.az0 + 280 / fitted.scale, 86);
    // #when the sky is drawn
    const { container } = await render(BirthSky, { ...base, sky, layout: fitted });
    // #then Pluto's dot is there, on the upper scale, and its name is not
    expect({
      dot: container.querySelector('circle[data-body="pluto"]') !== null,
      tags: tagNames(container).filter((name) => name?.startsWith('Pluto')),
    }).toEqual({ dot: true, tags: [] });
  });

  it('moves a body’s tag off the arc where the arc would run flat along it', async () => {
    // #given the Moon on the flat top of the Sun's path, its tag's lines lying along the path
    const top = base.sky.ecliptic.reduce((high, h) => (h.alt > high.alt ? h : high));
    const sky = moved(base.sky, 'moon', top.az + 3, top.alt);
    // #when the sky is drawn
    const { container } = await render(BirthSky, { ...base, sky });
    // #then no line of the Moon's tag hides more than 40px of the path
    const arc = container.querySelector<SVGPathElement>('.arc');
    const root = container.querySelector('.sky-hero')?.getBoundingClientRect();
    const tag = [...container.querySelectorAll('.sky-tag')].find((t) => t.textContent?.startsWith('Moon'));
    if (!arc || !root || !tag) throw new Error('the sky, its path and the Moon’s tag are drawn');
    const longest = [...tag.querySelectorAll('span')].map((line) => {
      const box = line.getBoundingClientRect();
      let run = 0;
      let most = 0;
      for (let at = 0; at <= arc.getTotalLength(); at += 1) {
        const { x, y } = arc.getPointAtLength(at);
        const under =
          x >= box.left - root.left &&
          x <= box.right - root.left &&
          y >= box.top - root.top &&
          y <= box.bottom - root.top;
        run = under ? run + 1 : 0;
        most = Math.max(most, run);
      }
      return most;
    });
    expect(Math.max(...longest)).toBeLessThanOrEqual(40);
  });

  describe('the scales along the Sun’s path', () => {
    const scaleCounts = (root: HTMLElement) =>
      ['nakshatra', 'gate', 'term'].map((scale) => root.querySelectorAll(`[data-scale="${scale}"]`).length);
    const spansOf = (root: HTMLElement) =>
      [...root.querySelectorAll('[data-span]')].map(
        (span) => `${span.getAttribute('data-body')} ${span.getAttribute('data-span')}`,
      );

    it('marks the 27 nakshatras, the 64 gates and the 24 solar terms where the whole path is up', async () => {
      // #given a night sky whose path runs whole across the view, every point of it up, as no real sky's does, with
      // no body or star named on it, so no tag parts it
      const DEG = Math.PI / 180;
      const pathAt = (lon: number): Horizontal => ({
        az: base.layout.az0 + 100 * Math.cos(lon * DEG),
        alt: 40 + 30 * Math.sin(lon * DEG),
      });
      // #when it is drawn
      const { container } = await render(BirthSky, {
        ...base,
        sky: { ...base.sky, pathAt, placements: {}, stars: [] },
      });
      // #then every tick of the three scales is there
      expect(scaleCounts(container)).toEqual([27, 64, 24]);
    });

    it('marks no scales by day, when the sky is blue', async () => {
      const { container } = await render(BirthSky, {
        ...base,
        sky: skyOf(WINDOW),
        envelope: WINDOW,
        layout: layoutOf(1440, 900, { window: true }),
        selected: 'sun',
      });
      expect(scaleCounts(container)).toEqual([0, 0, 0]);
    });

    it('leaves out a tick where the arc is parted around a word, so none stands alone in the gap', async () => {
      // #given a line of words lying along the top of the Sun's path, where gate ticks stand
      const top = project(
        base.layout,
        base.sky.ecliptic.reduce((high, h) => (h.alt > high.alt ? h : high)),
      );
      const at = `top:${top.y - 10}px;left:${top.x - 200}px`;
      const children = createRawSnippet(() => ({
        render: () =>
          `<p data-sky-text style="position:absolute;${at};margin:0;font-size:17px">a line of words along the path</p>`,
      }));
      // #when the sky parts the arc around it
      const { container } = await render(BirthSky, { ...base, children });
      const words = container.querySelector('[data-sky-text]');
      if (!words) throw new Error('the words are drawn');
      await expect.poll(() => holeOver(container, words)).toBeDefined();
      // #then no gate tick, which stands across the path, stands inside a hole
      const holes = [...container.querySelectorAll('[data-mask="sky-parts"] g[filter] rect')].map((rect) => {
        const read = (name: string): number => Number(rect.getAttribute(name));
        return { x: read('x'), y: read('y'), width: read('width'), height: read('height') };
      });
      const inHole = (tick: Element): boolean => {
        const read = (name: string): number => Number(tick.getAttribute(name));
        const x = (read('x1') + read('x2')) / 2;
        const y = (read('y1') + read('y2')) / 2;
        return holes.some((h) => x >= h.x && x <= h.x + h.width && y >= h.y && y <= h.y + h.height);
      };
      expect([...container.querySelectorAll('[data-scale="gate"]')].filter(inHole)).toEqual([]);
    });

    it('draws its ticks and spans under the same parts around words as the path', async () => {
      const { container } = await render(BirthSky, base);
      const unmasked = [...container.querySelectorAll('[data-scale], [data-span]')].filter(
        (line) => line.closest('g[mask]') === null,
      );
      expect({ drawn: container.querySelectorAll('[data-scale]').length > 0, unmasked }).toEqual({
        drawn: true,
        unmasked: [],
      });
    });

    it('lights the selected body’s mansion and gate, and nothing for the bodies not selected', async () => {
      const { container } = await render(BirthSky, base);
      expect(spansOf(container)).toEqual(['moon mansion', 'moon gate']);
    });

    it('lights the Sun’s solar term too, when the Sun is selected and up', async () => {
      const { container } = await render(BirthSky, {
        ...base,
        sky: skyOf(WINDOW),
        envelope: WINDOW,
        layout: layoutOf(1440, 900, { window: true }),
        selected: 'sun',
      });
      expect(spansOf(container)).toEqual(['sun mansion', 'sun gate', 'sun term']);
    });

    it('lights nothing when the engine failed, and there are no bodies', async () => {
      const { container } = await render(BirthSky, {
        ...base,
        failed: true,
        layout: layoutOf(1440, 900, { failed: true }),
      });
      expect(spansOf(container)).toEqual([]);
    });
  });

  it('lights a waning Moon on the side toward the Sun, which is rising to its left', async () => {
    const waning = { ...moved(moved(base.sky, 'moon', 200, 40), 'sun', 115, -5), moonLit: 0.75 };
    const { container } = await render(BirthSky, { ...base, sky: waning });
    const shade = container.querySelector<SVGPathElement>('.moon path');
    if (!shade) throw new Error('the Moon is drawn with its night side');
    const moon = project(base.layout, { az: 200, alt: 40 });
    const sun = project(base.layout, { az: 115, alt: -5 });
    const length = Math.hypot(sun.x - moon.x, sun.y - moon.y);
    const along = (fraction: number) => ({
      x: moon.x + (fraction * 14 * (sun.x - moon.x)) / length,
      y: moon.y + (fraction * 14 * (sun.y - moon.y)) / length,
    });
    expect(sun.x).toBeLessThan(moon.x);
    expect(shade.isPointInFill(along(0.85))).toBe(false);
    expect(shade.isPointInFill(along(-0.85))).toBe(true);
  });

  it('by day draws only the Sun and the Moon, and no stars', async () => {
    const { container } = await render(BirthSky, {
      ...base,
      sky: skyOf(WINDOW),
      envelope: WINDOW,
      layout: layoutOf(1440, 900, { window: true }),
      selected: 'sun',
    });
    expect(container.querySelectorAll('g[mask] circle')).toHaveLength(0);
    expect(container.querySelectorAll('circle[data-body]')).toHaveLength(0);
    expect(container.querySelectorAll('circle[data-glow="sun"]')).toHaveLength(1);
  });

  it("draws the Sun's path in one stroke where its longitude turns from 357° to 0°", async () => {
    const { container } = await render(BirthSky, {
      ...base,
      sky: skyOf(WINDOW),
      envelope: WINDOW,
      layout: layoutOf(1440, 900, { window: true }),
      selected: 'sun',
    });
    expect(container.querySelector('.arc')?.getAttribute('d')?.match(/M/g)).toHaveLength(1);
  });

  it("draws every step of the Sun's path near the zenith, breaking it only where it jumps across the view", async () => {
    const sky = birthSky({ ...EXACT.input, lat: 6, lon: 67 }, null);
    const layout = skyLayout(
      { width: 1440, height: 900 },
      { lat: 6, selected: null, failed: false, window: false, pan: 0 },
    );
    const { container } = await render(BirthSky, { ...base, sky, layout });
    const drawn = new Set(
      (container.querySelector('.arc')?.getAttribute('d') ?? '').split('M').flatMap((run) => {
        const points = run.split('L').filter(Boolean);
        return points.slice(1).map((point, i) => `${points[i]} to ${point}`);
      }),
    );
    const at = (h: Horizontal): string => {
      const p = project(layout, h);
      return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
    };
    const missing = sky.ecliptic.flatMap((h, i) => {
      const next = sky.ecliptic[(i + 1) % sky.ecliptic.length];
      if (!next || h.alt <= -4 || next.alt <= -4) return [];
      if (Math.abs(project(layout, next).x - project(layout, h).x) >= layout.width / 2) return [];
      return drawn.has(`${at(h)} to ${at(next)}`) || drawn.has(`${at(next)} to ${at(h)}`)
        ? []
        : [`${at(h)} to ${at(next)}`];
    });
    expect(Math.max(...sky.ecliptic.map((h) => h.alt))).toBeGreaterThan(89);
    expect(missing).toEqual([]);
  });

  it('when the engine failed keeps the stars and draws no bodies', async () => {
    const { container } = await render(BirthSky, {
      ...base,
      failed: true,
      layout: layoutOf(1440, 900, { failed: true }),
    });
    expect(container.querySelector('[data-marker]')).toBeNull();
    expect(container.querySelector('.moon')).toBeNull();
    expect(container.querySelectorAll('circle[data-body]')).toHaveLength(0);
    expect(container.querySelectorAll('g[mask] circle').length).toBeGreaterThan(50);
  });

  it('selects a body from its tag in the sky', async () => {
    const onselect = vi.fn();
    const { container } = await render(BirthSky, { ...base, onselect });
    const jupiter = [...container.querySelectorAll('.sky-tag')].find((t) => t.textContent?.startsWith('Jupiter'));
    jupiter?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onselect).toHaveBeenCalledWith('jupiter');
  });

  it('selects a body from where it is drawn in the sky', async () => {
    const onselect = vi.fn();
    const { container } = await render(BirthSky, { ...base, onselect });
    container.querySelector('circle[data-body="mars"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onselect).toHaveBeenCalledWith('mars');
  });

  it("lets a planet 4° from the Moon be touched where it is drawn, through the Moon's glow", async () => {
    const onselect = vi.fn();
    const moon = base.sky.placements.moon;
    if (!moon) throw new Error('the fixture has the Moon');
    const sky = moved(base.sky, 'mars', moon.az - 4, moon.alt);
    const { container } = await render(BirthSky, { ...base, sky, selected: 'sun', onselect });
    const mars = container.querySelector('circle[data-body="mars"]');
    if (!mars) throw new Error('Mars is drawn');
    const { x, y } = centerOf(mars);
    const hit = document.elementFromPoint(x, y);
    hit?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(hit).toBe(mars);
    expect(onselect).toHaveBeenCalledWith('mars');
  });

  it("leaves the daytime Sun's glow to the sky: only its disc and its tag select it", async () => {
    const { container } = await render(BirthSky, {
      ...base,
      sky: skyOf(WINDOW),
      envelope: WINDOW,
      layout: layoutOf(1440, 900, { window: true }),
      selected: 'moon',
    });
    const disc = container.querySelector('circle[fill="#fff8e8"]');
    if (!disc) throw new Error('the Sun is drawn');
    const { x, y } = centerOf(disc);
    expect(document.elementFromPoint(x, y - 45)?.closest('.body') ?? null).toBeNull();
  });

  it('on a phone turns a sideways drag into looking around', async () => {
    const onpan = vi.fn();
    const { container } = await render(BirthSky, { ...base, layout: layoutOf(390, 844), onpan });
    const sky = container.querySelector('svg');
    sky?.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: 200, buttons: 1, bubbles: true }));
    sky?.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 150, buttons: 1, bubbles: true }));
    expect(onpan).toHaveBeenCalledWith(-50);
  });

  it('parts the arc around the words over the sky, where the words are', async () => {
    const children = createRawSnippet(() => ({
      render: () => '<p data-sky-text style="position:absolute;top:90px;left:40px;margin:0">Tokyo test</p>',
    }));
    const { container } = await render(BirthSky, { ...base, children });
    const words = container.querySelector('[data-sky-text]');
    const measured = document.createRange();
    if (words) measured.selectNodeContents(words);
    const text = measured.getBoundingClientRect();
    const holeOverWords = (): Element | undefined =>
      [...container.querySelectorAll('[data-mask="sky-parts"] g rect')].find(
        (hole) =>
          Math.abs(Number(hole.getAttribute('x')) - (text.left - 10)) < 1 &&
          Math.abs(Number(hole.getAttribute('y')) - (text.top - 4)) < 1,
      );
    await expect.poll(holeOverWords).toBeDefined();
  });

  it('drops a star whose disc the halo around a word would clip, rather than draw what is left of it', async () => {
    // #given a word laid over a faint star, so the hole the sky parts around it reaches into the star's disc
    const star = base.sky.stars.find((s) => {
      const at = project(base.layout, s);
      return s.mag > 1.5 && s.alt > 30 && at.x > 200 && at.x < 1200;
    });
    if (!star) throw new Error('the fixture has a faint star high in view');
    const at = project(base.layout, star);
    const place = `top:${at.y - 8}px;left:${at.x - 30}px`;
    const children = createRawSnippet(() => ({
      render: () => `<p data-sky-text style="position:absolute;${place};margin:0;font-size:17px">a word</p>`,
    }));
    // #when the sky parts around it
    const { container } = await render(BirthSky, { ...base, children });
    const word = container.querySelector('[data-sky-text]');
    if (!word) throw new Error('the word is drawn');
    await expect.poll(() => holeOver(container, word)).toBeDefined();
    // #then no star's disc reaches into the word's hole, though the star stood inside it
    const read = (node: Element | undefined, name: string): number => Number(node?.getAttribute(name));
    const clipped = (): string[] => {
      const hole = holeOver(container, word);
      const [x = 0, y = 0, width = 0, height = 0] = ['x', 'y', 'width', 'height'].map((name) => read(hole, name));
      return [...container.querySelectorAll('g[mask] circle')].flatMap((dot) => {
        const [cx = 0, cy = 0, r = 0] = ['cx', 'cy', 'r'].map((name) => read(dot, name));
        return cx + r > x && cx - r < x + width && cy + r > y && cy - r < y + height ? [`${cx},${cy}`] : [];
      });
    };
    await expect.poll(clipped).toEqual([]);
  });

  it('hides the arc wholly across a word’s own box, where the feather alone would leave a trace', async () => {
    const children = createRawSnippet(() => ({
      render: () =>
        '<p data-sky-text style="position:absolute;top:240px;left:300px;margin:0;font-size:13px">ENGINE 0.1.1</p>',
    }));
    const { container } = await render(BirthSky, { ...base, children });
    const words = container.querySelector('[data-sky-text]');
    const root = container.querySelector('.sky-hero');
    if (!words || !root) throw new Error('the sky and its words are drawn');
    const range = document.createRange();
    range.selectNodeContents(words);
    const text = range.getBoundingClientRect();
    const corner = root.getBoundingClientRect();
    const hardOver = (): Element | undefined =>
      [...container.querySelectorAll('[data-mask="sky-parts"] rect')].find(
        (hole) =>
          hole.closest('[filter]') === null &&
          Math.abs(Number(hole.getAttribute('x')) - (text.left - corner.left)) < 1 &&
          Math.abs(Number(hole.getAttribute('y')) - (text.top - corner.top)) < 1 &&
          Math.abs(Number(hole.getAttribute('width')) - text.width) < 1,
      );
    await expect.poll(hardOver).toBeDefined();
  });

  it('parts the arc again when the words over the sky change and nothing else does', async () => {
    const children = createRawSnippet(() => ({
      render: () => '<p data-sky-text style="position:absolute;top:90px;left:40px;margin:0">Tokyo</p>',
    }));
    const { container } = await render(BirthSky, { ...base, children });
    const words = container.querySelector('[data-sky-text]');
    if (!words) throw new Error('the words are drawn');
    const holeAcross = (width: number) => (): Element | undefined =>
      [...container.querySelectorAll('[data-mask="sky-parts"] g rect')].find(
        (hole) => Math.abs(Number(hole.getAttribute('width')) - (width + 20)) < 1,
      );
    const measured = document.createRange();
    measured.selectNodeContents(words);
    await expect.poll(holeAcross(measured.getBoundingClientRect().width)).toBeDefined();

    // Fonts that finish loading re-measure on their own; let that pass, so only the change of words is left.
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(resolve));

    words.textContent = 'Tokyo test, with a longer line under the name';

    measured.selectNodeContents(words);
    await expect.poll(holeAcross(measured.getBoundingClientRect().width)).toBeDefined();
  });

  it('parts the arc around words outside it that lie over it, as the nav’s do', async () => {
    const nav = wordOnPage('Your profiles', 'top:30px;left:900px');
    const { container } = await render(BirthSky, base);
    await expect.poll(() => holeOver(container, nav)).toBeDefined();
  });

  it('parts the arc again when a word over it from outside changes size, as the profile’s name does', async () => {
    const nav = wordOnPage('Tokyo', 'top:30px;left:1100px');
    const { container } = await render(BirthSky, base);
    await expect.poll(() => holeOver(container, nav)).toBeDefined();
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(resolve));

    nav.textContent = 'Tokyo test, a longer name';

    await expect.poll(() => holeOver(container, nav)).toBeDefined();
  });

  it('parts the arc around the drag hint while it shows, and not once the sky has been dragged', async () => {
    // A phone's coarse pointer shows the hint; this browser's pointer is fine, so the page is told to show it anyway.
    const coarse = document.createElement('style');
    coarse.textContent = '.sky-drag-hint.shown { display: block !important; }';
    document.head.append(coarse);
    onTestFinished(() => coarse.remove());
    const { container } = await render(BirthSky, { ...base, layout: layoutOf(390, 844) });
    const hint = container.querySelector('.sky-drag-hint');
    if (!hint) throw new Error('the hint is drawn');
    await expect.poll(() => holeOver(container, hint)).toBeDefined();

    const sky = container.querySelector('svg');
    sky?.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: 200, buttons: 1, bubbles: true }));
    sky?.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 150, buttons: 1, bubbles: true }));

    await expect.poll(() => holeOver(container, hint), { timeout: 3000 }).toBeUndefined();
  });
});
