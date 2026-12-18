import type { Runtime } from '../core/types.ts';
import { resolveConventions } from '../envelope/conventions.ts';
import { validateInput } from '../envelope/input.ts';
import type { BirthInput, ChartEnvelope, Sensitivity, SensitivityEntry, SensitivityKey } from '../envelope/types.ts';
import { SENSITIVITY_KEYS, sensitivityProbes } from './probes.ts';
import { scanDirection } from './scanner.ts';

export type { Sensitivity, SensitivityEntry };

export function computeSensitivity(runtime: Runtime, input: BirthInput, conventions?: unknown): Sensitivity | null {
  const resolved = resolveConventions(conventions);
  const validated = validateInput(runtime.core, input);
  if (validated.kind === 'window') return null;
  const probes = sensitivityProbes(runtime.core, validated, resolved);
  const entries = SENSITIVITY_KEYS.map((key): [SensitivityKey, SensitivityEntry] => {
    const probe = probes[key];
    const before = scanDirection(probe, -1);
    const after = scanDirection(probe, 1);
    return [
      key,
      {
        value: probe.evaluate(0),
        holdsBeforeSeconds: before.holdsSeconds,
        holdsAfterSeconds: after.holdsSeconds,
        before: before.neighbor,
        after: after.neighbor,
      },
    ];
  });
  return Object.fromEntries(entries) as Sensitivity;
}

export function withSensitivity(envelope: ChartEnvelope, sensitivity: Sensitivity | null): ChartEnvelope {
  return { ...envelope, sensitivity };
}
