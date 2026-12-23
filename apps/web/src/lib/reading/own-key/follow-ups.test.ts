import { describe, expect, it } from 'vitest';
import { readingOf } from '../testing.ts';
import { followUpWith, threadPage, withAnswer } from './follow-ups.ts';
import { KeyRing } from './keys.ts';

const asked = new Date('2026-12-23T10:00:00.000Z');
const answered = new Date('2026-12-23T10:00:20.000Z');
const ownKey = readingOf({
  profileId: 'p1',
  source: { path: 'own-key', provider: 'anthropic', model: 'claude-opus-5-5' },
});
const copied = readingOf({ profileId: 'p1', source: { path: 'copy' } });

describe('withAnswer', () => {
  it("adds a question and its answer to the end of the reading's thread, so its turns alternate (spec §7)", () => {
    const once = withAnswer(ownKey, 'What about Saturn?', 'Saturn ⟦jy:saturn:sign:aquarius⟧.', asked, answered);
    const twice = withAnswer(once, 'And now?', 'Begin.', asked, answered);
    expect(twice.thread).toEqual([
      { role: 'visitor', text: 'What about Saturn?', at: '2026-12-23T10:00:00.000Z' },
      { role: 'reader', text: 'Saturn ⟦jy:saturn:sign:aquarius⟧.', at: '2026-12-23T10:00:20.000Z' },
      { role: 'visitor', text: 'And now?', at: '2026-12-23T10:00:00.000Z' },
      { role: 'reader', text: 'Begin.', at: '2026-12-23T10:00:20.000Z' },
    ]);
  });

  it('refuses a turn with nothing in it, which a provider would refuse to read back', () => {
    expect(() => withAnswer(ownKey, ' ', 'An answer.', asked, answered)).toThrow(/question and its answer/);
    expect(() => withAnswer(ownKey, 'A question?', '', asked, answered)).toThrow(/question and its answer/);
  });
});

describe('threadPage', () => {
  it('is no page for a reading with no questions', () => {
    expect(threadPage([], new Set(), 'UTC')).toBeNull();
  });

  it('is one more page, Your questions: each question as a quote, then its answer with its tags checked', () => {
    const thread = withAnswer(
      ownKey,
      'What about Saturn?',
      'Saturn turns ⟦jy:saturn:sign:aquarius⟧.',
      asked,
      answered,
    ).thread;
    const page = threadPage(thread, new Set(['jy:saturn:sign:aquarius']), 'UTC');
    expect([page?.title, page?.blocks.map((b) => b.kind)]).toEqual([
      'Your questions',
      ['heading', 'quote', 'paragraph'],
    ]);
    const answer = page?.blocks[2];
    const citation = answer?.kind === 'paragraph' ? answer.children.find((c) => c.kind === 'citation') : undefined;
    expect(citation?.kind === 'citation' && citation.status).toBe('found');
  });

  it("keeps a visitor's own brackets in a question as words, never as a citation", () => {
    const thread = withAnswer(ownKey, 'What is ⟦hd:type:manifestor⟧?', 'You begin.', asked, answered).thread;
    const question = threadPage(thread, new Set(['hd:type:manifestor']), 'UTC')?.blocks[1];
    expect(question).toEqual({
      kind: 'quote',
      children: [{ kind: 'em', children: [{ kind: 'text', text: 'What is ⟦hd:type:manifestor⟧?' }] }],
    });
  });

  it('dates each question as the page does, You asked, and sets it in italic, its own voice (the finish review)', () => {
    const thread = withAnswer(ownKey, 'And now?', 'Begin.', asked, answered).thread;
    const [day, question] = threadPage(thread, new Set(), 'UTC')?.blocks ?? [];
    expect([day, question?.kind === 'quote' && question.children[0]?.kind]).toEqual([
      { kind: 'heading', level: 3, children: [{ kind: 'text', text: 'You asked, December 23' }] },
      'em',
    ]);
  });
});

describe('followUpWith', () => {
  const ring = (...held: [string, string][]): KeyRing => {
    const keys = new KeyRing(undefined);
    for (const [preset, key] of held) keys.hold(preset, key);
    return keys;
  };

  it("asks with the reading's own provider and model when its key is held", () => {
    const asking = followUpWith(
      ownKey,
      { preset: 'openai', model: 'gpt-6.2-sol' },
      ring(['anthropic', 'sk-ant'], ['openai', 'sk-oa']),
    );
    expect([asking?.preset.id, asking?.model.id, asking?.key]).toEqual(['anthropic', 'claude-opus-5-5', 'sk-ant']);
  });

  it('asks with the visitor’s own choice for a reading from a chat, or when the reading’s key is gone', () => {
    const choice = { preset: 'openai', model: 'gpt-6.2-sol' };
    expect([
      followUpWith(copied, choice, ring(['openai', 'sk-oa']))?.preset.id,
      followUpWith(ownKey, choice, ring(['openai', 'sk-oa']))?.preset.id,
    ]).toEqual(['openai', 'openai']);
  });

  it("names a preset's own model as its provider names it, with no request (the finish review)", () => {
    expect(followUpWith(ownKey, null, ring(['anthropic', 'sk-ant']))?.model.name).toBe('Claude Opus 5.5');
  });

  it('names a model outside the presets by its ID', () => {
    const choice = { preset: 'openai', model: 'gpt-7-preview' };
    expect(followUpWith(ownKey, choice, ring(['openai', 'sk-oa']))?.model.name).toBe('gpt-7-preview');
  });

  it('is nothing to ask with when no key is held for either', () => {
    expect(followUpWith(ownKey, { preset: 'openai', model: 'gpt-6.2-sol' }, ring())).toBeNull();
  });

  it('asks a server on this computer with no key', () => {
    const local = readingOf({
      profileId: 'p1',
      source: { path: 'own-key', provider: 'ollama', model: 'llama3.3:70b' },
    });
    expect(followUpWith(local, null, ring())).toMatchObject({ key: '', model: { id: 'llama3.3:70b' } });
  });
});
