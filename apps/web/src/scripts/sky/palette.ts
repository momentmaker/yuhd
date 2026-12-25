export type Rgb = [number, number, number];

/** The sky from the zenith to the horizon at night, and the same four stops by day. */
export const NIGHT: Rgb[] = [
  [3, 5, 11],
  [7, 11, 23],
  [18, 22, 40],
  [40, 36, 50],
];
export const DAY: Rgb[] = [
  [22, 58, 110],
  [34, 80, 138],
  [60, 108, 164],
  [108, 140, 180],
];

export const NAMED_STARS: ReadonlySet<string> = new Set([
  'Sirius',
  'Canopus',
  'Arcturus',
  'Vega',
  'Capella',
  'Rigel',
  'Procyon',
  'Betelgeuse',
  'Altair',
  'Aldebaran',
  'Antares',
  'Spica',
  'Pollux',
  'Fomalhaut',
  'Deneb',
  'Regulus',
  'Alcyone',
]);

export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** How much daylight shows, 0 at night and 1 in full day, by the Sun's altitude in degrees. */
export const daylightAt = (sunAlt: number): number => clamp((sunAlt + 8) / 14);

/** The sky's four stops from the zenith down, with the season's tint in the night's horizon. */
export const skyStops = (day: number, tint: Rgb): Rgb[] =>
  NIGHT.map((n, i) => mixRgb(i === 3 ? mixRgb(n, tint, 0.16) : n, DAY[i] as Rgb, day));

export function starColor(colorIndex: number): Rgb {
  const stops: Rgb[] = [
    [175, 198, 255],
    [248, 246, 240],
    [255, 216, 164],
    [255, 176, 116],
  ];
  const t = clamp((colorIndex + 0.3) / 2.1) * 3;
  const i = Math.min(2, Math.floor(t));
  return mixRgb(stops[i] as Rgb, stops[i + 1] as Rgb, t - i).map(Math.round) as Rgb;
}
