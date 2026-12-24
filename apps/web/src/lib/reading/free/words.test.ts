import { describe, expect, it } from 'vitest';
import {
  codeWords,
  followUpWords,
  freeModelName,
  freeProblemWords,
  openingTime,
  readingWords,
  statusLine,
  verifyWords,
} from './words.ts';

const NOW = new Date('2026-12-24T10:30:00Z');
const NY = 'America/New_York';

describe('the free path’s status (free-reading spec §2 step 1)', () => {
  it('says a free reading is open now while one is', () => {
    expect(statusLine({ open: 2, next: '2026-12-24T12:00:00.000Z', paused: false }, NOW, NY)).toBe(
      'A free reading is open now.',
    );
  });

  it('says when the next opens, in the visitor’s own time', () => {
    expect(statusLine({ open: 0, next: '2026-12-24T12:00:00.000Z', paused: false }, NOW, NY)).toBe(
      'The next opens at 7:00 am.',
    );
  });

  it('says tomorrow when the next opens on the visitor’s next day', () => {
    expect(openingTime('2026-12-25T06:00:00.000Z', new Date('2026-12-25T02:00:00Z'), 'Asia/Tokyo')).toBe('3:00 pm');
    expect(openingTime('2026-12-25T00:00:00.000Z', NOW, 'Asia/Tokyo')).toBe('tomorrow at 9:00 am');
  });

  it('says the next opens tomorrow, not at tomorrow, when it falls on the visitor’s next day (the final review)', () => {
    expect([
      statusLine({ open: 0, next: '2026-12-25T00:00:00.000Z', paused: false }, NOW, 'Asia/Tokyo'),
      codeWords({ kind: 'none-open', next: '2026-12-25T00:00:00.000Z' }, NOW, 'Asia/Tokyo'),
    ]).toEqual(['The next opens tomorrow at 9:00 am.', 'None is open just now. The next opens tomorrow at 9:00 am.']);
  });

  it('says free readings are paused while both providers rest', () => {
    expect(statusLine({ open: 0, next: '2026-12-24T12:00:00.000Z', paused: true }, NOW, NY)).toBe(
      'Free readings are paused for now.',
    );
  });
});

describe('the words for a refusal', () => {
  it('words each code refusal, with when the next opens', () => {
    expect([
      codeWords({ kind: 'none-open', next: '2026-12-24T12:00:00.000Z' }, NOW, NY),
      codeWords({ kind: 'disposable' }, NOW, NY),
      codeWords({ kind: 'too-many' }, NOW, NY),
      codeWords({ kind: 'unreachable' }, NOW, NY),
    ]).toEqual([
      'None is open just now. The next opens at 7:00 am.',
      'That address looks like a throwaway one. Use one you’ll keep.',
      'That’s as many codes as this address, or this connection, can ask for today. Try again tomorrow.',
      'Can’t reach yuhd’s server. Check your connection and try again.',
    ]);
  });

  it('words a wrong code with its tries left, and a lapsed one as a typo in the address may make it', () => {
    expect([
      verifyWords({ kind: 'wrong-code', triesLeft: 3 }),
      verifyWords({ kind: 'wrong-code', triesLeft: 1 }),
      verifyWords({ kind: 'wrong-code', triesLeft: 0 }),
      verifyWords({ kind: 'lapsed' }),
    ]).toEqual([
      'That isn’t the code. 3 tries left.',
      'That isn’t the code. 1 try left.',
      'That isn’t the code, five times now, so the reading it held is let go. This address can ask again tomorrow.',
      'No code is waiting for that address, or it has lapsed. If the address has a typo, use another address.',
    ]);
  });

  it('words a reading that couldn’t start, saying when it can be tried again', () => {
    expect([
      readingWords({ kind: 'failed' }),
      readingWords({ kind: 'paused' }),
      readingWords({ kind: 'written' }),
    ]).toEqual([
      'The reading couldn’t start. Try again: it stays held for you for 10 minutes.',
      'Free readings were paused before it could start, so none was used. Ask for a new code in an hour, or copy the prompt.',
      'This free reading had already begun, in another tab or just before it was stopped, so it can’t be written again.',
    ]);
  });

  it('words a follow-up’s refusal', () => {
    expect([followUpWords({ kind: 'no-more' }), followUpWords({ kind: 'expired' })]).toEqual([
      'That was this reading’s last question.',
      'Questions about a free reading close 7 days after it was written.',
    ]);
  });
});

describe('freeProblemWords', () => {
  it('names yuhd’s server when it can’t be reached, and the provider for its own trouble', () => {
    expect([
      freeProblemWords({ kind: 'unreachable', said: null }, 'anthropic'),
      freeProblemWords({ kind: 'unavailable', said: null }, 'openai'),
      freeProblemWords({ kind: 'other', said: 'Overloaded' }, 'anthropic'),
    ]).toEqual([
      'Can’t reach yuhd’s server. Check your connection and try again.',
      'OpenAI couldn’t go on just now.',
      'Anthropic couldn’t go on. It said: “Overloaded”',
    ]);
  });
});

describe('freeModelName', () => {
  it('names a model as its provider does, and by its ID where the site doesn’t know its name', () => {
    expect([freeModelName('anthropic', 'claude-opus-5-5'), freeModelName('openai', 'gpt-6.2-sol')]).toEqual([
      'Claude Opus 5.5',
      'gpt-6.2-sol',
    ]);
  });
});

describe('a reading still being written', () => {
  it('says to try again in a moment, as it may be the one just stopped (the final review)', () => {
    expect(readingWords({ kind: 'writing' })).toBe(
      'This free reading is still being written, in another tab or from a moment ago. Try again in a moment.',
    );
  });
});
