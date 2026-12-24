import { TURNSTILE_ORIGIN } from '../../security-headers.ts';

/** Turnstile's script, rendered explicitly: it loads only when the visitor opens the free path (free-reading spec §6). */
export const TURNSTILE_SCRIPT = `${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit`;

/** Turnstile's API, as much of it as the page uses (Cloudflare's explicit rendering). */
type TurnstileApi = {
  render(container: HTMLElement, options: Record<string, unknown>): string;
  reset(widget: string): void;
  remove(widget: string): void;
};

/**
 * A check rendered in the page: its answer once Turnstile gives one, or a failure after 30 seconds without one; a fresh
 * check for the next request (each answer is good once); and its removal when the free path goes.
 */
export type Check = { answer(): Promise<string>; renew(): void; remove(): void };

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = TURNSTILE_SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile did not start')));
    script.onerror = () => reject(new Error('Turnstile could not load'));
    document.head.append(script);
  }).catch((error: unknown) => {
    // A script that failed to load is asked for again the next time.
    loading = null;
    throw error;
  });
  return loading;
}

/** How long Send me a code waits on Turnstile's answer before saying the check couldn't run (a deferred minor). */
const ANSWER_MS = 30_000;

type Waiting = { promise: Promise<string>; resolve(answer: string): void; reject(error: Error): void };

function waiting(): Waiting {
  let resolve: (answer: string) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise<string>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  // Nobody may be waiting yet when the check fails; whoever asks next is told.
  promise.catch(() => undefined);
  return { promise, resolve, reject };
}

/** The answer, or a failure once it hasn't come in `ANSWER_MS`. */
function within(answer: Promise<string>): Promise<string> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Turnstile gave no answer')), ANSWER_MS);
  });
  return Promise.race([answer, late]).finally(() => clearTimeout(timer));
}

/**
 * Renders Turnstile's check into `into`, seen only if Turnstile wants the visitor's interaction, and gives its answers
 * as they come. An answer that lapses is renewed by Turnstile itself.
 */
export async function turnstileCheck(into: HTMLElement, siteKey: string): Promise<Check> {
  const turnstile = await loadTurnstile();
  let current = waiting();
  const widget = turnstile.render(into, {
    sitekey: siteKey,
    appearance: 'interaction-only',
    theme: 'dark',
    callback: (answer: string) => current.resolve(answer),
    'error-callback': () => {
      // Whoever waits is told; Turnstile tries again by itself, and its next answer is for whoever asks next.
      current.reject(new Error('Turnstile could not check this visit'));
      current = waiting();
      return true;
    },
    'expired-callback': () => {
      current = waiting();
    },
  });
  return {
    answer: () => within(current.promise),
    renew: () => {
      current = waiting();
      turnstile.reset(widget);
    },
    remove: () => turnstile.remove(widget),
  };
}
