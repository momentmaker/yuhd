import { isTickId, isVoice, QUESTION_MAX, type ReadingRequest, requestProblem } from '../../src/lib/reading/menu.ts';
import { isRecord } from '../../src/lib/reading/own-key/adapter.ts';
import type { FollowUp } from '../../src/lib/reading/own-key/reply.ts';
import { buildPrompt, type PromptInput } from '../../src/lib/reading/prompt.ts';
import type { ThreadTurn } from '../../src/lib/reading/record.ts';

/** The most a request may carry (spec §3). */
export const BODY_MOST = 256 * 1024;
export const QUESTION_MOST = 600;
export const READING_MOST = 40_000;
/** A follow-up's thread so far: at most its earlier questions and their answers. */
export const THREAD_MOST = 6;

/** A request's JSON body, read no further than `BODY_MOST` bytes; null when it is larger or isn't JSON. */
export async function bodyOf(request: Request): Promise<unknown> {
  if (Number(request.headers.get('content-length') ?? 0) > BODY_MOST || !request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) {
    size += chunk.value.byteLength;
    if (size > BODY_MOST) {
      await reader.cancel();
      return null;
    }
    chunks.push(chunk.value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(all));
  } catch {
    return null;
  }
}

const text = (value: unknown, most: number): value is string => typeof value === 'string' && value.length <= most;

/** A code request's body: the email as typed and Turnstile's answer. */
export function codeBody(body: unknown): { email: string; turnstile: string } | null {
  if (!isRecord(body) || !text(body['email'], 320) || !text(body['turnstile'], 4096)) return null;
  return { email: body['email'], turnstile: body['turnstile'] };
}

/** A verify request's body: the email and the six-digit code. */
export function verifyBody(body: unknown): { email: string; code: string } | null {
  if (!isRecord(body) || !text(body['email'], 320) || typeof body['code'] !== 'string') return null;
  const code = body['code'].trim();
  return /^\d{6}$/.test(code) ? { email: body['email'], code } : null;
}

function requestOf(value: unknown): ReadingRequest | null {
  if (!isRecord(value)) return null;
  const { ticks, voice, question, child } = value;
  if (!Array.isArray(ticks) || !ticks.every(isTickId) || !isVoice(voice) || typeof child !== 'boolean') return null;
  if (!text(question, QUESTION_MAX)) return null;
  const request = { ticks, voice, question, child };
  return requestProblem(request) === null ? request : null;
}

/**
 * The chart data the Worker builds a reading's prompt from (spec §3): the shape `buildPrompt` takes, each part what
 * the reading page could have sent; null otherwise.
 */
export function chartOf(value: unknown): PromptInput | null {
  if (!isRecord(value)) return null;
  const { envelope, timing, request, age, today, timeZone, conventions, returning } = value;
  const shaped =
    isRecord(envelope) &&
    isRecord(envelope['humanDesign']) &&
    isRecord(envelope['jyotish']) &&
    isRecord(envelope['bazi']) &&
    isRecord(timing) &&
    Number.isInteger(age) &&
    (age as number) >= 0 &&
    (age as number) <= 130 &&
    typeof today === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(today) &&
    text(timeZone, 64) &&
    isRecord(conventions) &&
    typeof returning === 'boolean';
  const asked = requestOf(request);
  if (!shaped || !asked) return null;
  return { ...(value as PromptInput), request: asked };
}

/** The reading's prompt from chart data, or null when the builder can't read it. */
export function promptOf(chart: PromptInput): string | null {
  try {
    return buildPrompt(chart);
  } catch {
    return null;
  }
}

/** A reading request's body: its token and its chart data. */
export function readingBody(body: unknown): { token: string; chart: PromptInput } | null {
  if (!isRecord(body) || !text(body['token'], 2048)) return null;
  const chart = chartOf(body['chart']);
  return chart ? { token: body['token'], chart } : null;
}

function threadOf(value: unknown): ThreadTurn[] | null {
  if (!Array.isArray(value) || value.length > THREAD_MOST) return null;
  const turns = value.flatMap((turn): ThreadTurn[] =>
    isRecord(turn) &&
    (turn['role'] === 'visitor' || turn['role'] === 'reader') &&
    text(turn['text'], READING_MOST) &&
    text(turn['at'], 40)
      ? [{ role: turn['role'], text: turn['text'], at: turn['at'] }]
      : [],
  );
  return turns.length === value.length ? turns : null;
}

/** A follow-up request's body: its token, its chart data, and the reading, the thread and the new question. */
export function followUpBody(body: unknown): { token: string; chart: PromptInput; follow: FollowUp } | null {
  if (!isRecord(body) || !text(body['token'], 2048)) return null;
  const chart = chartOf(body['chart']);
  const thread = threadOf(body['thread']);
  const { reading, question } = body;
  if (!chart || !thread || !text(reading, READING_MOST) || !text(question, QUESTION_MOST) || !question.trim()) {
    return null;
  }
  return { token: body['token'], chart, follow: { reading, thread, question } };
}
