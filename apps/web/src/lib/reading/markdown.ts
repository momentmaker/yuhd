import { type Citation, extractCitations } from '@yuhd/engine/ids';
import { type CitationStatus, citationStatus } from './citations.ts';

export type Inline =
  | { kind: 'text'; text: string }
  | { kind: 'strong'; children: Inline[] }
  | { kind: 'em'; children: Inline[] }
  | { kind: 'citation'; id: string; raw: string; status: CitationStatus };
export type Block =
  | { kind: 'heading'; level: 1 | 2 | 3; children: Inline[] }
  | { kind: 'paragraph'; children: Inline[] }
  | { kind: 'list'; ordered: false; items: Inline[][] }
  | { kind: 'list'; ordered: true; start: number; items: Inline[][] }
  | { kind: 'quote'; children: Inline[] }
  | { kind: 'rule' };

type Special =
  | { kind: 'citation'; end: number; raw: string; id: string }
  | { kind: 'code'; end: number; text: string }
  /** A link's words, or a code span holding tags: read inline, their marks and any address dropped. */
  | { kind: 'inner'; end: number; textStart: number; textEnd: number };
type Marker = '*' | '_';
/** A list being gathered; `gap` when a blank line followed its last item, so only another item continues it. */
/** `table`: a table's rows have joined the list, so a row with no words under them is part of the table. */
type OpenList = { ordered: boolean; start: number; items: string[]; gap: boolean; table?: boolean };
type Open = { paragraph: string[]; quote: string[]; list: OpenList | null };

const BULLET = /^[ \t]*[-*+][ \t]+(.*)$/;
const NUMBERED = /^[ \t]*(\d{1,9})[.)][ \t]+(.*)$/;
const QUOTE = /^[ \t]*>[ \t]?(.*)$/;
const WORD = /[\p{L}\p{N}]/u;
const SPACE = /\s/;
/** Emphasis inside emphasis this deep is left as it was written. */
const MAX_DEPTH = 4;

/** "## Title ##" as a heading of level 3 at most; null for any other line. Read without a regular expression, so a long run of #s costs only its length. */
function headingOf(line: string): { level: 1 | 2 | 3; text: string } | null {
  let indent = 0;
  while (indent < 3 && line[indent] === ' ') indent++;
  let hashes = 0;
  while (line[indent + hashes] === '#') hashes++;
  const after = line[indent + hashes];
  if (hashes === 0 || hashes > 6 || (after !== ' ' && after !== '\t')) return null;
  let text = line.slice(indent + hashes).trim();
  let end = text.length;
  while (end > 0 && text[end - 1] === '#') end--;
  if (end === 0 || text[end - 1] === ' ' || text[end - 1] === '\t') text = text.slice(0, end).trim();
  return { level: hashes === 1 ? 1 : hashes === 2 ? 2 : 3, text };
}

/** "---", "* * *" or "___": three or more of one mark and nothing else but spaces. */
function isRule(line: string): boolean {
  const marks = line.replace(/[ \t]/g, '');
  const first = marks[0];
  return marks.length >= 3 && (first === '-' || first === '*' || first === '_') && [...marks].every((c) => c === first);
}

/** The first citation ending after `at`: citations never overlap, so their ends are as sorted as their starts. */
function firstEndingAfter(cites: readonly Citation[], at: number): number {
  let lo = 0;
  let hi = cites.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((cites[mid]?.end ?? 0) > at) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** How many tags the span [start, end) holds, when every tag it touches lies within [from, to); else null. */
function tagsWithin(cites: readonly Citation[], start: number, end: number, from: number, to: number): number | null {
  let count = 0;
  for (let k = firstEndingAfter(cites, start); k < cites.length; k++) {
    const c = cites[k];
    if (!c || c.start >= end) break;
    if (c.start < from || c.end > to) return null;
    count++;
  }
  return count;
}

/**
 * Where citations, code spans and links begin, each with where it ends: they are read whole. A tag outranks both:
 * a code span holding whole tags is read for them, and a code span or link a tag crosses, or whose address holds one,
 * stays text, so every tag the citation check counts is drawn.
 */
function specials(source: string, cites: readonly Citation[]): Map<number, Special> {
  const at = new Map<number, Special>();
  for (const c of cites) at.set(c.start, { kind: 'citation', end: c.end, raw: c.raw, id: c.id });
  for (const m of source.matchAll(/`([^`\n]*)`/g)) {
    const end = m.index + m[0].length;
    const held = tagsWithin(cites, m.index, end, m.index + 1, end - 1);
    if (held === null || at.has(m.index)) continue;
    at.set(
      m.index,
      held === 0
        ? { kind: 'code', end, text: m[1] ?? '' }
        : { kind: 'inner', end, textStart: m.index + 1, textEnd: end - 1 },
    );
  }
  // No [ inside the words and one level of brackets in the address, so a run of [ or ( is read in one pass.
  for (const m of source.matchAll(/\[([^[\]\n]*)\]\((?:[^()\n]|\([^()\n]*\))*\)/g)) {
    const end = m.index + m[0].length;
    const textStart = m.index + 1;
    const textEnd = textStart + (m[1] ?? '').length;
    if (tagsWithin(cites, m.index, end, textStart, textEnd) === null || at.has(m.index)) continue;
    at.set(m.index, { kind: 'inner', end, textStart, textEnd });
  }
  return at;
}

/** The length of the run of `mark` starting at i, when it is a single or double mark standing alone; else 0. */
function runAt(source: string, i: number, mark: Marker): 0 | 1 | 2 {
  if (source[i] !== mark || source[i - 1] === mark) return 0;
  if (source[i + 1] !== mark) return 1;
  return source[i + 2] === mark ? 0 : 2;
}

/** Every place a single or double mark could close emphasis: after a non-space, for _ not inside a word, never inside a tag. */
function closers(source: string, mark: Marker, length: 1 | 2, inTag: Uint8Array): number[] {
  const found: number[] = [];
  for (let j = 1; j < source.length; j++) {
    if (inTag[j] === 1 || runAt(source, j, mark) !== length) continue;
    if (SPACE.test(source[j - 1] ?? ' ')) continue;
    if (mark === '_' && WORD.test(source[j + length] ?? ' ')) continue;
    found.push(j);
  }
  return found;
}

/** The first entry of a sorted list greater than `after`, or -1. */
function firstAfter(sorted: readonly number[], after: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((sorted[mid] ?? 0) > after) hi = mid;
    else lo = mid + 1;
  }
  return sorted[lo] ?? -1;
}

function parseInline(source: string, ids: ReadonlySet<string>, depth: number): Inline[] {
  const out: Inline[] = [];
  const cites = extractCitations(source);
  const at = specials(source, cites);
  const lists = new Map<string, number[]>();
  let inTag: Uint8Array | null = null;
  const closerList = (mark: Marker, length: 1 | 2): number[] => {
    const key = `${mark}${length}`;
    let list = lists.get(key);
    if (!list) {
      if (!inTag) {
        inTag = new Uint8Array(source.length);
        for (const c of cites) inTag.fill(1, c.start + 1, c.end);
      }
      list = closers(source, mark, length, inTag);
      lists.set(key, list);
    }
    return list;
  };
  let text = '';
  const flush = (): void => {
    if (text) out.push({ kind: 'text', text });
    text = '';
  };
  let i = 0;
  while (i < source.length) {
    const special = at.get(i);
    if (special?.kind === 'citation') {
      flush();
      out.push({ kind: 'citation', id: special.id, raw: special.raw, status: citationStatus(special.id, ids) });
      i = special.end;
      continue;
    }
    if (special?.kind === 'code') {
      text += special.text;
      i = special.end;
      continue;
    }
    if (special?.kind === 'inner' && depth < MAX_DEPTH) {
      // A link keeps its words and drops its address: nothing in a reading is made clickable.
      flush();
      out.push(...parseInline(source.slice(special.textStart, special.textEnd), ids, depth + 1));
      i = special.end;
      continue;
    }
    const ch = source[i] ?? '';
    if ((ch === '*' || ch === '_') && depth < MAX_DEPTH) {
      const length = runAt(source, i, ch);
      const after = source[i + length] ?? ' ';
      const opens = length > 0 && !SPACE.test(after) && !(ch === '_' && WORD.test(source[i - 1] ?? ' '));
      const close = opens ? firstAfter(closerList(ch, length === 2 ? 2 : 1), i + length) : -1;
      if (length > 0 && close !== -1) {
        flush();
        const children = parseInline(source.slice(i + length, close), ids, depth + 1);
        out.push({ kind: length === 2 ? 'strong' : 'em', children });
        i = close + length;
        continue;
      }
      if (length > 0) {
        text += source.slice(i, i + length);
        i += length;
        continue;
      }
    }
    text += ch === '\n' ? ' ' : ch;
    i++;
  }
  flush();
  return merged(out);
}

/** Neighboring text nodes as one, as a link's words leave them. */
function merged(nodes: readonly Inline[]): Inline[] {
  const out: Inline[] = [];
  for (const node of nodes) {
    const last = out.at(-1);
    if (node.kind === 'text' && last?.kind === 'text')
      out[out.length - 1] = { kind: 'text', text: last.text + node.text };
    else out.push(node);
  }
  return out;
}

/** A table's row as its cells, empty for a row with no words (the rule under its header), null for any other line. */
function tableRow(line: string): string[] | null {
  const row = line.trim();
  if (row.length < 2 || !row.startsWith('|') || !row.endsWith('|')) return null;
  const cells = row
    .slice(1, -1)
    .split('|')
    .map((cell) => cell.trim());
  return cells.every((cell) => /^:?-{2,}:?$/.test(cell)) ? [] : cells.filter((cell) => cell !== '');
}

const FENCE_OPEN = /^ {0,3}```[\w-]*[ \t]*$/;
const FENCE_CLOSE = /^ {0,3}```[ \t]*$/;

/** The lines inside a code fence wrapped around the whole reading, as chat apps sometimes wrap one; else the lines. */
function unwrapped(lines: readonly string[]): readonly string[] {
  let first = 0;
  let last = lines.length - 1;
  while (first <= last && (lines[first] ?? '').trim() === '') first++;
  while (last > first && (lines[last] ?? '').trim() === '') last--;
  const wrapped = last > first && FENCE_OPEN.test(lines[first] ?? '') && FENCE_CLOSE.test(lines[last] ?? '');
  return wrapped ? lines.slice(first + 1, last) : lines;
}

/**
 * A reading's Markdown as a tree for Svelte to draw (spec §5.2): headings, paragraphs, lists, quotes, rules, bold,
 * italics and citations checked against the IDs. Anything else, raw HTML included, stays text; links keep only their
 * words.
 */
export function parseReading(text: string, ids: ReadonlySet<string>): Block[] {
  const blocks: Block[] = [];
  /** The block being gathered: lines of a paragraph or a quote, or a list's items. */
  const open: Open = { paragraph: [], quote: [], list: null };
  const inline = (source: string): Inline[] => parseInline(source, ids, 0);
  const flush = (): void => {
    if (open.paragraph.length > 0) blocks.push({ kind: 'paragraph', children: inline(open.paragraph.join('\n')) });
    if (open.quote.length > 0) blocks.push({ kind: 'quote', children: inline(open.quote.join('\n')) });
    if (open.list) {
      const items = open.list.items.map(inline);
      blocks.push(
        open.list.ordered
          ? { kind: 'list', ordered: true, start: open.list.start, items }
          : { kind: 'list', ordered: false, items },
      );
    }
    open.paragraph = [];
    open.quote = [];
    open.list = null;
  };
  for (const raw of unwrapped(
    text
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .split('\n'),
  )) {
    const line = raw.trimEnd();
    if (line.trim() === '') {
      if (open.list) open.list.gap = true;
      else flush();
      continue;
    }
    const heading = headingOf(line);
    if (heading) {
      flush();
      blocks.push({ kind: 'heading', level: heading.level, children: inline(heading.text) });
      continue;
    }
    if (isRule(line)) {
      flush();
      blocks.push({ kind: 'rule' });
      continue;
    }
    // A table's rows become a list, each row's cells in one line: drawing tables is left to a later part. A row with
    // no words passes inside a table; with no table to sit in, it stays the words it was written as.
    const cells = tableRow(line);
    if (cells && cells.length === 0 && open.list?.table) continue;
    if (cells && cells.length > 0) {
      if (open.list?.ordered !== false) flush();
      open.list ??= { ordered: false, start: 1, items: [], gap: false };
      open.list.items.push(cells.join(' · '));
      open.list.table = true;
      continue;
    }
    const quoted = QUOTE.exec(line);
    if (quoted) {
      if (open.quote.length === 0) flush();
      open.quote.push(quoted[1] ?? '');
      continue;
    }
    const bullet = BULLET.exec(line);
    // As in CommonMark, only a list starting at 1 breaks into a paragraph: "in\n2027. Saturn" stays words.
    const numbered = bullet ? null : NUMBERED.exec(line);
    const listed = numbered && (open.paragraph.length === 0 || Number(numbered[1]) === 1) ? numbered : null;
    if (bullet || listed) {
      const ordered = listed !== null;
      if (open.list?.ordered !== ordered) flush();
      open.list ??= { ordered, start: Number(listed?.[1] ?? 1), items: [], gap: false };
      open.list.items.push((bullet ? bullet[1] : listed?.[2]) ?? '');
      open.list.gap = false;
      continue;
    }
    if (open.list && !open.list.gap && /^[ \t]/.test(raw)) {
      open.list.items[open.list.items.length - 1] += `\n${line.trim()}`;
      continue;
    }
    if (open.list || open.quote.length > 0) flush();
    open.paragraph.push(line.trim());
  }
  flush();
  return blocks;
}
