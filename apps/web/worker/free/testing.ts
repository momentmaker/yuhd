import { DatabaseSync } from 'node:sqlite';
import exactJson from '../../src/lib/chart/fixtures/exact.json';
import exactTimingJson from '../../src/lib/reading/fixtures/exact-timing-1y.json';
import { type FreeSecrets, freeConfig } from './config.ts';
import { Ledger } from './ledger.ts';
import { type FreeDeps, handleFree } from './routes.ts';
import type { Sql, SqlRow } from './sql.ts';

/** An in-memory SQLite database shaped like a Durable Object's `ctx.storage.sql`, for the ledger's tests. */
export function memorySql(): Sql {
  const db = new DatabaseSync(':memory:');
  return {
    exec: <T extends SqlRow>(query: string, ...bindings: (string | number | null)[]) => {
      const rows = db.prepare(query).all(...bindings) as T[];
      return { toArray: () => rows };
    },
  };
}

/** The chart data the reading page sends, for the Tokyo test chart. */
export const TOKYO_CHART = {
  envelope: exactJson,
  timing: exactTimingJson,
  request: { ticks: ['gifts'], voice: 'gentle', question: '', child: false },
  age: 35,
  today: '2026-12-18',
  timeZone: 'UTC',
  conventions: {},
  returning: false,
};

export const TEST_SECRETS: FreeSecrets = {
  ANTHROPIC_API_KEY: 'sk-ant-server',
  OPENAI_API_KEY: 'sk-openai-server',
  TURNSTILE_SECRET: 'turnstile-secret',
  RESEND_API_KEY: 're_test',
  FREE_TOKEN_SECRET: 'token-secret',
  FREE_EMAIL_PEPPER: 'pepper',
};

/** A provider's streamed answer, as Claude writes one: its words, then its end. */
export function anthropicAnswer(text: string): Response {
  const delta = { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } };
  const body = [
    'event: message_start\ndata: {"type":"message_start"}\n\n',
    `event: content_block_delta\ndata: ${JSON.stringify(delta)}\n\n`,
    'event: message_stop\ndata: {"type":"message_stop"}\n\n',
  ].join('');
  return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
}

/** A provider refusing a request, as its API answers one. */
export const providerError = (status: number, body: unknown): Response => Response.json(body, { status });

export type Sent = { from: string; to: string[]; subject: string; text: string; authorization: string | null };

type HarnessOptions = {
  enabled?: boolean;
  openaiModel?: string;
  now?: string;
  turnstile?: boolean;
  resendOk?: boolean;
  /** How the provider answers each request for a reply. */
  provider?: (request: Request) => Response | Promise<Response>;
};

/**
 * The free routes with a real ledger over in-memory SQLite, and Turnstile, Resend and the providers faked: what each
 * was sent is kept, and the clock moves only when a test moves it.
 */
export function freeHarness(options: HarnessOptions = {}) {
  let nowMs = Date.parse(options.now ?? '2026-12-24T10:30:00Z');
  const sent: Sent[] = [];
  const asked: unknown[] = [];
  const pending: Promise<unknown>[] = [];
  const config = freeConfig({
    FREE_ENABLED: options.enabled === false ? 'false' : 'true',
    FREE_OPENAI_MODEL: options.openaiModel ?? '',
    // Cloudflare's always-passing test site key.
    TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
  });
  const ledger = new Ledger(memorySql(), {
    perDay: config.perDay,
    followUps: config.followUps,
    anthropicModel: config.anthropic.model,
    openaiModel: config.openai.model,
  });
  const fetcher = async (request: Request): Promise<Response> => {
    if (request.url.endsWith('/turnstile/v0/siteverify')) return Response.json({ success: options.turnstile ?? true });
    if (request.url.endsWith('/emails')) {
      const body = (await request.json()) as Omit<Sent, 'authorization'>;
      sent.push({ ...body, authorization: request.headers.get('authorization') });
      return options.resendOk === false ? new Response('down', { status: 500 }) : Response.json({ id: 'email-1' });
    }
    asked.push(await request.clone().json());
    return (options.provider ?? (() => anthropicAnswer('The core of it.')))(request);
  };
  const deps: FreeDeps = {
    ledger,
    config,
    secrets: TEST_SECRETS,
    fetch: fetcher,
    now: () => nowMs,
    waitUntil: (work) => {
      pending.push(work);
    },
  };
  const call = (path: string, body?: unknown, headers: Record<string, string> = {}): Promise<Response> =>
    handleFree(
      new Request(`https://yuhd.com/api/free/${path}`, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { origin: 'https://yuhd.com', 'content-type': 'application/json', ...headers },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      }),
      deps,
    );
  return {
    deps,
    sent,
    asked,
    ledger,
    call,
    advance: (ms: number) => {
      nowMs += ms;
    },
    /** Waits for the work kept alive after each response: reading along each stream to its end. */
    settled: () => Promise.all(pending),
    /** The six digits of the last code sent. */
    lastCode: () => sent.at(-1)?.text.match(/\d{6}/)?.[0] ?? '',
  };
}
