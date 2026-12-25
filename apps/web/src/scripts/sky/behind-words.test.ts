import { describe, expect, it } from 'vitest';
import { behindWords } from './behind-words.ts';

const WORDS = { left: 100, top: 100, right: 300, bottom: 130 };

describe('a body passing behind the page’s words', () => {
  it('dims behind them, so they can still be read', () => {
    expect(behindWords({ x: 200, y: 115 }, [WORDS])).toBeLessThan(0.3);
  });

  it('keeps more of its light behind a title, whose large letters can take it', () => {
    const title = { ...WORDS, bottom: 180 };
    expect(behindWords({ x: 200, y: 115 }, [title])).toBeGreaterThan(behindWords({ x: 200, y: 115 }, [WORDS]) + 0.2);
  });

  it('shines in full once its glow is clear of them', () => {
    expect(behindWords({ x: 200, y: 300 }, [WORDS])).toBe(1);
  });

  it('brightens steadily as it comes out', () => {
    const out = [130, 140, 150, 160, 170].map((y) => behindWords({ x: 200, y }, [WORDS]));
    expect(out).toEqual([...out].sort((a, b) => a - b));
  });

  it('is not dimmed by its own name in the sky', () => {
    expect(behindWords({ x: 90, y: 115 }, [{ ...WORDS, strong: true }])).toBe(1);
  });
});
