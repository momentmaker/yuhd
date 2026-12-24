import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { indexEntries } from '../../lib/saints-and-sages/index-entries';
import { masterPages, undatedMasters } from '../../lib/saints-and-sages/load';
import SaintsIndex from './SaintsIndex.svelte';

async function open(still = true, width = 1280) {
  await page.viewport(width, 900);
  return render(SaintsIndex, { entries: indexEntries(masterPages()), undated: undatedMasters(), still });
}

describe('the Saints & Sages index (the comps’ decisions 1 to 7)', () => {
  it('lists every master oldest first, each entry opening his reading', async () => {
    await open();
    const links = page.getByRole('link', { name: /Lahiri Mahasaya|Sri Yukteswar|Paramahansa Yogananda/ });
    expect(links.elements().map((a) => a.getAttribute('href'))).toEqual([
      '/saints-and-sages/lahiri-mahasaya',
      '/saints-and-sages/sri-yukteswar',
      '/saints-and-sages/yogananda',
    ]);
    await expect.element(page.getByText('The Water That Learned Its Shape')).toBeVisible();
    await expect.element(page.getByText('He was a man of depth before he was a man of display.')).toBeVisible();
    await expect.element(page.getByText('1893 – 1952 · 62 marks, all in his chart')).toBeVisible();
  });

  it('draws every sky on one zodiac once it has its width: twelve ticks each, the Sun named in each', async () => {
    const { container } = await open();
    await expect.poll(() => container.querySelectorAll('.birth-sky .tick').length).toBe(36);
    expect(container.querySelectorAll('.birth-sky .sun-word')).toHaveLength(3);
    expect([...container.querySelectorAll('.signs text')].map((s) => s.textContent)[0]).toBe('aries');
  });

  it('draws an unknown birth time’s Moon as the arc of its day', async () => {
    const { container } = await open();
    await expect.poll(() => container.querySelectorAll('.birth-sky .moon').length).toBe(3);
    expect([...container.querySelectorAll('.birth-sky .moon-word')].map((w) => w.textContent)).toEqual([
      'the Moon, somewhere that day',
      'the Moon, somewhere that day',
    ]);
  });

  it('draws an entry’s constellation when it is hovered or focused, and lights its life on the ruler', async () => {
    const { container } = await open();
    const entry = () => container.querySelector('[data-slug="yogananda"]');
    await userEvent.hover(page.getByRole('link', { name: /Paramahansa Yogananda/ }));
    await expect.poll(() => entry()?.classList.contains('lit')).toBe(true);
    expect(entry()?.querySelectorAll('.arc').length).toBeGreaterThan(2);
    expect(container.querySelector('.lives [data-life="yogananda"]')?.classList.contains('lit')).toBe(true);
    await userEvent.unhover(page.getByRole('link', { name: /Paramahansa Yogananda/ }));
    (container.querySelector('[data-slug="sri-yukteswar"] a') as HTMLAnchorElement).focus();
    await expect
      .poll(() => container.querySelector('[data-slug="sri-yukteswar"]')?.classList.contains('lit'))
      .toBe(true);
  });

  it('closes on the masters the series has no dated birth for, a sky that can’t be drawn', async () => {
    await open();
    await expect.element(page.getByRole('heading', { name: 'Also in the series' })).toBeVisible();
    expect(page.getByText(/No dated birth, so there is no sky to read\./).elements()).toHaveLength(2);
    await expect
      .element(page.getByRole('link', { name: 'His episode (Laozi)' }))
      .toHaveAttribute('href', 'https://walktalkmeditate.com/saints-and-sages/laozi');
  });

  it('shows every sky at once, with nothing arriving, when motion is reduced', async () => {
    const { container } = await open(true);
    expect(container.querySelector('.arriving')).toBeNull();
  });

  it('lets the skies arrive one after another, oldest first, when motion is allowed', async () => {
    const { container } = await open(false);
    await expect.poll(() => container.querySelectorAll('.entry.arrived').length, { timeout: 4000 }).toBe(3);
  });

  it('draws each sky’s path across as it arrives, its bodies coming in to their places', async () => {
    // #given Yogananda's sky, the last to arrive, before it has
    const { container } = await open(false);
    const sky = () => container.querySelector('[data-slug="yogananda"]');
    await expect.poll(() => sky()?.querySelector('.path')).toBeTruthy();
    const path = sky()?.querySelector('.path') as SVGPolylineElement;
    const body = sky()?.querySelector('.body') as SVGCircleElement;
    // #then its path is not yet drawn and its bodies stand off their places
    expect([getComputedStyle(path).strokeDashoffset, getComputedStyle(body).transform === 'none']).toEqual([
      '1px',
      false,
    ]);
    // #when it arrives, its path is drawn across and its bodies settle
    await expect
      .poll(() => [getComputedStyle(path).strokeDashoffset, getComputedStyle(body).transform], { timeout: 5000 })
      .toEqual(['0px', 'none']);
  });

  it('keeps an entry’s constellation dark until its sky has arrived', async () => {
    // #given the skies arriving, and Yogananda's, the last, hovered before it has come
    const { container } = await open(false);
    const sky = () => container.querySelector('[data-slug="yogananda"]');
    await expect.poll(() => sky()?.querySelector('.arc')).toBeTruthy();
    await userEvent.hover(page.getByRole('link', { name: /Paramahansa Yogananda/ }));
    await expect.poll(() => sky()?.classList.contains('lit')).toBe(true);
    // #then, past the time a lit constellation takes to show, it is still waiting for his sky (due at 1.55 s)
    await new Promise((done) => setTimeout(done, 700));
    const arc = sky()?.querySelector('.arc') as SVGPathElement;
    expect({ arrived: sky()?.classList.contains('arrived'), shown: getComputedStyle(arc).opacity }).toEqual({
      arrived: false,
      shown: '0',
    });
  });

  it('keeps an entry’s names dark until its bodies have come to their places, however soon it is hovered (a deferred minor)', async () => {
    // #given Yogananda's sky just arrived, its bodies still gathering to their places (1.4 s), and it hovered at once
    const { container } = await open(false);
    const sky = () => container.querySelector('[data-slug="yogananda"]');
    await expect.poll(() => sky()?.classList.contains('arrived'), { timeout: 3000, interval: 20 }).toBe(true);
    await userEvent.hover(page.getByRole('link', { name: /Paramahansa Yogananda/ }));
    await expect.poll(() => sky()?.classList.contains('lit')).toBe(true);
    // #then, past the 0.9 s a lit name takes to show, the names still wait for the bodies
    await new Promise((done) => setTimeout(done, 1000));
    const name = sky()?.querySelector('.name') as SVGTextElement;
    expect(getComputedStyle(name).fillOpacity).toBe('0');
  });

  it('draws an entry’s constellation along its arcs as it lights, and lets it go as it goes out', async () => {
    // #given the skies settled, Yogananda's constellation not drawn
    const { container } = await open();
    const arc = () => container.querySelector('[data-slug="yogananda"] .arc') as SVGPathElement;
    await expect.poll(() => arc()).toBeTruthy();
    expect(getComputedStyle(arc()).strokeDashoffset).toBe('1px');
    // #when his entry lights, its arcs draw to their ends
    await userEvent.hover(page.getByRole('link', { name: /Paramahansa Yogananda/ }));
    await expect.poll(() => getComputedStyle(arc()).strokeDashoffset, { timeout: 3000 }).toBe('0px');
    // #then, as it goes out, they fade
    await userEvent.unhover(page.getByRole('link', { name: /Paramahansa Yogananda/ }));
    await expect.poll(() => getComputedStyle(arc()).opacity, { timeout: 3000 }).toBe('0');
  });

  it('keeps a focused entry lit as the pointer passes over it and away', async () => {
    // #given Sri Yukteswar's entry reached by keyboard
    const { container } = await open();
    const lit = () => container.querySelector('[data-slug="sri-yukteswar"]')?.classList.contains('lit');
    (container.querySelector('[data-slug="sri-yukteswar"] a') as HTMLAnchorElement).focus();
    await expect.poll(lit).toBe(true);
    // #when the pointer passes over it and leaves for a part of the page that lights nothing
    await userEvent.hover(page.getByRole('link', { name: /Sri Yukteswar/ }));
    await userEvent.hover(page.getByRole('heading', { name: 'Also in the series' }));
    await new Promise((done) => setTimeout(done, 150));
    // #then it stays lit, as long as it holds the focus
    expect(lit()).toBe(true);
  });

  it('names the signs at a contrast a reader can make out, 4.5 to 1 on the night ground', async () => {
    const { container } = await open();
    await expect.poll(() => container.querySelector('.signs text')).toBeTruthy();
    const [r = 0, g = 0, b = 0, a = 1] = (
      getComputedStyle(container.querySelector('.signs text') as Element).fill.match(/[\d.]+/g) ?? []
    ).map(Number);
    const ground = [5, 5, 7];
    const channel = (c: number) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (rgb: number[]) =>
      0.2126 * channel(rgb[0] ?? 0) + 0.7152 * channel(rgb[1] ?? 0) + 0.0722 * channel(rgb[2] ?? 0);
    const mixed = [r, g, b].map((c, i) => a * c + (1 - a) * (ground[i] ?? 0));
    expect((luminance(mixed) + 0.05) / (luminance(ground) + 0.05)).toBeGreaterThanOrEqual(4.5);
  });

  it('names the signs in three letters and the Moon’s day shortly on a phone', async () => {
    const { container } = await open(true, 390);
    await expect.poll(() => [...container.querySelectorAll('.signs text')].map((s) => s.textContent)[0]).toBe('ari');
    expect([...container.querySelectorAll('.birth-sky .moon-word')].map((w) => w.textContent)[0]).toBe(
      'the Moon, that day',
    );
  });
});

describe('the index with a master who is she (a deferred minor)', () => {
  it('counts the marks in her chart, and speaks of all the masters without his', async () => {
    // #given the masters, one of them she
    const entries = indexEntries(masterPages()).map((e, i) => (i === 0 ? { ...e, pronoun: 'she' as const } : e));
    render(SaintsIndex, { entries, undated: undatedMasters(), still: true });
    // #then her entry counts marks in her chart, and the lede names no one's pronoun
    await expect.element(page.getByText(/in her chart$/).first()).toBeVisible();
    await expect.element(page.getByText(/each written blind from the sky of the master’s birth/)).toBeVisible();
  });
});
