# Contributing

Thank you for looking under the hood. These help most:

- **A chart that looks wrong.** Use the [wrong chart form](https://github.com/momentmaker/yuhd/issues/new?template=wrong-chart.yml) and name the reference it disagrees with.
- **A bug on the site.** Use the [bug form](https://github.com/momentmaker/yuhd/issues/new?template=bug.yml).
- **Another AI provider for the own-key path.** It is one entry in [`presets.ts`](apps/web/src/lib/reading/own-key/presets.ts), if the provider lets a browser call it.
- **A meaning that misstates its tradition.** Open an issue with a source.

For anything larger, please open an issue before you build it, so your work isn't wasted.

## Setting up

You need Node 26 and pnpm 10.

```sh
pnpm install
pnpm dev                                # the site, with the sky engine built first
pnpm lint && pnpm check                 # Biome, Astro and Svelte checks
pnpm test                               # unit and browser tests, engine and site
pnpm build
pnpm --filter @yuhd/web e2e             # Playwright on the built site
pnpm --filter @yuhd/web lighthouse      # the pages' performance and accessibility budgets
```

The browser tests need Playwright's Chromium and WebKit: `pnpm --filter @yuhd/web exec playwright install chromium webkit`.

## House rules

- **Write the failing test first** when you change behavior.
- **A reference is never our own output.** The engine's expected values come from independent sources, listed in the [engine spec](docs/superpowers/specs/2026-12-17-yuhd-sky-engine-design.md). If the engine and a reference disagree, find out why; don't edit the fixture to match.
- **No real birth details of living people** in tests, issues or pull requests.
- **Meanings are in our own words**, never adapted from a book or another site. They name their tradition, give both the gift and the caution, and predict nothing.
- **Claim precision, not physics.** yuhd computes the real sky and reads it through symbolic languages. It never says planets act on people.
- **American spelling** throughout.

By contributing you agree that your code is licensed under AGPL-3.0, and your meanings under CC BY-SA 4.0.

## Less common commands

The first three call paid AI APIs with the keys in `.env`.

```sh
pnpm --filter @yuhd/web eval:readings      # reading evals
pnpm --filter @yuhd/web write:masters      # Saints & Sages readings: drafts, and keeps the approved one
pnpm --filter @yuhd/web checklist:own-key  # the own-key checklist's terminal half
pnpm --filter @yuhd/web update:disposable  # refresh the disposable-email blocklist free readings refuse
pnpm --filter @yuhd/web cards              # redraw the social cards, after pnpm build
uv run tools/letters/outline.py            # redraw the letters in the README's sky
```

## Running free readings yourself

Free readings are on at yuhd.com (`FREE_ENABLED` in [`wrangler.jsonc`](apps/web/wrangler.jsonc)). Your own copy needs a Resend sending domain, a Turnstile widget (its public site key goes in `TURNSTILE_SITE_KEY`), two provider keys with monthly caps, and six Worker secrets set with `wrangler secret put`; the [free-reading spec](docs/superpowers/specs/2026-12-23-yuhd-free-reading-design.md) (§7 and §10) lists them. Locally, `wrangler dev` reads the secrets from a git-ignored `apps/web/.dev.vars`. The end-to-end tests need none of this: they run against local stand-ins.
