import { describe, expect, it } from 'vitest';
import { covers, type Face, faceCss, facesFor } from './font-faces.ts';

const face = (family: string, ranges: string, url = `${family}-${ranges}.woff2`): Face => ({
  family,
  style: 'normal',
  weight: '200 900',
  ranges,
  url,
});

describe('covers', () => {
  it('reads single points, spans, lists and wildcards', () => {
    const han = '庚'.codePointAt(0) ?? 0;
    expect([
      covers('U+5E9A', han),
      covers('U+0000-00FF, U+5E00-5EFF', han),
      covers('U+5E??', han),
      covers('U+0000-00FF', han),
    ]).toEqual([true, true, true, false]);
  });

  it('takes a face with no range for every character', () => {
    expect(covers('', 0x41)).toBe(true);
  });
});

describe('facesFor', () => {
  const faces = [
    face('Ysabeau Variable', 'U+0000-00FF'),
    face('Ysabeau Variable', 'U+0100-024F'),
    face('Ysabeau Variable', 'U+0370-03FF'),
    face('Noto Serif SC Variable', 'U+5E00-5EFF'),
    face('Noto Serif SC Variable', 'U+4E00-4EFF'),
    face('Other', 'U+0000-00FF'),
  ];

  it("keeps only the families' faces whose ranges hold the text's characters", () => {
    // #given a label with a pinyin vowel and a Han character
    const kept = facesFor('Day master: 庚 gēng', ['Ysabeau Variable', '"Noto Serif SC Variable"'], faces);
    // #then the Latin and Latin Extended faces and the one Han subset holding 庚 are kept, and no other
    expect(kept.map((f) => f.ranges)).toEqual(['U+0000-00FF', 'U+0100-024F', 'U+5E00-5EFF']);
  });

  it('keeps nothing for no text', () => {
    expect(facesFor('  ', ['Ysabeau Variable'], faces)).toEqual([]);
  });
});

describe('faceCss', () => {
  it('writes the face with its bytes in place of its address, so an image can carry it', () => {
    expect(faceCss(face('Ysabeau Variable', 'U+0000-00FF'), 'data:font/woff2;base64,AAAA')).toBe(
      "@font-face{font-family:'Ysabeau Variable';font-style:normal;font-weight:200 900;src:url(data:font/woff2;base64,AAAA) format('woff2');unicode-range:U+0000-00FF}",
    );
  });
});
