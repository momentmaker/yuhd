import { EngineError } from '@yuhd/engine/worker';

const ISSUES = 'If it keeps happening, tell us at github.com/momentmaker/yuhd/issues.';

/** A plain sentence for any engine failure. Error codes and raw messages are never shown. */
export function engineFailureMessage(error: unknown): string {
  if (!(error instanceof EngineError)) return 'Something went wrong. Try again.';
  switch (error.code) {
    case 'wasm-load-failed':
      return "This browser couldn't start the chart engine. Make sure you're on https://yuhd.com and your browser is up to date, then try again.";
    case 'ephemeris-load-failed':
      return "The planet tables didn't load. Check your connection, then try again.";
    case 'invalid-input':
      return "These birth details can't be charted. Check the date, time and place.";
    case 'swiss-error':
      return `The ephemeris couldn't place a planet for this moment. Try again. ${ISSUES}`;
    case 'internal':
      return `Something went wrong in the chart engine. Try again. ${ISSUES}`;
  }
}
