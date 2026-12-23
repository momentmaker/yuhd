import type { ThreadTurn } from '../record.ts';
import { type Adapter, type Endpoint, type Model, parsed, type ReplyPart, type Turn } from './adapter.ts';
import { problemOf } from './problems.ts';
import { sseEvents } from './sse.ts';

export type Fetcher = (request: Request, init?: RequestInit) => Promise<Response>;
export type ReplyOptions = { signal?: AbortSignal; fetch?: Fetcher };
/** A follow-up: the reading it follows, the thread so far, and the visitor's new question. */
export type FollowUp = { reading: string; thread: readonly ThreadTurn[]; question: string };

/**
 * What a reply is asked with: the prompt as the one user turn (spec §4), and for a follow-up the reading, the thread
 * so far and the new question after it (spec §7).
 */
export function conversation(prompt: string, follow?: FollowUp): Turn[] {
  if (!follow) return [{ role: 'user', content: prompt }];
  return [
    { role: 'user', content: prompt },
    { role: 'assistant', content: follow.reading },
    ...follow.thread.map(
      (turn): Turn => ({ role: turn.role === 'visitor' ? 'user' : 'assistant', content: turn.text }),
    ),
    { role: 'user', content: follow.question },
  ];
}

async function errorBody(response: Response): Promise<unknown> {
  try {
    return parsed(await response.text());
  } catch {
    // A body that can't be read leaves the status to say what went wrong.
    return null;
  }
}

/**
 * Asks the provider for a reply and streams its parts as they arrive (spec §7). A fetch that fails before an answer
 * is the provider out of reach, as the browser reports a blocked connection; a refusal is read from its status and
 * body; a stream that breaks partway keeps its words and ends as dropped; the visitor's Stop, through `signal`, ends
 * it as stopped.
 */
export async function* streamReply(
  adapter: Adapter,
  endpoint: Endpoint,
  model: Model,
  turns: readonly Turn[],
  options: ReplyOptions = {},
): AsyncGenerator<ReplyPart> {
  const { signal } = options;
  const fetcher = options.fetch ?? ((request: Request, init?: RequestInit) => fetch(request, init));
  const request = adapter.replyRequest(endpoint, model, turns);
  let response: Response;
  try {
    response = await fetcher(request, signal ? { signal } : {});
  } catch {
    yield signal?.aborted
      ? { kind: 'end', reason: 'stopped' }
      : { kind: 'problem', problem: { kind: 'unreachable', said: null } };
    return;
  }
  if (!response.ok) {
    const body = await errorBody(response);
    yield signal?.aborted
      ? { kind: 'end', reason: 'stopped' }
      : { kind: 'problem', problem: problemOf(response.status, body) };
    return;
  }
  if (!response.body) {
    yield { kind: 'end', reason: 'dropped' };
    return;
  }
  try {
    for await (const part of adapter.replyParts(sseEvents(response.body))) yield part;
  } catch {
    yield { kind: 'end', reason: signal?.aborted ? 'stopped' : 'dropped' };
  }
}
