import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildChart, loadRuntime } from '@yuhd/engine';
import { indexPlaces } from '../src/lib/places/places.ts';
import { localDate } from '../src/lib/reading/menu.ts';
import { adapterFor, endpointFor, listModels } from '../src/lib/reading/own-key/models.ts';
import { PRESETS } from '../src/lib/reading/own-key/presets.ts';
import { conversation, streamReply } from '../src/lib/reading/own-key/reply.ts';
import { NOT_YET, written } from '../src/lib/reading/own-key/writing.ts';
import { buildRememberedPrompt, REMEMBERED_PROMPT_VERSION } from '../src/lib/reading/prompt.ts';
import { rememberedIds } from '../src/lib/reading/remembered.ts';
import { birthOf, rememberedOf } from '../src/lib/saints-and-sages/masters.ts';
import { parseArgs } from './saints-and-sages/args.ts';
import { chartOf } from './saints-and-sages/charts.ts';
import { type DraftChecks, draftChecks, draftFlags } from './saints-and-sages/checks.ts';
import { keepDraft, runFolder } from './saints-and-sages/keep.ts';
import { DATA, readMasters } from './saints-and-sages/read-masters.ts';

/**
 * The Saints & Sages readings (spec §5), written by hand, never in CI:
 *
 *   pnpm --filter @yuhd/web write:masters [--only=<slug>]   # the estimate only
 *   pnpm --filter @yuhd/web write:masters --yes [--only=<slug>]   # a draft of each, with Claude Opus 5.5
 *   pnpm --filter @yuhd/web write:masters --keep=<slug>   # the newest draft, approved, into src/data/saints-and-sages/
 *   pnpm --filter @yuhd/web write:masters --charts   # every master's chart, saved for the pages (after an engine change)
 *
 * The key is ANTHROPIC_API_KEY, from the environment or the repo's git-ignored .env, never printed. Drafts and their
 * report go to the git-ignored .evals/saints-and-sages/<date>/; a draft is kept only at the maintainer's word.
 */

const MODEL = 'claude-opus-5-5';
/** US dollars per million tokens, in and out (Anthropic's, as the eval script has them). */
const PRICE = { input: 4, output: 20 };
/** A guess at a reading's output tokens, thinking included, for the estimate only. */
const ESTIMATED_OUTPUT = 3_000;
const DRAFTS = new URL('../.evals/saints-and-sages/', import.meta.url);

const { yes, only, keep, charts } = parseArgs(process.argv.slice(2));

const places = indexPlaces(JSON.parse(readFileSync(new URL('../src/data/places.json', import.meta.url), 'utf8')));
const runtime = await loadRuntime();
const now = new Date();
const today = localDate(now);
const all = readMasters();

const chartFor = (slug: string) => {
  const master = all.find((m) => m.slug === slug);
  if (!master) throw new Error(`No master "${slug}": the slugs are ${all.map((m) => m.slug).join(', ')}.`);
  return { master, envelope: buildChart(runtime, birthOf(master, places, now.getTime()).input) };
};

/** Saves a master's chart beside his file, for the pages to read with no engine. */
function saveChart(slug: string): void {
  const { envelope } = chartFor(slug);
  writeFileSync(new URL(`${slug}.chart.json`, DATA), `${JSON.stringify(chartOf(runtime, envelope))}\n`);
}

if (charts) {
  for (const master of all) saveChart(master.slug);
  console.log(`Saved ${all.length} charts in ${DATA.pathname}. Commit them.`);
  process.exit(0);
}

if (keep) {
  const { master, envelope } = chartFor(keep);
  const kept = keepDraft(master, envelope, { data: DATA, drafts: DRAFTS });
  const { found, total } = kept.checks.marks;
  console.log(`Kept ${master.name}'s draft "${kept.title}" from ${kept.from.pathname}:`);
  console.log(`  ${kept.checks.words} words, ${found} of ${total} marks in his chart.`);
  for (const flagged of draftFlags(kept.checks)) console.log(`  ${flagged}`);
  saveChart(master.slug);
  console.log(`It is in ${DATA.pathname}, with his chart. Check it is the draft that was approved, then commit it.`);
  process.exit(0);
}

const masters = (only ? [chartFor(only).master] : all).map((master) => {
  const { envelope } = chartFor(master.slug);
  const prompt = buildRememberedPrompt({
    envelope,
    remembered: rememberedOf(master),
    ticks: ['gifts', 'calling', 'purpose'],
    voice: 'gentle',
    conventions: {},
  });
  return { master, prompt, ids: new Set(rememberedIds(envelope, master.died.date)) };
});

for (const { master, prompt } of masters) {
  const time = master.born.timeWords ?? 'time unknown';
  console.log(
    `${master.name}: born ${master.born.date} (${master.born.grade}), ${time}; prompt ~${Math.round(prompt.length / 4)} tokens`,
  );
}
const input = masters.reduce((sum, m) => sum + m.prompt.length / 4, 0);
const cost = (input * PRICE.input + masters.length * ESTIMATED_OUTPUT * PRICE.output) / 1e6;
console.log(`About $${cost.toFixed(2)} with ${MODEL}.`);
if (!yes) {
  console.log('Nothing was called. Run again with --yes to write the drafts.');
  process.exit(0);
}

const key = process.env['ANTHROPIC_API_KEY'];
if (!key) throw new Error('ANTHROPIC_API_KEY is not set, here or in the repo’s .env.');
const preset = PRESETS.find((p) => p.id === 'anthropic');
if (!preset) throw new Error('The Anthropic preset is missing from presets.ts.');
const listed = await listModels(preset, key);
if (!listed.ok) throw new Error(`Anthropic refused the models list: ${listed.problem.kind}.`);
const model = listed.models.find((m) => m.id === MODEL);
if (!model) throw new Error(`${MODEL} isn't in this key's models list.`);

/** One master's report line, with every flag the maintainer should read before approving his draft. */
function reportLine(name: string, checks: DraftChecks): string {
  const { found, total } = checks.marks;
  const head = `- **${name}:** ${checks.words} words, ${found} of ${total} marks in his chart, ${checks.untagged} untagged sentences`;
  return [head, ...draftFlags(checks).map((flagged) => `  - ${flagged}`)].join('\n');
}

const out = new URL(`${runFolder(now)}/`, DRAFTS);
mkdirSync(out, { recursive: true });
const lines = [
  `# Saints & Sages drafts, ${today}`,
  '',
  `Written by ${MODEL} with remembered prompt version ${REMEMBERED_PROMPT_VERSION}.`,
  '',
];
for (const { master, prompt, ids } of masters) {
  let state = NOT_YET;
  for await (const part of streamReply(adapterFor(preset), endpointFor(preset, key), model, conversation(prompt), {})) {
    state = written(state, part);
  }
  if (state.ended !== 'done') {
    lines.push(
      `- **${master.name}:** no draft: the reply ended ${state.ended ?? 'without an end'}${state.problem ? ` (${state.problem.kind})` : ''}.`,
    );
    continue;
  }
  writeFileSync(new URL(`${master.slug}.md`, out), state.text);
  writeFileSync(new URL(`${master.slug}.prompt.md`, out), prompt);
  writeFileSync(
    new URL(`${master.slug}.json`, out),
    `${JSON.stringify({ model: MODEL, written: today, promptVersion: REMEMBERED_PROMPT_VERSION }, null, 2)}\n`,
  );
  lines.push(
    reportLine(
      master.name,
      draftChecks(state.text, ids, { died: master.died.date, name: master.name, aliases: master.aliases }),
    ),
  );
}
writeFileSync(new URL('report.md', out), `${lines.join('\n')}\n`);
console.log(lines.join('\n'));
console.log(`\nDrafts in ${out.pathname}. Read them; keep one with --keep=<slug>.`);
