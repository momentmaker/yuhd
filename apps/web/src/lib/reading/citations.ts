import type { ChartEnvelope, TimingReport } from '@yuhd/engine';
import { type Citation, enumerateIds, extractCitations, isWellFormedId } from '@yuhd/engine/ids';

/** found: the chart has it. not-in-chart: well formed, but not this chart's. malformed: not a citation ID at all. */
export type CitationStatus = 'found' | 'not-in-chart' | 'malformed';
export type CheckedCitation = Citation & { status: CitationStatus };
export type CitationCount = { total: number; found: number; notInChart: number; malformed: number };

/** Every ID a reading may cite: the chart's and its timing's, as the engine lists them (engine README). */
export function readingIds(envelope: ChartEnvelope, timing: TimingReport): string[] {
  return [...new Set([...enumerateIds(envelope), ...enumerateIds(timing)])].sort();
}

export function citationStatus(id: string, ids: ReadonlySet<string>): CitationStatus {
  if (!isWellFormedId(id)) return 'malformed';
  return ids.has(id) ? 'found' : 'not-in-chart';
}

export function checkCitations(text: string, ids: ReadonlySet<string>): CheckedCitation[] {
  return extractCitations(text).map((citation) => ({ ...citation, status: citationStatus(citation.id, ids) }));
}

export function countCitations(checked: readonly Pick<CheckedCitation, 'status'>[]): CitationCount {
  const count = { total: checked.length, found: 0, notInChart: 0, malformed: 0 };
  for (const { status } of checked) {
    if (status === 'found') count.found++;
    else if (status === 'not-in-chart') count.notInChart++;
    else count.malformed++;
  }
  return count;
}
