import type { Problem } from './problems.ts';
import type { SseEvent } from './sse.ts';

/** One turn of a conversation with the model: the prompt and the visitor's follow-ups are the user's turns. */
export type Turn = { role: 'user' | 'assistant'; content: string };
/** Where a reply is asked for: the provider's API base, the key (empty for a local server that takes none). */
export type Endpoint = { base: string; key: string };
/** A model as the provider lists it; `maxOutput` is the most it may write, when the provider says. */
export type Model = { id: string; name: string; maxOutput?: number };
/**
 * How a reply ended: `cut-short` is the model's own limit reached, `refused` the provider declining to go on,
 * `dropped` a stream that closed before it said it was done, and `stopped` the visitor's Stop.
 */
export type EndReason = 'done' | 'cut-short' | 'refused' | 'dropped' | 'stopped';
/** A reply's stream, read: words of the reply, how it ended, or what went wrong. */
export type ReplyPart =
  { kind: 'text'; text: string } | { kind: 'end'; reason: EndReason } | { kind: 'problem'; problem: Problem };

/** One provider API's shape: how to ask it for a streamed reply and for its models, and how to read its answers. */
export type Adapter = {
  replyRequest(endpoint: Endpoint, model: Model, turns: readonly Turn[]): Request;
  replyParts(events: AsyncIterable<SseEvent>): AsyncGenerator<ReplyPart>;
  modelsRequest(endpoint: Endpoint): Request;
  models(body: unknown): Model[];
};

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** An event's data as JSON, or null when it isn't. */
export function parsed(data: string): unknown {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}
