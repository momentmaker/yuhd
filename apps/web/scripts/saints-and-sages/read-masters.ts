import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { type Master, parseMaster } from '../../src/lib/saints-and-sages/masters.ts';

/** The Saints & Sages data folder (spec §4): `<slug>.json`, and once kept, `<slug>.reading.md` and `<slug>.prompt.md`. */
export const DATA = new URL('../../src/data/saints-and-sages/', import.meta.url);

/** Every master's data file, read and checked, oldest birth first. */
export function readMasters(dir: URL = DATA): Master[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => {
      const slug = name.slice(0, -'.json'.length);
      let raw: unknown;
      try {
        raw = JSON.parse(readFileSync(new URL(name, dir), 'utf8'));
      } catch (error) {
        throw new Error(`${name}: not JSON (${error instanceof Error ? error.message : String(error)})`);
      }
      return parseMaster(raw, slug);
    })
    .sort((a, b) => a.born.date.localeCompare(b.born.date));
}

/** A master's kept reading and the prompt that wrote it, or null when neither file is there. */
export function keptOf(master: Master, dir: URL = DATA): { text: string; prompt: string } | null {
  const text = new URL(`${master.slug}.reading.md`, dir);
  const prompt = new URL(`${master.slug}.prompt.md`, dir);
  if (!existsSync(text) && !existsSync(prompt)) return null;
  if (!existsSync(text) || !existsSync(prompt))
    throw new Error(`${master.slug}: a kept reading needs both ${master.slug}.reading.md and ${master.slug}.prompt.md`);
  return { text: readFileSync(text, 'utf8'), prompt: readFileSync(prompt, 'utf8') };
}
