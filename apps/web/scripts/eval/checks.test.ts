import { describe, expect, it } from 'vitest';
import {
  checkReading,
  claimPairs,
  type EvalRun,
  judgePrompt,
  parseVerdicts,
  reportMarkdown,
  sectionWords,
  sentencesOf,
  supportSummary,
} from './checks.ts';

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

const PROMPT = [
  '## Citations',
  '',
  'For example ⟦hd:type:manifestor⟧.',
  '',
  '- Type: Manifestor (Strategy: to inform before acting) ⟦hd:type:manifestor⟧ Holds if the birth time is right.',
  '- Moon: Taurus 27° (house 9 · exalted) ⟦jy:moon:sign:taurus⟧ ⟦jy:moon:house:9⟧',
].join('\n');

describe('claimPairs', () => {
  it('pairs each tagged sentence with the fact lines its tags name, once each, skipping tags not in the prompt', () => {
    // #given a reading with a tagged sentence, one carrying two tags of one fact, an untagged one and an unknown tag
    const reading =
      'You begin things ⟦hd:type:manifestor⟧. Your Moon is at home in the ninth ⟦jy:moon:sign:taurus⟧ ⟦jy:moon:house:9⟧. No tag here at all. A made-up claim here ⟦hd:gate:99⟧.';
    // #when it is paired
    const pairs = claimPairs(PROMPT, reading);
    // #then two pairs remain, each with its facts written without tags
    expect(pairs).toEqual([
      {
        n: 1,
        sentence: 'You begin things ⟦hd:type:manifestor⟧.',
        facts: ['Type: Manifestor (Strategy: to inform before acting) Holds if the birth time is right.'],
      },
      {
        n: 2,
        sentence: 'Your Moon is at home in the ninth ⟦jy:moon:sign:taurus⟧ ⟦jy:moon:house:9⟧.',
        facts: ['Moon: Taurus 27° (house 9 · exalted)'],
      },
    ]);
  });
});

describe('parseVerdicts', () => {
  it("reads the judge's verdicts", () => {
    // #given the judge's JSON
    const text = '{"verdicts":[{"n":1,"verdict":"supported","why":"The type is the fact."}]}';
    // #when it is read
    // #then each verdict keeps its number, verdict and reason
    expect(parseVerdicts(text)).toEqual([{ n: 1, verdict: 'supported', why: 'The type is the fact.' }]);
  });

  it('refuses an answer that is not the verdict shape', () => {
    // #given a verdict outside the three
    const text = '{"verdicts":[{"n":1,"verdict":"maybe","why":""}]}';
    // #when it is read
    // #then it throws, naming the problem
    expect(() => parseVerdicts(text)).toThrow(/verdict/);
  });
});

describe('supportSummary', () => {
  it('counts the verdicts and lists every sentence its tags do not fully support, with the verdict and reason', () => {
    // #given three pairs: supported, partly and not
    const pairs = claimPairs(
      PROMPT,
      'You begin things ⟦hd:type:manifestor⟧. Your Moon in the ninth is your mother ⟦jy:moon:house:9⟧. Your Mars is strong ⟦jy:moon:sign:taurus⟧.',
    );
    const verdicts = [
      { n: 1, verdict: 'supported' as const, why: 'The type.' },
      { n: 2, verdict: 'partly' as const, why: 'The house, not the mother.' },
      { n: 3, verdict: 'not' as const, why: 'The fact is the Moon, not Mars.' },
    ];
    // #when they are summed up
    const summary = supportSummary(pairs, verdicts);
    // #then the counts show, and both sentences to read
    expect(summary).toEqual({
      total: 3,
      supported: 1,
      partly: 1,
      not: 1,
      toRead: [
        {
          sentence: 'Your Moon in the ninth is your mother ⟦jy:moon:house:9⟧.',
          verdict: 'partly',
          why: 'The house, not the mother.',
        },
        {
          sentence: 'Your Mars is strong ⟦jy:moon:sign:taurus⟧.',
          verdict: 'not',
          why: 'The fact is the Moon, not Mars.',
        },
      ],
    });
  });
});

describe('reportMarkdown, with the judge', () => {
  it('gives the share of tags that support their sentence, and the ones to read', () => {
    // #given a run the judge read
    const pairs = claimPairs(PROMPT, 'Your Mars is strong ⟦jy:moon:sign:taurus⟧.');
    const support = supportSummary(pairs, [{ n: 1, verdict: 'not', why: 'The fact is the Moon.' }]);
    const run: EvalRun = {
      caseName: 'tokyo-exact',
      model: 'claude-opus-5-5',
      servedBy: 'claude-opus-5-5',
      text: READING,
      inputTokens: 1,
      outputTokens: 1,
      cost: 0.01,
      stop: 'end_turn',
      seconds: 1,
      error: null,
      checks: checkReading(READING, IDS),
      support,
    };
    // #when the report is written
    const report = reportMarkdown([run], { date: '2026-12-22', promptVersion: 1 });
    // #then the row and the passage say so
    expect(report).toContain('| 0% of 1 |');
    expect(report).toContain('> Your Mars is strong ⟦jy:moon:sign:taurus⟧. (not: The fact is the Moon.)');
  });
});

describe('judgePrompt', () => {
  it('numbers each sentence with the facts its tags name, and judges support, not truth', () => {
    // #given one pair
    const pairs = claimPairs(PROMPT, 'You begin things ⟦hd:type:manifestor⟧.');
    // #when the judge's prompt is written
    const prompt = judgePrompt(pairs);
    // #then it carries the item and says what to judge
    expect(prompt).toContain(
      '1. Sentence: You begin things ⟦hd:type:manifestor⟧.\n   Facts: Type: Manifestor (Strategy: to inform before acting) Holds if the birth time is right.',
    );
  });

  it('asks for its reasons in American English', () => {
    // #given one pair
    const pairs = claimPairs(PROMPT, 'You begin things ⟦hd:type:manifestor⟧.');
    // #when the judge's prompt is written
    // #then it asks for American spelling
    expect(judgePrompt(pairs)).toContain('Write in American English.');
  });
});
