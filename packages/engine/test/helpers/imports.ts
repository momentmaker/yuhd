const RUNTIME_SPECIFIER =
  /(?:^|[\n;])\s*(import|export)\b(?!\s+type\b)([^;'"`]*?)\bfrom\s*(['"])([^'"]+)\3|(?:^|[\n;])\s*import\s*(['"])([^'"]+)\5|\bimport\s*\(\s*(['"])([^'"]+)\7/g;

/** Specifiers a module loads at run time: static, side-effect and dynamic imports and re-exports, skipping import type and export type. */
export function runtimeSpecifiers(source: string): string[] {
  return [...source.matchAll(RUNTIME_SPECIFIER)].map((match) => match[4] ?? match[6] ?? match[8]);
}
