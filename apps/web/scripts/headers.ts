import { createHash } from 'node:crypto';
import { contentSecurityPolicy, SECURITY_HEADERS } from '../src/lib/security-headers.ts';

export type PageInspection = { scripts: string[]; styles: string[]; problems: string[] };

const JS_TYPES = new Set(['', 'module', 'text/javascript', 'application/javascript']);
const MAX_LINE = 2000;
const WORKER_PAGES: readonly string[] = ['404.html', 'gone.html'];

export function sha256(text: string): string {
  return `sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}`;
}

export function inspectHtml(html: string, file: string): PageInspection {
  const scripts: string[] = [];
  for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    const attrs = match[1] ?? '';
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const type = /\btype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1]?.toLowerCase() ?? '';
    if (JS_TYPES.has(type)) scripts.push(sha256(match[2] ?? ''));
  }
  const styles = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => sha256(match[1] ?? ''));
  const problems: string[] = [];
  if (/<[a-z][^>]*\sstyle\s*=/i.test(html))
    problems.push(`${file}: an inline style attribute (CSP blocks it; use a class)`);
  if (/<[a-z][^>]*\son[a-z]+\s*=/i.test(html)) problems.push(`${file}: an inline event handler attribute`);
  if (/\b(?:href|src)\s*=\s*["']\s*javascript:/i.test(html)) problems.push(`${file}: a javascript: URL`);
  return { scripts, styles, problems };
}

export function inspectCss(css: string, file: string): string[] {
  const dataFont = /url\(\s*["']?data:(?:font\/|application\/(?:x-)?font)[^)]*\)/i;
  const dataByExtension = /url\(\s*["']?data:[^)]*\.(?:woff2?|ttf|otf)["']?\s*\)/i;
  return dataFont.test(css) || dataByExtension.test(css) ? [`${file}: a data: font URL (CSP font-src blocks it)`] : [];
}

/** The Worker sends the 404 and gone pages with a policy that has no hashes, so they may not need any. */
export function workerPagesProblems(pages: Readonly<Record<string, PageInspection>>): string[] {
  return WORKER_PAGES.flatMap((file) => {
    const page = pages[file];
    if (!page || (page.scripts.length === 0 && page.styles.length === 0)) return [];
    return [`${file}: has an inline script or style, but the Worker serves it with a policy that has no hashes`];
  });
}

export function renderHeaders(pages: readonly PageInspection[]): string {
  const scripts = [...new Set(pages.flatMap((page) => page.scripts))].sort();
  const styles = [...new Set(pages.flatMap((page) => page.styles))].sort();
  const lines = ['/*', `  Content-Security-Policy: ${contentSecurityPolicy({ scripts, styles })}`];
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) lines.push(`  ${name}: ${value}`);
  lines.push('', '/_astro/*', '  Cache-Control: public, max-age=31536000, immutable');
  lines.push('', '/engine/*', '  Cache-Control: public, max-age=31536000, immutable', '');
  const tooLong = lines.find((line) => line.length > MAX_LINE);
  if (tooLong) throw new Error(`a _headers line is over ${MAX_LINE} characters: ${tooLong.slice(0, 80)}...`);
  return lines.join('\n');
}
