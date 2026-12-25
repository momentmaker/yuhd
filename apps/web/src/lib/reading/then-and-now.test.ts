import { describe, expect, it } from 'vitest';
import { EXACT, WINDOW } from '../chart/testing.ts';
import { readingOf } from './testing.ts';
import { chapterLine, colophonLine } from './then-and-now.ts';

const WRITTEN = '2026-12-18T12:00:00Z';

describe('chapterLine', () => {
  it('says the chapter a reading was written in still holds, and until when', () => {
    expect(chapterLine(EXACT, WRITTEN, '2027-01-10T12:00:00Z', 'UTC')).toBe(
      'Its chapter still holds: Jupiter, and within it Mars, until March 14, 2027.',
    );
  });

  it('says when the chapter has turned since, and since when', () => {
    expect(chapterLine(EXACT, WRITTEN, '2027-06-01T12:00:00Z', 'UTC')).toBe(
      'Its chapter has turned: it was written in Jupiter and Mars, and it is now Jupiter and Rahu, since March 14, 2027.',
    );
  });

  it('says nothing for a birth time known only as a range, whose dashas move with it', () => {
    expect(chapterLine(WINDOW, WRITTEN, '2027-06-01T12:00:00Z', 'UTC')).toBeNull();
  });
});

describe('colophonLine', () => {
  const count = { total: 38, found: 37, notInChart: 1, malformed: 0 };

  it('says how a reading was made and checked, by the path that wrote it', () => {
    // #given a reading from a chat, one from a key, and one pasted with no prompt
    const chat = readingOf({ profileId: 'p' });
    const key = readingOf({
      profileId: 'p',
      source: { path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' },
    });
    const pasted = readingOf({ profileId: 'p', prompt: null, request: null, promptVersion: null });
    // #when each is described
    // #then each says what wrote it, and what the check found
    expect([colophonLine(chat, count), colophonLine(key, count), colophonLine(pasted, count)]).toEqual([
      "Written in a chat from yuhd's prompt, version 3, and checked on this device: 37 of 38 tags are in your chart. Charts by the yuhd engine 0.1.1.",
      "Written by claude-opus-5-5 from yuhd's prompt, version 3, and checked on this device: 37 of 38 tags are in your chart. Charts by the yuhd engine 0.1.1.",
      'Pasted here and checked on this device: 37 of 38 tags are in your chart. Charts by the yuhd engine 0.1.1.',
    ]);
  });

  it("says when this device couldn't check a reading's tags", () => {
    expect(colophonLine(readingOf({ profileId: 'p', ids: null }), null)).toBe(
      "Written in a chat from yuhd's prompt, version 3. This device couldn't rebuild the chart it was written for, so its tags weren't checked. Charts by the yuhd engine 0.1.1.",
    );
  });
});
