import { createSubscriber } from 'svelte/reactivity';
import { type MeaningFile, meaningKeys } from './meaning-keys.ts';

type Families = Record<string, () => Promise<MeaningFile>>;

/**
 * The approved families, each its own chunk (3c spec §5). Drafts live in drafts/, a folder below, which this pattern
 * never reaches, so a draft can't ship by mistake.
 */
export const MEANING_FILES: Families = import.meta.glob<MeaningFile>('../../content/meanings/*.json', {
  import: 'default',
});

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
export function startMeanings(files: Families = MEANING_FILES): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  afterLoad(() => void keepLoadingMeanings(files));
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

/**
 * Loads the families, and tries those that fail again when the browser comes back online or after `retryAfter` ms,
 * whichever is first, `retries` times at most: a network blip on a long visit shouldn't leave the slots empty for good.
 */
export async function keepLoadingMeanings(
  files: Families,
  { retries = 3, retryAfter = 15_000 }: { retries?: number; retryAfter?: number } = {},
): Promise<void> {
  let failed = await loadMeanings(files);
  for (let left = retries; left > 0 && Object.keys(failed).length > 0; left -= 1) {
    await onlineOrAfter(retryAfter);
    failed = await loadMeanings(failed);
  }
}

function onlineOrAfter(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const go = () => {
      clearTimeout(timer);
      removeEventListener('online', go);
      resolve();
    };
    const timer = setTimeout(go, ms);
    addEventListener('online', go);
  });
}

/**
 * Loads the families, each one's meanings showing as soon as it arrives (3c spec §5). Those that can't load leave their
 * slots empty, are named with the reason once in the console, and are given back so they can be tried again.
 */
export async function loadMeanings(files: Families = MEANING_FILES): Promise<Families> {
  const failed: Families = {};
  const reasons: Record<string, unknown> = {};
  await Promise.all(
    Object.entries(files).map(async ([path, load]) => {
      let file: MeaningFile;
      try {
        file = await load();
      } catch (reason) {
        failed[path] = load;
        reasons[path] = reason;
        return;
      }
      for (const [key, text] of Object.entries(file.meanings)) known.set(key, text);
      for (const update of arrived) update();
    }),
  );
  const count = Object.keys(failed).length;
  if (count > 0)
    console.warn(`yuhd: ${count} of the families of meanings could not be loaded; their slots stay empty`, reasons);
  return failed;
}
