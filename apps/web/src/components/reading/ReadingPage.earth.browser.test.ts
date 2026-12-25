import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, type FakeEngine, fakeEngine, NOW, profileOf, storeWith, TIMING } from '../../lib/chart/testing';
import { belongingIds } from '../../lib/earth/belonging';
import { CHICAGO, LISBON, PLACES, tokyoBelonging } from '../../lib/earth/testing';
import type { PlaceIndex } from '../../lib/places/places';
import { readingIds } from '../../lib/reading/citations';
import { buildPrompt } from '../../lib/reading/prompt';
import type { ReadingRecord } from '../../lib/reading/record';
import { readingOf } from '../../lib/reading/testing';
import type { Profile } from '../../lib/storage/profiles';
import ReadingPage from './ReadingPage.svelte';

type Options = {
  profile?: Profile;
  readings?: ReadingRecord[];
  engine?: FakeEngine;
  places?: () => Promise<PlaceIndex>;
};
async function openPage(options: Options = {}) {
  const profile = options.profile ?? profileOf(EXACT);
  const store = await storeWith([profile]);
  for (const reading of options.readings ?? []) await store.putReading(reading);
  const copied: string[] = [];
  const places = vi.fn(options.places ?? (async () => PLACES));
  const engine = options.engine ?? fakeEngine();
  await render(ReadingPage, {
    openStore: async () => store,
    engine,
    engineVersion: EXACT.engine.version,
    now: () => NOW,
    still: true,
    hash: () => `#${profile.id}`,
    afterLoad: async () => {},
    copyText: async (text: string) => {
      copied.push(text);
    },
    timeZone: 'UTC',
    meanings: () => {},
    places,
  });
  return { profile, store, copied, places, engine };
}

const LOADED = { timeout: 10_000 };
const belong = () => page.getByRole('button', { name: /^Where you belong/ });
const copy = () => page.getByRole('button', { name: 'Copy prompt' });
const globe = () => page.getByRole('slider', { name: 'Turn the Earth' });
const lines = () => page.getByRole('list', { name: 'Your seven strong lines' });
const said = () => page.getByText(/^(Seven lines:|\S+ was (rising|setting|at its))/);

const BELONGING = tokyoBelonging();
const REQUEST = {
  ticks: ['belong' as const],
  voice: 'gentle' as const,
  question: '',
  child: false,
  places: { home: CHICAGO, wonder: [LISBON] },
};
const TEXT = [
  '# The Far Shore',
  '## The core',
  'You begin things ⟦hd:type:manifestor⟧.',
  '## Where you belong',
  'Mercury speaks for you ⟦sky:strong:mercury⟧, and Lisbon would have given you Aries ⟦jy:rising-at:one:aries⟧.',
].join('\n\n');
/** A kept reading of the Tokyo birth that asked where it belongs. */
const keptReading = (profile: Profile, over: Partial<ReadingRecord> = {}): ReadingRecord =>
  readingOf({
    profileId: profile.id,
    request: REQUEST,
    input: profile.input,
    conventions: profile.conventions,
    prompt: buildPrompt({
      envelope: EXACT,
      timing: TIMING,
      request: REQUEST,
      age: 35,
      today: '2026-12-18',
      timeZone: 'UTC',
      conventions: {},
      returning: false,
      belonging: BELONGING,
    }),
    text: TEXT,
    ids: [...readingIds(EXACT, TIMING), ...belongingIds(BELONGING)],
    ...over,
  });

describe('where you belong, choosing the question', () => {
  it('loads no cities until it is chosen, then draws the globe with the seven lines beside it', async () => {
    const { places } = await openPage();
    await expect.element(copy()).toBeEnabled();
    expect(places).not.toHaveBeenCalled();
    await belong().click();
    await expect.element(globe(), LOADED).toBeVisible();
    expect(lines().getByRole('button').elements()).toHaveLength(7);
    // #and a line chosen in the list is said under the globe
    await lines()
      .getByRole('button', { name: /^Jupiter/ })
      .click();
    await expect.element(said()).toMatchTextContent(/^Jupiter was rising/);
  });

  it('puts a named place on the globe, in the prompt and in what its reading is checked against', async () => {
    const { copied, store, profile, engine } = await openPage();
    await belong().click();
    await expect.element(globe(), LOADED).toBeVisible();
    // #when Lisbon is named
    const wonder = page.getByRole('combobox', { name: 'A place you wonder about' });
    await userEvent.type(wonder, 'lisbon');
    await page.getByRole('option', { name: 'Lisbon, Portugal' }).click();
    await expect.element(page.getByRole('button', { name: 'Stand in Lisbon' })).toBeVisible();
    expect(engine.calls.earth.at(-1)?.places).toHaveLength(2);
    // #and the prompt is copied
    await expect.element(copy()).toBeEnabled();
    await copy().click();
    await expect.element(page.getByText(/^Copied\./)).toBeVisible();
    // #then the prompt carries the lines and Lisbon, and the waiting record its places and every tag it may cite
    expect(copied[0]).toContain('Lisbon, a place they wonder about');
    const [waiting] = await store.readings(profile.id);
    expect(waiting?.request?.places?.wonder.map(({ name }) => name)).toEqual(['Lisbon']);
    const cited = [
      ...(copied[0] ?? '').matchAll(/⟦((?:sky:(?:strong|near|overhead)|jy:rising-at|bz:direction):[^⟧]+)⟧/g),
    ];
    expect(cited.length).toBeGreaterThan(8);
    expect(cited.map(([, id]) => id).filter((id) => id && !waiting?.ids?.includes(id))).toEqual([]);
  });

  it('has nothing to put right once a place to wonder about is picked', async () => {
    await openPage();
    await belong().click();
    await userEvent.type(page.getByRole('combobox', { name: 'A place you wonder about' }), 'lisbon', LOADED);
    await page.getByRole('option', { name: 'Lisbon, Portugal' }).click();
    await expect.element(page.getByRole('button', { name: 'Stand in Lisbon' }), LOADED).toBeVisible();
    await expect.element(page.getByText(/^Both are optional\./)).toBeVisible();
  });

  it('holds the prompt until its map is worked out, so it never goes without one that is a moment away', async () => {
    const engine = fakeEngine();
    await openPage({ engine });
    await expect.element(copy()).toBeEnabled();
    const release = engine.hold();
    await belong().click();
    await expect.element(copy()).toBeDisabled();
    release();
    await expect.element(copy(), LOADED).toBeEnabled();
  });

  it('still asks the question when the cities do not load, and says so, here and in the prompt', async () => {
    // #given the list of cities fails once
    const load = vi.fn<() => Promise<PlaceIndex>>(async () => PLACES).mockRejectedValueOnce(new Error('offline'));
    const { copied } = await openPage({ places: load });
    await belong().click();
    // #then the page says so, and the prompt can be copied, with no line in it
    await expect.element(page.getByText(/The lines of your birth sky couldn’t be drawn/)).toBeVisible();
    await copy().click();
    await expect.poll(() => copied.length).toBe(1);
    expect(copied[0]).toContain("couldn't be worked out this time");
    expect(copied[0]).not.toContain('⟦sky:strong');
    // #when it is tried again
    await page.getByRole('button', { name: 'Try again' }).click();
    // #then the globe is drawn
    await expect.element(globe(), LOADED).toBeVisible();
  });
});

const DHAKA = { name: 'Dhaka', label: 'Dhaka, Dhaka Division, Bangladesh', lat: 23.71, lon: 90.41 };
const LIVED = { stays: [{ ...DHAKA, from: 2015, to: 2019 }], felt: 'lived1' as const };
const livedList = () => page.getByRole('list', { name: 'Places you’ve lived' });

describe('places lived in', () => {
  it('are told only once the visitor has said which felt most like home, and go with the prompt', async () => {
    const { copied, store, profile } = await openPage();
    await belong().click();
    await page.getByRole('button', { name: 'Add places you’ve lived' }).click();
    await userEvent.type(page.getByRole('combobox', { name: 'A city you’ve lived in' }), 'dhaka');
    await page.getByRole('option').first().click();
    await page.getByRole('textbox', { name: 'From which year' }).fill('2015');
    await page.getByRole('textbox', { name: 'To which year' }).fill('2019');
    // #then the question comes first
    await expect.element(page.getByText('Which felt most like home?')).toBeVisible();
    await expect.element(livedList()).not.toBeInTheDocument();
    await page.getByRole('group', { name: 'Which felt most like home?' }).getByText('Dhaka').click();
    // #and its answer brings the line and the chapter that met there
    await expect.element(livedList(), LOADED).toMatchTextContent(/in your Jupiter chapter, and Jupiter’s line runs/);
    await expect.element(copy()).toBeEnabled();
    await copy().click();
    await expect.poll(() => copied.length).toBe(1);
    expect(copied[0]).toContain('they say Dhaka felt most like home');
    const [waiting] = await store.readings(profile.id);
    expect(waiting?.request?.places?.lived).toMatchObject({
      stays: [{ name: 'Dhaka', from: 2015, to: 2019 }],
      felt: 'lived1',
    });
    expect(waiting?.ids).toContain('sky:near:lived1:jupiter');
  });

  it('ask again when the home that felt most like it is taken out, so the request stays one yuhd can read', async () => {
    const profile = profileOf(EXACT);
    const places = { home: CHICAGO, wonder: [], lived: { ...LIVED, felt: 'home' as const } };
    const { copied, store } = await openPage({
      profile,
      readings: [keptReading(profile, { request: { ...REQUEST, places } })],
    });
    await page.getByRole('button', { name: 'A new reading' }).click();
    await belong().click();
    await expect.element(page.getByRole('radio', { name: 'Chicago' }), LOADED).toBeChecked();
    // #when home is emptied
    await userEvent.clear(page.getByRole('combobox', { name: 'Where you live' }));
    await userEvent.tab();
    // #then the question waits for an answer again, and the prompt holds none
    await expect.element(page.getByRole('radio', { name: 'Chicago' })).not.toBeInTheDocument();
    await expect.element(livedList()).not.toBeInTheDocument();
    await expect.element(copy()).toBeEnabled();
    await copy().click();
    await expect.poll(() => copied.length).toBe(1);
    expect(copied[0]).not.toContain('felt most like home.');
    const waiting = (await store.readings(profile.id)).find((reading) => reading.state === 'waiting');
    expect(waiting?.request?.places?.home).toBeNull();
    expect(waiting?.request?.places?.lived).not.toHaveProperty('felt');
  });

  it('start a new reading from the last one’s, so no one types them twice', async () => {
    const profile = profileOf(EXACT);
    const places = { home: CHICAGO, wonder: [LISBON], lived: LIVED };
    await openPage({ profile, readings: [keptReading(profile, { request: { ...REQUEST, places } })] });
    await page.getByRole('button', { name: 'A new reading' }).click();
    await belong().click();
    await expect.element(page.getByRole('combobox', { name: 'Where you live' }), LOADED).toHaveValue('Chicago');
    await expect.element(page.getByRole('textbox', { name: 'From which year' })).toHaveValue('2015');
    await expect.element(livedList()).toBeVisible();
    // #when home is emptied, though it is not what felt like home, the rest stays
    await userEvent.clear(page.getByRole('combobox', { name: 'Where you live' }));
    await userEvent.tab();
    await expect.element(livedList()).toBeVisible();
  });

  it('are shown in every new reading they go with, the second as well as the first', async () => {
    // #given a new reading left for a kept one
    const profile = profileOf(EXACT);
    const places = { home: CHICAGO, wonder: [LISBON], lived: LIVED };
    await openPage({ profile, readings: [keptReading(profile, { request: { ...REQUEST, places } })] });
    await page.getByRole('button', { name: 'A new reading' }).click();
    await belong().click();
    await expect.element(livedList(), LOADED).toBeVisible();
    await page.getByRole('button', { name: /^December 18, 2026/ }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The Far Shore' })).toBeVisible();
    // #when another is begun
    await page.getByRole('button', { name: 'A new reading' }).click();
    await belong().click();
    // #then its prompt carries nothing the page doesn't show
    await expect.element(page.getByRole('combobox', { name: 'A city you’ve lived in' }), LOADED).toHaveValue('Dhaka');
    await expect.element(livedList()).toBeVisible();
  });

  it('are asked about again when the question was never answered, and told of only then', async () => {
    const profile = profileOf(EXACT);
    const places = { home: null, wonder: [], lived: { stays: LIVED.stays } };
    await openPage({ profile, readings: [keptReading(profile, { request: { ...REQUEST, places } })] });
    await page.getByRole('button', { name: 'A new reading' }).click();
    await belong().click();
    await expect.element(page.getByRole('radio', { name: 'I can’t say' }), LOADED).not.toBeChecked();
    await expect.element(livedList()).not.toBeInTheDocument();
    await page.getByText('I can’t say').click();
    await expect.element(livedList()).toBeVisible();
  });

  it('are looked back at under the reading’s own words', async () => {
    const profile = profileOf(EXACT);
    const places = { home: CHICAGO, wonder: [LISBON], lived: LIVED };
    await openPage({ profile, readings: [keptReading(profile, { request: { ...REQUEST, places } })] });
    await page.getByRole('button', { name: 'On to Where you belong' }).click();
    await expect.element(livedList(), LOADED).toMatchTextContent(/^\s*Dhaka, 2015 to 2019, in your Jupiter chapter/);
    await page.getByRole('button', { name: 'Show Jupiter’s line' }).click();
    await expect.element(said()).toMatchTextContent(/^Jupiter was rising/);
  });
});

describe('where you belong, in a kept reading', () => {
  const toThePage = async (): Promise<void> => {
    await page.getByRole('button', { name: 'On to Where you belong' }).click();
    await expect.element(globe(), LOADED).toBeVisible();
  };

  it('opens its page with the globe, its words after it and the seven lines below them', async () => {
    const profile = profileOf(EXACT);
    await openPage({ profile, readings: [keptReading(profile)] });
    await toThePage();
    const top = (element: Element): number => element.getBoundingClientRect().top;
    const words = page
      .getByRole('article')
      .getByText(/Mercury speaks for you/)
      .element();
    expect(top(globe().element())).toBeLessThan(top(words));
    expect(top(words)).toBeLessThan(top(lines().element()));
  });

  it('lights the line a claim rests on, and goes to the ground of the place another names', async () => {
    const profile = profileOf(EXACT);
    await openPage({ profile, readings: [keptReading(profile)] });
    await toThePage();
    // #when the claim about Mercury is touched
    await page.getByRole('button', { name: /^The sky: Mercury rising/ }).click();
    // #then its line is lit, and its note says nothing of a chart that now reads otherwise
    await expect.element(said()).toMatchTextContent(/^Mercury was rising/);
    await expect.element(page.getByRole('button', { name: 'See it on the globe' })).toBeVisible();
    await expect.element(page.getByText('Your chart now reads this differently.')).not.toBeInTheDocument();
    // #when the claim about Lisbon is touched, and its sky asked for
    await page.getByRole('button', { name: /Lisbon, a place they wonder about: Aries rising/ }).click();
    await page.getByRole('button', { name: 'See the sky from there' }).click();
    await expect.element(page.getByText(/^Lisbon, 1:49.PM, the moment you were born$/)).toBeVisible();
  });

  it("draws the birth it was written for after the profile's birth is changed", async () => {
    // #given a reading written for Tokyo, and a profile since moved to Chicago
    const before = profileOf(EXACT);
    const chicago = {
      ...before.details.place,
      name: 'Chicago',
      label: 'Chicago, Illinois, United States',
      lat: 41.85,
      lon: -87.65,
    };
    const profile = {
      ...before,
      details: { ...before.details, place: chicago },
      input: { ...before.input, lat: 41.85, lon: -87.65 },
    };
    const { engine } = await openPage({ profile, readings: [keptReading(before)] });
    await toThePage();
    // #then the globe is Tokyo's, by its own name
    expect(engine.calls.earth.at(-1)?.input.lat).toBe(EXACT.input.lat);
    await expect.element(page.getByText(/^the earth as you were born, 10:49.PM in Tokyo$/)).toBeVisible();
    // #and a claim about it is not said to read differently now
    await page.getByRole('button', { name: /^The sky: Mercury rising/ }).click();
    await expect.element(page.getByRole('button', { name: 'See it on the globe' })).toBeVisible();
    await expect.element(page.getByText('Your chart now reads this differently.')).not.toBeInTheDocument();
  });

  it('checks one from a file against its own lines and places', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openPage({
      profile,
      readings: [keptReading(profile, { ids: null, imported: true, prompt: 'Not to be trusted.' })],
    });
    await expect
      .poll(async () => (await store.readings(profile.id))[0]?.ids?.includes('jy:rising-at:one:aries'), LOADED)
      .toBe(true);
    await toThePage();
    await expect.element(page.getByText('not in your chart')).not.toBeInTheDocument();
  });

  it('leaves one from a file unchecked, and shows the charts, when its lines cannot be worked out', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openPage({
      profile,
      readings: [keptReading(profile, { ids: null, imported: true })],
      places: async () => {
        throw new Error('offline');
      },
    });
    await expect.element(page.getByText(/so its tags weren't checked/).first(), LOADED).toBeVisible();
    expect((await store.readings(profile.id))[0]?.ids).toBeNull();
    await page.getByRole('button', { name: 'On to Where you belong' }).click();
    await expect.element(globe()).not.toBeInTheDocument();
    await expect.element(page.getByRole('article').getByText(/Mercury speaks for you/)).toBeVisible();
  });

  it('starts a new reading that asks it from a question about a place', async () => {
    const profile = profileOf(EXACT);
    await openPage({ profile, readings: [keptReading(profile, { request: null, prompt: null })] });
    await page.getByRole('button', { name: 'Your questions' }).click();
    await page.getByRole('textbox', { name: 'Ask about this reading' }).fill('Where should I live?');
    await page.getByRole('button', { name: 'Start one' }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'A new reading' })).toHaveFocus();
    await expect.element(belong()).toHaveAttribute('aria-pressed', 'true');
  });
});
