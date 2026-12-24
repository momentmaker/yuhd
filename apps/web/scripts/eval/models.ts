/** Where an eval reading is asked: Anthropic with its SDK, OpenAI directly as the Worker asks it, or OpenRouter. */
export type EvalModel = {
  provider: 'anthropic' | 'openai' | 'openrouter';
  model: string;
  /** Claude's effort; null for the others. */
  effort: string | null;
  /** How the report names the run: the model, and its effort when the run compares efforts. */
  label: string;
};

export const ANTHROPIC_MODELS: readonly string[] = ['claude-opus-5-5', 'claude-sonnet-5-5'];
const EFFORTS: readonly string[] = ['low', 'medium', 'high', 'xhigh', 'max'];
/** The most a reading may write, as the evals and the free path both ask (free-reading spec §5). */
export const MAX_TOKENS = 16_000;

/**
 * US dollars per million tokens, in and out, for the OpenAI models a free reading may use (free-reading spec §1.1):
 * from third-party price lists in December 2026, since OpenAI publishes no price API.
 */
export const OPENAI_PRICES: Readonly<Record<string, { input: number; output: number }>> = {
  'gpt-6.2-sol': { input: 2, output: 10 },
  'gpt-6.3-astra': { input: 8, output: 40 },
};

const flag = (argv: readonly string[], name: string): string | undefined =>
  argv.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const list = (value: string | undefined): string[] | undefined => value?.split(',').filter(Boolean);

/**
 * The models an eval run asks, from its flags: `--anthropic=<ids>` (Opus and Sonnet by default),
 * `--effort=<levels>` (medium by default; several compare Claude's efforts, as the free path's choice needs),
 * `--openai=<ids>` and `--openrouter=<ids>`.
 */
export function evalModels(argv: readonly string[]): EvalModel[] {
  const efforts = list(flag(argv, 'effort')) ?? ['medium'];
  const unknown = efforts.filter((effort) => !EFFORTS.includes(effort));
  if (unknown.length > 0) throw new Error(`--effort takes ${EFFORTS.join(', ')}; not ${unknown.join(', ')}`);
  const comparing = efforts.length > 1 || efforts[0] !== 'medium';
  const anthropic = (list(flag(argv, 'anthropic')) ?? [...ANTHROPIC_MODELS]).flatMap((model) =>
    efforts.map(
      (effort): EvalModel => ({
        provider: 'anthropic',
        model,
        effort,
        label: comparing ? `${model}@${effort}` : model,
      }),
    ),
  );
  const others = (provider: 'openai' | 'openrouter'): EvalModel[] =>
    (list(flag(argv, provider)) ?? []).map((model) => ({ provider, model, effort: null, label: model }));
  return [...anthropic, ...others('openai'), ...others('openrouter')];
}

/** The body of a direct OpenAI eval request: as the Worker asks for a free reading, capped at 16,000 tokens. */
export function openAiBody(model: string, prompt: string): Record<string, unknown> {
  return { model, max_completion_tokens: MAX_TOKENS, messages: [{ role: 'user', content: prompt }] };
}
