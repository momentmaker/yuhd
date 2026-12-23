import type { TimingReport } from '@yuhd/engine';
import { describe, expect, it } from 'vitest';
import { EXACT, NOW, profileOf } from '../chart/testing.ts';
import exactTimingJson from './fixtures/exact-timing-1y.json';
import type { ReadingRequest } from './menu.ts';
import { PROMPT_VERSION } from './prompt.ts';
import {
  answeredRecord,
  checkPaste,
  citationSummary,
  conventionsInUse,
  earlierLines,
  ownKeyRecord,
  PASTE_MAX,
  type PromptMade,
  pastedRecord,
  readingLine,
  waitingRecord,
} from './session.ts';
import { readingOf } from './testing.ts';

const TIMING = exactTimingJson as unknown as TimingReport;
const PROFILE = profileOf(EXACT);
const MADE: PromptMade = {
  profile: PROFILE,
  envelope: EXACT,
  timing: TIMING,
  ids: ['hd:type:manifestor', 'jy:moon:house:9'],
  today: '2026-12-18',
  now: NOW,
};
const REQUEST: ReadingRequest = { ticks: ['gifts', 'chapter'], voice: 'straight', question: '', child: false };

describe('conventionsInUse', () => {
  it('names every convention the chart was computed with, so a later default cannot change it', () => {
    // #given the Tokyo test chart, computed with the defaults
    // #when its conventions are taken
    // #then all three systems are named in full, and the fixed ones are left out
    expect(conventionsInUse(EXACT)).toEqual({
      jyotish: EXACT.conventions.jyotish,
      humanDesign: EXACT.conventions.humanDesign,
      bazi: EXACT.conventions.bazi,
    });
  });
});

describe('waitingRecord', () => {
  it('keeps a copied prompt waiting, with what checks its reading later', () => {
    const record = waitingRecord(MADE, REQUEST, '# A reading of one birth moment\n');
    expect(record).toMatchObject({
      profileId: PROFILE.id,
      createdAt: NOW.toISOString(),
      state: 'waiting',
      keptAt: null,
      request: REQUEST,
      promptDate: '2026-12-18',
      asOfUtc: TIMING.asOfUtc,
      promptVersion: PROMPT_VERSION,
      engineVersion: EXACT.engine.version,
      input: PROFILE.input,
      conventions: conventionsInUse(EXACT),
      prompt: '# A reading of one birth moment\n',
      source: { path: 'copy' },
      text: '',
      ids: ['hd:type:manifestor', 'jy:moon:house:9'],
    });
  });
});

describe('answeredRecord', () => {
  it('keeps a pasted reading as the answer to its waiting prompt, under the same id', () => {
    // #given a prompt waiting since yesterday
    const waiting = waitingRecord({ ...MADE, now: new Date('2026-12-17T09:00:00Z') }, REQUEST, 'the prompt');
    // #when its reading is kept
    const kept = answeredRecord(waiting, '# For you\n\nWords.', NOW);
    // #then it is the same record, kept now, with the reading
    expect(kept).toEqual({ ...waiting, state: 'kept', keptAt: NOW.toISOString(), text: '# For you\n\nWords.' });
  });
});

describe('pastedRecord', () => {
  it('keeps a reading that answers no prompt of yuhd, checked against the chart and year as they are now', () => {
    const kept = pastedRecord('# For you\n\nWords.', MADE);
    expect(kept).toMatchObject({
      state: 'kept',
      keptAt: NOW.toISOString(),
      request: null,
      prompt: null,
      promptVersion: null,
      text: '# For you\n\nWords.',
      ids: MADE.ids,
    });
  });
});

describe('checkPaste', () => {
  const ids = new Set(['hd:type:manifestor']);

  it('counts the tags of a pasted reading', () => {
    expect(checkPaste('You begin ⟦hd:type:manifestor⟧. Not this ⟦hd:type:generator⟧ ⟦??⟧.', ids)).toEqual({
      ok: true,
      count: { total: 3, found: 1, notInChart: 1, malformed: 1 },
    });
  });

  it('asks for words when nothing was pasted', () => {
    expect(checkPaste('  \n ', ids)).toEqual({ ok: false, problem: 'Paste the reading first.' });
  });

  it('refuses a paste longer than any reading yuhd keeps, in plain words', () => {
    expect(checkPaste('x'.repeat(PASTE_MAX + 1), ids)).toEqual({
      ok: false,
      problem: 'This is longer than any reading yuhd keeps (200,000 characters). Paste only the reading.',
    });
  });
});

describe('citationSummary', () => {
  it('says how many tags there are and how many are in the chart, naming misses only when there are some', () => {
    expect([
      citationSummary({ total: 38, found: 37, notInChart: 1, malformed: 0 }),
      citationSummary({ total: 1, found: 1, notInChart: 0, malformed: 0 }),
      citationSummary({ total: 4, found: 1, notInChart: 2, malformed: 1 }),
    ]).toEqual([
      { total: '38 citations', found: '37 in your chart', missing: '1 not found', unreadable: null },
      { total: '1 citation', found: '1 in your chart', missing: null, unreadable: null },
      { total: '4 citations', found: '1 in your chart', missing: '2 not found', unreadable: '1 not readable' },
    ]);
  });
});

describe('readingLine', () => {
  it('lists a kept reading by its date, voice and what it read, and the path that wrote it', () => {
    // #given a reading kept from a chat, and one pasted with a question of its own
    const chat = readingOf({ profileId: PROFILE.id, request: REQUEST, promptDate: '2026-11-02' });
    const asked = readingOf({
      profileId: PROFILE.id,
      request: { ticks: [], voice: 'gentle', question: 'Why?', child: false },
      source: { path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' },
    });
    // #when they are listed
    // #then each says when, how and from where
    expect([readingLine(chat), readingLine(asked)]).toEqual([
      { date: 'November 2, 2026', what: 'straight talk · your gifts, this chapter', by: 'from a chat' },
      { date: 'December 18, 2026', what: 'gentle · your question', by: 'by claude-opus-5-5' },
    ]);
  });

  it('lists a reading that answered no prompt of yuhd as pasted', () => {
    expect(readingLine(readingOf({ profileId: PROFILE.id, request: null, prompt: null }))).toEqual({
      date: 'December 18, 2026',
      what: 'a reading pasted here',
      by: 'from a chat',
    });
  });
});

describe('earlierLines', () => {
  it('adds the time to readings kept the same day, so the contents can tell them apart', () => {
    // #given two readings kept on December 18 and one in November
    const morning = readingOf({ profileId: PROFILE.id, keptAt: '2026-12-18T09:05:00.000Z' });
    const evening = readingOf({ profileId: PROFILE.id, keptAt: '2026-12-18T15:42:00.000Z' });
    const november = readingOf({ profileId: PROFILE.id, promptDate: '2026-11-02', keptAt: '2026-11-02T10:00:00.000Z' });
    // #when they are listed
    // #then the two of one day carry their times
    expect(earlierLines([evening, morning, november], 'UTC').map((line) => line.date)).toEqual([
      'December 18, 2026, 3:42 PM',
      'December 18, 2026, 9:05 AM',
      'November 2, 2026',
    ]);
  });
});

describe('ownKeyRecord', () => {
  const source = { path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' } as const;
  const finished = new Date('2026-12-18T10:02:00.000Z');

  it("keeps a reading written with the visitor's key, with its prompt, its IDs and what wrote it (spec §6.1)", () => {
    const record = ownKeyRecord(MADE, REQUEST, 'the prompt', '# A reading', source, {
      stoppedEarly: false,
      now: finished,
    });
    expect([
      record.state,
      record.keptAt,
      record.prompt,
      record.text,
      record.source,
      record.ids,
      record.stoppedEarly,
      record.request,
    ]).toEqual(['kept', '2026-12-18T10:02:00.000Z', 'the prompt', '# A reading', source, MADE.ids, false, REQUEST]);
  });

  it('marks a reading stopped early as so, keeping what came', () => {
    const record = ownKeyRecord(MADE, REQUEST, 'the prompt', '# Half', source, { stoppedEarly: true, now: finished });
    expect([record.text, record.stoppedEarly]).toEqual(['# Half', true]);
  });

  it('dates it from when the prompt was made, and its timing as of then, as a copied prompt is', () => {
    const record = ownKeyRecord(MADE, REQUEST, 'the prompt', 'text', source, { stoppedEarly: false, now: finished });
    expect([record.createdAt, record.promptDate, record.asOfUtc, record.promptVersion]).toEqual([
      NOW.toISOString(),
      '2026-12-18',
      TIMING.asOfUtc,
      PROMPT_VERSION,
    ]);
  });
});
