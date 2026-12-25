<a href="https://yuhd.com"><img src="https://yuhd.com/sky.svg" width="100%" alt="The real sky over Kyoto as it is now: the Sun's path arching over the hills, with the Moon, the planets and the bright stars where they stand"></a>

# yuhd

**One sky, three readings.** [yuhd.com](https://yuhd.com) works out your birth sky in your browser and reads it through three old traditions side by side: Jyotish (Vedic astrology), Human Design and BaZi (the Four Pillars).

The picture above is live. It shows the sky over Kyoto as it stands now, drawn when this page asked for it.

Whether these traditions mean anything is yours to judge. What you can check is our part: that the sky is right, and that a reading cites only what is in its chart.

## Check our math

The charts are tested against references we didn't write:

| What we claim | Checked against | How close | The test |
|---|---|---|---|
| The Sun and planets are where we say | NASA JPL's DE440, at 243 moments from 1869 to 2030 | 0.05 arcseconds (the Moon, 0.1) | [positions](packages/engine/test/golden/positions.test.ts) |
| Jyotish placements and periods | PyJHora, 233 charts | nakshatras, padas, D9 and D10 exact; the ascendant within 1 arcsecond; period starts within 1 second | [jyotish](packages/engine/test/golden/jyotish.test.ts) |
| Human Design gates and lines | 21 charts from Jovian Archive, covering every type and authority | all 26 activations in every chart | [jovian](packages/engine/test/hd/jovian.test.ts) |
| BaZi pillars | lunar-javascript, 10,000 random moments from 1800 to 2399 | all four pillars, every time | [bazi](packages/engine/test/golden/bazi.test.ts) |
| Solar terms, where BaZi months begin | JPL's DE440, every term from 1900 to 2050 | 5 seconds | [bazi](packages/engine/test/golden/bazi.test.ts) |

Run them yourself:

```sh
pnpm install
pnpm --filter @yuhd/engine test:node
```

Traditions differ in their conventions, so every chart states the ones it uses. It also says how far off your birth time could be before each fact changes.

Checking our math turned up problems in other people's. We sent nine reports to six projects, and four are already fixed: [tyme4ts](https://github.com/6tail/tyme4ts/issues/46), [natalengine](https://github.com/Unforced-Dev/natalengine/issues/19), [swisseph-wasm](https://github.com/prolaxu/swisseph-wasm/issues/9), astrology ([1](https://github.com/adarshsrii/astrology/issues/2), [2](https://github.com/adarshsrii/astrology/issues/3)), jyotish ([1](https://github.com/prisriorg/jyotish/issues/2), [2](https://github.com/prisriorg/jyotish/issues/3)) and openastrology-library ([1](https://github.com/nikolamilenkovic/openastrology-library/issues/1), [2](https://github.com/nikolamilenkovic/openastrology-library/issues/2)).

Found a chart that looks wrong? [Tell us which one and why.](https://github.com/momentmaker/yuhd/issues/new?template=wrong-chart.yml)

## Readings that cite their chart

An AI can write a reading from your chart, and it has to cite the chart as it goes. This is from [a reading of Paramahansa Yogananda's birth sky](https://yuhd.com/saints-and-sages/yogananda), written by a model that had his chart and his dates but not his name:

> In BaZi his day master was 壬 rén, yang water: the river or the open sea, not the still pond `⟦bz:day-master:ren⟧`. […] Jupiter sat in Pisces, its own sign, at the deep end of the zodiac in Revati `⟦jy:jupiter:sign:pisces⟧` `⟦jy:jupiter:dignity:own⟧` `⟦jy:jupiter:nakshatra:revati:3⟧`.

Your browser looks up each citation in your chart and marks any that isn't there. That catches an invented placement. It can't tell you whether an interpretation is wise.

There are three ways to get one:

- **Copy the prompt** into ChatGPT, Claude or Gemini, then paste the reading back to have it checked.
- **Use your own key** with one of eight AI providers, or a model running on your own computer.
- **Take a free one.** yuhd pays for eight a day, one every three hours.

The charts also explain themselves without any AI, through 537 short meanings written for this site.

## What leaves your device

Your charts, profiles and readings are kept in your browser. There are no accounts.

- **Copying the prompt:** you decide where it goes.
- **Your own key:** your browser sends the prompt straight to the provider. Our server never sees the key or the chart.
- **A free reading:** the chart, your question and any places you named pass through our server to Anthropic or OpenAI, and we don't keep them. To share the readings fairly we keep keyed hashes: of your email, with the date, for 30 days; of your internet address, for that day; and of the chart, for 7 days, so its follow-up questions can be matched to it.

The site counts page views without cookies, and tracks nothing else.

## How it was built

Claude, Anthropic's AI, wrote nearly all of the code and the 537 meanings, and is named on the commits. A person decided what to build, approved each design, and read every meaning before it shipped.

The [specs and plans](docs/superpowers) are here too, with the decisions made along the way and what each could cost if wrong. Start with the [overview](docs/superpowers/specs/2026-12-17-yuhd-v1-overview-design.md).

## Run it

You need Node 26 and pnpm 10.

```sh
pnpm install
pnpm dev
```

The site is [Astro](https://astro.build) and [Svelte](https://svelte.dev) on Cloudflare Workers, in [`apps/web`](apps/web). The [sky engine](packages/engine) is Swiss Ephemeris compiled to WebAssembly, with the three traditions built on top in TypeScript. The home page's moving sky, and the picture above, use a lighter model, tested to stay within a tenth of a degree of NASA's planetary data; no chart or reading relies on it.

[CONTRIBUTING.md](CONTRIBUTING.md) has the tests, the other commands and where help is welcome. For security problems, see [SECURITY.md](SECURITY.md).

## License

The code is [AGPL-3.0](LICENSE). The [chart meanings](apps/web/src/content/meanings) are [CC BY-SA 4.0](apps/web/src/content/meanings/LICENSE). [Third-party notices](THIRD_PARTY_NOTICES.md) list what yuhd builds on.
