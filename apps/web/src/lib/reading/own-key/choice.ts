import { presetById } from './presets.ts';

/** The provider and model last chosen on this device, kept in its settings so the next visit starts from them. */
export type OwnKeyChoice = { preset: string; model: string };

/** A kept choice read back: none when the presets no longer have its provider, or it is anything but a choice. */
export function ownKeyChoice(value: unknown): OwnKeyChoice | null {
  if (typeof value !== 'object' || value === null) return null;
  const { preset, model } = value as Record<string, unknown>;
  if (typeof preset !== 'string' || !presetById(preset)) return null;
  return typeof model === 'string' && model !== '' ? { preset, model } : null;
}
