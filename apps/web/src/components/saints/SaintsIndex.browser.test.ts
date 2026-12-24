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

  it('names the signs in three letters and the Moon’s day shortly on a phone', async () => {
    const { container } = await open(true, 390);
    await expect.poll(() => [...container.querySelectorAll('.signs text')].map((s) => s.textContent)[0]).toBe('ari');
    expect([...container.querySelectorAll('.birth-sky .moon-word')].map((w) => w.textContent)[0]).toBe(
      'the Moon, that day',
    );
  });
});
