import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Classes chart components take from the site on purpose: the brand link, the screen-reader utility, the Ember pill. */
const SHARED: ReadonlySet<string> = new Set(['brand', 'visually-hidden', 'go']);
const HERE = new URL('.', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, HERE), 'utf8');

function siteClasses(css: string): Set<string> {
  const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^{}]*\}/g, '{}');
  return new Set([...selectors.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? ''));
}

function markupClasses(source: string): string[] {
  const markup = source.replace(/<script[\s\S]*?<\/script>/, '').replace(/<style[\s\S]*?<\/style>/, '');
  const attributes = [...markup.matchAll(/\bclass="([^"]*)"/g)].flatMap((m) => (m[1] ?? '').split(/\s+/));
  const directives = [...markup.matchAll(/\bclass:([a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? '');
  return [...attributes, ...directives].filter((name) => name !== '');
}

describe('chart component classes', () => {
  it('never reuse a class the site-wide stylesheet defines, except the three shared on purpose', () => {
    const site = siteClasses(read('../../styles/global.css'));
    const files = readdirSync(HERE).filter((name) => name.endsWith('.svelte'));
    expect(site.has('threads')).toBe(true);
    expect(files.length).toBeGreaterThan(0);
    const clashes = files.flatMap((file) =>
      markupClasses(read(file))
        .filter((name) => site.has(name) && !SHARED.has(name))
        .map((name) => `${file}: .${name}`),
    );
    expect(clashes).toEqual([]);
  });
});
