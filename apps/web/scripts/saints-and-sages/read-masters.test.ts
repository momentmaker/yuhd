import { describe, expect, it } from 'vitest';
import { keptProblems } from './read-masters.ts';

const kept = (text: string) => ({ text, prompt: '# A reading of one birth moment\n' });
const reading = { model: 'claude-opus-5-5', written: '2026-12-23', promptVersion: 1 };

describe('keptProblems', () => {
  it('finds nothing wrong with a kept reading that has its title, sections and a known prompt version', () => {
    expect(keptProblems(reading, kept('# The quiet clerk\n\n## The core\n\nHe kept his counsel.\n'))).toEqual([]);
  });

  it('says when a kept reading has no title for the index and the page to show', () => {
    expect(keptProblems(reading, kept('## The core\n\nHe kept his counsel.\n'))).toEqual(['it has no "# " title']);
  });

  it('says when a kept reading has no sections to turn as pages', () => {
    expect(keptProblems(reading, kept('# The quiet clerk\n\nHe kept his counsel.\n'))).toEqual([
      'it has no "## " sections',
    ]);
  });

  it('says when a kept reading names a prompt version this code has never written', () => {
    expect(keptProblems({ ...reading, promptVersion: 99 }, kept('# T\n\n## The core\n\nHe.\n'))).toEqual([
      'its prompt version 99 is newer than the remembered prompt here (1)',
    ]);
  });

  it('says when a kept reading has no prompt to show', () => {
    expect(keptProblems(reading, { text: '# T\n\n## The core\n\nHe.\n', prompt: ' \n' })).toEqual([
      'its prompt is empty',
    ]);
  });
});
