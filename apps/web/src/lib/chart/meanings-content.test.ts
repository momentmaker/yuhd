// apps/web/src/lib/chart/meanings-content.test.ts
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { familyNamed, ruleProblems } from './meaning-families.ts';
import type { MeaningFile } from './meaning-keys.ts';

const ROOT = new URL('../../content/meanings/', import.meta.url);
const DRAFTS = new URL('drafts/', ROOT);
const jsonIn = (dir: URL) => (existsSync(dir) ? readdirSync(dir).filter((file) => file.endsWith('.json')) : []);
const FILES = [
  ...jsonIn(ROOT).map((file) => ({ file, approved: true, url: new URL(file, ROOT) })),
  ...jsonIn(DRAFTS).map((file) => ({ file: `drafts/${file}`, approved: false, url: new URL(file, DRAFTS) })),
];

describe.each(FILES.length > 0 ? FILES : [{ file: '(none yet)', approved: false, url: ROOT }])(
  'the meanings in $file (3c spec §2, §4)',
  ({ file, approved, url }) => {
    if (file === '(none yet)') {
      it('has no files to check yet', () => expect(FILES).toEqual([]));
      return;
    }
    const content = JSON.parse(readFileSync(url, 'utf8')) as MeaningFile;
    const family = familyNamed(content.family);

    it('names a family of the spec, and is named for it', () => {
      expect([family?.name, file.replace(/^drafts\//, '')]).toEqual([content.family, `${content.family}.json`]);
    });

    it('holds only that family’s keys, spelled as the chart spells them (Review Focus 4)', () => {
      expect(Object.keys(content.meanings).filter((key) => !family?.keys.includes(key))).toEqual([]);
    });

    it.runIf(approved)('holds every key of its family, now it is approved', () => {
      expect(family?.keys.filter((key) => !(key in content.meanings))).toEqual([]);
    });

    it('keeps every meaning to the rules', () => {
      const broken = Object.entries(content.meanings).flatMap(([key, text]) =>
        ruleProblems(family?.tradition ?? 'hd', text).map((problem) => `${key}: ${problem}`),
      );
      expect(broken).toEqual([]);
    });
  },
);

describe('the meanings’ LICENSE (3c spec §4)', () => {
  it('names CC BY-SA 4.0 and spells license the American way, as the site does (the final review)', () => {
    const text = readFileSync(new URL('LICENSE', ROOT), 'utf8');
    expect([text.includes('CC BY-SA 4.0'), /licence/i.test(text)]).toEqual([true, false]);
  });
});
