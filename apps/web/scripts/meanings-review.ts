// apps/web/scripts/meanings-review.ts
/**
 * Builds the review page for families of meanings (3c spec §7), drafts or approved, for the maintainer to read:
 *
 *   pnpm --filter @yuhd/web meanings:review <out.html> <family>...
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { reviewPage } from '../src/lib/chart/meaning-review.ts';

const [out, ...families] = process.argv.slice(2);
if (!out || families.length === 0) throw new Error('usage: meanings:review <out.html> <family>...');
const root = new URL('../src/content/meanings/', import.meta.url);
const entries = families.map((family) => {
  const draft = new URL(`drafts/${family}.json`, root);
  const approved = new URL(`${family}.json`, root);
  const status = existsSync(draft) ? ('draft' as const) : ('approved' as const);
  const file = status === 'draft' ? draft : approved;
  if (!existsSync(file)) throw new Error(`no file for ${family}, as a draft or approved`);
  return { family, status, meanings: JSON.parse(readFileSync(file, 'utf8')).meanings as Record<string, string> };
});
writeFileSync(out, reviewPage(entries));
console.log(`wrote ${out}: ${entries.map((e) => `${e.family} (${Object.keys(e.meanings).length})`).join(', ')}`);
