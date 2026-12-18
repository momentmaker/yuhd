import { type Body, type BodyName, rev } from './astro';

export interface Transit {
  moving: BodyName;
  natal: BodyName;
  /** Separation along the ecliptic, degrees. */
  orb: number;
}

const SLOW_FIRST: readonly BodyName[] = ['Saturn', 'Jupiter', 'Mars', 'Venus', 'Mercury', 'Sun', 'Moon'];

/** Where a body in the sky now sits on top of a body of the birth chart, closest first. */
export function closePasses(now: readonly Body[], natal: readonly Body[], maxOrb = 3): Transit[] {
  const out: Transit[] = [];
  for (const moving of SLOW_FIRST) {
    const a = now.find((b) => b.name === moving);
    if (!a) continue;
    for (const n of natal) {
      const d = rev(a.lon - n.lon);
      const orb = Math.min(d, 360 - d);
      if (orb <= maxOrb) out.push({ moving, natal: n.name, orb });
    }
  }
  return out.sort((x, y) => x.orb - y.orb);
}
