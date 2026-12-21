import '@fontsource-variable/ysabeau';
import '@fontsource-variable/ysabeau/wght-italic.css';
import '@fontsource-variable/ysabeau-sc';
import '../../styles/global.css';
import { createRawSnippet } from 'svelte';
import { afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { birthSky, eclipticPositions, skyMoment, skyRequest } from '../../lib/chart/birth-sky';
import { skyLayout } from '../../lib/chart/sky-view';
import { EXACT, positionsAt } from '../../lib/chart/testing';
import BirthSky from './BirthSky.svelte';
import ThreadsLayer from './ThreadsLayer.svelte';

const FACES = ['italic 20px "Ysabeau Variable"', '20px "Ysabeau Variable"', '13px "Ysabeau SC Variable"'];

beforeAll(async () => {
  await page.viewport(1440, 900);
  await Promise.all(FACES.map((face) => document.fonts.load(face)));
});

// Safari and iOS before 17.4 have no checkVisibility: the sky and the threads still part around words there.
beforeEach(() => {
  const original = Element.prototype.checkVisibility;
  Reflect.deleteProperty(Element.prototype, 'checkVisibility');
  onTestFinished(() => {
    Element.prototype.checkVisibility = original;
  });
});

afterEach(() => {
  document.body.replaceChildren();
});

/** The hole a word's text is parted around in a mask, if there is one, measured from `corner`. */
function holeOver(holes: Iterable<Element>, word: Element | null, corner = { left: 0, top: 0 }): Element | undefined {
  if (!word) throw new Error('the word is placed');
  const range = document.createRange();
  range.selectNodeContents(word);
  const text = range.getBoundingClientRect();
  return [...holes].find(
    (hole) =>
      Math.abs(Number(hole.getAttribute('x')) - (text.left - corner.left - 10)) < 1 &&
      Math.abs(Number(hole.getAttribute('y')) - (text.top - corner.top - 4)) < 1,
  );
}

describe('the birth sky, without checkVisibility', () => {
  const request = skyRequest('true');
  const sky = birthSky(
    EXACT.input,
    eclipticPositions(request, positionsAt(skyMoment(EXACT.input).toISOString(), request)),
  );
  const props = {
    sky,
    layout: skyLayout(
      { width: 1440, height: 900 },
      { lat: 35.68, selected: null, failed: false, window: false, pan: 0 },
    ),
    envelope: EXACT,
    selected: 'moon' as const,
    failed: false,
    still: true,
    label: 'The night sky over Tokyo at 10:49 PM on December 30, 1990, facing south.',
    ayanamsa: EXACT.jyotish.ayanamsaDeg,
    onpan: () => {},
  };
  const children = createRawSnippet(() => ({
    render: () => '<p data-sky-text style="position:absolute;top:90px;left:40px;margin:0">Tokyo test</p>',
  }));

  it('parts the arc around the words over the sky', async () => {
    const { container } = await render(BirthSky, { ...props, onselect: () => {}, children });
    const corner = container.querySelector('.sky-hero')?.getBoundingClientRect();
    await expect
      .poll(() =>
        holeOver(
          container.querySelectorAll('[data-mask="sky-parts"] g rect'),
          container.querySelector('[data-sky-text]'),
          corner,
        ),
      )
      .toBeDefined();
  });

  it('selects a body tapped in the sky, and rings it once it is selected', async () => {
    const onselect = vi.fn();
    const { container, rerender } = await render(BirthSky, { ...props, onselect, children });
    container.querySelector('circle[data-body="mars"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(onselect).toHaveBeenCalledWith('mars');

    await rerender({ selected: 'mars' });

    expect(container.querySelector('[data-marker="mars"]')).not.toBeNull();
  });
});

describe('the threads, without checkVisibility', () => {
  it('part around a word below the sky that a thread crosses', async () => {
    const holder = document.createElement('div');
    holder.innerHTML = `
      <div id="hero" style="position:absolute;top:0;left:0;width:800px;height:400px"></div>
      <div data-thread="reading" style="position:absolute;top:500px;left:40px;width:200px;height:40px"></div>
      <span data-thread-part style="position:absolute;top:338px;left:196px;font-size:16px">Type</span>`;
    document.body.append(holder);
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
    await expect
      .poll(() =>
        holeOver(
          container.querySelectorAll('[data-mask="thread-parts"] g rect'),
          holder.querySelector('[data-thread-part]'),
        ),
      )
      .toBeDefined();
  });
});
