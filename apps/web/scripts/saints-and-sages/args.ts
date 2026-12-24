/** What write:masters was asked to do (spec §5). */
export type WriteArgs = { yes: boolean; only: string | null; keep: string | null; charts: boolean };

const USAGE = 'Use --yes, --only=<slug>, --keep=<slug> or --charts.';

/**
 * Reads write:masters' arguments strictly: a flag it doesn't know, or a value standing apart from its flag, is refused
 * before anything is called, so a mistyped run never drafts more than was meant.
 */
export function parseArgs(argv: readonly string[]): WriteArgs {
  const args: WriteArgs = { yes: false, only: null, keep: null, charts: false };
  for (const arg of argv) {
    if (arg === '--yes') args.yes = true;
    else if (arg === '--charts') args.charts = true;
    else if (arg.startsWith('--only=') && arg.length > '--only='.length) args.only = arg.slice('--only='.length);
    else if (arg.startsWith('--keep=') && arg.length > '--keep='.length) args.keep = arg.slice('--keep='.length);
    else throw new Error(`Unknown argument "${arg}". ${USAGE}`);
  }
  if (args.keep && (args.yes || args.only || args.charts)) throw new Error('--keep takes no other argument.');
  if (args.charts && (args.yes || args.only)) throw new Error('--charts takes no other argument.');
  return args;
}
