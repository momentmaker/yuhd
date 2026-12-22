import { PROMPT_VERSION } from './prompt.ts';
import type { ReadingRecord } from './record.ts';

/** A kept reading of the Tokyo test chart, for tests; pass what the test is about. */
export function readingOf(over: Partial<ReadingRecord> & Pick<ReadingRecord, 'profileId'>): ReadingRecord {
  return {
    id: crypto.randomUUID(),
    createdAt: '2026-12-18T00:00:00.000Z',
    state: 'kept',
    keptAt: '2026-12-18T00:05:00.000Z',
    request: { ticks: ['gifts'], voice: 'gentle', question: '', child: false },
    promptDate: '2026-12-18',
    asOfUtc: '2026-12-18T00:00:00.000Z',
    promptVersion: PROMPT_VERSION,
    engineVersion: '0.1.1',
    input: { time: { known: true, utc: '1990-12-30T13:49:00Z' }, lat: 35.6895, lon: 139.6917, sex: 'female' },
    conventions: {},
    prompt: '# A reading of one birth moment\n',
    source: { path: 'copy' },
    text: '# For you\n\nYou inform before you act ⟦hd:type:manifestor⟧.\n',
    ids: ['hd:type:manifestor'],
    thread: [],
    stoppedEarly: false,
    ...over,
  };
}
