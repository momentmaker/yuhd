import type { ChartEnvelope, ConventionsOverride, TimingReport } from '@yuhd/engine';
import { birthDate } from '../chart/header-text.ts';
import type { Profile } from '../storage/profiles.ts';
import { type CitationCount, checkCitations, countCitations } from './citations.ts';
import type { Block } from './markdown.ts';
import { type ReadingRequest, ticksFor, VOICES } from './menu.ts';
import type { PromptFact } from './notes.ts';
import { PROMPT_VERSION } from './prompt.ts';
import type { ReadingRecord } from './record.ts';

/** The longest reading the paste box takes (spec §3.4), as `.yuhd` files hold it. */
export const PASTE_MAX = 200_000;

/** What a prompt, or a reading pasted with none, is checked against: the chart, its year as of a moment, and its IDs. */
export type PromptMade = {
  profile: Pick<Profile, 'id' | 'input'>;
  envelope: ChartEnvelope;
  timing: TimingReport;
  ids: readonly string[];
  /** The local date the prompt was made on, YYYY-MM-DD. */
  today: string;
  now: Date;
};

export type PasteCheck = { ok: true; count: CitationCount } | { ok: false; problem: string };
/** A paste, checked: drawn and counted with the facts its tags name, or what is wrong with it. */
export type CheckedPaste =
  | { ok: true; count: CitationCount; blocks: Block[]; facts: ReadonlyMap<string, readonly PromptFact[]> }
  | { ok: false; problem: string };
export type CitationSummary = { total: string; found: string; missing: string | null; unreadable: string | null };

/** The conventions a chart was computed with, whole, so a later engine default can't change it when it is rebuilt. */
export function conventionsInUse(envelope: ChartEnvelope): ConventionsOverride {
  const { jyotish, humanDesign, bazi } = envelope.conventions;
  return { jyotish: { ...jyotish }, humanDesign: { ...humanDesign }, bazi: { ...bazi } };
}

/** A copied prompt, kept waiting for its reading with what will check it (spec §2.3 step 4). */
export function waitingRecord(made: PromptMade, request: ReadingRequest, prompt: string): ReadingRecord {
  return {
    id: crypto.randomUUID(),
    profileId: made.profile.id,
    createdAt: made.now.toISOString(),
    state: 'waiting',
    keptAt: null,
    request,
    promptDate: made.today,
    asOfUtc: made.timing.asOfUtc,
    promptVersion: PROMPT_VERSION,
    engineVersion: made.envelope.engine.version,
    input: made.profile.input,
    conventions: conventionsInUse(made.envelope),
    prompt,
    source: { path: 'copy' },
    text: '',
    ids: [...made.ids],
    thread: [],
    stoppedEarly: false,
  };
}

/**
 * A reading written with the visitor's own key, kept when its stream ends (spec §2.3 step 5): made and checked like a
 * copied prompt, with what wrote it, and marked when it was stopped early (spec §7).
 */
export function ownKeyRecord(
  made: PromptMade,
  request: ReadingRequest,
  prompt: string,
  text: string,
  source: { path: 'own-key' | 'free'; provider: string; model: string },
  { stoppedEarly, now }: { stoppedEarly: boolean; now: Date },
): ReadingRecord {
  return {
    ...waitingRecord(made, request, prompt),
    state: 'kept',
    keptAt: now.toISOString(),
    text,
    source,
    stoppedEarly,
  };
}

/** A pasted reading, kept as the answer to its waiting prompt: the same record, with the prompt's checks. */
export function answeredRecord(waiting: ReadingRecord, text: string, now: Date): ReadingRecord {
  return { ...waiting, state: 'kept', keptAt: now.toISOString(), text };
}

/** A pasted reading that answers no prompt of yuhd's, kept and checked against the chart and year as they are now. */
export function pastedRecord(text: string, made: PromptMade): ReadingRecord {
  return {
    ...waitingRecord(made, { ticks: [], voice: 'gentle', question: '', child: false }, ''),
    state: 'kept',
    keptAt: made.now.toISOString(),
    request: null,
    promptVersion: null,
    prompt: null,
    text,
  };
}

/** Whether a paste can be checked, and if so its tags counted (spec §3.4). */
export function checkPaste(text: string, ids: ReadonlySet<string>): PasteCheck {
  if (text.trim() === '') return { ok: false, problem: 'Paste the reading first.' };
  if (text.length > PASTE_MAX) {
    return {
      ok: false,
      problem: `This is longer than any reading yuhd keeps (${PASTE_MAX.toLocaleString('en-US')} characters). Paste only the reading.`,
    };
  }
  return { ok: true, count: countCitations(checkCitations(text, ids)) };
}

/** The checked reading's summary, "38 citations · 37 in your chart · 1 not found", in parts the page styles apart. */
export function citationSummary(count: CitationCount): CitationSummary {
  return {
    total: `${count.total} ${count.total === 1 ? 'citation' : 'citations'}`,
    found: `${count.found} in your chart`,
    missing: count.notInChart > 0 ? `${count.notInChart} not found` : null,
    unreadable: count.malformed > 0 ? `${count.malformed} not readable` : null,
  };
}

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** A kept reading as the contents list it (spec §3.1): its date, its voice and what it read, and what wrote it. */
export function readingLine(record: ReadingRecord): { date: string; what: string; by: string } {
  const by = record.source.path === 'copy' ? 'from a chat' : `by ${record.source.model}`;
  const { request } = record;
  if (!request) return { date: birthDate(record.promptDate), what: 'a reading pasted here', by };
  const menu = ticksFor(request.child);
  const parts = [
    ...request.ticks.flatMap((id) => menu.filter((tick) => tick.id === id).map((tick) => lowerFirst(tick.label))),
    ...(request.question.trim() ? ['your question'] : []),
  ];
  const what = `${VOICES[request.voice].label.toLowerCase()} · ${parts.length > 0 ? parts.join(', ') : 'the core'}`;
  return { date: birthDate(record.promptDate), what, by };
}

/** The contents' earlier readings, each as `readingLine` gives it, with the time added where two share a date. */
export function earlierLines(
  records: readonly ReadingRecord[],
  timeZone: string,
): { id: string; date: string; what: string; by: string }[] {
  const lines = records.map((record) => ({ id: record.id, ...readingLine(record) }));
  return lines.map((line, i) => {
    if (!lines.some((other, j) => j !== i && other.date === line.date)) return line;
    const at = records[i]?.keptAt ?? records[i]?.createdAt ?? '';
    const time = new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone });
    return { ...line, date: `${line.date}, ${time}` };
  });
}
