/** How hard Claude thinks before it writes (the free path's effort, chosen by the evals: spec §5, §9). */
export type Effort = 'low' | 'medium' | 'high' | 'xhigh' | 'max';
export type Provider = 'anthropic' | 'openai';

/** Free readings as the operator configures them (spec §7); nothing here can be changed by a visitor. */
export type FreeConfig = {
  enabled: boolean;
  perDay: number;
  followUps: number;
  anthropic: { model: string; effort: Effort; base: string };
  /** `model` is null until the evals choose one; its slots go to Claude until then (spec §1.1). */
  openai: { model: string | null; base: string };
  emailFrom: string;
  resendBase: string;
  turnstileBase: string;
  /** Turnstile's site key: public, given to the page with the status, so the page needs no rebuild (spec §7). */
  turnstileSiteKey: string;
};

/** The Worker's free-reading variables, as wrangler.jsonc and the dashboard give them: every value a string. */
export type FreeVars = {
  FREE_ENABLED?: string;
  FREE_PER_DAY?: string;
  FREE_FOLLOW_UPS?: string;
  FREE_ANTHROPIC_MODEL?: string;
  FREE_ANTHROPIC_EFFORT?: string;
  FREE_OPENAI_MODEL?: string;
  FREE_EMAIL_FROM?: string;
  ANTHROPIC_BASE?: string;
  OPENAI_BASE?: string;
  RESEND_BASE?: string;
  TURNSTILE_BASE?: string;
  TURNSTILE_SITE_KEY?: string;
};

/** The Worker's free-reading secrets (spec §7), set with `wrangler secret put`. */
export type FreeSecrets = {
  ANTHROPIC_API_KEY: string;
  OPENAI_API_KEY: string;
  TURNSTILE_SECRET: string;
  RESEND_API_KEY: string;
  FREE_TOKEN_SECRET: string;
  FREE_EMAIL_PEPPER: string;
};

const EFFORTS: readonly Effort[] = ['low', 'medium', 'high', 'xhigh', 'max'];
const SECRET_NAMES: readonly (keyof FreeSecrets)[] = [
  'ANTHROPIC_API_KEY',
  'OPENAI_API_KEY',
  'TURNSTILE_SECRET',
  'RESEND_API_KEY',
  'FREE_TOKEN_SECRET',
  'FREE_EMAIL_PEPPER',
];

function whole(name: string, value: string | undefined, fallback: number, least: number, most: number): number {
  if (value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < least || n > most) {
    throw new Error(`${name} is "${value}": it must be a whole number from ${least} to ${most}`);
  }
  return n;
}

/** Reads the free-reading variables, failing with the variable named when one isn't a value the Worker can use. */
export function freeConfig(vars: FreeVars): FreeConfig {
  const effort = vars.FREE_ANTHROPIC_EFFORT || 'medium';
  if (!(EFFORTS as readonly string[]).includes(effort)) {
    throw new Error(`FREE_ANTHROPIC_EFFORT is "${effort}": it must be one of ${EFFORTS.join(', ')}`);
  }
  return {
    enabled: vars.FREE_ENABLED === 'true',
    // Up to one a minute: the end-to-end tests run that many, so a slot is open at almost any time of day.
    perDay: whole('FREE_PER_DAY', vars.FREE_PER_DAY, 8, 1, 1440),
    followUps: whole('FREE_FOLLOW_UPS', vars.FREE_FOLLOW_UPS, 3, 0, 10),
    anthropic: {
      model: vars.FREE_ANTHROPIC_MODEL || 'claude-opus-5-5',
      effort: effort as Effort,
      base: vars.ANTHROPIC_BASE || 'https://api.anthropic.com/v1',
    },
    openai: { model: vars.FREE_OPENAI_MODEL || null, base: vars.OPENAI_BASE || 'https://api.openai.com/v1' },
    emailFrom: vars.FREE_EMAIL_FROM || 'yuhd <code@yuhd.com>',
    resendBase: vars.RESEND_BASE || 'https://api.resend.com',
    turnstileBase: vars.TURNSTILE_BASE || 'https://challenges.cloudflare.com',
    turnstileSiteKey: vars.TURNSTILE_SITE_KEY || '',
  };
}

/** The secrets free readings need, or an error naming every one that isn't set. */
export function freeSecrets(env: Partial<Record<keyof FreeSecrets, string>>): FreeSecrets {
  const missing = SECRET_NAMES.filter((name) => !env[name]);
  if (missing.length > 0) throw new Error(`free readings need these secrets set: ${missing.join(', ')}`);
  return Object.fromEntries(SECRET_NAMES.map((name) => [name, env[name]])) as FreeSecrets;
}
