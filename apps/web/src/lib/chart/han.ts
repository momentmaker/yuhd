export type HanSegment = { text: string; han: boolean };

const HAN = /[㐀-鿿]+/g;

/** Han runs apart from the words around them, so each can carry its own face and language. */
export function hanSegments(text: string): HanSegment[] {
  const out: HanSegment[] = [];
  let last = 0;
  for (const match of text.matchAll(HAN)) {
    const at = match.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at), han: false });
    out.push({ text: match[0], han: true });
    last = at + match[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), han: false });
  return out;
}
