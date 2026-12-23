import { describe, expect, it } from 'vitest';
import type { ReplyPart } from './adapter.ts';
import { NOT_YET, plannedPages, shownText, writingTally, written } from './writing.ts';

const replay = (parts: readonly ReplyPart[]) => parts.reduce(written, NOT_YET);

describe('written', () => {
  it("gathers a reply's words in order, still writing until it ends", () => {
    const state = replay([
      { kind: 'text', text: 'The Moon ' },
      { kind: 'text', text: 'in Cancer' },
    ]);
    expect(state).toEqual({ text: 'The Moon in Cancer', ended: null, problem: null });
  });

  it('keeps how it ended, and reads nothing after the end', () => {
    const state = replay([
      { kind: 'text', text: 'Done.' },
      { kind: 'end', reason: 'stopped' },
      { kind: 'text', text: ' never' },
    ]);
    expect(state).toEqual({ text: 'Done.', ended: 'stopped', problem: null });
  });

  it('keeps the words that came before a problem, and the problem', () => {
    const problem = { kind: 'unavailable', said: 'Overloaded' } as const;
    const state = replay([
      { kind: 'text', text: 'Half' },
      { kind: 'problem', problem },
    ]);
    expect(state).toEqual({ text: 'Half', ended: null, problem });
  });
});

describe('shownText', () => {
  it('leaves out a tag still being written, so a mark appears only once its tag is whole', () => {
    expect([shownText('The Moon ⟦jy:moon:si'), shownText('The Moon ⟦jy:moon:sign:cancer⟧.')]).toEqual([
      'The Moon ',
      'The Moon ⟦jy:moon:sign:cancer⟧.',
    ]);
  });
});

describe('writingTally', () => {
  it("counts the reading's words so far and checks its whole tags against the chart's IDs", () => {
    const ids = new Set(['jy:moon:sign:cancer']);
    expect(writingTally('You feel deeply ⟦jy:moon:sign:cancer⟧ and ⟦jy:sun:sign:leo⟧ act ⟦jy:mars:', ids)).toEqual({
      words: 5,
      count: { total: 2, found: 1, notInChart: 1, malformed: 0 },
    });
  });
});

describe('plannedPages', () => {
  it('names the pages the request asks for: the core, each question chosen, and the visitor’s own', () => {
    const request = { ticks: ['gifts', 'year'], voice: 'gentle', question: 'Why now?', child: false } as const;
    expect(plannedPages({ ...request, ticks: [...request.ticks] })).toEqual([
      'The core',
      'Your gifts',
      'The year ahead',
      'Your question',
    ]);
  });

  it("words a child's pages as the menu does, about them", () => {
    expect(plannedPages({ ticks: ['gifts'], voice: 'gentle', question: '', child: true })).toEqual([
      'The core',
      'Their gifts',
    ]);
  });
});
