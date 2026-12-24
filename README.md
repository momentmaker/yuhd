# yuhd

Your birth moment, read through three traditions at once: Jyotish, Human Design and BaZi. The charts are computed in your browser, and your data stays there.

## What it does

- **Your sky** ([yuhd.com](https://yuhd.com)): enter a birth date, time and place, confirm how the time zone is read, and the three charts are worked out on your device.
- **Your charts** (`/chart`): the Human Design bodygraph, the Jyotish chart (D1, D9 and D10, South or North Indian) and the four pillars, with how far the birth time could be off before each fact changes, and the conventions each is computed with.
- **A reading** (`/reading`): choose up to three questions, ask one of your own and pick a voice. yuhd writes the prompt; you take it to ChatGPT, Claude or Gemini, or download it with the charts' images, and paste the reading back. Or write it with your own key: Anthropic, OpenAI, OpenRouter (signed in with no key to copy), DeepSeek, Gemini, Mistral, Groq or xAI, or Ollama or LM Studio on your computer; the reading streams into the book as it is written, and its last page takes your follow-up questions. Every citation in it is checked against your chart on your device, and the reading is kept as a book you can print as a keepsake.
- **Saints & Sages** (`/saints-and-sages`): readings of masters from the [Saints & Sages](https://walktalkmeditate.com/saints-and-sages) series who have died, each written blind by Claude Opus 5.5 from the sky he was born under and approved by the maintainer, shown in the same book; the index draws each master's birth sky.
- **Profiles** (`/profiles`): kept in this browser only, exported and imported as `.yuhd` files, or forgotten all at once.

Your charts, profiles and readings stay on your device. With your own key, your browser sends the prompt straight to the provider you chose; yuhd's server never sees your key or your chart. The site counts page views, without cookies, and nothing else.

## Working on it

Node 26 and pnpm 10.

```sh
pnpm install
pnpm dev                                # the site, with the sky engine built first
pnpm test                               # unit and browser tests, engine and site
pnpm lint && pnpm check                 # Biome, Astro and Svelte checks
pnpm build
pnpm --filter @yuhd/web e2e             # Playwright on the built site
pnpm --filter @yuhd/web lighthouse      # the pages' performance and accessibility budgets
pnpm --filter @yuhd/web eval:readings   # reading evals: calls a paid AI API with the key in .env
pnpm --filter @yuhd/web write:masters   # Saints & Sages readings: drafts with a paid AI API, keeps the approved one
pnpm --filter @yuhd/web checklist:own-key  # the own-key checklist's terminal half, with the keys in .env
pnpm --filter @yuhd/web update:disposable  # refresh the disposable-email blocklist free readings refuse
```

Free readings are switched off (`FREE_ENABLED` in `apps/web/wrangler.jsonc`) until their setup is done ([spec §10](docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md)): a Resend sending domain, a Turnstile widget (its public site key as `TURNSTILE_SITE_KEY` in `wrangler.jsonc`), two provider keys with monthly caps, and six Worker secrets set with `wrangler secret put`. The end-to-end tests run the free path against local stand-ins (`apps/web/e2e/free-stand-ins.ts`), on a second `wrangler dev` with free readings on. Locally, `wrangler dev` reads them from a git-ignored `apps/web/.dev.vars`.

The design starts with the [v1 overview](docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md); each phase has its own spec in [`docs/superpowers/specs`](docs/superpowers/specs).

## License

[AGPL-3.0](LICENSE). The chart meanings in `apps/web/src/content/meanings/` are CC BY-SA 4.0 (their [LICENSE](apps/web/src/content/meanings/LICENSE)).
