import { describe, expect, it } from 'vitest';
import { answerWords, problemOf, problemWords } from './problems.ts';

describe('problemOf', () => {
  it("reads a rejected key from the status or the provider's own error type", () => {
    const anthropic = { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } };
    const openai = {
      error: { message: 'Incorrect API key provided', type: 'invalid_request_error', code: 'invalid_api_key' },
    };
    expect([problemOf(401, anthropic).kind, problemOf(401, openai).kind, problemOf(403, {}).kind]).toEqual([
      'key',
      'key',
      'key',
    ]);
  });

  it("lets a 403's words say what was refused: a model the key can't use, a flagged input, or else the key", () => {
    const noAccess = {
      error: { message: 'Project does not have access to model gpt-6.3-astra', code: 'model_not_found' },
    };
    const flagged = { error: { code: 403, message: 'Your input was flagged by moderation.' } };
    const permission = {
      type: 'error',
      error: {
        type: 'permission_error',
        message: 'Your API key does not have permission to use the specified resource.',
      },
    };
    expect([
      problemOf(403, noAccess),
      problemOf(403, flagged),
      problemOf(403, permission).kind,
      problemOf(403, null).kind,
    ]).toEqual([
      { kind: 'model', said: 'Project does not have access to model gpt-6.3-astra' },
      { kind: 'other', said: 'Your input was flagged by moderation.' },
      'key',
      'key',
    ]);
  });

  it("reads Gemini's 400 for a bad key, which comes as a list, as a rejected key", () => {
    const gemini = [
      { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT' } },
    ];
    expect(problemOf(400, gemini)).toEqual({ kind: 'key', said: 'API key not valid. Please pass a valid API key.' });
  });

  it('reads no credit and too many requests as one limit, a spend cap and a 400 about the balance included', () => {
    const spendCap = { type: 'error', error: { type: 'rate_limit_error', message: 'spend limit reached' } };
    const lowBalance = {
      type: 'error',
      error: { type: 'invalid_request_error', message: 'Your credit balance is too low' },
    };
    const quota = { error: { message: 'You exceeded your current quota', code: 'insufficient_quota' } };
    const openRouter = { error: { code: 402, message: 'Insufficient credits' } };
    expect(
      [problemOf(429, spendCap), problemOf(400, lowBalance), problemOf(429, quota), problemOf(402, openRouter)].map(
        (p) => p.kind,
      ),
    ).toEqual(['limit', 'limit', 'limit', 'limit']);
  });

  it('reads an unknown model from a 404 or from the words of a 400', () => {
    const missing = { type: 'error', error: { type: 'not_found_error', message: 'model: claude-nope' } };
    const unknown = { error: { message: 'The model `gpt-nope` does not exist', code: 'model_not_found' } };
    expect([problemOf(404, missing).kind, problemOf(400, unknown).kind]).toEqual(['model', 'model']);
  });

  it('reads a prompt longer than the model takes, from a 413 or from the words of a 400', () => {
    const long = {
      type: 'error',
      error: { type: 'invalid_request_error', message: 'prompt is too long: 210000 tokens > 200000 maximum' },
    };
    const context = {
      error: { message: "This model's maximum context length is 8192 tokens", code: 'context_length_exceeded' },
    };
    expect([problemOf(413, {}).kind, problemOf(400, long).kind, problemOf(400, context).kind]).toEqual([
      'too-long',
      'too-long',
      'too-long',
    ]);
  });

  it("reads the provider's own trouble, overloaded included, as unavailable", () => {
    const overloaded = { type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } };
    expect([
      problemOf(529, overloaded).kind,
      problemOf(503, 'Service Unavailable').kind,
      problemOf(null, overloaded).kind,
    ]).toEqual(['unavailable', 'unavailable', 'unavailable']);
  });

  it('reads an error inside a stream by the HTTP status its code names, as OpenRouter words its errors', () => {
    const midStream = { error: { code: 402, message: 'Insufficient credits' } };
    expect(problemOf(null, midStream)).toEqual({ kind: 'limit', said: 'Insufficient credits' });
  });

  it("reads Ollama's error, a plain string, and keeps anything else as the provider's own words", () => {
    expect(problemOf(400, { error: 'something odd' })).toEqual({ kind: 'other', said: 'something odd' });
  });

  it("reads Mistral's detail and xAI's error string as the provider's words", () => {
    expect([
      problemOf(422, { detail: 'Unrecognized field' }),
      problemOf(400, { code: 'bad', error: 'Unknown model grok-x' }),
    ]).toEqual([
      { kind: 'other', said: 'Unrecognized field' },
      { kind: 'model', said: 'Unknown model grok-x' },
    ]);
  });

  it("reads Anthropic's refusal of a browser for some organizations as that, not as a rejected key", () => {
    const zdr = {
      type: 'error',
      error: {
        type: 'authentication_error',
        message: 'CORS requests are not allowed for this Organization because of its data retention settings.',
      },
    };
    expect(problemOf(401, zdr).kind).toBe('no-browser');
  });

  it('keeps no words when the body has none it can read', () => {
    expect(problemOf(418, '<html>teapot</html>')).toEqual({ kind: 'other', said: null });
  });

  it("caps the provider's words, so a long error page can't flood the reading page", () => {
    expect(problemOf(400, { error: 'x'.repeat(5000) }).said?.length).toBe(300);
  });
});

describe('problemWords', () => {
  const anthropic = { name: 'Anthropic', keyPage: 'https://platform.claude.com/keys/api-keys' };
  const ollama = {
    name: 'Ollama',
    keyPage: null,
    local: { start: 'Start Ollama with OLLAMA_ORIGINS=https://yuhd.com ollama serve.' },
  };

  it('says each problem in plain words, naming the provider and the model (spec §7)', () => {
    expect([
      problemWords({ kind: 'key', said: null }, anthropic, 'claude-opus-5-5'),
      problemWords({ kind: 'limit', said: null }, anthropic, 'claude-opus-5-5'),
      problemWords({ kind: 'model', said: null }, anthropic, 'claude-nope'),
      problemWords({ kind: 'too-long', said: null }, anthropic, 'claude-opus-5-5'),
      problemWords({ kind: 'unreachable', said: null }, anthropic, 'claude-opus-5-5'),
      problemWords({ kind: 'unavailable', said: null }, anthropic, 'claude-opus-5-5'),
    ]).toEqual([
      'Anthropic didn’t accept this key. Check it, or make a new one at platform.claude.com/keys/api-keys.',
      'Anthropic says this key is out of credit, or has sent too many requests. Check its balance, or wait a minute and try again.',
      'Anthropic has no model called claude-nope that this key can use. Choose another.',
      'The prompt is longer than claude-opus-5-5 takes. Choose a model that reads more.',
      'Can’t reach Anthropic. Check your connection and try again.',
      'Anthropic couldn’t answer just now. Try again in a minute.',
    ]);
  });

  it("adds the provider's own words to a problem yuhd has no name for", () => {
    expect(problemWords({ kind: 'other', said: 'Something odd.' }, anthropic, 'claude-opus-5-5')).toBe(
      'Anthropic couldn’t write this reading. It said: “Something odd.”',
    );
  });

  it("says a follow-up's own endings and problems in words that fit an answer, never offering what the page can't do", () => {
    expect([
      answerWords({ kind: 'cut-short', said: null }, anthropic, 'claude-opus-5-5'),
      answerWords({ kind: 'refused', said: null }, anthropic, 'claude-opus-5-5'),
      answerWords({ kind: 'dropped', said: null }, anthropic, 'claude-opus-5-5'),
      answerWords({ kind: 'model', said: null }, anthropic, 'claude-opus-5-5'),
      answerWords({ kind: 'too-long', said: null }, anthropic, 'claude-opus-5-5'),
      answerWords({ kind: 'other', said: null }, anthropic, 'claude-opus-5-5'),
    ]).toEqual([
      'The answer ran out of room before its end, so it wasn’t kept. Ask a narrower question.',
      'Anthropic stopped the answer partway, so it wasn’t kept. Ask again, or put it another way.',
      'The connection closed before the answer finished, so it wasn’t kept. Ask again.',
      'Anthropic has no model called claude-opus-5-5 that this key can use, so it can’t answer this reading’s questions.',
      'The reading and its questions so far are longer than claude-opus-5-5 takes, so it can’t answer more of them.',
      'Anthropic couldn’t answer this question.',
    ]);
  });

  it("says a follow-up's key and credit problems as a reading's are said", () => {
    expect(answerWords({ kind: 'limit', said: null }, anthropic, 'claude-opus-5-5')).toBe(
      problemWords({ kind: 'limit', said: null }, anthropic, 'claude-opus-5-5'),
    );
  });

  it("tells a local server how to start so the page can reach it, and what the browser's own rules ask", () => {
    expect(problemWords({ kind: 'unreachable', said: null }, ollama, 'llama3.3')).toBe(
      'Can’t reach Ollama. Start Ollama with OLLAMA_ORIGINS=https://yuhd.com ollama serve. Your browser may ask to let this site reach apps on this computer: allow it. Safari can’t reach them at all; use another browser for Ollama.',
    );
  });

  it('tells a local server how to take a prompt this long, since its own default may be shorter', () => {
    expect(problemWords({ kind: 'too-long', said: null }, ollama, 'llama3.3')).toBe(
      'The prompt is longer than llama3.3 takes as Ollama runs it. Start Ollama with OLLAMA_ORIGINS=https://yuhd.com ollama serve.',
    );
  });

  it('says a key whose organization refuses browsers needs another key or the copy path', () => {
    expect(problemWords({ kind: 'no-browser', said: null }, anthropic, 'claude-opus-5-5')).toBe(
      'Anthropic won’t take a call from a browser for this key’s organization. Use another key, or copy the prompt instead.',
    );
  });
});
