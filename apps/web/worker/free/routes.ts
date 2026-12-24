import type { Turn } from '../../src/lib/reading/own-key/adapter.ts';
import { conversation } from '../../src/lib/reading/own-key/reply.ts';
import { headersFor } from '../headers.ts';
import type { FreeConfig, FreeSecrets, Provider } from './config.ts';
import { hmacHex, type ReadingToken, readToken, signToken, sixDigits } from './crypto.ts';
import { addressOf, cleanEmail, isDisposable } from './email.ts';
import type { BeginResult, HoldResult, LedgerStatus, Recent, VerifyResult } from './ledger.ts';
import { failureOf, freeRequest, readAlong } from './providers.ts';
import { bodyOf, chartText, codeBody, followUpBody, promptFrom, readingBody, verifyBody } from './requests.ts';
import { utcDay } from './schedule.ts';

type Awaitable<T> = T | Promise<T>;

/** The ledger as the routes reach it: the Durable Object's stub in the Worker, the ledger itself in tests. */
export type LedgerApi = {
  status(nowMs: number): Awaitable<LedgerStatus>;
  hold(input: { email: string; ip: string; codeHash: string; nowMs: number; replaces?: string }): Awaitable<HoldResult>;
  releaseHold(input: { email: string; ip: string; nowMs: number }): Awaitable<void>;
  verify(input: { email: string; codeHash: string; readingId: string; nowMs: number }): Awaitable<VerifyResult>;
  beginReading(readingId: string, nowMs: number, chartKey: string): Awaitable<BeginResult>;
  readingStarted(readingId: string): Awaitable<void>;
  readingFailed(readingId: string, nowMs: number): Awaitable<void>;
  handBack(readingId: string): Awaitable<void>;
  beginFollowUp(readingId: string, nowMs: number, chartKey: string): Awaitable<BeginResult>;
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

/**
 * The IP a hold is counted against: an IPv4 address whole, an IPv6 one by its /64, since one home or phone
 * connection is given a whole /64 to move about in (the review's finding).
 */
export function ipBucket(ip: string): string {
  if (!ip.includes(':')) return ip;
  const [head = '', tail = ''] = ip.toLowerCase().split('::');
  const left = head ? head.split(':') : [];
  const right = tail ? tail.split(':') : [];
  const groups = ip.includes('::') ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right] : left;
  return groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ''))
    .join(':');
}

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

/** Sends the code by Resend to the address as the visitor typed it, made plain, so a `+tag` still reaches them. */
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

/** A UTC day as the note says it: "December 24, 2026". */
const dayWords = (day: string): string =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });

/**
 * Sends an address within its 30 days the note it gets in place of a code (spec §2): only its inbox learns that it has
 * had a free reading, and when the next opens.
 */
async function noteSent(deps: FreeDeps, key: string, to: string, recent: Recent): Promise<boolean> {
  const text = [
    `You asked for a code for a free yuhd reading. This address had its free reading on ${dayWords(recent.day)}, and its next one opens on ${dayWords(recent.again)}.`,
    '',
    'Until then you can still have a reading: copy the prompt on the reading page into a chat, or write it with your own key.',
    '',
    "If you didn't ask for a code, you can ignore this email.",
  ].join('\n');
  try {
    const response = await deps.fetch(
      new Request(`${deps.config.resendBase}/emails`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ from: deps.config.emailFrom, to: [to], subject: 'Your free yuhd reading', text }),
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
  const { turnstileSiteKey: siteKey } = deps.config;
  return json(200, { available: true, open: now.open, next: iso(now.next), paused: now.paused, siteKey });
}

async function code(request: Request, deps: FreeDeps, secrets: FreeSecrets): Promise<Response> {
  const body = codeBody(await bodyOf(request));
  if (!body) return refused(400, 'request');
  const to = addressOf(body.email);
  const email = cleanEmail(body.email);
  if (!to || !email) return refused(422, 'email');
  if (isDisposable(email)) return refused(422, 'disposable');
  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  if (!(await turnstilePassed(deps, secrets.TURNSTILE_SECRET, body.turnstile, ip))) return refused(403, 'check');
  const nowMs = deps.now();
  const pepper = secrets.FREE_EMAIL_PEPPER;
  const emailKey = await hmacHex(pepper, `email:${email}`);
  const ipKey = await hmacHex(pepper, `ip:${utcDay(nowMs)}:${ipBucket(ip)}`);
  const digits = sixDigits();
  const codeHash = await hmacHex(pepper, `code:${emailKey}:${digits}`);
  // The address this visitor asked for before and has corrected, whose hold may go (a deferred minor).
  const mistake = body.replaces ? cleanEmail(body.replaces) : null;
  const replaces = mistake && mistake !== email ? await hmacHex(pepper, `email:${mistake}`) : undefined;
  const held = await deps.ledger.hold({
    email: emailKey,
    ip: ipKey,
    codeHash,
    nowMs,
    ...(replaces ? { replaces } : {}),
  });
  if (!held.ok) {
    if (held.kind === 'none-open') return refused(409, 'none-open', { next: iso(held.next) });
    return held.kind === 'too-many' ? refused(429, 'too-many') : refused(503, 'paused');
  }
  // An address within its 30 days is answered as any other, its note sent each time a code would be, so neither the
  // answer nor its timing tells anyone else it has had a free reading (the final review).
  const sent = held.recent
    ? await noteSent(deps, secrets.RESEND_API_KEY, to, held.recent)
    : await codeSent(deps, secrets.RESEND_API_KEY, to, digits);
  if (!sent) {
    // A hold just made is let go; another code for a hold that lives keeps the hold, to be sent again.
    if (held.fresh) await deps.ledger.releaseHold({ email: emailKey, ip: ipKey, nowMs });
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
  return json(200, { token, provider, model, expires: iso(expires), questions: deps.config.followUps });
}

/** What becomes of a reading or a follow-up once the provider has answered (spec §5). */
type Outcomes = { started(): Awaitable<void>; failed(): Awaitable<void>; rested(): Awaitable<void> };

/**
 * Asks the token's provider for a reply with the server's key and passes its stream back unchanged, reading along
 * to learn whether its words began; a refusal before the stream rests the provider (spec §5) or is a failure.
 */
async function relay(
  deps: FreeDeps,
  secrets: FreeSecrets,
  token: ReadingToken,
  turns: readonly Turn[],
  outcomes: Outcomes,
  followUp = false,
): Promise<Response> {
  const asking = new AbortController();
  const request = new Request(freeRequest(token.provider, token.model, turns, deps.config, secrets, { followUp }), {
    signal: asking.signal,
  });
  let response: Response;
  try {
    response = await deps.fetch(request);
  } catch {
    await outcomes.failed();
    return refused(502, 'failed');
  }
  // A 200 that isn't an event stream (a proxy's page) is a failure here, not passed on for the page to puzzle over.
  const streamed = response.headers.get('content-type')?.startsWith('text/event-stream') ?? false;
  if (!response.ok || !response.body || !streamed) {
    const body: unknown = await response.json().catch(() => null);
    if (failureOf(token.provider, response.status, body) === 'rest') {
      await deps.ledger.pause(token.provider, deps.now());
      await outcomes.rested();
      return refused(503, 'paused');
    }
    await outcomes.failed();
    return refused(502, 'failed');
  }
  const { stream, outcome } = readAlong(response.body, token.provider, () => asking.abort());
  deps.waitUntil(outcome.then((said) => (said === 'started' ? outcomes.started() : outcomes.failed())));
  const headers = headersFor('text/event-stream; charset=utf-8');
  headers.set('Cache-Control', NO_STORE);
  headers.set('X-Yuhd-Provider', token.provider);
  return new Response(stream, { status: 200, headers });
}

/** A token signed by the Worker and not yet expired, or the refusal to give instead. */
async function tokenFrom(deps: FreeDeps, secrets: FreeSecrets, value: string): Promise<ReadingToken | Response> {
  const token = await readToken(secrets.FREE_TOKEN_SECRET, value);
  if (!token) return refused(401, 'token');
  return token.expires <= deps.now() ? refused(410, 'expired') : token;
}

async function reading(request: Request, deps: FreeDeps, secrets: FreeSecrets): Promise<Response> {
  const body = readingBody(await bodyOf(request));
  if (!body) return refused(400, 'request');
  const token = await tokenFrom(deps, secrets, body.token);
  if (token instanceof Response) return token;
  const prompt = promptFrom(body.chart);
  if (!prompt) return refused(400, 'chart');
  const chartKey = await hmacHex(secrets.FREE_EMAIL_PEPPER, `chart:${chartText(body.chart)}`);
  const begun = await deps.ledger.beginReading(token.reading, deps.now(), chartKey);
  if (!begun.ok) {
    return begun.kind === 'written' || begun.kind === 'writing' ? refused(409, begun.kind) : refused(401, 'token');
  }
  return relay(deps, secrets, token, conversation(prompt), {
    started: () => deps.ledger.readingStarted(token.reading),
    failed: () => deps.ledger.readingFailed(token.reading, deps.now()),
    rested: () => deps.ledger.handBack(token.reading),
  });
}

async function followUp(request: Request, deps: FreeDeps, secrets: FreeSecrets): Promise<Response> {
  const body = followUpBody(await bodyOf(request));
  if (!body) return refused(400, 'request');
  const token = await tokenFrom(deps, secrets, body.token);
  if (token instanceof Response) return token;
  const prompt = promptFrom(body.chart);
  if (!prompt) return refused(400, 'chart');
  const chartKey = await hmacHex(secrets.FREE_EMAIL_PEPPER, `chart:${chartText(body.chart)}`);
  const begun = await deps.ledger.beginFollowUp(token.reading, deps.now(), chartKey);
  if (!begun.ok) {
    if (begun.kind === 'no-more') return refused(403, 'no-more');
    return begun.kind === 'chart' ? refused(400, 'chart') : refused(401, 'token');
  }
  const giveBack = () => deps.ledger.followUpFailed(token.reading);
  return relay(
    deps,
    secrets,
    token,
    conversation(prompt, body.follow),
    { started: () => undefined, failed: giveBack, rested: giveBack },
    true,
  );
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
    reading,
    'follow-up': followUp,
  };
  const handler = posts[route];
  if (!handler) return refused(404, 'not-found');
  if (request.method !== 'POST') return refused(405, 'method');
  if (request.headers.get('Origin') !== url.origin) return refused(403, 'origin');
  if (!deps.config.enabled || !deps.secrets) return refused(503, 'unavailable');
  return handler(request, deps, deps.secrets);
}
