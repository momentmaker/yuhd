import type { ChartEnvelope } from '@yuhd/engine';
import { GRAHA_NAMES } from '../chart/names.ts';
import { periodHolding } from '../chart/periods.ts';
import type { CitationCount } from './citations.ts';
import type { ReadingRecord } from './record.ts';

type Chapter = { maha: string; antar: string; startUtc: string; endUtc: string };

function chapterAt(envelope: ChartEnvelope, ms: number): Chapter | null {
  const maha = periodHolding(envelope.jyotish.dashas ?? [], ms);
  const antar = maha ? periodHolding(maha.antars, ms) : null;
  if (!maha || !antar) return null;
  return {
    maha: GRAHA_NAMES[maha.lord],
    antar: GRAHA_NAMES[antar.lord],
    startUtc: antar.startUtc,
    endUtc: antar.endUtc,
  };
}

/**
 * How the chapter a reading was written in stands today (the comps' last page, "Then and now"): still holding, or
 * turned since. Null for a birth time known only as a range, whose dasha dates move with it.
 */
export function chapterLine(
  envelope: ChartEnvelope,
  writtenUtc: string,
  nowUtc: string,
  timeZone: string,
): string | null {
  if (!envelope.input.time.known) return null;
  const then = chapterAt(envelope, Date.parse(writtenUtc));
  const now = chapterAt(envelope, Date.parse(nowUtc));
  if (!then || !now) return null;
  const date = (iso: string): string => new Date(iso).toLocaleDateString('en-US', { dateStyle: 'long', timeZone });
  if (then.maha === now.maha && then.antar === now.antar) {
    return `Its chapter still holds: ${now.maha}, and within it ${now.antar}, until ${date(now.endUtc)}.`;
  }
  return `Its chapter has turned: it was written in ${then.maha} and ${then.antar}, and it is now ${now.maha} and ${now.antar}, since ${date(now.startUtc)}.`;
}

/** How a reading was made and checked, for its last page and its keepsake. Null `count`: its tags weren't checked. */
export function colophonLine(record: ReadingRecord, count: CitationCount | null): string {
  const made =
    record.prompt === null
      ? 'Pasted here'
      : `${record.source.path === 'copy' ? 'Written in a chat' : `Written by ${record.source.model}`} from yuhd's prompt, version ${record.promptVersion ?? 1}`;
  const checked = count
    ? `${made}${record.prompt === null ? '' : ','} and checked on this device: ${count.found} of ${count.total} tags are in your chart.`
    : `${made}. This device couldn't rebuild the chart it was written for, so its tags weren't checked.`;
  return `${checked} Charts by the yuhd engine ${record.engineVersion}.`;
}
