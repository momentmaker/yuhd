import { rev } from './astro.ts';

type Rgb = [number, number, number];

/** Horizon light through the year, anchored at solar longitudes (0° is the March equinox). */
const ANCHORS: ReadonlyArray<[number, Rgb]> = [
  [0, [150, 186, 160]],
  [45, [206, 150, 168]],
  [90, [232, 170, 104]],
  [135, [222, 184, 104]],
  [180, [214, 132, 82]],
  [225, [160, 122, 156]],
  [270, [140, 162, 204]],
  [315, [150, 190, 196]],
];

/** The season's tint for the horizon glow, eased between anchors so each solar term shifts it a little. */
export function seasonTint(sunLon: number): Rgb {
  const lon = rev(sunLon);
  for (let i = 0; i < ANCHORS.length; i++) {
    const [a, ca] = ANCHORS[i] as [number, Rgb];
    const [bRaw, cb] = ANCHORS[(i + 1) % ANCHORS.length] as [number, Rgb];
    const b = bRaw <= a ? bRaw + 360 : bRaw;
    if (lon >= a && lon < b) {
      const t = (lon - a) / (b - a);
      const s = t * t * (3 - 2 * t);
      return [0, 1, 2].map((k) => Math.round((ca[k] ?? 0) + ((cb[k] ?? 0) - (ca[k] ?? 0)) * s)) as Rgb;
    }
  }
  return ANCHORS[0]?.[1] ?? [200, 160, 120];
}
