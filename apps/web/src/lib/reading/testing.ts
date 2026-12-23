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

/** A stored `.zip`'s files by name, found through its central directory as strict readers find them; for tests. */
export function unzipped(zip: Uint8Array): Map<string, Uint8Array> {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = zip.byteLength - 22;
  if (view.getUint32(end, true) !== 0x06054b50) throw new Error('not a zip: no end record where one should be');
  const files = new Map<string, Uint8Array>();
  let at = view.getUint32(end + 16, true);
  for (let i = 0; i < view.getUint16(end + 10, true); i += 1) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error(`not a zip: no directory record at byte ${at}`);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const local = view.getUint32(at + 42, true);
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    files.set(new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLength)), zip.subarray(start, start + size));
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return files;
}
