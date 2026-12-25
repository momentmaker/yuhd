import { describe, expect, it } from 'vitest';
import { type Env, handle } from './index.ts';
import { routeFor } from './routes.ts';

function fakeEnv(): { env: Env; fetched: string[] } {
  const fetched: string[] = [];
  const env: Env = {
    ASSETS: {
      fetch: async (input) => {
        const url = input instanceof Request ? input.url : String(input);
        fetched.push(new URL(url).pathname);
        return new Response('<!doctype html><title>page</title>', {
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      },
    },
  };
  return { env, fetched };
}

const navigate = (path: string): Request =>
  new Request(`https://yuhd.com${path}`, { headers: { 'Sec-Fetch-Mode': 'navigate' } });

describe('the free-reading API (free-reading spec §3)', () => {
  it('answers its status as unavailable while free readings are switched off, without reaching a ledger', async () => {
    const { env } = fakeEnv();
    const response = await handle(new Request('https://yuhd.com/api/free/status'), env);
    expect([response.status, await response.json()]).toEqual([
      200,
      { available: false, open: 0, next: null, paused: false },
    ]);
  });

  it('fails with the problem named when free readings are switched on without their secrets', async () => {
    const { env } = fakeEnv();
    const on = { ...env, FREE_ENABLED: 'true', FREE_LEDGER: {} as NonNullable<Env['FREE_LEDGER']> };
    await expect(handle(new Request('https://yuhd.com/api/free/status'), on)).rejects.toThrow(
      'free readings need these secrets set',
    );
  });

  it('fails with the problem named when free readings are switched on without Turnstile’s site key', async () => {
    const { env } = fakeEnv();
    const secrets = {
      ANTHROPIC_API_KEY: 'a',
      OPENAI_API_KEY: 'o',
      TURNSTILE_SECRET: 't',
      RESEND_API_KEY: 'r',
      FREE_TOKEN_SECRET: 's',
      FREE_EMAIL_PEPPER: 'p',
    };
    const on = { ...env, ...secrets, FREE_ENABLED: 'true', FREE_LEDGER: {} as NonNullable<Env['FREE_LEDGER']> };
    await expect(handle(new Request('https://yuhd.com/api/free/status'), on)).rejects.toThrow(
      'free readings need TURNSTILE_SITE_KEY',
    );
  });

  it('still answers the old site’s other API paths as gone', async () => {
    const { env } = fakeEnv();
    expect((await handle(navigate('/api/chat'), env)).status).toBe(410);
  });
});

describe('routeFor', () => {
  it.each([
    ['/lives', 'gone'],
    ['/anthony-bourdain', 'gone'],
    ['/david-bowie', 'gone'],
    ['/prince', 'gone'],
    ['/prince/', 'gone'],
    ['/prince/hero', 'gone'],
    ['/prince/opengraph-image', 'gone'],
    ['/david-bowie/twitter-image', 'gone'],
    ['/anthony-bourdain/hero', 'gone'],
    ['/yogananda', 'gone'],
    ['/yogananda/opengraph-image', 'gone'],
    ['/intake', 'gone'],
    ['/reading/print', 'gone'],
    ['/reading', 'not-found'],
    ['/readings', 'not-found'],
    ['/auth/read', 'gone'],
    ['/api/intake/start', 'gone'],
    ['/og-image.png', 'gone'],
    ['/princess', 'not-found'],
    ['/princes/hero', 'not-found'],
    ['/david-bowies', 'not-found'],
    ['/lives/hero', 'not-found'],
    ['/apiary', 'not-found'],
    ['/nowhere', 'not-found'],
  ])('%s is %s', (path, kind) => {
    expect(routeFor(path).kind).toBe(kind);
  });

  it('sends the three tradition pages to their sections on the home page', () => {
    expect(routeFor('/jyotish')).toEqual({ kind: 'moved', location: '/#jyotish' });
    expect(routeFor('/human-design/')).toEqual({ kind: 'moved', location: '/#human-design' });
    expect(routeFor('/bazi')).toEqual({ kind: 'moved', location: '/#bazi' });
  });
});

describe('the Worker', () => {
  it('answers an old page 410 with the gone page and the security headers', async () => {
    const { env, fetched } = fakeEnv();
    const response = await handle(navigate('/prince?from=prince-x'), env);
    expect(response.status).toBe(410);
    expect(fetched).toEqual(['/gone']);
    expect(response.headers.get('Content-Type')).toBe('text/html; charset=utf-8');
    expect(response.headers.get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(response.headers.get('Referrer-Policy')).toBe('no-referrer');
  });

  it("answers an old celebrity page's image 410 with the gone page", async () => {
    const { env, fetched } = fakeEnv();
    const response = await handle(navigate('/prince/opengraph-image'), env);
    expect(response.status).toBe(410);
    expect(fetched).toEqual(['/gone']);
  });

  it('answers an unknown path 404 with the 404 page', async () => {
    const { env, fetched } = fakeEnv();
    const response = await handle(navigate('/nowhere'), env);
    expect(response.status).toBe(404);
    expect(fetched).toEqual(['/404']);
  });

  it('redirects /bazi to the BaZi section with 301', async () => {
    const { env, fetched } = fakeEnv();
    const response = await handle(navigate('/bazi'), env);
    expect(response.status).toBe(301);
    expect(response.headers.get('Location')).toBe('https://yuhd.com/#bazi');
    expect(fetched).toEqual([]);
  });
});

describe('the README’s live sky (/sky.svg)', () => {
  it('is an SVG that a proxy must ask for again each time, so a README shows the sky as it is now', async () => {
    const { env, fetched } = fakeEnv();
    const response = await handle(new Request('https://yuhd.com/sky.svg'), env);
    expect([
      response.status,
      response.headers.get('Content-Type'),
      response.headers.get('Cache-Control'),
      (await response.text()).startsWith('<svg xmlns="http://www.w3.org/2000/svg"'),
      fetched,
    ]).toEqual([200, 'image/svg+xml; charset=utf-8', 'no-cache', true, []]);
  });

  it('may use its own inline styles and nothing else, when opened as a page', async () => {
    const response = await handle(new Request('https://yuhd.com/sky.svg'), fakeEnv().env);
    expect(response.headers.get('Content-Security-Policy')).toBe("default-src 'none'; style-src 'unsafe-inline'");
  });
});
