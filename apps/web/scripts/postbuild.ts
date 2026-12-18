import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildCommit } from '../src/lib/build-info.ts';
import { inspectCss, inspectHtml, renderHeaders, workerPagesProblems } from './headers.ts';
import { keepList, precacheList } from './precache.ts';

const DIST = new URL('../dist/', import.meta.url).pathname;

const htmlFiles = readdirSync(DIST, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.html'));
const inspected = Object.fromEntries(
  htmlFiles.map((file) => [file, inspectHtml(readFileSync(join(DIST, file), 'utf8'), file)]),
);
const cssFiles = readdirSync(DIST, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.css'));
const cssProblems = cssFiles.flatMap((file) => inspectCss(readFileSync(join(DIST, file), 'utf8'), file));
const pages = Object.values(inspected);
const problems = [...cssProblems, ...pages.flatMap((page) => page.problems), ...workerPagesProblems(inspected)];
if (problems.length > 0) {
  console.error(`postbuild: the CSP would block parts of the built site:\n${problems.join('\n')}`);
  process.exit(1);
}
writeFileSync(join(DIST, '_headers'), renderHeaders(pages));
const hashes = new Set(pages.flatMap((page) => [...page.scripts, ...page.styles])).size;
console.log(`postbuild: wrote dist/_headers for ${pages.length} pages with ${hashes} inline hashes`);

const all = readdirSync(DIST, { recursive: true, encoding: 'utf8' }).map((file) => file.split('\\').join('/'));
const precache = precacheList(all);
const injected = `self.__YUHD__ = ${JSON.stringify({ VERSION: buildCommit().slice(0, 12), PRECACHE: precache, KEEP: keepList(all) })};\n`;
writeFileSync(join(DIST, 'sw.js'), injected + readFileSync(new URL('../sw/sw.js', import.meta.url), 'utf8'));
console.log(`postbuild: wrote dist/sw.js precaching ${precache.length} files`);
