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

const words = (text: string): string[] => text.split(/\s+/).filter((name) => name !== '');

/** The text inside the braces that open at `open`, braces nested inside it included. */
function braced(text: string, open: number): string {
  let depth = 0;
  for (let at = open; at < text.length; at++) {
    if (text[at] === '{') depth += 1;
    if (text[at] === '}') depth -= 1;
    if (depth === 0) return text.slice(open + 1, at);
  }
  return text.slice(open + 1);
}

/** The classes an expression names: an object form's keys, or else its strings, in any quotes, a template's fixed words. */
function expressionClasses(expression: string): string[] {
  const body = expression.trim();
  if (body.startsWith('{')) {
    const keys = /(?:^|[{,])\s*(?:'([^']*)'|"([^"]*)"|([A-Za-z_$][\w$-]*))\s*:/g;
    return [...body.matchAll(keys)].flatMap((m) => words(m[1] ?? m[2] ?? m[3] ?? ''));
  }
  const strings = /'([^']*)'|"([^"]*)"|`([^`]*)`/g;
  return [...body.matchAll(strings)].flatMap((m) => words(m[1] ?? m[2] ?? (m[3] ?? '').replace(/\$\{[^}]*\}/g, ' ')));
}

/** The classes a component's markup gives: written out, by directive, or named inside an expression, in any form. */
function markupClasses(source: string): string[] {
  const markup = source.replace(/<script[\s\S]*?<\/script>/, '').replace(/<style[\s\S]*?<\/style>/, '');
  const attributes = [...markup.matchAll(/\bclass="([^"]*)"/g)].flatMap((m) => {
    const value = m[1] ?? '';
    const inside = [...value.matchAll(/\{([^{}]*)\}/g)].flatMap((part) => expressionClasses(part[1] ?? ''));
    return [...words(value.replace(/\{[^{}]*\}/g, ' ')), ...inside];
  });
  const directives = [...markup.matchAll(/\bclass:([a-zA-Z][\w-]*)/g)].map((m) => m[1] ?? '');
  const expressions = [...markup.matchAll(/\bclass=\{/g)].flatMap((m) =>
    expressionClasses(braced(markup, (m.index ?? 0) + 'class='.length)),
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

  it('reads classes named in double quotes and in the fixed words of a template', () => {
    const source = `<p class={lit ? "lit" : \`dim \${tone}\`}>x</p>`;
    expect(markupClasses(source)).toEqual(['lit', 'dim']);
  });

  it('reads the classes an expression inside a written-out class attribute adds', () => {
    expect(markupClasses(`<li class="row {open ? 'open' : ''}">x</li>`)).toEqual(['row', 'open']);
  });

  it("reads Svelte 5's object and list forms, keys and all, past the braces inside them", () => {
    const source = `<b class={{ quiet: muted, 'go-now': true }}>x</b><i class={['pill', on && "lit"]}>y</i>`;
    expect(markupClasses(source)).toEqual(['quiet', 'go-now', 'pill', 'lit']);
  });
});
