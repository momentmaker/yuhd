import type { APIRoute } from 'astro';
import { masterPages } from '../lib/saints-and-sages/load';

/** The pages search engines may index: the home page, and the Saints & Sages index and its masters' pages. */
const PAGES: readonly string[] = [
  'https://yuhd.com/',
  'https://yuhd.com/saints-and-sages',
  ...masterPages().map((page) => `https://yuhd.com/saints-and-sages/${page.master.slug}`),
];

export const GET: APIRoute = () =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map(
      (loc) => `  <url><loc>${loc}</loc></url>`,
    ).join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
