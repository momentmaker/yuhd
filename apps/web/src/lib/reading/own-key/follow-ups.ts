import type { BookPage } from '../book.ts';
import { type Block, parseReading } from '../markdown.ts';
import type { ReadingRecord, ThreadTurn } from '../record.ts';
import type { Model } from './adapter.ts';
import type { OwnKeyChoice } from './choice.ts';
import type { KeyRing } from './keys.ts';
import { modelName, type Preset, presetById } from './presets.ts';

/** What a follow-up is asked with: the provider, its model, and the key (empty for a server on this computer). */
export type FollowUpWith = { preset: Preset; model: Model; key: string };

/**
 * The reading with one more question and its answer at the end of its thread (spec §7: "kept in its thread"): a pair,
 * so the turns sent back alternate, and never an empty turn, which a provider refuses to read back.
 */
export function withAnswer(
  record: ReadingRecord,
  question: string,
  answer: string,
  asked: Date,
  answered: Date,
): ReadingRecord {
  if (question.trim() === '' || answer.trim() === '')
    throw new Error('a follow-up keeps both its question and its answer');
  const turns: ThreadTurn[] = [
    { role: 'visitor', text: question, at: asked.toISOString() },
    { role: 'reader', text: answer, at: answered.toISOString() },
  ];
  return { ...record, thread: [...record.thread, ...turns] };
}

/** The book's last page, where a reading's questions are kept (own-key comps decision 11). */
export const QUESTIONS_TITLE = 'Your questions';

/**
 * A reading's thread as one more page of its book, for the keepsake (own-key comps decision 11): each question under the
 * day it was asked, as an italic quote of the visitor's own words, then its answer with its tags checked against the
 * reading's IDs.
 */
export function threadPage(thread: readonly ThreadTurn[], ids: ReadonlySet<string>, timeZone: string): BookPage | null {
  if (thread.length === 0) return null;
  const blocks = thread.flatMap((turn): Block[] =>
    turn.role === 'visitor'
      ? [
          { kind: 'heading', level: 3, children: [{ kind: 'text', text: `You asked, ${askedOn(turn.at, timeZone)}` }] },
          { kind: 'quote', children: [{ kind: 'em', children: [{ kind: 'text', text: turn.text }] }] },
        ]
      : parseReading(turn.text, ids),
  );
  return { title: QUESTIONS_TITLE, blocks };
}

/** The day a question was asked, as "You asked, December 23" says it. */
export function askedOn(at: string, timeZone: string): string {
  return new Date(at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', timeZone });
}

/**
 * What a follow-up is asked with (spec §7): the reading's own provider and model when its key is held, or a server on
 * this computer; else the visitor's current choice when its key is held; else nothing, and the page says how to get a
 * key. The model is named as its provider names it where the preset knows it, else by its ID, as the reading keeps it.
 */
export function followUpWith(record: ReadingRecord, choice: OwnKeyChoice | null, ring: KeyRing): FollowUpWith | null {
  const own = record.source.path === 'own-key' ? { preset: record.source.provider, model: record.source.model } : null;
  for (const option of [own, choice]) {
    const preset = option ? presetById(option.preset) : undefined;
    if (!option || !preset || option.model === '') continue;
    const key = preset.local ? '' : ring.key(preset.id);
    if (key !== undefined) return { preset, model: { id: option.model, name: modelName(preset, option.model) }, key };
  }
  return null;
}
