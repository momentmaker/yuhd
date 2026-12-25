export type Route = { kind: 'moved'; location: string } | { kind: 'gone' } | { kind: 'sky' } | { kind: 'not-found' };

/** Old-site pages with a direct new home. */
const MOVED: Readonly<Record<string, string>> = {
  '/jyotish': '/#jyotish',
  '/human-design': '/#human-design',
  '/bazi': '/#bazi',
};

/**
 * The old site's paths (yuhd-archive routes and its last sitemap, 2026-12-18). An entry ending in "/" covers itself
 * and everything under it, one ending in "/*" only what is under it, and any other entry matches exactly. The old
 * `/reading` is the new reading page, served as a static file, so only what was under it is gone.
 */
const GONE: readonly string[] = [
  '/lives',
  '/anthony-bourdain/',
  '/david-bowie/',
  '/prince/',
  '/yogananda/',
  '/intake',
  '/confirm',
  '/chat',
  '/reading/*',
  '/login',
  '/privacy',
  '/auth/',
  '/internal/',
  '/api/',
  '/fonts/',
  '/og-image.png',
  '/og-image.svg',
  '/chiefrubberduck.gif',
  '/chiefrubberduck.png',
  '/apple-icon.png',
];

export function routeFor(pathname: string): Route {
  const path = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (path === '/sky.svg') return { kind: 'sky' };
  const moved = MOVED[path];
  if (moved) return { kind: 'moved', location: moved };
  const gone = GONE.some((entry) => {
    if (entry.endsWith('/*')) return path.startsWith(entry.slice(0, -1));
    return entry.endsWith('/') ? `${path}/`.startsWith(entry) : path === entry;
  });
  return gone ? { kind: 'gone' } : { kind: 'not-found' };
}
