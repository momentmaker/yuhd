import { describe, expect, it } from 'vitest';
import { markThread } from './threads.ts';

/** The points a path passes through, in order: every number pair after a command letter or comma. */
const ends = (d: string) => d.split(/(?=[MVHC])/).map((part) => part.slice(1).split(',').at(-1)?.trim() ?? '');

describe('markThread', () => {
  const mark = { x: 400, y: 600 };
  const body = { x: 700, y: 30 };
  const thread = markThread(mark, body, { line: 32, pageRight: 1060 });

  it('drops from the mark into the gap under its line, then runs out past the page', () => {
    expect(ends(thread).slice(0, 3)).toEqual(['400.0 606.0', '616.6', '1050.0']);
  });

  it('climbs beside the page, then bends to end just under its body on the band', () => {
    expect(ends(thread).slice(-2)).toEqual(['120.0', '700.0 39.0']);
  });

  it('never climbs down: a mark near the top bends straight to the band', () => {
    // #given a mark only 90 pixels under the band's body
    const near = markThread({ x: 400, y: 120 }, body, { line: 32, pageRight: 1060 });
    // #then it has no straight climb, only its drop under the line, and still ends under its body
    expect(near.match(/V/g)?.length).toBe(1);
    expect(ends(near).at(-1)).toBe('700.0 39.0');
  });
});
