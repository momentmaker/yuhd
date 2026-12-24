export interface Point {
  x: number;
  y: number;
}
export interface Dust {
  from: Point;
  to: Point;
  delay: number;
  twinkle: number;
  /** How bright the grain is before it moves; it brightens to ARRIVED_GLOW as it reaches the figure. */
  glow: number;
}
export type DustFrame = Point & { alpha: number; settle: number };

/** How long the home page's birth mark takes to gather: the time to progress 1, when every grain has arrived. */
export const GATHER_MS = 2600;
/** The progress at which a gathering is done: every grain has settled and the figure shows in full. */
export const GATHERED_AT = 1.4;
/** How bright a grain is once it has drifted onto the figure, before it settles. */
const ARRIVED_GLOW = 0.8;

const TAU = Math.PI * 2;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const easeOut = (t: number): number => 1 - (1 - clamp01(t)) ** 3;
const easeInOut = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

export function seeded(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

/** One grain per target, starting somewhere in the area, faint as far-off dust; one seed always scatters one way. */
export function scatterDust(
  targets: readonly Point[],
  area: { left?: number; width: number; top: number; bottom: number },
  seed: number,
  glow = 0.3,
): Dust[] {
  const rnd = seeded(seed);
  const left = area.left ?? 0;
  return targets.map((to) => ({
    from: { x: left + rnd() * area.width, y: area.top + rnd() * (area.bottom - area.top) },
    to: { x: to.x, y: to.y },
    delay: rnd() * 0.35,
    twinkle: rnd() * TAU,
    glow,
  }));
}

/**
 * A chart's grains start inside the figure's own box, over half as bright as they arrive: the box is never empty. Across
 * they start only a little past the figure's own sides, so a narrow figure in a wide box gathers in place rather than
 * sweeping in from the side (a deferred minor).
 */
export function scatterInBox(
  targets: readonly Point[],
  box: { width: number; top: number; height: number },
  seed: number,
): Dust[] {
  const xs = targets.map((p) => p.x);
  const low = xs.length > 0 ? Math.min(...xs) : 0;
  const high = xs.length > 0 ? Math.max(...xs) : box.width;
  const margin = Math.max(32, (high - low) * 0.3);
  const left = Math.max(0, low - margin);
  const right = Math.min(box.width, high + margin);
  const area = { left, width: Math.max(0, right - left), top: box.top, bottom: box.top + box.height };
  return scatterDust(targets, area, seed, 0.5);
}

/** Where a grain is at progress u (1 once every grain has arrived), how bright it is, and how far it has settled. */
export function dustAt(dust: Dust, u: number, now: number): DustFrame {
  const k = easeInOut((u - dust.delay) / (1 - 0.35));
  return {
    x: dust.from.x + (dust.to.x - dust.from.x) * k,
    y: dust.from.y + (dust.to.y - dust.from.y) * k - Math.sin(k * Math.PI) * 30,
    alpha: (dust.glow + (ARRIVED_GLOW - dust.glow) * k) * (0.75 + 0.25 * Math.sin(now / 400 + dust.twinkle)),
    settle: clamp01((u - 1) / 0.4),
  };
}

/** The progress at which the figure shows in full. */
export const FIGURE_SHOWN_AT = 1.25;
/** How much of the progress the figure takes to come in. */
const FIGURE_FADE = 0.4;

/** How much of the figure itself shows: nothing until the dust is nearly in place. */
export function figureAlpha(u: number): number {
  return easeOut((u - FIGURE_SHOWN_AT) / FIGURE_FADE + 1);
}

/** How much of a chart's dust still shows: all of it until every grain has arrived, none once the figure is in full. */
export function dustLeft(u: number): number {
  return 1 - clamp01((u - 1) / (FIGURE_SHOWN_AT - 1));
}

export function pointsAlong(segments: readonly (readonly [Point, Point])[], count: number): Point[] {
  const lengths = segments.map(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  if (total === 0 || count <= 0) return [];
  const out: Point[] = [];
  let index = 0;
  let before = 0;
  for (let k = 0; k < count; k += 1) {
    const at = (k / count) * total;
    while (index < segments.length - 1 && before + (lengths[index] ?? 0) < at) {
      before += lengths[index] ?? 0;
      index += 1;
    }
    const segment = segments[index];
    if (!segment) break;
    const length = lengths[index] ?? 0;
    const f = length > 0 ? (at - before) / length : 0;
    const [a, b] = segment;
    out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  }
  return out;
}
