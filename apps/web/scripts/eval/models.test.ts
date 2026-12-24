import { describe, expect, it } from 'vitest';
import { evalModels, openAiBody } from './models.ts';

const labels = (argv: string[]) => evalModels(argv).map((m) => m.label);

describe('evalModels', () => {
  it('asks Opus and Sonnet at medium effort when given no flags, named as before', () => {
    expect(labels([])).toEqual(['claude-opus-5-5', 'claude-sonnet-5-5']);
  });

  it('compares Claude’s efforts for the free path, naming each run by its effort', () => {
    expect(evalModels(['--anthropic=claude-opus-5-5', '--effort=medium,high'])).toEqual([
      { provider: 'anthropic', model: 'claude-opus-5-5', effort: 'medium', label: 'claude-opus-5-5@medium' },
      { provider: 'anthropic', model: 'claude-opus-5-5', effort: 'high', label: 'claude-opus-5-5@high' },
    ]);
  });

  it('asks OpenAI’s models directly, beside Claude', () => {
    expect(labels(['--anthropic=claude-opus-5-5', '--openai=gpt-6.2-sol,gpt-6.3-astra'])).toEqual([
      'claude-opus-5-5',
      'gpt-6.2-sol',
      'gpt-6.3-astra',
    ]);
  });

  it('asks no Claude model when given an empty list', () => {
    expect(labels(['--anthropic=', '--openai=gpt-6.2-sol'])).toEqual(['gpt-6.2-sol']);
  });

  it('refuses an effort Claude has no level for', () => {
    expect(() => evalModels(['--effort=huge'])).toThrow('--effort takes low, medium, high, xhigh, max; not huge');
  });
});

describe('openAiBody', () => {
  it('asks as the Worker asks a free reading: capped at 16,000 tokens', () => {
    expect(openAiBody('gpt-6.2-sol', 'p')).toEqual({
      model: 'gpt-6.2-sol',
      max_completion_tokens: 16_000,
      messages: [{ role: 'user', content: 'p' }],
    });
  });
});
