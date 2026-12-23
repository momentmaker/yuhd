import { seeded } from '../../scripts/sky/stardust.ts';
import type { Point } from './band.ts';

/** How long a turned page's dust drifts before it is gone. */
export const DISSOLVE_MS = 620;
/** How long a checked tag's motes take to fly home to the band. */
export const FLIGHT_MS = 1000;
const MOTES_A_MARK = 14;
const GRAINS_A_LINE = 40;

export type Box = { left: number; top: number; width: number; height: number };
export type Grain = Point & { vx: number; vy: number };
/** `lift`: how high its arc rises midway: a long flight home arcs, a glow at its mark barely rises. */
export type Mote = Point & { tx: number; ty: number; found: boolean; lift: number };
/** One point of dust in one frame; `found` dust is warm light, the rest the error color. */
export type Speck = Point & { alpha: number; found: boolean };

/** The old page's lines as dust (the comps' decision 6): grains over each line, more for a longer one. */
export function grainsFrom(lines: readonly Box[], seed: number): Grain[] {
  const random = seeded(seed);
  return lines.flatMap((line) =>
    Array.from({ length: Math.min(GRAINS_A_LINE, Math.floor(line.width / 14)) }, () => ({
      x: line.left + random() * line.width,
      y: line.top + random() * line.height,
      vx: (random() - 0.5) * 0.4,
      vy: -0.3 - random() * 0.6,
    })),
  );
}

/** A grain `t` ms into the turn: drifting up as it fades, gone by `DISSOLVE_MS`. */
export function grainAt(grain: Grain, t: number): Speck {
  const steps = t / 16;
  return {
    x: grain.x + grain.vx * steps,
    y: grain.y + grain.vy * steps,
    alpha: Math.max(0, 0.75 * (1 - t / DISSOLVE_MS)),
    found: true,
  };
}

/**
 * A checked tag's motes (the surface brief's "watch its tags fly home"): a found mark's fly to its bodies on the band,
 * shared out among them; a found tag with no body there (a type, a day master) glows at its own mark, rising a little
 * as it fades; a tag not in the chart drifts down near its mark instead.
 */
export function motesFrom(from: Point, homes: readonly Point[], found: boolean, seed: number): Mote[] {
  const random = seeded(seed);
  const glows = found && homes.length === 0;
  const ends =
    homes.length > 0
      ? homes
      : glows
        ? [{ x: from.x, y: from.y - 16 }]
        : [{ x: from.x + (random() - 0.5) * 120, y: from.y + 60 }];
  return Array.from({ length: MOTES_A_MARK }, (_, i) => {
    const to = ends[i % ends.length] ?? from;
    return {
      x: from.x,
      y: from.y,
      tx: to.x + (random() - 0.5) * (glows ? 24 : 6),
      ty: to.y + (random() - 0.5) * 6,
      found,
      lift: glows ? 6 : 60,
    };
  });
}

/** How much of the flight a found mote takes to fade out on arriving, so nothing is left to vanish at its end. */
const ARRIVAL = 0.2;

/**
 * A mote `u` of the way home (0 to 1): easing out along an arc that rises highest midway; a found one dims as it
 * nears its body and fades out over the last of the flight, and a stray one fades out all the way.
 */
export function moteAt(mote: Mote, u: number): Speck {
  const done = Math.min(1, Math.max(0, u));
  const e = 1 - (1 - done) ** 3;
  const arriving = Math.min(1, (1 - done) / ARRIVAL);
  return {
    x: mote.x + (mote.tx - mote.x) * e,
    y: mote.y + (mote.ty - mote.y) * e - Math.sin(e * Math.PI) * mote.lift,
    alpha: mote.found ? 0.8 * (1 - done * 0.6) * arriving : 0.6 * (1 - done),
    found: mote.found,
  };
}

/** The homes a flight may reach: those on the screen, so no mote flies off its edge to nothing. */
export function homesInView(homes: readonly Point[], width: number): Point[] {
  return homes.filter((home) => home.x >= 0 && home.x <= width);
}
