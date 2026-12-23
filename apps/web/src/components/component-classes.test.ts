import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Classes components take from the site on purpose: the brand link, the screen-reader utility, the Ember pill. */
const SHARED: ReadonlySet<string> = new Set(['brand', 'visually-hidden', 'go']);
const HERE = new URL('.', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, HERE), 'utf8');

function siteClasses(css: string): Set<string> {
  const selectors = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\{[^{}]*\}/g, '{}');
  return new Set([...selectors.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? ''));
}

/** The classes a component's markup gives: written out, by directive, or named in quotes inside an expression. */
function markupClasses(source: string): string[] {
  const markup = source.replace(/<script[\s\S]*?<\/script>/, '').replace(/<style[\s\S]*?<\/style>/, '');
  const attributes = [...markup.matchAll(/\bclass="([^"]*)"/g)].flatMap((m) => (m[1] ?? '').split(/\s+/));
  const directives = [...markup.matchAll(/\bclass:([a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? '');
  const expressions = [...markup.matchAll(/\bclass=\{([^}]*)\}/g)].flatMap((m) =>
    [...(m[1] ?? '').matchAll(/'([^']*)'/g)].flatMap((quoted) => (quoted[1] ?? '').split(/\s+/)),
  );
  return [...attributes, ...directives, ...expressions].filter((name) => name !== '');
}

describe('component classes', () => {
  it('never reuse a class the site-wide stylesheet defines, except the three shared on purpose', () => {
    // #given every Svelte component, in every folder, and the classes global.css styles
    const site = siteClasses(read('../styles/global.css'));
    const files = (readdirSync(HERE, { recursive: true }) as string[]).filter((name) => name.endsWith('.svelte'));
    expect([site.has('actions'), files.some((file) => file.startsWith('reading'))]).toEqual([true, true]);
    // #then none gives an element a class global.css also styles, whose rules would reach into it
    const clashes = files.flatMap((file) =>
      [...new Set(markupClasses(read(file)))]
        .filter((name) => site.has(name) && !SHARED.has(name))
        .map((name) => `${file}: .${name}`),
    );
    expect(clashes).toEqual([]);
  });

  it('reads a class named inside an expression, as Copy prompt takes its own', () => {
    expect(markupClasses(`<button class={quiet ? 'quiet' : 'go now'}>Copy</button>`)).toEqual(['quiet', 'go', 'now']);
  });
});
