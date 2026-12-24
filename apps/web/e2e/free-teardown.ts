import { rmSync } from 'node:fs';

/** Lets go of the run's free-reading ledger, the directory playwright.config.ts made for it. */
export default function teardown(): void {
  const state = process.env['YUHD_FREE_STATE'];
  if (state) rmSync(state, { recursive: true, force: true });
}
