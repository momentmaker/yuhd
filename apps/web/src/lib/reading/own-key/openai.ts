import { type Adapter, type Endpoint, isRecord, type Model, parsed, type ReplyPart } from './adapter.ts';
import { problemOf } from './problems.ts';
import type { SseEvent } from './sse.ts';

function headers(endpoint: Endpoint, more: Record<string, string> = {}): Headers {
  const headers = new Headers(more);
  if (endpoint.key) headers.set('authorization', `Bearer ${endpoint.key}`);
  return headers;
}

/** Finish reasons that aren't a reply written to its end; DeepSeek's two cut a reply off on its side. */
const ENDS: Readonly<Record<string, 'done' | 'cut-short' | 'refused' | 'dropped'>> = {
  length: 'cut-short',
  content_filter: 'refused',
  insufficient_system_resource: 'dropped',
  aborted: 'dropped',
  error: 'dropped',
};

/** A delta's words: a string, or Mistral's list of parts, whose text parts are the reply and the rest its thinking. */
function wordsOf(content: unknown): string | null {
  if (typeof content === 'string') return content === '' ? null : content;
  if (!Array.isArray(content)) return null;
  const text = content
    .map((part: unknown) =>
      isRecord(part) && part['type'] === 'text' && typeof part['text'] === 'string' ? part['text'] : '',
    )
    .join('');
  return text === '' ? null : text;
}

/** The first choice's words and finish reason in a chunk, or its error. */
function readChunk(body: unknown): { text: string | null; finish: string | null; error: unknown } {
  if (!isRecord(body)) return { text: null, finish: null, error: null };
  if (body['error'] != null) return { text: null, finish: null, error: body };
  const choice = Array.isArray(body['choices']) ? body['choices'][0] : undefined;
  if (!isRecord(choice)) return { text: null, finish: null, error: null };
  const delta = isRecord(choice['delta']) ? choice['delta'] : {};
  return {
    text: wordsOf(delta['content']),
    finish: typeof choice['finish_reason'] === 'string' ? choice['finish_reason'] : null,
    error: null,
  };
}

async function* replyParts(events: AsyncIterable<SseEvent>): AsyncGenerator<ReplyPart> {
  let finish: string | null = null;
  for await (const { data } of events) {
    if (data.trim() === '[DONE]') break;
    const chunk = readChunk(parsed(data));
    if (chunk.error) {
      yield { kind: 'problem', problem: problemOf(null, chunk.error) };
      return;
    }
    if (chunk.text !== null) yield { kind: 'text', text: chunk.text };
    finish = chunk.finish ?? finish;
  }
  yield { kind: 'end', reason: finish === null ? 'dropped' : (ENDS[finish] ?? 'done') };
}

/**
 * Models that write no chat text, by a part of their name, for lists that don't say (OpenAI's, Groq's, Gemini's, the
 * local servers'): embeddings, speech, images, video, moderation, legacy completion and agent models.
 */
const NOT_CHAT =
  /(?:^|[-/_.:])(?:embed\w*|whisper|tts|dall-e|image|imagine|moderation|transcribe|realtime|speech|rerank|babbage|davinci|sora|veo|aqa|bge|minilm|computer-use|native-audio)/i;

/**
 * Whether a listed model writes text a chat completion can use: Mistral marks it in `capabilities`, DeepSeek and
 * OpenRouter in their output modalities, which decide whatever the name holds; for the rest its name tells.
 */
function writesText(entry: Record<string, unknown>, id: string): boolean {
  const capabilities = entry['capabilities'];
  if (isRecord(capabilities) && capabilities['completion_chat'] === false) return false;
  const architecture = isRecord(entry['architecture']) ? entry['architecture'] : {};
  const outputs = entry['output_modalities'] ?? architecture['output_modalities'];
  if (Array.isArray(outputs)) return outputs.includes('text');
  return !NOT_CHAT.test(id);
}

function models(body: unknown): Model[] {
  const data = isRecord(body) && Array.isArray(body['data']) ? body['data'] : [];
  return data.flatMap((entry: unknown): Model[] => {
    if (!isRecord(entry) || typeof entry['id'] !== 'string' || !writesText(entry, entry['id'])) return [];
    return [{ id: entry['id'], name: typeof entry['name'] === 'string' ? entry['name'] : entry['id'] }];
  });
}

/**
 * The OpenAI-compatible chat completions API that every preset but Anthropic speaks (spec §7): the turns as messages,
 * the reply streamed as server-sent events, ended by `[DONE]`.
 */
export const openai: Adapter = {
  replyRequest: (endpoint, model, turns, settings) =>
    new Request(`${endpoint.base}/chat/completions`, {
      method: 'POST',
      headers: headers(endpoint, { 'content-type': 'application/json' }),
      body: JSON.stringify({
        model: model.id,
        stream: true,
        // A free reading's cap (free-reading spec §5); a visitor's own-key request sends none.
        ...(settings?.maxTokens ? { max_completion_tokens: settings.maxTokens } : {}),
        messages: turns,
      }),
    }),
  replyParts,
  modelsRequest: (endpoint) => new Request(`${endpoint.base}/models`, { headers: headers(endpoint) }),
  models,
};
