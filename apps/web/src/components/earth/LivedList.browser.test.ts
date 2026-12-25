import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { CHICAGO, EARTH, LOS_ANGELES, tokyoBelonging } from '../../lib/earth/testing';
import LivedList from './LivedList.svelte';

const DHAKA = { name: 'Dhaka', label: 'Dhaka, Dhaka Division, Bangladesh', lat: 23.71, lon: 90.41 };
const lived = {
  stays: [
    { ...CHICAGO, from: 2010, to: 2015 },
    { ...DHAKA, from: 2015, to: 2019 },
    { ...LOS_ANGELES, from: 2000, to: 2010 },
  ],
  felt: 'lived1' as const,
};
const belonging = (report = EARTH.exact) => tokyoBelonging({ report, places: { home: null, wonder: [], lived } });

describe('places lived in, in words', () => {
  it('leads with the line and chapter of one planet, then the rest as they were lived', async () => {
    await render(LivedList, { belonging: belonging(), onchoose: vi.fn() });
    const items = page
      .getByRole('listitem')
      .elements()
      .map((item) => item.textContent?.trim().split(',')[0]);
    expect(items).toEqual(['Dhaka', 'Los Angeles', 'Chicago']);
    await expect.element(page.getByText(/about 21 in 100 lives with 3 past cities/)).toBeVisible();
    await expect.element(page.getByText('You said Chicago felt most like home.')).toBeVisible();
  });

  it('says which of two cities of one name felt most like home', async () => {
    const stays = [{ ...DHAKA, name: 'Tokyo', from: 2015, to: 2019 }];
    const places = { home: null, wonder: [], lived: { stays, felt: 'lived1' as const } };
    await render(LivedList, { belonging: tokyoBelonging({ places }), onchoose: vi.fn() });
    await expect.element(page.getByText('You said Tokyo (2015 to 2019) felt most like home.')).toBeVisible();
  });

  it('shows a close line on the globe when asked', async () => {
    const onchoose = vi.fn();
    await render(LivedList, { belonging: belonging(), onchoose });
    await page.getByRole('button', { name: 'Show Jupiter’s line' }).click();
    expect(onchoose).toHaveBeenLastCalledWith('jupiter');
  });

  it('gives no odds for a birth time known within a range, which only an exact one has', async () => {
    await render(LivedList, { belonging: belonging(EARTH.range), onchoose: vi.fn() });
    await expect.element(page.getByText(/in 100 lives/)).not.toBeInTheDocument();
  });
});
