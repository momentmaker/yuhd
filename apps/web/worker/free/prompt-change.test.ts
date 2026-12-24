import { describe, expect, it, vi } from 'vitest';
import { freeHarness, TOKYO_CHART } from './testing.ts';

/** The prompt builder's words, as a deploy between a free reading and its questions may change them. */
const builder = vi.hoisted(() => ({ edition: '' }));
vi.mock('../../src/lib/reading/prompt.ts', async (original) => {
  const real = await original<typeof import('../../src/lib/reading/prompt.ts')>();
  return { ...real, buildPrompt: (input: never) => `${real.buildPrompt(input)}${builder.edition}` };
});

describe('a free reading’s questions after the prompt builder changes (spec §3)', () => {
  it('answers them about the chart the reading was written from, though its prompt now reads differently', async () => {
    // #given a free reading written by one edition of the prompt builder
    const h = freeHarness();
    await h.call('code', { email: 'ana@example.com', turnstile: 'passed' });
    const { token } = (await (await h.call('verify', { email: 'ana@example.com', code: h.lastCode() })).json()) as {
      token: string;
    };
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    // #when a later edition builds the prompt its question is asked with
    builder.edition = '\n\nA later edition.';
    const asked = await h.call('follow-up', {
      token,
      chart: TOKYO_CHART,
      reading: 'The core of it.',
      thread: [],
      question: 'And then?',
    });
    // #then the question is answered
    expect(asked.status).toBe(200);
  });

  it('answers them when the device sends the same chart with its fields in another order', async () => {
    // #given a free reading written from the chart
    builder.edition = '';
    const h = freeHarness();
    await h.call('code', { email: 'bo@example.com', turnstile: 'passed' });
    const { token } = (await (await h.call('verify', { email: 'bo@example.com', code: h.lastCode() })).json()) as {
      token: string;
    };
    await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
    await h.settled();
    // #when its question carries the same chart, its fields in reverse order
    const reordered = Object.fromEntries(Object.entries(TOKYO_CHART).reverse());
    const asked = await h.call('follow-up', {
      token,
      chart: reordered,
      reading: 'The core of it.',
      thread: [],
      question: 'And then?',
    });
    // #then the question is answered
    expect(asked.status).toBe(200);
  });
});
