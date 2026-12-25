import { belongingFrom } from '../../src/lib/earth/belonging-check.ts';
import {
  isTickId,
  isVoice,
  placesFrom,
  QUESTION_MAX,
  type ReadingRequest,
  requestProblem,
} from '../../src/lib/reading/menu.ts';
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
/**
 * The longest prompt the Worker builds: an honest chart's runs 14,000 to 17,000 characters, so anything near twice
 * that was inflated to make the call cost more (the review's finding).
 */
export const PROMPT_MOST = 30_000;
/** The longest string the engine writes into a chart (159 characters, a birth-time note), with room. */
const STRING_MOST = 200;
/** What the engine's strings are made of: no line breaks and none of Markdown's or HTML's marks to steer a prompt. */
const ENGINE_TEXT = /^[\p{L}\p{N} %+,\-./:;_'()]*$/u;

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
export function codeBody(body: unknown): { email: string; turnstile: string; replaces?: string } | null {
  if (!isRecord(body) || !text(body['email'], 320) || !text(body['turnstile'], 4096)) return null;
  const replaces = body['replaces'];
  return {
    email: body['email'],
    turnstile: body['turnstile'],
    // An address asked for before by mistake, now corrected; one that isn't text is left out, not refused.
    ...(text(replaces, 320) ? { replaces } : {}),
  };
}

/** A verify request's body: the email and the six-digit code. */
export function verifyBody(body: unknown): { email: string; code: string } | null {
  if (!isRecord(body) || !text(body['email'], 320) || typeof body['code'] !== 'string') return null;
  const code = body['code'].trim();
  return /^\d{6}$/.test(code) ? { email: body['email'], code } : null;
}

/** Whether every string anywhere in a value is one the engine could have written. */
function engineText(value: unknown, depth = 0): boolean {
  if (typeof value === 'string') return value.length <= STRING_MOST && ENGINE_TEXT.test(value);
  if (depth > 12) return false;
  if (Array.isArray(value)) return value.every((v) => engineText(v, depth + 1));
  if (isRecord(value)) return Object.values(value).every((v) => engineText(v, depth + 1));
  return true;
}

function requestOf(value: unknown): ReadingRequest | null {
  if (!isRecord(value)) return null;
  const { ticks, voice, question, child } = value;
  if (!Array.isArray(ticks) || !ticks.every(isTickId) || !isVoice(voice) || typeof child !== 'boolean') return null;
  if (!text(question, QUESTION_MAX)) return null;
  const places = placesFrom(value['places']);
  if (places === null) return null;
  const request = { ticks, voice, question, child, ...(places ? { places } : {}) };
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
    typeof returning === 'boolean' &&
    engineText(envelope) &&
    engineText(timing) &&
    engineText(conventions);
  const asked = requestOf(request);
  if (!shaped || !asked) return null;
  // Where the birth sky lies on the Earth comes only with the question that reads it, which may come without it: a page
  // that couldn't work it out asks for a reading that says so.
  const belonging = value['belonging'] === undefined ? undefined : belongingFrom(value['belonging']);
  if (belonging === null || (belonging && !asked.ticks.includes('belong'))) return null;
  return { ...(value as PromptInput), request: asked, ...(belonging ? { belonging } : {}) };
}

/** The reading's prompt from chart data, or null when the builder can't read it or it runs longer than any honest one. */
export function promptOf(chart: PromptInput): string | null {
  try {
    const prompt = buildPrompt(chart);
    return prompt.length <= PROMPT_MOST ? prompt : null;
  } catch {
    return null;
  }
}

/** The prompt from what a request sent as its chart, or null when it isn't chart data the builder can read. */
export function promptFrom(value: unknown): string | null {
  const chart = chartOf(value);
  return chart ? promptOf(chart) : null;
}

/**
 * Chart data in one spelling, its keys sorted: a free reading's questions are held to the chart it was written from by
 * this, not by its prompt, so a change to the prompt builder's words leaves them open (spec §3).
 */
export function chartText(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(chartText).join(',')}]`;
  if (isRecord(value)) {
    const keys = Object.keys(value).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${chartText(value[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

/** A reading request's body: its token, and its chart, read only once the token is checked. */
export function readingBody(body: unknown): { token: string; chart: Record<string, unknown> } | null {
  if (!isRecord(body) || !text(body['token'], 2048) || !isRecord(body['chart'])) return null;
  return { token: body['token'], chart: body['chart'] };
}

/**
 * A follow-up's thread so far: questions and their answers, in turn, a question first and an answer last; a question
 * no longer than one may be, so a thread can't carry a reading's worth of instructions.
 */
function threadOf(value: unknown): ThreadTurn[] | null {
  if (!Array.isArray(value) || value.length > THREAD_MOST || value.length % 2 !== 0) return null;
  const turns = value.flatMap((turn, i): ThreadTurn[] => {
    const role = i % 2 === 0 ? 'visitor' : 'reader';
    const most = role === 'visitor' ? QUESTION_MOST : READING_MOST;
    return isRecord(turn) && turn['role'] === role && text(turn['text'], most) && text(turn['at'], 40)
      ? [{ role, text: turn['text'], at: turn['at'] }]
      : [];
  });
  return turns.length === value.length ? turns : null;
}

/**
 * A follow-up request's body: its token, its chart (read only once the token is checked), and the reading, the thread
 * and the new question.
 */
export function followUpBody(
  body: unknown,
): { token: string; chart: Record<string, unknown>; follow: FollowUp } | null {
  if (!isRecord(body) || !text(body['token'], 2048) || !isRecord(body['chart'])) return null;
  const thread = threadOf(body['thread']);
  const { reading, question } = body;
  if (!thread || !text(reading, READING_MOST) || !text(question, QUESTION_MOST) || !question.trim()) return null;
  return { token: body['token'], chart: body['chart'], follow: { reading, thread, question } };
}
