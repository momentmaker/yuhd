import type { Provider } from './config.ts';

const text = new TextEncoder();

/** HMAC-SHA256 of `data` under `secret`, as hex: the ledger's keys for emails and IPs, and the codes' hashes (spec §4). */
export async function hmacHex(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  const signature = new Uint8Array(await crypto.subtle.sign('HMAC', key, text.encode(data)));
  return [...signature].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Whether two strings are the same, taking the same time however early they differ. */
export function sameText(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let differs = 0;
  for (let i = 0; i < a.length; i++) differs |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return differs === 0;
}

/** The largest multiple of a million a 32-bit number reaches: draws at or above it are drawn again, so no code is likelier. */
const FAIR_BELOW = 4_294_000_000;

/** A sign-in code: six digits, from the platform's secure random source. */
export function sixDigits(): string {
  for (;;) {
    const [n = FAIR_BELOW] = crypto.getRandomValues(new Uint32Array(1));
    if (n < FAIR_BELOW) return String(n % 1_000_000).padStart(6, '0');
  }
}

/** What a free reading's token carries (spec §6): its id, provider, model and expiry, nothing personal. */
export type ReadingToken = { reading: string; provider: Provider; model: string; expires: number };

const base64url = (s: string): string => btoa(s).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const unbase64url = (s: string): string => atob(s.replaceAll('-', '+').replaceAll('_', '/'));

/** The token as the browser keeps it: the claims, then their HMAC under the token secret. */
export async function signToken(secret: string, token: ReadingToken): Promise<string> {
  const claims = base64url(JSON.stringify(token));
  return `${claims}.${await hmacHex(secret, claims)}`;
}

/** The token's claims if its signature holds; null otherwise. Whether it has expired is the caller's to say. */
export async function readToken(secret: string, value: string): Promise<ReadingToken | null> {
  const [claims, signature, extra] = value.split('.');
  if (!claims || !signature || extra !== undefined) return null;
  if (!sameText(signature, await hmacHex(secret, claims))) return null;
  let token: unknown;
  try {
    token = JSON.parse(unbase64url(claims));
  } catch {
    return null;
  }
  if (typeof token !== 'object' || token === null) return null;
  const { reading, provider, model, expires } = token as Record<string, unknown>;
  const ok =
    typeof reading === 'string' &&
    (provider === 'anthropic' || provider === 'openai') &&
    typeof model === 'string' &&
    typeof expires === 'number';
  return ok ? { reading, provider, model, expires } : null;
}
