import { headersFor } from '../headers.ts';
import type { FreeConfig, FreeSecrets, Provider } from './config.ts';
import { hmacHex, signToken, sixDigits } from './crypto.ts';
import { cleanEmail, isDisposable } from './email.ts';
import type { BeginResult, HoldResult, LedgerStatus, VerifyResult } from './ledger.ts';
import { bodyOf, codeBody, verifyBody } from './requests.ts';
import { utcDay } from './schedule.ts';

type Awaitable<T> = T | Promise<T>;

/** The ledger as the routes reach it: the Durable Object's stub in the Worker, the ledger itself in tests. */
export type LedgerApi = {
  status(nowMs: number): Awaitable<LedgerStatus>;
  hold(input: { email: string; ip: string; codeHash: string; nowMs: number }): Awaitable<HoldResult>;
  releaseHold(input: { email: string; ip: string; nowMs: number }): Awaitable<void>;
  verify(input: { email: string; codeHash: string; readingId: string; nowMs: number }): Awaitable<VerifyResult>;
  beginReading(readingId: string, nowMs: number): Awaitable<BeginResult>;
  readingStarted(readingId: string): Awaitable<void>;
  readingFailed(readingId: string, nowMs: number): Awaitable<void>;
  handBack(readingId: string): Awaitable<void>;
  beginFollowUp(readingId: string, nowMs: number): Awaitable<BeginResult>;
  followUpFailed(readingId: string): Awaitable<void>;
  pause(provider: Provider, nowMs: number): Awaitable<void>;
};

/** What the routes work with, given by the Worker (spec §3) and by tests. */
export type FreeDeps = {
  ledger: LedgerApi;
  config: FreeConfig;
  /** Null while any secret is missing: free readings are then unavailable. */
  secrets: FreeSecrets | null;
  fetch: (request: Request) => Promise<Response>;
  now: () => number;
  /** Keeps the Worker alive for work after the response, as reading along a stream to its end. */
  waitUntil: (work: Promise<unknown>) => void;
};

const NO_STORE = 'no-store';

function json(status: number, body: unknown): Response {
  const headers = headersFor('application/json; charset=utf-8');
  headers.set('Cache-Control', NO_STORE);
  return new Response(JSON.stringify(body), { status, headers });
}

const refused = (status: number, kind: string, more: Record<string, unknown> = {}): Response =>
  json(status, { kind, ...more });
const iso = (ms: number): string => new Date(ms).toISOString();

/** Whether Turnstile passed the visitor (spec §6). */
async function turnstilePassed(deps: FreeDeps, secret: string, answer: string, ip: string): Promise<boolean> {
  const form = new FormData();
  form.set('secret', secret);
  form.set('response', answer);
  if (ip) form.set('remoteip', ip);
  try {
    const response = await deps.fetch(
      new Request(`${deps.config.turnstileBase}/turnstile/v0/siteverify`, { method: 'POST', body: form }),
    );
    const body = (await response.json()) as { success?: unknown };
    return response.ok && body.success === true;
  } catch {
    return false;
  }
}

/** Sends the code by Resend to the address as the visitor typed it, so a `+tag` still reaches them. */
async function codeSent(deps: FreeDeps, key: string, to: string, code: string): Promise<boolean> {
  const text = [
    `Your code for a free yuhd reading: ${code}`,
    '',
    'It holds a free reading for you for the next 10 minutes. Enter it on the reading page.',
    '',
    "If you didn't ask for it, you can ignore this email.",
  ].join('\n');
  try {
    const response = await deps.fetch(
      new Request(`${deps.config.resendBase}/emails`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: deps.config.emailFrom, to: [to], subject: 'Your yuhd code', text }),
      }),
    );
    return response.ok;
  } catch {
    return false;
  }
}

async function status(deps: FreeDeps): Promise<Response> {
  if (!deps.config.enabled || !deps.secrets) return json(200, { available: false, open: 0, next: null, paused: false });
  const now = await deps.ledger.status(deps.now());
  return json(200, { available: true, open: now.open, next: iso(now.next), paused: now.paused });
}

async function code(request: Request, deps: FreeDeps, secrets: FreeSecrets): Promise<Response> {
  const body = codeBody(await bodyOf(request));
  if (!body) return refused(400, 'request');
  const email = cleanEmail(body.email);
  if (!email) return refused(422, 'email');
  if (isDisposable(email)) return refused(422, 'disposable');
  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  if (!(await turnstilePassed(deps, secrets.TURNSTILE_SECRET, body.turnstile, ip))) return refused(403, 'check');
  const nowMs = deps.now();
  const pepper = secrets.FREE_EMAIL_PEPPER;
  const emailKey = await hmacHex(pepper, `email:${email}`);
  const ipKey = await hmacHex(pepper, `ip:${utcDay(nowMs)}:${ip}`);
  const digits = sixDigits();
  const codeHash = await hmacHex(pepper, `code:${emailKey}:${digits}`);
  const held = await deps.ledger.hold({ email: emailKey, ip: ipKey, codeHash, nowMs });
  if (!held.ok) {
    if (held.kind === 'none-open') return refused(409, 'none-open', { next: iso(held.next) });
    if (held.kind === 'recent') return refused(403, 'recent', { again: held.again });
    return held.kind === 'too-many' ? refused(429, 'too-many') : refused(503, 'paused');
  }
  if (!(await codeSent(deps, secrets.RESEND_API_KEY, body.email.trim(), digits))) {
    await deps.ledger.releaseHold({ email: emailKey, ip: ipKey, nowMs });
    return refused(502, 'send');
  }
  return json(200, { heldUntil: iso(held.heldUntil) });
}

async function verify(request: Request, deps: FreeDeps, secrets: FreeSecrets): Promise<Response> {
  const body = verifyBody(await bodyOf(request));
  if (!body) return refused(400, 'request');
  const email = cleanEmail(body.email);
  if (!email) return refused(422, 'email');
  const pepper = secrets.FREE_EMAIL_PEPPER;
  const emailKey = await hmacHex(pepper, `email:${email}`);
  const codeHash = await hmacHex(pepper, `code:${emailKey}:${body.code}`);
  const verified = await deps.ledger.verify({
    email: emailKey,
    codeHash,
    readingId: crypto.randomUUID(),
    nowMs: deps.now(),
  });
  if (!verified.ok) {
    return verified.kind === 'lapsed'
      ? refused(410, 'lapsed')
      : refused(401, 'wrong-code', { triesLeft: verified.triesLeft });
  }
  const { reading, provider, model, expires } = verified;
  const token = await signToken(secrets.FREE_TOKEN_SECRET, { reading, provider, model, expires });
  return json(200, { token, provider, model, expires: iso(expires) });
}

/**
 * The free-reading API (spec §3), under /api/free/. Posts must come from the site itself; every refusal carries a
 * `kind` the page turns into words.
 */
export async function handleFree(request: Request, deps: FreeDeps): Promise<Response> {
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api\/free\//, '').replace(/\/$/, '');
  if (route === 'status') return request.method === 'GET' ? status(deps) : refused(405, 'method');
  const posts: Record<string, (request: Request, deps: FreeDeps, secrets: FreeSecrets) => Promise<Response>> = {
    code,
    verify,
  };
  const handler = posts[route];
  if (!handler) return refused(404, 'not-found');
  if (request.method !== 'POST') return refused(405, 'method');
  if (request.headers.get('Origin') !== url.origin) return refused(403, 'origin');
  if (!deps.config.enabled || !deps.secrets) return refused(503, 'unavailable');
  return handler(request, deps, deps.secrets);
}
