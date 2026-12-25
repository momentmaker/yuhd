import { describe, expect, it } from 'vitest';
import { ANALYTICS_ORIGIN } from './analytics.ts';
import { presetOrigins } from './reading/own-key/presets.ts';
import { contentSecurityPolicy, SECURITY_HEADERS, TURNSTILE_ORIGIN } from './security-headers.ts';

describe('content security policy', () => {
  it('allows the engine, Umami and nothing inline by default', () => {
    const csp = contentSecurityPolicy();
    expect(csp).toContain(`script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN}`);
    expect(csp).toContain(`connect-src 'self' ${ANALYTICS_ORIGIN} `);
    expect(csp).toContain("worker-src 'self'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe-inline');
  });

  it('connects to the providers in the presets file and nowhere else beyond itself and Umami (spec §7)', () => {
    const connect = contentSecurityPolicy()
      .split('; ')
      .find((rule) => rule.startsWith('connect-src '));
    expect(connect?.split(' ').slice(1)).toEqual(["'self'", ANALYTICS_ORIGIN, ...presetOrigins()]);
  });

  it('quotes inline hashes into script-src and style-src', () => {
    const csp = contentSecurityPolicy({ scripts: ['sha256-abc='], styles: ['sha256-def='] });
    expect(csp).toContain(`script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN} ${TURNSTILE_ORIGIN} 'sha256-abc='`);
    expect(csp).toContain("style-src 'self' 'sha256-def='");
  });

  it('lets Turnstile’s script run and its check’s frame load, and no other frame (free-reading spec §6)', () => {
    const rules = contentSecurityPolicy().split('; ');
    expect([
      rules
        .find((rule) => rule.startsWith('script-src '))
        ?.split(' ')
        .includes(TURNSTILE_ORIGIN),
      rules.find((rule) => rule.startsWith('frame-src ')),
    ]).toEqual([true, `frame-src ${TURNSTILE_ORIGIN}`]);
  });

  it('sets HSTS without includeSubDomains and no referrer', () => {
    expect(SECURITY_HEADERS['Strict-Transport-Security']).toBe('max-age=31536000');
    expect(SECURITY_HEADERS['Referrer-Policy']).toBe('no-referrer');
  });
});
