import '@fontsource-variable/noto-serif-sc';
import '@fontsource-variable/ysabeau';
import { describe, expect, it, vi } from 'vitest';
import { embeddedFonts, pageFaces } from './export-fonts';

describe("an image's fonts", () => {
  it("reads the page's own font faces, every subset of every family it loads", () => {
    const families = new Set(pageFaces().map((face) => face.family.replaceAll(/["']/g, '')));
    expect([families.has('Noto Serif SC Variable'), families.has('Ysabeau Variable')]).toEqual([true, true]);
    expect(pageFaces().length).toBeGreaterThan(100);
  });

  it('carries only the subsets its text needs, their bytes written into the faces', async () => {
    // #given a BaZi label: its words in Ysabeau, one Han character in Noto Serif SC
    const fetcher = vi.fn(async (url: string) => fetch(url));
    // #when its fonts are embedded, each family for the text drawn in it
    const css = await embeddedFonts(
      [
        { family: 'Ysabeau Variable', text: 'Day master: gēng' },
        { family: '"Noto Serif SC Variable"', text: '庚' },
      ],
      fetcher,
    );
    // #then three files are fetched (Latin, Latin Extended, one Han subset), not the CJK font's hundred
    const faces = css.match(/@font-face/g)?.length ?? 0;
    expect([faces, fetcher.mock.calls.length]).toEqual([3, 3]);
    expect(css.match(/data:font\/woff2;base64,[A-Za-z0-9+/=]{1000,}/g)?.length).toBe(faces);
  });

  it('gives up on a font that never arrives, so a download fails rather than waits forever', async () => {
    // #given a font file whose fetch never answers
    const never = () => new Promise<Response>(() => {});
    // #then gathering the image's fonts fails after the wait it is given
    await expect(embeddedFonts([{ family: 'Noto Serif SC Variable', text: '庚' }], never, 50)).rejects.toThrow(
      'took too long',
    );
  });
});
