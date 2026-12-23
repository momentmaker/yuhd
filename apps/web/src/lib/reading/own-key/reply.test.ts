import { describe, expect, it } from 'vitest';
import type { ReplyPart } from './adapter.ts';
import { anthropic } from './anthropic.ts';
import { openai } from './openai.ts';
import { conversation, streamReply } from './reply.ts';

const endpoint = { base: 'https://api.example.test/v1', key: 'k' };
const model = { id: 'm', name: 'M' };
const turns = [{ role: 'user', content: 'the prompt' }] as const;

/** A stream of these server-sent-event lines that, like a real fetch's body, errors when its signal aborts. */
function sseBody(lines: readonly string[], signal?: AbortSignal, holdOpen = false): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const line of lines) controller.enqueue(encoder.encode(`${line}\n\n`));
      if (!holdOpen) controller.close();
      signal?.addEventListener('abort', () => controller.error(new DOMException('aborted', 'AbortError')));
    },
  });
}

async function partsOf(stream: AsyncIterable<ReplyPart>): Promise<ReplyPart[]> {
  const parts: ReplyPart[] = [];
  for await (const part of stream) parts.push(part);
  return parts;
}

describe('streamReply', () => {
  it("streams a reply's words and its end, sending the adapter's request with the signal", async () => {
    // #given a provider that streams two chunks
    const sent: Request[] = [];
    const fetcher = async (request: Request): Promise<Response> => {
      sent.push(request);
      return new Response(
        sseBody([
          'data: {"choices":[{"delta":{"content":"Hi"}}]}',
          'data: {"choices":[{"delta":{"content":" there"},"finish_reason":"stop"}]}',
          'data: [DONE]',
        ]),
      );
    };
    // #when a reply is asked for
    const parts = await partsOf(streamReply(openai, endpoint, model, turns, { fetch: fetcher }));
    // #then its words arrive in order, then its end, from one POST to the chat endpoint
    expect([parts, sent.map((r) => `${r.method} ${r.url}`)]).toEqual([
      [
        { kind: 'text', text: 'Hi' },
        { kind: 'text', text: ' there' },
        { kind: 'end', reason: 'done' },
      ],
      ['POST https://api.example.test/v1/chat/completions'],
    ]);
  });

  it("reads a refused request's status and body as its problem", async () => {
    const fetcher = async (): Promise<Response> =>
      Response.json(
        { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
        { status: 401 },
      );
    expect(await partsOf(streamReply(anthropic, endpoint, model, turns, { fetch: fetcher }))).toEqual([
      { kind: 'problem', problem: { kind: 'key', said: 'invalid x-api-key' } },
    ]);
  });

  it('ends as stopped, with no problem shown, when Stop comes while a refusal is being read', async () => {
    // #given a provider whose refusal's body is still arriving, as a real fetch's body errors when its signal aborts
    const stop = new AbortController();
    const fetcher = async (_request: Request, init?: RequestInit): Promise<Response> =>
      new Response(sseBody([], init?.signal ?? undefined, true), { status: 400 });
    // #when the visitor presses Stop before the body has come
    const parts = streamReply(openai, endpoint, model, turns, { fetch: fetcher, signal: stop.signal });
    setTimeout(() => stop.abort(), 20);
    // #then the reply ends as stopped
    expect(await partsOf(parts)).toEqual([{ kind: 'end', reason: 'stopped' }]);
  });

  it('reads a refusal whose body is not JSON by its status alone', async () => {
    const fetcher = async (): Promise<Response> => new Response('<html>busy</html>', { status: 503 });
    expect(await partsOf(streamReply(openai, endpoint, model, turns, { fetch: fetcher }))).toEqual([
      { kind: 'problem', problem: { kind: 'unavailable', said: null } },
    ]);
  });

  it('says a provider the browser could not reach is out of reach, as a blocked or failed fetch is', async () => {
    const fetcher = async (): Promise<Response> => {
      throw new TypeError('Failed to fetch');
    };
    expect(await partsOf(streamReply(openai, endpoint, model, turns, { fetch: fetcher }))).toEqual([
      { kind: 'problem', problem: { kind: 'unreachable', said: null } },
    ]);
  });

  it('ends a reply the visitor stopped as stopped, keeping the words that came before it', async () => {
    // #given a provider that sends a word, then keeps the stream open
    const stop = new AbortController();
    const fetcher = async (_request: Request, init?: RequestInit): Promise<Response> =>
      new Response(sseBody(['data: {"choices":[{"delta":{"content":"Half"}}]}'], init?.signal ?? undefined, true));
    // #when the visitor presses Stop after the first word
    const parts: ReplyPart[] = [];
    for await (const part of streamReply(openai, endpoint, model, turns, { fetch: fetcher, signal: stop.signal })) {
      parts.push(part);
      if (part.kind === 'text') stop.abort();
    }
    // #then the word is kept and the reply ends as stopped
    expect(parts).toEqual([
      { kind: 'text', text: 'Half' },
      { kind: 'end', reason: 'stopped' },
    ]);
  });

  it("never calls a key the browser can't send out of reach: the request fails before anything is sent", async () => {
    let calls = 0;
    const fetcher = async (): Promise<Response> => {
      calls += 1;
      return new Response(sseBody(['data: [DONE]']));
    };
    const badKey = { base: endpoint.base, key: 'sk-“quoted”' };
    await expect(partsOf(streamReply(openai, badKey, model, turns, { fetch: fetcher }))).rejects.toThrow(TypeError);
    expect(calls).toBe(0);
  });

  it('ends as stopped when Stop comes before the provider answers', async () => {
    const stop = new AbortController();
    stop.abort();
    const fetcher = async (): Promise<Response> => {
      throw new DOMException('aborted', 'AbortError');
    };
    const options = { fetch: fetcher, signal: stop.signal };
    expect(await partsOf(streamReply(openai, endpoint, model, turns, options))).toEqual([
      { kind: 'end', reason: 'stopped' },
    ]);
  });

  it('says a stream that broke partway was dropped, keeping what came before', async () => {
    // #given a stream that errors after one word, as a lost connection does
    let pulls = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls += 1;
        if (pulls === 1)
          controller.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"Half"}}]}\n\n'));
        else controller.error(new TypeError('network error'));
      },
    });
    const fetcher = async (): Promise<Response> => new Response(body);
    expect(await partsOf(streamReply(openai, endpoint, model, turns, { fetch: fetcher }))).toEqual([
      { kind: 'text', text: 'Half' },
      { kind: 'end', reason: 'dropped' },
    ]);
  });
});

describe('conversation', () => {
  it('sends the prompt, the reading and the thread so far, then the new question (spec §7)', () => {
    const thread = [
      { role: 'visitor', text: 'What about Saturn?', at: '2026-12-22T10:00:00Z' },
      { role: 'reader', text: 'Saturn ⟦jy:saturn:sign:aquarius⟧ …', at: '2026-12-22T10:00:09Z' },
    ] as const;
    expect(conversation('the prompt', { reading: 'the reading', thread, question: 'And the Moon?' })).toEqual([
      { role: 'user', content: 'the prompt' },
      { role: 'assistant', content: 'the reading' },
      { role: 'user', content: 'What about Saturn?' },
      { role: 'assistant', content: 'Saturn ⟦jy:saturn:sign:aquarius⟧ …' },
      { role: 'user', content: 'And the Moon?' },
    ]);
  });

  it('is the prompt alone for the reading itself', () => {
    expect(conversation('the prompt')).toEqual([{ role: 'user', content: 'the prompt' }]);
  });
});
