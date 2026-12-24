import { describe, expect, it } from 'vitest';
import { signToken } from './crypto.ts';
import { anthropicAnswer, freeHarness, providerError, TEST_SECRETS, TOKYO_CHART } from './testing.ts';

const MIN = 60_000;
type Harness = ReturnType<typeof freeHarness>;

/** A visitor's token: a code asked for and entered. */
async function tokenOf(h: Harness, email = 'ana@example.com'): Promise<string> {
  await h.call('code', { email, turnstile: 'passed' }, { 'CF-Connecting-IP': `ip-${email}` });
  const body = (await (await h.call('verify', { email, code: h.lastCode() })).json()) as { token: string };
  return body.token;
}
const openNow = async (h: Harness): Promise<number> =>
  ((await (await h.call('status')).json()) as { open: number }).open;
const capped = { error: { type: 'rate_limit_error', details: { error_code: 'enforced_spend_limit_reached' } } };

describe('POST reading (spec §3, §5)', () => {
  it('passes Claude’s stream back unchanged, naming the provider, and spends the slot once its words come', async () => {
    const h = freeHarness();
    const response = await h.call('reading', { token: await tokenOf(h), chart: TOKYO_CHART });
    const text = await response.text();
    await h.settled();
    h.advance(30 * MIN);
    expect([
      response.headers.get('x-yuhd-provider'),
      response.headers.get('content-type'),
      text,
      await openNow(h),
    ]).toEqual(['anthropic', 'text/event-stream; charset=utf-8', await anthropicAnswer('The core of it.').text(), 3]);
  });

  it('asks Claude with the prompt the Worker built, and the free path’s settings', async () => {
    const h = freeHarness();
    await (await h.call('reading', { token: await tokenOf(h), chart: TOKYO_CHART })).text();
    const asked = h.asked[0] as { messages: { content: string }[]; fallbacks: string; output_config: unknown };
    expect([
      asked.messages[0]?.content.startsWith('# A reading of one birth moment'),
      asked.fallbacks,
      asked.output_config,
    ]).toEqual([true, 'default', { effort: 'medium' }]);
  });

  it('refuses chart data the prompt builder can’t use, before the reading begins', async () => {
    const h = freeHarness();
    const token = await tokenOf(h);
    const response = await h.call('reading', { token, chart: { ...TOKYO_CHART, age: -1 } });
    expect([response.status, await response.json(), h.asked.length]).toEqual([400, { kind: 'chart' }, 0]);
  });

  it('checks the token before it reads the chart, so no prompt is built for a stranger', async () => {
    const h = freeHarness();
    const response = await h.call('reading', { token: 'not-a-token', chart: { ...TOKYO_CHART, age: -1 } });
    expect([response.status, await response.json()]).toEqual([401, { kind: 'token' }]);
  });

  it('refuses a token it didn’t sign, and one past its expiry', async () => {
    const h = freeHarness();
    const forged = await signToken('another-secret', {
      reading: 'r',
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      expires: Date.parse('2027-01-01T00:00:00Z'),
    });
    const old = await signToken(TEST_SECRETS.FREE_TOKEN_SECRET, {
      reading: 'r',
      provider: 'anthropic',
      model: 'claude-opus-5-5',
      expires: Date.parse('2026-12-01T00:00:00Z'),
    });
    const answers = await Promise.all([
      h.call('reading', { token: forged, chart: TOKYO_CHART }),
      h.call('reading', { token: old, chart: TOKYO_CHART }),
    ]);
    expect(await Promise.all(answers.map((a) => a.json()))).toEqual([{ kind: 'token' }, { kind: 'expired' }]);
  });

  it('writes a reading once', async () => {
    const h = freeHarness();
    const token = await tokenOf(h);
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    const again = await h.call('reading', { token, chart: TOKYO_CHART });
    expect([again.status, await again.json()]).toEqual([409, { kind: 'written' }]);
  });

  it('says a reading still being written is being written', async () => {
    const thinking = () =>
      new Response(
        new ReadableStream({ start: (c) => c.enqueue(new TextEncoder().encode('event: ping\ndata: {}\n\n')) }),
        {
          headers: { 'content-type': 'text/event-stream' },
        },
      );
    const h = freeHarness({ provider: thinking });
    const token = await tokenOf(h);
    await h.call('reading', { token, chart: TOKYO_CHART });
    const again = await h.call('reading', { token, chart: TOKYO_CHART });
    expect([again.status, await again.json()]).toEqual([409, { kind: 'writing' }]);
  });

  it('lets a visitor who stops before any words try again with the same token', async () => {
    // #given Claude still thinking at the first try, and writing at the second
    let tries = 0;
    const h = freeHarness({
      provider: () =>
        ++tries === 1
          ? new Response(
              new ReadableStream({ start: (c) => c.enqueue(new TextEncoder().encode('event: ping\ndata: {}\n\n')) }),
              {
                headers: { 'content-type': 'text/event-stream' },
              },
            )
          : anthropicAnswer('Here.'),
    });
    const token = await tokenOf(h);
    // #when the visitor stops the first before any words
    const first = await h.call('reading', { token, chart: TOKYO_CHART });
    await first.body?.cancel();
    await h.settled();
    // #then the same token writes the reading
    expect((await h.call('reading', { token, chart: TOKYO_CHART })).status).toBe(200);
  });

  it('lets a reading that failed before any text be tried again with the same token', async () => {
    // #given Claude busy at the first try and answering at the second
    let tries = 0;
    const h = freeHarness({
      provider: () =>
        ++tries === 1 ? providerError(529, { error: { type: 'overloaded_error' } }) : anthropicAnswer('Here.'),
    });
    const token = await tokenOf(h);
    const first = await h.call('reading', { token, chart: TOKYO_CHART });
    const second = await h.call('reading', { token, chart: TOKYO_CHART });
    expect([first.status, await first.json(), second.status]).toEqual([502, { kind: 'failed' }, 200]);
  });

  it('fails a 200 answer that isn’t an event stream (a proxy’s page) before passing it on, so it can be tried again', async () => {
    let tries = 0;
    const page = () => new Response('<html>Busy</html>', { headers: { 'content-type': 'text/html' } });
    const h = freeHarness({ provider: () => (++tries === 1 ? page() : anthropicAnswer('Here.')) });
    const token = await tokenOf(h);
    const first = await h.call('reading', { token, chart: TOKYO_CHART });
    const second = await h.call('reading', { token, chart: TOKYO_CHART });
    expect([first.status, await first.json(), second.status]).toEqual([502, { kind: 'failed' }, 200]);
  });

  it('hands the slot back when the stream ends with no words, as a refusal before any text does', async () => {
    const empty = 'event: message_stop\ndata: {"type":"message_stop"}\n\n';
    const h = freeHarness({
      provider: () => new Response(empty, { headers: { 'content-type': 'text/event-stream' } }),
    });
    const token = await tokenOf(h);
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    expect(await openNow(h)).toBe(4);
  });

  it('pauses free readings at Claude’s spend cap, handing the slot back', async () => {
    const h = freeHarness({ provider: () => providerError(429, capped) });
    const response = await h.call('reading', { token: await tokenOf(h), chart: TOKYO_CHART });
    expect([response.status, await response.json(), await (await h.call('status')).json()]).toEqual([
      503,
      { kind: 'paused' },
      { available: true, open: 0, next: '2026-12-24T12:00:00.000Z', paused: true, siteKey: '1x00000000000000000000AA' },
    ]);
    h.advance(60 * MIN);
    expect(await openNow(h)).toBe(4);
  });
});

describe('a provider that refuses the server’s key (spec §5)', () => {
  it('rests it for an hour, as at its spend cap, handing the slot back', async () => {
    const h = freeHarness({ provider: () => providerError(401, { error: { type: 'authentication_error' } }) });
    const response = await h.call('reading', { token: await tokenOf(h), chart: TOKYO_CHART });
    expect([response.status, await response.json(), (await (await h.call('status')).json()).paused]).toEqual([
      503,
      { kind: 'paused' },
      true,
    ]);
  });
});

describe('POST follow-up (spec §2, §3)', () => {
  const follow = (token: string, question = 'And then?') => ({
    token,
    chart: TOKYO_CHART,
    reading: 'The core of it.',
    thread: [],
    question,
  });

  it('answers none before the reading has been written', async () => {
    const h = freeHarness();
    const response = await h.call('follow-up', follow(await tokenOf(h)));
    expect([response.status, await response.json()]).toEqual([401, { kind: 'token' }]);
  });

  it('answers three, asking with the prompt, the reading and the question, then no more', async () => {
    const h = freeHarness();
    const token = await tokenOf(h);
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    const three = [];
    for (const q of ['One?', 'Two?', 'Three?']) three.push((await h.call('follow-up', follow(token, q))).status);
    const fourth = await h.call('follow-up', follow(token, 'Four?'));
    const asked = h.asked[1] as { messages: { role: string; content: string }[] };
    expect([
      three,
      fourth.status,
      await fourth.json(),
      asked.messages.map((m) => m.role),
      asked.messages[2]?.content,
    ]).toEqual([[200, 200, 200], 403, { kind: 'no-more' }, ['user', 'assistant', 'user'], 'One?']);
  });

  it('refuses a follow-up asked about another chart than its reading’s', async () => {
    const h = freeHarness();
    const token = await tokenOf(h);
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    const other = {
      ...follow(token),
      chart: { ...TOKYO_CHART, request: { ...TOKYO_CHART.request, ticks: ['chapter'] } },
    };
    const response = await h.call('follow-up', other);
    expect([response.status, await response.json()]).toEqual([400, { kind: 'chart' }]);
  });

  it('refuses chart data the prompt builder can’t use, as a reading does', async () => {
    const h = freeHarness();
    const token = await tokenOf(h);
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    const response = await h.call('follow-up', { ...follow(token), chart: { ...TOKYO_CHART, age: -1 } });
    expect([response.status, await response.json()]).toEqual([400, { kind: 'chart' }]);
  });

  it('doesn’t count a follow-up whose answer failed before it began', async () => {
    let failing = false;
    const h = freeHarness({ provider: () => (failing ? providerError(500, null) : anthropicAnswer('Yes.')) });
    const token = await tokenOf(h);
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    failing = true;
    await h.call('follow-up', follow(token));
    failing = false;
    const statuses = [];
    for (const q of ['One?', 'Two?', 'Three?', 'Four?'])
      statuses.push((await h.call('follow-up', follow(token, q))).status);
    expect(statuses).toEqual([200, 200, 200, 403]);
  });
});
