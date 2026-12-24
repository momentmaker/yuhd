import {
  type Adapter,
  type Endpoint,
  isRecord,
  type Model,
  parsed,
  type ReplyPart,
  type ReplySettings,
  type Turn,
} from './adapter.ts';
import { problemOf } from './problems.ts';
import type { SseEvent } from './sse.ts';

export const ANTHROPIC_VERSION = '2026-10-21';
/** Room for a reading of about 1,800 words with its tags, and the model's thinking: what the evals ran with. */
export const MAX_TOKENS = 16_000;

/** Refusal fallbacks are a beta (free-reading spec §5): `fallbacks: "default"` needs this header. */
export const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

function headers(endpoint: Endpoint, more: Record<string, string> = {}, fromServer = false): Headers {
  const headers = new Headers({ ...more, 'x-api-key': endpoint.key, 'anthropic-version': ANTHROPIC_VERSION });
  // Anthropic answers a browser's call only when it carries this header (spec §7); the Worker's needs none.
  if (!fromServer) headers.set('anthropic-dangerous-direct-browser-access', 'true');
  return headers;
}

function replyBody(model: Model, turns: readonly Turn[], settings: ReplySettings): string {
  return JSON.stringify({
    model: model.id,
    max_tokens: Math.min(settings.maxTokens ?? MAX_TOKENS, model.maxOutput ?? MAX_TOKENS),
    stream: true,
    ...(settings.effort ? { output_config: { effort: settings.effort } } : {}),
    ...(settings.fallbacks ? { fallbacks: 'default' } : {}),
    ...(settings.cache ? { cache_control: { type: 'ephemeral' } } : {}),
    messages: turns,
  });
}

const ENDS: Readonly<Record<string, 'done' | 'cut-short' | 'refused'>> = {
  max_tokens: 'cut-short',
  model_context_window_exceeded: 'cut-short',
  refusal: 'refused',
};

async function* replyParts(events: AsyncIterable<SseEvent>): AsyncGenerator<ReplyPart> {
  let reason: 'done' | 'cut-short' | 'refused' = 'done';
  for await (const { event, data } of events) {
    const body = parsed(data);
    if (event === 'error') {
      yield { kind: 'problem', problem: problemOf(null, body) };
      return;
    }
    if (event === 'message_stop') {
      yield { kind: 'end', reason };
      return;
    }
    if (!isRecord(body) || !isRecord(body['delta'])) continue;
    const delta = body['delta'];
    if (event === 'content_block_delta' && delta['type'] === 'text_delta' && typeof delta['text'] === 'string') {
      yield { kind: 'text', text: delta['text'] };
    } else if (event === 'message_delta' && typeof delta['stop_reason'] === 'string') {
      reason = ENDS[delta['stop_reason']] ?? 'done';
    }
  }
  yield { kind: 'end', reason: 'dropped' };
}

function models(body: unknown): Model[] {
  const data = isRecord(body) && Array.isArray(body['data']) ? body['data'] : [];
  return data.flatMap((entry: unknown): Model[] => {
    if (!isRecord(entry) || typeof entry['id'] !== 'string') return [];
    const name = typeof entry['display_name'] === 'string' ? entry['display_name'] : entry['id'];
    const most = entry['max_tokens'];
    return [typeof most === 'number' ? { id: entry['id'], name, maxOutput: most } : { id: entry['id'], name }];
  });
}

/** Anthropic's Messages API (spec §7): the prompt as the one user turn, the reply streamed as server-sent events. */
export const anthropic: Adapter = {
  replyRequest: (endpoint, model, turns, settings = {}) =>
    new Request(`${endpoint.base}/messages`, {
      method: 'POST',
      headers: headers(
        endpoint,
        { 'content-type': 'application/json', ...(settings.fallbacks ? { 'anthropic-beta': FALLBACK_BETA } : {}) },
        settings.fromServer,
      ),
      body: replyBody(model, turns, settings),
    }),
  replyParts,
  modelsRequest: (endpoint) => new Request(`${endpoint.base}/models?limit=1000`, { headers: headers(endpoint) }),
  models,
};
