import { localDate } from '../menu.ts';
import { modelName, presetById } from '../own-key/presets.ts';
import type { Problem } from '../own-key/problems.ts';
import type { FreeProvider, FreeRefusal, FreeStatus } from './api.ts';

const UNREACHABLE = 'Can’t reach yuhd’s server. Check your connection and try again.';
const NOT_NOW = 'Free readings aren’t available just now. Copy the prompt instead.';

/** A provider as the free path names it. */
export const providerName = (provider: FreeProvider): string => (provider === 'openai' ? 'OpenAI' : 'Anthropic');

/** A free reading's model as its provider names it, where the site knows the name: "Claude Opus 5.5". */
export function freeModelName(provider: string, model: string): string {
  const preset = presetById(provider);
  return preset ? modelName(preset, model) : model;
}

/** When a slot opens, in the visitor's own time: "7:00 am", or "tomorrow at 9:00 am" when it falls on their next day. */
export function openingTime(iso: string, now: Date, timeZone: string): string {
  const at = new Date(iso);
  const time = at
    .toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone })
    .replace(/\s/g, ' ')
    .toLowerCase();
  return localDate(at, timeZone) === localDate(now, timeZone) ? time : `tomorrow at ${time}`;
}

/** When the next slot opens, as a sentence finishes it: "at 7:00 am", or "tomorrow at 9:00 am" (the final review). */
function opens(iso: string, now: Date, timeZone: string): string {
  const time = openingTime(iso, now, timeZone);
  return time.startsWith('tomorrow') ? time : `at ${time}`;
}

/** The free path's live status (free-reading spec §2 step 1). */
export function statusLine(status: Omit<FreeStatus, 'siteKey'>, now: Date, timeZone: string): string {
  if (status.paused) return 'Free readings are paused for now.';
  if (status.open > 0) return 'A free reading is open now.';
  return status.next ? `The next opens ${opens(status.next, now, timeZone)}.` : NOT_NOW;
}

/** Another code asked for too soon, or past the third, while the first still holds the reading (the final review). */
export function resendWords(heldUntil: string, now: Date, timeZone: string): string {
  return `Another code can be sent a minute after the last, up to three in all. The one already sent works until ${openingTime(heldUntil, now, timeZone)}.`;
}

/** A code request's refusal (spec §3). */
export function codeWords(refusal: FreeRefusal, now: Date, timeZone: string): string {
  switch (refusal.kind) {
    case 'none-open':
      return refusal.next
        ? `None is open just now. The next opens ${opens(refusal.next, now, timeZone)}.`
        : 'None is open just now.';
    case 'email':
      return 'That doesn’t look like an email address. Check it and try again.';
    case 'disposable':
      return 'That address looks like a throwaway one. Use one you’ll keep.';
    case 'check':
      return 'The check that keeps robots out didn’t pass. Try again.';
    case 'too-many':
      return 'That’s as many codes as this address, or this connection, can ask for today. Try again tomorrow.';
    case 'paused':
      return 'Free readings are paused for now. Try again in an hour, or copy the prompt.';
    case 'send':
      return 'The code couldn’t be sent to that address. Check it and try again.';
    case 'unreachable':
      return UNREACHABLE;
    default:
      return NOT_NOW;
  }
}

/** A code's check refused (spec §3); `lapsed` is also an address no code waits for, as a typo makes. */
export function verifyWords(refusal: FreeRefusal): string {
  switch (refusal.kind) {
    case 'wrong-code': {
      const left = refusal.triesLeft ?? 0;
      return left > 0
        ? `That isn’t the code. ${left} ${left === 1 ? 'try' : 'tries'} left.`
        : 'That isn’t the code, five times now, so the reading it held is let go. This address can ask again tomorrow.';
    }
    case 'lapsed':
      // One hold a day per address: a lapsed code can't be asked for again today, so the typo is the way on.
      return 'No code is waiting for that address, or it has lapsed. If the address has a typo, use another address.';
    case 'unreachable':
      return UNREACHABLE;
    default:
      return NOT_NOW;
  }
}

/** A free reading that didn't start (spec §2 step 6): whether it can be tried again, and how. */
export function readingWords(refusal: FreeRefusal): string {
  switch (refusal.kind) {
    case 'failed':
      return 'The reading couldn’t start. Try again: it stays held for you for 10 minutes.';
    case 'paused':
      return 'Free readings were paused before it could start, so none was used. Ask for a new code in an hour, or copy the prompt.';
    case 'writing':
      return 'This free reading is still being written, in another tab or from a moment ago. Try again in a moment.';
    case 'written':
      return 'This free reading had already begun, in another tab or just before it was stopped, so it can’t be written again.';
    case 'token':
    case 'expired':
      return 'This free reading’s hold has run out. Ask for a new code.';
    case 'chart':
      return 'Your chart couldn’t be read for a free reading. Copy the prompt instead.';
    case 'unreachable':
      return `${UNREACHABLE} It stays held for you for 10 minutes.`;
    default:
      return NOT_NOW;
  }
}

/** A follow-up refused before its answer began (spec §2 step 5). */
export function followUpWords(refusal: FreeRefusal): string {
  switch (refusal.kind) {
    case 'no-more':
      return 'That was this reading’s last question.';
    case 'token':
    case 'expired':
      return 'Questions about a free reading close 7 days after it was written.';
    case 'chart':
      return 'This reading’s chart isn’t on this device as it was written, so it can’t be asked about here.';
    case 'paused':
      return 'Free readings are paused for now, so it can’t answer. Ask again in an hour.';
    case 'failed':
      return 'The answer couldn’t start. Ask again.';
    case 'unreachable':
      return UNREACHABLE;
    default:
      return 'Questions about free readings can’t be asked just now.';
  }
}

/** A problem while a free reading or answer was written: the server out of reach, or the provider's own trouble. */
export function freeProblemWords(problem: Problem, provider: FreeProvider): string {
  const name = providerName(provider);
  if (problem.kind === 'unreachable') return UNREACHABLE;
  if (problem.kind === 'unavailable' || problem.kind === 'limit') return `${name} couldn’t go on just now.`;
  return problem.said ? `${name} couldn’t go on. It said: “${problem.said}”` : `${name} couldn’t go on.`;
}
