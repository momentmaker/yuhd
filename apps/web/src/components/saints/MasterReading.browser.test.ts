import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import chartJson from '../../data/saints-and-sages/yogananda.chart.json';
import masterJson from '../../data/saints-and-sages/yogananda.json';
import prompt from '../../data/saints-and-sages/yogananda.prompt.md?raw';
import text from '../../data/saints-and-sages/yogananda.reading.md?raw';
import { parseChart, parseMaster } from '../../lib/saints-and-sages/masters';
import MasterReading from './MasterReading.svelte';

const master = parseMaster(masterJson, 'yogananda');
const chart = parseChart(chartJson, 'yogananda');
const open = () => render(MasterReading, { master, text, prompt, chart, still: true, meanings: () => {} });

describe("a master's page: his reading, read-only (the Saints & Sages comps' decisions 8 to 10)", () => {
  it('opens on the reading: his name above its title, his dates and their grade, and what it is', async () => {
    await open();
    await expect.element(page.getByText('Paramahansa Yogananda', { exact: true })).toBeVisible();
    await expect
      .element(page.getByRole('heading', { level: 1, name: 'The Water That Learned Its Shape' }))
      .toBeVisible();
    await expect.element(page.getByText(/^Born January 5, 1893, in Gorakhpur/)).toBeVisible();
    await expect.element(page.getByText(/^Died March 7, 1952 · birth time not recorded$/)).toBeVisible();
    await expect
      .element(page.getByText(/written by Claude Opus 5\.5 from his charts, without his\s+name/))
      .toBeVisible();
    await expect.element(page.getByRole('heading', { level: 2, name: 'The core' })).toBeVisible();
  });

  it('puts his name under the book’s figure, directly over the title, as the comps place it', async () => {
    // #given his first page
    const { container } = await open();
    await expect.element(page.getByRole('heading', { level: 1 })).toBeVisible();
    // #then the figure, his name and the title come in that order down the page
    const box = (selector: string) => container.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
    const [figure, name, title] = [box('.figure'), box('.byline'), box('h1')];
    expect([name.top >= figure.bottom, name.bottom <= title.top]).toEqual([true, true]);
  });

  it('opens on About this reading when its address names it, as its link leaves it before the script has come', async () => {
    history.replaceState(null, '', '#about');
    try {
      await open();
      await expect.element(page.getByRole('heading', { level: 2, name: 'About this reading' })).toBeVisible();
    } finally {
      history.replaceState(null, '', location.pathname + location.search);
    }
  });

  it('opens on where his dates come from when its address names the date note', async () => {
    history.replaceState(null, '', '#date-note');
    try {
      await open();
      await expect.poll(() => document.activeElement?.id).toBe('date-note');
    } finally {
      history.replaceState(null, '', location.pathname + location.search);
    }
  });

  it('turns from the grade to About this reading, to where his dates come from', async () => {
    // #given his first page
    await open();
    // #when the grade is followed
    await page.getByRole('link', { name: 'The birth date is reported: where it comes from' }).click();
    // #then the last page opens on the date note, which takes focus
    await expect.element(page.getByRole('heading', { level: 2, name: 'About this reading' })).toBeVisible();
    await expect.poll(() => document.activeElement?.id).toBe('date-note');
    await expect.element(page.getByText(/The day usually printed, 5 January/)).toBeVisible();
  });

  it('says on its last page what the model was told, and leads to his episode and to a reading of your own', async () => {
    await open();
    await page.getByRole('link', { name: 'About this reading' }).click();
    await expect.element(page.getByText(/It was not told his name, or where he was born\./)).toBeVisible();
    await expect
      .element(page.getByText('Every claim that rests on the charts ends in a mark: 62 of them, all in his chart.'))
      .toBeVisible();
    await expect.element(page.getByText('The prompt it was given')).toBeVisible();
    await expect
      .element(page.getByRole('link', { name: 'watch it on Saints & Sages' }))
      .toHaveAttribute('href', master.episode.url);
    await expect
      .element(page.getByRole('link', { name: 'on YouTube' }))
      .toHaveAttribute('href', `https://www.youtube.com/watch?v=${master.episode.youtubeId}`);
    await expect.element(page.getByRole('link', { name: 'Read your own birth moment' })).toHaveAttribute('href', '/');
  });

  it('opens a mark’s facts under its sentence, with no way to a chart page he has none of', async () => {
    const { container } = await open();
    (container.querySelector('.pt[data-status="found"]') as HTMLButtonElement).click();
    await expect.element(page.getByRole('note')).toBeVisible();
    expect(page.getByRole('link', { name: 'See it on the chart' }).elements()).toHaveLength(0);
  });

  it('leads back to the index from its contents, with no reading to start and none earlier', async () => {
    await open();
    const contents = page.getByRole('navigation', { name: 'This reading' });
    await expect
      .element(contents.getByRole('link', { name: 'Saints & Sages' }))
      .toHaveAttribute('href', '/saints-and-sages');
    expect(page.getByRole('button', { name: 'A new reading' }).elements()).toHaveLength(0);
    await expect.element(contents.getByRole('button', { name: 'About this reading' })).toBeVisible();
  });

  it('writes nothing to the visitor’s browser storage', async () => {
    // #given an empty browser
    localStorage.clear();
    const before = (await indexedDB.databases()).map((d) => d.name);
    // #when his page opens and a page turns
    await open();
    await page.getByRole('button', { name: /^On to / }).click();
    // #then nothing was kept
    expect(localStorage.length).toBe(0);
    expect((await indexedDB.databases()).map((d) => d.name)).toEqual(before);
  });
});

describe("a master's page for a master who is she (a deferred minor)", () => {
  const her = { ...master, pronoun: 'she' as const };

  it('says her charts and where she was born, not his', async () => {
    await render(MasterReading, { master: her, text, prompt, chart, still: true, meanings: () => {} });
    await expect
      .element(page.getByText(/written by Claude Opus 5\.5 from her charts, without her\s+name/))
      .toBeVisible();
  });

  it('tells in About this reading that the model wasn’t told her name, or where she was born', async () => {
    history.replaceState(null, '', '#about');
    try {
      await render(MasterReading, { master: her, text, prompt, chart, still: true, meanings: () => {} });
      await expect.element(page.getByText(/It was not told her name, or where she was born\./)).toBeVisible();
    } finally {
      history.replaceState(null, '', location.pathname + location.search);
    }
  });
});

describe("the chart meanings on a master's page (3c spec §5, the final review)", () => {
  it('starts loading them once the page has mounted, before any note is opened', async () => {
    const meanings = vi.fn();
    await render(MasterReading, { master, text, prompt, chart, still: true, meanings });
    await expect.poll(() => meanings.mock.calls.length).toBe(1);
  });
});
