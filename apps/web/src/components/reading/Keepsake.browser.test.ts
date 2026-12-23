import '../../styles/global.css';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { type BookPage, bookOf } from '../../lib/reading/book';
import { constellationOf } from '../../lib/reading/constellation';
import { parseReading } from '../../lib/reading/markdown';
import type { PromptFact } from '../../lib/reading/notes';
import { threadPage } from '../../lib/reading/own-key/follow-ups';
import Keepsake from './Keepsake.svelte';

const IDS = new Set(['hd:type:manifestor', 'jy:moon:house:9', 'jy:moon:dignity:exalted']);
const FACTS = new Map<string, readonly PromptFact[]>([
  ['hd:type:manifestor', [{ line: 1, section: 'Human Design', fact: 'Type: Manifestor', detail: null }]],
  ['jy:moon:house:9', [{ line: 2, section: 'Jyotish', fact: 'Moon: Taurus 27° (house 9 · exalted)', detail: null }]],
  [
    'jy:moon:dignity:exalted',
    [{ line: 2, section: 'Jyotish', fact: 'Moon: Taurus 27° (house 9 · exalted)', detail: null }],
  ],
]);
const TEXT = [
  '# The one who starts',
  '## The core',
  'You begin ⟦hd:type:manifestor⟧. Your Moon is steady ⟦jy:moon:house:9⟧.',
  '## Your gifts',
  'Still you begin ⟦hd:type:manifestor⟧, exalted ⟦jy:moon:dignity:exalted⟧, and wrong ⟦hd:type:generator⟧.',
].join('\n\n');

async function print(unchecked = false, after: BookPage[] = []) {
  const book = bookOf(parseReading(TEXT, unchecked ? new Set() : IDS));
  const { title } = book;
  const pages = [...book.pages, ...after];
  return await render(Keepsake, {
    unchecked,
    constellation: constellationOf(pages, pages.length, { moon: { lon: 50, lat: 0 } }, { ink: true }),
    title: title ?? '',
    cover: "A reading of Tokyo test's birth moment, December 30, 1990 in Tokyo, Japan",
    kept: 'Kept December 18, 2026',
    pages,
    facts: FACTS,
    colophon: "Written in a chat from yuhd's prompt, version 1.",
  });
}

describe('the printed keepsake', () => {
  it("draws the reading's constellation, complete and in ink, on its cover, with the title under it", async () => {
    const { container } = await print();
    const cover = container.querySelector('.cover svg[role="img"]');
    expect([cover?.getAttribute('aria-label'), cover?.classList.contains('ink')]).toEqual([
      "This reading's constellation: Moon",
      true,
    ]);
    // The keepsake is hidden on screen, so its boxes can't be measured here: the constellation takes room in the cover's
    // flow, never laid over the title, as the site's own `.sky` would lay it.
    expect(cover?.parentElement ? getComputedStyle(cover.parentElement).position : null).toBe('static');
  });

  it('opens with the title, the birth and the day it was kept, then every page in order', async () => {
    const { container } = await print();
    const text = (selector: string) => [...container.querySelectorAll(selector)].map((n) => n.textContent?.trim());
    expect([text('h1'), text('.cover p'), text('h2')]).toEqual([
      ['The one who starts'],
      ["A reading of Tokyo test's birth moment, December 30, 1990 in Tokyo, Japan", 'Kept December 18, 2026'],
      ['The core', 'Your gifts', 'What it rests on'],
    ]);
  });

  it("prints a reading's questions each under the day it was asked, in Label Caps, the question in italic", async () => {
    // #given a reading with one question asked and answered
    const thread = [
      { role: 'visitor' as const, text: 'And now?', at: '2026-12-23T10:05:00.000Z' },
      { role: 'reader' as const, text: 'Begin ⟦hd:type:manifestor⟧.', at: '2026-12-23T10:05:20.000Z' },
    ];
    const asked = threadPage(thread, IDS, 'UTC');
    await print(false, asked ? [asked] : []);
    // #then the day is set in Label Caps over the question in its own italic voice
    const day = document.querySelector('.questions h3');
    const question = document.querySelector('.questions blockquote em');
    expect([
      day?.textContent,
      day && getComputedStyle(day).textTransform,
      question && getComputedStyle(question).fontStyle,
    ]).toEqual(['You asked, December 23', 'lowercase', 'italic']);
  });

  it("prints an answer's own headings as headings, never as a question's day line, and keeps a question's lines", async () => {
    // #given a question over two lines, and an answer with a heading of its own
    const thread = [
      { role: 'visitor' as const, text: 'And now?\nOr later?', at: '2026-12-23T10:05:00.000Z' },
      { role: 'reader' as const, text: '### A note\n\nBegin ⟦hd:type:manifestor⟧.', at: '2026-12-23T10:05:20.000Z' },
    ];
    const asked = threadPage(thread, IDS, 'UTC');
    await print(false, asked ? [asked] : []);
    // #then only the day is set as a day line, and the question breaks where the visitor broke it
    const [day, note] = [...document.querySelectorAll('.questions h3')];
    const question = document.querySelector('.questions blockquote') as Element;
    expect([
      day && getComputedStyle(day).textTransform,
      note && getComputedStyle(note).textTransform,
      getComputedStyle(question).whiteSpace,
    ]).toEqual(['lowercase', 'none', 'pre-line']);
  });

  it('numbers each mark in reading order, and marks resting on the same rows share a number', async () => {
    // #given two marks on the type and two on the Moon's one row, and a tag not in the chart
    const { container } = await print();
    // #when it prints
    // #then the type is 1 both times, the Moon's row 2 both times, and the stray tag 3
    expect([...container.querySelectorAll('sup')].map((sup) => sup.textContent)).toEqual(['1', '2', '1', '2', '3']);
  });

  it('lists what every number rests on, by tradition, and the tags not in the chart as such', async () => {
    const { container } = await print();
    expect(
      [...container.querySelectorAll('.notes li')].map((li) => li.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual([
      'Human Design · Type: Manifestor',
      'Jyotish · Moon: Taurus 27° (house 9 · exalted)',
      '⟦hd:type:generator⟧ is not in the chart',
    ]);
  });

  it('ends with how it was made', async () => {
    const { container } = await print();
    expect(container.querySelector('.colophon')?.textContent).toBe(
      "Written in a chat from yuhd's prompt, version 1. yuhd.com",
    );
  });

  it("prints the tags of a reading this device couldn't check as unchecked, never as wrong", async () => {
    // #given a reading imported from a file whose chart this device couldn't rebuild, so no tag could be checked
    const { container } = await print(true);
    // #when it prints
    // #then no tag is printed as wrong, and each says it wasn't checked
    expect([
      container.querySelectorAll('.miss').length,
      container.querySelector('.notes li')?.textContent?.replace(/\s+/g, ' ').trim(),
    ]).toEqual([0, "⟦hd:type:manifestor⟧ couldn't be checked on this device"]);
  });

  it('stays off the screen', async () => {
    const { container } = await print();
    const keepsake = container.querySelector('.keepsake');
    expect(keepsake && getComputedStyle(keepsake).display).toBe('none');
  });
});
