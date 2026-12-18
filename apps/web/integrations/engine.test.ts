import { describe, expect, it } from 'vitest';
import { engineWorkerFile } from './engine.ts';

describe('engineWorkerFile', () => {
  it('reads the worker entry from the engine build manifest', () => {
    const manifest = JSON.stringify({ 'src/worker/worker.ts': { file: 'worker-AbC123.js', isEntry: true } });
    expect(engineWorkerFile(manifest)).toBe('worker-AbC123.js');
  });

  it('says what to do when the entry is missing', () => {
    expect(() => engineWorkerFile('{}')).toThrow('pnpm --filter @yuhd/engine build');
  });
});
