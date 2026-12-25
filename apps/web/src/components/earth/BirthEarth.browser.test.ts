import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { Earth } from '../../lib/earth/earth-session';
import { CHICAGO, EARTH, LISBON, PLACES, TOKYO, tokyoBelonging } from '../../lib/earth/testing';
import BirthEarth from './BirthEarth.svelte';

const clocked = { born: 'Asia/Tokyo', home: 'America/Chicago', one: 'Europe/Lisbon' } as const;
const earth = (report = EARTH.exact): Earth => ({
  at: new Date('1990-12-30T13:49:32Z'),
  belonging: tokyoBelonging({ report }),
  places: [['born', TOKYO] as const, ['home', CHICAGO] as const, ['one', LISBON] as const].map(([key, place]) => ({
    key,
    name: place.name,
    lat: place.lat,
    lon: place.lon,
    timeZone: clocked[key],
  })),
  lights: PLACES.largest(500),
  life: [],
});
const globe = () => page.getByRole('slider', { name: 'Turn the Earth' });
const said = () => page.getByRole('status');
/** Whether anything is drawn on a canvas. */
const drawn = (selector: string): boolean => {
  const canvas = document.querySelector<HTMLCanvasElement>(selector);
  const data = canvas?.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height).data;
  return data?.some((value, i) => i % 4 === 3 && value > 0) ?? false;
};
const facing = (): number => Number(globe().element().getAttribute('aria-valuenow'));

describe('the Earth at a birth', () => {
  it('draws the globe and says what its lines are', async () => {
    await render(BirthEarth, { earth: earth(), still: true });
    await expect.element(page.getByText(/^the earth as you were born, 10:49.PM in Tokyo$/)).toBeVisible();
    await expect.element(said()).toMatchTextContent(/^Seven lines:/);
    await expect.poll(() => drawn('.globe')).toBe(true);
  });

  it('turns with the arrow keys, which then never turn the page of the book', async () => {
    await render(BirthEarth, { earth: earth(), still: true });
    await expect.poll(facing).not.toBe(0);
    const before = facing();
    let reached: boolean | null = null;
    addEventListener('keydown', (event) => (reached = event.defaultPrevented), { once: true });
    (globe().element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(facing).toBe(before + 12);
    expect(reached).toBe(true);
  });

  it('turns with a drag', async () => {
    await render(BirthEarth, { earth: earth(), still: true });
    await expect.poll(facing).not.toBe(0);
    const before = facing();
    const stage = globe().element();
    const box = stage.getBoundingClientRect();
    const at = (x: number, type: string): PointerEvent =>
      new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: box.left + x, clientY: box.top + 60, button: 0 });
    // A made-up pointer can't be captured, as a real one is.
    stage.setPointerCapture = () => {};
    for (const event of [at(200, 'pointerdown'), at(140, 'pointermove'), at(140, 'pointerup')])
      stage.dispatchEvent(event);
    await expect.poll(facing).toBeGreaterThan(before + 5);
  });

  it('lights a chosen line, says what it is for, and lets it go when chosen again', async () => {
    const { component } = await render(BirthEarth, { earth: earth(), still: true });
    component.choose('mercury');
    await expect.element(said()).toMatchTextContent(/^Mercury was rising everywhere on this line/);
    component.choose('mercury');
    await expect.element(said()).toMatchTextContent(/^Seven lines:/);
  });

  it('stands in a place under the birth moment’s sky, goes on to another, and comes back', async () => {
    await render(BirthEarth, { earth: earth(), still: true });
    // #when the visitor stands in Lisbon
    await userEvent.click(page.getByRole('button', { name: 'Stand in Lisbon' }));
    // #then the same moment is told by Lisbon's clock, and its sky is drawn over the globe
    await expect.element(page.getByText(/^Lisbon, 1:49.PM, the moment you were born$/)).toBeVisible();
    await expect.element(said()).toMatchTextContent(/stood over Lisbon\..+Aries was rising\.$/);
    await expect.poll(() => getComputedStyle(document.querySelector('.sky-there') as Element).opacity).toBe('1');
    expect(getComputedStyle(document.querySelector('.globe') as Element).opacity).toBe('0');
    expect(drawn('.sky-there')).toBe(true);
    // #and daytime there can be lifted off the stars
    await userEvent.click(page.getByRole('button', { name: 'Lift the daylight' }));
    await expect.element(page.getByRole('button', { name: 'Let the daylight back' })).toBeVisible();
    // #when they go on to Tokyo, where it was night, and back to the Earth
    await userEvent.click(page.getByRole('button', { name: 'Tokyo' }));
    await expect.element(page.getByText(/^Tokyo, 10:49.PM, the moment you were born$/)).toBeVisible();
    await expect.element(page.getByRole('button', { name: /daylight/ })).not.toBeInTheDocument();
    await userEvent.click(page.getByRole('button', { name: 'Back to the Earth' }));
    await expect.element(page.getByText(/^the earth as you were born/)).toBeVisible();
    await expect.poll(() => getComputedStyle(document.querySelector('.globe') as Element).opacity).toBe('1');
  });

  it('comes up from the ground when a line is chosen', async () => {
    const { component } = await render(BirthEarth, { earth: earth(), still: true });
    await userEvent.click(page.getByRole('button', { name: 'Stand in Tokyo' }));
    await component.light('venus');
    await expect.element(page.getByText(/^the earth as you were born/)).toBeVisible();
    await expect.element(said()).toMatchTextContent(/^Venus was at its lowest/);
  });

  it('offers no ground to stand on with no birth time, and says why there are no lines', async () => {
    await render(BirthEarth, { earth: earth(EARTH.day), still: true });
    await expect.element(said()).toMatchTextContent(/there are no lines/);
    await expect.element(page.getByRole('button', { name: /^Stand in/ })).not.toBeInTheDocument();
  });

  describe('while its places change', () => {
    /** The globe's places with the ones wondered about changed: each a slot, a place and its clock. */
    const wondering = (...places: [typeof LISBON, string][]): Earth => {
      const slots = ['one', 'two', 'three'] as const;
      const belonging = tokyoBelonging({ places: { home: null, wonder: places.map(([place]) => place) } });
      const clocks = ['Asia/Tokyo', ...places.map(([, zone]) => zone)];
      return {
        ...earth(),
        belonging,
        places: belonging.places.map(({ name, lat, lon }, i) => ({
          key: i === 0 ? 'born' : (slots[i - 1] ?? 'three'),
          name,
          lat,
          lon,
          timeZone: clocks[i] ?? 'UTC',
        })),
      };
    };
    const lisbon: [typeof LISBON, string] = [LISBON, 'Europe/Lisbon'];
    const chicago: [typeof LISBON, string] = [CHICAGO, 'America/Chicago'];
    /** The drawn sky, as a string that changes with it. */
    const skyThere = (): string => document.querySelector<HTMLCanvasElement>('.sky-there')?.toDataURL() ?? '';
    const caption = (words: RegExp) => page.getByText(words);

    it('turns the sky to the new place when the one stood in is changed for another', async () => {
      const { rerender } = await render(BirthEarth, { earth: wondering(lisbon), still: true });
      await userEvent.click(page.getByRole('button', { name: 'Stand in Lisbon' }));
      await expect.element(caption(/^Lisbon, 1:49.PM/)).toBeVisible();
      const overLisbon = skyThere();
      // #when that blank becomes Chicago
      await rerender({ earth: wondering(chicago) });
      // #then the sky is Chicago's too, not only the words
      await expect.element(caption(/^Chicago, 7:49.AM/)).toBeVisible();
      await expect.poll(() => skyThere() !== overLisbon).toBe(true);
    });

    it('turns the sky to a city lived in, when the one stood in becomes that city', async () => {
      const life = [{ name: CHICAGO.name, lat: CHICAGO.lat, lon: CHICAGO.lon }];
      const { rerender } = await render(BirthEarth, { earth: { ...wondering(lisbon), life }, still: true });
      await userEvent.click(page.getByRole('button', { name: 'Stand in Lisbon' }));
      await rerender({ earth: { ...wondering(chicago), life } });
      await expect.element(caption(/^Chicago, 7:49.AM/)).toBeVisible();
    });

    it('names two cities of one name, and one city once', async () => {
      const life = [
        { name: 'Tokyo', lat: 12, lon: 118 },
        { name: 'Tokyo', lat: 35.68, lon: 139.69 },
      ];
      await render(BirthEarth, { earth: { ...wondering(), life }, still: true });
      const named = (): number =>
        [...document.querySelectorAll('.names .mine')].filter((name) => name.textContent === 'Tokyo').length;
      await expect.poll(named).toBe(2);
    });

    it('stays where it stood when an earlier place is taken out, though its blank moves up', async () => {
      const { rerender } = await render(BirthEarth, { earth: wondering(chicago, lisbon), still: true });
      await userEvent.click(page.getByRole('button', { name: 'Stand in Lisbon' }));
      const overLisbon = skyThere();
      await rerender({ earth: wondering(lisbon) });
      await expect.element(caption(/^Lisbon, 1:49.PM/)).toBeVisible();
      expect(skyThere()).toBe(overLisbon);
    });

    it('comes back to the Earth when the place it stood in is taken out', async () => {
      const { rerender } = await render(BirthEarth, { earth: wondering(lisbon, chicago), still: true });
      await userEvent.click(page.getByRole('button', { name: 'Stand in Lisbon' }));
      await rerender({ earth: wondering(chicago) });
      await expect.element(caption(/^the earth as you were born/)).toBeVisible();
    });

    it('shows its lines when a place is named while it is still opening', async () => {
      // #given the globe mid-opening, with motion
      const { rerender } = await render(BirthEarth, { earth: wondering(), still: false });
      await expect.poll(() => drawn('.globe')).toBe(true);
      // #when a place is named, and the globe has turned to it
      await rerender({ earth: wondering(lisbon) });
      await expect.poll(() => Math.abs(facing() - LISBON.lon) < 2, { timeout: 5000 }).toBe(true);
      // #then its lines are named on it, as they are once an opening has played
      await expect
        .poll(() =>
          [...document.querySelectorAll<HTMLElement>('.names .line')].some((name) => name.style.opacity === '1'),
        )
        .toBe(true);
    });
  });

  it('goes to the ground when asked before it was ever on the screen', async () => {
    // #given a globe far below the fold, with motion, so its opening still waits to be seen
    const { component, container } = await render(BirthEarth, { earth: earth(), still: false });
    container.style.marginTop = '4000px';
    scrollTo({ top: 0, behavior: 'instant' });
    // #when a note asks for the sky from Lisbon
    void component.stand('one');
    // #then the globe is brought into view and gives way to that sky
    await expect.element(page.getByText(/^Lisbon, 1:49.PM/)).toBeInViewport();
    await expect
      .poll(() => getComputedStyle(document.querySelector('.sky-there') as Element).opacity, { timeout: 8000 })
      .toBe('1');
  });

  it('plays its opening and its way down, and a line chosen on the way is lit at once', async () => {
    // #given motion is welcome
    const { component } = await render(BirthEarth, { earth: earth(), still: false });
    await expect.poll(() => drawn('.globe')).toBe(true);
    // #when a line is chosen while the globe is still turning in
    component.choose('jupiter');
    await expect.element(said()).toMatchTextContent(/^Jupiter was rising/);
    // #then the globe comes to rest facing it
    await expect.poll(() => facing(), { timeout: 5000 }).not.toBe(0);
    // #and the way down ends on the ground
    await userEvent.click(page.getByRole('button', { name: 'Stand in Lisbon' }));
    await expect
      .poll(() => getComputedStyle(document.querySelector('.sky-there') as Element).opacity, { timeout: 8000 })
      .toBe('1');
  });
});
