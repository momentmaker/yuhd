/** A family of meanings as its file holds it (3c spec §5). */
export type MeaningFile = { family: string; meanings: Record<string, string> };

/**
 * The keys a meaning may be found under for a chart or reading ID, most specific first (3c spec §3): the ID itself,
 * then the general meaning it steps back to, if any.
 */
export function meaningKeys(id: string): string[] {
  const parts = id.split(':');
  const [system, a, b, c, d] = parts;
  const keys = [id];
  const add = (key: string): void => {
    if (!keys.includes(key)) keys.push(key);
  };
  if (system === 'hd') {
    if (a === 'gate' && b?.includes('.')) add(`hd:gate:${b.split('.')[0]}`);
    if ((a === 'personality' || a === 'design') && c) add(`hd:gate:${c.split('.')[0]}`);
    if (a === 'cross' && b && c) add(`hd:cross:${b}`);
  } else if (system === 'jy') {
    if (b === 'nakshatra' && c) add(`jy:nakshatra:${c}`);
    if (a !== 'house' && b === 'house' && c) add(`jy:house:${c}`);
    if (a === 'house' && b && c === 'lord') add(`jy:house:${b}`);
    if (b === 'dignity' && c) add(`jy:dignity:${c}`);
    if (b === 'retrograde' && !c) add('jy:retrograde');
    if (b === 'vargottama' && !c) add('jy:vargottama');
    if (a === 'dasha' && d) add(`jy:pratyantar:${d}`);
  } else if (system === 'bz') {
    if (a === 'pillar' && c) add(`bz:pillar:${c}`);
    if (a === 'luck' && b) add(`bz:pillar:${b}`);
    if (a === 'annual' && c) add(`bz:pillar:${c}`);
    if (a === 'hidden' && c) add(`bz:stem:${c}`);
    if (a === 'ten-god' && c) add(`bz:ten-god:${parts.at(-1)}`);
  }
  return keys;
}

/** A lookup over families' files: the first of an ID's keys that has a meaning. */
export function meaningLookup(files: Readonly<Record<string, MeaningFile>>): (id: string) => string | null {
  const all = new Map<string, string>();
  for (const file of Object.values(files)) for (const [key, text] of Object.entries(file.meanings)) all.set(key, text);
  return (id) =>
    meaningKeys(id)
      .map((key) => all.get(key))
      .find((text) => text !== undefined) ?? null;
}
