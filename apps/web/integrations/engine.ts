import { cpSync, existsSync, readFileSync, rmSync } from 'node:fs';
import type { AstroIntegration } from 'astro';

const ENGINE_DIST = new URL('../../../packages/engine/dist/worker/', import.meta.url);
const PUBLIC_ENGINE = new URL('../public/engine/', import.meta.url);
const WORKER_ENTRY = 'src/worker/worker.ts';
const BUILD_HINT = 'run pnpm --filter @yuhd/engine build first';

export function engineWorkerFile(manifestJson: string): string {
  const manifest = JSON.parse(manifestJson) as Record<string, { file?: string }>;
  const file = manifest[WORKER_ENTRY]?.file;
  if (!file) throw new Error(`the engine build manifest has no ${WORKER_ENTRY} entry: ${BUILD_HINT}`);
  return file;
}

/** Copies the engine's shipped build to /engine/ and tells the site its worker file name. */
export function engine(): AstroIntegration {
  return {
    name: 'yuhd-engine',
    hooks: {
      'astro:config:setup': ({ updateConfig }) => {
        const manifest = new URL('.vite/manifest.json', ENGINE_DIST);
        if (!existsSync(manifest)) throw new Error(`packages/engine/dist/worker is missing: ${BUILD_HINT}`);
        const file = engineWorkerFile(readFileSync(manifest, 'utf8'));
        rmSync(PUBLIC_ENGINE, { recursive: true, force: true });
        cpSync(ENGINE_DIST, PUBLIC_ENGINE, { recursive: true, filter: (source) => !source.includes('/.vite') });
        updateConfig({ vite: { define: { __ENGINE_WORKER_URL__: JSON.stringify(`/engine/${file}`) } } });
      },
    },
  };
}
