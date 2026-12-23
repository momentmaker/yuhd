import type { Adapter, Endpoint, Model } from './adapter.ts';
import { anthropic } from './anthropic.ts';
import { openai } from './openai.ts';
import type { Preset } from './presets.ts';
import { type Problem, problemOf } from './problems.ts';
import type { Fetcher } from './reply.ts';

export type ListedModels = { ok: true; models: Model[] } | { ok: false; problem: Problem };

export function adapterFor(preset: Preset): Adapter {
  return preset.adapter === 'anthropic' ? anthropic : openai;
}

export function endpointFor(preset: Preset, key: string): Endpoint {
  return { base: preset.base, key };
}

/** Gemini's list may name a model under a `models/` path its documents leave off. */
const bare = (id: string): string => id.replace(/^models\//, '');

/** The recommended models first, in their order, then the rest by name; a recommended one the list lacks is skipped. */
export function inOrder(models: readonly Model[], recommended: readonly string[]): Model[] {
  const rank = (model: Model): number => {
    const at = recommended.indexOf(bare(model.id));
    return at === -1 ? recommended.length : at;
  };
  return [...models].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/**
 * The models this key can use, listed by the provider once a key is entered, the recommended first (spec §7). A list
 * the provider refuses is the reason a reading would fail too, so a wrong key is caught here.
 */
export async function listModels(
  preset: Preset,
  key: string,
  { fetch: fetcher = (request) => fetch(request) }: { fetch?: Fetcher } = {},
): Promise<ListedModels> {
  const adapter = adapterFor(preset);
  const request = adapter.modelsRequest(endpointFor(preset, key));
  let response: Response;
  try {
    response = await fetcher(request);
  } catch {
    return { ok: false, problem: { kind: 'unreachable', said: null } };
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) return { ok: false, problem: problemOf(response.status, body) };
  return { ok: true, models: inOrder(adapter.models(body), preset.recommended) };
}
