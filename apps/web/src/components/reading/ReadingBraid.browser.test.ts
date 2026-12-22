import '../../styles/global.css';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ReadingBraid from './ReadingBraid.svelte';

const mark = (tradition: string, status = 'found') =>
  `<button type="button" class="pt" data-status="${status}"><svg data-tradition="${tradition}"></svg></button>`;

/** A gutter beside a page of three paragraphs: one tradition, then two, then a tag not in the chart beside one. */
function book(): HTMLElement {
  const row = document.body.appendChild(document.createElement('div'));
  row.dataset.testBook = '';
  row.style.cssText = 'display:grid;grid-template-columns:64px 600px;align-items:start';
  const gutter = row.appendChild(document.createElement('div'));
  row.insertAdjacentHTML(
    'beforeend',
    `<article class="leaf"><div class="prose">
      <p style="margin:0 0 200px">One ${mark('hd')}.</p>
      <p style="margin:0 0 200px">Two ${mark('hd')} ${mark('jy')}.</p>
      <p style="margin:0">Three ${mark('bz')} ${mark('jy', 'not-in-chart')}.</p>
    </div></article>`,
  );
  return gutter;
}

afterEach(() => {
  for (const node of document.querySelectorAll('[data-test-book]')) node.remove();
});

describe('the braid in the gutter', () => {
  it('knots at the paragraph whose found tags draw on two traditions, level with it', async () => {
    const target = book();
    const { container } = await render(ReadingBraid, { target, props: { redraw: 0, phone: false } });
    await expect.poll(() => container.querySelectorAll('[data-knot]').length).toBe(1);
    const knot = container.querySelector('[data-knot]')?.getBoundingClientRect();
    const second = document.querySelectorAll('.leaf p')[1]?.getBoundingClientRect();
    expect(
      Math.abs((knot?.top ?? 0) + (knot?.height ?? 0) / 2 - ((second?.top ?? 0) + (second?.height ?? 0) / 2)),
    ).toBeLessThan(2);
  });

  it('heads each strand with its tradition’s mark on a desktop, and leaves the marks off on a phone', async () => {
    const desktop = await render(ReadingBraid, { target: book(), props: { redraw: 0, phone: false } });
    await expect.poll(() => desktop.container.querySelectorAll('[data-strand]').length).toBe(3);
    expect(desktop.container.querySelectorAll('[data-tradition]').length).toBe(3);
    const phone = await render(ReadingBraid, { target: book(), props: { redraw: 0, phone: true } });
    await expect.poll(() => phone.container.querySelectorAll('[data-strand]').length).toBe(3);
    expect(phone.container.querySelectorAll('[data-tradition]').length).toBe(0);
  });
});
