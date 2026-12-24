import { contentSecurityPolicy, SECURITY_HEADERS } from '../src/lib/security-headers.ts';

/** _headers covers static assets only, so the Worker's own responses carry the security headers themselves. */
export function headersFor(contentType: string | null): Headers {
  const headers = new Headers(SECURITY_HEADERS);
  headers.set('Content-Security-Policy', contentSecurityPolicy());
  headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  if (contentType) headers.set('Content-Type', contentType);
  return headers;
}
