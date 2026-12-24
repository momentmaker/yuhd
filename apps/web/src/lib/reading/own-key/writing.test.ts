import { describe, expect, it } from 'vitest';
import type { ReplyPart } from './adapter.ts';
import {
  comingPages,
  endedLine,
  NOT_YET,
  plannedPages,
  shownText,
  tallyParts,
  writingTally,
  written,
} from './writing.ts';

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
  it('hides only a short tail after a stray bracket, never the rest of a reading', () => {
    const stray = `A bracket ⟦ left open, ${'and the words go on '.repeat(6)}`;
    expect(shownText(stray)).toBe(stray);
  });

  it('closes a bold run still being written where its words end, so it shows bold as it arrives (the motion review)', () => {
    expect([shownText('Words.\n\n**The first agre'), shownText('Words.\n\n**The first ')]).toEqual([
      'Words.\n\n**The first agre**',
      'Words.\n\n**The first** ',
    ]);
  });

  it('leaves out an opening mark with nothing after it yet, and half of a closing one', () => {
    expect([shownText('Words.\n\n**'), shownText('**The first agreement is motion.*')]).toEqual([
      'Words.\n\n',
      '**The first agreement is motion.**',
    ]);
  });

  it('closes an italic run still being written, but never a list item or a star standing alone', () => {
    expect([shownText('You are *mostly'), shownText('- one\n* two'), shownText('Five * three')]).toEqual([
      'You are *mostly*',
      '- one\n* two',
      'Five * three',
    ]);
  });

  it("holds back a heading until its line ends, so a page's name arrives whole (the motion review)", () => {
    expect([shownText('Words.\n\n## Your gi'), shownText('Words.\n\n##'), shownText('# The Deer Who Bu')]).toEqual([
      'Words.\n\n',
      'Words.\n\n',
      '',
    ]);
  });

  it('shows a heading once its line has ended', () => {
    expect(shownText('Words.\n\n## Your gifts\n')).toBe('Words.\n\n## Your gifts\n');
  });

  it('never takes a star after a letter or digit for the start of a run, so a kept reading keeps its words (the final review)', () => {
    expect([shownText('Rated 4* by many'), shownText('2*3 is six'), shownText('***both')]).toEqual([
      'Rated 4* by many',
      '2*3 is six',
      '***both***',
    ]);
  });

  it('leaves a closed run, and an earlier paragraph, as written', () => {
    const text = '**The first agreement is motion.** Human Design makes you an initiator.\n\nAnd so';
    expect(shownText(text)).toBe(text);
  });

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

describe('tallyParts', () => {
  it('lights the mark count and sets what missed in the error tone, as comps decision 8 draws the tally', () => {
    expect(tallyParts({ words: 5, count: { total: 2, found: 1, notInChart: 1, malformed: 0 } })).toEqual([
      { text: '5 words', tone: null },
      { text: '2 marks', tone: 'marks' },
      { text: '1 in your chart', tone: null },
      { text: '1 not found', tone: 'miss' },
    ]);
  });

  it('says all in your chart plainly when nothing missed', () => {
    expect(tallyParts({ words: 3, count: { total: 1, found: 1, notInChart: 0, malformed: 0 } }).at(-1)).toEqual({
      text: 'all in your chart',
      tone: null,
    });
  });
});

describe('comingPages', () => {
  const request = { ticks: ['gifts', 'year'], voice: 'gentle', question: '', child: false } as const;
  const asked = { ...request, ticks: [...request.ticks] };

  it('matches the pages written to the plan by name, so an untitled opening shifts nothing (plan 2b minor 7)', () => {
    expect(comingPages(asked, [null, 'The core'])).toEqual(['Your gifts', 'The year ahead']);
  });

  it("counts a page the reading named itself as begun, in the plan's order", () => {
    expect(comingPages(asked, ['The core', 'Your gifts', 'What the year asks'])).toEqual([]);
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

const words = (tally: Parameters<typeof tallyParts>[0]): string =>
  tallyParts(tally)
    .map((part) => part.text)
    .join(' · ');

describe('tallyParts, in words', () => {
  it('says the words and marks so far, and that every mark is in the chart, as the foot shows it', () => {
    expect([
      words({ words: 7, count: { total: 1, found: 1, notInChart: 0, malformed: 0 } }),
      words({ words: 312, count: { total: 24, found: 22, notInChart: 1, malformed: 1 } }),
      words({ words: 0, count: { total: 0, found: 0, notInChart: 0, malformed: 0 } }),
    ]).toEqual([
      '7 words · 1 mark · all in your chart',
      '312 words · 24 marks · 22 in your chart · 1 not found · 1 not readable',
      'Waiting for its first words',
    ]);
  });
});

describe('endedLine, with where it ended', () => {
  it("runs a page the menu named into the sentence, as comps decision 9 words it: 'partway through your gifts'", () => {
    expect([endedLine('stopped', 'Anthropic', 'Your gifts'), endedLine('dropped', 'Anthropic', 'The core')]).toEqual([
      'Stopped early, partway through your gifts. Keep it as it is, or write it again.',
      'The connection closed partway through the core. Keep it as it is, or write it again.',
    ]);
  });

  it('quotes a page the reading named itself, so its own words keep their capitals', () => {
    expect(endedLine('stopped', 'Anthropic', 'Saturn Comes Home')).toBe(
      'Stopped early, partway through “Saturn Comes Home”. Keep it as it is, or write it again.',
    );
  });
});

describe('endedLine, for a free reading', () => {
  it('offers only to keep it, as a free reading is written once', () => {
    expect(endedLine('stopped', 'Anthropic', 'The core', false)).toBe(
      'Stopped early, partway through the core. Keep it as it is: a free reading is written once.',
    );
  });
});

describe('endedLine', () => {
  it('says how a reading that ended before its end ended, and what the visitor can do', () => {
    expect([
      endedLine('stopped', 'Anthropic'),
      endedLine('cut-short', 'Anthropic'),
      endedLine('refused', 'Anthropic'),
      endedLine('dropped', 'Anthropic'),
    ]).toEqual([
      'Stopped early. Keep it as it is, or write it again.',
      'It ran out of room before its end. Keep it as it is, or write it again.',
      'Anthropic stopped it partway. Keep it as it is, or write it again.',
      'The connection closed before it finished. Keep it as it is, or write it again.',
    ]);
  });
});
