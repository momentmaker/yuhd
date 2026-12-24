import '../../styles/global.css';
import type { ChartEnvelope, TimingReport } from '@yuhd/engine';
import { type EngineClient, EngineError } from '@yuhd/engine/worker';
import { tick } from 'svelte';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { birthSky, eclipticPositions, skyMoment, skyRequest } from '../../lib/chart/birth-sky';
import { SPAN_LEVEL_REACH } from '../../lib/chart/sky-view';
import {
  EXACT,
  EXACT_DETAILS,
  EXACT_ID,
  type FakeEngine,
  fakeEngine,
  NOW,
  positionsAt,
  profileOf,
  storeWith,
  TIMING,
  TOKYO,
  WINDOW,
} from '../../lib/chart/testing';
import { PART_CLEARANCE } from '../../lib/chart/text-holes';
import { readingOf } from '../../lib/reading/testing';
import { announce } from '../../lib/storage/device';
import type { Profile, ProfileStore } from '../../lib/storage/profiles';
import ChartPage from './ChartPage.svelte';

const VERSION = EXACT.engine.version;
const chartHeading = (name: string) => page.getByRole('heading', { level: 2, name, exact: true });

async function openPage(
  profile: Profile,
  options: {
    store?: ProfileStore;
    engine?: FakeEngine;
    engineVersion?: string;
    download?: (name: string, text: string) => void;
    afterLoad?: () => Promise<void>;
    hash?: () => string;
    meanings?: () => void;
  } = {},
) {
  const store = options.store ?? (await storeWith([profile]));
  const engine = options.engine ?? fakeEngine();
  const rendered = await render(ChartPage, {
    openStore: async () => store,
    engine,
    engineVersion: options.engineVersion ?? VERSION,
    now: () => NOW,
    still: true,
    hash: options.hash ?? (() => `#${profile.id}`),
    afterLoad: options.afterLoad ?? (async () => {}),
    download: options.download ?? (() => {}),
    meanings: options.meanings ?? (() => {}),
  });
  return { ...rendered, store, engine };
}

describe('the chart meanings on the chart page (3c spec §5, the final review)', () => {
  it('starts loading them once the page has mounted', async () => {
    const meanings = vi.fn();
    await openPage(profileOf(EXACT), { meanings });
    await expect.poll(() => meanings.mock.calls.length).toBe(1);
  });
});

/** Runs `before` ahead of every job the engine is given, as another tab or a slow engine would. */
function engineThat(before: () => Promise<void>): FakeEngine {
  const engine = fakeEngine();
  const run = engine.run.bind(engine);
  engine.run = async <T>(job: (client: EngineClient) => Promise<T>): Promise<T> => {
    await before();
    return run(job);
  };
  return engine;
}

const refusal = /^This browser didn't let the page keep/;

/** A page load event the test lets happen when it chooses. */
function heldLoad(): { afterLoad: () => Promise<void>; load: () => void } {
  let load = (): void => {};
  const loaded = new Promise<void>((resolve) => {
    load = resolve;
  });
  return { afterLoad: () => loaded, load };
}

/** The engine answers timing with these reports in turn, then as the fixture does. */
function engineTiming(reports: TimingReport[]): FakeEngine {
  const engine = fakeEngine();
  const run = engine.run.bind(engine);
  engine.run = <T>(job: (client: EngineClient) => Promise<T>): Promise<T> =>
    run((client) =>
      job({
        ...client,
        timing: async (envelope, asOfUtc) => {
          const outcome = await client.timing(envelope, asOfUtc);
          const next = reports.shift();
          return outcome.status === 'ok' && next ? { status: 'ok', value: next } : outcome;
        },
      }),
    );
  return engine;
}

/** The engine is stopped under the first answer about now, as the reset after another job's failure stops it. */
function engineStoppedUnderTiming(): FakeEngine {
  const engine = fakeEngine();
  const run = engine.run.bind(engine);
  let stopped = false;
  engine.run = <T>(job: (client: EngineClient) => Promise<T>): Promise<T> =>
    run((client) =>
      job({
        ...client,
        timing: async (envelope, asOfUtc) => {
          if (stopped) return client.timing(envelope, asOfUtc);
          stopped = true;
          return { status: 'stale' };
        },
      }),
    );
  return engine;
}

/**
 * Answers a window chart as the real engine would for a change of luck pillar start: the pillars start 40 days later
 * under China 95. Each timing report's turning points are the luck pillars of the chart it was asked about, and from
 * the second report on, timing waits for `gate` and then answers, or fails when `fail` is set.
 */
function windowLuckEngine(): FakeEngine & { gate: (opened: Promise<void>) => void; fail: () => void } {
  const engine = fakeEngine();
  const run = engine.run.bind(engine);
  const later = (iso: string): string => new Date(Date.parse(iso) + 40 * 86_400_000).toISOString();
  let gate: Promise<void> = Promise.resolve();
  let failing = false;
  let reports = 0;
  const shifted = (envelope: ChartEnvelope): ChartEnvelope => {
    const luck = envelope.bazi.luck;
    if (!luck || envelope.conventions.bazi.luckStart !== 'china95') return envelope;
    const pillars = luck.pillars.map((p) => ({
      ...p,
      startUtc: later(p.startUtc),
      endUtc: later(p.endUtc),
      startRange: p.startRange && {
        earliestUtc: later(p.startRange.earliestUtc),
        latestUtc: later(p.startRange.latestUtc),
      },
    }));
    return { ...envelope, bazi: { ...envelope.bazi, luck: { ...luck, pillars } } };
  };
  engine.run = <T>(job: (client: EngineClient) => Promise<T>): Promise<T> =>
    run((client) =>
      job({
        ...client,
        chart: async (input, conventions) => {
          const outcome = await client.chart(input, conventions);
          return outcome.status === 'ok' ? { status: 'ok', value: shifted(outcome.value) } : outcome;
        },
        timing: async (envelope, asOfUtc) => {
          reports += 1;
          if (reports > 1) await gate;
          if (reports > 1 && failing) throw new EngineError('internal', 'a broken table');
          const outcome = await client.timing(envelope, asOfUtc);
          if (outcome.status !== 'ok') return outcome;
          const turningPoints = (envelope.bazi.luck?.pillars ?? []).map((p) => ({
            kind: 'luck' as const,
            stem: p.stem,
            branch: p.branch,
            atUtc: p.startUtc,
          }));
          return { status: 'ok', value: { ...outcome.value, turningPoints } };
        },
      }),
    );
  return Object.assign(engine, {
    gate: (opened: Promise<void>) => {
      gate = opened;
    },
    fail: () => {
      failing = true;
    },
  });
}

/** How many of the turning points ahead name the next luck pillar. */
const nextLuckPillars = (): number => page.getByText('Next luck pillar', { exact: true }).elements().length;

/** The words in the live region under the chart's name, and in the conventions panel's. */
const heroStatus = (): string | null | undefined => document.querySelector('.who [role="status"]')?.textContent;
const panelStatus = (): string | null | undefined =>
  document.querySelector('#conventions [role="status"]')?.textContent;

const mahaDasha = (root: HTMLElement): string | null | undefined =>
  [...root.querySelectorAll('.now-strip li')]
    .find((item) => item.querySelector('.label')?.textContent === 'Maha dasha')
    ?.querySelector('.value')?.textContent;

describe('the chart page', () => {
  it('opens a chart this engine saved without recomputing it, and works out where the visitor is now', async () => {
    const { engine } = await openPage(profileOf(EXACT));
    await expect.element(page.getByRole('heading', { level: 1, name: 'Tokyo test' })).toBeVisible();
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await expect.element(page.getByText('Maha dasha', { exact: true })).toBeVisible();
    expect(engine.calls.chart).toEqual([]);
    expect(engine.calls.timing).toEqual([NOW.toISOString()]);
  });

  it('selecting a body lights it in all three charts and the birth sky', async () => {
    const { container } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await expect.poll(() => container.querySelector('[data-marker="sun"]')).not.toBeNull();
    expect(container.querySelector('[data-pillar="month"]')?.getAttribute('data-lit')).toBe('bz');

    await page.getByRole('button', { name: 'Moon', exact: true }).click();

    await expect.poll(() => container.querySelector('[data-marker="moon"]')).not.toBeNull();
    expect(container.querySelectorAll('.bodygraph [data-lit]')).toHaveLength(2);
    expect(container.querySelector('[data-graha="moon"] [data-lit="jy"]')).not.toBeNull();
    expect(container.querySelector('[data-fact="jy.moon"]')?.classList.contains('on')).toBe(true);
    expect(container.querySelector('[data-pillar="month"]')?.hasAttribute('data-lit')).toBe(false);
    await expect.element(page.getByRole('heading', { name: 'The Moon, read three ways' })).toBeInTheDocument();
  });

  describe("from a reading's note, with a placement to light", () => {
    const cited = (container: HTMLElement): string[] =>
      [...container.querySelectorAll('[data-cited]')].map((row) => row.getAttribute('data-fact') ?? row.tagName);

    it('lights the rows citing it, selects the body it is about, and brings the first into view', async () => {
      // #given a link to the Moon's house
      const profile = profileOf(EXACT);
      const { container } = await openPage(profile, { hash: () => `#${profile.id}/jy:moon:house:9` });
      // #when the chart opens
      await expect.element(chartHeading('Jyotish')).toBeVisible();
      // #then the Moon's row is lit and in view, and the Moon is selected
      await expect.poll(() => cited(container)).toEqual(['jy.moon']);
      expect(container.querySelector('[data-fact="jy.moon"]')?.classList.contains('on')).toBe(true);
      await expect
        .element(page.getByRole('button', { name: 'Moon', exact: true }))
        .toHaveAttribute('aria-pressed', 'true');
      await expect.element(page.elementLocator(container.querySelector('[data-cited]') as Element)).toBeInViewport();
    });

    it('jumps to the lit row at once, never by a smooth scroll its hold could outlast', async () => {
      // #given a link to the type's row, far down the page
      const profile = profileOf(EXACT);
      const { container } = await openPage(profile, { hash: () => `#${profile.id}/hd:type:manifestor` });
      // #when the page first moves to it
      await expect.poll(() => scrollY, { interval: 5 }).toBeGreaterThan(0);
      // #then it has landed on the row in that one step
      const box = (container.querySelector('[data-cited]') as Element).getBoundingClientRect();
      expect([box.top >= 0, box.bottom <= innerHeight]).toEqual([true, true]);
    });

    it('brings the lit row back at once when the page above it grows', async () => {
      // #given a page that does not anchor its scroll, the lit row in view
      document.documentElement.style.overflowAnchor = 'none';
      const tall = document.createElement('div');
      try {
        const profile = profileOf(EXACT);
        const { container } = await openPage(profile, { hash: () => `#${profile.id}/hd:type:manifestor` });
        await expect.poll(() => cited(container)).toEqual(['hd.type']);
        const row = page.elementLocator(container.querySelector('[data-cited]') as Element);
        await expect.element(row).toBeInViewport();
        const before = scrollY;
        // #when something above it grows
        tall.style.height = '2000px';
        container.querySelector('main')?.prepend(tall);
        // #then the first move brings the row back whole, not partway
        await expect.poll(() => scrollY, { interval: 5 }).not.toBe(before);
        const box = (container.querySelector('[data-cited]') as Element).getBoundingClientRect();
        expect([box.top >= 0, box.bottom <= innerHeight]).toEqual([true, true]);
      } finally {
        tall.remove();
        document.documentElement.style.overflowAnchor = '';
      }
    });

    it('keeps the lit row in view while the charts above it finish drawing', async () => {
      // #given a page that, like Safari, does not anchor its scroll, opened on a link to the type's row
      document.documentElement.style.overflowAnchor = 'none';
      try {
        const profile = profileOf(EXACT);
        const { container } = await openPage(profile, { hash: () => `#${profile.id}/hd:type:manifestor` });
        await expect.poll(() => cited(container)).toEqual(['hd.type']);
        const row = page.elementLocator(container.querySelector('[data-cited]') as Element);
        await expect.element(row).toBeInViewport();
        // #when something above the row grows late, as a figure still drawing does
        const tall = document.createElement('div');
        tall.style.height = '2000px';
        container.querySelector('main')?.prepend(tall);
        // #then the row is brought back into view
        await expect.element(row).toBeInViewport();
        tall.remove();
      } finally {
        document.documentElement.style.overflowAnchor = '';
      }
    });

    it('keeps the lit row in view for as long as the charts above it keep growing, however slow the device', async () => {
      // #given a page that, like Safari, does not anchor its scroll, opened on a link to the type's row
      document.documentElement.style.overflowAnchor = 'none';
      const grown: HTMLElement[] = [];
      try {
        const profile = profileOf(EXACT);
        const { container } = await openPage(profile, { hash: () => `#${profile.id}/hd:type:manifestor` });
        await expect.poll(() => cited(container)).toEqual(['hd.type']);
        const row = page.elementLocator(container.querySelector('[data-cited]') as Element);
        await expect.element(row).toBeInViewport();
        // #when something above the row grows a little at a time for six seconds, as a slow device draws
        for (let step = 0; step < 8; step += 1) {
          await new Promise((resolve) => setTimeout(resolve, 750));
          const piece = document.createElement('div');
          piece.style.height = '600px';
          container.querySelector('main')?.prepend(piece);
          grown.push(piece);
        }
        // #then the row is still brought back into view after the last of it
        await expect.element(row).toBeInViewport();
      } finally {
        for (const piece of grown) piece.remove();
        document.documentElement.style.overflowAnchor = '';
      }
    });

    it('lets the lit row go once the page has stopped growing, so a later change moves the page as usual', async () => {
      // #given a page that does not anchor its scroll, opened on a link to the type's row, left still for a while
      document.documentElement.style.overflowAnchor = 'none';
      const tall = document.createElement('div');
      try {
        const profile = profileOf(EXACT);
        const { container } = await openPage(profile, { hash: () => `#${profile.id}/hd:type:manifestor` });
        await expect.poll(() => cited(container)).toEqual(['hd.type']);
        const row = page.elementLocator(container.querySelector('[data-cited]') as Element);
        await expect.element(row).toBeInViewport();
        await new Promise((resolve) => setTimeout(resolve, 2500));
        // #when something above it grows long after
        tall.style.height = '3000px';
        container.querySelector('main')?.prepend(tall);
        await new Promise((resolve) => setTimeout(resolve, 500));
        // #then the page is not pulled back to the row
        await expect.element(row).not.toBeInViewport();
      } finally {
        tall.remove();
        document.documentElement.style.overflowAnchor = '';
      }
    });

    it('opens the fold that holds a cited row', async () => {
      const profile = profileOf(EXACT);
      const { container } = await openPage(profile, { hash: () => `#${profile.id}/hd:channel:1-8` });
      await expect.poll(() => cited(container)).toEqual(['hd.channel.1-8']);
      expect(container.querySelector('[data-cited]')?.closest('details')?.open).toBe(true);
    });

    it('shows the D9 for a D9 placement', async () => {
      const profile = profileOf(EXACT);
      const { container } = await openPage(profile, { hash: () => `#${profile.id}/jy:moon:d9:virgo` });
      await expect.element(page.getByRole('button', { name: 'D9' })).toHaveAttribute('aria-pressed', 'true');
      await expect.poll(() => cited(container)).toEqual(['jy.d9.moon']);
    });

    it('lights the line of right now that cites a period', async () => {
      const profile = profileOf(EXACT);
      const { container } = await openPage(profile, { hash: () => `#${profile.id}/jy:dasha:jupiter` });
      await expect.element(page.getByText('Maha dasha', { exact: true })).toBeVisible();
      await expect.poll(() => cited(container)).toEqual(['LI']);
    });

    it('moves the light when another note links to the open chart', async () => {
      // #given the chart open with the Moon's house lit
      const profile = profileOf(EXACT);
      let hash = `#${profile.id}/jy:moon:house:9`;
      const { container } = await openPage(profile, { hash: () => hash });
      await expect.poll(() => cited(container)).toEqual(['jy.moon']);
      // #when a link to the Sun's sign opens on the same chart
      hash = `#${profile.id}/jy:sun:sign:sagittarius`;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      // #then the Sun's row is lit instead, and the Sun selected
      await expect.poll(() => cited(container)).toEqual(['jy.sun']);
      await expect
        .element(page.getByRole('button', { name: 'Sun', exact: true }))
        .toHaveAttribute('aria-pressed', 'true');
    });
  });

  it('switches the Jyotish chart between D1, D9 and D10', async () => {
    const { container } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Jyotish')).toBeVisible();
    const moonSign = (): string | null | undefined =>
      container.querySelector('[data-graha="moon"]')?.getAttribute('data-sign');
    expect(moonSign()).toBe('taurus');
    await page.getByRole('button', { name: 'D9' }).click();
    await expect.poll(moonSign).toBe('virgo');
    expect(container.querySelector('[data-fact="jy.d9.moon"]')).not.toBeNull();
    await page.getByRole('button', { name: 'D10' }).click();
    await expect.poll(moonSign).toBe('libra');
    await expect.element(page.getByRole('button', { name: 'D10' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('a convention change recomputes the chart and saves it with the profile', async () => {
    const { store, engine } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await page.getByText('Conventions', { exact: true }).click();
    await page.getByText('Julian year (365.25 days)').click();
    await vi.waitFor(async () =>
      expect((await store.get(EXACT_ID))?.conventions).toEqual({ jyotish: { dashaYearDays: 365.25 } }),
    );
    expect(engine.calls.chart).toEqual([{ jyotish: { dashaYearDays: 365.25 } }]);
    expect((await store.get(EXACT_ID))?.envelope?.conventions.jyotish.dashaYearDays).toBe(365.25);
    await vi.waitFor(() => expect(document.querySelector('.conv')?.textContent).toContain('changed from default'));
  });

  it('window charts show "depends on your birth time"', async () => {
    await openPage(profileOf(WINDOW));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await expect
      .element(page.getByText('Depends on your birth time: Manifestor (74%) or Projector (26%).'))
      .toBeVisible();
    await expect.element(page.getByText(/^Your birth time is unknown, so the sky is drawn at noon\./)).toBeVisible();
  });

  it('computes a chart the home page saved without one, and keeps it', async () => {
    const { store, engine } = await openPage(profileOf(EXACT, { envelope: null }));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    expect(engine.calls.chart).toHaveLength(1);
    expect((await store.get(EXACT_ID))?.envelope).not.toBeNull();
    expect(page.getByText(/Recomputed with engine/).elements()).toHaveLength(0);
  });

  it('recomputes a chart an older engine made, and says so', async () => {
    await openPage(profileOf({ ...EXACT, engine: { ...EXACT.engine, version: '0.0.9' } }));
    await expect.element(page.getByText(`Recomputed with engine ${VERSION}.`)).toBeVisible();
  });

  it('when the engine fails, says so plainly, keeps the birth details, and tries again with a fresh engine', async () => {
    const engine = fakeEngine();
    engine.failNext(new EngineError('wasm-load-failed', 'blocked by the browser'), 2);
    await openPage(profileOf(EXACT, { envelope: null }), { engine });
    await expect.element(page.getByRole('heading', { name: "Your charts couldn't be worked out." })).toBeVisible();
    await expect.element(page.getByText(/^This browser couldn't start the chart engine\./)).toBeVisible();
    await expect.element(page.getByText(/Your birth details are kept on this device\./)).toBeVisible();
    await expect.element(page.getByRole('heading', { level: 1, name: 'Tokyo test' })).toBeVisible();
    expect(document.body.textContent).not.toContain('blocked by the browser');
    await page.getByRole('button', { name: 'Try again' }).click();
    expect(engine.resets).toBe(1);
    await expect.element(chartHeading('Human Design')).toBeVisible();
  });

  it('says plainly when the fragment names a profile this device does not have', async () => {
    await render(ChartPage, {
      openStore: async () => storeWith([]),
      engine: fakeEngine(),
      engineVersion: VERSION,
      now: () => NOW,
      still: true,
      hash: () => '#00000000-0000-4000-8000-0000000000ff',
      afterLoad: async () => {},
      meanings: () => {},
    });
    await expect
      .element(page.getByRole('heading', { name: "We couldn't find that chart on this device." }))
      .toBeVisible();
    await expect.element(page.getByRole('link', { name: 'Read your sky' })).toHaveAttribute('href', '/#yours');
  });

  it("says so in a plain sentence when the browser won't remember a setting, and the chart stays", async () => {
    const store = await storeWith([profileOf(EXACT)], { refuseSettings: true });
    await openPage(profileOf(EXACT), { store });
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await expect
      .element(page.getByText("This browser didn't let the page remember which chart you opened."))
      .toBeVisible();
    await page.getByRole('button', { name: 'North Indian' }).click();
    await expect.element(page.getByRole('button', { name: 'North Indian' })).toHaveAttribute('aria-pressed', 'true');
    await expect
      .element(
        page.getByText(
          "This browser didn't let the page remember that chart style. It lasts until you close the page.",
        ),
      )
      .toBeVisible();
  });

  it("in a window that can't keep anything, says so and offers the chart as a file", async () => {
    const download = vi.fn();
    const store = await storeWith([profileOf(EXACT)], { persistent: false });
    await openPage(profileOf(EXACT), { store, download });
    await expect.element(page.getByText("This window can't keep your chart. Export it to keep a copy.")).toBeVisible();
    await page.getByRole('button', { name: 'Export' }).click();
    await vi.waitFor(() =>
      expect(download).toHaveBeenCalledWith('yuhd-2026-12-18.yuhd', expect.stringContaining('"label": "Tokyo test"')),
    );
  });

  it('exports the chart with its kept readings', async () => {
    // #given a chart with a kept reading, in a window that offers it as a file
    const download = vi.fn();
    const profile = profileOf(EXACT);
    const store = await storeWith([profile], { persistent: false });
    await store.putReading(readingOf({ profileId: profile.id, text: 'Kept words ⟦hd:type:manifestor⟧.' }));
    await openPage(profile, { store, download });
    // #when it is exported
    await page.getByRole('button', { name: 'Export' }).click();
    // #then the file carries the reading under the chart's profile
    await vi.waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    const [, text] = download.mock.calls[0] as [string, string];
    expect(JSON.parse(text).profiles[0].readings.map((r: { text: string }) => r.text)).toEqual([
      'Kept words ⟦hd:type:manifestor⟧.',
    ]);
  });

  it("exports the chart alone, and says so, when the browser won't read its readings", async () => {
    // #given a chart whose readings can't be read
    const download = vi.fn();
    const profile = profileOf(EXACT);
    const store = await storeWith([profile], { persistent: false });
    store.readings = async () => {
      throw new DOMException('The store is gone.', 'InvalidStateError');
    };
    await openPage(profile, { store, download });
    // #when it is exported
    await page.getByRole('button', { name: 'Export' }).click();
    // #then the chart still goes, and the page says what's missing
    await expect
      .element(
        page.getByText(
          "This browser didn't let the page read your readings, so the file holds your chart without them.",
        ),
      )
      .toBeVisible();
    expect(download).toHaveBeenCalledWith('yuhd-2026-12-18.yuhd', expect.stringContaining('"readings": []'));
  });

  it('says the chart engine stopped, and offers to try again, when it is reset under the chart’s work', async () => {
    // #given the engine working out a chart the profile lacks
    const engine = fakeEngine();
    const release = engine.hold();
    await openPage(profileOf(EXACT, { envelope: null }), { engine });
    await expect.element(page.getByText('Working out your charts…')).toBeVisible();
    // #when it is reset under that work
    engine.reset();
    release();
    // #then the page says so, rather than waiting forever
    await expect
      .element(page.getByText(/^The chart engine stopped before it worked out your charts\. Try again\./))
      .toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.element(chartHeading('Human Design')).toBeVisible();
  });

  it('shows it is working out where you are now after a window chart’s conventions change, then the next turning points', async () => {
    // #given a window chart whose next luck pillar the strip names
    const engine = windowLuckEngine();
    await openPage(profileOf(WINDOW), { engine });
    await expect.poll(nextLuckPillars).toBeGreaterThan(0);
    let answer = (): void => {};
    engine.gate(new Promise<void>((resolve) => (answer = resolve)));
    // #when the luck pillars' start changes, and the new report about now is still on its way
    await page.getByText('Conventions', { exact: true }).click();
    await page.getByText('China 95').click();
    await vi.waitFor(() => expect(document.querySelector('.conv')?.textContent).toContain('changed from default'));
    // #then the strip says it is working, and once the report arrives it names the next luck pillar again
    await expect.element(page.getByText('Working out where you are now…')).toBeVisible();
    answer();
    await expect.poll(nextLuckPillars).toBeGreaterThan(0);
  });

  it('offers to try again when where you are now fails after a window chart’s conventions change', async () => {
    const engine = windowLuckEngine();
    await openPage(profileOf(WINDOW), { engine });
    await expect.poll(nextLuckPillars).toBeGreaterThan(0);
    engine.fail();
    await page.getByText('Conventions', { exact: true }).click();
    await page.getByText('China 95').click();
    await expect
      .element(page.getByRole('heading', { name: "Where you are now couldn't be worked out." }))
      .toBeVisible();
    expect(nextLuckPillars()).toBe(0);
  });

  it('says so when the browser refused to keep a chart it computed', async () => {
    const store = await storeWith([profileOf(EXACT, { envelope: null })], { refuseWrites: true });
    await openPage(profileOf(EXACT, { envelope: null }), { store });
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await expect
      .element(page.getByText("This browser didn't let the page keep the chart, so it is worked out again next time."))
      .toBeVisible();
  });

  it('does not blame the browser when another tab changed only the conventions while the chart was worked out', async () => {
    // #given another tab that changes the conventions, with no chart yet, while this one works the chart out
    const store = await storeWith([profileOf(EXACT, { envelope: null })]);
    const raman = { ...profileOf(EXACT, { envelope: null }), conventions: { jyotish: { ayanamsa: 'raman' as const } } };
    const engine = engineThat(() => store.put({ ...raman, updatedAt: '2026-12-19T00:00:00.000Z' }));
    await openPage(profileOf(EXACT, { envelope: null }), { store, engine });
    await expect.element(chartHeading('Human Design')).toBeVisible();
    // #then the chart worked out under the old conventions is not kept, and the browser is not blamed for it
    expect({
      kept: (await store.get(EXACT_ID))?.envelope ?? null,
      blamed: page.getByText(refusal).elements().length,
    }).toEqual({
      kept: null,
      blamed: 0,
    });
  });

  it('takes back the refusal once a later chart is kept', async () => {
    // #given a browser that refuses the first chart the page keeps, and then keeps the next
    const memory = await storeWith([profileOf(EXACT, { envelope: null })]);
    let refusals = 1;
    const store: ProfileStore = {
      ...memory,
      put: async (profile) => {
        if (refusals > 0) {
          refusals -= 1;
          throw new DOMException('The disk is full.', 'QuotaExceededError');
        }
        return memory.put(profile);
      },
    };
    await openPage(profileOf(EXACT, { envelope: null }), { store });
    await expect.element(page.getByText(refusal)).toBeVisible();
    // #when another tab edits the birth place, and the page works the new chart out and keeps it
    await memory.put({
      ...profileOf(EXACT, { envelope: null }),
      details: { ...EXACT_DETAILS, place: { ...TOKYO, name: 'Kyoto', label: 'Kyoto, Japan', lat: 35.01, lon: 135.77 } },
      input: { ...EXACT.input, lat: 35.01, lon: 135.77 },
      updatedAt: '2026-12-19T00:00:00.000Z',
    });
    announce({ type: 'profiles-changed' });
    // #then the line under the name no longer says the chart was not kept
    await vi.waitFor(async () => expect((await memory.get(EXACT_ID))?.envelope?.input.lat).toBe(35.01));
    await expect.element(page.getByText(/^Born December 30, 1990 in Kyoto, Japan\./)).toBeVisible();
    expect(page.getByText(refusal).elements()).toHaveLength(0);
  });

  it('does not blame the browser when another tab deleted the profile while its chart was computed', async () => {
    const store = await storeWith([profileOf(EXACT, { envelope: null })]);
    const engine = engineThat(() => store.remove(EXACT_ID));
    await openPage(profileOf(EXACT, { envelope: null }), { store, engine });
    await expect.element(chartHeading('Human Design')).toBeVisible();
    expect(await store.get(EXACT_ID)).toBeUndefined();
    expect(page.getByText(refusal).elements()).toHaveLength(0);
  });

  it('says so under the name and in the conventions panel when the browser refused to keep a convention change', async () => {
    const store = await storeWith([profileOf(EXACT)], { refuseWrites: true });
    await openPage(profileOf(EXACT), { store });
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await page.getByText('Conventions', { exact: true }).click();
    await page.getByText('Julian year (365.25 days)').click();
    const refused = "This browser didn't let the page keep that change. It lasts until you close the page.";
    await vi.waitFor(() =>
      expect({ hero: heroStatus(), panel: panelStatus() }).toEqual({ hero: refused, panel: refused }),
    );
  });

  it('says a failed convention change in the conventions panel, where the visitor made it', async () => {
    // #given a chart whose engine fails the next change
    const engine = fakeEngine();
    await openPage(profileOf(EXACT), { engine });
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await page.getByText('Conventions', { exact: true }).click();
    engine.failNext(new EngineError('internal', 'a broken table'), 2);
    // #when the visitor makes a change
    await page.getByText('Julian year (365.25 days)').click();
    // #then the panel's status line says it failed
    await vi.waitFor(() => expect(panelStatus()).toMatch(/^Something went wrong in the chart engine\. Try again\./));
  });

  it('says in the conventions panel that a change was stopped, and to choose again, when Try again resets the engine', async () => {
    // #given where you are now could not be worked out, and a convention change still being worked out
    const engine = engineStoppedUnderTiming();
    const { store } = await openPage(profileOf(EXACT), { engine });
    await expect.element(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await page.getByText('Conventions', { exact: true }).click();
    const release = engine.hold();
    await page.getByText('Julian year (365.25 days)').click();
    await vi.waitFor(() => expect(panelStatus()).toBe('Recomputing your chart…'));
    // #when Try again resets the engine under the change
    await page.getByRole('button', { name: 'Try again' }).click();
    release();
    // #then the panel says the change was stopped, and nothing was kept
    await vi.waitFor(() =>
      expect(panelStatus()).toBe('The chart engine stopped before it made that change. Choose again.'),
    );
    expect((await store.get(EXACT_ID))?.conventions).toEqual({});
  });

  it('does not blame the browser when another tab deleted the profile during a convention change', async () => {
    const { store } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await store.remove(EXACT_ID);
    await page.getByText('Conventions', { exact: true }).click();
    await page.getByText('Julian year (365.25 days)').click();
    await vi.waitFor(() => expect(document.querySelector('.conv')?.textContent).toContain('changed from default'));
    expect(page.getByText(refusal).elements()).toHaveLength(0);
  });

  it('announces working and failing through live regions that were on the page before their words', async () => {
    let release = (): void => {};
    const opened = new Promise<void>((resolve) => {
      release = resolve;
    });
    const engine = engineThat(() => opened);
    engine.failNext(new EngineError('wasm-load-failed', 'blocked by the browser'), 2);
    const { container } = await openPage(profileOf(EXACT, { envelope: null }), { engine });
    await expect.element(page.getByText('Working out your charts…')).toBeVisible();
    const working = [...container.querySelectorAll('[role="status"]')].find(
      (node) => node.textContent === 'Working out your charts…',
    );
    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toBe('');

    release();

    await expect.element(page.getByRole('heading', { name: "Your charts couldn't be worked out." })).toBeVisible();
    expect(container.querySelector('[role="alert"]')).toBe(alert);
    expect(alert?.textContent).toMatch(/^This browser couldn't start the chart engine\./);
    expect(working?.isConnected).toBe(true);
    expect(working?.textContent).toBe('');
  });

  it("marks the BaZi day master's Han characters as Chinese in the line under the title", async () => {
    await openPage(profileOf(EXACT));
    const bazi = page.getByRole('region', { name: 'BaZi', exact: true });
    await expect.element(bazi).toBeVisible();
    const han = bazi.element().querySelector('.meta [lang="zh-Hans"]');
    expect(han?.textContent).toMatch(/^[㐀-鿿]+$/);
  });

  it('does not blame the browser when another tab forgot everything while the chart was computed', async () => {
    const store = await storeWith([profileOf(EXACT, { envelope: null })]);
    const engine = engineThat(async () => {
      store.get = async () => {
        throw new DOMException('The database connection is closing.', 'InvalidStateError');
      };
    });
    await openPage(profileOf(EXACT, { envelope: null }), { store, engine });
    await expect.element(chartHeading('Human Design')).toBeVisible();
    expect(page.getByText(refusal).elements()).toHaveLength(0);
  });

  it('never lets an older answer about now replace a newer one', async () => {
    const dasha = TIMING.current.dasha;
    if (!dasha) throw new Error('the timing fixture has a dasha');
    const newer: TimingReport = { ...TIMING, current: { ...TIMING.current, dasha: { ...dasha, maha: 'saturn' } } };
    const engine = engineTiming([newer]);
    const held = heldLoad();
    const { container } = await openPage(profileOf(EXACT), { engine, afterLoad: held.afterLoad });
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await page.getByText('Conventions', { exact: true }).click();
    await page.getByText('Julian year (365.25 days)').click();
    await expect.poll(() => mahaDasha(container)).toBe('Saturn');

    held.load();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(mahaDasha(container)).toBe('Saturn');
  });

  it('offers to try again when the engine stops before it says where you are now', async () => {
    await openPage(profileOf(EXACT), { engine: engineStoppedUnderTiming() });
    await expect
      .element(page.getByRole('heading', { name: "Where you are now couldn't be worked out." }))
      .toBeVisible();
    await expect
      .element(page.getByText(/^The chart engine stopped before it worked out where you are now\. Try again\./))
      .toBeVisible();

    await page.getByRole('button', { name: 'Try again' }).click();

    await expect.element(page.getByText('Maha dasha', { exact: true })).toBeVisible();
  });

  it('waits for the page to load before it asks the engine for a chart the profile lacks', async () => {
    const held = heldLoad();
    const { engine } = await openPage(profileOf(EXACT, { envelope: null }), { afterLoad: held.afterLoad });
    await expect.element(page.getByText('Working out your charts…')).toBeVisible();
    expect(engine.calls.chart).toEqual([]);

    held.load();

    await expect.element(chartHeading('Human Design')).toBeVisible();
    expect(engine.calls.chart).toHaveLength(1);
  });

  it('shows a current saved chart at once, before the page has loaded', async () => {
    const held = heldLoad();
    const { engine } = await openPage(profileOf(EXACT), { afterLoad: held.afterLoad });
    await expect.element(chartHeading('Human Design')).toBeVisible();
    expect(engine.calls.timing).toEqual([]);
  });

  it('pauses its animations while the page is hidden, and resumes them when it shows again', async () => {
    const { container } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    const root = container.querySelector('.chart-page');
    const threads = container.querySelector<SVGSVGElement>('svg.chart-threads');
    const show = (hidden: boolean): void => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
      document.dispatchEvent(new Event('visibilitychange'));
    };
    try {
      show(true);
      await expect.poll(() => root?.classList.contains('paused')).toBe(true);
      expect(threads?.animationsPaused()).toBe(true);

      show(false);
      await expect.poll(() => root?.classList.contains('paused')).toBe(false);
      expect(threads?.animationsPaused()).toBe(false);
    } finally {
      Reflect.deleteProperty(document, 'hidden');
    }
  });

  it("sizes the sky from the hero's own width, and the band from the page's", async () => {
    const { container } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    const hero = container.querySelector('.sky-hero');
    const skyWidth = container.querySelector('.sky-svg')?.getAttribute('viewBox')?.split(' ')[2];
    const bandWidth = container.querySelector('.band-svg')?.getAttribute('viewBox')?.split(' ')[2];
    expect(skyWidth).toBe(String(hero?.clientWidth));
    expect(bandWidth).toBe(String(document.documentElement.clientWidth));
  });
});

describe('the chart page on a desktop', () => {
  const restore = { width: 0, height: 0 };

  beforeAll(async () => {
    restore.width = innerWidth;
    restore.height = innerHeight;
    await page.viewport(1440, 900);
  });

  afterAll(async () => {
    await page.viewport(restore.width, restore.height);
  });

  const heightOf = (root: HTMLElement, selector: string): number =>
    root.querySelector(selector)?.getBoundingClientRect().height ?? 0;
  const arcOf = (root: HTMLElement): string | null | undefined =>
    root.querySelector('.sky-hero .arc')?.getAttribute('d');
  const frames = async (count: number): Promise<void> => {
    for (let frame = 0; frame < count; frame += 1) await new Promise(requestAnimationFrame);
  };
  /** Whether every point of the drawn arc within a line of the hero's words lies below that line. */
  const arcUnderWords = (root: HTMLElement) => (): boolean => {
    const sky = root.querySelector('.sky-hero')?.getBoundingClientRect();
    if (!sky) return false;
    const points = [...(arcOf(root) ?? '').matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map((m) => ({
      x: Number(m[1]),
      y: Number(m[2]),
    }));
    const lines = [...root.querySelectorAll('.who [data-sky-text]')].flatMap((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    });
    return lines.every((line) =>
      points
        .filter((p) => p.x >= line.left - sky.left && p.x <= line.right - sky.left)
        .every((p) => p.y > line.bottom - sky.top),
    );
  };

  it('draws the tall sky the approved comp draws, whatever lies under it', async () => {
    // #given a chart opened on a 1440x900 desktop
    const { container } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    // #then the sky is 78% of the view's height, as the comp's
    expect(heightOf(container, '.sky-hero')).toBe(702);
  });

  it('lowers the arc under the hero’s words when a long name brings them down over the path', async () => {
    // #given a chart whose name wraps over several lines, so the words reach down over the Sun's path
    const label = 'Tokyo test, kept under a much longer name for this one chart';
    const { container } = await openPage(profileOf(EXACT, { label }));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    // #when the guard has measured the words
    // #then wherever the words are, the arc runs under them, and the sky keeps its height
    await expect.poll(arcUnderWords(container)).toBe(true);
    expect(heightOf(container, '.sky-hero')).toBe(702);
  });

  it('keeps the off-path spans from running level with the hero’s words toward a body, and lights the gate', async () => {
    // #given a chart opened on a 1440x900 desktop with the Moon selected, whose mansion span ran level with the
    // birth line from just right of it to the Moon, and whose gate span lies on the path beside it
    const { container } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await page.getByRole('button', { name: 'Moon', exact: true }).click();
    await frames(5);
    // #when every vertex of the mansion and term spans is measured against every line of the hero's words
    const sky = container.querySelector('.sky-hero')?.getBoundingClientRect();
    const lines = [...container.querySelectorAll('.who [data-sky-text]')].flatMap((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    });
    const offPath = container.querySelectorAll('path.span[data-span="mansion"], path.span[data-span="term"]');
    const level = [...offPath].flatMap((span) =>
      [...(span.getAttribute('d') ?? '').matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)]
        .map((m) => ({ x: Number(m[1]) + (sky?.left ?? 0), y: Number(m[2]) + (sky?.top ?? 0) }))
        .filter((v) =>
          lines.some(
            (r) => v.y > r.top - PART_CLEARANCE && v.y < r.bottom + PART_CLEARANCE && v.x < r.right + SPAN_LEVEL_REACH,
          ),
        ),
    );
    // #then the spans are drawn, the gate's among them, and no vertex of an off-path span lies level with a line,
    // within 12px of its height, short of 240px past its end
    expect({ gate: container.querySelector('path.span[data-span="gate"]') !== null, level }).toEqual({
      gate: true,
      level: [],
    });
  });

  it('holds the sky still while the visitor touches bodies', async () => {
    // #given a chart opened with the Sun selected, settled
    const { container } = await openPage(profileOf(EXACT));
    await expect.element(chartHeading('Human Design')).toBeVisible();
    await frames(5);
    const before = { height: heightOf(container, '.sky-hero'), arc: arcOf(container) };
    // #when the visitor touches the Moon and a few frames pass
    await page.getByRole('button', { name: 'Moon', exact: true }).click();
    await frames(5);
    // #then the sky keeps its height and its arc
    expect({ height: heightOf(container, '.sky-hero'), arc: arcOf(container) }).toEqual(before);
  });
});

describe('the chart page on a phone', () => {
  const restore = { width: 0, height: 0 };

  beforeAll(async () => {
    restore.width = innerWidth;
    restore.height = innerHeight;
    await page.viewport(390, 844);
  });

  afterAll(async () => {
    await page.viewport(restore.width, restore.height);
  });

  const arcOf = (root: HTMLElement) => (): string | null | undefined =>
    root.querySelector('.sky-hero .arc')?.getAttribute('d');

  it('keeps the sky where it is when Earth is selected, rather than turning to the point opposite the Sun', async () => {
    const request = skyRequest('true');
    const sky = birthSky(
      EXACT.input,
      eclipticPositions(request, positionsAt(skyMoment(EXACT.input).toISOString(), request)),
    );
    expect(sky.placements.earth?.alt).toBeGreaterThan(4);
    const { container } = await openPage(profileOf(EXACT));
    await expect.poll(() => container.querySelector('[data-marker="sun"]')).not.toBeNull();
    const arc = arcOf(container);
    const before = arc();

    await page.getByRole('button', { name: 'Earth', exact: true }).click();

    await expect.poll(() => container.querySelector('[data-marker="earth"]')).not.toBeNull();
    expect(arc()).toBe(before);
  });

  it('moves the sky once per frame however many pointer moves a drag sends', async () => {
    const { container } = await openPage(profileOf(EXACT));
    await expect.poll(() => container.querySelector('[data-marker="sun"]')).not.toBeNull();
    const sky = container.querySelector('.sky-svg');
    const arc = arcOf(container);
    const before = arc();
    const frames = new Map<number, FrameRequestCallback>();
    let id = 0;
    const requested = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      id += 1;
      frames.set(id, callback);
      return id;
    });
    const cancelled = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((handle) => {
      frames.delete(handle);
    });
    try {
      sky?.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: 200, buttons: 1, bubbles: true }));
      for (const clientX of [190, 180, 170]) {
        sky?.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX, buttons: 1, bubbles: true }));
        await tick();
        expect(arc()).toBe(before);
      }
      const due = [...frames.values()];
      frames.clear();
      for (const callback of due) callback(performance.now());
      await tick();
      expect(arc()).not.toBe(before);
    } finally {
      requested.mockRestore();
      cancelled.mockRestore();
    }
  });
});
