import { describe, expect, it } from 'vitest';
import type { ReplyPart } from '../own-key/adapter.ts';
import { askCode, type FreePart, freeStatus, streamFree, verifyCode } from './api.ts';

const BASE = 'https://yuhd.test';
const CHART = { envelope: {}, timing: {} } as never;
type Seen = { url: string; method: string; body: unknown };

/** A stand-in server: what each request asked, and the answer `answer` gives. */
function server(answer: (request: Request) => Response | Promise<Response>) {
  const seen: Seen[] = [];
  const fetch = async (request: Request): Promise<Response> => {
    const body = request.method === 'POST' ? await request.clone().json() : null;
    seen.push({ url: request.url, method: request.method, body });
    return answer(request);
  };
  return { seen, options: { fetch, base: BASE } };
}

const event = (name: string, data: unknown): string => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const CLAUDE = [
  event('message_start', { type: 'message_start' }),
  event('content_block_delta', { type: 'content_block_delta', delta: { type: 'text_delta', text: 'The core.' } }),
  event('message_stop', { type: 'message_stop' }),
].join('');
const OPENAI = `data: ${JSON.stringify({ choices: [{ delta: { content: 'The core.' }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`;
const stream = (body: string, provider: string) =>
  new Response(body, { headers: { 'content-type': 'text/event-stream', 'x-yuhd-provider': provider } });

async function all(parts: AsyncGenerator<FreePart>): Promise<FreePart[]> {
  const out: FreePart[] = [];
  for await (const part of parts) out.push(part);
  return out;
}

describe('freeStatus (free-reading spec §3)', () => {
  it('reads how many are open, when the next opens, and whether they rest', async () => {
    const { options } = server(() =>
      Response.json({ available: true, open: 2, next: '2026-12-24T12:00:00.000Z', paused: false, siteKey: 'key' }),
    );
    expect(await freeStatus(options)).toEqual({
      open: 2,
      next: '2026-12-24T12:00:00.000Z',
      paused: false,
      siteKey: 'key',
    });
  });

  it('gives nothing while free readings are switched off, or the server can’t be reached or answers oddly', async () => {
    const off = server(() => Response.json({ available: false, open: 0, next: null, paused: false })).options;
    const down = { base: BASE, fetch: () => Promise.reject(new TypeError('offline')) };
    const odd = server(() => new Response('<html>', { status: 500 })).options;
    expect([await freeStatus(off), await freeStatus(down), await freeStatus(odd)]).toEqual([null, null, null]);
  });
});

describe('askCode and verifyCode', () => {
  it('asks for a code with the email and Turnstile’s answer, and reads how long the slot is held', async () => {
    const { seen, options } = server(() => Response.json({ heldUntil: '2026-12-24T10:40:00.000Z' }));
    const answer = await askCode('ana@example.com', 'turnstile-token', options);
    expect([answer, seen[0]]).toEqual([
      { ok: true, value: { heldUntil: '2026-12-24T10:40:00.000Z' } },
      {
        url: 'https://yuhd.test/api/free/code',
        method: 'POST',
        body: { email: 'ana@example.com', turnstile: 'turnstile-token' },
      },
    ]);
  });

  it('names the address it asked for before, when the visitor corrects it, so its hold can go (a deferred minor)', async () => {
    const { seen, options } = server(() => Response.json({ heldUntil: '2026-12-24T10:40:00.000Z' }));
    await askCode('ana@example.com', 't', { ...options, replaces: 'anna@example.com' });
    expect(seen[0]?.body).toEqual({ email: 'ana@example.com', turnstile: 't', replaces: 'anna@example.com' });
  });

  it('reads a refusal’s kind and what it carries', async () => {
    const { options } = server(() =>
      Response.json({ kind: 'none-open', next: '2026-12-24T12:00:00.000Z' }, { status: 409 }),
    );
    expect(await askCode('ana@example.com', 't', options)).toEqual({
      ok: false,
      refusal: { kind: 'none-open', next: '2026-12-24T12:00:00.000Z' },
    });
  });

  it('says unreachable when the server can’t be reached, and unavailable for an answer that isn’t the API’s', async () => {
    const down = { base: BASE, fetch: () => Promise.reject(new TypeError('offline')) };
    const odd = server(() => new Response('<html>busy</html>', { status: 502 })).options;
    expect([await askCode('a@b.co', 't', down), await askCode('a@b.co', 't', odd)]).toEqual([
      { ok: false, refusal: { kind: 'unreachable' } },
      { ok: false, refusal: { kind: 'unavailable' } },
    ]);
  });

  it('verifies a code into the reading’s token, provider, model and when it closes', async () => {
    const token = {
      token: 't.sig',
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      expires: '2026-12-31T10:30:00.000Z',
      questions: 3,
    };
    const { seen, options } = server(() => Response.json(token));
    expect([await verifyCode('ana@example.com', '123456', options), seen[0]?.body]).toEqual([
      { ok: true, value: token },
      { email: 'ana@example.com', code: '123456' },
    ]);
  });

  it('reads a wrong code’s tries left', async () => {
    const { options } = server(() => Response.json({ kind: 'wrong-code', triesLeft: 3 }, { status: 401 }));
    expect(await verifyCode('ana@example.com', '000000', options)).toEqual({
      ok: false,
      refusal: { kind: 'wrong-code', triesLeft: 3 },
    });
  });
});

describe('streamFree (spec §5: the provider’s stream, unchanged)', () => {
  it('reads Claude’s stream as an own-key reading’s is read, with the chart and token it was asked with', async () => {
    const { seen, options } = server(() => stream(CLAUDE, 'anthropic'));
    const parts = await all(streamFree('reading', { token: 't.sig', chart: CHART }, options));
    expect([parts, seen[0]?.url, seen[0]?.body]).toEqual([
      [
        { kind: 'text', text: 'The core.' },
        { kind: 'end', reason: 'done' },
      ] satisfies ReplyPart[],
      'https://yuhd.test/api/free/reading',
      { token: 't.sig', chart: CHART },
    ]);
  });

  it('reads OpenAI’s stream when the Worker names OpenAI as its writer', async () => {
    const { options } = server(() => stream(OPENAI, 'openai'));
    expect(await all(streamFree('reading', { token: 't', chart: CHART }, options))).toEqual([
      { kind: 'text', text: 'The core.' },
      { kind: 'end', reason: 'done' },
    ]);
  });

  it('gives the Worker’s refusal before any words as a refusal', async () => {
    const { options } = server(() => Response.json({ kind: 'failed' }, { status: 502 }));
    expect(await all(streamFree('reading', { token: 't', chart: CHART }, options))).toEqual([
      { kind: 'refusal', refusal: { kind: 'failed' } },
    ]);
  });

  it('asks a follow-up with the reading, the thread and the question', async () => {
    const { seen, options } = server(() => stream(CLAUDE, 'anthropic'));
    const ask = { token: 't', chart: CHART, reading: 'The core.', thread: [], question: 'And then?' };
    await all(streamFree('follow-up', ask, options));
    expect([seen[0]?.url, seen[0]?.body]).toEqual(['https://yuhd.test/api/free/follow-up', ask]);
  });

  it('ends as stopped when the visitor’s Stop calls it off, and as a problem when the server can’t be reached', async () => {
    const stop = new AbortController();
    stop.abort();
    const refuse = { base: BASE, fetch: () => Promise.reject(new DOMException('aborted', 'AbortError')) };
    const down = { base: BASE, fetch: () => Promise.reject(new TypeError('offline')) };
    expect([
      await all(streamFree('reading', { token: 't', chart: CHART }, { ...refuse, signal: stop.signal })),
      await all(streamFree('reading', { token: 't', chart: CHART }, down)),
    ]).toEqual([
      [{ kind: 'end', reason: 'stopped' }],
      [{ kind: 'problem', problem: { kind: 'unreachable', said: null } }],
    ]);
  });
});
