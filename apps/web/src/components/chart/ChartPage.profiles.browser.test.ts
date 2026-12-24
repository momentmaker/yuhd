import '../../styles/global.css';
import { type EngineClient, EngineError } from '@yuhd/engine/worker';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { chartHref } from '../../lib/chart/chart-link';
import {
  EXACT,
  EXACT_DETAILS,
  EXACT_ID,
  type FakeEngine,
  fakeEngine,
  NOW,
  profileOf,
  storeWith,
  TOKYO,
  WINDOW,
  WINDOW_ID,
} from '../../lib/chart/testing';
import { announce } from '../../lib/storage/device';
import type { Profile, ProfileStore } from '../../lib/storage/profiles';
import ChartPage from './ChartPage.svelte';

const VERSION = EXACT.engine.version;
const nameHeading = (name: string) => page.getByRole('heading', { level: 1, name });
const humanDesign = () => page.getByRole('heading', { level: 2, name: 'Human Design', exact: true });
const damaged = () => page.getByRole('heading', { name: "This link to a chart is damaged, so it can't be opened." });
const unreadable = () => page.getByRole('heading', { name: "This browser didn't let the page read your profiles." });

function renderPage(
  store: ProfileStore,
  extra: {
    hash?: () => string;
    navigate?: (url: string) => void;
    engine?: FakeEngine;
    openStore?: () => Promise<ProfileStore>;
  } = {},
) {
  return render(ChartPage, {
    openStore: async () => store,
    engine: fakeEngine(),
    engineVersion: VERSION,
    now: () => NOW,
    still: true,
    afterLoad: async () => {},
    meanings: () => {},
    ...extra,
  });
}

/** The engine's first job waits until the test fails it, as a slow engine that then stops would. */
function engineFailingFirstJob(): { engine: FakeEngine; fail: () => void } {
  const engine = fakeEngine();
  const run = engine.run.bind(engine);
  let fail = (): void => {};
  const failed = new Promise<never>((_resolve, reject) => {
    fail = () => reject(new EngineError('wasm-load-failed', 'blocked by the browser'));
  });
  let held = false;
  engine.run = <T>(job: (client: EngineClient) => Promise<T>): Promise<T> => {
    if (held) return run(job);
    held = true;
    return failed;
  };
  return { engine, fail };
}

/** Every engine job waits until the test releases them. */
function heldEngine(): { engine: FakeEngine; release: () => void } {
  const engine = fakeEngine();
  const run = engine.run.bind(engine);
  let release = (): void => {};
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  engine.run = async <T>(job: (client: EngineClient) => Promise<T>): Promise<T> => {
    await released;
    return run(job);
  };
  return { engine, release };
}

/** The fragment a can't-keep window's link carries for this profile. */
const carriedFragment = (profile: Profile): string => chartHref(profile, false, NOW).slice('/chart'.length);

const toBase64Url = (text: string): string => btoa(text).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');

afterEach(() => {
  history.replaceState(null, '', location.pathname + location.search);
  vi.restoreAllMocks();
});

describe('profiles on the chart page', () => {
  it('opens another profile when the switcher changes the fragment', async () => {
    const store = await storeWith([profileOf(EXACT), profileOf(WINDOW)]);
    history.replaceState(null, '', `#${EXACT_ID}`);
    await renderPage(store);
    await expect.element(nameHeading('Tokyo test')).toBeVisible();
    location.hash = `#${WINDOW_ID}`;
    await expect.element(nameHeading('Tokyo, time unknown')).toBeVisible();
  });

  it('follows a rename made in another tab', async () => {
    const store = await storeWith([profileOf(EXACT)]);
    await renderPage(store, { hash: () => `#${EXACT_ID}` });
    await expect.element(nameHeading('Tokyo test')).toBeVisible();
    await store.put({ ...profileOf(EXACT), label: 'Grandmother', updatedAt: '2026-12-19T00:00:00.000Z' });
    announce({ type: 'profiles-changed' });
    await expect.element(nameHeading('Grandmother')).toBeVisible();
  });

  it('works the chart out again when another tab edits the birth details', async () => {
    const engine = fakeEngine();
    const store = await storeWith([profileOf(EXACT)]);
    await renderPage(store, { hash: () => `#${EXACT_ID}`, engine });
    await expect.element(humanDesign()).toBeVisible();
    const kyoto = { ...TOKYO, name: 'Kyoto', label: 'Kyoto, Japan', lat: 35.01, lon: 135.77 };
    await store.put({
      ...profileOf(EXACT),
      details: { ...EXACT_DETAILS, place: kyoto },
      input: { ...EXACT.input, lat: kyoto.lat, lon: kyoto.lon },
      envelope: null,
      updatedAt: '2026-12-19T00:00:00.000Z',
    });

    announce({ type: 'profiles-changed' });

    await expect.element(page.getByText(/^Born December 30, 1990 in Kyoto, Japan\./)).toBeVisible();
    await expect.element(humanDesign()).toBeVisible();
    expect(engine.calls.chart).toHaveLength(1);
  });

  it('catches up with an edit another tab makes while the page is still opening the chart', async () => {
    // #given a store that holds the page's note of which chart is open, and the listing after it, until let go
    const profile = profileOf(EXACT, { envelope: null });
    const memory = await storeWith([profile]);
    let remember = (): void => {};
    const remembered = new Promise<void>((resolve) => {
      remember = resolve;
    });
    let list = (): void => {};
    const listed = new Promise<void>((resolve) => {
      list = resolve;
    });
    let lists = 0;
    const store: ProfileStore = {
      ...memory,
      setSetting: async (key, value) => {
        await remembered;
        return memory.setSetting(key, value);
      },
      list: async () => {
        lists += 1;
        if (lists === 2) await listed;
        return memory.list();
      },
    };
    await renderPage(store, { hash: () => `#${EXACT_ID}` });
    await expect.element(nameHeading('Tokyo test')).toBeVisible();
    // #when another tab moves the birth to Kyoto, and the page goes on opening the Tokyo chart before it reads that
    const kyoto = { ...TOKYO, name: 'Kyoto', label: 'Kyoto, Japan', lat: 35.01, lon: 135.77 };
    await memory.put({
      ...profile,
      details: { ...EXACT_DETAILS, place: kyoto },
      input: { ...EXACT.input, lat: kyoto.lat, lon: kyoto.lon },
      updatedAt: '2026-12-19T00:00:00.000Z',
    });
    announce({ type: 'profiles-changed' });
    await vi.waitFor(() => expect(lists).toBe(2));
    remember();
    await new Promise((resolve) => setTimeout(resolve, 20));
    list();
    // #then the page works out the Kyoto chart, and keeps it with the Kyoto birth
    await expect.element(page.getByText(/^Born December 30, 1990 in Kyoto, Japan\./)).toBeVisible();
    await vi.waitFor(async () => expect((await memory.get(EXACT_ID))?.envelope?.input.lat).toBe(kyoto.lat));
  });

  it("says the browser didn't let the page read the profiles, rather than that the chart is missing", async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const refusing: ProfileStore = {
      ...(await storeWith([profileOf(EXACT)])),
      get: async () => {
        throw new DOMException('The database connection is closing.', 'InvalidStateError');
      },
    };
    await renderPage(refusing, { hash: () => `#${EXACT_ID}` });
    await expect.element(unreadable()).toBeVisible();
    await expect.element(page.getByText('Reload and try again.')).toBeVisible();
  });

  it("connects to the device's store again for a later open after a read failed", async () => {
    // #given a first connection whose reads fail, and a second that works
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const store = await storeWith([profileOf(EXACT), profileOf(WINDOW)]);
    const broken: ProfileStore = {
      ...store,
      get: async () => {
        throw new DOMException('The database connection is closing.', 'InvalidStateError');
      },
    };
    const openStore = vi.fn(async () => (openStore.mock.calls.length === 1 ? broken : store));
    history.replaceState(null, '', `#${EXACT_ID}`);
    await renderPage(store, { openStore });
    await expect.element(unreadable()).toBeVisible();
    // #when the visitor opens another chart
    location.hash = `#${WINDOW_ID}`;
    // #then the page connects again, and opens it
    await expect.element(nameHeading('Tokyo, time unknown')).toBeVisible();
    expect(openStore).toHaveBeenCalledTimes(2);
  });

  it('opens the chart the visitor chose though another tab edits the one before it while it loads', async () => {
    // #given the exact chart open, and the device slow to hand over the window chart
    const memory = await storeWith([profileOf(EXACT), profileOf(WINDOW)]);
    let release = (): void => {};
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    let holding = false;
    let held = false;
    let exactReads = 0;
    const store: ProfileStore = {
      ...memory,
      get: async (id) => {
        if (id === EXACT_ID) exactReads += 1;
        if (id === WINDOW_ID && holding) {
          held = true;
          await released;
        }
        return memory.get(id);
      },
    };
    history.replaceState(null, '', `#${EXACT_ID}`);
    await renderPage(store);
    await expect.element(humanDesign()).toBeVisible();
    // #when the visitor opens the window chart, and another tab edits the exact chart's birth place meanwhile
    holding = true;
    location.hash = `#${WINDOW_ID}`;
    await vi.waitFor(() => expect(held).toBe(true));
    const reads = exactReads;
    await memory.put({
      ...profileOf(EXACT),
      input: { ...EXACT.input, lat: 35.01, lon: 135.77 },
      updatedAt: '2026-12-19T00:00:00.000Z',
    });
    announce({ type: 'profiles-changed' });
    await vi.waitFor(() => expect(exactReads).toBeGreaterThan(reads));
    await new Promise((resolve) => setTimeout(resolve, 20));
    release();
    // #then the window chart opens, rather than the page staying on the last one, loading
    await expect.element(nameHeading('Tokyo, time unknown')).toBeVisible();
    await expect.element(humanDesign()).toBeVisible();
  });

  it('says plainly when another tab deleted the open profile', async () => {
    const store = await storeWith([profileOf(EXACT)]);
    await renderPage(store, { hash: () => `#${EXACT_ID}` });
    await expect.element(nameHeading('Tokyo test')).toBeVisible();
    await store.remove(EXACT_ID);
    announce({ type: 'profiles-changed' });
    await expect
      .element(page.getByRole('heading', { name: "We couldn't find that chart on this device." }))
      .toBeVisible();
  });

  it("gives the missing chart's heading focus when another tab deletes the open profile and focus was lost", async () => {
    const store = await storeWith([profileOf(EXACT)]);
    await renderPage(store, { hash: () => `#${EXACT_ID}` });
    await expect.element(nameHeading('Tokyo test')).toBeVisible();
    await store.remove(EXACT_ID);

    announce({ type: 'profiles-changed' });

    const missing = page.getByRole('heading', { name: "We couldn't find that chart on this device." });
    await vi.waitFor(() => expect(document.activeElement).toBe(missing.element()));
  });

  it('goes home when another tab forgets everything', async () => {
    const navigate = vi.fn();
    await renderPage(await storeWith([profileOf(EXACT)]), { hash: () => `#${EXACT_ID}`, navigate });
    await expect.element(nameHeading('Tokyo test')).toBeVisible();
    announce({ type: 'forgotten' });
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/#forgotten'));
  });

  it('never writes a chart it was still working out back to the device after another tab forgets everything', async () => {
    const { engine, release } = heldEngine();
    const store = await storeWith([profileOf(EXACT, { envelope: null })]);
    const navigate = vi.fn();
    await renderPage(store, { hash: () => `#${EXACT_ID}`, navigate, engine });
    await expect.element(page.getByText('Working out your charts…')).toBeVisible();
    announce({ type: 'forgotten' });
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/#forgotten'));

    release();

    await expect.element(humanDesign()).toBeVisible();
    expect((await store.get(EXACT_ID))?.envelope).toBeNull();
  });

  it("moves focus to the new chart's name when the switcher changes the fragment", async () => {
    const store = await storeWith([profileOf(EXACT), profileOf(WINDOW)]);
    history.replaceState(null, '', `#${EXACT_ID}`);
    await renderPage(store);
    await expect.element(nameHeading('Tokyo test')).toBeVisible();

    location.hash = `#${WINDOW_ID}`;

    await vi.waitFor(() => expect(document.activeElement).toBe(nameHeading('Tokyo, time unknown').element()));
  });

  it('moves focus to the reason when the fragment changes to a damaged link', async () => {
    const store = await storeWith([profileOf(EXACT)]);
    history.replaceState(null, '', `#${EXACT_ID}`);
    await renderPage(store);
    await expect.element(nameHeading('Tokyo test')).toBeVisible();

    location.hash = '#yuhd=%%%';

    await vi.waitFor(() => expect(document.activeElement).toBe(damaged().element()));
  });

  it("opens the device's store once when the fragment changes before the first open has it", async () => {
    const store = await storeWith([profileOf(EXACT), profileOf(WINDOW)]);
    let connect = (): void => {};
    const connected = new Promise<void>((resolve) => {
      connect = resolve;
    });
    const openStore = vi.fn(async () => {
      await connected;
      return store;
    });
    history.replaceState(null, '', `#${EXACT_ID}`);
    await renderPage(store, { openStore });
    location.hash = `#${WINDOW_ID}`;
    await new Promise((resolve) => setTimeout(resolve, 20));

    connect();

    await expect.element(nameHeading('Tokyo, time unknown')).toBeVisible();
    expect(openStore).toHaveBeenCalledTimes(1);
  });

  it('lets only the newest open land when the switcher goes to another chart and back', async () => {
    const { engine, fail } = engineFailingFirstJob();
    const store = await storeWith([profileOf(EXACT, { envelope: null }), profileOf(WINDOW)]);
    history.replaceState(null, '', `#${EXACT_ID}`);
    await renderPage(store, { engine });
    await expect.element(page.getByText('Working out your charts…')).toBeVisible();
    location.hash = `#${WINDOW_ID}`;
    await expect.element(nameHeading('Tokyo, time unknown')).toBeVisible();
    location.hash = `#${EXACT_ID}`;
    await expect.element(nameHeading('Tokyo test')).toBeVisible();
    await expect.element(humanDesign()).toBeVisible();

    fail();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(page.getByRole('heading', { name: "Your charts couldn't be worked out." }).elements()).toHaveLength(0);
  });

  it("in a window that can't keep anything, opens the chart its link carried and holds it for the visit", async () => {
    const carried = profileOf(EXACT, { envelope: null, label: 'Carried here' });
    const fragment = chartHref(carried, false, NOW).slice('/chart'.length);
    const store = await storeWith([], { persistent: false });
    await renderPage(store, { hash: () => fragment });
    await expect.element(nameHeading('Carried here')).toBeVisible();
    await expect.element(humanDesign()).toBeVisible();
    await expect.element(page.getByText("This window can't keep your chart. Export it to keep a copy.")).toBeVisible();
    expect(await store.list()).toHaveLength(1);
  });

  it("in a window that can't keep anything, holds each carried chart once when the visitor goes back to an earlier link", async () => {
    const first = carriedFragment(profileOf(EXACT, { envelope: null, label: 'Carried first' }));
    const second = carriedFragment(profileOf(WINDOW, { envelope: null, label: 'Carried second' }));
    const store = await storeWith([], { persistent: false });
    history.replaceState(null, '', first);
    await renderPage(store);
    await expect.element(nameHeading('Carried first')).toBeVisible();
    location.hash = second;
    await expect.element(nameHeading('Carried second')).toBeVisible();

    location.hash = first;

    await expect.element(nameHeading('Carried first')).toBeVisible();
    await page.getByRole('button', { name: /^Profile:/ }).click();
    expect(page.getByRole('link', { name: 'Carried first' }).elements()).toHaveLength(1);
  });

  it("in a window that can't keep anything, keeps the carried link when the switcher opens the chart again", async () => {
    // #given a chart a link carried into a window that keeps nothing
    const store = await storeWith([], { persistent: false });
    history.replaceState(null, '', carriedFragment(profileOf(EXACT, { envelope: null, label: 'Carried here' })));
    await renderPage(store);
    await expect.element(nameHeading('Carried here')).toBeVisible();
    // #when the visitor follows the switcher's link to it
    await page.getByRole('button', { name: /^Profile:/ }).click();
    const href = page.getByRole('link', { name: 'Carried here' }).element().getAttribute('href') ?? '';
    location.hash = href.slice('/chart'.length);
    // #then the address still carries the birth details, and the chart is held once
    await expect.element(nameHeading('Carried here')).toBeVisible();
    expect({ hash: location.hash.startsWith('#yuhd='), held: (await store.list()).length }).toEqual({
      hash: true,
      held: 1,
    });
  });

  it('opens a carried chart where the device keeps profiles, offers it as a file, and adds it to none', async () => {
    // #given a device that keeps profiles, and a link that carries a chart it does not have
    const store = await storeWith([]);
    await renderPage(store, { hash: () => carriedFragment(profileOf(EXACT, { envelope: null })) });
    // #then the chart opens for this visit, the page offers a copy, and the device's profiles are as they were
    await expect.element(humanDesign()).toBeVisible();
    await expect
      .element(
        page.getByText("This chart came from a link, so it isn't kept on this device. Export it to keep a copy."),
      )
      .toBeVisible();
    expect({ kept: await store.list(), active: await store.setting('activeProfile') }).toEqual({
      kept: [],
      active: undefined,
    });
  });

  it('says a carried link is damaged, and does not open the active profile in its place', async () => {
    const store = await storeWith([profileOf(EXACT)]);
    await store.setSetting('activeProfile', EXACT_ID);
    await renderPage(store, { hash: () => '#yuhd=%%%' });
    await expect.element(damaged()).toBeVisible();
    await expect
      .element(page.getByText('Open it again from where you found it, or read your sky to make a new one.'))
      .toBeVisible();
    await expect.element(nameHeading('Tokyo test')).not.toBeInTheDocument();
  });

  it("says a carried link is damaged when what it carries is not a chart, in a window that can't keep anything", async () => {
    const store = await storeWith([], { persistent: false });
    await renderPage(store, { hash: () => `#yuhd=${toBase64Url('not json')}` });
    await expect.element(damaged()).toBeVisible();
  });
});
