import type { Point } from './band.ts';

const f = (n: number): string => n.toFixed(1);
/** How far under the middle of its mark a thread runs, as a share of the line: in the gap between two lines. */
const UNDER_LINE = 0.52;
/** How far past the page's edge a thread climbs, clear of the measure. */
const PAST_PAGE = 14;
/** A thread climbs straight until this far under its body, then bends to it. */
const BEND = 90;
/** It ends this far under its body's point, outside the ring the band draws around a lit body. */
const UNDER_BODY = 9;

/** The line height of the mark's paragraph, and the right edge of the page, in the window's pixels. */
export type ThreadRoom = { line: number; pageRight: number };

/**
 * A thread from an open mark to one of its bodies on the band (the comps' decision 3): it drops into the gap under the
 * mark's line, runs out past the page, climbs beside it and bends up to the body. A mark near the top never climbs down.
 */
export function markThread(mark: Point, body: Point, room: ThreadRoom): string {
  const below = mark.y + room.line * UNDER_LINE;
  const gap = room.pageRight + PAST_PAGE;
  const turned = below - 34;
  const bend = body.y + BEND;
  const climb = turned > bend ? ` V${f(bend)}` : '';
  return (
    `M${f(mark.x)} ${f(mark.y + 6)} V${f(below)} H${f(gap - 24)} ` +
    `C${f(gap)} ${f(below)}, ${f(gap)} ${f(below - 10)}, ${f(gap)} ${f(turned)}${climb} ` +
    `C${f(gap)} ${f(body.y + 30)}, ${f(body.x)} ${f(body.y + 40)}, ${f(body.x)} ${f(body.y + UNDER_BODY)}`
  );
}
