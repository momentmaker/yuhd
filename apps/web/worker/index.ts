import type { DurableObjectNamespace } from 'cloudflare:workers';
import { type FreeSecrets, type FreeVars, freeConfig, freeSecrets } from './free/config.ts';
import type { FreeLedger } from './free/ledger-object.ts';
import { type FreeDeps, handleFree, type LedgerApi } from './free/routes.ts';
import { headersFor } from './headers.ts';
import { routeFor } from './routes.ts';
import { skyImage } from './sky-image.ts';

export interface Env extends FreeVars, Partial<FreeSecrets> {
  ASSETS: { fetch(input: Request | URL | string): Promise<Response> };
  /** The free readings' ledger (free-reading spec §4); absent in tests of the other routes. */
  FREE_LEDGER?: DurableObjectNamespace<FreeLedger>;
}

/** What the platform lends a request: work to finish after the response. */
export type Context = { waitUntil(work: Promise<unknown>): void };

/** A ledger for a Worker whose free readings are switched off: the routes never reach it. */
const NO_LEDGER = new Proxy({} as LedgerApi, {
  get: () => () => {
    throw new Error('free readings are switched off, so the ledger was not reached');
  },
});

/**
 * The free routes' needs, from the Worker's configuration. A variable the Worker can't use, a missing secret, or a
 * missing ledger binding while free readings are on, fails the request with the problem named (spec §7).
 */
function freeDeps(env: Env, context: Context | undefined): FreeDeps {
  const config = freeConfig(env);
  if (config.enabled && !env.FREE_LEDGER) throw new Error('free readings need the FREE_LEDGER Durable Object binding');
  const secrets = config.enabled ? freeSecrets(env) : null;
  if (config.enabled && !config.turnstileSiteKey)
    throw new Error("free readings need TURNSTILE_SITE_KEY, Turnstile's site key");
  const ledger: LedgerApi =
    config.enabled && env.FREE_LEDGER ? env.FREE_LEDGER.get(env.FREE_LEDGER.idFromName('free-ledger')) : NO_LEDGER;
  return {
    ledger,
    config,
    secrets,
    fetch: (request) => fetch(request),
    now: () => Date.now(),
    waitUntil: (work) => context?.waitUntil(work),
  };
}

/**
 * The README's live sky. GitHub's image proxy keeps an image until its headers say to ask again, so this one always
 * does; its policy lets it use its own inline styles when someone opens it as a page.
 */
function skyResponse(): Response {
  const headers = headersFor('image/svg+xml; charset=utf-8');
  headers.set('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
  headers.set('Cache-Control', 'no-cache');
  return new Response(skyImage(new Date()), { headers });
}

/** Runs only for requests no static file matched, and first for everything under /api/. */
export async function handle(request: Request, env: Env, context?: Context): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname.startsWith('/api/free/')) return handleFree(request, freeDeps(env, context));
  const route = routeFor(url.pathname);
  if (route.kind === 'moved') {
    const headers = headersFor(null);
    headers.set('Location', new URL(route.location, url).toString());
    return new Response(null, { status: 301, headers });
  }
  if (route.kind === 'sky') return skyResponse();
  const page = await env.ASSETS.fetch(new URL(route.kind === 'gone' ? '/gone' : '/404', url));
  return new Response(page.body, {
    status: route.kind === 'gone' ? 410 : 404,
    headers: headersFor(page.headers.get('Content-Type')),
  });
}

export default { fetch: handle };
