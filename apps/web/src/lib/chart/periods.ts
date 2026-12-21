/** A run of time from the chart: a dasha or a luck pillar. A window's chart gives the range its start could fall in. */
export type Period = {
  startUtc: string;
  endUtc: string;
  startRange: { earliestUtc: string; latestUtc: string } | null;
};

const earliestStart = (period: Period): number => Date.parse(period.startRange?.earliestUtc ?? period.startUtc);
const latestStart = (period: Period): number => Date.parse(period.startRange?.latestUtc ?? period.startUtc);

/** Every period of a run that `ms` could fall in, by where in the window the birth was. */
export function periodsPossibleAt<T extends Period>(periods: readonly T[], ms: number): T[] {
  return periods.filter((period, i) => {
    const next = periods[i + 1];
    const end = next ? latestStart(next) : Date.parse(period.endUtc);
    return earliestStart(period) <= ms && ms < end;
  });
}

/** The period of a run that `ms` falls in whatever the birth time in the window, or null when that depends on it. */
export function periodHolding<T extends Period>(periods: readonly T[], ms: number): T | null {
  return (
    periods.find((period, i) => {
      const next = periods[i + 1];
      const end = next ? earliestStart(next) : Date.parse(period.endUtc);
      return latestStart(period) <= ms && ms < end;
    }) ?? null
  );
}

/** The UTC years a period's start could fall in: the same year twice when its whole range lies in one year. */
export function startYearSpan(period: Pick<Period, 'startUtc' | 'startRange'>): { from: number; to: number } {
  const year = (iso: string): number => new Date(iso).getUTCFullYear();
  return {
    from: year(period.startRange?.earliestUtc ?? period.startUtc),
    to: year(period.startRange?.latestUtc ?? period.startUtc),
  };
}
