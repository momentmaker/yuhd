export interface Shower {
  name: string;
  /** What one meteor of the shower is called, for its label. */
  member: string;
  raHours: number;
  decDeg: number;
  /** Active window and peak as [month, day], month 1–12. */
  start: [number, number];
  peak: [number, number];
  end: [number, number];
}

export const SHOWERS: readonly Shower[] = [
  {
    name: 'Quadrantids',
    member: 'a Quadrantid',
    raHours: 15.33,
    decDeg: 49.5,
    start: [12, 28],
    peak: [1, 3],
    end: [1, 12],
  },
  { name: 'Lyrids', member: 'a Lyrid', raHours: 18.07, decDeg: 34, start: [4, 14], peak: [4, 22], end: [4, 30] },
  {
    name: 'Eta Aquariids',
    member: 'an Eta Aquariid',
    raHours: 22.53,
    decDeg: -1,
    start: [4, 19],
    peak: [5, 6],
    end: [5, 28],
  },
  { name: 'Perseids', member: 'a Perseid', raHours: 3.2, decDeg: 58, start: [7, 17], peak: [8, 12], end: [8, 24] },
  { name: 'Orionids', member: 'an Orionid', raHours: 6.33, decDeg: 15.5, start: [10, 2], peak: [10, 21], end: [11, 7] },
  { name: 'Leonids', member: 'a Leonid', raHours: 10.28, decDeg: 21.6, start: [11, 6], peak: [11, 17], end: [11, 30] },
  { name: 'Geminids', member: 'a Geminid', raHours: 7.47, decDeg: 32.2, start: [12, 4], peak: [12, 14], end: [12, 20] },
  { name: 'Ursids', member: 'an Ursid', raHours: 14.47, decDeg: 75.3, start: [12, 17], peak: [12, 22], end: [12, 26] },
];

const dayOfYear = (month: number, day: number): number =>
  Date.UTC(2001, month - 1, day) / 86_400_000 - Date.UTC(2001, 0, 0) / 86_400_000;

/** Days from a to b going forward around the year. */
const forward = (a: number, b: number): number => (b - a + 365) % 365;

export interface ActiveShower {
  shower: Shower;
  /** 1 at the peak, falling toward 0 at the ends of the window. */
  strength: number;
}

export function activeShowers(date: Date): ActiveShower[] {
  const today = dayOfYear(date.getUTCMonth() + 1, date.getUTCDate());
  const out: ActiveShower[] = [];
  for (const shower of SHOWERS) {
    const start = dayOfYear(...shower.start);
    const peak = dayOfYear(...shower.peak);
    const end = dayOfYear(...shower.end);
    if (forward(start, today) > forward(start, end)) continue;
    const rising = forward(start, today) <= forward(start, peak);
    const strength = rising
      ? forward(start, today) / Math.max(1, forward(start, peak))
      : 1 - forward(peak, today) / Math.max(1, forward(peak, end));
    out.push({ shower, strength: Math.max(0.15, strength) });
  }
  return out;
}
