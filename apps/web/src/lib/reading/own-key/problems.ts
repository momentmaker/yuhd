/**
 * What went wrong, in the kinds spec §7 names: a rejected key; no credit or too many requests (one kind, since
 * providers mix them); a model the key can't use; a prompt longer than the model takes; a provider out of reach; and
 * the provider's own trouble. `no-browser` is a key whose organization the provider never lets a browser call
 * (Anthropic's, under zero data retention or HIPAA). Anything else is kept with the provider's own words.
 */
export type ProblemKind =
  'key' | 'no-browser' | 'limit' | 'model' | 'too-long' | 'unreachable' | 'unavailable' | 'other';
export type Problem = { kind: ProblemKind; said: string | null };
/** What the words need to know of the provider: a preset has it all (presets.ts). */
export type ProblemProvider = { name: string; keyPage: string | null; local?: { start: string } };

/** The most of the provider's own words a problem keeps. */
const SAID_MAX = 300;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const text = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

const saidOf = (words: string): string | null => words.trim().slice(0, SAID_MAX) || null;

/**
 * The error inside a provider's body: Anthropic's, OpenAI's and OpenRouter's `error` object, Gemini's list of one,
 * xAI's and Ollama's `error` string, Mistral's `detail`.
 */
function errorIn(body: unknown): { codes: string; status: number | null; said: string | null } {
  const outer = Array.isArray(body) ? body[0] : body;
  if (!isRecord(outer)) return { codes: '', status: null, said: null };
  const error = outer['error'];
  if (typeof error === 'string') return { codes: text(outer['code']), status: null, said: saidOf(error) };
  if (typeof outer['detail'] === 'string') return { codes: '', status: null, said: saidOf(outer['detail']) };
  if (!isRecord(error)) return { codes: '', status: null, said: null };
  const said = text(error['message']).trim();
  const code = error['code'];
  return {
    codes: [error['type'], code, error['status']].map(text).join(' '),
    // OpenRouter's errors, inside a stream too, carry the HTTP status they stand for as their code.
    status: typeof code === 'number' && code >= 400 && code < 600 ? code : null,
    said: said ? said.slice(0, SAID_MAX) : null,
  };
}

/** Words that decide the kind whatever the status: Anthropic refuses a browser for some organizations with a 401. */
const NO_BROWSER = /cors requests are not allowed/i;

/** Each kind with the statuses that mean it, and the words that mean it when the status doesn't say. */
const KINDS: readonly { kind: ProblemKind; status: (status: number) => boolean; words: RegExp }[] = [
  {
    kind: 'key',
    status: (s) => s === 401 || s === 403,
    words: /authentication|invalid_api_key|unauthenticated|permission_error|api key not valid|invalid api key/i,
  },
  {
    kind: 'limit',
    status: (s) => s === 402 || s === 429,
    words: /rate_limit|insufficient_quota|resource_exhausted|billing|credit|balance|quota|spend limit/i,
  },
  {
    kind: 'too-long',
    status: (s) => s === 413,
    words: /request_too_large|context_length|context length|prompt is too long|too many tokens/i,
  },
  {
    kind: 'model',
    status: (s) => s === 404,
    words:
      /not_found_error|model_not_found|no such model|(?:unknown|invalid) model|model .*(?:not found|does not exist)|no endpoints found/i,
  },
  { kind: 'unavailable', status: (s) => s >= 500, words: /overloaded|api_error|server_error|unavailable/i },
];

/**
 * A 403 is a refusal of many things (a model the key can't use, a flagged input, a region), so its words decide; with
 * none, or a key's words, it is the key.
 */
function refusedBy403(words: string, said: string | null): Problem {
  const known = KINDS.find((entry) => entry.words.test(words));
  if (known) return { kind: known.kind, said };
  return { kind: said ? 'other' : 'key', said };
}

/**
 * A provider's error, from its status (null for an error inside a stream) and its body, parsed if it was JSON. The
 * status decides; when it doesn't (a 400, or a stream's error), the error's own type and words do.
 */
export function problemOf(status: number | null, body: unknown): Problem {
  const { codes, status: named, said } = errorIn(body);
  const words = `${codes} ${said ?? ''}`;
  if (NO_BROWSER.test(words)) return { kind: 'no-browser', said };
  if (status === 403) return refusedBy403(words, said);
  const decided = status ?? named;
  const known =
    (decided === null ? undefined : KINDS.find((entry) => entry.status(decided))) ??
    KINDS.find((entry) => entry.words.test(words));
  return { kind: known?.kind ?? 'other', said };
}

const shown = (url: string): string => url.replace(/^https?:\/\//, '');

/** The problem in plain words for the reading page (spec §7). */
export function problemWords(problem: Problem, provider: ProblemProvider, model: string): string {
  const { name } = provider;
  switch (problem.kind) {
    case 'key':
      return provider.keyPage
        ? `${name} didn’t accept this key. Check it, or make a new one at ${shown(provider.keyPage)}.`
        : `${name} didn’t accept this key. Check it and try again.`;
    case 'no-browser':
      return `${name} won’t take a call from a browser for this key’s organization. Use another key, or copy the prompt instead.`;
    case 'limit':
      return `${name} says this key is out of credit, or has sent too many requests. Check its balance, or wait a minute and try again.`;
    case 'model':
      return `${name} has no model called ${model} that this key can use. Choose another.`;
    case 'too-long':
      return provider.local
        ? `The prompt is longer than ${model} takes as ${name} runs it. ${provider.local.start}`
        : `The prompt is longer than ${model} takes. Choose a model that reads more.`;
    case 'unreachable':
      return provider.local
        ? `Can’t reach ${name}. ${provider.local.start} Your browser may ask to let this site reach apps on this computer: allow it. Safari can’t reach them at all; use another browser for ${name}.`
        : `Can’t reach ${name}. Check your connection and try again.`;
    case 'unavailable':
      return `${name} couldn’t answer just now. Try again in a minute.`;
    case 'other':
      return problem.said
        ? `${name} couldn’t write this reading. It said: “${problem.said}”`
        : `${name} couldn’t write this reading. Try again, or choose another model.`;
  }
}

/** How a follow-up's answer ended before its end, besides a problem: words with nowhere to be kept (spec §7). */
export type AnswerEnd = { kind: 'cut-short' | 'refused' | 'dropped'; said: null };

/**
 * A follow-up's problem, or how its answer ended early, in plain words that fit an answer and offer only what the page
 * can do: a follow-up is asked with the reading's own model while its key is held, so there is no model to choose here.
 */
export function answerWords(problem: Problem | AnswerEnd, provider: ProblemProvider, model: string): string {
  const { name } = provider;
  switch (problem.kind) {
    case 'cut-short':
      return 'The answer ran out of room before its end, so it wasn’t kept. Ask a narrower question.';
    case 'refused':
      return `${name} stopped the answer partway, so it wasn’t kept. Ask again, or put it another way.`;
    case 'dropped':
      return 'The connection closed before the answer finished, so it wasn’t kept. Ask again.';
    case 'no-browser':
      return `${name} won’t take a call from a browser for this key’s organization, so it can’t answer here.`;
    case 'model':
      return `${name} has no model called ${model} that this key can use, so it can’t answer this reading’s questions.`;
    case 'too-long':
      return provider.local
        ? `The reading and its questions so far are longer than ${model} takes as ${name} runs it. ${provider.local.start}`
        : `The reading and its questions so far are longer than ${model} takes, so it can’t answer more of them.`;
    case 'other':
      return problem.said
        ? `${name} couldn’t answer this question. It said: “${problem.said}”`
        : `${name} couldn’t answer this question.`;
    default:
      return problemWords(problem, provider, model);
  }
}
