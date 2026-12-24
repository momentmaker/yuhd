import { isRecord, parsed, type Turn } from '../../src/lib/reading/own-key/adapter.ts';
import { anthropic, MAX_TOKENS } from '../../src/lib/reading/own-key/anthropic.ts';
import { openai } from '../../src/lib/reading/own-key/openai.ts';
import { type SseEvent, sseEvents } from '../../src/lib/reading/own-key/sse.ts';
import type { FreeConfig, FreeSecrets, Provider } from './config.ts';

/**
 * A free reading's request for a reply (spec §5): the own-key adapters' own, given the server's key and the free
 * path's settings, so the book reads the answer with the code that reads an own-key one.
 */
/** A follow-up's answer is shorter than a reading: a smaller cap keeps a follow-up from being made a second reading. */
export const FOLLOW_UP_TOKENS = 8_000;

export function freeRequest(
  provider: Provider,
  model: string,
  turns: readonly Turn[],
  config: FreeConfig,
  secrets: FreeSecrets,
  options: { followUp?: boolean } = {},
): Request {
  const asked = { id: model, name: model };
  const maxTokens = options.followUp ? FOLLOW_UP_TOKENS : MAX_TOKENS;
  if (provider === 'anthropic') {
    const endpoint = { base: config.anthropic.base, key: secrets.ANTHROPIC_API_KEY };
    return anthropic.replyRequest(endpoint, asked, turns, {
      maxTokens,
      effort: config.anthropic.effort,
      fallbacks: true,
      cache: true,
      fromServer: true,
    });
  }
  const endpoint = { base: config.openai.base, key: secrets.OPENAI_API_KEY };
  return openai.replyRequest(endpoint, asked, turns, { maxTokens, fromServer: true });
}

/**
 * Whether a provider's refusal of a request rests that provider for an hour (spec §5) or is a failure the reading may
 * try again. It rests at its spend cap, and when it refuses the server's key (401) or doesn't know the model (404),
 * which no retry mends. A 403 doesn't rest it: a provider refuses some regions, and the Worker asks from near the
 * visitor, so one visitor's 403 would rest the provider for everyone.
 */
export function failureOf(provider: Provider, status: number, body: unknown): 'rest' | 'failed' {
  if (status === 401 || status === 404) return 'rest';
  const error = isRecord(body) && isRecord(body['error']) ? body['error'] : {};
  if (provider === 'anthropic') {
    const details = isRecord(error['details']) ? error['details'] : {};
    const capped =
      status === 402 ||
      error['type'] === 'billing_error' ||
      (status === 429 && details['error_code'] === 'enforced_spend_limit_reached');
    return capped ? 'rest' : 'failed';
  }
  return status === 429 && (error['code'] === 'insufficient_quota' || error['type'] === 'insufficient_quota')
    ? 'rest'
    : 'failed';
}

/** Whether a stream event carries words of the reply, or says the reply failed. */
function eventSays(provider: Provider, { event, data }: SseEvent): 'text' | 'error' | null {
  const body = parsed(data);
  if (provider === 'anthropic') {
    if (event === 'error') return 'error';
    const delta = isRecord(body) && isRecord(body['delta']) ? body['delta'] : null;
    return event === 'content_block_delta' && delta?.['type'] === 'text_delta' && delta['text'] ? 'text' : null;
  }
  if (!isRecord(body)) return null;
  if (body['error']) return 'error';
  const choice = Array.isArray(body['choices']) && isRecord(body['choices'][0]) ? body['choices'][0] : null;
  const delta = choice && isRecord(choice['delta']) ? choice['delta'] : null;
  return typeof delta?.['content'] === 'string' && delta['content'] ? 'text' : null;
}

/**
 * Passes a provider's stream through unchanged, and says once whether its words began (the slot is spent) or it
 * failed or ended before any (spec §5): a refusal before any text is a failure. A visitor who goes before any words
 * (Stop, or a dropped connection) fails it too, and `stop` tells the provider to stop writing.
 */
export function readAlong(
  body: ReadableStream<Uint8Array>,
  provider: Provider,
  stop: () => void = () => {},
): { stream: ReadableStream<Uint8Array>; outcome: Promise<'started' | 'failed'> } {
  const [toVisitor, watched] = body.tee();
  let started = false;
  let visitorGone: () => void = () => {};
  const gone = new Promise<'failed'>((resolve) => {
    visitorGone = () => resolve('failed');
  });
  // The two copies of a stream let go of their source only together, so neither side waits on the other: the watch
  // stops reading without awaiting the parser's close, and the visitor's going doesn't await its copy's.
  const watching = (async (): Promise<'started' | 'failed'> => {
    const events = sseEvents(watched);
    try {
      for (;;) {
        const next = await events.next();
        if (next.done) return 'failed';
        const said = eventSays(provider, next.value);
        if (said) {
          started = said === 'text';
          events.return(undefined).catch(() => undefined);
          return started ? 'started' : 'failed';
        }
      }
    } catch {
      return 'failed';
    }
  })();
  const reader = toVisitor.getReader();
  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const chunk = await reader.read();
      if (chunk.done) controller.close();
      else controller.enqueue(chunk.value);
    },
    cancel(reason) {
      if (!started) {
        visitorGone();
        stop();
      }
      reader.cancel(reason).catch(() => undefined);
    },
  });
  return { stream, outcome: Promise.race([watching, gone]) };
}
