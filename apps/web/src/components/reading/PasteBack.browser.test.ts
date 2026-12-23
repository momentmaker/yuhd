import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { SkyBody } from '../../lib/chart/links';
import type { Point } from '../../lib/reading/band';
import { parseReading } from '../../lib/reading/markdown';
import type { ReadingRecord } from '../../lib/reading/record';
import { type CheckedPaste, checkPaste } from '../../lib/reading/session';
import { readingOf } from '../../lib/reading/testing';
import PasteBack from './PasteBack.svelte';

const IDS = new Set(['hd:type:manifestor']);
const MOON_HOME: ReadonlyMap<SkyBody, Point> = new Map([['moon', { x: 300, y: 30 }]]);
const READING = 'You begin ⟦hd:type:manifestor⟧. Not this ⟦hd:type:generator⟧ ⟦??⟧.';
const waitingAt = (createdAt: string, ticks: ReadingRecord['request']) =>
  readingOf({ profileId: 'p', state: 'waiting', keptAt: null, text: '', createdAt, request: ticks });

function checker(): (text: string, answering: ReadingRecord | null) => CheckedPaste {
  return (text) => {
    const result = checkPaste(text, IDS);
    return result.ok ? { ...result, blocks: parseReading(text, IDS), facts: new Map() } : result;
  };
}

async function open(waiting: ReadingRecord[] = []) {
  const calls = { check: vi.fn(checker()), keep: vi.fn(async () => {}), checked: vi.fn() };
  const rendered = await render(PasteBack, {
    waiting,
    check: calls.check,
    place: () => 'link' as const,
    href: (id: string) => id,
    onkeep: calls.keep,
    onchecked: calls.checked,
  });
  return { ...rendered, calls };
}

const paste = (text: string) => page.getByRole('textbox', { name: 'The reading, pasted' }).fill(text);
const checkIt = () => page.getByRole('button', { name: 'Check it' }).click();

describe('bringing the reading back', () => {
  it("checks a paste against today's chart when no prompt waits, and says what it found", async () => {
    // #given no waiting prompt
    const { calls } = await open();
    // #when a reading is pasted and checked
    await paste(READING);
    await checkIt();
    // #then it is checked against the chart as it is now, and the summary counts each kind of tag
    expect(calls.check).toHaveBeenCalledWith(READING, null);
    await expect
      .element(page.getByRole('status'))
      .toMatchTextContent('3 citations · 1 in your chart · 1 not found · 1 not readable');
    await expect.element(page.getByText('not in your chart', { exact: true })).toBeVisible();
    expect(calls.checked).toHaveBeenLastCalledWith(true, []);
  });

  it('answers the one waiting prompt without asking', async () => {
    const prompt = waitingAt('2026-12-18T09:00:00.000Z', {
      ticks: ['gifts'],
      voice: 'gentle',
      question: '',
      child: false,
    });
    const { calls } = await open([prompt]);
    expect(page.getByRole('group', { name: 'Which prompt does it answer?' }).elements()).toHaveLength(0);
    await paste(READING);
    await checkIt();
    expect(calls.check).toHaveBeenCalledWith(READING, prompt);
  });

  it('asks which prompt it answers when several wait, newest first, or none of them', async () => {
    // #given two waiting prompts, newest first
    const newer = waitingAt('2026-12-18T09:00:00.000Z', {
      ticks: ['gifts'],
      voice: 'gentle',
      question: '',
      child: false,
    });
    const older = waitingAt('2026-12-17T09:00:00.000Z', {
      ticks: ['love'],
      voice: 'poetic',
      question: '',
      child: false,
    });
    const { calls } = await open([newer, older]);
    // #then the newest is chosen first
    await expect.element(page.getByRole('radio', { name: /^gentle · your gifts/ })).toBeChecked();
    // #when none of them is chosen, the paste is checked against the chart as it is now
    await page.getByRole('radio', { name: 'None of these' }).click();
    await paste(READING);
    await checkIt();
    expect(calls.check).toHaveBeenLastCalledWith(READING, null);
  });

  it('asks for words when nothing was pasted, and refuses one far too long', async () => {
    await open();
    await checkIt();
    await expect.element(page.getByRole('alert')).toMatchTextContent('Paste the reading first.');
    await paste('x'.repeat(200_001));
    await checkIt();
    await expect.element(page.getByRole('alert')).toMatchTextContent(/longer than any reading yuhd keeps/);
  });

  it('keeps the checked reading, as the answer to its prompt', async () => {
    const prompt = waitingAt('2026-12-18T09:00:00.000Z', {
      ticks: ['gifts'],
      voice: 'gentle',
      question: '',
      child: false,
    });
    const { calls } = await open([prompt]);
    await paste(READING);
    await checkIt();
    await page.getByRole('button', { name: 'Keep it' }).click();
    expect(calls.keep).toHaveBeenCalledWith(READING, prompt);
    await expect.element(page.getByRole('textbox', { name: 'The reading, pasted' })).toHaveValue('');
    expect(calls.checked).toHaveBeenLastCalledWith(false, []);
  });

  it('drops a check once the paste changes, until it is checked again', async () => {
    await open();
    await paste(READING);
    await checkIt();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toBeVisible();
    await paste(`${READING} More.`);
    expect(page.getByRole('button', { name: 'Keep it' }).elements()).toHaveLength(0);
  });

  it('drops a check once a newer prompt is copied, so a kept reading answers the prompt it was checked against', async () => {
    // #given a paste checked against the one waiting prompt
    const first = waitingAt('2026-12-18T09:00:00.000Z', {
      ticks: ['gifts'],
      voice: 'gentle',
      question: '',
      child: false,
    });
    const { rerender, calls } = await open([first]);
    await paste(READING);
    await checkIt();
    await expect.element(page.getByRole('button', { name: 'Keep it' })).toBeVisible();
    // #when another prompt is copied, and waits too
    const second = waitingAt('2026-12-18T10:00:00.000Z', {
      ticks: ['love'],
      voice: 'gentle',
      question: '',
      child: false,
    });
    await rerender({ waiting: [second, first] });
    // #then the check is gone until the paste is checked again against the prompt now chosen
    expect(page.getByRole('button', { name: 'Keep it' }).elements()).toHaveLength(0);
    expect(calls.checked).toHaveBeenLastCalledWith(false, []);
  });

  it('pastes again from a clean box', async () => {
    await open();
    await paste(READING);
    await checkIt();
    await page.getByRole('button', { name: 'Paste again' }).click();
    await expect.element(page.getByRole('textbox', { name: 'The reading, pasted' })).toHaveValue('');
  });

  it("sends a checked reading's tags flying home to their bodies on the band, then clears the sky", async () => {
    // #given the Moon's place on the band, and motion allowed
    const moon = new Set(['jy:moon:sign:taurus']);
    await render(PasteBack, {
      waiting: [],
      check: (text: string) => {
        const result = checkPaste(text, moon);
        return result.ok ? { ...result, blocks: parseReading(text, moon), facts: new Map() } : result;
      },
      place: () => 'link' as const,
      href: (id: string) => id,
      onkeep: async () => {},
      homes: MOON_HOME,
      still: false,
    });
    // #when a reading citing the Moon is checked
    await paste('You feel things deeply ⟦jy:moon:sign:taurus⟧.');
    await checkIt();
    // #then its dust flies, and is gone once it has landed
    const dust = () => document.querySelectorAll('canvas.stardust').length;
    await expect.poll(dust).toBe(1);
    await expect.poll(dust, { timeout: 4000 }).toBe(0);
  });

  it('tells the page the bodies a checked reading cites, for the band to light them before its tags fly home', async () => {
    // #given a paste citing the Moon
    const moon = new Set(['jy:moon:sign:taurus']);
    const onchecked = vi.fn();
    await render(PasteBack, {
      waiting: [],
      check: (text: string) => {
        const result = checkPaste(text, moon);
        return result.ok ? { ...result, blocks: parseReading(text, moon), facts: new Map() } : result;
      },
      place: () => 'link' as const,
      href: (id: string) => id,
      onkeep: async () => {},
      onchecked,
    });
    // #when it is checked
    await paste('You feel things deeply ⟦jy:moon:sign:taurus⟧.');
    await checkIt();
    // #then the page hears the check, and the Moon
    expect(onchecked).toHaveBeenLastCalledWith(true, ['moon']);
  });

  it('keeps still when motion is reduced', async () => {
    await render(PasteBack, {
      waiting: [],
      check: checker(),
      place: () => 'link' as const,
      href: (id: string) => id,
      onkeep: async () => {},
      homes: MOON_HOME,
      still: true,
    });
    await paste(READING);
    await checkIt();
    await expect.element(page.getByRole('status')).toBeVisible();
    expect(document.querySelectorAll('canvas.stardust').length).toBe(0);
  });
});
