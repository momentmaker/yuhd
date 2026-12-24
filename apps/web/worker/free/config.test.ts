import { describe, expect, it } from 'vitest';
import { freeConfig, freeSecrets } from './config.ts';

describe('freeConfig', () => {
  it('reads nothing set as free readings switched off, eight a day, three follow-ups, Opus at medium effort', () => {
    // #given a Worker with no free-reading variables
    const config = freeConfig({});
    // #then free readings are off, and the rest takes the spec's values
    expect(config).toEqual({
      enabled: false,
      perDay: 8,
      followUps: 3,
      anthropic: { model: 'claude-opus-5-5', effort: 'medium', base: 'https://api.anthropic.com/v1' },
      openai: { model: null, base: 'https://api.openai.com/v1' },
      emailFrom: 'yuhd <code@yuhd.com>',
      resendBase: 'https://api.resend.com',
      turnstileBase: 'https://challenges.cloudflare.com',
      turnstileSiteKey: '',
    });
  });

  it('switches free readings on only for the exact word true', () => {
    expect([freeConfig({ FREE_ENABLED: 'true' }).enabled, freeConfig({ FREE_ENABLED: 'yes' }).enabled]).toEqual([
      true,
      false,
    ]);
  });

  it('takes the OpenAI model the evals chose, and the effort they chose for Claude', () => {
    const config = freeConfig({ FREE_OPENAI_MODEL: 'gpt-6.2-sol', FREE_ANTHROPIC_EFFORT: 'high' });
    expect([config.openai.model, config.anthropic.effort]).toEqual(['gpt-6.2-sol', 'high']);
  });

  it('takes up to one slot a minute, as the end-to-end tests run it', () => {
    expect(freeConfig({ FREE_PER_DAY: '1440' }).perDay).toBe(1440);
  });

  it('refuses a daily count that is not a whole number from 1 to 1440, naming the variable', () => {
    expect(() => freeConfig({ FREE_PER_DAY: '0' })).toThrow(
      'FREE_PER_DAY is "0": it must be a whole number from 1 to 1440',
    );
  });

  it('refuses an effort Claude has no level for, naming the variable', () => {
    expect(() => freeConfig({ FREE_ANTHROPIC_EFFORT: 'huge' })).toThrow(
      'FREE_ANTHROPIC_EFFORT is "huge": it must be one of low, medium, high, xhigh, max',
    );
  });
});

describe('freeSecrets', () => {
  it('names every secret that is not set', () => {
    expect(() => freeSecrets({ ANTHROPIC_API_KEY: 'a', OPENAI_API_KEY: 'o', TURNSTILE_SECRET: 't' })).toThrow(
      'free readings need these secrets set: RESEND_API_KEY, FREE_TOKEN_SECRET, FREE_EMAIL_PEPPER',
    );
  });

  it('gives the six secrets when all are set', () => {
    const all = {
      ANTHROPIC_API_KEY: 'a',
      OPENAI_API_KEY: 'o',
      TURNSTILE_SECRET: 't',
      RESEND_API_KEY: 'r',
      FREE_TOKEN_SECRET: 's',
      FREE_EMAIL_PEPPER: 'p',
    };
    expect(freeSecrets({ ...all, OTHER: 'x' } as typeof all)).toEqual(all);
  });
});
