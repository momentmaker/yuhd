import { readFileSync } from 'node:fs';
import type { ChartEnvelope, TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import exactJson from '../chart/fixtures/exact.json';
import exactTimingJson from './fixtures/exact-timing-1y.json';
import { ticksFor } from './menu.ts';
import { promptFacts } from './notes.ts';
import { buildPrompt } from './prompt.ts';
import { whatItReads } from './reads.ts';

const FACTS = promptFacts(
  buildPrompt({
    envelope: exactJson as unknown as ChartEnvelope,
    timing: exactTimingJson as unknown as TimingReport,
    request: { ticks: [], voice: 'gentle', question: '', child: false },
    age: 35,
    today: '2026-12-18',
    timeZone: 'UTC',
    conventions: {},
    returning: false,
  }),
);

describe('whatItReads', () => {
  it("lists the chart's lines a question reads, each led by its tradition, as the prompt words them", () => {
    // #given the gifts
    const { lines } = whatItReads(['gifts'], FACTS);
    // #then the defined channels lead, in Human Design, and Jyotish and BaZi follow
    expect(lines[0]?.tradition).toBe('hd');
    expect(lines.some((l) => l.tradition === 'hd' && l.text.includes('1–8'))).toBe(true);
    expect(new Set(lines.map((l) => l.tradition))).toEqual(new Set(['hd', 'jy', 'bz']));
  });

  it('lights the bodies those lines are about', () => {
    expect(whatItReads(['gifts'], FACTS).bodies.sort()).toEqual(['jupiter', 'moon', 'saturn']);
  });

  it("reads this chapter's current dashas and pillars from now, not the whole of the chart's time", () => {
    const { lines } = whatItReads(['chapter'], FACTS);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((l) => l.tradition === 'jy' || l.tradition === 'bz')).toBe(true);
    expect(whatItReads(['chapter'], FACTS).bodies).toContain('jupiter');
  });

  it('shows a line of the chart once, however many of its tags a question reads', () => {
    // #given the Moon's line, which carries its sign, house and dignity, read by the masks and by how you decide
    const { lines } = whatItReads(['masks', 'decide'], FACTS);
    const moon = lines.filter((l) => l.text.startsWith('Moon'));
    expect(moon.length).toBe(1);
  });

  it('keeps to eight lines, shared among the chosen questions so each shows what it reads', () => {
    // #given the gifts, which alone read more than eight lines, and this chapter
    const both = whatItReads(['gifts', 'chapter'], FACTS).lines;
    const chapter = whatItReads(['chapter'], FACTS).lines;
    // #then four lines are the gifts', the first of them first, and the chapter's own follow
    expect(both.length).toBe(Math.min(8, 4 + chapter.length));
    expect(both.slice(0, 4)).toEqual(whatItReads(['gifts'], FACTS).lines.slice(0, 4));
    expect(both.slice(4)).toEqual(chapter.slice(0, 4));
  });

  it('reads nothing when nothing is chosen', () => {
    expect(whatItReads([], FACTS)).toEqual({ lines: [], bodies: [] });
  });

  it('lists lines for every one of the seventeen questions, on the prompts as buildPrompt writes them', () => {
    // #given the adult and the child prompt snapshots
    const snapshot = (name: string) =>
      promptFacts(readFileSync(new URL(`./__prompts__/${name}.md`, import.meta.url), 'utf8'));
    const cases = [
      ...ticksFor(false).map((tick) => ({ tick: tick.id, facts: snapshot('exact') })),
      ...ticksFor(true).map((tick) => ({ tick: tick.id, facts: snapshot('child') })),
    ];
    // #then no question, adult or child, reads nothing
    expect(cases.filter(({ tick, facts }) => whatItReads([tick], facts).lines.length === 0).map((c) => c.tick)).toEqual(
      [],
    );
    expect(new Set(cases.map((c) => c.tick)).size).toBe(17);
  });
});
