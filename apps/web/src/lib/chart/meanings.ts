import { createSubscriber } from 'svelte/reactivity';
import { type MeaningFile, meaningKeys } from './meaning-keys.ts';

/**
 * The approved families, each its own chunk (3c spec §5). Drafts live in drafts/, a folder below, which this pattern
 * never reaches, so a draft can't ship by mistake.
 */
export const MEANING_FILES = import.meta.glob<MeaningFile>('../../content/meanings/*.json', { import: 'default' });

const known = new Map<string, string>();
const arrived = new Set<() => void>();
/** Lets a component that reads meaningFor redraw once families arrive; outside a component it does nothing. */
const subscribe = createSubscriber((update) => {
  arrived.add(update);
  return () => arrived.delete(update);
});
let started = false;

/** Once the page has drawn, so meanings never weigh on its first load. */
function afterLoad(run: () => void): void {
  if (document.readyState === 'complete') setTimeout(run, 0);
  else addEventListener('load', () => setTimeout(run, 0), { once: true });
}

/**
 * Starts loading the approved families once the page has drawn (3c spec §5): each page that shows meanings calls it on
 * mount, so a reading's notes are ready before the first is opened. Once only; nothing where no browser runs.
 */
export function startMeanings(files: Record<string, () => Promise<MeaningFile>> = MEANING_FILES): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  afterLoad(() => void loadMeanings(files));
}

/**
 * The meaning for a chart or reading ID: its exact meaning, or the general one it steps back to (3c spec §3); null until
 * its family has loaded. It starts nothing itself, so a component shows only what a page started or a test loaded.
 */
export function meaningFor(id: string): string | null {
  subscribe();
  for (const key of meaningKeys(id)) {
    const text = known.get(key);
    if (text !== undefined) return text;
  }
  return null;
}

/** Loads the approved families; one that can't load leaves its slots empty and says so once, in the console. */
export async function loadMeanings(files: Record<string, () => Promise<MeaningFile>> = MEANING_FILES): Promise<void> {
  const loaded = await Promise.allSettled(Object.values(files).map((load) => load()));
  let failed = 0;
  for (const result of loaded) {
    if (result.status === 'fulfilled')
      for (const [key, text] of Object.entries(result.value.meanings)) known.set(key, text);
    else failed += 1;
  }
  if (failed > 0)
    console.warn(`yuhd: ${failed} of the families of meanings could not be loaded; their slots stay empty`);
  for (const update of arrived) update();
}
