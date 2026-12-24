import { afterEach, describe, expect, it, vi } from 'vitest';
import { TURNSTILE_SCRIPT, turnstileCheck } from './turnstile';

type Callbacks = { callback(answer: string): void; 'error-callback'(): boolean };

/** A stand-in Turnstile already on the page: what it was rendered with, so a test can answer or fail as it would. */
function fakeTurnstile() {
  let rendered: Callbacks | null = null;
  window.turnstile = {
    render: (_into, options) => {
      rendered = options as unknown as Callbacks;
      return 'widget';
    },
    reset: () => {},
    remove: () => {},
  };
  return {
    pass: (answer: string) => rendered?.callback(answer),
    fail: () => rendered?.['error-callback'](),
  };
}

afterEach(() => {
  delete window.turnstile;
  vi.useRealTimers();
});

describe('turnstileCheck (free-reading spec §6)', () => {
  it('uses a Turnstile already on the page, loading its script no second time', async () => {
    // #given Turnstile on the page
    fakeTurnstile();
    // #when a check is rendered
    await turnstileCheck(document.createElement('div'), 'site-key');
    // #then no script was added for it
    expect(document.querySelector(`script[src="${TURNSTILE_SCRIPT}"]`)).toBeNull();
  });

  it('gives Turnstile’s own retry as the answer after an error that came before anyone asked (a deferred minor)', async () => {
    // #given a check that failed while the visitor typed, then passed on Turnstile's retry
    const turnstile = fakeTurnstile();
    const check = await turnstileCheck(document.createElement('div'), 'site-key');
    turnstile.fail();
    turnstile.pass('second-try');
    // #when Send me a code asks for its answer
    const answer = await check.answer();
    // #then it is the retry's
    expect(answer).toBe('second-try');
  });

  it('gives up on an answer that hasn’t come in 30 seconds, so Send me a code can say so (a deferred minor)', async () => {
    // #given a check that never answers
    fakeTurnstile();
    const check = await turnstileCheck(document.createElement('div'), 'site-key');
    vi.useFakeTimers();
    // #when Send me a code has waited 30 seconds
    const answer = check.answer();
    const settled = answer.then(
      () => 'answered',
      () => 'gave up',
    );
    vi.advanceTimersByTime(30_000);
    // #then it gives up
    expect(await settled).toBe('gave up');
  });
});
