import type { ChartEnvelope, TimingReport } from '@yuhd/engine';
import { GRAHA_NAMES, pillarName } from './names.ts';
import { type Period, periodsPossibleAt } from './periods.ts';

export type NowKind = 'jy-maha' | 'jy-antar' | 'jy-pratyantar' | 'bz-luck-now' | 'bz-annual' | 'sky-turning';
export type NowLine = { key: string; kind: NowKind; ids: string[]; label: string; value: string; dates: string };

type Candidate = { name: string; id: string; period: Period };

const EITHER = new Intl.ListFormat('en-US', { type: 'disjunction' });

function day(iso: string, timeZone: string | undefined): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone });
}

function month(iso: string, timeZone: string | undefined): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', timeZone });
}

/** The years a window's passes fall in: "2049", or "2034–2035". */
function passYears(firstUtc: string, lastUtc: string, timeZone: string | undefined): string {
  const year = (iso: string): string => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', timeZone });
  const from = year(firstUtc);
  const to = year(lastUtc);
  return from === to ? from : `${from}–${to}`;
}

/** Where a window's period could start, by the month: "March 2014", or "between March 2013 and March 2015". */
function startMonths(period: Period, timeZone: string | undefined): string {
  const range = period.startRange ?? { earliestUtc: period.startUtc, latestUtc: period.startUtc };
  const from = month(range.earliestUtc, timeZone);
  const to = month(range.latestUtc, timeZone);
  if (from === to) return from;
  const year = (iso: string): string => new Date(iso).toLocaleDateString('en-US', { year: 'numeric', timeZone });
  if (year(range.earliestUtc) !== year(range.latestUtc)) return `between ${from} and ${to}`;
  const name = new Date(range.earliestUtc).toLocaleDateString('en-US', { month: 'long', timeZone });
  return `between ${name} and ${to}`;
}

/** A window's line names the one period today falls in, or every one it could, by the birth time. */
function windowLine(
  key: string,
  kind: NowKind,
  label: string,
  candidates: Candidate[],
  timeZone: string | undefined,
): NowLine[] {
  const [only] = candidates;
  if (!only) return [];
  if (candidates.length === 1) {
    return [
      { key, kind, ids: [only.id], label, value: only.name, dates: `from ${startMonths(only.period, timeZone)}` },
    ];
  }
  const value = EITHER.format(candidates.map((candidate) => candidate.name));
  return [{ key, kind, ids: [], label, value, dates: 'depends on your birth time' }];
}

/** Spec §4.3: nothing is guessed. A window's dashas and luck pillars are quoted by the range their starts fall in. */
function windowNow(report: TimingReport, envelope: ChartEnvelope, timeZone: string | undefined): NowLine[] {
  const asOf = Date.parse(report.asOfUtc);
  const mahas = envelope.jyotish.dashas ?? [];
  const antars = mahas.flatMap((maha) => maha.antars.map((antar) => ({ ...antar, maha: maha.lord })));
  const pillars = envelope.bazi.luck?.pillars ?? [];
  return [
    ...windowLine(
      'now.maha',
      'jy-maha',
      'Maha dasha',
      periodsPossibleAt(mahas, asOf).map((p) => ({ name: GRAHA_NAMES[p.lord], id: `jy:dasha:${p.lord}`, period: p })),
      timeZone,
    ),
    ...windowLine(
      'now.antar',
      'jy-antar',
      'Antar dasha',
      periodsPossibleAt(antars, asOf).map((p) => ({
        name: GRAHA_NAMES[p.lord],
        id: `jy:dasha:${p.maha}:${p.lord}`,
        period: p,
      })),
      timeZone,
    ),
    ...windowLine(
      'now.luck',
      'bz-luck-now',
      'Luck pillar',
      periodsPossibleAt(pillars, asOf).map((p) => ({
        name: pillarName(p.stem, p.branch),
        id: `bz:luck:${p.stem}-${p.branch}`,
        period: p,
      })),
      timeZone,
    ),
  ];
}

function exactNow(report: TimingReport, timeZone: string | undefined): NowLine[] {
  const span = (p: { startUtc: string; endUtc: string }): string =>
    `${day(p.startUtc, timeZone)} to ${day(p.endUtc, timeZone)}`;
  const now: NowLine[] = [];
  const d = report.current.dasha;
  if (d) {
    now.push(
      {
        key: 'now.maha',
        kind: 'jy-maha',
        ids: [`jy:dasha:${d.maha}`],
        label: 'Maha dasha',
        value: GRAHA_NAMES[d.maha],
        dates: span(d.mahaPeriod),
      },
      {
        key: 'now.antar',
        kind: 'jy-antar',
        ids: [`jy:dasha:${d.maha}:${d.antar}`],
        label: 'Antar dasha',
        value: GRAHA_NAMES[d.antar],
        dates: span(d.antarPeriod),
      },
      {
        key: 'now.pratyantar',
        kind: 'jy-pratyantar',
        ids: [`jy:dasha:${d.maha}:${d.antar}:${d.pratyantar}`],
        label: 'Pratyantar dasha',
        value: GRAHA_NAMES[d.pratyantar],
        dates: span(d.pratyantarPeriod),
      },
    );
  }
  const luck = report.current.luck;
  if (luck) {
    now.push({
      key: 'now.luck',
      kind: 'bz-luck-now',
      ids: [`bz:luck:${luck.stem}-${luck.branch}`],
      label: 'Luck pillar',
      value: pillarName(luck.stem, luck.branch),
      dates: span(luck),
    });
  }
  return now;
}

export function nowStrip(
  report: TimingReport,
  envelope: ChartEnvelope,
  options: { timeZone?: string; limit?: number } = {},
): { now: NowLine[]; ahead: NowLine[] } {
  const tz = options.timeZone;
  const windowed = !envelope.input.time.known;
  const now = windowed ? windowNow(report, envelope, tz) : exactNow(report, tz);
  const year = report.current.annual;
  now.push({
    key: 'now.annual',
    kind: 'bz-annual',
    ids: [`bz:annual:${year.year}:${year.stem}-${year.branch}`],
    label: 'This year',
    value: pillarName(year.stem, year.branch),
    dates: `${day(year.startUtc, tz)} to ${day(year.endUtc, tz)}`,
  });

  const asOf = Date.parse(report.asOfUtc);
  const mahaStarts = new Map<string, Period>((envelope.jyotish.dashas ?? []).map((p) => [p.startUtc, p]));
  const luckStarts = new Map<string, Period>((envelope.bazi.luck?.pillars ?? []).map((p) => [p.startUtc, p]));
  /** When a turning point comes: on its day, or for a window, the months its start could fall in, if any is ahead. */
  const turning = (atUtc: string, starts: Map<string, Period>): string | null => {
    if (!windowed) return Date.parse(atUtc) > asOf ? day(atUtc, tz) : null;
    const period = starts.get(atUtc);
    if (!period || Date.parse(period.startRange?.latestUtc ?? atUtc) <= asOf) return null;
    return startMonths(period, tz);
  };
  const ahead: { at: number; line: NowLine }[] = [];
  for (const p of report.turningPoints) {
    if (p.kind === 'maha' || p.kind === 'luck') {
      const dates = turning(p.atUtc, p.kind === 'maha' ? mahaStarts : luckStarts);
      if (dates === null) continue;
      const line: NowLine =
        p.kind === 'maha'
          ? {
              key: `ahead.maha.${p.atUtc}`,
              kind: 'sky-turning',
              ids: [`jy:dasha:${p.lord}`],
              label: 'Next maha dasha',
              value: GRAHA_NAMES[p.lord],
              dates,
            }
          : {
              key: `ahead.luck.${p.atUtc}`,
              kind: 'sky-turning',
              ids: [`bz:luck:${p.stem}-${p.branch}`],
              label: 'Next luck pillar',
              value: pillarName(p.stem, p.branch),
              dates,
            };
      ahead.push({ at: Date.parse(p.atUtc), line });
    } else {
      const hits = p.hitsUtc.filter((hit) => Date.parse(hit) > asOf);
      const first = hits[0];
      if (!first) continue;
      const id = p.kind === 'saturn-return' ? `sky:saturn-return:${p.n}` : 'sky:uranus-opposition';
      const label = p.kind === 'saturn-return' ? `Saturn return ${p.n}` : 'Uranus opposition';
      // The engine finds a window's passes at its middle; across the window their months, and even how many there
      // are, can change, so only the years they fall in are given.
      const passes = hits.length > 1 ? `${hits.length} passes` : 'one pass';
      ahead.push({
        at: Date.parse(first),
        line: {
          key: `ahead.${id}`,
          kind: 'sky-turning',
          ids: [id],
          label,
          value: windowed ? 'Depends on your birth time' : passes,
          dates: windowed ? passYears(first, hits.at(-1) ?? first, tz) : hits.map((hit) => day(hit, tz)).join(', '),
        },
      });
    }
  }
  ahead.sort((a, b) => a.at - b.at);
  return { now, ahead: ahead.slice(0, options.limit ?? 4).map((entry) => entry.line) };
}
