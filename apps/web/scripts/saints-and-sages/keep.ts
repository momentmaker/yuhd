import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { ChartEnvelope } from '@yuhd/engine';
import { rememberedIds } from '../../src/lib/reading/remembered.ts';
import type { Master } from '../../src/lib/saints-and-sages/masters.ts';
import { draftChecks } from './checks.ts';

/** Where write:masters puts its drafts, one dated folder a run, and the data folder a kept draft goes to. */
export type KeepPaths = { data: URL; drafts: URL };

/** The newest dated folder holding a draft of `slug`, or null: YYYY-MM-DD names sort by date. */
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
export function keepDraft(master: Master, envelope: ChartEnvelope, paths: KeepPaths): URL {
  const { slug } = master;
  const from = newestDraft(slug, paths.drafts);
  if (!from) throw new Error(`${slug}: no draft to keep. Run write:masters --yes first.`);
  const text = readFileSync(new URL(`${slug}.md`, from), 'utf8');
  const prompt = readFileSync(new URL(`${slug}.prompt.md`, from), 'utf8');
  const meta: unknown = JSON.parse(readFileSync(new URL(`${slug}.json`, from), 'utf8'));
  const ids = new Set(rememberedIds(envelope, master.died.date));
  const { marks } = draftChecks(text, ids, { died: master.died.date, name: master.name });
  if (marks.found !== marks.total) {
    const off = marks.total - marks.found;
    throw new Error(
      `${slug}: ${off} of its ${marks.total} marks ${off === 1 ? "isn't" : "aren't"} in his chart, so this draft can't be kept`,
    );
  }
  const file = new URL(`${slug}.json`, paths.data);
  const raw = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  writeFileSync(new URL(`${slug}.reading.md`, paths.data), text);
  writeFileSync(new URL(`${slug}.prompt.md`, paths.data), prompt);
  writeFileSync(file, `${JSON.stringify({ ...raw, reading: meta }, null, 2)}\n`);
  return from;
}
