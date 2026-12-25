import { isTickId, isVoice, placesFrom, QUESTION_MAX, type ReadingRequest } from '../menu.ts';
import { storageOr } from './keys.ts';
import type { Fetcher } from './reply.ts';

export const OPENROUTER_AUTH = 'https://openrouter.ai/auth';
export const OPENROUTER_KEYS = 'https://openrouter.ai/api/v1/auth/keys';
/** The tab's sessionStorage entry that carries a sign-in across the trip to OpenRouter and back. */
export const SIGN_IN_ITEM = 'yuhd.openrouter-sign-in.v1';
/**
 * The spending cap, in US dollars, OpenRouter's sign-in pre-fills for the new key (spec §7, §10): about fifty readings
 * at a large model's price. The visitor can change it there; OpenRouter's own default is no cap.
 */
export const SIGN_IN_LIMIT_USD = 5;
/** How the new key is named in the visitor's OpenRouter account. */
export const SIGN_IN_KEY_LABEL = 'yuhd.com readings';

/** `storage` is this tab's sessionStorage by default; null is a tab that keeps nothing, as a blocked browser's is. */
export type SignInOptions = { storage?: Storage | null; fetch?: Fetcher; remember?: boolean; request?: ReadingRequest };
export type FinishedSignIn =
  | { ok: true; key: string; profileId: string; remember: boolean; request: ReadingRequest | null }
  | { ok: false; problem: string };
/** What the trip carries: the verifier, the profile it started from, Remember, and the menu's request as it was. */
type Pending = { verifier: string; profileId: string; remember: boolean; request: ReadingRequest | null };

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

/** A PKCE code verifier from 32 random bytes: 43 URL-safe characters (RFC 7636 §4.1). */
export function verifierFrom(bytes: Uint8Array = crypto.getRandomValues(new Uint8Array(32))): string {
  return base64url(bytes);
}

/** The verifier's S256 challenge: its SHA-256, URL-safe base64 (RFC 7636 §4.2). */
export async function challengeFor(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

const NOWHERE_TO_KEEP =
  'this browser keeps nothing for the tab, so the OpenRouter sign-in could not come back to this page';

/** Keeps the verifier for the trip, or fails before the visitor is sent away on one that can't finish. */
function keepPending(storage: Storage | null, pending: Pending): void {
  try {
    if (!storage) throw new Error(NOWHERE_TO_KEEP);
    storage.setItem(SIGN_IN_ITEM, JSON.stringify(pending));
  } catch (error) {
    throw new Error(NOWHERE_TO_KEEP, { cause: error });
  }
}

/**
 * "Connect OpenRouter" (spec §7): the address of OpenRouter's sign-in, with the challenge of a verifier kept in this
 * tab for the profile it started from, a pre-filled spending cap and the key's name. The code OpenRouter sends back is
 * useless without that verifier.
 */
export async function startSignIn(
  profileId: string,
  callbackUrl: string,
  { storage = storageOr(() => globalThis.sessionStorage) ?? null, remember = false, request }: SignInOptions = {},
): Promise<string> {
  const verifier = verifierFrom();
  const pending: Pending = { verifier, profileId, remember, request: request ?? null };
  keepPending(storage, pending);
  const address = new URL(OPENROUTER_AUTH);
  address.searchParams.set('callback_url', callbackUrl);
  address.searchParams.set('code_challenge', await challengeFor(verifier));
  address.searchParams.set('code_challenge_method', 'S256');
  address.searchParams.set('limit', String(SIGN_IN_LIMIT_USD));
  address.searchParams.set('key_label', SIGN_IN_KEY_LABEL);
  return address.toString();
}

/** The code in the address OpenRouter's sign-in returns to, if there is one; an empty one is none. */
export function signInCode(search: string): string | null {
  return new URLSearchParams(search).get('code') || null;
}

/** The menu's request read back from the tab's storage: none unless every part is one the menu could have made. */
function requestFrom(value: unknown): ReadingRequest | null {
  if (typeof value !== 'object' || value === null) return null;
  const { ticks, voice, question, child } = value as Record<string, unknown>;
  if (!Array.isArray(ticks) || !ticks.every(isTickId) || !isVoice(voice) || typeof child !== 'boolean') return null;
  if (typeof question !== 'string' || question.length > QUESTION_MAX) return null;
  const places = placesFrom((value as Record<string, unknown>)['places']);
  if (places === null) return null;
  return { ticks, voice, question, child, ...(places ? { places } : {}) };
}

function takePending(storage: Storage | null): Pending | null {
  try {
    const raw = storage?.getItem(SIGN_IN_ITEM);
    storage?.removeItem(SIGN_IN_ITEM);
    const parsed: unknown = JSON.parse(raw ?? 'null');
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { verifier, profileId, remember, request } = parsed as Record<string, unknown>;
    if (typeof verifier !== 'string' || typeof profileId !== 'string') return null;
    return { verifier, profileId, remember: remember === true, request: requestFrom(request) };
  } catch {
    // A damaged entry is a sign-in this tab can't finish: the visitor connects again.
    return null;
  }
}

/** Trades the returned code and this tab's verifier for the visitor's key, once: the verifier is forgotten either way. */
export async function finishSignIn(
  code: string,
  {
    storage = storageOr(() => globalThis.sessionStorage) ?? null,
    fetch: fetcher = (request) => fetch(request),
  }: SignInOptions = {},
): Promise<FinishedSignIn> {
  const pending = takePending(storage);
  if (!pending) return { ok: false, problem: 'This sign-in didn’t start here. Connect OpenRouter again.' };
  const request = new Request(OPENROUTER_KEYS, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ code, code_verifier: pending.verifier, code_challenge_method: 'S256' }),
  });
  let response: Response;
  try {
    response = await fetcher(request);
  } catch {
    return {
      ok: false,
      problem: 'Can’t reach OpenRouter to finish the sign-in. Check your connection and connect again.',
    };
  }
  const body: unknown = response.ok ? await response.json().catch(() => null) : null;
  const key = typeof body === 'object' && body !== null ? (body as Record<string, unknown>)['key'] : undefined;
  return typeof key === 'string' && key !== ''
    ? { ok: true, key, profileId: pending.profileId, remember: pending.remember, request: pending.request }
    : { ok: false, problem: 'OpenRouter didn’t finish the sign-in. Connect OpenRouter again.' };
}
