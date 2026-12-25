import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { PLACES } from '../../lib/earth/testing';
import type { PlaceRef, RequestPlaces } from '../../lib/reading/menu';
import PlaceSentence from './PlaceSentence.svelte';

const search = async (query: string) => PLACES.search(query);
/** A city as the list has it. */
function listed(query: string): PlaceRef {
  const [place] = PLACES.search(query);
  if (!place) throw new Error(`no ${query}`);
  return { name: place.name, label: place.label, lat: place.lat, lon: place.lon };
}
const [CHICAGO, LISBON, LOS_ANGELES, TOKYO] = [
  listed('chicago'),
  listed('lisbon'),
  listed('los angeles'),
  listed('tokyo'),
];
const NONE: RequestPlaces = { home: null, wonder: [] };

async function open(places: RequestPlaces = NONE, find: typeof search = search) {
  const onchange = vi.fn<(places: RequestPlaces) => void>();
  const screen = await render(PlaceSentence, { places, onchange, search: find });
  onchange.mockImplementation((next) => void screen.rerender({ places: next }));
  return onchange;
}
const home = () => page.getByRole('combobox', { name: 'Where you live' });
const wonder = () => page.getByRole('combobox', { name: 'A place you wonder about', exact: true });

describe('the place sentence', () => {
  it('takes a city picked from the list with the mouse', async () => {
    const onchange = await open();
    // #when a city is typed and picked
    await userEvent.click(home());
    await userEvent.type(home(), 'chicago');
    await userEvent.click(page.getByRole('option', { name: 'Chicago, Illinois, United States' }));
    // #then it is home, by its name, with its coordinates
    expect(onchange).toHaveBeenLastCalledWith({ home: CHICAGO, wonder: [] });
    await expect.element(home()).toHaveValue('Chicago');
    await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
  });

  it('takes a city with the keyboard alone', async () => {
    const onchange = await open();
    await userEvent.click(wonder());
    await userEvent.type(wonder(), 'lisbon');
    await expect.element(page.getByRole('option', { name: 'Lisbon, Portugal' })).toBeVisible();
    await userEvent.keyboard('{ArrowDown}');
    await expect
      .element(page.getByRole('option', { name: 'Lisbon, Portugal' }))
      .toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Enter}');
    expect(onchange).toHaveBeenLastCalledWith({ home: null, wonder: [LISBON] });
  });

  it('takes up to three places to wonder about, one after another', async () => {
    // #given two already
    const onchange = await open({ home: null, wonder: [LISBON, CHICAGO] });
    // #when another is added
    await userEvent.click(page.getByRole('button', { name: 'Add another' }));
    const third = page.getByRole('combobox', { name: 'Another place you wonder about' }).last();
    await expect.element(third).toHaveFocus();
    await userEvent.type(third, 'los angeles');
    await userEvent.click(page.getByRole('option', { name: LOS_ANGELES.label }));
    // #then there are three, and no more are offered
    expect(onchange.mock.lastCall?.[0].wonder.map(({ name }) => name)).toEqual(['Lisbon', 'Chicago', 'Los Angeles']);
    await expect.element(page.getByRole('button', { name: 'Add another' })).not.toBeInTheDocument();
  });

  it('lets a place go when its blank is emptied', async () => {
    const onchange = await open({ home: CHICAGO, wonder: [LISBON, TOKYO] });
    await userEvent.clear(wonder());
    await userEvent.tab();
    expect(onchange).toHaveBeenLastCalledWith({ home: CHICAGO, wonder: [TOKYO] });
  });

  it('keeps the city it had when another was only half typed, and says how to change it', async () => {
    const onchange = await open({ home: CHICAGO, wonder: [] });
    await userEvent.fill(home(), 'lisb');
    await userEvent.tab();
    expect(onchange).not.toHaveBeenCalled();
    await expect.element(home()).toHaveValue('Chicago');
    await expect.element(page.getByText('Pick a city from the list to add it.')).toBeVisible();
  });

  it('never holds the same place twice', async () => {
    const onchange = await open({ home: null, wonder: [LISBON] });
    await userEvent.click(page.getByRole('button', { name: 'Add another' }));
    await userEvent.type(page.getByRole('combobox', { name: 'Another place you wonder about' }), 'lisbon');
    await userEvent.click(page.getByRole('option', { name: 'Lisbon, Portugal' }));
    expect(onchange).not.toHaveBeenCalled();
    await expect.element(page.getByText('Lisbon is already here.')).toBeVisible();
  });

  it('keeps the place a blank had when another already here is picked for it', async () => {
    // #given two places, the first about to become the second
    const onchange = await open({ home: null, wonder: [LISBON, TOKYO] });
    await userEvent.fill(wonder(), 'tokyo');
    await userEvent.click(page.getByRole('option', { name: 'Tokyo, Japan' }));
    await expect.element(page.getByText('Tokyo is already here.')).toBeVisible();
    // #when the visitor goes on
    await userEvent.tab();
    // #then both are still there
    expect(onchange).not.toHaveBeenCalled();
    await expect.element(wonder()).toHaveValue('Lisbon');
  });

  it('says when the list of places did not load, and tries again on the next letter', async () => {
    const find = vi.fn(search).mockRejectedValueOnce(new Error('offline'));
    await open(NONE, find);
    await userEvent.click(home());
    await userEvent.keyboard('t');
    await expect.element(page.getByText("Places didn't load. Check your connection and type again.")).toBeVisible();
    await userEvent.keyboard('okyo');
    await expect.element(page.getByRole('option', { name: 'Tokyo, Japan' })).toBeVisible();
  });
});
