import { describe, expect, it } from 'vitest';
import { hanSegments } from './han.ts';

describe('hanSegments', () => {
  it('separates Han runs from the words around them', () => {
    expect(hanSegments('庚午 gēng wǔ')).toEqual([
      { text: '庚午', han: true },
      { text: ' gēng wǔ', han: false },
    ]);
    expect(
      hanSegments('hidden: 丁 dīng, 己 jǐ')
        .filter((s) => s.han)
        .map((s) => s.text),
    ).toEqual(['丁', '己']);
    expect(hanSegments('Manifestor')).toEqual([{ text: 'Manifestor', han: false }]);
  });
});
