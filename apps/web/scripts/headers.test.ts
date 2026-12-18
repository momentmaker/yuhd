import { describe, expect, it } from 'vitest';
import { inspectCss, inspectHtml, renderHeaders, sha256, workerPagesProblems } from './headers.ts';

describe('inspectHtml', () => {
  it('hashes inline scripts and styles, and skips external and data scripts', () => {
    const html = [
      '<style>astro-island{display:contents}</style>',
      '<script type="module">window.x=1</script>',
      '<script src="/_astro/a.js"></script>',
      '<script type="application/ld+json">{"a":1}</script>',
    ].join('');
    expect(inspectHtml(html, 'index.html')).toEqual({
      scripts: [sha256('window.x=1')],
      styles: [sha256('astro-island{display:contents}')],
      problems: [],
    });
  });

  it('reports inline style attributes, event handlers and javascript: URLs', () => {
    const html =
      '<svg><circle style="fill:none"></circle></svg><button onclick="go()">x</button><a href="javascript:void 0">y</a>';
    expect(inspectHtml(html, 'p.html').problems).toEqual([
      'p.html: an inline style attribute (CSP blocks it; use a class)',
      'p.html: an inline event handler attribute',
      'p.html: a javascript: URL',
    ]);
  });

  it('does not mistake words in text for attributes', () => {
    expect(inspectHtml('<p>Read the online style guide: once="x"</p>', 'p.html').problems).toEqual([]);
  });
});

describe('renderHeaders', () => {
  it('writes one site-wide policy with every page hash, and long caching for hashed files', () => {
    const text = renderHeaders([
      { scripts: ['sha256-a='], styles: [], problems: [] },
      { scripts: ['sha256-a=', 'sha256-b='], styles: ['sha256-c='], problems: [] },
    ]);
    expect(text).toContain("'sha256-a=' 'sha256-b='");
    expect(text).toContain("style-src 'self' 'sha256-c='");
    expect(text).toContain('/_astro/*\n  Cache-Control: public, max-age=31536000, immutable');
    expect(text).toContain('/engine/*\n  Cache-Control: public, max-age=31536000, immutable');
    expect(text.split('\n').every((line) => line.length <= 2000)).toBe(true);
  });
});

describe('workerPagesProblems', () => {
  const clean = { scripts: [], styles: [], problems: [] };

  it('accepts a 404 and gone page with no inline script or style', () => {
    expect(workerPagesProblems({ '404.html': clean, 'gone.html': clean, 'index.html': clean })).toEqual([]);
  });

  it('rejects inline scripts or styles on the pages the Worker serves without hashes', () => {
    const problems = workerPagesProblems({
      '404.html': { scripts: ['sha256-a='], styles: [], problems: [] },
      'gone.html': { scripts: [], styles: ['sha256-b='], problems: [] },
      'index.html': { scripts: ['sha256-c='], styles: [], problems: [] },
    });
    expect(problems).toHaveLength(2);
    expect(problems[0]).toContain('404.html');
    expect(problems[1]).toContain('gone.html');
  });
});

describe('inspectCss', () => {
  it('flags a data: woff2 font', () => {
    const css = '@font-face{font-family:x;src:url(data:font/woff2;base64,d09GMg==) format("woff2")}';
    expect(inspectCss(css, 'a.css')).toEqual(['a.css: a data: font URL (CSP font-src blocks it)']);
  });

  it('allows font files and data: images', () => {
    const css = '@font-face{src:url(/_astro/x.woff2) format("woff2")}i{background:url("data:image/svg+xml,%3Csvg%3E")}';
    expect(inspectCss(css, 'a.css')).toEqual([]);
  });
});
