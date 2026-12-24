import { describe, expect, it } from 'vitest';
import { readToken } from './crypto.ts';
import { freeHarness, TEST_SECRETS, TOKYO_CHART } from './testing.ts';

const MIN = 60_000;
const ASK = { email: 'Ana+yuhd@Example.com', turnstile: 'passed' };

/** Ana's free reading, written, then 17 days on: her address is within its 30 days. */
async function readSeventeenDaysAgo(h: ReturnType<typeof freeHarness>): Promise<void> {
  await h.call('code', ASK);
  const { token } = (await (await h.call('verify', { email: ASK.email, code: h.lastCode() })).json()) as {
    token: string;
  };
  await (await h.call('reading', { token, chart: TOKYO_CHART })).text();
  await h.settled();
  h.advance(17 * 86_400_000);
}

describe('GET status (spec §3)', () => {
  it('says free readings are unavailable while they are switched off', async () => {
    const h = freeHarness({ enabled: false });
    expect(await (await h.call('status')).json()).toEqual({ available: false, open: 0, next: null, paused: false });
  });

  it('says how many are open, and when the next opens', async () => {
    const h = freeHarness();
    expect(await (await h.call('status')).json()).toEqual({
      available: true,
      open: 4,
      next: '2026-12-24T12:00:00.000Z',
      paused: false,
      siteKey: '1x00000000000000000000AA',
    });
  });

  it('is never cached, so the count is always today’s', async () => {
    expect((await freeHarness().call('status')).headers.get('cache-control')).toBe('no-store');
  });
});

describe('POST code (spec §2, §3)', () => {
  it('refuses every post while free readings are switched off', async () => {
    const response = await freeHarness({ enabled: false }).call('code', ASK);
    expect([response.status, await response.json()]).toEqual([503, { kind: 'unavailable' }]);
  });

  it('refuses a post from another site', async () => {
    const response = await freeHarness().call('code', ASK, { origin: 'https://elsewhere.example' });
    expect([response.status, await response.json()]).toEqual([403, { kind: 'origin' }]);
  });

  it('refuses text that isn’t an email, and a disposable address, sending nothing', async () => {
    const h = freeHarness();
    const answers = await Promise.all([
      h.call('code', { ...ASK, email: 'not an email' }),
      h.call('code', { ...ASK, email: 'ana@mailinator.com' }),
    ]);
    expect([await answers[0]?.json(), await answers[1]?.json(), h.sent.length]).toEqual([
      { kind: 'email' },
      { kind: 'disposable' },
      0,
    ]);
  });

  it('refuses a visitor Turnstile didn’t pass, sending nothing', async () => {
    const h = freeHarness({ turnstile: false });
    const response = await h.call('code', ASK);
    expect([response.status, await response.json(), h.sent.length]).toEqual([403, { kind: 'check' }, 0]);
  });

  it('holds a slot for 10 minutes and sends six digits to the address as typed', async () => {
    const h = freeHarness();
    const response = await h.call('code', ASK);
    expect([
      await response.json(),
      h.sent[0]?.to,
      h.sent[0]?.authorization,
      /^\d{6}$/.test(h.lastCode()),
      (await (await h.call('status')).json()).open,
    ]).toEqual([
      { heldUntil: '2026-12-24T10:40:00.000Z' },
      ['Ana+yuhd@Example.com'],
      `Bearer ${TEST_SECRETS.RESEND_API_KEY}`,
      true,
      3,
    ]);
  });

  it('sends the code to the plain address that full-width letters and a trailing dot stand for', async () => {
    const h = freeHarness();
    await h.call('code', { ...ASK, email: 'ａｎａ@example.com.' });
    expect(h.sent[0]?.to).toEqual(['ana@example.com']);
  });

  it('answers an address that had a free reading in the last 30 days as any other, and emails it a note in place of a code', async () => {
    const h = freeHarness();
    await readSeventeenDaysAgo(h);
    const response = await h.call('code', ASK, { 'CF-Connecting-IP': '203.0.113.9' });
    expect([response.status, await response.json(), h.sent.length, h.sent[1]?.to, h.sent[1]?.subject]).toEqual([
      200,
      { heldUntil: '2027-01-10T10:40:00.000Z' },
      2,
      ['Ana+yuhd@Example.com'],
      'Your free yuhd reading',
    ]);
  });

  it('says in the note the day of its free reading and the day its next opens, with no code in it', async () => {
    const h = freeHarness();
    await readSeventeenDaysAgo(h);
    await h.call('code', ASK, { 'CF-Connecting-IP': '203.0.113.9' });
    const note = h.sent[1]?.text ?? '';
    expect([note.includes('December 24, 2026'), note.includes('January 23, 2027'), /\d{6}/.test(note)]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('sends the note again when asked again, as a code would be, so the two can’t be told apart (the final review)', async () => {
    const h = freeHarness();
    await readSeventeenDaysAgo(h);
    await h.call('code', ASK, { 'CF-Connecting-IP': '203.0.113.9' });
    h.advance(2 * MIN);
    const again = await h.call('code', ASK, { 'CF-Connecting-IP': '203.0.113.9' });
    expect([again.status, await again.json(), h.sent.length, h.sent[2]?.subject]).toEqual([
      200,
      { heldUntil: '2027-01-10T10:40:00.000Z' },
      3,
      'Your free yuhd reading',
    ]);
  });

  it('lets the slot go when the email couldn’t be sent', async () => {
    const h = freeHarness({ resendOk: false });
    const response = await h.call('code', ASK);
    expect([response.status, await response.json(), (await (await h.call('status')).json()).open]).toEqual([
      502,
      { kind: 'send' },
      4,
    ]);
  });

  it('counts code requests that carry no IP as one IP, two holds a day between them (as in local development)', async () => {
    const h = freeHarness();
    await h.call('code', ASK);
    await h.call('code', { ...ASK, email: 'bo@example.com' });
    const third = await h.call('code', { ...ASK, email: 'cy@example.com' });
    expect([third.status, await third.json()]).toEqual([429, { kind: 'too-many' }]);
  });

  it('counts the addresses of one IPv6 /64, one home’s connection, as one IP', async () => {
    const h = freeHarness();
    await h.call('code', ASK, { 'CF-Connecting-IP': '2001:db8:1:2::1' });
    await h.call('code', { ...ASK, email: 'bo@example.com' }, { 'CF-Connecting-IP': '2001:db8:1:2:ffff::9' });
    const third = await h.call(
      'code',
      { ...ASK, email: 'cy@example.com' },
      { 'CF-Connecting-IP': '2001:0db8:0001:0002:abcd::' },
    );
    expect([third.status, await third.json()]).toEqual([429, { kind: 'too-many' }]);
  });

  it('lets a mistyped address’s hold go when the same visitor asks for the corrected one (a deferred minor)', async () => {
    // #given the day's only open slot held for a mistyped address
    const h = freeHarness({ now: '2026-12-24T00:30:00Z' });
    await h.call('code', { ...ASK, email: 'anna@example.com' });
    // #when the visitor asks again for the right address, naming the mistake
    const fixed = await h.call('code', { ...ASK, email: 'ana@example.com', replaces: 'anna@example.com' });
    // #then the right address gets the slot and its code
    expect([fixed.status, h.sent.at(-1)?.to]).toEqual([200, ['ana@example.com']]);
  });

  it('says when the next slot opens once today’s are all held', async () => {
    const h = freeHarness({ now: '2026-12-24T00:30:00Z' });
    await h.call('code', ASK);
    const response = await h.call('code', { ...ASK, email: 'bo@example.com' }, { 'CF-Connecting-IP': '203.0.113.9' });
    expect([response.status, await response.json()]).toEqual([
      409,
      { kind: 'none-open', next: '2026-12-24T03:00:00.000Z' },
    ]);
  });
});

describe('POST verify (spec §2, §3)', () => {
  it('counts down a wrong code’s tries', async () => {
    const h = freeHarness();
    await h.call('code', ASK);
    const wrong = h.lastCode() === '000000' ? '111111' : '000000';
    const response = await h.call('verify', { email: ASK.email, code: wrong });
    expect([response.status, await response.json()]).toEqual([401, { kind: 'wrong-code', triesLeft: 4 }]);
  });

  it('gives a signed token for a reading by Claude, open for 7 days, for the right code', async () => {
    const h = freeHarness();
    await h.call('code', ASK);
    const body = (await (await h.call('verify', { email: 'ana@example.com', code: h.lastCode() })).json()) as {
      token: string;
      provider: string;
      model: string;
      expires: string;
      questions: number;
    };
    const token = await readToken(TEST_SECRETS.FREE_TOKEN_SECRET, body.token);
    expect([body.provider, body.model, body.expires, body.questions, token?.provider]).toEqual([
      'anthropic',
      'claude-opus-5-5',
      '2026-12-31T10:30:00.000Z',
      3,
      'anthropic',
    ]);
  });

  it('says lapsed for an email no code is waiting for, as a typo in the address gives', async () => {
    const h = freeHarness();
    await h.call('code', ASK);
    const response = await h.call('verify', { email: 'anna@example.com', code: h.lastCode() });
    expect([response.status, await response.json()]).toEqual([410, { kind: 'lapsed' }]);
  });

  it('says a code entered after its 10 minutes has lapsed', async () => {
    const h = freeHarness();
    await h.call('code', ASK);
    h.advance(10 * MIN);
    const response = await h.call('verify', { email: ASK.email, code: h.lastCode() });
    expect([response.status, await response.json()]).toEqual([410, { kind: 'lapsed' }]);
  });
});
