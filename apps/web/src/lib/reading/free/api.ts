import { isRecord, type ReplyPart } from '../own-key/adapter.ts';
import { anthropic } from '../own-key/anthropic.ts';
import { openai } from '../own-key/openai.ts';
import type { Fetcher } from '../own-key/reply.ts';
import { sseEvents } from '../own-key/sse.ts';
import type { PromptInput } from '../prompt.ts';
import type { ThreadTurn } from '../record.ts';

/** The providers that write free readings (free-reading spec §1.1): the Worker says which writes each. */
export type FreeProvider = 'anthropic' | 'openai';
/** Free readings as `GET /api/free/status` says they stand (spec §3), with Turnstile's public site key. */
export type FreeStatus = { open: number; next: string | null; paused: boolean; siteKey: string };
/**
 * A refusal, by the kind the Worker gives (spec §3), with what some kinds carry; `unreachable` is the page's own, for a
 * server it couldn't reach, and `unavailable` stands for an answer that isn't the API's.
 */
export type FreeRefusal = { kind: string; next?: string; triesLeft?: number };
/** A verified code's reading: its token, the provider and model that write it, when and how many its questions are. */
export type FreeToken = { token: string; provider: FreeProvider; model: string; expires: string; questions: number };
export type FreeAnswer<T> = { ok: true; value: T } | { ok: false; refusal: FreeRefusal };
/** A part of a free reading's stream: the provider's own, or the Worker's refusal before it began. */
export type FreePart = ReplyPart | { kind: 'refusal'; refusal: FreeRefusal };
/** How the API is reached: the browser's fetch and the page's own origin, or stand-ins in tests. */
export type FreeOptions = { fetch?: Fetcher; signal?: AbortSignal; base?: string };
/** A free reading asked for: its token, and the chart data the Worker builds its prompt from (spec §3). */
export type ReadingAsk = { token: string; chart: PromptInput };
export type FollowUpAsk = ReadingAsk & { reading: string; thread: readonly ThreadTurn[]; question: string };

const UNAVAILABLE = { ok: false, refusal: { kind: 'unavailable' } } as const;

const fetcherOf = (options: FreeOptions): Fetcher => options.fetch ?? ((request, init) => fetch(request, init));
const urlOf = (path: string, options: FreeOptions): string => `${options.base ?? location.origin}/api/free/${path}`;
const initOf = (options: FreeOptions): RequestInit => (options.signal ? { signal: options.signal } : {});

function post(path: string, body: unknown, options: FreeOptions): Request {
  return new Request(urlOf(path, options), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

/** The refusal an answer carries; one that isn't the API's own (a proxy's page, the Worker's error) is `unavailable`. */
async function refusalOf(response: Response): Promise<FreeRefusal> {
  const body: unknown = await response.json().catch(() => null);
  if (!isRecord(body) || typeof body['kind'] !== 'string') return { kind: 'unavailable' };
  return {
    kind: body['kind'],
    ...(typeof body['next'] === 'string' ? { next: body['next'] } : {}),
    ...(typeof body['triesLeft'] === 'number' ? { triesLeft: body['triesLeft'] } : {}),
  };
}

/** Free readings' status; null while they are switched off, or the server can't be reached (spec §2 step 1). */
export async function freeStatus(options: FreeOptions = {}): Promise<FreeStatus | null> {
  try {
    const response = await fetcherOf(options)(new Request(urlOf('status', options)), initOf(options));
    const body: unknown = response.ok ? await response.json() : null;
    if (!isRecord(body) || body['available'] !== true || typeof body['open'] !== 'number') return null;
    const { siteKey } = body;
    if (typeof siteKey !== 'string' || siteKey === '') return null;
    return {
      open: body['open'],
      next: typeof body['next'] === 'string' ? body['next'] : null,
      paused: body['paused'] === true,
      siteKey,
    };
  } catch {
    return null;
  }
}

async function asked(path: string, body: unknown, options: FreeOptions): Promise<FreeAnswer<unknown>> {
  let response: Response;
  try {
    response = await fetcherOf(options)(post(path, body, options), initOf(options));
  } catch {
    return { ok: false, refusal: { kind: 'unreachable' } };
  }
  if (!response.ok) return { ok: false, refusal: await refusalOf(response) };
  const value: unknown = await response.json().catch(() => null);
  return value === null ? UNAVAILABLE : { ok: true, value };
}

/** Asks for a code for the email, past Turnstile's check; gives how long the slot is held (spec §2 step 2). */
export async function askCode(
  email: string,
  turnstile: string,
  options: FreeOptions & { replaces?: string } = {},
): Promise<FreeAnswer<{ heldUntil: string }>> {
  // The address asked for before, which the visitor has corrected, so its hold can go (a deferred minor).
  const body = options.replaces ? { email, turnstile, replaces: options.replaces } : { email, turnstile };
  const answer = await asked('code', body, options);
  if (!answer.ok) return answer;
  const { value } = answer;
  return isRecord(value) && typeof value['heldUntil'] === 'string'
    ? { ok: true, value: { heldUntil: value['heldUntil'] } }
    : UNAVAILABLE;
}

/** Checks the code the email was sent; gives the free reading's token (spec §2 step 3). */
export async function verifyCode(
  email: string,
  code: string,
  options: FreeOptions = {},
): Promise<FreeAnswer<FreeToken>> {
  const answer = await asked('verify', { email, code }, options);
  if (!answer.ok) return answer;
  const { value } = answer;
  if (!isRecord(value)) return UNAVAILABLE;
  const { token, provider, model, expires, questions } = value;
  const shaped =
    typeof token === 'string' &&
    (provider === 'anthropic' || provider === 'openai') &&
    typeof model === 'string' &&
    typeof expires === 'string' &&
    typeof questions === 'number';
  return shaped ? { ok: true, value: { token, provider, model, expires, questions } } : UNAVAILABLE;
}

/**
 * Asks the Worker for a free reading or a follow-up and streams its parts as an own-key reply's are read (spec §5),
 * with the provider the Worker names: a refusal before the stream is the Worker's, a fetch that fails is the server
 * out of reach, a stream that breaks partway keeps its words, and the visitor's Stop ends it as stopped.
 */
export async function* streamFree(
  path: 'reading' | 'follow-up',
  ask: ReadingAsk | FollowUpAsk,
  options: FreeOptions = {},
): AsyncGenerator<FreePart> {
  const { signal } = options;
  let response: Response;
  try {
    response = await fetcherOf(options)(post(path, ask, options), initOf(options));
  } catch {
    yield signal?.aborted
      ? { kind: 'end', reason: 'stopped' }
      : { kind: 'problem', problem: { kind: 'unreachable', said: null } };
    return;
  }
  if (!response.ok || !response.body) {
    yield signal?.aborted
      ? { kind: 'end', reason: 'stopped' }
      : { kind: 'refusal', refusal: await refusalOf(response) };
    return;
  }
  const adapter = response.headers.get('X-Yuhd-Provider') === 'openai' ? openai : anthropic;
  try {
    for await (const part of adapter.replyParts(sseEvents(response.body))) yield part;
  } catch {
    yield { kind: 'end', reason: signal?.aborted ? 'stopped' : 'dropped' };
  }
}
