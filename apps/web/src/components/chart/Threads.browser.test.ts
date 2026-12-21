import '@fontsource-variable/ysabeau';
import '@fontsource-variable/ysabeau/wght-italic.css';
import '@fontsource-variable/ysabeau-sc';
import '../../styles/global.css';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { eclipticPositions, skyRequest } from '../../lib/chart/birth-sky';
import { positionsAt } from '../../lib/chart/testing';
import SkyBand from './SkyBand.svelte';
import { svgDefsProblems } from './svg-defs.testing';
import ThreadsLayer from './ThreadsLayer.svelte';

function place(html: string): HTMLElement {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  document.body.append(holder);
  return holder;
}

const FACES = ['16px "Ysabeau Variable"', 'italic 16px "Ysabeau Variable"', '14px "Ysabeau SC Variable"'];

beforeAll(async () => {
  await page.viewport(1440, 900);
  await Promise.all(FACES.map((face) => document.fonts.load(face)));
  for (const face of FACES) expect(document.fonts.check(face), face).toBe(true);
});

afterEach(() => {
  document.body.replaceChildren();
});

/** The hole the threads part around for a word's text, if there is one: its padded box, as textHoles measures it. */
function holeOver(container: HTMLElement, word: Element | null): Element | undefined {
  if (!word) throw new Error('the word is placed');
  const range = document.createRange();
  range.selectNodeContents(word);
  const text = range.getBoundingClientRect();
  return [...container.querySelectorAll('[data-mask="thread-parts"] g rect')].find(
    (hole) =>
      Math.abs(Number(hole.getAttribute('x')) - (text.left - 10)) < 1 &&
      Math.abs(Number(hole.getAttribute('y')) - (text.top - 4)) < 1,
  );
}

const settled = { bandDot: null, bandShown: false, phone: false, still: true, paused: false, redraw: 0 };

describe('the threads', () => {
  it('draws two thread layers on one page, each parting around words by its own mask', async () => {
    // #given two thread layers on one page, over the same hero
    const holder = place('<div id="hero" style="position:absolute;top:0;left:0;width:800px;height:400px"></div>');
    const hero = holder.querySelector<HTMLElement>('#hero');
    await render(ThreadsLayer, { hero, marker: { x: 400, y: 200 }, ...settled });
    await render(ThreadsLayer, { hero, marker: { x: 400, y: 200 }, ...settled });
    // #then neither borrows the other's defs
    expect(svgDefsProblems()).toEqual([]);
  });

  it('run from each reading and each lit placement up to the marked body, parting around the words on the sky', async () => {
    const holder = place(`
      <div id="hero" style="position:absolute;top:0;left:0;width:800px;height:400px">
        <span data-sky-tag style="position:absolute;top:220px;left:360px">Moon</span>
      </div>
      <div data-thread="reading" style="position:absolute;top:500px;left:40px;width:200px;height:40px"></div>
      <div data-thread="reading" style="position:absolute;top:500px;left:300px;width:200px;height:40px"></div>
      <div data-lit="jy" style="position:absolute;top:600px;left:500px;width:8px;height:8px"></div>`);
    const hero = holder.querySelector<HTMLElement>('#hero');
    const { container } = await render(ThreadsLayer, {
      hero,
      marker: { x: 400, y: 200 },
      bandDot: null,
      bandShown: false,
      phone: false,
      still: false,
      paused: false,
      redraw: 0,
    });
    await expect.poll(() => container.querySelectorAll('[data-thread-path]').length).toBe(3);
    expect(container.querySelectorAll('[data-pulse]')).toHaveLength(2);
    expect(container.querySelectorAll('[data-mask="thread-parts"] g rect').length).toBeGreaterThanOrEqual(1);
  });

  it('send no pulses when the page is still', async () => {
    const holder = place(
      '<div id="hero" style="position:absolute;top:0;width:800px;height:400px"></div><div data-thread="reading" style="position:absolute;top:500px;left:40px;width:200px;height:40px"></div>',
    );
    const { container } = await render(ThreadsLayer, {
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 400, y: 200 },
      bandDot: null,
      bandShown: false,
      phone: false,
      still: true,
      paused: false,
      redraw: 0,
    });
    await expect.poll(() => container.querySelectorAll('[data-thread-path]').length).toBe(1);
    expect(container.querySelectorAll('[data-pulse]')).toHaveLength(0);
  });

  it('let a tap through to what is beneath them', async () => {
    const holder = place(
      `<div id="hero" style="position:absolute;top:0;width:800px;height:400px"></div>
       <div data-thread="reading" style="position:absolute;top:500px;left:40px;width:200px;height:40px"></div>
       <button id="under" style="position:absolute;top:500px;left:40px;width:200px;height:40px">Under</button>`,
    );
    const { container } = await render(ThreadsLayer, {
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 400, y: 200 },
      bandDot: null,
      bandShown: false,
      phone: false,
      still: true,
      paused: false,
      redraw: 0,
    });
    await expect.poll(() => container.querySelectorAll('[data-thread-path]').length).toBe(1);
    const under = holder.querySelector<HTMLElement>('#under');
    const onclick = vi.fn();
    under?.addEventListener('click', onclick);
    expect(document.elementFromPoint(100, 520)?.id).toBe('under');
    document.elementFromPoint(100, 520)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onclick).toHaveBeenCalledOnce();
    expect(container.querySelector('svg.chart-threads')).not.toBeNull();
    expect(getComputedStyle(container.querySelector('svg.chart-threads') as Element).pointerEvents).toBe('none');
  });
});

describe('the threads, parting around the chart’s words', () => {
  it('part around a word below the sky that a thread crosses', async () => {
    // The reading's thread curves from (40, 500) up to (400, 200), through (220, 350), across the word.
    const holder = place(`
      <div id="hero" style="position:absolute;top:0;left:0;width:800px;height:400px"></div>
      <div data-thread="reading" style="position:absolute;top:500px;left:40px;width:200px;height:40px"></div>
      <span data-thread-part style="position:absolute;top:338px;left:196px;font-size:16px">Type</span>`);
    const { container } = await render(ThreadsLayer, {
      ...settled,
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 400, y: 200 },
    });
    await expect.poll(() => holeOver(container, holder.querySelector('[data-thread-part]'))).toBeDefined();
  });

  it('hide a thread wholly across a small word’s own box, where the feather alone would leave a trace', async () => {
    const holder = place(`
      <div id="hero" style="position:absolute;top:0;left:0;width:800px;height:400px"></div>
      <div data-thread="reading" style="position:absolute;top:500px;left:40px;width:200px;height:40px"></div>
      <span data-thread-part style="position:absolute;top:344px;left:200px;font-size:9px;letter-spacing:0.16em">SAGITTARIUS</span>`);
    const { container } = await render(ThreadsLayer, {
      ...settled,
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 400, y: 200 },
    });
    const word = holder.querySelector('[data-thread-part]');
    const range = document.createRange();
    if (word) range.selectNodeContents(word);
    const text = range.getBoundingClientRect();
    const hardOver = (): Element | undefined =>
      [...container.querySelectorAll('[data-mask="thread-parts"] rect')].find(
        (hole) =>
          hole.closest('[filter]') === null &&
          Math.abs(Number(hole.getAttribute('x')) - text.left) < 1 &&
          Math.abs(Number(hole.getAttribute('y')) - text.top) < 1 &&
          Math.abs(Number(hole.getAttribute('width')) - text.width) < 1 &&
          Math.abs(Number(hole.getAttribute('height')) - text.height) < 1,
      );
    await expect.poll(hardOver).toBeDefined();
  });

  it('keep the dot each thread starts from whole, though a word beside it parts the thread', async () => {
    const holder = place(`
      <div id="hero" style="position:absolute;top:0;left:0;width:800px;height:400px"></div>
      <div data-lit="jy" style="position:absolute;top:500px;left:200px;width:8px;height:8px"></div>
      <span data-thread-part style="position:absolute;top:494px;left:216px;font-size:16px">Sun</span>`);
    const { container } = await render(ThreadsLayer, {
      ...settled,
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 400, y: 200 },
    });
    await expect.poll(() => holeOver(container, holder.querySelector('[data-thread-part]'))).toBeDefined();
    const dots = [...container.querySelectorAll('circle')].filter((dot) => dot.getAttribute('cx') === '204');
    expect(dots.length).toBeGreaterThan(0);
    expect(dots.filter((dot) => dot.closest('[mask]'))).toEqual([]);
  });

  it('measure no word above the window, though a thread runs up past it', async () => {
    // Scrolled so the marked body is above the window: the thread runs from (40, 500) up to (400, -100).
    const holder = place(`
      <div id="hero" style="position:absolute;top:-300px;left:0;width:800px;height:400px"></div>
      <div data-thread="reading" style="position:absolute;top:500px;left:40px;width:200px;height:40px"></div>
      <span data-thread-part style="position:absolute;top:-120px;left:380px;font-size:16px">Type</span>
      <span data-sky-text style="position:absolute;top:-60px;left:300px;font-size:16px">Tokyo test</span>`);
    const { container } = await render(ThreadsLayer, {
      ...settled,
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 400, y: 200 },
    });
    await expect.poll(() => container.querySelectorAll('[data-thread-path]').length).toBe(1);
    expect(container.querySelectorAll('[data-mask="thread-parts"] g rect')).toHaveLength(0);
  });

  it('measure no word that no thread comes near', async () => {
    const holder = place(`
      <div id="hero" style="position:absolute;top:0;left:0;width:800px;height:400px"></div>
      <div data-thread="reading" style="position:absolute;top:500px;left:40px;width:200px;height:40px"></div>
      <span data-thread-part style="position:absolute;top:800px;left:1100px;font-size:16px">Profile</span>
      <span data-sky-tag style="position:absolute;top:100px;left:1200px;font-size:16px">Moon</span>`);
    const { container } = await render(ThreadsLayer, {
      ...settled,
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 400, y: 200 },
    });
    await expect.poll(() => container.querySelectorAll('[data-thread-path]').length).toBe(1);
    expect(container.querySelectorAll('[data-mask="thread-parts"] g rect')).toHaveLength(0);
  });
});

describe('the threads on a phone', () => {
  it('keep each reading’s rail whole, though it runs up beside the words of the readings above it', async () => {
    // #given two readings stacked on a phone, the first's sentence beside the second's rail up the column's left edge
    const holder = place(`
      <div id="hero" style="position:absolute;top:0;left:0;width:412px;height:300px"></div>
      <div data-thread="reading" style="position:absolute;top:400px;left:20px;width:372px;height:120px">
        <p data-thread-part style="margin:0;padding-top:30px;font-size:20px">Gate 45, line 5 at your birth.</p>
      </div>
      <div data-thread="reading" style="position:absolute;top:560px;left:20px;width:372px;height:120px"></div>`);
    const { container } = await render(ThreadsLayer, {
      ...settled,
      phone: true,
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 200, y: 150 },
    });
    await expect.poll(() => holeOver(container, holder.querySelector('[data-thread-part]'))).toBeDefined();
    // #then over the sentence's part, the mask gives back a strip along the rail, from the first reading to the second
    const whole = [...container.querySelectorAll('[data-mask="thread-parts"] g[fill="#fff"] rect')]
      .map((rect) => ({
        left: Number(rect.getAttribute('x')),
        right: Number(rect.getAttribute('x')) + Number(rect.getAttribute('width')),
        top: Number(rect.getAttribute('y')),
        bottom: Number(rect.getAttribute('y')) + Number(rect.getAttribute('height')),
      }))
      .some((strip) => strip.left <= 8 && strip.right >= 10 && strip.top <= 414 && strip.bottom >= 548);
    expect(whole).toBe(true);
  });
});

describe('the threads, waiting for a chart to gather', () => {
  /** A chart still gathering from stardust, with what a thread starts from inside it. */
  const gathering = (inside: string): HTMLElement =>
    place(`
      <div id="hero" style="position:absolute;top:0;left:0;width:800px;height:400px"></div>
      <div data-gather style="position:absolute;top:500px;left:200px;width:400px;height:300px">${inside}</div>`);

  function gathered(holder: HTMLElement): void {
    const chart = holder.querySelector('[data-gather]');
    chart?.setAttribute('data-gathered', '');
    chart?.dispatchEvent(new Event('gathered', { bubbles: true }));
  }

  it('keep a thread and its dots unseen until the chart it starts from has gathered', async () => {
    // #given a lit placement in a chart that has not gathered yet
    const holder = gathering(
      '<div data-lit="jy" style="position:absolute;top:60px;left:200px;width:8px;height:8px"></div>',
    );
    const { container } = await render(ThreadsLayer, {
      ...settled,
      still: false,
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 400, y: 200 },
    });
    const shown = (): string[] =>
      [...container.querySelectorAll('[data-thread-path], circle')].map((node) => getComputedStyle(node).opacity);
    await expect.poll(() => container.querySelectorAll('[data-thread-path]').length).toBe(1);
    expect(shown()).toEqual(['0', '0', '0']);
    // #when the chart has gathered
    gathered(holder);
    // #then the thread and its dots fade in
    await expect.poll(shown).toEqual(['1', '1', '1']);
  });

  it('send a pulse up a thread only once the thread has faded in', async () => {
    // #given a reading inside a chart that has not gathered yet
    const holder = gathering(
      '<div data-thread="reading" style="position:absolute;top:60px;left:40px;width:200px;height:40px"></div>',
    );
    const { container } = await render(ThreadsLayer, {
      ...settled,
      still: false,
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 400, y: 200 },
    });
    await expect.poll(() => container.querySelectorAll('[data-thread-path]').length).toBe(1);
    expect(container.querySelector('[data-pulse]')).toBeNull();
    // #when the chart has gathered
    gathered(holder);
    // #then the pulse holds back while the thread fades in, then shows
    const pulse = (): Element | null => container.querySelector('[data-pulse]');
    await expect.poll(pulse).not.toBeNull();
    const held = getComputedStyle(pulse() as Element).opacity;
    await expect.poll(() => getComputedStyle(pulse() as Element).opacity).toBe('1');
    expect(held).toBe('0');
  });
});

describe('the threads, paused', () => {
  it('pause and resume their animations with the page', async () => {
    const holder = place('<div id="hero" style="position:absolute;top:0;width:800px;height:400px"></div>');
    const { container, rerender } = await render(ThreadsLayer, {
      hero: holder.querySelector<HTMLElement>('#hero'),
      marker: { x: 400, y: 200 },
      bandDot: null,
      bandShown: false,
      phone: false,
      still: false,
      paused: true,
      redraw: 0,
    });
    const svg = container.querySelector<SVGSVGElement>('svg.chart-threads');
    await expect.poll(() => svg?.animationsPaused()).toBe(true);
    await rerender({ paused: false });
    await expect.poll(() => svg?.animationsPaused()).toBe(false);
  });
});

describe('the sky band', () => {
  const request = skyRequest('true');
  const positions = eclipticPositions(request, positionsAt('1990-12-30T13:49:32Z', request));

  it('shows every body on the Sun’s path once the sky is scrolled past, the lit one ringed', async () => {
    const onselect = vi.fn();
    const { container, rerender } = await render(SkyBand, {
      positions,
      selected: 'sun',
      shown: false,
      width: 1440,
      phone: false,
      still: false,
      onselect,
    });
    expect(container.querySelector('.band')?.classList.contains('show')).toBe(false);
    await rerender({ shown: true });
    expect(container.querySelector('.band')?.classList.contains('show')).toBe(true);
    expect(container.querySelectorAll('[data-band-body]')).toHaveLength(13);
    expect(container.querySelector('.band-name')?.textContent).toBe('the Sun');
    container.querySelector('[data-band-body="moon"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onselect).toHaveBeenCalledWith('moon');
  });

  it('lets a tap through the strip but not through a body', async () => {
    const holder = place(
      '<button id="under" style="position:fixed;top:0;left:0;width:100vw;height:56px">Under</button>',
    );
    const { container } = await render(SkyBand, {
      positions,
      selected: 'sun',
      shown: true,
      width: document.documentElement.clientWidth,
      phone: false,
      still: false,
      onselect: vi.fn(),
    });
    const moon = container.querySelector('[data-band-body="moon"]');
    const box = moon?.getBoundingClientRect();
    if (!box) throw new Error('no moon dot');
    await expect.poll(() => document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)).toBe(moon);
    expect(document.elementFromPoint(5, 50)).toBe(holder.querySelector('#under'));
  });

  it('shows no name while there are no positions', async () => {
    const { container } = await render(SkyBand, {
      positions: null,
      selected: 'sun',
      shown: true,
      width: 1440,
      phone: false,
      still: false,
      onselect: vi.fn(),
    });
    expect(container.querySelector('.band-name')).toBeNull();
  });

  it('slides in at once on a still page', async () => {
    // #given a page asked to hold still
    // #when the band is drawn
    const { container } = await render(SkyBand, {
      positions,
      selected: 'sun',
      shown: false,
      width: 1440,
      phone: false,
      still: true,
      onselect: vi.fn(),
    });
    const band = container.querySelector('.band');
    if (!band) throw new Error('the band is drawn');
    // #then it has no transition to run
    expect(getComputedStyle(band).transitionDuration).toBe('0s');
  });
});
