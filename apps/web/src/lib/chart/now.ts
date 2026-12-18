import type { TimingReport } from '@yuhd/engine';
import { GRAHA_NAMES, pillarName } from './names.ts';

export type NowKind = 'jy-maha' | 'jy-antar' | 'jy-pratyantar' | 'bz-luck-now' | 'bz-annual' | 'sky-turning';
export type NowLine = { key: string; kind: NowKind; ids: string[]; label: string; value: string; dates: string };

function day(iso: string, timeZone: string | undefined): string {
  return new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone });
}

export function nowStrip(
  report: TimingReport,
  options: { timeZone?: string; limit?: number } = {},
): { now: NowLine[]; ahead: NowLine[] } {
  const tz = options.timeZone;
  const span = (p: { startUtc: string; endUtc: string }): string => `${day(p.startUtc, tz)} to ${day(p.endUtc, tz)}`;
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
  const year = report.current.annual;
  now.push({
    key: 'now.annual',
    kind: 'bz-annual',
    ids: [`bz:annual:${year.year}:${year.stem}-${year.branch}`],
    label: 'This year',
    value: pillarName(year.stem, year.branch),
    dates: span(year),
  });

  const asOf = Date.parse(report.asOfUtc);
  const ahead: { at: number; line: NowLine }[] = [];
  for (const p of report.turningPoints) {
    if (p.kind === 'maha' || p.kind === 'luck') {
      const at = Date.parse(p.atUtc);
      if (at <= asOf) continue;
      const line: NowLine =
        p.kind === 'maha'
          ? {
              key: `ahead.maha.${p.atUtc}`,
              kind: 'sky-turning',
              ids: [`jy:dasha:${p.lord}`],
              label: 'Next maha dasha',
              value: GRAHA_NAMES[p.lord],
              dates: day(p.atUtc, tz),
            }
          : {
              key: `ahead.luck.${p.atUtc}`,
              kind: 'sky-turning',
              ids: [`bz:luck:${p.stem}-${p.branch}`],
              label: 'Next luck pillar',
              value: pillarName(p.stem, p.branch),
              dates: day(p.atUtc, tz),
            };
      ahead.push({ at, line });
    } else {
      const hits = p.hitsUtc.filter((hit) => Date.parse(hit) > asOf);
      const first = hits[0];
      if (!first) continue;
      const id = p.kind === 'saturn-return' ? `sky:saturn-return:${p.n}` : 'sky:uranus-opposition';
      const label = p.kind === 'saturn-return' ? `Saturn return ${p.n}` : 'Uranus opposition';
      ahead.push({
        at: Date.parse(first),
        line: {
          key: `ahead.${id}`,
          kind: 'sky-turning',
          ids: [id],
          label,
          value: hits.length > 1 ? `${hits.length} passes` : 'one pass',
          dates: hits.map((hit) => day(hit, tz)).join(', '),
        },
      });
    }
  }
  ahead.sort((a, b) => a.at - b.at);
  return { now, ahead: ahead.slice(0, options.limit ?? 4).map((entry) => entry.line) };
}
