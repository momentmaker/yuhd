import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { REMEMBERED_PROMPT_VERSION } from '../../src/lib/reading/prompt.ts';
import { type Master, type MasterChart, parseChart, parseMaster } from '../../src/lib/saints-and-sages/masters.ts';

/**
 * The Saints & Sages data folder (spec §4): `<slug>.json`, and once kept, `<slug>.reading.md`, `<slug>.prompt.md` and
 * `<slug>.chart.json`.
 */
export const DATA = new URL('../../src/data/saints-and-sages/', import.meta.url);

/** Every master's data file, read and checked, oldest birth first. */
export function readMasters(dir: URL = DATA): Master[] {
  return (
    readdirSync(dir)
      // A master's file is <slug>.json; his saved chart, <slug>.chart.json, sits beside it.
      .filter((name) => name.endsWith('.json') && !name.endsWith('.chart.json'))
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
      .sort((a, b) => a.born.date.localeCompare(b.born.date))
  );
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

/** What is wrong with a kept reading for the pages to show it: its title, its sections, its prompt version, its prompt. */
export function keptProblems(
  reading: NonNullable<Master['reading']>,
  kept: { text: string; prompt: string },
): string[] {
  return [
    ...(/^# \S/m.test(kept.text) ? [] : ['it has no "# " title']),
    ...(/^## \S/m.test(kept.text) ? [] : ['it has no "## " sections']),
    ...(reading.promptVersion > REMEMBERED_PROMPT_VERSION
      ? [
          `its prompt version ${reading.promptVersion} is newer than the remembered prompt here (${REMEMBERED_PROMPT_VERSION})`,
        ]
      : []),
    ...(kept.prompt.trim() ? [] : ['its prompt is empty']),
  ];
}

/** A master's saved chart, or null when none has been written. */
export function savedChartOf(master: Master, dir: URL = DATA): MasterChart | null {
  const file = new URL(`${master.slug}.chart.json`, dir);
  return existsSync(file) ? parseChart(JSON.parse(readFileSync(file, 'utf8')), master.slug) : null;
}
