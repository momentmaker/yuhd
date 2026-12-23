import '../../styles/global.css';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { SkyBody } from '../../lib/chart/links';
import type { Point } from '../../lib/reading/band';
import ReadingThreads from './ReadingThreads.svelte';

const HOMES: ReadonlyMap<SkyBody, Point> = new Map([
  ['moon', { x: 300, y: 30 }],
  ['saturn', { x: 360, y: 40 }],
]);

/** A reading screen with one paragraph holding one mark, and a word in the header where threads bend to the band. */
function screen(mark: { status: string; ids: string; open: boolean }): void {
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div class="reading-screen" data-test-screen>
      <p style="position:absolute;top:70px;left:200px;margin:0">Your chart</p>
      <article class="leaf" style="position:absolute;top:300px;left:40px;width:600px">
        <p style="line-height:32px;margin:0">You build slowly <button type="button" class="pt" aria-expanded="${mark.open}" data-status="${mark.status}" data-ids="${mark.ids}">·</button> and well.</p>
      </article>
    </div>`,
  );
}

const paths = () => [...document.querySelectorAll('[data-reading-thread]')].map((p) => p.getAttribute('d') ?? '');

afterEach(() => {
  for (const node of document.querySelectorAll('[data-test-screen]')) node.remove();
});

describe("an open mark's threads", () => {
  it('runs a thread from the open mark to each of its bodies on the band', async () => {
    // #given an open mark whose tags name the Moon and Saturn
    screen({ status: 'found', ids: 'jy:moon:sign:taurus jy:saturn:sign:capricorn', open: true });
    // #when the threads are drawn
    await render(ReadingThreads, { homes: HOMES, redraw: 0 });
    // #then one thread ends under each body
    await expect.poll(() => paths().map((d) => d.split(', ').at(-1))).toEqual(['300.0 39.0', '360.0 49.0']);
  });

  it('parts around the words a thread crosses on its way up, but not the words of its own line', async () => {
    screen({ status: 'found', ids: 'jy:moon:sign:taurus', open: true });
    const { container } = await render(ReadingThreads, { homes: HOMES, redraw: 0 });
    await expect.poll(paths).toHaveLength(1);
    const holes = [...container.querySelectorAll('[data-mask] g rect')].map((r) => Number(r.getAttribute('y')));
    // #then the header's word is parted around, and the mark's own paragraph, at 300px, is not
    expect(holes.length).toBeGreaterThan(0);
    expect(holes.every((y) => y < 200)).toBe(true);
  });

  it("parts around the band's names, as around the page's words, so a thread never runs through one", async () => {
    // #given the band's name for the Moon, set under its point where the thread climbs to it
    screen({ status: 'found', ids: 'jy:moon:sign:taurus', open: true });
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="band" data-test-screen style="position:absolute;top:0;left:0"><svg width="700" height="64"><text x="300" y="55" text-anchor="middle" font-size="15">Moon</text></svg></div>`,
    );
    // #when the open mark's thread is drawn
    const { container } = await render(ReadingThreads, { homes: HOMES, redraw: 0 });
    await expect.poll(paths).toHaveLength(1);
    // #then the name is one of the holes the thread parts around
    const holes = [...container.querySelectorAll('[data-mask] g rect')].map((r) => ({
      x: Number(r.getAttribute('x')),
      y: Number(r.getAttribute('y')),
    }));
    expect(holes.some((hole) => hole.y > 30 && hole.y < 50 && hole.x > 270 && hole.x < 300)).toBe(true);
  });

  it('draws no thread to a body the band holds off the screen', async () => {
    // #given an open mark naming the Moon, on the screen, and Saturn, which the band holds past its left edge
    screen({ status: 'found', ids: 'jy:moon:sign:taurus jy:saturn:sign:capricorn', open: true });
    const homes: ReadonlyMap<SkyBody, Point> = new Map([
      ['moon', { x: 300, y: 30 }],
      ['saturn', { x: -40, y: 40 }],
    ]);
    await render(ReadingThreads, { homes, redraw: 0 });
    // #then only the Moon's thread is drawn
    await expect.poll(() => paths().map((d) => d.split(', ').at(-1))).toEqual(['300.0 39.0']);
  });

  it('draws nothing for a closed mark, or for a tag not in the chart', async () => {
    screen({ status: 'found', ids: 'jy:moon:sign:taurus', open: false });
    screen({ status: 'not-in-chart', ids: 'jy:mars:sign:aries', open: true });
    await render(ReadingThreads, { homes: HOMES, redraw: 0 });
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(paths()).toEqual([]);
  });
});
