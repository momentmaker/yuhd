/**
 * The providers the own-key path can reach (spec §7), in one file: the page's choices, and the origins the site's
 * Content Security Policy lets it connect to, so the two can't drift apart. Adding a provider is a change to this file.
 * Checked against each provider's documentation and a browser's preflight on 2026-12-22: every hosted one answers a
 * call from a browser. Recommended models come first in the provider's own list; one the list lacks is skipped.
 */
export type Preset = {
  id: string;
  name: string;
  /** The API's shape: Anthropic Messages, or OpenAI-compatible chat completions. */
  adapter: 'anthropic' | 'openai';
  /** The API's base: replies are asked for at `/messages` or `/chat/completions` under it, models at `/models`. */
  base: string;
  /** Where the visitor makes a key; null for a local server, which takes none. */
  keyPage: string | null;
  recommended: readonly string[];
  /** Why a recommended model is recommended, by its ID, where the comps give it a line (decision 4). */
  notes?: Readonly<Record<string, string>>;
  /** The names the provider's own list gives its recommended models, so a reading can name one with no request. */
  names?: Readonly<Record<string, string>>;
  /**
   * A server on the visitor's own machine, and how to start one the page can reach with room for the whole prompt:
   * Ollama's default context can be shorter than the prompt, and it cuts a prompt silently.
   */
  local?: { start: string };
};

export const PRESETS: readonly Preset[] = [
  {
    id: 'anthropic',
    name: 'Anthropic',
    adapter: 'anthropic',
    base: 'https://api.anthropic.com/v1',
    keyPage: 'https://platform.claude.com/keys/api-keys',
    // The two models the prompt's evals approved (spec §8.1).
    recommended: ['claude-opus-5-5', 'claude-sonnet-5-5'],
    notes: {
      'claude-opus-5-5': 'the model these readings were tuned on',
      'claude-sonnet-5-5': 'tuned on too; quicker, and costs less',
    },
    names: { 'claude-opus-5-5': 'Claude Opus 5.5', 'claude-sonnet-5-5': 'Claude Sonnet 5.5' },
  },
  {
    id: 'openai',
    name: 'OpenAI',
    adapter: 'openai',
    base: 'https://api.openai.com/v1',
    keyPage: 'https://platform.openai.com/api-keys',
    recommended: ['gpt-6.3-astra', 'gpt-6.2-sol'],
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    adapter: 'openai',
    base: 'https://openrouter.ai/api/v1',
    keyPage: 'https://openrouter.ai/keys',
    recommended: ['anthropic/claude-opus-5.5', 'anthropic/claude-sonnet-5.5', 'openai/gpt-6.2-sol'],
    notes: {
      'anthropic/claude-opus-5.5': 'the model these readings were tuned on',
      'anthropic/claude-sonnet-5.5': 'tuned on too; quicker, and costs less',
    },
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    adapter: 'openai',
    base: 'https://api.deepseek.com',
    keyPage: 'https://platform.deepseek.com/api_keys',
    recommended: ['deepseek-v4-pro', 'deepseek-flash'],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    adapter: 'openai',
    base: 'https://generativelanguage.googleapis.com/v1beta/openai',
    keyPage: 'https://aistudio.google.com/apikey',
    recommended: ['gemini-helium', 'gemini-4-neon'],
  },
  {
    id: 'mistral',
    name: 'Mistral',
    adapter: 'openai',
    base: 'https://api.mistral.ai/v1',
    keyPage: 'https://console.mistral.ai/api-keys',
    recommended: ['mistral-large-latest', 'mistral-small-latest'],
  },
  {
    id: 'groq',
    name: 'Groq',
    adapter: 'openai',
    base: 'https://api.groq.com/openai/v1',
    keyPage: 'https://console.groq.com/keys',
    recommended: ['openai/gpt-oss-120b'],
  },
  {
    id: 'xai',
    name: 'xAI',
    adapter: 'openai',
    base: 'https://api.grok.com/v1',
    keyPage: 'https://console.x.ai/team/default/api-keys',
    recommended: ['grok-4.7'],
  },
  {
    id: 'ollama',
    name: 'Ollama',
    adapter: 'openai',
    base: 'http://localhost:11434/v1',
    keyPage: null,
    recommended: [],
    local: {
      start: 'Start Ollama with OLLAMA_ORIGINS=https://yuhd.com and OLLAMA_CONTEXT_LENGTH=16384 set, then try again.',
    },
  },
  {
    id: 'lmstudio',
    name: 'LM Studio',
    adapter: 'openai',
    base: 'http://localhost:1234/v1',
    keyPage: null,
    recommended: [],
    local: {
      start:
        'Turn on Enable CORS in LM Studio’s server settings, load the model with a context length of 16384 or more, and start its server, then try again.',
    },
  },
];

/** Every origin the presets reach, each once: all the site may connect to beyond itself and its analytics. */
export function presetOrigins(): string[] {
  return [...new Set(PRESETS.map((preset) => new URL(preset.base).origin))];
}

export function presetById(id: string): Preset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}

/** A model's name as its provider lists it, where the preset knows it; otherwise its ID, as a reading keeps it. */
export function modelName(preset: Preset, id: string): string {
  return preset.names?.[id] ?? id;
}
