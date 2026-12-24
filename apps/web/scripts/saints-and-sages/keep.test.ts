import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ChartEnvelope } from '@yuhd/engine';
import { beforeEach, describe, expect, it } from 'vitest';
import exactJson from '../../src/lib/chart/fixtures/exact.json';
import { parseMaster } from '../../src/lib/saints-and-sages/masters.ts';
import { keepDraft, runFolder } from './keep.ts';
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
  writeFileSync(new URL('lahiri-mahasaya.json', dir), JSON.stringify({ ...META, written: day.slice(0, 10) }));
}

beforeEach(() => {
  const root = mkdtempSync(join(tmpdir(), 'keep-'));
  data = pathToFileURL(`${root}/data/`);
  drafts = pathToFileURL(`${root}/drafts/`);
  mkdirSync(data);
  mkdirSync(drafts);
  // His file as Biome writes it, before any reading is kept, whatever the live one holds by now.
  const live = readFileSync(new URL('lahiri-mahasaya.json', DATA), 'utf8');
  writeFileSync(new URL('lahiri-mahasaya.json', data), live.replace(/"reading":[\s\S]*$/, '"reading": null\n}\n'));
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

  it('says what it kept: where from, its title and its checks', () => {
    draft('2026-12-24-153005', '# The quiet clerk\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.\n');
    const kept = keepDraft(master(), CHART, { data, drafts });
    expect({
      from: kept.from.pathname.endsWith('/2026-12-24-153005/'),
      title: kept.title,
      marks: kept.checks.marks.found,
    }).toEqual({ from: true, title: 'The quiet clerk', marks: 1 });
  });

  it('keeps the newest run’s draft, by its time within a day', () => {
    draft('2026-12-24-091500', '# Morning\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.\n');
    draft('2026-12-24-153005', '# Afternoon\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.\n');
    keepDraft(master(), CHART, { data, drafts });
    expect(readFileSync(new URL('lahiri-mahasaya.reading.md', data), 'utf8')).toContain('# Afternoon');
  });

  it('changes only the reading in his file, leaving the rest as Biome wrote it', () => {
    // #given his file as Biome writes it, short lists on one line
    const before = readFileSync(new URL('lahiri-mahasaya.json', data), 'utf8');
    draft('2026-12-24', '# The quiet clerk\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.\n');
    // #when a draft is kept
    keepDraft(master(), CHART, { data, drafts });
    // #then everything before the reading is as it was, and the reading is written out below it
    const after = readFileSync(new URL('lahiri-mahasaya.json', data), 'utf8');
    expect(after.slice(0, after.indexOf('"reading"'))).toBe(before.slice(0, before.indexOf('"reading"')));
    expect(after.endsWith('"promptVersion": 1\n  }\n}\n')).toBe(true);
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

  it('refuses a draft whose details are not a reading’s, and writes nothing', () => {
    // #given a draft whose details file names no model
    draft('2026-12-24', '# The quiet clerk\n\nHe kept his own counsel ⟦hd:type:manifestor⟧.\n');
    writeFileSync(new URL('2026-12-24/lahiri-mahasaya.json', drafts), JSON.stringify({ hello: 1 }));
    // #then keeping it fails on the missing field, and nothing is written
    expect(() => keepDraft(master(), CHART, { data, drafts })).toThrow(
      'lahiri-mahasaya.json: reading.model is missing',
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

describe('runFolder', () => {
  it('names a run by its local date and time to the second, so no run overwrites another', () => {
    expect(runFolder(new Date(2026, 11, 24, 15, 30, 5))).toBe('2026-12-24-153005');
  });
});
