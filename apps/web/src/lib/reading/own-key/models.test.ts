import { describe, expect, it } from 'vitest';
import { adapterFor, endpointFor, inOrder, listModels } from './models.ts';
import { presetById } from './presets.ts';

const model = (id: string, name = id) => ({ id, name });

describe('inOrder', () => {
  it('puts the recommended models first, in their order, then the rest by name', () => {
    const listed = [
      model('b-model', 'Beta'),
      model('z-model', 'Zeta'),
      model('rec-2'),
      model('a-model', 'Alpha'),
      model('rec-1'),
    ];
    expect(inOrder(listed, ['rec-1', 'rec-2']).map((m) => m.id)).toEqual([
      'rec-1',
      'rec-2',
      'a-model',
      'b-model',
      'z-model',
    ]);
  });

  it("finds a recommended model that the provider lists under a models/ path, as Gemini's list may", () => {
    expect(inOrder([model('models/gemma'), model('models/gemini-helium')], ['gemini-helium'])[0]?.id).toBe(
      'models/gemini-helium',
    );
  });

  it('skips a recommended model the provider no longer lists', () => {
    expect(inOrder([model('only')], ['gone']).map((m) => m.id)).toEqual(['only']);
  });
});

describe('adapterFor and endpointFor', () => {
  it("speak each preset's API at its base, with the visitor's key", () => {
    const anthropic = presetById('anthropic');
    const groq = presetById('groq');
    if (!anthropic || !groq) throw new Error('the presets lost Anthropic or Groq');
    expect([
      adapterFor(anthropic).replyRequest(endpointFor(anthropic, 'k'), model('m'), []).url,
      adapterFor(groq).replyRequest(endpointFor(groq, 'k'), model('m'), []).url,
      endpointFor(groq, 'k'),
    ]).toEqual([
      'https://api.anthropic.com/v1/messages',
      'https://api.groq.com/openai/v1/chat/completions',
      { base: 'https://api.groq.com/openai/v1', key: 'k' },
    ]);
  });
});

describe('listModels', () => {
  const anthropic = presetById('anthropic');
  if (!anthropic) throw new Error('the presets lost Anthropic');

  it('lists the models this key can use, the recommended first (spec §7)', async () => {
    const sent: Request[] = [];
    const fetcher = async (request: Request): Promise<Response> => {
      sent.push(request);
      return Response.json({
        data: [
          { type: 'model', id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5' },
          { type: 'model', id: 'claude-opus-5-5', display_name: 'Claude Opus 5.5', max_tokens: 128000 },
        ],
      });
    };
    const listed = await listModels(anthropic, 'sk-ant', { fetch: fetcher });
    expect([listed, sent[0]?.headers.get('x-api-key')]).toEqual([
      {
        ok: true,
        models: [
          { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', maxOutput: 128000 },
          { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' },
        ],
      },
      'sk-ant',
    ]);
  });

  it('reads a refused list as the problem, so a wrong key is caught before a reading is asked for', async () => {
    const fetcher = async (): Promise<Response> =>
      Response.json(
        { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } },
        { status: 401 },
      );
    expect(await listModels(anthropic, 'wrong', { fetch: fetcher })).toEqual({
      ok: false,
      problem: { kind: 'key', said: 'invalid x-api-key' },
    });
  });

  it("never calls a key the browser can't send out of reach: the request fails before anything is sent", async () => {
    let calls = 0;
    const fetcher = async (): Promise<Response> => {
      calls += 1;
      return Response.json({ data: [] });
    };
    await expect(listModels(anthropic, 'sk-ant\napi03', { fetch: fetcher })).rejects.toThrow(TypeError);
    expect(calls).toBe(0);
  });

  it("says a list it can't read is the provider's trouble, never a key with no models", async () => {
    const fetcher = async (): Promise<Response> => new Response('<html>not a list</html>', { status: 200 });
    expect(await listModels(anthropic, 'k', { fetch: fetcher })).toEqual({
      ok: false,
      problem: { kind: 'unavailable', said: null },
    });
  });

  it('lets a list be called off, as choosing another provider does, without reading it as out of reach', async () => {
    const stop = new AbortController();
    stop.abort();
    const fetcher = async (_request: Request, init?: RequestInit): Promise<Response> => {
      if (init?.signal?.aborted) throw new DOMException('aborted', 'AbortError');
      return Response.json({ data: [] });
    };
    await expect(listModels(anthropic, 'k', { fetch: fetcher, signal: stop.signal })).rejects.toThrow('aborted');
  });

  it('says the provider is out of reach when the list never arrives', async () => {
    const fetcher = async (): Promise<Response> => {
      throw new TypeError('Failed to fetch');
    };
    expect(await listModels(anthropic, 'k', { fetch: fetcher })).toEqual({
      ok: false,
      problem: { kind: 'unreachable', said: null },
    });
  });
});
