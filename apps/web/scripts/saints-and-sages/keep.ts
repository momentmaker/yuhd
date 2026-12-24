import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { ChartEnvelope } from '@yuhd/engine';
import { rememberedIds } from '../../src/lib/reading/remembered.ts';
import { type Master, parseMaster } from '../../src/lib/saints-and-sages/masters.ts';
import { type DraftChecks, draftChecks } from './checks.ts';

/** Where write:masters puts its drafts, one dated folder a run, and the data folder a kept draft goes to. */
export type KeepPaths = { data: URL; drafts: URL };

/** What --keep kept: the run folder it came from, the reading's title and the checks it passed. */
export type Kept = { from: URL; title: string; checks: DraftChecks };

/** A run's folder name: its local date and time to the second, so no run overwrites another's drafts or report. */
export function runFolder(now: Date): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  const day = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return `${day}-${two(now.getHours())}${two(now.getMinutes())}${two(now.getSeconds())}`;
}

/** The newest run folder holding a draft of `slug`, or null: the names sort by date and time. */
function newestDraft(slug: string, drafts: URL): URL | null {
  if (!existsSync(drafts)) return null;
  const days = readdirSync(drafts)
    .filter((day) => existsSync(new URL(`${day}/${slug}.md`, drafts)))
    .sort();
  const day = days.at(-1);
  return day ? new URL(`${day}/`, drafts) : null;
}

/**
 * Keeps the maintainer's approved draft (spec §5): its text and prompt go beside the master's file, which gains the
 * reading's model, date and prompt version. A draft with a mark outside his chart is refused, and nothing is written.
 */
export function keepDraft(master: Master, envelope: ChartEnvelope, paths: KeepPaths): Kept {
  const { slug } = master;
  const from = newestDraft(slug, paths.drafts);
  if (!from) throw new Error(`${slug}: no draft to keep. Run write:masters --yes first.`);
  const text = readFileSync(new URL(`${slug}.md`, from), 'utf8');
  const prompt = readFileSync(new URL(`${slug}.prompt.md`, from), 'utf8');
  const meta: unknown = JSON.parse(readFileSync(new URL(`${slug}.json`, from), 'utf8'));
  const ids = new Set(rememberedIds(envelope, master.died.date));
  const checks = draftChecks(text, ids, { died: master.died.date, name: master.name, aliases: master.aliases });
  const { marks } = checks;
  if (marks.found !== marks.total) {
    const off = marks.total - marks.found;
    throw new Error(
      `${slug}: ${off} of its ${marks.total} marks ${off === 1 ? "isn't" : "aren't"} in his chart, so this draft can't be kept`,
    );
  }
  const file = new URL(`${slug}.json`, paths.data);
  const source = readFileSync(file, 'utf8');
  // Only the reading, his file's last field, is rewritten: the rest stays as Biome wrote it (short lists on one line).
  const last = /"reading":[\s\S]*$/;
  if (!last.test(source))
    throw new Error(`${slug}.json: "reading" must be its last field, so a kept draft can fill it in`);
  const reading = JSON.stringify(meta, null, 2).replaceAll('\n', '\n  ');
  const kept = source.replace(last, `"reading": ${reading}\n}\n`);
  // The file as it will be is read as any master's file is before anything is written, so bad details never land.
  parseMaster(JSON.parse(kept), slug);
  writeFileSync(new URL(`${slug}.reading.md`, paths.data), text);
  writeFileSync(new URL(`${slug}.prompt.md`, paths.data), prompt);
  writeFileSync(file, kept);
  const title =
    text
      .split('\n')
      .find((line) => line.startsWith('# '))
      ?.slice(2)
      .trim() ?? '(no title)';
  return { from, title, checks };
}
