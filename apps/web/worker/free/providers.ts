import { isRecord, parsed, type Turn } from '../../src/lib/reading/own-key/adapter.ts';
import { anthropic, MAX_TOKENS } from '../../src/lib/reading/own-key/anthropic.ts';
import { openai } from '../../src/lib/reading/own-key/openai.ts';
import { type SseEvent, sseEvents } from '../../src/lib/reading/own-key/sse.ts';
import type { FreeConfig, FreeSecrets, Provider } from './config.ts';

/**
 * A free reading's request for a reply (spec §5): the own-key adapters' own, given the server's key and the free
 * path's settings, so the book reads the answer with the code that reads an own-key one.
 */
export function freeRequest(
  provider: Provider,
  model: string,
  turns: readonly Turn[],
  config: FreeConfig,
  secrets: FreeSecrets,
): Request {
  const asked = { id: model, name: model };
  if (provider === 'anthropic') {
    const endpoint = { base: config.anthropic.base, key: secrets.ANTHROPIC_API_KEY };
    return anthropic.replyRequest(endpoint, asked, turns, {
      maxTokens: MAX_TOKENS,
      effort: config.anthropic.effort,
      fallbacks: true,
      cache: true,
      fromServer: true,
    });
  }
  const endpoint = { base: config.openai.base, key: secrets.OPENAI_API_KEY };
  return openai.replyRequest(endpoint, asked, turns, { maxTokens: MAX_TOKENS, fromServer: true });
}

/**
 * Whether a provider's refusal of a request is its spend cap (spec §5), which rests that provider for an hour, or
 * another failure, which the reading may try again.
 */
export function failureOf(provider: Provider, status: number, body: unknown): 'cap' | 'failed' {
  const error = isRecord(body) && isRecord(body['error']) ? body['error'] : {};
  if (provider === 'anthropic') {
    const details = isRecord(error['details']) ? error['details'] : {};
    const capped =
      status === 402 ||
      error['type'] === 'billing_error' ||
      (status === 429 && details['error_code'] === 'enforced_spend_limit_reached');
    return capped ? 'cap' : 'failed';
  }
  return status === 429 && (error['code'] === 'insufficient_quota' || error['type'] === 'insufficient_quota')
    ? 'cap'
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
 * failed or ended before any (spec §5): a refusal before any text is a failure.
 */
export function readAlong(
  body: ReadableStream<Uint8Array>,
  provider: Provider,
): { stream: ReadableStream<Uint8Array>; outcome: Promise<'started' | 'failed'> } {
  const [stream, watched] = body.tee();
  const outcome = (async (): Promise<'started' | 'failed'> => {
    try {
      for await (const event of sseEvents(watched)) {
        const said = eventSays(provider, event);
        if (said) return said === 'text' ? 'started' : 'failed';
      }
    } catch {
      return 'failed';
    }
    return 'failed';
  })();
  return { stream, outcome };
}
