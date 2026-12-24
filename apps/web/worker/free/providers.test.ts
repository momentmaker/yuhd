import { describe, expect, it } from 'vitest';
import { freeConfig } from './config.ts';
import { failureOf, freeRequest, readAlong } from './providers.ts';

const SECRETS = {
  ANTHROPIC_API_KEY: 'sk-ant-server',
  OPENAI_API_KEY: 'sk-openai-server',
  TURNSTILE_SECRET: 't',
  RESEND_API_KEY: 'r',
  FREE_TOKEN_SECRET: 's',
  FREE_EMAIL_PEPPER: 'p',
};
const TURNS = [{ role: 'user' as const, content: 'the prompt' }];

/** A provider's stream, its events as the provider writes them. */
function streamOf(lines: readonly string[]): ReadableStream<Uint8Array> {
  return new Response(lines.join('')).body as ReadableStream<Uint8Array>;
}
const anthropicText = (text: string) =>
  `event: content_block_delta\ndata: ${JSON.stringify({ type: 'content_block_delta', delta: { type: 'text_delta', text } })}\n\n`;
const openaiText = (content: string) => `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content } }] })}\n\n`;

describe('freeRequest (spec §5)', () => {
  it('asks Claude with the server’s key, the evals’ effort, refusal fallbacks and caching', async () => {
    const request = freeRequest(
      'anthropic',
      'claude-opus-5-5',
      TURNS,
      freeConfig({ FREE_ANTHROPIC_EFFORT: 'high' }),
      SECRETS,
    );
    const body = await request.json();
    expect([
      request.url,
      request.headers.get('x-api-key'),
      body.output_config,
      body.fallbacks,
      body.max_tokens,
    ]).toEqual(['https://api.anthropic.com/v1/messages', 'sk-ant-server', { effort: 'high' }, 'default', 16_000]);
  });

  it('asks OpenAI with the server’s key and a 16,000-token cap', async () => {
    const request = freeRequest('openai', 'gpt-6.2-sol', TURNS, freeConfig({}), SECRETS);
    const body = await request.json();
    expect([request.url, request.headers.get('authorization'), body.model, body.max_completion_tokens]).toEqual([
      'https://api.openai.com/v1/chat/completions',
      'Bearer sk-openai-server',
      'gpt-6.2-sol',
      16_000,
    ]);
  });

  it('asks a follow-up with a smaller cap than a reading, 8,000 tokens', async () => {
    const config = freeConfig({});
    const [claude, gpt] = await Promise.all([
      freeRequest('anthropic', 'claude-opus-5-5', TURNS, config, SECRETS, { followUp: true }).json(),
      freeRequest('openai', 'gpt-6.2-sol', TURNS, config, SECRETS, { followUp: true }).json(),
    ]);
    expect([claude.max_tokens, gpt.max_completion_tokens]).toEqual([8_000, 8_000]);
  });

  it('asks the stand-ins an end-to-end test points it at', () => {
    const config = freeConfig({ ANTHROPIC_BASE: 'http://127.0.0.1:4430/anthropic' });
    expect(freeRequest('anthropic', 'claude-opus-5-5', TURNS, config, SECRETS).url).toBe(
      'http://127.0.0.1:4430/anthropic/messages',
    );
  });
});

describe('failureOf (spec §5)', () => {
  it('reads Anthropic’s monthly spend cap and a billing error as the cap', () => {
    const capped = { error: { type: 'rate_limit_error', details: { error_code: 'enforced_spend_limit_reached' } } };
    expect([
      failureOf('anthropic', 429, capped),
      failureOf('anthropic', 402, { error: { type: 'billing_error' } }),
      failureOf('anthropic', 429, { error: { type: 'rate_limit_error' } }),
      failureOf('anthropic', 529, { error: { type: 'overloaded_error' } }),
    ]).toEqual(['rest', 'rest', 'failed', 'failed']);
  });

  it('reads OpenAI’s exhausted quota as the cap, and a busy moment as a failure', () => {
    expect([
      failureOf('openai', 429, { error: { code: 'insufficient_quota', type: 'insufficient_quota' } }),
      failureOf('openai', 429, { error: { code: 'rate_limit_exceeded' } }),
      failureOf('openai', 500, null),
    ]).toEqual(['rest', 'failed', 'failed']);
  });

  it('rests a provider that refuses the server’s key or doesn’t know the model, as at its cap, since asking again won’t help', () => {
    expect([
      failureOf('anthropic', 401, { error: { type: 'authentication_error' } }),
      failureOf('anthropic', 404, { error: { type: 'not_found_error' } }),
      failureOf('openai', 401, { error: { code: 'invalid_api_key' } }),
      failureOf('openai', 404, { error: { code: 'model_not_found' } }),
    ]).toEqual(['rest', 'rest', 'rest', 'rest']);
  });

  it('doesn’t rest a provider for a refusal that may come from where the visitor is, or from one request', () => {
    expect([
      failureOf('anthropic', 403, { error: { type: 'permission_error' } }),
      failureOf('openai', 403, { error: { code: 'unsupported_country_region_territory' } }),
      failureOf('anthropic', 400, { error: { type: 'invalid_request_error' } }),
    ]).toEqual(['failed', 'failed', 'failed']);
  });
});

describe('readAlong (spec §5)', () => {
  it('passes Claude’s stream through unchanged and says its words began', async () => {
    const lines = [
      'event: message_start\ndata: {}\n\n',
      anthropicText('The core'),
      'event: message_stop\ndata: {}\n\n',
    ];
    const { stream, outcome } = readAlong(streamOf(lines), 'anthropic');
    expect([await new Response(stream).text(), await outcome]).toEqual([lines.join(''), 'started']);
  });

  it('says Claude’s reply failed when an error comes before any words', async () => {
    const lines = [
      'event: message_start\ndata: {}\n\n',
      'event: error\ndata: {"error":{"type":"overloaded_error"}}\n\n',
    ];
    const { stream, outcome } = readAlong(streamOf(lines), 'anthropic');
    await new Response(stream).text();
    expect(await outcome).toBe('failed');
  });

  it('says a reply that ends with no words failed, as a refusal before any text does', async () => {
    const lines = [
      'event: message_delta\ndata: {"delta":{"stop_reason":"refusal"}}\n\n',
      'event: message_stop\ndata: {}\n\n',
    ];
    const { stream, outcome } = readAlong(streamOf(lines), 'anthropic');
    await new Response(stream).text();
    expect(await outcome).toBe('failed');
  });

  it('says a reply failed when the provider answers with a page that isn’t an event stream', async () => {
    const { stream, outcome } = readAlong(streamOf(['<html><body>Bad gateway</body></html>']), 'anthropic');
    await new Response(stream).text();
    expect(await outcome).toBe('failed');
  });

  it('says a reply failed, and stops the provider, when the visitor goes before any words', async () => {
    // #given a provider still thinking: its stream open, no words yet
    let stopped = false;
    const thinking = new ReadableStream<Uint8Array>({
      start: (c) => c.enqueue(new TextEncoder().encode('event: message_start\ndata: {}\n\n')),
    });
    const { stream, outcome } = readAlong(thinking, 'anthropic', () => {
      stopped = true;
    });
    // #when the visitor goes
    await stream.cancel();
    // #then the reply failed and the provider was told to stop
    expect([await outcome, stopped]).toEqual(['failed', true]);
  });

  it('keeps a reply started when the visitor goes after its words began', async () => {
    let stopped = false;
    const writing = new ReadableStream<Uint8Array>({
      start: (c) => c.enqueue(new TextEncoder().encode(anthropicText('The core'))),
    });
    const { stream, outcome } = readAlong(writing, 'anthropic', () => {
      stopped = true;
    });
    const reader = stream.getReader();
    await reader.read();
    expect(await outcome).toBe('started');
    await reader.cancel();
    expect(stopped).toBe(false);
  });

  it('says OpenAI’s words began past a role-only first chunk', async () => {
    const lines = [
      `data: ${JSON.stringify({ choices: [{ delta: { role: 'assistant' } }] })}\n\n`,
      openaiText('The'),
      'data: [DONE]\n\n',
    ];
    const { stream, outcome } = readAlong(streamOf(lines), 'openai');
    expect([await new Response(stream).text(), await outcome]).toEqual([lines.join(''), 'started']);
  });
});
