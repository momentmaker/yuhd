import { presetOrigins } from './reading/own-key/presets.ts';

export const ANALYTICS_ORIGIN = 'https://analytics.walktalkmeditate.org';
export const UMAMI_WEBSITE_ID = 'eb1b5920-d138-4b0a-b110-8b5ab11bc090';
/** Turnstile's origin (free-reading spec §6): its script, loaded only when the free path opens, and its check's frame. */
export const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';

export type InlineHashes = { scripts: readonly string[]; styles: readonly string[] };

/**
 * The site's one Content Security Policy (spec section 7.2), with the build's inline hashes when there are any. The
 * page may connect to itself, Umami, and the own-key providers' origins, built from the presets file so the two can't
 * drift apart (3b spec §7); it may run Turnstile's script and frame its check, and frame nothing else.
 */
export function contentSecurityPolicy(inline: InlineHashes = { scripts: [], styles: [] }): string {
  const quoted = (hashes: readonly string[]): string => hashes.map((hash) => ` '${hash}'`).join('');
  return [
    "default-src 'self'",
    `script-src 'self' 'wasm-unsafe-eval' ${ANALYTICS_ORIGIN} ${TURNSTILE_ORIGIN}${quoted(inline.scripts)}`,
    `frame-src ${TURNSTILE_ORIGIN}`,
    "worker-src 'self'",
    ['connect-src', "'self'", ANALYTICS_ORIGIN, ...presetOrigins()].join(' '),
    "img-src 'self' data:",
    `style-src 'self'${quoted(inline.styles)}`,
    "font-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'Strict-Transport-Security': 'max-age=31536000',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};
