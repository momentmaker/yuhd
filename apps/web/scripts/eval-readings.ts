import { mkdirSync, writeFileSync } from 'node:fs';
import { stdin, stdout } from 'node:process';
import { createInterface } from 'node:readline/promises';
import Anthropic from '@anthropic-ai/sdk';
import { buildChart, computeSensitivity, loadRuntime, timing, withSensitivity } from '@yuhd/engine';
import { readingIds } from '../src/lib/reading/citations.ts';
import { ageOn, localDate } from '../src/lib/reading/menu.ts';
import { buildPrompt, PROMPT_VERSION } from '../src/lib/reading/prompt.ts';
import { EVAL_CASES } from './eval/cases.ts';
import {
  checkReading,
  claimPairs,
  type EvalRun,
  judgePrompt,
  parseVerdicts,
  readingFile,
  reportMarkdown,
  type SupportSummary,
  supportSummary,
  VERDICT_SCHEMA,
} from './eval/checks.ts';
import { type EvalModel, evalModels, MAX_TOKENS, OPENAI_PRICES, openAiBody } from './eval/models.ts';

/**
 * The reading evals (spec §8.1), run by hand, never in CI:
 *
 *   ant auth login   # or set ANTHROPIC_API_KEY, here or in the repo's git-ignored .env
 *   pnpm --filter @yuhd/web eval:readings [--yes] [--only=<case>] [--anthropic=<ids>] [--effort=<levels>]
 *     [--openai=<ids>] [--openrouter=<ids>]
 *
 * OpenAI's models are asked directly with OPENAI_API_KEY, as a free reading asks them (free-reading spec §9), and
 * OpenRouter's with OPENROUTER_API_KEY. For the free path's choices:
 *
 *   pnpm --filter @yuhd/web eval:readings --anthropic=claude-opus-5-5 --effort=medium,high
 *   pnpm --filter @yuhd/web eval:readings --anthropic=claude-opus-5-5 --openai=gpt-6.2-sol,gpt-6.3-astra
 *
 * It prints the estimated cost and asks before calling anything; the report goes to the git-ignored .evals/.
 */

/** US dollars per million tokens, in and out (Anthropic's prices on 2026-11-03). */
const ANTHROPIC_PRICES: Readonly<Record<string, { input: number; output: number }>> = {
  'claude-opus-5-5': { input: 4, output: 20 },
  'claude-sonnet-5-5': { input: 2, output: 10 },
};
/** Reads every reading's tagged sentences against their facts (spec §8.1); Haiku 5.5 takes no fallback list. */
const JUDGE = 'claude-haiku-5-5';
const JUDGE_PRICE: Price = { input: 0.1, output: 0.5 };
/** A guess at the judge's tokens per reading, for the estimate only. */
const JUDGE_ESTIMATE = { input: 6_000, output: 6_000 };
const OPENROUTER = 'https://openrouter.ai/api/v1';
const OPENAI = 'https://api.openai.com/v1';
/** A guess at a reading's output tokens, thinking included, for the estimate only. */
const ESTIMATED_OUTPUT = 8_000;
const AT_ONCE = 4;

type Answer = Pick<EvalRun, 'text' | 'inputTokens' | 'outputTokens' | 'cost' | 'stop' | 'servedBy'>;
type Price = { input: number; output: number };

const flag = (name: string): string | undefined =>
  process.argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

async function askAnthropic(client: Anthropic, model: string, effort: string, prompt: string): Promise<Answer> {
  const response = await client.beta.messages.create({
    model,
    max_tokens: MAX_TOKENS,
    thinking: { type: 'adaptive' },
    output_config: { effort: effort as 'low' | 'medium' | 'high' | 'xhigh' | 'max' },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [{ role: 'user', content: prompt }],
  });
  const text = response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
  const fellBack = (response.usage.iterations ?? []).some((entry) => entry.type === 'fallback_message');
  const price = ANTHROPIC_PRICES[model];
  const { input_tokens: inputTokens, output_tokens: outputTokens } = response.usage;
  return {
    text,
    inputTokens,
    outputTokens,
    // A fallback bills at its own model's rates, so its cost here is only an estimate.
    cost: price ? (inputTokens * price.input + outputTokens * price.output) / 1e6 : null,
    stop: response.stop_reason ?? 'unknown',
    servedBy: fellBack ? response.model : model,
  };
}

/** Asks the judge whether each tagged sentence rests on the facts its tags name. */
async function judge(
  client: Anthropic,
  prompt: string,
  text: string,
): Promise<{ support: SupportSummary; cost: number }> {
  const pairs = claimPairs(prompt, text);
  if (pairs.length === 0) return { support: supportSummary([], []), cost: 0 };
  const response = await client.messages.create({
    model: JUDGE,
    max_tokens: MAX_TOKENS,
    output_config: { format: { type: 'json_schema', schema: VERDICT_SCHEMA } },
    messages: [{ role: 'user', content: judgePrompt(pairs) }],
  });
  if (response.stop_reason !== 'end_turn') throw new Error(`The judge stopped early: ${response.stop_reason}`);
  const answer = response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
  const { input_tokens: inputTokens, output_tokens: outputTokens } = response.usage;
  return {
    support: supportSummary(pairs, parseVerdicts(answer)),
    cost: (inputTokens * JUDGE_PRICE.input + outputTokens * JUDGE_PRICE.output) / 1e6,
  };
}

async function openRouterPrices(): Promise<Map<string, Price>> {
  const response = await fetch(`${OPENROUTER}/models`);
  if (!response.ok) throw new Error(`OpenRouter's model list answered ${response.status}`);
  const body: unknown = await response.json();
  const prices = new Map<string, Price>();
  const data = isRecord(body) && Array.isArray(body['data']) ? body['data'] : [];
  for (const model of data) {
    if (!isRecord(model) || typeof model['id'] !== 'string' || !isRecord(model['pricing'])) continue;
    const input = Number(model['pricing']['prompt']) * 1e6;
    const output = Number(model['pricing']['completion']) * 1e6;
    if (Number.isFinite(input) && Number.isFinite(output)) prices.set(model['id'], { input, output });
  }
  return prices;
}

/** Asks an OpenAI-compatible chat completion, not streamed, and reads its answer. */
async function askChat(
  where: { name: string; base: string; key: string },
  model: string,
  body: Record<string, unknown>,
  price: Price | undefined,
): Promise<Answer> {
  const response = await fetch(`${where.base}/chat/completions`, {
    method: 'POST',
    headers: { authorization: `Bearer ${where.key}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok)
    throw new Error(`${where.name} answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const answer: unknown = await response.json();
  return chatAnswer(answer, model, price);
}

function chatAnswer(body: unknown, model: string, price: Price | undefined): Answer {
  const choice = isRecord(body) && Array.isArray(body['choices']) ? body['choices'][0] : undefined;
  const message = isRecord(choice) && isRecord(choice['message']) ? choice['message'] : {};
  const usage = isRecord(body) && isRecord(body['usage']) ? body['usage'] : {};
  const inputTokens = Number(usage['prompt_tokens'] ?? 0);
  const outputTokens = Number(usage['completion_tokens'] ?? 0);
  return {
    text: typeof message['content'] === 'string' ? message['content'] : '',
    inputTokens,
    outputTokens,
    cost: price ? (inputTokens * price.input + outputTokens * price.output) / 1e6 : null,
    stop: isRecord(choice) && typeof choice['finish_reason'] === 'string' ? choice['finish_reason'] : 'unknown',
    servedBy: model,
  };
}

/** Runs the work a few at a time, in order of the list. */
async function inTurn<T, R>(items: readonly T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const i = next++;
      const item = items[i];
      if (item !== undefined) results[i] = await work(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

const only = flag('only');
const cases = EVAL_CASES.filter((c) => !only || c.name === only);
const models = evalModels(process.argv);
const openRouterKey = process.env['OPENROUTER_API_KEY'];
const openAiKey = process.env['OPENAI_API_KEY'];
if (cases.length === 0) throw new Error(`No eval case is named ${only}.`);
if (models.length === 0) throw new Error('No model to ask: give --anthropic, --openai or --openrouter.');
if (models.some((m) => m.provider === 'openrouter') && !openRouterKey) {
  throw new Error('Set OPENROUTER_API_KEY for the OpenRouter models.');
}
if (models.some((m) => m.provider === 'openai') && !openAiKey)
  throw new Error('Set OPENAI_API_KEY for the OpenAI models.');

const runtime = await loadRuntime();
const now = new Date();
const today = localDate(now);
const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const prepared = cases.map((evalCase) => {
  const chart = buildChart(runtime, evalCase.input);
  const envelope = evalCase.input.time.known
    ? withSensitivity(chart, computeSensitivity(runtime, evalCase.input))
    : chart;
  const report = timing(runtime, envelope, now.toISOString(), 1);
  const prompt = buildPrompt({
    envelope,
    timing: report,
    request: evalCase.request,
    age: ageOn(evalCase.birthDate, today),
    today,
    timeZone,
    conventions: {},
    returning: evalCase.returning,
  });
  return { evalCase, prompt, ids: new Set(readingIds(envelope, report)) };
});

const prices = models.some((m) => m.provider === 'openrouter') ? await openRouterPrices() : new Map<string, Price>();
const jobs = prepared.flatMap((p) => models.map((run) => ({ ...p, run })));
const priceOf = ({ provider, model }: EvalModel): Price | undefined =>
  provider === 'anthropic' ? ANTHROPIC_PRICES[model] : provider === 'openai' ? OPENAI_PRICES[model] : prices.get(model);
const judging = (JUDGE_ESTIMATE.input * JUDGE_PRICE.input + JUDGE_ESTIMATE.output * JUDGE_PRICE.output) / 1e6;
const estimate = jobs.reduce((sum, job) => {
  const price = priceOf(job.run);
  return price ? sum + ((job.prompt.length / 4) * price.input + ESTIMATED_OUTPUT * price.output) / 1e6 + judging : sum;
}, 0);
const unpriced = models.filter((m) => !priceOf(m)).map((m) => m.label);
console.log(`${jobs.length} readings: ${cases.length} charts × ${models.map((m) => m.label).join(', ')}.`);
console.log(
  `Estimated cost: about $${estimate.toFixed(2)}${unpriced.length ? ` plus ${unpriced.join(', ')} (no price found)` : ''}.`,
);
if (!process.argv.includes('--yes')) {
  const prompt = createInterface({ input: stdin, output: stdout });
  const answer = await prompt.question('Continue? [y/N] ');
  prompt.close();
  if (answer.trim().toLowerCase() !== 'y') process.exit(0);
}

const client = new Anthropic();
const runs = await inTurn(jobs, AT_ONCE, async (job): Promise<EvalRun> => {
  const started = performance.now();
  const { run } = job;
  const base = { caseName: job.evalCase.name, model: run.label };
  try {
    const answer =
      run.provider === 'anthropic'
        ? await askAnthropic(client, run.model, run.effort ?? 'medium', job.prompt)
        : run.provider === 'openai'
          ? await askChat(
              { name: 'OpenAI', base: OPENAI, key: openAiKey ?? '' },
              run.model,
              openAiBody(run.model, job.prompt),
              priceOf(run),
            )
          : await askChat(
              { name: 'OpenRouter', base: OPENROUTER, key: openRouterKey ?? '' },
              run.model,
              { model: run.model, max_tokens: MAX_TOKENS, messages: [{ role: 'user', content: job.prompt }] },
              priceOf(run),
            );
    const seconds = (performance.now() - started) / 1000;
    console.log(`${job.evalCase.name} · ${run.label}: ${answer.stop}, ${seconds.toFixed(0)} s`);
    const checks = checkReading(answer.text, job.ids);
    try {
      const judged = await judge(client, job.prompt, answer.text);
      return { ...base, ...answer, seconds, error: null, checks, support: judged.support, judgeCost: judged.cost };
    } catch (error) {
      // A failed judge leaves the reading and its other checks standing.
      console.error(`${job.evalCase.name} · ${run.label}: the judge failed:`, error);
      return { ...base, ...answer, seconds, error: null, checks, support: null, judgeCost: null };
    }
  } catch (error) {
    console.error(`${job.evalCase.name} · ${run.label} failed:`, error);
    const seconds = (performance.now() - started) / 1000;
    const failure = { text: '', inputTokens: 0, outputTokens: 0, cost: null, stop: 'error', servedBy: run.label };
    return {
      ...base,
      ...failure,
      seconds,
      error: error instanceof Error ? error.message : String(error),
      checks: null,
    };
  }
});

const out = new URL(`../.evals/${now.toISOString().slice(0, 16).replace(':', '-')}/`, import.meta.url);
mkdirSync(new URL('prompts/', out), { recursive: true });
mkdirSync(new URL('readings/', out), { recursive: true });
for (const p of prepared) writeFileSync(new URL(`prompts/${p.evalCase.name}.md`, out), p.prompt);
for (const run of runs) writeFileSync(new URL(readingFile(run), out), run.text);
writeFileSync(new URL('report.md', out), reportMarkdown(runs, { date: today, promptVersion: PROMPT_VERSION }));
console.log(`Report: ${new URL('report.md', out).pathname}`);
