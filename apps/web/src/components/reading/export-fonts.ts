import { type Face, faceCss, facesFor } from '../../lib/reading/font-faces';

/** The first `url(…)` of a face's `src`, made absolute against the style sheet that holds it. */
function fileOf(src: string, base: string): string | null {
  const url = /url\(\s*["']?([^"')]+)["']?\s*\)/.exec(src)?.[1];
  return url ? new URL(url, base).href : null;
}

/** The page's own `@font-face` rules, from every style sheet it may read (another origin's sheet keeps its rules). */
export function pageFaces(sheets: Iterable<CSSStyleSheet> = document.styleSheets): Face[] {
  return [...sheets].flatMap((sheet) => {
    let rules: CSSRule[];
    try {
      rules = [...sheet.cssRules];
    } catch {
      return [];
    }
    return rules.flatMap((rule): Face[] => {
      if (!(rule instanceof CSSFontFaceRule)) return [];
      const url = fileOf(rule.style.getPropertyValue('src'), sheet.href ?? location.href);
      if (!url) return [];
      return [
        {
          family: rule.style.getPropertyValue('font-family'),
          style: rule.style.getPropertyValue('font-style') || 'normal',
          weight: rule.style.getPropertyValue('font-weight') || 'normal',
          ranges: rule.style.getPropertyValue('unicode-range'),
          url,
        },
      ];
    });
  });
}

/** Fetches a font file by its address. */
export type Fetcher = (url: string) => Promise<Response>;

/** A font file's bytes as a `data:` address. */
async function dataUrl(url: string, fetcher: Fetcher): Promise<string> {
  const response = await fetcher(url);
  if (!response.ok) throw new Error(`the font ${url} could not be fetched (${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:font/woff2;base64,${btoa(binary)}`;
}

/** Some text an image draws, and the family it is drawn in. */
export type TextRun = { family: string; text: string };

/**
 * The `@font-face` rules an image needs, each carrying its file's bytes (spec §3.3: the chart images carry their fonts,
 * so Han characters and labels look as they do on the page). Each family gets only the subsets that hold the text
 * drawn in it, so the Latin subsets of the Han font, and the Han font's hundred files, stay behind.
 */
export async function embeddedFonts(runs: readonly TextRun[], fetcher: Fetcher = (url) => fetch(url)): Promise<string> {
  const page = pageFaces();
  const needed = new Map(runs.flatMap((run) => facesFor(run.text, [run.family], page)).map((face) => [face.url, face]));
  const css = await Promise.all(
    [...needed.values()].map(async (face) => faceCss(face, await dataUrl(face.url, fetcher))),
  );
  return css.join('');
}
