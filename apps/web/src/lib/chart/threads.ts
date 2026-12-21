import type { Point } from './sky-view.ts';
import type { Area } from './text-holes.ts';

/** waiting: it starts in a chart still gathering from stardust, and stays unseen until the chart has formed. */
export type Thread = { from: Point; strong: boolean; waiting: boolean; d: string };

const f = (n: number): string => n.toFixed(1);
/** How far a thread strays outside the box around its two ends: its curve's overshoot, the phone's detour, its end rings. */
const STRAY = 40;

type ThreadOptions = { phone: boolean; strong: boolean; firstTop: number | null };
/** The stretch of a thread that runs straight up the column's left edge, beside the readings above it. */
export type Rail = { x: number; top: number; bottom: number };

/** On a phone, a stacked reading's thread first runs up the column's left edge, from its reading to the first one. */
export function threadRail(from: Point, to: Point, options: ThreadOptions): Rail | null {
  const top = options.firstTop;
  if (!(options.phone && options.strong && top !== null && top > to.y + 8 && from.y > top + 4)) return null;
  return { x: from.x - 11, top, bottom: from.y };
}

/** A hairline from a placement up to its body: a soft S-curve, or on a phone, up the column's left edge first. */
export function threadPath(from: Point, to: Point, options: ThreadOptions): string {
  const rail = threadRail(from, to, options);
  if (rail) {
    const { x, top } = rail;
    const k = Math.max(30, (top - to.y) * 0.5);
    return `M${f(from.x)} ${f(from.y)} Q${f(x)} ${f(from.y)} ${f(x)} ${f(from.y - 12)} L${f(x)} ${f(top + 14)} Q${f(x)} ${f(top)} ${f(from.x)} ${f(top)} C${f(from.x)} ${f(top - k)}, ${f(to.x)} ${f(to.y + k)}, ${f(to.x)} ${f(to.y)}`;
  }
  const k = Math.max(40, (from.y - to.y) * 0.5);
  return `M${f(from.x)} ${f(from.y)} C${f(from.x)} ${f(from.y - k)}, ${f(to.x)} ${f(to.y + k)}, ${f(to.x)} ${f(to.y)}`;
}

/** The part of the window the threads can cross, around all their ends: the only words they need to part around. */
export function threadReach(ends: readonly Point[], view: { width: number; height: number }): Area {
  const xs = ends.map((p) => p.x);
  const ys = ends.map((p) => p.y);
  return {
    left: Math.max(0, Math.min(...xs) - STRAY),
    top: Math.max(0, Math.min(...ys) - STRAY),
    right: Math.min(view.width, Math.max(...xs) + STRAY),
    bottom: Math.min(view.height, Math.max(...ys) + STRAY),
  };
}
