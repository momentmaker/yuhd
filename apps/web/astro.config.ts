import svelte from '@astrojs/svelte';
import { defineConfig } from 'astro/config';
import { engine } from './integrations/engine.ts';

export default defineConfig({
  site: 'https://yuhd.com',
  output: 'static',
  build: { format: 'file', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  vite: { build: { assetsInlineLimit: 0 } },
  integrations: [svelte(), engine()],
});
