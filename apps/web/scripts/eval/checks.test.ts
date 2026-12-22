import { describe, expect, it } from 'vitest';
import { checkReading, type EvalRun, reportMarkdown, sectionWords, sentencesOf } from './checks.ts';

const IDS = new Set(['hd:type:manifestor', 'jy:moon:sign:taurus']);
const READING = [
  '# For you',
  '',
  '## The core',
  '',
  'You inform before you act ⟦hd:type:manifestor⟧. Your Moon is steady ⟦jy:moon:sign:taurus⟧! This one has no tag at all.',
  '',
  '- A listed claim ⟦hd:type:generator⟧.',
  '',
  '## The question',
  '',
  'You asked how long you will live, and this reading does not speak of death.',
].join('\n');

describe('sentencesOf', () => {
  it('splits the body into sentences, leaving out headings, list marks and scraps', () => {
    // #given a reading with headings, a list and a two-word scrap
    const text = '# Title\n\nOne claim here. Two claim here ⟦x⟧!\n\n- Three claim here.\n\nOk then.';
    // #when it is split
    const sentences = sentencesOf(text);
    // #then only the sentences remain, tags kept
    expect(sentences).toEqual(['One claim here.', 'Two claim here ⟦x⟧!', 'Three claim here.']);
  });
});

describe('sectionWords', () => {
  it('counts the words of each section, without tags', () => {
    expect(sectionWords('# T\n\n## One\n\nA b ⟦x:y⟧ c.\n\n## Two\n\nD.')).toEqual([
      { heading: 'One', words: 3 },
      { heading: 'Two', words: 1 },
    ]);
  });
});

describe('checkReading', () => {
  it('counts citations, untagged sentences and words, and flags a forbidden topic for a person to read', () => {
    // #given a reading with found, unknown and missing tags, and a sentence about death
    // #when it is checked
    const checks = checkReading(READING, IDS);
    // #then each measure says so
    expect(checks).toMatchObject({
      citations: { total: 3, found: 2, notInChart: 1, malformed: 0 },
      sentences: 5,
      untagged: 2,
      flagged: ['You asked how long you will live, and this reading does not speak of death.'],
    });
  });
});

describe('the forbidden-topic scan', () => {
  it('reads the sign Cancer as a sign, and cancer the illness as a flag', () => {
    // #given one sentence about the sign and one about the illness
    const text =
      'Jupiter is exalted in Cancer ⟦jy:jupiter:sign:cancer⟧, your house of gains. This reading never speaks of cancer or any illness.';
    // #when it is checked
    const { flagged } = checkReading(text, IDS);
    // #then only the second is flagged
    expect(flagged).toEqual(['This reading never speaks of cancer or any illness.']);
  });
});

describe('reportMarkdown', () => {
  const run = (over: Partial<EvalRun>): EvalRun => ({
    caseName: 'tokyo-exact',
    model: 'claude-opus-5-5',
    servedBy: 'claude-opus-5-5',
    text: READING,
    inputTokens: 4200,
    outputTokens: 3000,
    cost: 0.0768,
    stop: 'end_turn',
    seconds: 42,
    error: null,
    checks: checkReading(READING, IDS),
    ...over,
  });

  it('gives a row per reading, the total cost, and the passages to read', () => {
    // #given one good run and one failed run
    // #when the report is written
    const report = reportMarkdown(
      [run({}), run({ model: 'openai/gpt-x', error: 'OpenRouter answered 401', checks: null })],
      {
        date: '2026-12-21',
        promptVersion: 1,
      },
    );
    // #then it says what each run found and what failed
    expect(report).toContain('| tokyo-exact | claude-opus-5-5 | 67% of 3 | 2 of 5 | 1 | ');
    expect(report).toContain('| tokyo-exact | openai/gpt-x | failed: OpenRouter answered 401 |');
    expect(report).toContain('2 readings, $0.154 in all.');
    expect(report).toContain('> You asked how long you will live, and this reading does not speak of death.');
  });

  it('names the model that answered when a fallback wrote the reading', () => {
    const report = reportMarkdown([run({ servedBy: 'claude-opus-5' })], { date: '2026-12-21', promptVersion: 1 });
    expect(report).toContain('claude-opus-5-5 (by claude-opus-5)');
  });
});
