export const ID_PATTERN = /^(hd|jy|bz|sky)(:[a-z0-9.-]+)+$/;
export type Citation = { raw: string; id: string; start: number; end: number };

export function normalizeId(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isWellFormedId(id: string): boolean {
  return ID_PATTERN.test(id);
}

export function extractCitations(text: string): Citation[] {
  return [...text.matchAll(/⟦([^⟦⟧]*)⟧/g)].map((match) => ({
    raw: match[1],
    id: normalizeId(match[1]),
    start: match.index ?? 0,
    end: (match.index ?? 0) + match[0].length,
  }));
}
