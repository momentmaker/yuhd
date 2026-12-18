type MeaningFile = { meanings: Record<string, string> };

export function meaningLookup(modules: Readonly<Record<string, MeaningFile>>): (id: string) => string | null {
  const all = new Map<string, string>();
  for (const file of Object.values(modules)) for (const [id, text] of Object.entries(file.meanings)) all.set(id, text);
  return (id) => all.get(id) ?? null;
}

/** Meanings are written in phase 3c as src/content/meanings/*.json files of { "meanings": { "<citation id>": "..." } }. */
export const meaningFor = meaningLookup(
  import.meta.glob<MeaningFile>('../../content/meanings/*.json', { eager: true, import: 'default' }),
);
