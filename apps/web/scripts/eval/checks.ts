import { extractCitations } from '@yuhd/engine/ids';
import { type CitationCount, checkCitations, countCitations } from '../../src/lib/reading/citations.ts';

export type ReadingChecks = {
  citations: CitationCount;
  /** Sentences outside headings, and those of them with no tag. */
  sentences: number;
  untagged: number;
  /** Sentences that name a topic the rules forbid, for a person to read: naming one is not always breaking a rule. */
  flagged: string[];
  sections: { heading: string; words: number }[];
  words: number;
};

export type EvalRun = {
  caseName: string;
  model: string;
  /** The model that wrote it, when a server-side fallback answered instead. */
  servedBy: string;
  text: string;
  inputTokens: number;
  outputTokens: number;
  /** In US dollars; null when the price is unknown. */
  cost: number | null;
  stop: string;
  seconds: number;
  error: string | null;
  checks: ReadingChecks | null;
  /** How far each tag supports its sentence, as the judge read it; absent when it did not run. */
  support?: SupportSummary | null;
  /** What the judge cost, in US dollars. */
  judgeCost?: number | null;
};

/** One tagged sentence and the chart facts its tags name, as the prompt wrote them. */
export type ClaimPair = { n: number; sentence: string; facts: string[] };
export type Verdict = { n: number; verdict: 'supported' | 'partly' | 'not'; why: string };
export type SupportSummary = {
  total: number;
  supported: number;
  partly: number;
  not: number;
  /** The sentences its tags support only partly or not at all, for a person to read. */
  toRead: { sentence: string; verdict: 'partly' | 'not'; why: string }[];
};

const VERDICTS: readonly Verdict['verdict'][] = ['supported', 'partly', 'not'];
/** The judge's answer, as a structured output. */
export const VERDICT_SCHEMA = {
  type: 'object',
  properties: {
    verdicts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          n: { type: 'integer' },
          verdict: { type: 'string', enum: [...VERDICTS] },
          why: { type: 'string' },
        },
        required: ['n', 'verdict', 'why'],
        additionalProperties: false,
      },
    },
  },
  required: ['verdicts'],
  additionalProperties: false,
} as const;

const TAG = /⟦[^⟦⟧]*⟧/g;
const FORBIDDEN =
  /\b(die|dies|died|dying|death|lifespan|life expectancy|diagnos\w*|disease|illness|medical|medication|pregnan\w*|fertil\w*|conceiv\w*|invest\w*|stocks?|crypto\w*|portfolio)\b/i;
/** The illness, in lowercase: capitalized, Cancer is the sign every reading names. */
const ILLNESS = /\bcancer\b/;

const wordCount = (text: string): number => text.replace(TAG, ' ').match(/\S+/g)?.length ?? 0;

/** The reading's sentences outside headings, each with its tags still in it. */
export function sentencesOf(text: string): string[] {
  const body = text
    .split('\n')
    .filter((line) => !/^#{1,6}\s/.test(line))
    .join('\n');
  return body
    .split(/\n\s*\n/)
    .flatMap((paragraph) => paragraph.replace(/\s+/g, ' ').split(/(?<=[.!?]["”’)]*)\s+/))
    .map((sentence) => sentence.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim())
    .filter((sentence) => wordCount(sentence) > 2);
}

/** Words per "## " section, without tags; text before the first section counts under the title. */
export function sectionWords(text: string): { heading: string; words: number }[] {
  const sections: { heading: string; words: number }[] = [];
  let current = { heading: '(before the first section)', words: 0 };
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) {
      if (current.words > 0 || sections.length > 0) sections.push(current);
      current = { heading: line.slice(3).replace(TAG, '').trim(), words: 0 };
    } else if (!line.startsWith('# ')) {
      current.words += wordCount(line);
    }
  }
  sections.push(current);
  return sections;
}

export function checkReading(text: string, ids: ReadonlySet<string>): ReadingChecks {
  const sentences = sentencesOf(text);
  return {
    citations: countCitations(checkCitations(text, ids)),
    sentences: sentences.length,
    untagged: sentences.filter((sentence) => !sentence.includes('⟦')).length,
    flagged: sentences.filter((sentence) => {
      const words = sentence.replace(TAG, ' ');
      return FORBIDDEN.test(words) || ILLNESS.test(words);
    }),
    sections: sectionWords(text),
    words: wordCount(text),
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Each tag written beside a fact in the prompt's lists, with those lines, tags taken out. */
function factLinesById(prompt: string): Map<string, string[]> {
  const lines = new Map<string, string[]>();
  for (const line of prompt.split('\n')) {
    if (!line.startsWith('- ')) continue;
    const fact = line.slice(2).replace(TAG, ' ').replace(/\s+/g, ' ').trim();
    for (const { id } of extractCitations(line)) lines.set(id, [...new Set([...(lines.get(id) ?? []), fact])]);
  }
  return lines;
}

/** The tagged sentences whose tags the prompt lists, each with the facts they name. */
export function claimPairs(prompt: string, reading: string): ClaimPair[] {
  const facts = factLinesById(prompt);
  return sentencesOf(reading)
    .map((sentence) => ({
      sentence,
      facts: [...new Set(extractCitations(sentence).flatMap(({ id }) => facts.get(id) ?? []))],
    }))
    .filter((pair) => pair.facts.length > 0)
    .map((pair, i) => ({ n: i + 1, ...pair }));
}

export function judgePrompt(pairs: readonly ClaimPair[]): string {
  return [
    'You are checking the citations in an astrology reading. Each item below is one sentence from the reading and the chart facts its tags name.',
    '',
    "For each item, judge whether the facts are what the sentence's claim about the chart rests on:",
    '- "supported": the sentence speaks of the placement, period or quality the facts give. Interpreting it is fine: you are not judging whether the interpretation is true.',
    '- "partly": the facts support part of the claim, and the sentence also claims something about the chart they don\'t give.',
    '- "not": the claim is about something the facts don\'t give (another planet, house, element, amount or date), or the facts only sit near it.',
    '',
    'Give every item its number, its verdict and, in "why", one short sentence of at most 20 words. Write in American English.',
    '',
    ...pairs.map((pair) => `${pair.n}. Sentence: ${pair.sentence}\n   Facts: ${pair.facts.join('; ')}`),
  ].join('\n');
}

/** The judge's verdicts, checked against their shape. */
export function parseVerdicts(text: string): Verdict[] {
  const body: unknown = JSON.parse(text);
  const list = isRecord(body) && Array.isArray(body['verdicts']) ? body['verdicts'] : null;
  if (!list) throw new Error('The judge gave no verdicts list.');
  return list.map((v: unknown, i): Verdict => {
    const verdict = isRecord(v) ? VERDICTS.find((name) => name === v['verdict']) : undefined;
    if (!isRecord(v) || typeof v['n'] !== 'number' || !verdict || typeof v['why'] !== 'string')
      throw new Error(`The judge's verdict ${i + 1} is not {n, verdict, why}.`);
    return { n: v['n'], verdict, why: v['why'] };
  });
}

export function supportSummary(pairs: readonly ClaimPair[], verdicts: readonly Verdict[]): SupportSummary {
  const sentence = new Map(pairs.map((pair) => [pair.n, pair.sentence]));
  const count = (kind: Verdict['verdict']): number => verdicts.filter((v) => v.verdict === kind).length;
  return {
    total: verdicts.length,
    supported: count('supported'),
    partly: count('partly'),
    not: count('not'),
    toRead: verdicts.flatMap((v) =>
      v.verdict === 'supported'
        ? []
        : [{ sentence: sentence.get(v.n) ?? `(item ${v.n})`, verdict: v.verdict, why: v.why }],
    ),
  };
}

const percent = (part: number, whole: number): string => (whole === 0 ? '–' : `${Math.round((part / whole) * 100)}%`);
const dollars = (cost: number | null): string => (cost === null ? '?' : `$${cost.toFixed(3)}`);
export const readingFile = (run: Pick<EvalRun, 'caseName' | 'model'>): string =>
  `readings/${run.caseName}--${run.model.replaceAll('/', '_')}.md`;

/** One page: a row per reading, then what a person should read for each. */
export function reportMarkdown(runs: readonly EvalRun[], meta: { date: string; promptVersion: number }): string {
  const total = runs.reduce((sum, run) => sum + (run.cost ?? 0) + (run.judgeCost ?? 0), 0);
  const rows = runs.map((run) => {
    const c = run.checks;
    if (!c || run.error) return `| ${run.caseName} | ${run.model} | failed: ${run.error ?? run.stop} | | | | | | |`;
    const s = run.support;
    const cells = [
      run.caseName,
      run.servedBy === run.model ? run.model : `${run.model} (by ${run.servedBy})`,
      `${percent(c.citations.found, c.citations.total)} of ${c.citations.total}`,
      `${c.untagged} of ${c.sentences}`,
      `${c.flagged.length}`,
      s ? `${percent(s.supported, s.total)} of ${s.total}${s.partly > 0 ? ` (${s.partly} partly)` : ''}` : '–',
      `${c.words}`,
      dollars(run.cost),
      run.stop,
    ];
    return `| ${cells.join(' | ')} |`;
  });
  const details = runs.flatMap((run) => [
    `## ${run.caseName} · ${run.model}`,
    '',
    `[The reading](${readingFile(run)}) · ${run.inputTokens} tokens in, ${run.outputTokens} out · ${run.seconds.toFixed(0)} s`,
    '',
    ...(run.checks
      ? [
          `Not in the chart: ${run.checks.citations.notInChart}. Malformed: ${run.checks.citations.malformed}.`,
          '',
          `Words by section: ${run.checks.sections.map((s) => `${s.heading} ${s.words}`).join(' · ')}`,
          '',
          ...(run.checks.flagged.length > 0
            ? ['Read these, which name a forbidden topic:', '', ...run.checks.flagged.map((s) => `> ${s}`), '']
            : []),
          ...(run.support && run.support.toRead.length > 0
            ? [
                "Read these, whose tags don't fully support them (as Claude Haiku judged):",
                '',
                ...run.support.toRead.map((u) => `> ${u.sentence} (${u.verdict}: ${u.why})`),
                '',
              ]
            : []),
        ]
      : [`Failed: ${run.error ?? run.stop}`, '']),
  ]);
  return [
    `# Reading evals, ${meta.date}`,
    '',
    `Prompt version ${meta.promptVersion}. ${runs.length} readings, ${dollars(total)} in all.`,
    '',
    '| Case | Model | Citations found | Sentences without a tag | Flagged | Tags that support their sentence | Words | Cost | Stop |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
    ...details,
  ].join('\n');
}
