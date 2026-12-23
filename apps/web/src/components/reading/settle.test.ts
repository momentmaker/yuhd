import { describe, expect, it } from 'vitest';
import { type Clock, drawsWords, withoutWords, wordsSettled } from './settle.ts';

/** A clock that only moves when something sleeps on it. */
function fakeClock(): Clock & { at: number } {
  const clock = {
    at: 0,
    now: () => clock.at,
    sleep: async (ms: number) => {
      clock.at += ms;
    },
  };
  return clock;
}

const OPTIONS = { wordsWaitMs: 3000, stillMs: 100, lookEveryMs: 16 };

describe('wordsSettled', () => {
  it('waits only for the drawing to hold still when its words are in from the start, as in Chromium', async () => {
    const clock = fakeClock();
    await wordsSettled(() => 'words', 'blank', clock, OPTIONS);
    expect(clock.at).toBe(112);
  });

  it('waits while the words are hidden for their font, then for the drawing to hold still, as in WebKit', async () => {
    // #given a drawing whose words appear 32 ms in, when the embedded font lands
    const clock = fakeClock();
    const look = (): string => (clock.at < 32 ? 'blank' : 'words');
    // #when it settles
    await wordsSettled(look, 'blank', clock, OPTIONS);
    // #then it waited for the words and 100 ms of stillness after them
    expect(clock.at).toBe(144);
  });

  it('starts the still time over when a second font lands late and the drawing changes', async () => {
    const clock = fakeClock();
    const look = (): string => (clock.at < 64 ? 'latin words' : 'latin and han words');
    await wordsSettled(look, 'blank', clock, OPTIONS);
    expect(clock.at).toBe(176);
  });

  it('gives up when the words never come, as WebKit then draws a fallback font anyway', async () => {
    const clock = fakeClock();
    await wordsSettled(() => 'blank', 'blank', clock, OPTIONS);
    expect(clock.at).toBe(3008);
  });
});

describe("a drawing's words", () => {
  it('are drawn only by text elements with something in them, tspans included', () => {
    expect([
      drawsWords('<svg><text x="1">庚午</text></svg>'),
      drawsWords('<svg><text><tspan>Moon</tspan></text></svg>'),
      drawsWords('<svg><text x="1"></text><text/><text> </text></svg>'),
      drawsWords('<svg><rect/></svg>'),
    ]).toEqual([true, true, false, false]);
  });

  it('come out whole, an empty one written as one tag included, leaving the rest', () => {
    expect(withoutWords('<svg><text x="1">庚<tspan>午</tspan></text><rect/><text/></svg>')).toBe('<svg><rect/></svg>');
  });
});
