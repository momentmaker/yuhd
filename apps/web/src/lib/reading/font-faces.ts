/** One `@font-face` of the page: its family, style and weight, the characters it holds, and where its file is. */
export type Face = { family: string; style: string; weight: string; ranges: string; url: string };

/** Whether a `unicode-range` ("U+0000-00FF, U+0131, U+5E??") holds a character; a face with no range holds all. */
export function covers(ranges: string, code: number): boolean {
  const parts = ranges
    .split(',')
    .map((part) => part.trim().replace(/^U\+/i, ''))
    .filter((part) => part !== '');
  if (parts.length === 0) return true;
  return parts.some((part) => {
    const [from = '', to] = part.includes('?')
      ? [part.replaceAll('?', '0'), part.replaceAll('?', 'F')]
      : part.split('-');
    const low = Number.parseInt(from, 16);
    const high = to === undefined ? low : Number.parseInt(to, 16);
    return code >= low && code <= high;
  });
}

const bare = (family: string): string =>
  family
    .trim()
    .replace(/^["']|["']$/g, '')
    .toLowerCase();

/**
 * The faces an image needs to draw `text` in these families (spec §3.3: the images carry their fonts): only those
 * whose ranges hold one of its characters, so a figure with two Han characters carries one subset of Noto Serif SC's
 * hundred, not the whole font.
 */
export function facesFor(text: string, families: readonly string[], faces: readonly Face[]): Face[] {
  const wanted = new Set(families.map(bare));
  const codes = [...new Set([...text].filter((char) => char.trim() !== ''))].map((char) => char.codePointAt(0) ?? 0);
  if (codes.length === 0) return [];
  return faces.filter((face) => wanted.has(bare(face.family)) && codes.some((code) => covers(face.ranges, code)));
}

/** A face as an image can carry it: its file's bytes in place of its address. */
export function faceCss(face: Face, dataUrl: string): string {
  const range = face.ranges ? `;unicode-range:${face.ranges}` : '';
  const family = face.family.trim().replace(/^["']|["']$/g, '');
  return `@font-face{font-family:'${family}';font-style:${face.style};font-weight:${face.weight};src:url(${dataUrl}) format('woff2')${range}}`;
}
