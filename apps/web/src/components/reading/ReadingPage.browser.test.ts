import '../../styles/global.css';
import { EngineError } from '@yuhd/engine/worker';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
  EXACT,
  EXACT_DETAILS,
  type FakeEngine,
  fakeEngine,
  NOW,
  profileOf,
  storeWith,
  TIMING,
  WINDOW,
  WINDOW_TIMING_2018,
} from '../../lib/chart/testing';
import { readingIds } from '../../lib/reading/citations';
import type { ReadingRecord } from '../../lib/reading/record';
import { readingOf, unzipped } from '../../lib/reading/testing';
import { announce } from '../../lib/storage/device';
import type { Profile, ProfileStore } from '../../lib/storage/profiles';
import { chartImages } from './chart-images';
import ReadingPage from './ReadingPage.svelte';

const IDS = readingIds(EXACT, TIMING);

async function openPage(
  profile: Profile,
  options: {
    readings?: ReadingRecord[];
    engine?: FakeEngine;
    store?: ProfileStore;
    hash?: string;
    still?: boolean;
    meanings?: () => void;
  } = {},
) {
  const store = options.store ?? (await storeWith([profile]));
  for (const reading of options.readings ?? []) await store.putReading(reading);
  const engine = options.engine ?? fakeEngine();
  const copied: string[] = [];
  const downloads: { name: string; file: Blob }[] = [];
  const printPage = vi.fn();
  const navigate = vi.fn();
  const reload = vi.fn();
  const replaceHash = vi.fn();
  let address = options.hash ?? `#${profile.id}`;
  /** Follows a link that changes only the fragment, as the browser does: the address, then `hashchange`. */
  const follow = (fragment: string): void => {
    address = fragment;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  };
  await render(ReadingPage, {
    openStore: async () => store,
    engine,
    engineVersion: EXACT.engine.version,
    now: () => NOW,
    still: options.still ?? true,
    hash: () => address,
    afterLoad: async () => {},
    copyText: async (text: string) => {
      copied.push(text);
    },
    printPage,
    navigate,
    download: (name: string, file: Blob) => {
      downloads.push({ name, file });
    },
    reload,
    replaceHash,
    timeZone: 'UTC',
    meanings: options.meanings ?? (() => {}),
  });
  return { store, engine, copied, downloads, printPage, navigate, reload, replaceHash, follow };
}

describe('the chart meanings on the reading page (3c spec §5, the final review)', () => {
  it('starts loading them once the page has mounted, before any note is opened', async () => {
    const meanings = vi.fn();
    await openPage(profileOf(EXACT), { meanings });
    await expect.poll(() => meanings.mock.calls.length).toBe(1);
  });
});

const kept = (profile: Profile, title: string, createdAt: string) =>
  readingOf({
    profileId: profile.id,
    createdAt,
    keptAt: createdAt,
    text: `# ${title}\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧.`,
    ids: IDS,
  });
const menuHeading = () => page.getByRole('heading', { level: 1, name: 'A new reading' });
const copyButton = () => page.getByRole('button', { name: 'Copy prompt' });
const downloadButton = () => page.getByRole('button', { name: 'Download' });
/** Drawing the three charts takes a moment longer than a page's other answers. */
const DRAWN = { timeout: 15_000 };
const filesOf = async (file: Blob | undefined) => unzipped(new Uint8Array(await (file ?? new Blob()).arrayBuffer()));

describe('the reading page', () => {
  it('opens on the menu for a profile with no reading, and keeps a copied prompt waiting for its reading', async () => {
    // #given a profile with no reading
    const profile = profileOf(EXACT);
    const { store, copied } = await openPage(profile);
    await expect.element(menuHeading()).toBeVisible();
    // #when a question is chosen and the prompt copied, once the charts are worked out
    await page.getByRole('button', { name: /^Your gifts/ }).click();
    await expect.element(copyButton()).toBeEnabled();
    await copyButton().click();
    // #then the prompt is on the clipboard and waits on the device for its reading
    await expect.element(page.getByText(/^Copied\. Paste it into a chat/)).toBeVisible();
    const [waiting] = await store.readings(profile.id);
    expect([
      copied[0]?.startsWith('# A reading of one birth moment'),
      waiting?.state,
      waiting?.request?.ticks,
      waiting?.prompt,
    ]).toEqual([true, 'waiting', ['gifts'], copied[0]]);
  });

  it('downloads the prompt and the three charts, named for the profile and today, and keeps the prompt waiting', async () => {
    // #given a profile with no reading
    const profile = profileOf(EXACT);
    const { store, downloads } = await openPage(profile);
    // #when a question is chosen and the prompt downloaded, once the charts are worked out
    await page.getByRole('button', { name: /^Your gifts/ }).click();
    await expect.element(downloadButton()).toBeEnabled();
    await downloadButton().click();
    await expect.element(page.getByText(/^Saved\. Paste prompt\.md/), DRAWN).toBeVisible();
    // #then the zip holds the prompt that now waits on the device for its reading, and the three charts
    const files = await filesOf(downloads[0]?.file);
    const [waiting] = await store.readings(profile.id);
    expect([
      downloads[0]?.name,
      [...files.keys()],
      new TextDecoder().decode(files.get('prompt.md')),
      waiting?.state,
      waiting?.request?.ticks,
    ]).toEqual([
      'yuhd-reading-tokyo-test-2026-12-18.zip',
      ['prompt.md', 'human-design.png', 'jyotish.png', 'bazi.png'],
      waiting?.prompt,
      'waiting',
      ['gifts'],
    ]);
  });

  it("says so, and keeps nothing waiting, when this browser can't draw the charts for the download", async () => {
    // #given a browser that gives the page no canvas to draw on
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => null);
    try {
      const profile = profileOf(EXACT);
      const { store, downloads } = await openPage(profile);
      await expect.element(downloadButton()).toBeEnabled();
      // #when the prompt is downloaded
      await downloadButton().click();
      // #then the page says so, hands over no file, and keeps no prompt waiting
      await expect.element(page.getByText(/^This browser couldn't draw the charts/), DRAWN).toBeVisible();
      expect([downloads.length, (await store.readings(profile.id)).length]).toEqual([0, 0]);
    } finally {
      getContext.mockRestore();
    }
  });

  it('draws the Jyotish chart in the style chosen on the chart page', async () => {
    // #given the North Indian style, chosen on the chart page
    const profile = profileOf(EXACT);
    const store = await storeWith([profile]);
    await store.setSetting('jyotishStyle', 'north');
    const { downloads } = await openPage(profile, { store });
    // #when the prompt is downloaded
    await expect.element(downloadButton()).toBeEnabled();
    await downloadButton().click();
    await expect.element(page.getByText(/^Saved\./), DRAWN).toBeVisible();
    // #then its Jyotish image is the North Indian chart
    const north = (await chartImages(EXACT, 'north')).find((image) => image.name === 'jyotish.png');
    expect((await filesOf(downloads[0]?.file)).get('jyotish.png')).toEqual(north?.bytes);
  });

  it('opens another profile named after the #, by loading afresh', async () => {
    // #given one profile's readings open, and a second profile on the device
    const first = profileOf(EXACT);
    const second = { ...profileOf(WINDOW), id: crypto.randomUUID() };
    const { reload, follow } = await openPage(first, { store: await storeWith([first, second]) });
    await expect.element(menuHeading()).toBeVisible();
    // #when a link names the second profile after the #
    follow(`#${second.id}`);
    // #then the page loads afresh to open it
    await expect.poll(() => reload.mock.calls.length).toBe(1);
  });

  it('opens a profile named after the # from the page that found no profile', async () => {
    // #given the page opened on a profile this device doesn't hold
    const profile = profileOf(EXACT);
    const { reload, follow } = await openPage(profile, { hash: `#${crypto.randomUUID()}` });
    await expect.element(page.getByRole('heading', { name: "There's no profile here to read." })).toBeVisible();
    // #when the # is changed to a profile it holds
    follow(`#${profile.id}`);
    // #then the page loads afresh to open it
    await expect.poll(() => reload.mock.calls.length).toBe(1);
  });

  it('stays on the open profile when the # names none, as the skip link does, and keeps it in the address', async () => {
    // #given a profile's readings open
    const profile = profileOf(EXACT);
    const { reload, replaceHash, follow } = await openPage(profile);
    await expect.element(menuHeading()).toBeVisible();
    // #when the skip link changes the # to the page's own
    follow('#reading-page');
    // #then nothing reloads, and the address names the profile again, so a reload or a shared link opens it
    await expect.poll(() => replaceHash.mock.calls).toEqual([[`#${profile.id}`]]);
    expect(reload).not.toHaveBeenCalled();
  });

  it('opens on the latest kept reading, and opens an earlier one from the contents', async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, {
      readings: [
        kept(profile, 'The older one', '2026-11-02T10:00:00.000Z'),
        kept(profile, 'The newer one', '2026-12-10T10:00:00.000Z'),
      ],
    });
    await expect.element(page.getByRole('heading', { level: 1, name: 'The newer one' })).toBeVisible();
    await page.getByRole('button', { name: /^December 18, 2026/ }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'The older one' })).toHaveFocus();
  });

  it('opens on the menu when a copied prompt is newer than the latest reading: the visitor is back to paste it', async () => {
    const profile = profileOf(EXACT);
    const waiting = readingOf({
      profileId: profile.id,
      state: 'waiting',
      keptAt: null,
      text: '',
      createdAt: '2026-12-18T09:00:00.000Z',
    });
    await openPage(profile, { readings: [kept(profile, 'The older one', '2026-11-02T10:00:00.000Z'), waiting] });
    await expect.element(menuHeading()).toBeVisible();
  });

  it('keeps a pasted reading as the answer to its prompt, then opens it with a note about keeping a copy', async () => {
    // #given a prompt waiting for its reading
    const profile = profileOf(EXACT);
    const waiting = readingOf({
      profileId: profile.id,
      state: 'waiting',
      keptAt: null,
      text: '',
      ids: IDS,
      createdAt: '2026-12-18T09:00:00.000Z',
    });
    const { store } = await openPage(profile, { readings: [waiting] });
    // #when its reading is pasted, checked and kept
    await page
      .getByRole('textbox', { name: 'The reading, pasted' })
      .fill('# For you\n\n## The core\n\nYou begin ⟦hd:type:manifestor⟧.');
    await page.getByRole('button', { name: 'Check it' }).click();
    await page.getByRole('button', { name: 'Keep it' }).click();
    // #then it opens as a book, says how to keep a copy, and is the waiting prompt's record, kept
    await expect.element(page.getByRole('heading', { level: 1, name: 'For you' })).toHaveFocus();
    await expect.element(page.getByText(/^Kept on this device\./)).toBeVisible();
    const [record] = await store.readings(profile.id);
    expect([record?.id, record?.state]).toEqual([waiting.id, 'kept']);
  });

  it('lights the bodies of the page you are on in the sky band, and follows a turn', async () => {
    // #given a kept reading whose first page cites the Moon and whose second cites Saturn
    const profile = profileOf(EXACT);
    const reading = readingOf({
      profileId: profile.id,
      createdAt: '2026-12-18T10:00:00.000Z',
      keptAt: '2026-12-18T10:00:00.000Z',
      text: '# Two pages\n\n## The core\n\nYou feel things ⟦jy:moon:sign:taurus⟧.\n\n## Your gifts\n\nYou build ⟦jy:saturn:sign:capricorn⟧.',
      ids: IDS,
    });
    await openPage(profile, { readings: [reading] });
    const lit = () => [...document.querySelectorAll('.band [data-body].lit')].map((d) => d.getAttribute('data-body'));
    await expect.poll(lit).toEqual(['moon']);
    // #when the page is turned
    await page.getByRole('button', { name: 'On to Your gifts' }).click();
    // #then the band lights Saturn instead
    await expect.poll(lit).toEqual(['saturn']);
  });

  it('draws a thread from an open mark up to its body on the band, and takes it away when the mark closes', async () => {
    // #given a kept reading citing Saturn
    const profile = profileOf(EXACT);
    const reading = readingOf({
      profileId: profile.id,
      createdAt: '2026-12-18T10:00:00.000Z',
      keptAt: '2026-12-18T10:00:00.000Z',
      text: '# One page\n\n## The core\n\nYou build slowly and well ⟦jy:saturn:sign:capricorn⟧.',
      ids: IDS,
    });
    await openPage(profile, { readings: [reading] });
    await expect.poll(() => document.querySelectorAll('.band [data-body].lit').length).toBe(1);
    const threads = () => document.querySelectorAll('[data-reading-thread]').length;
    // #when its mark is opened, then closed
    const mark = page.getByRole('button', { name: /^Jyotish/ });
    await mark.click();
    await expect.poll(threads).toBe(1);
    await mark.click();
    // #then the thread comes and goes with it
    await expect.poll(threads).toBe(0);
  });

  it("opens page one with the three charts as the reading's key, and the gifts page with its channels", async () => {
    // #given a kept reading of the core and the gifts, as its prompt asked
    const profile = profileOf(EXACT);
    const reading = readingOf({
      profileId: profile.id,
      createdAt: '2026-12-18T10:00:00.000Z',
      keptAt: '2026-12-18T10:00:00.000Z',
      request: { ticks: ['gifts'], voice: 'gentle', question: '', child: false },
      text: '# Two pages\n\n## The core\n\nYou begin ⟦hd:type:manifestor⟧.\n\n## Your gifts\n\nYou go first ⟦hd:channel:1-8⟧.',
      ids: IDS,
    });
    await openPage(profile, { readings: [reading] });
    // #then page one draws the three charts, their names led by their marks
    await expect.poll(() => document.querySelectorAll('.leaf figcaption [data-tradition]').length).toBe(3);
    // #when the page is turned to the gifts
    await page.getByRole('button', { name: 'On to Your gifts' }).click();
    // #then the gifts page draws its channels
    await expect.element(page.getByText('channel 1–8')).toBeInTheDocument();
  });

  it('opens the chapter page with its dashas and luck pillars, and the question page with the question asked', async () => {
    // #given a kept reading of the core, this chapter and a question of their own
    const profile = profileOf(EXACT);
    const reading = readingOf({
      profileId: profile.id,
      createdAt: '2026-12-18T10:00:00.000Z',
      keptAt: '2026-12-18T10:00:00.000Z',
      request: { ticks: ['chapter'], voice: 'gentle', question: 'Why do I keep starting over?', child: false },
      text: '# Three pages\n\n## The core\n\nYou begin.\n\n## This chapter\n\nJupiter ⟦jy:dasha:jupiter⟧.\n\n## The question\n\nBecause.',
      ids: IDS,
    });
    await openPage(profile, { readings: [reading] });
    // #when the chapter page is turned to
    await page.getByRole('button', { name: 'On to This chapter' }).click();
    // #then it shows where the reading stands
    await expect.element(page.getByText('you are here')).toBeInTheDocument();
    // #when the question page is turned to
    await page.getByRole('button', { name: 'On to The question' }).click();
    // #then it opens with the question
    await expect.element(page.getByText('Why do I keep starting over?')).toBeVisible();
  });

  it('sets the sky at birth beside the sky the day the reading was written on its last page, and asks for it only there', async () => {
    // #given a kept reading citing Jupiter's transit
    const profile = profileOf(EXACT);
    const reading = readingOf({
      profileId: profile.id,
      createdAt: '2026-12-18T10:00:00.000Z',
      keptAt: '2026-12-18T10:00:00.000Z',
      text: '# One page\n\n## The core\n\nJupiter moves on ⟦jy:transit:jupiter:cancer⟧.',
      ids: IDS,
    });
    const { engine } = await openPage(profile, { readings: [reading] });
    await expect.poll(() => document.querySelectorAll('.band [data-body]').length).toBeGreaterThan(0);
    const asked = engine.calls.positions.length;
    // #when the last page is turned to
    await page.getByRole('button', { name: 'On to Then and now' }).click();
    // #then the engine is asked once more, and both skies are drawn, Jupiter named in each
    const day = () => document.querySelectorAll('[data-ring="day"] circle.body').length;
    await expect.poll(day).toBeGreaterThan(0);
    expect(engine.calls.positions.length).toBe(asked + 1);
    expect([...document.querySelectorAll('.then text.name')].map((t) => t.textContent)).toEqual(['Jupiter', 'Jupiter']);
  });

  it('knots the braid beside a paragraph that draws on two traditions', async () => {
    // #given a kept reading with one paragraph citing Human Design and Jyotish, and one citing Human Design alone
    const profile = profileOf(EXACT);
    const reading = readingOf({
      profileId: profile.id,
      createdAt: '2026-12-18T10:00:00.000Z',
      keptAt: '2026-12-18T10:00:00.000Z',
      text: '# One page\n\n## The core\n\nYou begin ⟦hd:type:manifestor⟧, and you feel ⟦jy:moon:sign:taurus⟧.\n\nYou say so ⟦hd:center:throat:defined⟧.',
      ids: IDS,
    });
    await openPage(profile, { readings: [reading] });
    // #then the braid knots once, beside the first paragraph
    await expect.poll(() => document.querySelectorAll('[data-knot]').length).toBe(1);
    expect(document.querySelectorAll('[data-strand]').length).toBe(3);
  });

  it('grows the constellation beside the page as the reading is read, and completes it on the last page', async () => {
    // #given a kept reading whose first page cites Saturn and the Moon, and whose second cites Jupiter
    const profile = profileOf(EXACT);
    const reading = readingOf({
      profileId: profile.id,
      createdAt: '2026-12-18T10:00:00.000Z',
      keptAt: '2026-12-18T10:00:00.000Z',
      text: '# Two pages\n\n## The core\n\nSaturn ⟦jy:saturn:sign:capricorn⟧ and the Moon ⟦jy:moon:sign:taurus⟧.\n\n## Your gifts\n\nJupiter ⟦jy:jupiter:sign:cancer⟧.',
      ids: IDS,
    });
    await openPage(profile, { readings: [reading] });
    // #then it starts with two of its three stars
    await expect.element(page.getByText('Its constellation: 2 of 3 stars so far')).toBeInTheDocument();
    // #when the pages are turned, #then it grows, and completes on the last
    await page.getByRole('button', { name: 'On to Your gifts' }).click();
    await expect.element(page.getByText('Its constellation: 3 of 3 stars so far')).toBeInTheDocument();
    await page.getByRole('button', { name: 'On to Then and now' }).click();
    await expect.element(page.getByText('Its constellation, complete')).toBeInTheDocument();
  });

  it("leaves the sky dark and the constellation out when the engine can't place the birth sky, and the reading reads on", async () => {
    // #given an engine that works out the charts but can't place the sky's bodies
    const engine = fakeEngine();
    const run = engine.run.bind(engine);
    engine.run = (job) =>
      run((client) =>
        job({
          ...client,
          positions: async () => {
            throw new EngineError('wasm-load-failed', 'the sky could not be placed');
          },
        }),
      );
    const profile = profileOf(EXACT);
    const reading = readingOf({
      profileId: profile.id,
      createdAt: '2026-12-18T10:00:00.000Z',
      keptAt: '2026-12-18T10:00:00.000Z',
      text: '# One page\n\n## The core\n\nYou feel things deeply ⟦jy:moon:sign:taurus⟧.',
      ids: IDS,
    });
    await openPage(profile, { readings: [reading], engine });
    // #then the reading reads, with no band and no constellation claiming stars it can't draw
    await expect.element(page.getByRole('heading', { level: 2, name: 'The core' })).toBeVisible();
    await expect.poll(() => engine.calls.timing.length).toBeGreaterThan(0);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(document.querySelectorAll('.band [data-body]').length).toBe(0);
    expect(document.querySelector('.aside')).toBeNull();
  });

  it("gathers each page's figure from stardust when the page moves", async () => {
    // #given a kept reading, on a page that moves
    const profile = profileOf(EXACT);
    await openPage(profile, { readings: [kept(profile, 'One page', '2026-12-18T10:00:00.000Z')], still: false });
    // #then its figure gathers, and is whole once it has
    await expect.poll(() => document.querySelectorAll('.leaf [data-gather]').length).toBe(1);
    await expect.poll(() => document.querySelectorAll('.leaf [data-gathered]').length, { timeout: 5000 }).toBe(1);
  });

  it('lights on the sky band what the chosen questions will read, and lists it', async () => {
    // #given the menu, for a profile with no reading
    await openPage(profileOf(EXACT));
    await expect.element(menuHeading()).toBeVisible();
    const lit = () =>
      [...document.querySelectorAll('.band [data-body].lit')].map((d) => d.getAttribute('data-body')).sort();
    // #when the gifts are chosen, once the charts are worked out
    await expect.element(copyButton()).toBeEnabled();
    await page.getByRole('button', { name: /^Your gifts/ }).click();
    // #then the band lights the exalted Moon and Jupiter and Saturn in its own sign, and the menu lists the lines
    await expect.poll(lit).toEqual(['jupiter', 'moon', 'saturn']);
    await expect.element(page.getByRole('list', { name: 'What it will read' })).toBeVisible();
  });

  it("draws a kept reading's figure from the stored chart at once, before the engine has answered", async () => {
    // #given a kept reading, and an engine that hasn't answered yet
    const engine = fakeEngine();
    const release = engine.hold();
    const profile = profileOf(EXACT);
    await openPage(profile, { readings: [kept(profile, 'One page', '2026-12-18T10:00:00.000Z')], engine });
    // #then the page opens with its figure in place, so nothing moves when the engine answers
    await expect.element(page.getByRole('heading', { level: 1, name: 'One page' })).toBeVisible();
    expect(document.querySelectorAll('.leaf figcaption [data-tradition]').length).toBe(3);
    release();
  });

  it('brings what the skip link or a focus reaches into view below the sky band, never under it', async () => {
    // #given the menu, with room to scroll
    await openPage(profileOf(EXACT));
    await expect.element(menuHeading()).toBeVisible();
    const room = document.body.appendChild(document.createElement('div'));
    room.style.height = '3000px';
    try {
      scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      // #when the skip link's target is brought into view, as following it does
      document.getElementById('reading-page')?.scrollIntoView({ behavior: 'instant' });
      // #then its top sits below the 64px band
      expect(document.getElementById('reading-page')?.getBoundingClientRect().top).toBeGreaterThanOrEqual(64);
    } finally {
      room.remove();
    }
  });

  it("asks again for the sky of the reading's day when its page is opened again after the engine failed", async () => {
    // #given an engine that can't place the reading day's sky the first time it is asked
    const engine = fakeEngine();
    const run = engine.run.bind(engine);
    let fail = true;
    engine.run = (job) =>
      run((client) =>
        job({
          ...client,
          positions: async (utc, bodies, zodiac) => {
            if (fail && utc.startsWith('2026-12-18')) {
              fail = false;
              throw new EngineError('wasm-load-failed', 'not this time');
            }
            return client.positions(utc, bodies, zodiac);
          },
        }),
      );
    const profile = profileOf(EXACT);
    const reading = readingOf({
      profileId: profile.id,
      createdAt: '2026-12-18T10:00:00.000Z',
      keptAt: '2026-12-18T10:00:00.000Z',
      text: '# One page\n\n## The core\n\nJupiter moves on ⟦jy:transit:jupiter:cancer⟧.',
      ids: IDS,
    });
    await openPage(profile, { readings: [reading], engine });
    const day = () => document.querySelectorAll('[data-ring="day"] circle.body').length;
    // #when then and now is opened, then left, then opened again
    await page.getByRole('button', { name: 'On to Then and now' }).click();
    await expect.poll(() => document.querySelectorAll('[data-ring="birth"]').length).toBe(1);
    await expect.poll(() => fail).toBe(false);
    await page.getByRole('button', { name: 'Back to The core' }).click();
    await page.getByRole('button', { name: 'On to Then and now' }).click();
    // #then the second sky is asked for again, and drawn
    await expect.poll(day).toBeGreaterThan(0);
  });

  it('starts a new reading with no question chosen, after a reading was opened from the menu', async () => {
    // #given the menu, reached from a kept reading, with the gifts chosen
    const profile = profileOf(EXACT);
    await openPage(profile, { readings: [kept(profile, 'One page', '2026-12-10T10:00:00.000Z')] });
    await page.getByRole('button', { name: 'A new reading' }).click();
    await expect.element(copyButton()).toBeEnabled();
    await page.getByRole('button', { name: /^Your gifts/ }).click();
    // #when the reading is opened, then a new reading is begun again
    await page.getByRole('button', { name: /^December 18, 2026/ }).click();
    await expect.element(page.getByRole('heading', { level: 1, name: 'One page' })).toBeVisible();
    await page.getByRole('button', { name: 'A new reading' }).click();
    // #then nothing is chosen, as the voice and the question start afresh too
    await expect.element(page.getByRole('button', { name: /^Your gifts/ })).toHaveAttribute('aria-pressed', 'false');
  });

  it('links a note to the chart, with its placement lit', async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
    await expect.element(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
    // The reading's own prompt names no facts, so the note reads them from the chart as it is now.
    await page.getByRole('button', { name: /^Human Design: Type: Manifestor/ }).click();
    await expect
      .element(page.getByRole('link', { name: 'See it on the chart' }))
      .toHaveAttribute('href', `/chart#${profile.id}/hd:type:manifestor`);
  });

  it('offers no chart link for a placement the chart draws no row for', async () => {
    // #given a reading citing the ascendant's lord, which the chart page has no row to light
    const profile = profileOf(EXACT);
    const reading = {
      ...kept(profile, 'For you', '2026-12-10T10:00:00.000Z'),
      text: '# For you\n\n## The core\n\nYour Mercury leads ⟦jy:house:1:lord:mercury⟧.',
    };
    await openPage(profile, { readings: [reading] });
    // #when its note opens, once the charts are worked out
    await expect.element(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
    await page.getByRole('button', { name: /^Jyotish: / }).click();
    await expect.element(page.getByRole('note')).toBeVisible();
    // #then it names the fact and offers no link to a chart with nothing lit
    await expect.poll(() => page.getByRole('note').element().textContent ?? '').toMatch(/Mercury/);
    expect(page.getByRole('link', { name: 'See it on the chart' }).elements()).toHaveLength(0);
  });

  it('speaks to a parent when the profile is a child', async () => {
    await openPage(profileOf(EXACT, { details: { ...EXACT_DETAILS, date: '2017-03-01' } }));
    await expect.element(page.getByText(/understanding your child, who is 9\./)).toBeVisible();
  });

  it('says a rough birth time leaves out what depends on it', async () => {
    await openPage(profileOf(WINDOW));
    await expect.element(page.getByText(/^Your birth time is known only roughly/)).toBeVisible();
  });

  it('deletes a reading after asking, then opens the menu', async () => {
    // #given one kept reading
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
    // #when it is deleted from its last page
    await page.getByRole('button', { name: 'Then and now' }).click();
    await page.getByRole('button', { name: 'Delete this reading' }).click();
    await page.getByRole('button', { name: 'Yes, delete this reading' }).click();
    // #then it is gone, and the menu leads, with focus on its heading
    await expect.element(menuHeading()).toHaveFocus();
    expect(await store.readings(profile.id)).toEqual([]);
  });

  it('prints the keepsake from the last page', async () => {
    const profile = profileOf(EXACT);
    const { printPage } = await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
    await page.getByRole('button', { name: 'Then and now' }).click();
    await page.getByRole('button', { name: 'Print the keepsake' }).click();
    expect(printPage).toHaveBeenCalledTimes(1);
  });

  it('says so when there is no profile to read', async () => {
    const profile = profileOf(EXACT);
    await openPage(profile, { hash: '#00000000-0000-4000-8000-0000000000ff' });
    await expect.element(page.getByRole('heading', { name: "There's no profile here to read." })).toBeVisible();
  });

  it("rebuilds an imported reading's IDs on this device", async () => {
    // #given a reading imported from a file, with no IDs yet
    const profile = profileOf(EXACT);
    const imported = { ...kept(profile, 'From a file', '2026-12-10T10:00:00.000Z'), ids: null };
    const { store } = await openPage(profile, { readings: [imported] });
    // #when the page opens
    // #then its IDs are rebuilt and kept
    await expect.poll(async () => (await store.readings(profile.id))[0]?.ids?.length ?? 0).toBeGreaterThan(0);
  });

  it("names an imported reading's facts from the chart rebuilt for it, never from the file's own prompt", async () => {
    // #given a reading from a file whose prompt calls the type something else
    const profile = profileOf(EXACT);
    const imported = {
      ...kept(profile, 'From a file', '2026-12-10T10:00:00.000Z'),
      imported: true as const,
      prompt: '## The charts\n\n### Human Design\n\n- Type: Projector ⟦hd:type:manifestor⟧\n',
    };
    // #when the page opens it
    await openPage(profile, { readings: [imported] });
    // #then its tag is named as the chart names it
    await expect.element(page.getByRole('button', { name: /^Human Design: Type: Manifestor/ })).toBeVisible();
  });

  it("names a reading pasted with no prompt from its own day's chart, its year as it was then", async () => {
    // #given a reading pasted in 2018 with no prompt of yuhd's, citing that year's pillar
    const profile = profileOf(WINDOW);
    const then = '2018-07-01T00:00:00Z';
    const pasted = readingOf({
      profileId: profile.id,
      createdAt: then,
      keptAt: then,
      asOfUtc: then,
      promptDate: '2018-07-01',
      request: null,
      prompt: null,
      input: profile.input,
      conventions: profile.conventions,
      text: '# Then\n\n## The core\n\nA year of earth ⟦bz:annual:2018:wu-xu⟧.',
      ids: readingIds(WINDOW, WINDOW_TIMING_2018),
    });
    // #when the page opens it, the engine answering that day's year
    await openPage(profile, { readings: [pasted], engine: fakeEngine({ timings: { [then]: WINDOW_TIMING_2018 } }) });
    // #then its tag is named as that day's prompt names the year
    await expect.element(page.getByRole('button', { name: /^BaZi: This year: 戊戌/ })).toBeVisible();
  });

  it("names an imported reading's facts by their IDs while its own chart is rebuilt, never from today's chart", async () => {
    // #given a reading from a file, whose chart's rebuild hasn't answered yet
    const profile = profileOf(EXACT);
    const imported = {
      ...kept(profile, 'From a file', '2026-12-10T10:00:00.000Z'),
      imported: true as const,
      asOfUtc: '2026-12-10T10:00:00.000Z',
    };
    const engine = fakeEngine({ unanswered: ['2026-12-10T10:00:00.000Z'] });
    await openPage(profile, { readings: [imported], engine });
    // #then, once today's chart is worked out, its tag still isn't named as today's chart names it
    await expect.element(page.getByRole('heading', { level: 1, name: 'From a file' })).toBeVisible();
    await expect.poll(() => engine.calls.timing.includes(NOW.toISOString())).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const mark = document.querySelector('.prose .pt');
    expect(mark?.getAttribute('aria-label')).not.toMatch(/^Human Design: Type: Manifestor/);
  });

  it('draws no year figure for an imported reading until the year it was written for is rebuilt', async () => {
    // #given an imported reading that asked about the year ahead, its rebuild not answered
    const profile = profileOf(EXACT);
    const imported = {
      ...kept(profile, 'From a file', '2026-12-10T10:00:00.000Z'),
      imported: true as const,
      asOfUtc: '2026-12-10T10:00:00.000Z',
      request: { ticks: ['year' as const], voice: 'gentle' as const, question: '', child: false },
      text: '# From a file\n\n## The core\n\nYou begin things ⟦hd:type:manifestor⟧.\n\n## The year ahead\n\nA turn ⟦hd:type:manifestor⟧.',
    };
    await openPage(profile, { readings: [imported], engine: fakeEngine({ unanswered: ['2026-12-10T10:00:00.000Z'] }) });
    await expect.element(page.getByRole('heading', { level: 1, name: 'From a file' })).toBeVisible();
    // #when the visitor turns to the year's page
    await page.getByRole('button', { name: 'The year ahead', exact: true }).click();
    await expect.element(page.getByRole('heading', { level: 2, name: 'The year ahead' })).toBeVisible();
    // #then no year figure is drawn from today's year
    expect(document.querySelector('figure.year')).toBeNull();
  });

  it("lights a checked paste's bodies on the band, so its tags fly to bodies on the screen", async () => {
    // #given the menu, with no question chosen, and its band placed
    const profile = profileOf(EXACT);
    await openPage(profile);
    await expect.element(copyButton()).toBeEnabled();
    await expect.poll(() => document.querySelectorAll('.band circle.dot').length).toBeGreaterThan(0);
    // #when a reading citing the Moon is pasted and checked
    await page
      .getByRole('textbox', { name: 'The reading, pasted' })
      .fill('You feel things deeply ⟦jy:moon:sign:taurus⟧.');
    await page.getByRole('button', { name: 'Check it' }).click();
    // #then the band lights the Moon
    await expect
      .poll(() => [...document.querySelectorAll('.band circle.dot.lit')].map((dot) => dot.getAttribute('data-body')))
      .toEqual(['moon']);
  });

  it('lists a reading another tab keeps', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile);
    await expect.element(menuHeading()).toBeVisible();
    await store.putReading(kept(profile, 'From the other tab', '2026-12-10T10:00:00.000Z'));
    announce({ type: 'profiles-changed' });
    await expect.element(page.getByRole('button', { name: /^December 18, 2026/ })).toBeVisible();
  });

  it('says there is no profile here once another tab deletes it, and keeps nothing for it', async () => {
    // #given the menu open for a profile
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile);
    await expect.element(copyButton()).toBeEnabled();
    // #when another tab deletes the profile
    await store.remove(profile.id);
    announce({ type: 'profiles-changed' });
    // #then this tab says so, and offers nothing to copy for it
    await expect.element(page.getByRole('heading', { name: "There's no profile here to read." })).toBeVisible();
    expect(copyButton().elements()).toHaveLength(0);
  });

  it('follows a profile another tab changes', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile);
    // The running head is hidden on a phone, so the test asks only that it says so.
    await expect.element(page.getByText('Tokyo test · a new reading')).toBeInTheDocument();
    await store.put({ ...profile, label: 'Tokyo, renamed', updatedAt: '2026-12-18T13:00:00.000Z' });
    announce({ type: 'profiles-changed' });
    await expect.element(page.getByText('Tokyo, renamed · a new reading')).toBeInTheDocument();
  });

  it('keeps one waiting prompt when the same prompt is copied twice', async () => {
    const profile = profileOf(EXACT);
    const { store } = await openPage(profile);
    await expect.element(copyButton()).toBeEnabled();
    await copyButton().click();
    await expect.element(page.getByText(/^Copied\./)).toBeVisible();
    await copyButton().click();
    await expect.poll(async () => (await store.readings(profile.id)).length).toBe(1);
  });

  it('leads with the latest reading when a copied prompt was left a day or more ago', async () => {
    const profile = profileOf(EXACT);
    const old = readingOf({
      profileId: profile.id,
      state: 'waiting',
      keptAt: null,
      text: '',
      createdAt: '2026-12-16T09:00:00.000Z',
    });
    await openPage(profile, { readings: [kept(profile, 'The older one', '2026-11-02T10:00:00.000Z'), old] });
    await expect.element(page.getByRole('heading', { level: 1, name: 'The older one' })).toBeVisible();
  });

  it('gives Copy prompt its Ember back once a checked paste is left', async () => {
    // #given a reading, and a paste checked on the menu, so Keep it is the Ember
    const profile = profileOf(EXACT);
    await openPage(profile, { readings: [kept(profile, 'For you', '2026-12-10T10:00:00.000Z')] });
    await page.getByRole('button', { name: 'A new reading' }).click();
    await expect.element(copyButton()).toBeEnabled();
    await page.getByRole('textbox', { name: 'The reading, pasted' }).fill('You begin ⟦hd:type:manifestor⟧.');
    await page.getByRole('button', { name: 'Check it' }).click();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toBeVisible();
    // #when the visitor opens the reading, then comes back to the menu
    await page.getByRole('button', { name: /^December 18, 2026/ }).click();
    await page.getByRole('button', { name: 'A new reading' }).click();
    // #then Copy prompt is the Ember again
    await expect.element(copyButton()).toHaveClass('go');
  });

  it("says plainly that an imported reading's tags couldn't be checked when the engine can't start", async () => {
    const engine = fakeEngine();
    engine.failNext(new EngineError('wasm-load-failed', 'blocked'));
    const profile = profileOf(EXACT, { envelope: null });
    await openPage(profile, {
      engine,
      readings: [{ ...kept(profile, 'From a file', '2026-12-10T10:00:00.000Z'), ids: null }],
    });
    await expect
      .element(page.getByText(/^This device couldn't rebuild the chart this reading was written for/))
      .toBeVisible();
    expect(page.getByText(/^Checking this reading's tags/).elements()).toHaveLength(0);
  });

  it('keeps a reading the browser refused to save for the visit, and clears the error once saving works', async () => {
    // #given a store that refuses the first save
    const profile = profileOf(EXACT);
    const store = await storeWith([profile]);
    const put = store.putReading;
    let refusals = 1;
    store.putReading = async (reading) => {
      if (refusals-- > 0) throw new DOMException('The disk is full.', 'QuotaExceededError');
      await put(reading);
    };
    await openPage(profile, { store });
    await expect.element(copyButton()).toBeEnabled();
    // #when a pasted reading is kept, and another tab then changes something
    await page
      .getByRole('textbox', { name: 'The reading, pasted' })
      .fill('# For you\n\nYou begin ⟦hd:type:manifestor⟧.');
    await page.getByRole('button', { name: 'Check it' }).click();
    await page.getByRole('button', { name: 'Keep it' }).click();
    await expect.element(page.getByRole('alert')).toMatchTextContent(/didn't let the page keep it/);
    announce({ type: 'profiles-changed' });
    // #then the reading stays for the visit, and a save that works clears the error
    await expect.element(page.getByRole('heading', { level: 1, name: 'For you' })).toBeVisible();
    await page.getByRole('button', { name: 'A new reading' }).click();
    await copyButton().click();
    await expect.element(page.getByText(/^Copied\./)).toBeVisible();
    expect(page.getByRole('alert').elements()).toHaveLength(0);
  });

  it('goes home when another tab forgets everything', async () => {
    const { navigate } = await openPage(profileOf(EXACT));
    await expect.element(menuHeading()).toBeVisible();
    announce({ type: 'forgotten' });
    await expect.poll(() => navigate.mock.calls).toEqual([['/#forgotten']]);
  });

  it("says when the charts can't be worked out, and tries again", async () => {
    // #given an engine that fails to start once
    const engine = fakeEngine();
    engine.failNext(new EngineError('wasm-load-failed', 'blocked'));
    await openPage(profileOf(EXACT, { envelope: null }), { engine });
    // #then the page says so, and a retry works the charts out
    await expect.element(page.getByText(/couldn't start the chart engine/)).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.element(copyButton()).toBeEnabled();
  });
});
