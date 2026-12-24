import '../../styles/global.css';
import type { TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { litHref } from '../../lib/chart/chart-link';
import { loadMeanings } from '../../lib/chart/meanings';
import { EXACT, EXACT_ID } from '../../lib/chart/testing';
import EXACT_PROMPT from '../../lib/reading/__prompts__/exact.md?raw';
import { readingIds } from '../../lib/reading/citations';
import exactTiming from '../../lib/reading/fixtures/exact-timing-1y.json';
import { parseReading } from '../../lib/reading/markdown';
import { type Place, promptFacts } from '../../lib/reading/notes';
import Prose from './Prose.svelte';

const IDS = new Set(readingIds(EXACT, exactTiming as unknown as TimingReport));
const FACTS = promptFacts(EXACT_PROMPT);
const TEXT = [
  'Steady and sure ⟦jy:moon:house:9⟧ ⟦jy:moon:dignity:exalted⟧ ⟦jy:jupiter:dignity:exalted⟧, and you begin things ⟦hd:type:manifestor⟧.',
  'A made-up claim ⟦hd:type:generator⟧ and a broken one ⟦??⟧.',
  '- A listed claim ⟦bz:day-master:geng⟧',
].join('\n\n');

async function draw(options: { place?: (id: string) => Place; unchecked?: boolean } = {}) {
  return await render(Prose, {
    blocks: parseReading(TEXT, IDS),
    facts: FACTS,
    place: options.place ?? (() => 'link'),
    href: (id: string) => litHref(EXACT_ID, id),
    unchecked: options.unchecked ?? false,
  });
}

const moon = () => page.getByRole('button', { name: /^Jyotish: Moon: Taurus 27°/ });

describe('a page of a reading', () => {
  it("draws each run of one tradition's tags as one point of light, named for what it rests on", async () => {
    // #given a page whose first claim rests on two Jyotish rows, then a Human Design tag
    const { container } = await draw();
    // #when it is drawn
    // #then the Moon and Jupiter share one mark, and no tag shows as code
    await expect.element(moon()).toHaveAccessibleName(/; Jupiter: Cancer 18°/);
    expect(container.querySelectorAll('.pt')).toHaveLength(5);
    expect(container.querySelector('p')?.textContent).not.toContain('⟦');
  });

  it("opens a point's facts under its sentence, says what each kind is once, links to the chart, and closes", async () => {
    // #given a drawn page
    const { container } = await draw();
    // #when the Moon's point is touched
    await moon().click();
    // #then its note follows its paragraph, with both rows, one "what this is" line and the chart link
    const note = page.getByRole('note');
    await expect.element(note).toMatchTextContent('Moon: Taurus 27° (Mrigashira pada 2 · house 9 · exalted)');
    await expect.element(note).toMatchTextContent('Jupiter: Cancer 18°');
    expect(container.querySelector('p')?.nextElementSibling?.getAttribute('role')).toBe('note');
    expect(note.element().textContent?.match(/Jyotish reads nine grahas/g)).toHaveLength(1);
    await expect
      .element(page.getByRole('link', { name: 'See it on the chart' }))
      .toHaveAttribute('href', `/chart#${EXACT_ID}/jy:moon:house:9`);
    await expect.element(moon()).toHaveAttribute('aria-expanded', 'true');
    await moon().click();
    await expect.element(note).not.toBeInTheDocument();
  });

  it('shows a note’s meaning in place of its “what this is” line once the family arrives, the note left open (the final review)', async () => {
    // #given the Manifestor's note open, no meaning loaded for it
    await draw();
    await page.getByRole('button', { name: /^Human Design: Type: Manifestor/ }).click();
    const note = page.getByRole('note');
    await expect.element(note).toMatchTextContent(/Your type is the broad way you meet the world/);
    // #when the types' family arrives
    await loadMeanings({
      'hd-types.json': async () => ({
        family: 'hd-types',
        meanings: { 'hd:type:manifestor': 'A test meaning of the Manifestor.' },
      }),
    });
    // #then the open note shows the meaning
    await expect.element(note).toMatchTextContent(/A test meaning of the Manifestor\./);
  });

  it('keeps one note open at a time', async () => {
    await draw();
    await moon().click();
    await page.getByRole('button', { name: /^Human Design: Type: Manifestor/ }).click();
    await expect.element(page.getByRole('note')).toMatchTextContent('Type: Manifestor');
    await expect.element(moon()).toHaveAttribute('aria-expanded', 'false');
  });

  it("marks a tag not in the chart, and one yuhd can't read, where they stand, and says what each means", async () => {
    // #given a page with both
    await draw();
    // #then each is flagged in place
    await expect.element(page.getByText('not in your chart', { exact: true })).toBeVisible();
    await expect.element(page.getByText('not a citation yuhd can read', { exact: true })).toBeVisible();
    // #when each is opened, its note says so plainly
    await page.getByRole('button', { name: 'A tag not in your chart: ⟦hd:type:generator⟧' }).click();
    await expect
      .element(page.getByRole('note'))
      .toMatchTextContent('Not in your chart. The claim before it may be wrong.');
    await page.getByRole('button', { name: "A tag yuhd can't read: ⟦??⟧" }).click();
    await expect.element(page.getByRole('note')).toMatchTextContent('Not a citation yuhd can read.');
  });

  it('says when the chart now reads a placement differently, and links only to one it still has', async () => {
    await draw({ place: (id) => (id === 'jy:moon:house:9' ? 'changed' : 'link') });
    await moon().click();
    await expect.element(page.getByRole('note')).toMatchTextContent('Your chart now reads this differently.');
    await expect
      .element(page.getByRole('link', { name: 'See it on the chart' }))
      .toHaveAttribute('href', `/chart#${EXACT_ID}/jy:jupiter:dignity:exalted`);
  });

  it("opens a listed claim's note inside its item", async () => {
    const { container } = await draw();
    await page.getByRole('button', { name: /^BaZi: Day master/ }).click();
    await expect.element(page.getByRole('note')).toBeVisible();
    expect(container.querySelector('li [role="note"]')).not.toBeNull();
  });

  it("draws the tags of a reading this device couldn't check as such, without calling them wrong", async () => {
    const { container } = await draw({ unchecked: true });
    await expect.element(page.getByText('not in your chart', { exact: true })).not.toBeInTheDocument();
    // The error color is for a tag that is wrong; an unchecked one is drawn as a quiet ring.
    const shape = container.querySelector('.pt .shape');
    expect(shape && getComputedStyle(shape).stroke).not.toBe('rgb(255, 201, 160)');
    await page.getByRole('button', { name: "A tag this device can't check: ⟦jy:moon:house:9⟧" }).click();
    await expect.element(page.getByRole('note')).toMatchTextContent("can't be checked");
  });
});
