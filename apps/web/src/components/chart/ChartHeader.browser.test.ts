import '@fontsource-variable/ysabeau';
import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { chartTarget, profileFromPayload } from '../../lib/chart/chart-link';
import { EXACT, EXACT_ID, NOW, profileOf, WINDOW, WINDOW_ID } from '../../lib/chart/testing';
import { textHoles } from '../../lib/chart/text-holes';
import ChartNav from './ChartNav.svelte';
import ChartWho from './ChartWho.svelte';
import ProfileSwitcher from './ProfileSwitcher.svelte';

const who = {
  name: 'Tokyo test',
  birthLine: 'Born December 30, 1990 in Tokyo, Japan. 10:49 PM, read as UTC+9 (Japan Standard Time).',
  conventionsLong: 'Lahiri ayanamsa · Jyotish mean node · engine 0.1.1 (unbuilt)',
  conventionsShort: 'default conventions · engine 0.1.1 (unbuilt)',
  warnings: ['Sex was skipped, so the BaZi luck pillars are left out. They are never assumed.'],
  recomputed: 'Recomputed with engine 0.1.1.',
  notice: '',
  keeps: true,
  fromLink: false,
  daylight: false,
  onexport: () => {},
  onconventions: () => {},
};

describe('the words under the name', () => {
  it('name the profile and say how its time was read, which conventions and engine, and any warning', async () => {
    await render(ChartWho, who);
    await expect.element(page.getByRole('heading', { level: 1, name: 'Tokyo test' })).toBeVisible();
    await expect.element(page.getByText(who.birthLine)).toBeVisible();
    await expect.element(page.getByText(who.warnings[0] ?? '')).toBeVisible();
    await expect.element(page.getByText('Recomputed with engine 0.1.1.')).toBeVisible();
    expect(document.querySelectorAll('[data-sky-text]').length).toBeGreaterThanOrEqual(5);
  });

  it('open the conventions without leaving the chart’s address', async () => {
    const onconventions = vi.fn();
    await render(ChartWho, { ...who, onconventions });
    const before = location.hash;
    await page.getByRole('button', { name: 'change' }).click();
    expect(onconventions).toHaveBeenCalledTimes(1);
    expect(location.hash).toBe(before);
  });

  it("in a window that can't keep anything, say so and offer a copy", async () => {
    const onexport = vi.fn();
    await render(ChartWho, { ...who, keeps: false, onexport });
    await expect.element(page.getByText("This window can't keep your chart. Export it to keep a copy.")).toBeVisible();
    await page.getByRole('button', { name: 'Export' }).click();
    expect(onexport).toHaveBeenCalledTimes(1);
  });

  it('say a chart a link carried onto a device that keeps profiles is not kept here, and offer a copy', async () => {
    const onexport = vi.fn();
    await render(ChartWho, { ...who, keeps: false, fromLink: true, onexport });
    await expect
      .element(
        page.getByText("This chart came from a link, so it isn't kept on this device. Export it to keep a copy."),
      )
      .toBeVisible();
    await page.getByRole('button', { name: 'Export' }).click();
    expect(onexport).toHaveBeenCalledTimes(1);
  });

  it('announce a notice in the same status element, and give an empty one no hole', async () => {
    const { container, rerender } = await render(ChartWho, who);
    const status = container.querySelector('[role="status"]');
    expect(status).not.toBeNull();
    expect(textHoles(status ? [status] : [])).toEqual([]);
    await rerender({ notice: 'Saved.' });
    expect(container.querySelector('[role="status"]')).toBe(status);
    expect(status?.textContent).toBe('Saved.');
  });

  it('leave a name the visitor typed as typed, tagged as no language: it may be Japanese, or Traditional Chinese', async () => {
    const { container } = await render(ChartWho, { ...who, name: '山田花子' });
    const heading = container.querySelector('h1');
    expect({ text: heading?.textContent, tagged: heading?.querySelector('[lang]') ?? null }).toEqual({
      text: '山田花子',
      tagged: null,
    });
  });

  it('wrap a long name instead of running under the sky', async () => {
    await render(ChartWho, { ...who, name: '祖母 in Kyoto, with a label long enough to fill most of a line' });
    const heading = document.querySelector('h1');
    expect(heading ? getComputedStyle(heading).overflowWrap : '').toBe('anywhere');
  });
});

describe('the navigation', () => {
  const profiles = [profileOf(EXACT), profileOf(WINDOW)];

  it('links to editing the birth details and to the profiles, and leaves editing out where nothing is kept', async () => {
    const { container, rerender } = await render(ChartNav, {
      profile: profiles[0] ?? null,
      profiles,
      keeps: true,
      kept: true,
    });
    // Phones hide the edit link with CSS (it is in the profiles list there), so read it from the markup.
    expect(container.querySelector('a.edit')?.getAttribute('href')).toBe(`/#edit-${EXACT_ID}`);
    await expect.element(page.getByRole('link', { name: 'Your profiles' })).toHaveAttribute('href', '/profiles');
    await rerender({ keeps: false, kept: false });
    expect(container.querySelector('a.edit')).toBeNull();
  });

  it("links to the open profile's readings where the device keeps it, and not for a chart a link carried", async () => {
    // #given the navigation of a chart the device keeps
    const { rerender } = await render(ChartNav, { profile: profiles[0] ?? null, profiles, keeps: true, kept: true });
    const reading = page.getByRole('link', { name: 'Reading', exact: true });
    await expect.element(reading).toHaveAttribute('href', `/reading#${EXACT_ID}`);
    // #when the chart is one a link carried, which the reading page can't open
    await rerender({ kept: false });
    // #then there is no link to its readings
    expect(reading.elements()).toHaveLength(0);
  });

  it('keeps to one line on a phone, cutting a long profile name short rather than wrapping it', async () => {
    // #given a phone's width, and a profile with a long name
    const [width, height] = [innerWidth, innerHeight];
    await page.viewport(390, 844);
    try {
      const long = { ...profileOf(EXACT), label: 'Grandmother, in Kyoto, 1931' };
      const { container } = await render(ChartNav, { profile: long, profiles: [long], keeps: true, kept: true });
      // #then the switcher stays one line high, every link and the switcher end inside the page, and its name is whole
      const switcher = page.getByRole('button', { name: 'Profile: Grandmother, in Kyoto, 1931' }).element();
      const size = Number.parseFloat(getComputedStyle(switcher).fontSize);
      const ends = [...(container.querySelector('nav')?.children ?? [])].map(
        (item) => item.getBoundingClientRect().right,
      );
      expect([switcher.getBoundingClientRect().height < size * 2, Math.max(...ends) <= 390]).toEqual([true, true]);
    } finally {
      await page.viewport(width, height);
    }
  });

  it('shows a ten-letter profile name whole on a 390px phone, the Reading link and all', async () => {
    // #given a phone's width, the site's font, and the seeded profile's name
    const [width, height] = [innerWidth, innerHeight];
    await page.viewport(390, 844);
    try {
      const { container } = await render(ChartNav, { profile: profiles[0] ?? null, profiles, keeps: true, kept: true });
      await document.fonts.ready;
      // #then "Tokyo test" is not cut short, and nothing runs past the page
      const name = container.querySelector('.name');
      const ends = [...(container.querySelector('nav')?.children ?? [])].map(
        (item) => item.getBoundingClientRect().right,
      );
      expect([
        name?.textContent,
        (name?.scrollWidth ?? 0) <= (name?.clientWidth ?? 0),
        Math.max(...ends) <= 390,
      ]).toEqual(['Tokyo test', true, true]);
    } finally {
      await page.viewport(width, height);
    }
  });

  it('leaves editing out for a chart a link carried, and links the device’s own profiles by their IDs', async () => {
    const { container } = await render(ChartNav, { profile: profiles[0] ?? null, profiles, keeps: true, kept: false });
    await page.getByRole('button', { name: 'Profile: Tokyo test' }).click();
    expect({
      edit: container.querySelector('a.edit'),
      link: page.getByRole('link', { name: 'Tokyo, time unknown' }).element().getAttribute('href'),
    }).toEqual({ edit: null, link: `/chart#${WINDOW_ID}` });
  });

  it('switches between profiles by link, marking the open one', async () => {
    await render(ProfileSwitcher, { current: profileOf(EXACT), profiles, keeps: true });
    const button = page.getByRole('button', { name: 'Profile: Tokyo test' });
    await expect.element(button).toHaveAttribute('aria-expanded', 'false');
    await button.click();
    await expect
      .element(page.getByRole('link', { name: 'Tokyo, time unknown' }))
      .toHaveAttribute('href', `/chart#${WINDOW_ID}`);
    await expect.element(page.getByRole('link', { name: 'Tokyo test' })).toHaveAttribute('aria-current', 'page');
    await userEvent.keyboard('{Escape}');
    await expect.element(button).toHaveAttribute('aria-expanded', 'false');
    await expect.element(button).toHaveFocus();
  });

  it('leaves the names the visitor typed untagged by language, in the button and the list', async () => {
    const named = profileOf(EXACT, { label: '陳美玲' });
    const { container } = await render(ProfileSwitcher, { current: named, profiles: [named], keeps: true });
    await page.getByRole('button', { name: 'Profile: 陳美玲' }).click();
    await expect.element(page.getByRole('link', { name: '陳美玲' })).toBeVisible();
    expect(container.querySelectorAll('[lang]')).toHaveLength(0);
  });

  it("in a window that can't keep anything, links each profile by the link that carries its birth details", async () => {
    // #given a window that keeps nothing, where a profile's ID would open nothing after a reload
    await render(ProfileSwitcher, { current: profileOf(EXACT), profiles, keeps: false });
    // #when the switcher opens
    await page.getByRole('button', { name: 'Profile: Tokyo test' }).click();
    // #then each link carries the birth details themselves
    const href = page.getByRole('link', { name: 'Tokyo, time unknown' }).element().getAttribute('href') ?? '';
    const target = chartTarget(href.slice('/chart'.length));
    const carried = target.kind === 'payload' ? profileFromPayload(target.text, NOW) : null;
    expect(carried?.details).toEqual(profileOf(WINDOW).details);
  });
});
