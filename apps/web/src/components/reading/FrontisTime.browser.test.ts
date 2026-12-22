import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { EXACT, WINDOW } from '../../lib/chart/testing';
import type { YearEvent } from '../../lib/reading/time-figures';
import FrontisChapter from './FrontisChapter.svelte';
import FrontisQuestion from './FrontisQuestion.svelte';
import FrontisYear from './FrontisYear.svelte';

const EVENTS: YearEvent[] = [
  { date: '2027-01-24', id: 'jy:transit:jupiter:cancer', label: 'Jupiter into Cancer' },
  { date: '2027-02-04', id: 'bz:annual:2027:ding-wei', label: '丁未' },
];

describe('the figures of time', () => {
  it('draws this chapter: the dashas and luck pillars, the current ones lit, and where the reading stands', async () => {
    const { container } = await render(FrontisChapter, { envelope: EXACT, asOfUtc: '2026-12-18T00:00:00Z' });
    await expect.element(page.getByText('you are here')).toBeInTheDocument();
    expect([...container.querySelectorAll('text.lit')].map((t) => t.textContent)).toEqual([
      'Jupiter',
      '乙酉',
      'you are here',
    ]);
    await expect.element(page.getByText('maha dashas, then luck pillars')).toBeInTheDocument();
  });

  it("draws only the luck pillars for an unknown birth time, whose dashas the engine can't fix", async () => {
    const { container } = await render(FrontisChapter, { envelope: WINDOW, asOfUtc: '2026-12-18T00:00:00Z' });
    await expect.element(page.getByText('luck pillars', { exact: true })).toBeInTheDocument();
    expect([
      container.querySelectorAll('line.line').length,
      [...container.querySelectorAll('text.name')].map((t) => t.textContent),
    ]).toEqual([1, ['you are here']]);
  });

  it('names only the dashas for a chart with no luck pillars', async () => {
    const noLuck = { ...EXACT, bazi: { ...EXACT.bazi, luck: null } };
    const { container } = await render(FrontisChapter, { envelope: noLuck, asOfUtc: '2026-12-18T00:00:00Z' });
    await expect.element(page.getByText('maha dashas', { exact: true })).toBeInTheDocument();
    expect(container.querySelectorAll('text[lang="zh-Hans"]').length).toBe(0);
  });

  it('draws the year ahead as an arc of its dated turns, the cited ones lit, every one named on a wide page', async () => {
    // #given a page 660 pixels wide
    const target = document.body.appendChild(document.createElement('div'));
    target.style.width = '660px';
    // #when the year is drawn (`events` is also one of Svelte's mount options, so the props are passed as props)
    const { container } = await render(FrontisYear, {
      target,
      props: { events: EVENTS, asOfUtc: '2026-12-18T00:00:00Z', cited: new Set(['jy:transit:jupiter:cancer']) },
    });
    // #then the cited turn is lit, and the year pillar is named too, in its own characters
    await expect.element(page.getByText('Jupiter into Cancer')).toBeInTheDocument();
    expect([...container.querySelectorAll('circle.lit')].length).toBe(1);
    await expect.poll(() => container.querySelector('text[lang="zh-Hans"]')?.textContent).toBe('丁未');
    target.remove();
  });

  it('sets the question in the words it was asked, for every reader', async () => {
    const { container } = await render(FrontisQuestion, { text: 'Why do I keep starting over?' });
    await expect.element(page.getByText('Why do I keep starting over?')).toBeVisible();
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
  });
});
