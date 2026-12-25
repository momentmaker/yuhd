import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { PLACES } from '../../lib/earth/testing';
import type { Lived, PlaceRef, RequestPlaces } from '../../lib/reading/menu';
import LivedPlaces from './LivedPlaces.svelte';

function listed(query: string): PlaceRef {
  const [place] = PLACES.search(query);
  if (!place) throw new Error(`no ${query}`);
  return { name: place.name, label: place.label, lat: place.lat, lon: place.lon };
}
const [CHICAGO, LISBON] = [listed('chicago'), listed('lisbon')];
const NONE: RequestPlaces = { home: null, wonder: [] };

const TOKYO = listed('tokyo');
async function open(places: RequestPlaces = NONE, born: PlaceRef = TOKYO) {
  const onchange = vi.fn<(lived: Lived | undefined) => void>();
  const shown = await render(LivedPlaces, {
    places,
    born,
    years: { first: 1990, last: 2026 },
    search: async (query: string) => PLACES.search(query),
    onchange,
  });
  return { onchange, shown };
}
const add = () => page.getByRole('button', { name: 'Add places you’ve lived' });
const city = () => page.getByRole('combobox', { name: 'A city you’ve lived in' });
const from = () => page.getByRole('textbox', { name: 'From which year' });
const to = () => page.getByRole('textbox', { name: 'To which year' });
const felt = (name: string) => page.getByRole('radio', { name });

async function live(name: string, begins: string, ends: string, nth = 0): Promise<void> {
  await userEvent.type(city().nth(nth), name);
  await page.getByRole('option').first().click();
  await from().nth(nth).fill(begins);
  await to().nth(nth).fill(ends);
  await userEvent.tab();
}

describe('places lived in', () => {
  it('opens on one row only when asked, ready for its city', async () => {
    await open();
    await expect.element(city()).not.toBeInTheDocument();
    await add().click();
    await expect.element(city()).toHaveFocus();
  });

  it('takes a city with its years, and says nothing of one half filled', async () => {
    const { onchange } = await open();
    await add().click();
    await userEvent.type(city(), 'chicago');
    await page.getByRole('option').first().click();
    await from().fill('2004');
    expect(onchange.mock.calls.every(([lived]) => lived === undefined)).toBe(true);
    await to().fill('2012');
    await userEvent.tab();
    expect(onchange).toHaveBeenLastCalledWith({ stays: [{ ...CHICAGO, from: 2004, to: 2012 }] });
  });

  it.each([
    ['years the wrong way round', '2012', '2004', 'The second year comes before the first.'],
    ['a year before the birth', '1950', '2004', 'Use years from 1990 to 2026.'],
    ['a year that isn’t one', '20', '2004', 'Use years from 1990 to 2026.'],
  ])('asks for %s to be put right, and keeps it out of the prompt', async (_, begins, ends, says) => {
    const { onchange } = await open();
    await add().click();
    await live('chicago', begins, ends);
    await expect.element(page.getByText(says)).toBeVisible();
    expect(onchange.mock.calls.every(([lived]) => lived === undefined)).toBe(true);
  });

  it('asks which felt most like home before anything is shown of them, and takes no answer as one', async () => {
    const { onchange } = await open({ home: LISBON, wonder: [] });
    await add().click();
    await live('chicago', '2004', '2012');
    // #then it offers each of their places, none chosen for them
    for (const name of ['Tokyo', 'Lisbon', 'Chicago', 'I can’t say']) {
      await expect.element(felt(name)).not.toBeChecked();
    }
    expect(onchange.mock.lastCall?.[0]).not.toHaveProperty('felt');
    await page.getByText('Chicago', { exact: true }).last().click();
    expect(onchange.mock.lastCall?.[0]?.felt).toBe('lived1');
    await page.getByText('I can’t say').click();
    expect(onchange.mock.lastCall?.[0]?.felt).toBeNull();
  });

  it('keeps the answer with its city when an earlier one is taken out, and asks again when it goes itself', async () => {
    const stays = [
      { ...CHICAGO, from: 2004, to: 2012 },
      { ...LISBON, from: 2012, to: 2018 },
    ];
    const { onchange } = await open({ ...NONE, lived: { stays, felt: 'lived2' } });
    await expect.element(felt('Lisbon')).toBeChecked();
    await page.getByRole('button', { name: 'Take out Chicago' }).click();
    expect(onchange).toHaveBeenLastCalledWith({ stays: [stays[1]], felt: 'lived1' });
    await page.getByRole('button', { name: 'Take out Lisbon' }).click();
    expect(onchange).toHaveBeenLastCalledWith(undefined);
    await expect.element(add()).toBeVisible();
  });

  it('keeps the answer while a year is put right', async () => {
    const stays = [
      { ...CHICAGO, from: 2004, to: 2012 },
      { ...LISBON, from: 2012, to: 2018 },
    ];
    const { onchange } = await open({ ...NONE, lived: { stays, felt: 'lived1' } });
    // #when a year is taken back by a digit
    await to().first().fill('201');
    // #then the answer waits with its city, and isn't told as one they can't say
    expect(onchange.mock.lastCall?.[0]).toEqual({ stays: [stays[1]] });
    await to().first().fill('2013');
    expect(onchange).toHaveBeenLastCalledWith({ stays: [{ ...stays[0], to: 2013 }, stays[1]], felt: 'lived1' });
    await expect.element(felt('Chicago')).toBeChecked();
  });

  it('keeps “I can’t say” while the only city’s year is put right', async () => {
    const stay = { ...CHICAGO, from: 2004, to: 2012 };
    const { onchange } = await open({ ...NONE, lived: { stays: [stay], felt: null } });
    await to().fill('201');
    expect(onchange).toHaveBeenLastCalledWith(undefined);
    await to().fill('2013');
    expect(onchange).toHaveBeenLastCalledWith({ stays: [{ ...stay, to: 2013 }], felt: null });
  });

  it('tells two cities of one name apart, and a city from itself never', async () => {
    const maine = { name: 'Portland', label: 'Portland, Maine, United States', lat: 43.66, lon: -70.26 };
    const oregon = { name: 'Portland', label: 'Portland, Oregon, United States', lat: 45.52, lon: -122.68 };
    const stays = [
      { ...oregon, from: 2010, to: 2018 },
      { ...LISBON, from: 2018, to: 2020 },
    ];
    const { onchange } = await open({ home: LISBON, wonder: [], lived: { stays } }, maine);
    expect(
      page
        .getByRole('radio')
        .elements()
        .map((radio) => radio.parentElement?.textContent?.trim()),
    ).toEqual(['Portland (where you were born)', 'Lisbon', 'Portland (2010 to 2018)', 'I can’t say']);
    await page.getByText('Portland (2010 to 2018)').click();
    expect(onchange.mock.lastCall?.[0]?.felt).toBe('lived1');
    await expect.element(felt('Portland (where you were born)')).not.toBeChecked();
  });

  it('asks again when the city that was the answer becomes another city', async () => {
    const stays = [{ ...CHICAGO, from: 2004, to: 2012 }];
    const { onchange } = await open({ ...NONE, lived: { stays, felt: 'lived1' } });
    await userEvent.fill(city(), 'lisbon');
    await page.getByRole('option').first().click();
    await expect.element(felt('Lisbon')).not.toBeChecked();
    expect(onchange).toHaveBeenLastCalledWith({ stays: [{ ...LISBON, from: 2004, to: 2012 }] });
  });

  it.each([
    ['another city', LISBON],
    ['no city', null],
  ])('asks again when the home that was the answer becomes %s', async (_, home) => {
    const lived: Lived = { stays: [{ ...CHICAGO, from: 2004, to: 2012 }], felt: 'home' };
    const dhaka = listed('dhaka');
    const { onchange, shown } = await open({ home: dhaka, wonder: [], lived });
    await expect.element(felt('Dhaka')).toBeChecked();
    await shown.rerender({ places: { home, wonder: [], lived: { stays: lived.stays } } });
    await expect.poll(() => onchange.mock.lastCall).toEqual([{ stays: lived.stays }]);
    for (const radio of page.getByRole('radio').elements()) expect(radio).not.toBeChecked();
  });

  it('takes up to six', async () => {
    const stays = Array.from({ length: 5 }, (_, i) => ({ ...CHICAGO, from: 1990 + i, to: 1990 + i }));
    await open({ ...NONE, lived: { stays, felt: null } });
    await page.getByRole('button', { name: 'Add another city' }).click();
    await live('lisbon', '2000', '2001', 5);
    await expect.element(page.getByRole('button', { name: 'Add another city' })).not.toBeInTheDocument();
  });
});
