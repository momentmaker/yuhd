import { headersFor } from './headers.ts';
import { routeFor } from './routes.ts';

export interface Env {
  ASSETS: { fetch(input: Request | URL | string): Promise<Response> };
}

/** Runs only for requests no static file matched. */
export async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const route = routeFor(url.pathname);
  if (route.kind === 'moved') {
    const headers = headersFor(null);
    headers.set('Location', new URL(route.location, url).toString());
    return new Response(null, { status: 301, headers });
  }
  const page = await env.ASSETS.fetch(new URL(route.kind === 'gone' ? '/gone' : '/404', url));
  return new Response(page.body, {
    status: route.kind === 'gone' ? 410 : 404,
    headers: headersFor(page.headers.get('Content-Type')),
  });
}

export default { fetch: handle };
