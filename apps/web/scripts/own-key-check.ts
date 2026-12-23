import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildChart, loadRuntime, timing } from '@yuhd/engine';
import { indexPlaces } from '../src/lib/places/places.ts';
import { readingIds } from '../src/lib/reading/citations.ts';
import { ageOn, localDate, type ReadingRequest } from '../src/lib/reading/menu.ts';
import type { Model } from '../src/lib/reading/own-key/adapter.ts';
import { adapterFor, endpointFor, listModels } from '../src/lib/reading/own-key/models.ts';
import { PRESETS, type Preset } from '../src/lib/reading/own-key/presets.ts';
import { conversation, streamReply } from '../src/lib/reading/own-key/reply.ts';
import { NOT_YET, written } from '../src/lib/reading/own-key/writing.ts';
import { buildPrompt } from '../src/lib/reading/prompt.ts';
import { birthOf } from '../src/lib/saints-and-sages/masters.ts';
import { checkReading } from './eval/checks.ts';
import { readMasters } from './saints-and-sages/read-masters.ts';

/**
 * The own-key checklist's terminal half (spec §8.2; docs/superpowers/checklists/), run by hand, never in CI: for each
 * hosted provider whose key is in the environment, the page's own adapter code (listModels, streamReply, conversation,
 * written) against the real provider, reading the Saints & Sages masters in src/data/saints-and-sages/. The browser half (CORS from
 * yuhd.com, the page itself, the sign-in, local servers) is not checked here.
 *
 *   pnpm --filter @yuhd/web checklist:own-key [--yes] [--only=<preset>]
 *
 * Keys are read from the environment (or the repo's git-ignored .env) by name and never printed. Without --yes it only
 * estimates; readings go to the git-ignored .evals/own-key/.
 */

/** Each hosted preset's key, by the environment variable it is read from. */
const KEY_NAMES: Readonly<Record<string, string>> = {
  anthropic: 'ANTHROPIC_API_KEY',
  openai: 'OPENAI_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  deepseek: 'DEEPSEEK_API_KEY',
  gemini: 'GEMINI_API_KEY',
  mistral: 'MISTRAL_API_KEY',
  groq: 'GROQ_API_KEY',
  xai: 'XAI_API_KEY',
};

/** US dollars per million tokens, in and out, for the estimate (Anthropic's, as the eval script has them). */
const PRICES: Readonly<Record<string, { input: number; output: number }>> = {
  'claude-opus-5-5': { input: 4, output: 20 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
};

/** Questions that don't hang on a living person's present: no chapter, no year ahead. */
const REQUEST: ReadingRequest = { ticks: ['gifts', 'calling', 'purpose'], voice: 'gentle', question: '', child: false };
const FOLLOW_UP = 'What in this chart speaks of becoming a teacher to others?';
/** Where the stopped reading is stopped, in characters. */
const STOP_AT = 400;

type Ended = { text: string; ended: string | null; problem: string | null };

const yes = process.argv.includes('--yes');
const only = process.argv.find((arg) => arg.startsWith('--only='))?.slice('--only='.length);

const places = indexPlaces(JSON.parse(readFileSync(new URL('../src/data/places.json', import.meta.url), 'utf8')));
const runtime = await loadRuntime();
const now = new Date();
const today = localDate(now);
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

const readings = readMasters().map((master) => {
  const { place, input } = birthOf(master, places, now.getTime());
  const envelope = buildChart(runtime, input);
  const report = timing(runtime, envelope, now.toISOString(), 1);
  const prompt = buildPrompt({
    envelope,
    timing: report,
    request: REQUEST,
    age: ageOn(master.born.date, today),
    today,
    timeZone,
    conventions: {},
    returning: false,
  });
  return { master, place, prompt, ids: new Set(readingIds(envelope, report)) };
});

const keyOf = (preset: Preset): string => process.env[KEY_NAMES[preset.id] ?? ''] ?? '';
const providers = PRESETS.filter((preset) => !preset.local && keyOf(preset) && (!only || preset.id === only));
console.log(`Keys found for: ${providers.map((p) => p.name).join(', ') || 'none'} (not printed).`);
for (const { master, place, prompt } of readings) {
  console.log(
    `${master.name}: ${master.born.date}, ${place.label}, ${master.born.timeWords ?? 'time unknown'}; prompt ~${Math.round(prompt.length / 4)} tokens`,
  );
}

/** A run's cost estimate: the three prompts and the follow-up in, about 2,600 tokens out each (the prompt's cap). */
function estimate(model: string): string {
  const price = PRICES[model];
  if (!price) return 'at the provider’s price';
  const input =
    readings.reduce((sum, r) => sum + r.prompt.length / 4, 0) + (readings[0]?.prompt.length ?? 0) / 4 + 3000;
  const output = readings.length * 2600 + 500 + 400;
  return `about $${((input * price.input + output * price.output) / 1e6).toFixed(2)}`;
}

if (!yes) {
  for (const preset of providers)
    console.log(`${preset.name}: ${estimate(preset.recommended[0] ?? '')} with ${preset.recommended[0]}`);
  console.log('Nothing was called. Run again with --yes to make the calls.');
  process.exit(0);
}

/** Streams a reply to its end through the page's own code, or until `stopAt` characters when given. */
async function reply(
  preset: Preset,
  model: Model,
  prompt: string,
  follow?: { reading: string; question: string },
  stopAt?: number,
): Promise<Ended> {
  const stop = new AbortController();
  const turns = conversation(
    prompt,
    follow ? { reading: follow.reading, thread: [], question: follow.question } : undefined,
  );
  let state = NOT_YET;
  for await (const part of streamReply(adapterFor(preset), endpointFor(preset, keyOf(preset)), model, turns, {
    signal: stop.signal,
  })) {
    state = written(state, part);
    if (stopAt !== undefined && state.text.length >= stopAt) stop.abort();
  }
  return { text: state.text, ended: state.ended, problem: state.problem?.kind ?? null };
}

/** How a reply ended, its words, and how many of its marks name a placement in the chart. */
function summary(done: Ended, ids: ReadonlySet<string>): string {
  const checks = checkReading(done.text, ids);
  const { found, total, notInChart, malformed } = checks.citations;
  const marks = `${found} of ${total} marks in the chart${notInChart ? `, ${notInChart} not` : ''}${malformed ? `, ${malformed} unreadable` : ''}`;
  return `${done.ended ?? 'no end'}${done.problem ? ` (${done.problem})` : ''}, ${checks.words} words, ${marks}`;
}

const out = new URL(`../.evals/own-key/${today}/`, import.meta.url);
mkdirSync(out, { recursive: true });
const rows: string[] = [];
for (const preset of providers) {
  const listed = await listModels(preset, keyOf(preset));
  if (!listed.ok) {
    rows.push(`${preset.name}: models list refused (${listed.problem.kind})`);
    continue;
  }
  const wrong = await listModels(preset, 'not-a-real-key');
  const chosen = listed.models.find((m) => m.id === preset.recommended[0]) ?? listed.models[0];
  if (!chosen) {
    rows.push(`${preset.name}: no models listed`);
    continue;
  }
  rows.push(
    `${preset.name}: ${listed.models.length} models listed, using ${chosen.id}; a wrong key: ${wrong.ok ? 'accepted (!)' : wrong.problem.kind}`,
  );
  for (const [i, r] of readings.entries()) {
    const done = await reply(preset, chosen, r.prompt);
    rows.push(`  ${r.master.name}: ${summary(done, r.ids)}`);
    let page = `# ${r.master.name}\n\nBorn ${r.master.born.date}, ${r.place.label}, ${r.master.born.timeWords ?? 'time unknown'} (${r.master.born.grade}: ${r.master.born.note}).\nWritten by ${chosen.id} with yuhd's prompt on ${today}; ${summary(done, r.ids)}.\n\n---\n\n${done.text}\n`;
    if (i === 0 && done.ended === 'done') {
      const answer = await reply(preset, chosen, r.prompt, { reading: done.text, question: FOLLOW_UP });
      rows.push(`  follow-up: ${summary(answer, r.ids)}`);
      page += `\n---\n\n## You asked: ${FOLLOW_UP}\n\n${answer.text}\n`;
    }
    writeFileSync(new URL(`${preset.id}-${r.master.slug}.md`, out), page);
  }
  const second = readings[1];
  if (second) {
    const stopped = await reply(preset, chosen, second.prompt, undefined, STOP_AT);
    rows.push(
      `  stopped partway: ${stopped.ended ?? 'no end'}, ${checkReading(stopped.text, second.ids).words} words kept`,
    );
  }
}
console.log(rows.join('\n'));
console.log(`Readings written to ${out.pathname}`);
