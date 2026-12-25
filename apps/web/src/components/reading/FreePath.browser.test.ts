import '../../styles/global.css';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import type { FreeAnswer, FreeStatus, FreeToken } from '../../lib/reading/free/api';
import type { Check } from '../../lib/reading/free/turnstile';
import FreePath from './FreePath.svelte';

const OPEN: FreeStatus = { open: 2, next: '2026-12-24T12:00:00.000Z', paused: false, siteKey: 'site-key' };
const TOKEN: FreeToken = {
  token: 't.sig',
  provider: 'anthropic',
  model: 'claude-opus-5-5',
  expires: '2026-12-31T10:30:00.000Z',
  questions: 3,
};
const HELD: FreeAnswer<{ heldUntil: string }> = { ok: true, value: { heldUntil: '2026-12-24T10:40:00.000Z' } };

type Options = {
  status?: FreeStatus;
  held?: FreeToken | null;
  problem?: string | null;
  code?: FreeAnswer<{ heldUntil: string }>[];
  verify?: FreeAnswer<FreeToken>;
  checkFails?: boolean;
};

/** The free path with stand-ins for the API and Turnstile: what each was asked is kept. */
async function path(options: Options = {}) {
  const asked: { email: string; turnstile: string }[] = [];
  const codes = [...(options.code ?? [HELD])];
  const askCode = vi.fn(async (email: string, turnstile: string, _replaces?: string) => {
    asked.push({ email, turnstile });
    return codes.shift() ?? HELD;
  });
  const verifyCode = vi.fn(async () => options.verify ?? ({ ok: true, value: TOKEN } as const));
  let answers = 0;
  const renew = vi.fn(() => {
    answers += 1;
  });
  const check = vi.fn(
    async (_into: HTMLElement, siteKey: string): Promise<Check> => ({
      answer: () =>
        options.checkFails ? Promise.reject(new Error('turnstile')) : Promise.resolve(`${siteKey}-answer-${answers}`),
      renew,
      remove: () => {},
    }),
  );
  const onverified = vi.fn();
  const onwrite = vi.fn();
  const onactive = vi.fn();
  const view = await render(FreePath, {
    status: options.status ?? OPEN,
    ready: true,
    held: options.held ?? null,
    problem: options.problem ?? null,
    askCode,
    verifyCode,
    check,
    onactive,
    onverified,
    onwrite,
    now: () => new Date('2026-12-24T10:30:00Z'),
    timeZone: 'America/New_York',
  });
  return { view, asked, askCode, verifyCode, check, renew, onverified, onwrite, onactive };
}

describe('the free path (free-reading spec §2)', () => {
  it('offers a free reading while one is open, saying so', async () => {
    await path();
    await expect.element(page.getByText('Or have it written here, free')).toBeVisible();
    await expect.element(page.getByText('A free reading is open now.')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Ask for a free reading' })).toBeEnabled();
  });

  it('says when the next opens while none is, with nothing to ask for yet', async () => {
    await path({ status: { ...OPEN, open: 0 } });
    await expect.element(page.getByText('The next opens at 7:00 am.')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Ask for a free reading' })).not.toBeInTheDocument();
  });

  it('says free readings are paused while both providers rest', async () => {
    await path({ status: { ...OPEN, open: 0, paused: true } });
    await expect.element(page.getByText('Free readings are paused for now.')).toBeVisible();
  });

  it('loads Turnstile only once the visitor asks, with the site key the status gave', async () => {
    const { check, onactive } = await path();
    expect(check).not.toHaveBeenCalled();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await expect.element(page.getByLabelText('Your email')).toBeVisible();
    expect([check.mock.calls[0]?.[1], onactive.mock.calls.at(-1)]).toEqual(['site-key', [true]]);
  });

  it('says what passes through the server, who writes the reading, and what is kept', async () => {
    await path();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await expect
      .element(
        page.getByText(
          'Your chart, your question and any places you name pass through our server to Anthropic or OpenAI, which writes the reading under its API terms, and aren’t kept. We keep a hashed email and the date for 30 days, a hashed internet address for the day, and a hash of the chart for 7 days.',
          { exact: false },
        ),
      )
      .toBeVisible();
  });

  it('links what passes through the server to the server’s own code, which anyone can read', async () => {
    // #given the free path opened
    await path();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    // #then its note links to the Worker's free-reading code
    await expect
      .element(page.getByRole('link', { name: 'Read the server’s code' }))
      .toHaveAttribute('href', 'https://github.com/momentmaker/yuhd/tree/main/apps/web/worker/free');
  });

  it('sends a code with Turnstile’s answer, then asks for the code, saying it holds a reading only if the address can have one', async () => {
    const { asked } = await path();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect
      .element(
        page.getByText(
          'If this address can have a free reading, a code is on its way to ana@example.com, holding one for you until 5:40 am. If it had one in the last 30 days, the email says when its next opens.',
        ),
      )
      .toBeVisible();
    await expect.element(page.getByLabelText('The code')).toHaveFocus();
    expect(asked).toEqual([{ email: 'ana@example.com', turnstile: 'site-key-answer-0' }]);
  });

  it('asks Turnstile for a fresh answer after each code, as each answer is good once', async () => {
    const { asked, renew } = await path({ code: [{ ok: false, refusal: { kind: 'send' } }, HELD] });
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect
      .element(page.getByText('The code couldn’t be sent to that address. Check it and try again.'))
      .toBeVisible();
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect.element(page.getByLabelText('The code')).toBeVisible();
    expect([renew.mock.calls.length, asked.map((a) => a.turnstile)]).toEqual([
      2,
      ['site-key-answer-0', 'site-key-answer-1'],
    ]);
  });

  it('words a code refusal under the button that asked', async () => {
    await path({ code: [{ ok: false, refusal: { kind: 'disposable' } }] });
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@mailinator.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('That address looks like a throwaway one. Use one you’ll keep.');
  });

  it('says when Turnstile’s check couldn’t run, sending nothing', async () => {
    const { askCode } = await path({ checkFails: true });
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('The check that keeps robots out couldn’t run. Try again.');
    expect(askCode).not.toHaveBeenCalled();
  });

  it('checks the code with the address it was sent to, and hands the verified reading to the page', async () => {
    const { verifyCode, onverified } = await path();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await page.getByLabelText('The code').fill('123456');
    await page.getByRole('button', { name: 'Write my reading' }).click();
    await vi.waitFor(() => expect(onverified).toHaveBeenCalledWith(TOKEN));
    expect(verifyCode).toHaveBeenCalledWith('ana@example.com', '123456');
  });

  it('words a wrong code with its tries left', async () => {
    await path({ verify: { ok: false, refusal: { kind: 'wrong-code', triesLeft: 4 } } });
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await page.getByLabelText('The code').fill('000000');
    await page.getByRole('button', { name: 'Write my reading' }).click();
    await expect.element(page.getByRole('alert')).toHaveTextContent('That isn’t the code. 4 tries left.');
  });

  it('lets the visitor go back to use another address', async () => {
    await path();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@exmaple.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await page.getByRole('button', { name: 'Use another address' }).click();
    await expect.element(page.getByLabelText('Your email')).toHaveValue('ana@exmaple.com');
  });

  it('offers to write a held reading again after it couldn’t start, with why', async () => {
    const { onwrite } = await path({
      held: TOKEN,
      problem: 'The reading couldn’t start. Try again: it stays held for you for 10 minutes.',
    });
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('The reading couldn’t start. Try again: it stays held for you for 10 minutes.');
    await page.getByRole('button', { name: 'Write it again' }).click();
    expect(onwrite).toHaveBeenCalled();
  });

  it('can be used by keyboard alone, from asking to the code', async () => {
    await path();
    page.getByRole('button', { name: 'Ask for a free reading' }).element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByLabelText('Your email')).toHaveFocus();
    await userEvent.keyboard('ana@example.com{Enter}');
    await expect.element(page.getByLabelText('The code')).toHaveFocus();
  });

  it('marks the code field only when the code itself was wrong, not when another code is refused (the finish review)', async () => {
    await path({ code: [HELD, { ok: false, refusal: { kind: 'too-many' } }] });
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await page.getByRole('button', { name: 'Send another code' }).click();
    await expect.element(page.getByRole('alert')).toBeVisible();
    await expect.element(page.getByLabelText('The code')).toHaveAttribute('aria-invalid', 'false');
  });

  it('marks the code field, and points it at why, when the code was wrong', async () => {
    await path({ verify: { ok: false, refusal: { kind: 'wrong-code', triesLeft: 4 } } });
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await page.getByLabelText('The code').fill('000000');
    await page.getByRole('button', { name: 'Write my reading' }).click();
    await expect.element(page.getByLabelText('The code')).toHaveAttribute('aria-invalid', 'true');
    await expect
      .element(page.getByLabelText('The code'))
      .toHaveAccessibleDescription('That isn’t the code. 4 tries left.');
  });

  it('says, when another code is asked for too soon, that the one sent still works (the final review)', async () => {
    await path({ code: [HELD, { ok: false, refusal: { kind: 'too-many' } }] });
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    await page.getByRole('button', { name: 'Send another code' }).click();
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent(
        'Another code can be sent a minute after the last, up to three in all. The one already sent works until 5:40 am.',
      );
  });

  it('names the mistyped address when the visitor uses another, so its hold can go (a deferred minor)', async () => {
    // #given a code sent to a mistyped address
    const { askCode } = await path();
    await page.getByRole('button', { name: 'Ask for a free reading' }).click();
    await page.getByLabelText('Your email').fill('anna@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    // #when the visitor uses another address
    await page.getByRole('button', { name: 'Use another address' }).click();
    await page.getByLabelText('Your email').fill('ana@example.com');
    await page.getByRole('button', { name: 'Send me a code' }).click();
    // #then the new request names the address it replaces
    await expect.poll(() => askCode.mock.calls.at(-1)?.[2]).toBe('anna@example.com');
  });
});
