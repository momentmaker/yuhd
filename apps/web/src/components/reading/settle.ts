export type Clock = { now(): number; sleep(ms: number): Promise<void> };
export type SettleOptions = { wordsWaitMs: number; stillMs: number; lookEveryMs: number };

const REAL_CLOCK: Clock = {
  now: () => performance.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/**
 * WebKit draws an SVG image's words invisible until their embedded font lands, a frame or more after the image
 * decodes; Chromium has them in at once. So: look until the drawing differs from the same drawing without its words,
 * then until it holds still a moment, in case a second font lands late; past WebKit's 3 s wait for a font it draws a
 * fallback anyway, so looking longer draws nothing new.
 */
export const SETTLE: SettleOptions = { wordsWaitMs: 3000, stillMs: 100, lookEveryMs: 16 };

/** Waits until `look`, a drawing's fingerprint, has its words in and has held still (see SETTLE). */
export async function wordsSettled(
  look: () => string,
  blank: string,
  clock: Clock = REAL_CLOCK,
  options: SettleOptions = SETTLE,
): Promise<void> {
  const started = clock.now();
  let last = look();
  let stillSince = last === blank ? null : started;
  while (clock.now() - started < options.wordsWaitMs) {
    if (stillSince !== null && clock.now() - stillSince >= options.stillMs) return;
    await clock.sleep(options.lookEveryMs);
    const seen = look();
    if (seen === blank) stillSince = null;
    else if (seen !== last || stillSince === null) stillSince = clock.now();
    last = seen;
  }
}
