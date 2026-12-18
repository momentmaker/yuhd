import { EngineError } from '@yuhd/engine/worker';
import { describe, expect, it } from 'vitest';
import { engineFailureMessage } from './engine-messages.ts';

describe('engineFailureMessage', () => {
  it.each([
    ['wasm-load-failed', "This browser couldn't start the chart engine."],
    ['ephemeris-load-failed', "The planet tables didn't load."],
    ['invalid-input', "These birth details can't be charted."],
    ['swiss-error', "The ephemeris couldn't place a planet for this moment."],
    ['internal', 'Something went wrong in the chart engine.'],
  ] as const)('%s starts with a plain sentence', (code, start) => {
    expect(engineFailureMessage(new EngineError(code, 'detail'))).toMatch(new RegExp(`^${start.replace('.', '\\.')}`));
  });

  it('never shows a raw error', () => {
    expect(engineFailureMessage(new TypeError('x is undefined'))).toBe('Something went wrong. Try again.');
  });
});
