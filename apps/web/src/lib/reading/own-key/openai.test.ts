import { describe, expect, it } from 'vitest';
import type { ReplyPart } from './adapter.ts';
import { openai } from './openai.ts';
import type { SseEvent } from './sse.ts';

const endpoint = { base: 'https://openrouter.ai/api/v1', key: 'sk-or-test' };
const model = { id: 'openai/gpt-5.2', name: 'GPT-5.2' };

async function* streamed(data: readonly (string | object)[]): AsyncGenerator<SseEvent> {
  for (const entry of data) yield { event: 'message', data: typeof entry === 'string' ? entry : JSON.stringify(entry) };
}

async function partsOf(data: readonly (string | object)[]): Promise<ReplyPart[]> {
  const parts: ReplyPart[] = [];
  for await (const part of openai.replyParts(streamed(data))) parts.push(part);
  return parts;
}

const chunk = (content: string | null, finish: string | null = null): object => ({
  choices: [{ index: 0, delta: content === null ? {} : { content }, finish_reason: finish }],
});

describe('the OpenAI-compatible adapter', () => {
  it('asks for a streamed chat completion of the turns as they are, with the key as a bearer token', async () => {
    const request = openai.replyRequest(endpoint, model, [{ role: 'user', content: 'the prompt' }]);
    expect([request.method, request.url, request.headers.get('authorization'), await request.json()]).toEqual([
      'POST',
      'https://openrouter.ai/api/v1/chat/completions',
      'Bearer sk-or-test',
      { model: 'openai/gpt-5.2', stream: true, messages: [{ role: 'user', content: 'the prompt' }] },
    ]);
  });

  it('caps a free reading’s answer, which a visitor’s own-key request leaves uncapped', async () => {
    const request = openai.replyRequest(endpoint, model, [{ role: 'user', content: 'p' }], { maxTokens: 16_000 });
    expect(await request.json()).toEqual({
      model: 'openai/gpt-5.2',
      stream: true,
      max_completion_tokens: 16_000,
      messages: [{ role: 'user', content: 'p' }],
    });
  });

  it('sends no key to a local server that takes none', () => {
    const local = { base: 'http://localhost:11434/v1', key: '' };
    const request = openai.replyRequest(local, { id: 'llama3.3', name: 'llama3.3' }, [{ role: 'user', content: 'p' }]);
    expect(request.headers.has('authorization')).toBe(false);
  });

  it("reads the reply's words and its end, leaving out reasoning, a role-only first chunk and usage", async () => {
    const parts = await partsOf([
      { choices: [{ index: 0, delta: { role: 'assistant' }, finish_reason: null }] },
      { choices: [{ index: 0, delta: { reasoning: 'thinking…' }, finish_reason: null }] },
      chunk('The Moon '),
      chunk('⟦jy:moon:sign:cancer⟧'),
      chunk(null, 'stop'),
      { choices: [], usage: { prompt_tokens: 5, completion_tokens: 2 } },
      '[DONE]',
    ]);
    expect(parts).toEqual([
      { kind: 'text', text: 'The Moon ' },
      { kind: 'text', text: '⟦jy:moon:sign:cancer⟧' },
      { kind: 'end', reason: 'done' },
    ]);
  });

  it("reads Mistral's words as its list of parts, leaving its thinking out", async () => {
    const parts = await partsOf([
      { choices: [{ index: 0, delta: { content: [{ type: 'thinking', thinking: [{ type: 'text', text: 'hm' }] }] } }] },
      { choices: [{ index: 0, delta: { content: [{ type: 'text', text: 'The Moon' }] }, finish_reason: 'stop' }] },
      '[DONE]',
    ]);
    expect(parts).toEqual([
      { kind: 'text', text: 'The Moon' },
      { kind: 'end', reason: 'done' },
    ]);
  });

  it('says a reply DeepSeek cut off on its side was dropped', async () => {
    expect(await partsOf([chunk('Half', 'insufficient_system_resource'), '[DONE]'])).toEqual([
      { kind: 'text', text: 'Half' },
      { kind: 'end', reason: 'dropped' },
    ]);
  });

  it('tells a reply cut short by its length, and one a filter stopped, from one that is done', async () => {
    const ends = await Promise.all(
      ['length', 'content_filter', 'stop'].map((reason) => partsOf([chunk(null, reason), '[DONE]'])),
    );
    expect(ends).toEqual([
      [{ kind: 'end', reason: 'cut-short' }],
      [{ kind: 'end', reason: 'refused' }],
      [{ kind: 'end', reason: 'done' }],
    ]);
  });

  it('takes a finish reason as the end when a provider closes the stream with no [DONE]', async () => {
    expect(await partsOf([chunk('All of it', 'stop')])).toEqual([
      { kind: 'text', text: 'All of it' },
      { kind: 'end', reason: 'done' },
    ]);
  });

  it('says a stream that closed with neither a finish reason nor [DONE] was dropped', async () => {
    expect(await partsOf([chunk('Half a reading')])).toEqual([
      { kind: 'text', text: 'Half a reading' },
      { kind: 'end', reason: 'dropped' },
    ]);
  });

  it('reads an error inside the stream, as OpenRouter sends one, by the status its code names', async () => {
    const parts = await partsOf([
      chunk('Half'),
      { error: { code: 429, message: 'Provider is rate limited' } },
      chunk('never'),
    ]);
    expect(parts).toEqual([
      { kind: 'text', text: 'Half' },
      { kind: 'problem', problem: { kind: 'limit', said: 'Provider is rate limited' } },
    ]);
  });

  it('reads a chunk that names no error, "error": null, as words', async () => {
    expect(
      await partsOf([
        { error: null, choices: [{ index: 0, delta: { content: 'Still here' }, finish_reason: 'stop' }] },
      ]),
    ).toEqual([
      { kind: 'text', text: 'Still here' },
      { kind: 'end', reason: 'done' },
    ]);
  });

  it('asks for the models this key can use', () => {
    const request = openai.modelsRequest(endpoint);
    expect([request.method, request.url, request.headers.get('authorization')]).toEqual([
      'GET',
      'https://openrouter.ai/api/v1/models',
      'Bearer sk-or-test',
    ]);
  });

  it('reads the models with their names when the list gives them', () => {
    const body = {
      data: [
        { id: 'openai/gpt-5.2', name: 'OpenAI: GPT-5.2' },
        { id: 'llama3.3:latest', object: 'model' },
        { name: 'no id' },
      ],
    };
    expect(openai.models(body)).toEqual([
      { id: 'openai/gpt-5.2', name: 'OpenAI: GPT-5.2' },
      { id: 'llama3.3:latest', name: 'llama3.3:latest' },
    ]);
  });

  it("leaves out models a list marks as writing no text, as Mistral's, DeepSeek's and OpenRouter's lists do", () => {
    const body = {
      data: [
        { id: 'mistral-large-latest', capabilities: { completion_chat: true } },
        { id: 'mistral-ocr-latest', capabilities: { completion_chat: false } },
        { id: 'deepseek-flash', output_modalities: ['text'] },
        { id: 'openrouter/painter', architecture: { output_modalities: ['image'] } },
      ],
    };
    expect(openai.models(body).map((m) => m.id)).toEqual(['mistral-large-latest', 'deepseek-flash']);
  });

  it('leaves out legacy completion, video, embedding and agent models a list gives by name only', () => {
    const ids = [
      'babbage-002',
      'davinci-002',
      'sora-2',
      'computer-use-preview',
      'models/aqa',
      'models/veo-3.0',
      'bge-m3',
      'all-minilm',
      'grok-imagine-video',
      'gemini-2.5-flash-native-audio',
    ];
    expect(openai.models({ data: [...ids, 'llama3.3:70b'].map((id) => ({ id })) }).map((m) => m.id)).toEqual([
      'llama3.3:70b',
    ]);
  });

  it("keeps a model the list says writes text, whatever its name holds, as mattshumer's 'tts' does", () => {
    const body = { data: [{ id: 'mattshumer/reflection-70b', architecture: { output_modalities: ['text'] } }] };
    expect(openai.models(body).map((m) => m.id)).toEqual(['mattshumer/reflection-70b']);
  });

  it('leaves out models that write no text: embeddings, speech, images and moderation', () => {
    const ids = [
      'gpt-5.2',
      'text-embedding-3-large',
      'whisper-1',
      'tts-1',
      'dall-e-3',
      'gpt-image-1',
      'omni-moderation-latest',
    ];
    expect(openai.models({ data: ids.map((id) => ({ id })) }).map((m) => m.id)).toEqual(['gpt-5.2']);
  });
});
