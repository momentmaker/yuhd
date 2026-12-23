import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ChartEnvelope } from '@yuhd/engine';
import { beforeEach, describe, expect, it } from 'vitest';
import exactJson from '../../src/lib/chart/fixtures/exact.json';
import { parseMaster } from '../../src/lib/saints-and-sages/masters.ts';
import { keepDraft } from './keep.ts';
import { DATA } from './read-masters.ts';

/** The Tokyo test chart stands in for his: a Manifestor, with every period after 1895. */
const CHART = exactJson as unknown as ChartEnvelope;
const META = { model: 'claude-opus-5-5', written: '2026-12-24', promptVersion: 1 };

let data: URL;
let drafts: URL;
const master = () =>
  parseMaster(JSON.parse(readFileSync(new URL('lahiri-mahasaya.json', data), 'utf8')), 'lahiri-mahasaya');
function draft(day: string, text: string): void {
  const dir = new URL(`${day}/`, drafts);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('lahiri-mahasaya.md', dir), text);
  writeFileSync(new URL('lahiri-mahasaya.prompt.md', dir), `# A reading of one birth moment (${day})\n`);
  writeFileSync(new URL('lahiri-mahasaya.json', dir), JSON.stringify({ ...META, written: day }));
}

beforeEach(() => {
  const root = mkdtempSync(join(tmpdir(), 'keep-'));
  data = pathToFileURL(`${root}/data/`);
  drafts = pathToFileURL(`${root}/drafts/`);
  mkdirSync(data);
  mkdirSync(drafts);
  copyFileSync(new URL('lahiri-mahasaya.json', DATA), new URL('lahiri-mahasaya.json', data));
});

describe('keepDraft', () => {
  it('copies the approved draft and its prompt beside his file, and fills in the reading', () => {
    // #given a draft whose one mark is in his chart
    draft('2026-12-24', '# The quiet clerk\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.\n');
    // #when it is kept
    keepDraft(master(), CHART, { data, drafts });
    // #then the reading and its prompt sit beside his file, which now names them
    expect(readFileSync(new URL('lahiri-mahasaya.reading.md', data), 'utf8')).toContain('⟦hd:type:manifestor⟧');
    expect(readFileSync(new URL('lahiri-mahasaya.prompt.md', data), 'utf8')).toContain('(2026-12-24)');
    expect(master().reading).toEqual(META);
  });

  it('keeps the newest draft when there are several', () => {
    draft('2026-12-24', '# Older\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.\n');
    draft('2026-12-25', '# Newer\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.\n');
    keepDraft(master(), CHART, { data, drafts });
    expect(readFileSync(new URL('lahiri-mahasaya.reading.md', data), 'utf8')).toContain('# Newer');
  });

  it('refuses a draft with a mark that is not in his chart, and writes nothing', () => {
    // #given a draft citing a type the chart does not have
    draft('2026-12-24', '# Wrong\n\nHe waited to respond ⟦hd:type:generator⟧.\n');
    // #then keeping it fails, and his file is as it was
    expect(() => keepDraft(master(), CHART, { data, drafts })).toThrow(
      "lahiri-mahasaya: 1 of its 1 marks isn't in his chart, so this draft can't be kept",
    );
    expect(existsSync(new URL('lahiri-mahasaya.reading.md', data))).toBe(false);
    expect(master().reading).toBeNull();
  });

  it('says how to write a draft when there is none', () => {
    expect(() => keepDraft(master(), CHART, { data, drafts })).toThrow(
      'lahiri-mahasaya: no draft to keep. Run write:masters --yes first.',
    );
  });
});
