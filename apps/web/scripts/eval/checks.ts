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
};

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

const percent = (part: number, whole: number): string => (whole === 0 ? '–' : `${Math.round((part / whole) * 100)}%`);
const dollars = (cost: number | null): string => (cost === null ? '?' : `$${cost.toFixed(3)}`);
export const readingFile = (run: Pick<EvalRun, 'caseName' | 'model'>): string =>
  `readings/${run.caseName}--${run.model.replaceAll('/', '_')}.md`;

/** One page: a row per reading, then what a person should read for each. */
export function reportMarkdown(runs: readonly EvalRun[], meta: { date: string; promptVersion: number }): string {
  const total = runs.reduce((sum, run) => sum + (run.cost ?? 0), 0);
  const rows = runs.map((run) => {
    const c = run.checks;
    if (!c || run.error) return `| ${run.caseName} | ${run.model} | failed: ${run.error ?? run.stop} | | | | | |`;
    const cells = [
      run.caseName,
      run.servedBy === run.model ? run.model : `${run.model} (by ${run.servedBy})`,
      `${percent(c.citations.found, c.citations.total)} of ${c.citations.total}`,
      `${c.untagged} of ${c.sentences}`,
      `${c.flagged.length}`,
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
        ]
      : [`Failed: ${run.error ?? run.stop}`, '']),
  ]);
  return [
    `# Reading evals, ${meta.date}`,
    '',
    `Prompt version ${meta.promptVersion}. ${runs.length} readings, ${dollars(total)} in all.`,
    '',
    '| Case | Model | Citations found | Sentences without a tag | Flagged | Words | Cost | Stop |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
    ...details,
  ].join('\n');
}
