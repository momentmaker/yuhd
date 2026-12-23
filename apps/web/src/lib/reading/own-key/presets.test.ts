import { describe, expect, it } from 'vitest';
import { PRESETS, presetById, presetOrigins } from './presets.ts';

describe('the provider presets', () => {
  it('are the eight hosted providers and the two local servers spec 7 names, in that order', () => {
    expect(PRESETS.map((preset) => preset.id)).toEqual([
      'anthropic',
      'openai',
      'openrouter',
      'deepseek',
      'gemini',
      'mistral',
      'groq',
      'xai',
      'ollama',
      'lmstudio',
    ]);
  });

  it('speak Anthropic Messages for Anthropic, and chat completions for every other', () => {
    const adapters = PRESETS.map((preset) => `${preset.id}:${preset.adapter}`);
    expect(adapters.filter((entry) => entry.endsWith(':anthropic'))).toEqual(['anthropic:anthropic']);
  });

  it("reach hosted providers over HTTPS, each with its key page, and local servers on this machine's ports", () => {
    const hosted = PRESETS.filter((preset) => !preset.local);
    const local = PRESETS.filter((preset) => preset.local);
    expect([
      hosted.every((preset) => preset.base.startsWith('https://') && preset.keyPage?.startsWith('https://')),
      local.map((preset) => preset.base),
      local.every((preset) => preset.keyPage === null && preset.local?.start !== ''),
    ]).toEqual([true, ['http://localhost:11434/v1', 'http://localhost:1234/v1'], true]);
  });

  it("start the local servers with room for the whole prompt: Ollama's default context can be shorter, and it cuts silently", () => {
    expect([presetById('ollama')?.local?.start, presetById('lmstudio')?.local?.start]).toEqual([
      'Start Ollama with OLLAMA_ORIGINS=https://yuhd.com and OLLAMA_CONTEXT_LENGTH=16384 set, then try again.',
      'Turn on Enable CORS in LM Studio’s server settings, load the model with a context length of 16384 or more, and start its server, then try again.',
    ]);
  });

  it('recommend at least one model each, but the local servers, whose models are whatever the visitor loaded', () => {
    expect(PRESETS.filter((preset) => !preset.local && preset.recommended.length === 0).map((p) => p.id)).toEqual([]);
  });

  it('give the origins the site may connect to, each once, for the Content Security Policy', () => {
    expect(presetOrigins()).toEqual([
      'https://api.anthropic.com',
      'https://api.openai.com',
      'https://openrouter.ai',
      'https://api.deepseek.com',
      'https://generativelanguage.googleapis.com',
      'https://api.mistral.ai',
      'https://api.groq.com',
      'https://api.grok.com',
      'http://localhost:11434',
      'http://localhost:1234',
    ]);
  });

  it('say why each recommended model is recommended, for the models with a line of their own, and only those', () => {
    const anthropic = presetById('anthropic');
    const stray = PRESETS.flatMap((preset) =>
      Object.keys(preset.notes ?? {}).filter((id) => !preset.recommended.includes(id)),
    );
    expect([anthropic?.notes?.['claude-opus-5-5'], stray]).toEqual(['the model these readings were tuned on', []]);
  });

  it('find a preset by its id, and none for an id not in the file', () => {
    expect([presetById('groq')?.name, presetById('elsewhere')]).toEqual(['Groq', undefined]);
  });
});
