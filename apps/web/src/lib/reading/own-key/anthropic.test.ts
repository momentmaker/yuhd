import { describe, expect, it } from 'vitest';
import type { ReplyPart } from './adapter.ts';
import { ANTHROPIC_VERSION, anthropic, MAX_TOKENS } from './anthropic.ts';
import type { SseEvent } from './sse.ts';

const endpoint = { base: 'https://api.anthropic.com/v1', key: 'sk-ant-test' };
const opus = { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', maxOutput: 128_000 };

async function* streamed(events: readonly [string, unknown][]): AsyncGenerator<SseEvent> {
  for (const [event, data] of events) yield { event, data: JSON.stringify(data) };
}

async function partsOf(events: readonly [string, unknown][]): Promise<ReplyPart[]> {
  const parts: ReplyPart[] = [];
  for await (const part of anthropic.replyParts(streamed(events))) parts.push(part);
  return parts;
}

const delta = (text: string): [string, unknown] => [
  'content_block_delta',
  { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
];
const stop = (reason: string): [string, unknown][] => [
  ['message_delta', { type: 'message_delta', delta: { stop_reason: reason }, usage: { output_tokens: 9 } }],
  ['message_stop', { type: 'message_stop' }],
];

describe('the Anthropic adapter', () => {
  it('asks for a streamed reply to the turns as they are, with no system prompt (spec §4)', async () => {
    const request = anthropic.replyRequest(endpoint, opus, [{ role: 'user', content: 'the prompt' }]);
    expect([request.method, request.url, await request.json()]).toEqual([
      'POST',
      'https://api.anthropic.com/v1/messages',
      {
        model: 'claude-opus-5-5',
        max_tokens: MAX_TOKENS,
        stream: true,
        messages: [{ role: 'user', content: 'the prompt' }],
      },
    ]);
  });

  it('carries the key, the API version and the header that allows a call from a browser', () => {
    const { headers } = anthropic.replyRequest(endpoint, opus, [{ role: 'user', content: 'p' }]);
    expect([
      headers.get('x-api-key'),
      headers.get('anthropic-version'),
      headers.get('anthropic-dangerous-direct-browser-access'),
      headers.get('content-type'),
    ]).toEqual(['sk-ant-test', ANTHROPIC_VERSION, 'true', 'application/json']);
  });

  it('asks a free reading from the Worker with its effort, refusal fallbacks and caching, and no browser header', async () => {
    // #given the free path's settings (free-reading spec §5)
    const settings = { maxTokens: 16_000, effort: 'high', fallbacks: true, cache: true, fromServer: true };
    const request = anthropic.replyRequest(endpoint, opus, [{ role: 'user', content: 'p' }], settings);
    // #then the body carries them, and the headers the fallbacks' beta but not the browser's header
    expect([
      await request.json(),
      request.headers.get('anthropic-beta'),
      request.headers.has('anthropic-dangerous-direct-browser-access'),
    ]).toEqual([
      {
        model: 'claude-opus-5-5',
        max_tokens: 16_000,
        stream: true,
        output_config: { effort: 'high' },
        fallbacks: 'default',
        cache_control: { type: 'ephemeral' },
        messages: [{ role: 'user', content: 'p' }],
      },
      'server-side-fallback-2026-07-01',
      false,
    ]);
  });

  it('asks a model that writes less than the usual room for only what it can write', async () => {
    const small = { id: 'claude-small', name: 'Small', maxOutput: 4096 };
    const body = await anthropic.replyRequest(endpoint, small, [{ role: 'user', content: 'p' }]).json();
    expect(body.max_tokens).toBe(4096);
  });

  it("reads the reply's words and its end, leaving out thinking and pings", async () => {
    const parts = await partsOf([
      ['message_start', { type: 'message_start', message: { id: 'msg_1' } }],
      ['content_block_start', { type: 'content_block_start', index: 0, content_block: { type: 'thinking' } }],
      [
        'content_block_delta',
        { type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'hm' } },
      ],
      ['ping', { type: 'ping' }],
      delta('The Moon '),
      delta('⟦jy:moon:sign:cancer⟧'),
      ...stop('end_turn'),
    ]);
    expect(parts).toEqual([
      { kind: 'text', text: 'The Moon ' },
      { kind: 'text', text: '⟦jy:moon:sign:cancer⟧' },
      { kind: 'end', reason: 'done' },
    ]);
  });

  it('tells a reply cut short by its length, and one the model refused, from one that is done', async () => {
    const reasons = ['max_tokens', 'model_context_window_exceeded', 'refusal', 'stop_sequence'];
    const ends = await Promise.all(reasons.map((reason) => partsOf(stop(reason))));
    expect(ends).toEqual([
      [{ kind: 'end', reason: 'cut-short' }],
      [{ kind: 'end', reason: 'cut-short' }],
      [{ kind: 'end', reason: 'refused' }],
      [{ kind: 'end', reason: 'done' }],
    ]);
  });

  it('reads an error inside the stream as its problem, and reads no further', async () => {
    const parts = await partsOf([
      delta('Half'),
      ['error', { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } }],
      delta('never read'),
    ]);
    expect(parts).toEqual([
      { kind: 'text', text: 'Half' },
      { kind: 'problem', problem: { kind: 'unavailable', said: 'Overloaded' } },
    ]);
  });

  it('says a stream that closed before its message_stop was dropped', async () => {
    expect(await partsOf([delta('Half a reading')])).toEqual([
      { kind: 'text', text: 'Half a reading' },
      { kind: 'end', reason: 'dropped' },
    ]);
  });

  it('asks for every model this key can use, with the same headers', () => {
    const request = anthropic.modelsRequest(endpoint);
    expect([request.method, request.url, request.headers.get('x-api-key')]).toEqual([
      'GET',
      'https://api.anthropic.com/v1/models?limit=1000',
      'sk-ant-test',
    ]);
  });

  it('reads the models with their names and how much each may write', () => {
    const body = {
      data: [
        { type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', max_tokens: 128000 },
        { type: 'model', id: 'claude-haiku-4-5', display_name: 'Claude Haiku 4.5' },
        { type: 'model', display_name: 'no id' },
      ],
      has_more: false,
    };
    expect(anthropic.models(body)).toEqual([
      { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', maxOutput: 128000 },
      { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5' },
    ]);
  });

  it('reads no models from a body that is not a list of them', () => {
    expect([anthropic.models(null), anthropic.models({ data: 'x' })]).toEqual([[], []]);
  });
});
