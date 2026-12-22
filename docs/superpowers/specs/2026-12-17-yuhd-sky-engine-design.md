# yuhd phase 1: sky engine

- **Status:** draft for review
- **Date:** 2026-12-17
- **Parent:** [v1 overview](2026-12-17-yuhd-v1-overview-design.md), §4.1 and the engine half of §6
- **Evidence:** the 2026-12-17 library evaluation lives in `research-local/` (git-excluded, on the maintainer's machine). Paths below point into it.

## 1. Scope

The sky engine turns a confirmed birth moment into one versioned chart envelope for Jyotish, Human Design and BaZi. It also reports how sensitive each conclusion is to the birth time, emits the closed set of citation IDs, and computes dated periods for a given "today". It runs in a Web Worker in the browser and in Node.

**Input.** A confirmed UTC instant (or a time window when the exact time is unknown), latitude, longitude, and optional sex. Nothing else.

**Not in phase 1:**
- place search, time-zone resolution and the "read as UTC−7" confirmation (phase 3);
- any UI, chart drawing, or interpretation text (phases 2 and 3);
- the prompt builder (phase 3), though it consumes this engine's envelope and IDs;
- astrocartography (v1.1), BaZi symbolic stars, HD variables and tones (later);
- publishing to npm (later).

## 2. Decisions this spec makes

| # | Decision | Why |
|---|---|---|
| D1 | pnpm monorepo; the engine is `packages/engine` | Resolves overview question 3. One workspace for engine, site and Worker; tyme4ts 1.5.7 carries the upstream fix for #46. |
| D2 | Vimshottari year = 365.256364 days (mean sidereal year), switchable | Resolves overview question 2. It is PyJHora's constant, our Jyotish reference; a sidereal year suits a sidereal system. |
| D3 | BaZi solar-term instants come from tyme4ts's own series, not from Swiss | It agrees with DE440 within 3.3 s for 1900–2050. For 1800–1899 it runs up to 7.05 s late (worst in 1817; 133 of 2,400 terms over 5 s), so §13 checks that century at 7.5 s; only a birth timed to within about 7 s of a month-starting term before 1900 could get the other month. Re-deriving terms from Swiss would mean re-implementing most of tyme4ts. The overview's "one core" line gets this one stated exception. |
| D4 | Unknown time is a window, not a flag. A conclusion that holds for at least 90% of the window is kept and labeled with its share | The default window is the whole local day, and the day master holds for about 23 of its 24 hours. Strictly marking it missing would drop it for nearly everyone without a time. This amends the overview's unknown-time rule, which marked anything that varies as missing. Phase 3 can offer "roughly morning" to narrow the window. |
| D5 | Full precision for 1800–2399 only; Moshier outside, with a visible warning | The two DE441 files for that range already use most of the 2.5 MB budget (§5). |
| D6 | Additions to the overview's output list: day and year pillars in sensitivity, BaZi branch clashes, Jyotish house lords and retrograde flags, a `timing` call | The reading menu (§4.3 of the overview) cites all of them. |

## 3. Repository layout and tooling

```
packages/engine/           @yuhd/engine (private until "engine on npm")
  src/core/                Swiss module loader, time scales, positions, houses
  src/jyotish/  src/hd/  src/bazi/
  src/sensitivity/  src/timing/  src/envelope/
  src/ids/                 ID grammar, enumerate, parse; imports no WASM
  src/worker/              message protocol, worker entry, typed client
  wasm/                    Dockerfile, build.sh, exports list, vendored SE C sources, built swisseph.{mjs,wasm}, SHA256SUMS
  ephe/                    sepl_18.se1, semo_18.se1, SHA256SUMS
  test/                    *.test.ts, fixtures/
tools/references/          Python generators for golden fixtures (run by hand, outputs committed)
apps/web/  workers/api/    reserved for phases 3 and 4
```

- **pnpm** workspaces. **TypeScript** strict, ESM only. **Node 26 LTS**, the version the evaluation ran on.
- **Vitest** with two projects over the same test files: `node`, and `browser` (Vitest browser mode, `@vitest/browser-playwright`, headless Chromium and WebKit). WebKit stands in for iOS Safari.
- **Vite** builds the worker bundle, which the size check measures.
- **Biome** for lint and format, one tool for both.
- **File names** are kebab-case for TypeScript and JavaScript. The Python generators in `tools/references/` keep snake_case, because Python imports modules by name.
- Built WASM and the two ephemeris files are committed. They total about 2.6 MB and change rarely, so a clone builds with no network and no Docker.
- **CI** (GitHub Actions) runs typecheck and lint, the `node` tests, the `browser` tests, the size and speed budgets, and a WASM reproducibility job. That job rebuilds in Docker and compares SHA-256; it runs when `wasm/` changes and weekly.

## 4. Position core

### 4.1 Swiss Ephemeris build

- **Source:** Swiss Ephemeris 2.10.04 (tag `v2.10.04` of `aloistr/swisseph`, tagged 2026-12-01). The C files are vendored under `wasm/swisseph/`, with a script that checks them against the tag.
- **Toolchain:** Docker image `emscripten/emsdk:6.0.3`, pinned by digest. The evaluation rebuilt swisseph-wasm 1.0.0 byte for byte with this image (`research-local/eval/ephemeris/scripts/rebuild_in_docker.sh`, `results/legitimacy.json`).
- **Flags:** `-O3 -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web,worker,node -sALLOW_MEMORY_GROWTH -sDYNAMIC_EXECUTION=0`.
  - No `--preload-file`: the ephemeris files load separately so they cache independently of engine releases.
  - `EXPORTED_FUNCTIONS` lists only what the core calls: `swe_version`, `swe_set_ephe_path`, `swe_utc_to_jd`, `swe_jdut1_to_utc`, `swe_julday`, `swe_revjul`, `swe_deltat_ex`, `swe_calc_ut`, `swe_houses_ex`, `swe_set_sid_mode`, `swe_get_ayanamsa_ex_ut`, `swe_sidtime`, `swe_time_equ`, `swe_solcross_ut`, `swe_get_current_file_data`, `swe_close`, `malloc`, `free`.
- **Reproducible:** the build sets `SOURCE_DATE_EPOCH`; `SHA256SUMS` records the outputs; CI rebuilds and compares.
- **CSP:** compiling WASM needs `'wasm-unsafe-eval'` in `script-src`. That is a requirement on phase 3's `_headers`. `DYNAMIC_EXECUTION=0` keeps `eval` out of the glue.

### 4.2 Ephemeris files

- `sepl_18.se1` (planets) and `semo_18.se1` (Moon), from the same tag. Both headers say "based on JPL Ephemeris DE441" (created 2026-11-21 and 2026-05-26).
  - `sepl_18.se1`: 864,591 bytes, SHA-256 `9f057b316b1890a7f9340d0bf92db96edbab4939dbcc54762b62f6a70a059eb0`.
  - `semo_18.se1`: 1,304,771 bytes, SHA-256 `1ca07bd67c24374d77226180c20a4f9996cba013697894810518e7eb582ca4f7`.
- **Coverage:** full precision from 1800-01-02 00:00 to 2399-12-31 00:00 UT. Under SE 2.10.04 the files serve every body from about 05:45 UT on 1800-01-01 (before that, the planets' light-time correction reaches back past the file's start) to about 23:51 UT on 2399-12-31 (the file ends at 2400-01-01 TT). The window keeps whole days inside that, with about a day of margin at each end, because the edges moved by minutes between SE versions. HD needs the design moment about 88 days before birth, so births from about 1800-04-02 get full precision.
- **Accuracy:** against DE440 at matched TT, the DE441 files are within 0.062″ for the Moon and 0.005″ for the planets (`eval/ephemeris/results/variants_summary.json`).
- **Outside the range:** Swiss falls back to its analytic Moshier ephemeris. In the evaluation that stayed within 2.3″ for the Moon and 1.3″ for the planets. The envelope gets a `moshier-ephemeris` warning.
- **Not shipped:** asteroids (`seas_*`), fixed stars and the leap-second file.

### 4.3 Loading

- `init()` fetches the WASM and both `.se1` files in parallel. It checks each against the SHA-256 baked into the build (SubtleCrypto, about 10 ms), writes the `.se1` files into the Emscripten in-memory filesystem at `/ephe`, and calls `swe_set_ephe_path('/ephe')`.
- It then checks that `swe_version` is `2.10.04` and that a canary call returns the `SEFLG_SWIEPH` bit.
- In Node the files are read from the package folder.
- Files are served with hashed names and `Cache-Control: immutable`.

### 4.4 Core API

```ts
interface PositionCore {
  swissVersion(): string;
  toJulian(utc: UtcParts): { jdUt: number; jdTt: number };                // swe_utc_to_jd
  deltaTSeconds(jdUt: number): number;                                      // swe_deltat_ex
  position(jdUt: number, body: Body, zodiac: Zodiac): Position;            // swe_calc_ut
  ayanamsa(jdUt: number, mode: Ayanamsa): number;                          // swe_get_ayanamsa_ex_ut
  ascendant(jdUt: number, lat: number, lon: number, zodiac: Zodiac): { asc: number; mc: number }; // swe_houses_ex
  sunCrossing(targetLon: number, jdUtFrom: number): number;                // swe_solcross_ut
  siderealTimeHours(jdUt: number): number;                                 // swe_sidtime
  equationOfTimeMinutes(jdUt: number): number;                             // swe_time_equ
}
type Zodiac = { kind: 'tropical' } | { kind: 'sidereal'; ayanamsa: Ayanamsa };
type Position = { lon: number; lat: number; speed: number; source: 'swiss' | 'moshier' };
```

- **Bodies:** Sun through Pluto, mean node and true node. Positions are geocentric, apparent, of date.
- **Flags:** `SEFLG_SWIEPH | SEFLG_SPEED`, plus `SEFLG_SIDEREAL` for sidereal positions.
- **Return flags are read on every call:**
  - a negative return throws `swiss-error` with Swiss's message;
  - a `SEFLG_MOSEPH` bit outside the full-precision window (§4.2) sets `source: 'moshier'`;
  - the same bit inside the range throws `ephemeris-load-failed`. In range we never fall back silently.
- **Sidereal values always come from the sidereal flag** or from `get_ayanamsa_ex_ut` with the same flags, never from tropical minus `get_ayanamsa_ut`. The two differ by the nutation in longitude, up to 18.7″ (`eval/jyotish/results/ayanamsa_probe.json`). This is the bug filed upstream against openastrology-library (#2) and @prisri/jyotish (#3).
- `swe_set_sid_mode` is global state in Swiss. The core sets it before each sidereal call.
- **Time:** inputs before 1972 are read as UT1 (`swe_utc_to_jd` does this). The old engine applied the 1972 UTC offset instead and moved the Moon up to 29″ (`eval/ephemeris/results/ut1_compare.json`).
- Invalid dates are errors. The C function's return code is checked. The swisseph-wasm 1.0.0 wrapper ignored it; 1.1.0 throws, after our report (upstream #9).

### 4.5 Prototype path

The layers are built first on swisseph-wasm 1.1.0, behind the same `PositionCore`. 1.1.0 fixed both problems we reported in #9 (checked 2026-12-17):
- `calc_ut_ex()` returns `{ xx, retflag, warning }`, so the adapter reads the Moshier bit from it. A 1750 Moon returns retflag 260 with the "using Moshier" warning.
- `utc_to_jd()` throws on an invalid date.

It still bundles SE 2.10.03, so the production build in §4.1 stays. A function whose wrapper still drops a return code is called through `SweModule.ccall`. The DE441 files can be written into its filesystem (`eval/ephemeris/results/variants_summary.json`, "swisseph-wasm with DE441 .se1 swapped in"). Switching to our own build changes only the loader.

## 5. Size and speed budgets

| Part | gzip | brotli | Source |
|---|---|---|---|
| `semo_18.se1` | 1,230 KB | 1,178 KB | measured |
| `sepl_18.se1` | 802 KB | 774 KB | measured |
| Swiss WASM, trimmed exports | ≤ 200 KB | ≤ 180 KB | swisseph-wasm's full-export build is 215 KB gzip |
| Emscripten glue, worker, three layers | ≤ 60 KB | ≤ 50 KB | estimate |
| tyme4ts | ≤ 71 KB | ≤ 60 KB | full bundle measured at 70.7 KB gzip (`eval/bazi/results/bundle-size/`) |
| **Total** | **≈ 2.36 MB** | **≈ 2.24 MB** | budget 2.5 MB gzip |

- **It fits, with about 140 KB of headroom.** The `.se1` files are already dense, so compression saves only about 5%. CI fails the build above 2.5 MB gzip and prints this table.
- **Cloudflare compresses only listed content types,** and `.se1` (`application/octet-stream`) is not on the list. Served as is, the two files cost their raw 2.17 MB and the total is about 2.50 MB, right at the budget. Phase 3 adds a Compression Rule for the ephemeris path, and the budget check measures real transfer bytes from the deployed site, not local gzip.
- **Repeat visits** cost nothing: the files are immutable and cached. Ephemeris files change only when Astrodienst regenerates them.
- **For phase 2:** the living sky should not wait for the 2 MB files. The same WASM with no files gives Moshier positions within about 2″, which is plenty for visuals (about 0.25 MB).
- **Speed:** swisseph-wasm measured 0.03–0.04 ms per full set of positions in a worker (`results/browser_worker_test.json`).
  - first chart ≤ 1 s after `init()` on a mid-range phone;
  - sensitivity ≤ 1 s after that.
  - CI checks both with Playwright in Chromium. CDP throttling does not reach a dedicated worker, so the check times the shipped worker, times a fixed reference workload in the same page, scales the worker's times to the reference desktop (an Apple M5 Pro, where the workload takes 23 ms in Chromium) and multiplies by 4 for a mid-range phone (R69, recalibrated 2026-12-18 after GitHub's slower runner failed the unscaled × 4).

## 6. System layers

All three take positions only from the core, with one exception: BaZi solar-term instants (D3).

### 6.1 Jyotish (our own code)

- **Conventions:**
  - Lahiri ayanamsa (`SE_SIDM_LAHIRI`). Switchable to True Chitra, Raman, Krishnamurti or True Pushya.
  - Mean node, switchable to true. Ketu is Rahu + 180°.
  - Ascendant from `houses_ex` with the sidereal flag, then whole-sign houses.
  - Vargas by Parashara: D9 standard; D10 counts from the sign itself for odd signs and from the 9th for even signs.
  - Dasha year 365.256364 days (D2), switchable to 365.25 or 365.2425.
- **Output per graha** (Sun through Saturn, Rahu, Ketu):
  - sidereal longitude, sign, degree in sign, nakshatra and pada;
  - whole-sign house, D9 sign, vargottama, D10 sign;
  - dignity, retrograde flag.
- **The lagna** gets longitude, sign, nakshatra, pada, D9 and D10. **House lords** are given for all 12 houses.
- **Dignity:** exalted, debilitated, moolatrikona (BPHS degree ranges, tested against PyJHora's table), own, then natural friend, neutral or enemy of the sign lord. Rahu and Ketu get none in v1, because the sources disagree.
- **Vimshottari:**
  - The birth lord comes from the Moon's nakshatra.
  - The first mahadasha starts at its true start: birth minus the elapsed fraction × the lord's years. Antardashas run in full from that start, so the one running at birth is right. This is the bug filed against astrology-insights (#3).
  - All arithmetic is on Julian days, with no rounding to midnight. That is the bug filed against openastrology-library (#1).
  - The envelope holds maha and antar periods. Pratyantars come from `timing` for the requested horizon.
- **Model and attribution:** the dasha model follows `@prisri/jyotish` (ISC); its source header carries the attribution. astrology-insights and kriya-ephemeris-vedic are not used (wrong first-mahadasha antardashas, no LICENSE file).

### 6.2 Human Design (vendored natalengine logic)

- **Vendored:** from `natalengine` 1.6.1 (MIT, © 2024 unforced), only the mechanics in `src/calculators/humandesign.js`: gate wheel (offset 358.25°), gate order, lines, centers, channels, type, definition, motor-to-throat search, profile, and cross angle. Cross names come from `src/data/incarnation-crosses.js`. The MIT notice stays in each vendored file.
- **Not vendored:**
  - descriptions, gene-key and hexagram texts (the overview's no-adaptation rule);
  - astronomy-engine, the MCP server and storage.
- **Positions seam:** the vendored code receives 13 tropical longitudes for each moment from the core.
  - The design moment comes from `sunCrossing(sunLon − 88°, birth − 100 days)`.
  - Earth is the Sun + 180°; the south node is the north node + 180°.
- **Conventions:** true node, matching Jovian Archive (104/104 activations and 16/16 nodes; mean node gets 92/104, `eval/human-design/results/jovian-check.txt`). Mean node is switchable. The design arc is fixed at 88°.
- **Authority fix (natalengine #19):**
  - Ego Manifested when the Heart reaches the Throat, directly (21-45) or through the G;
  - otherwise Ego Projected.
  - For Heart–G without the Throat, the old engine returned Self-projected and natalengine has the same fault (#19). The answer is Ego Projected.
- **Output:**
  - 26 activations, each with longitude, gate and line;
  - type, authority, profile, definition (none, single, split, triple-split, quadruple-split);
  - the nine centers, defined or open;
  - channels;
  - incarnation cross (angle, four gates, name);
  - the design instant.

### 6.3 BaZi (tyme4ts behind a clock adapter)

- **Dependency:** `tyme4ts` 1.5.7 (MIT), exact version. 1.5.7 fixes `getTerm()` (upstream #46): before it, 31 节 between 1701 and 1898 gave the wrong month pillar and 起运 when the birth fell between the exact term and midnight. Our patch for 1.5.6 (0 failures over 6,012 节, no change on 200,000 random instants) was dropped on 2026-12-18; `test/bazi/tyme-getterm.test.ts` keeps the 31 cases.
- **Clock adapter:**
  - Year pillar, month pillar and `ChildLimit` (起运) use the birth instant on UTC+8, the library's solar-term clock.
  - Day and hour pillars use true solar time: UT + longitude/15 h + the core's `equationOfTimeMinutes`.
  - Both wall-clock times go in the envelope so anyone can check them.
  - Against the old oracle, this split disagrees on 15 of 239 charts, all near solar terms. Running tyme4ts on the old engine's clock reproduces the oracle 239/239, so every disagreement is the old term-clock bug (`eval/bazi/results/pillars_eval.txt`).
- **Conventions:**
  - Day rollover at 23:00 (`DefaultEightCharProvider`), switchable to 00:00 (`LunarSect2EightCharProvider`).
  - 起运 by the Default provider (3 days = 1 year), switchable to China95, LunarSect1 or LunarSect2.
- **Sex:** it only sets luck-pillar direction. Yang year stem with male, or yin with female, runs forward; otherwise backward. If sex is not given, luck pillars are `null` with a `luck-pillars-omitted` warning. They are never assumed.
- **Output:**
  - four pillars, each with stem, branch, element and polarity;
  - the stem's ten god (none for the day stem), and hidden stems with their ten gods;
  - day master;
  - luck pillars: direction, start age (years, months, days), start instant, and ten pillars with start and end instants;
  - branch clashes (六冲) between natal pillars;
  - element balance, day-master strength and favorable element (below).
- **Balance method `yuhd-simple-1`:** there is no independent oracle for this, so the method is stated on the chart and is not switchable in v1.
  - **Weights:** each stem counts 1. Each branch counts 1, split over its hidden stems: 0.6/0.3/0.1 for three, 0.7/0.3 for two, 1 for one. The month branch counts double. Total: 9.
  - **Balance:** weight per element, plus the strongest, the weakest and any missing element.
  - **Strength:** support share = (day-master element + resource element) / total. Above 0.55 is strong, below 0.45 is weak, otherwise balanced.
  - **Favorable element**, simplified 扶抑: weak → resource; strong → output; balanced → the lowest-weight element among output, wealth and officer.
  - Not covered: climate (调候) or special structures (从格).

## 7. Birth-time sensitivity

**Conclusions checked:**
- HD type, authority and profile;
- ascendant sign and Moon nakshatra;
- BaZi hour, day, month and year pillars.

The day pillar is added (D6) because the 23:00 rollover changes the day master.

**Algorithm.** One generic scanner handles every conclusion. Each conclusion declares:
- a **fingerprint**: the raw facts it depends on, for example the gate of each of the 26 activations for HD type;
- a **safe step**: shorter than the fastest change of that fingerprint.

The scanner walks outward from the birth instant in both directions, up to ±12 hours:

| Conclusion | Safe step |
|---|---|
| Ascendant sign | 2 min |
| HD type and authority (fastest is the Moon, about 10 h per gate) | 20 min |
| BaZi hour and day pillars | 10 min |
| Profile, Moon nakshatra, month and year pillars | 60 min |

When the fingerprint changes inside a step, bisection finds the first change to 1 s. The conclusion is evaluated there, and if it has not changed the scan continues. This catches the personality Moon and the design Moon both crossing gates within the same step.

**Cost.** About 1,000 cheap evaluations for the ascendant and about 150 full ones for the rest. That is under 50 ms on a desktop. It runs as a separate call after the first chart (§10).

**Output** per conclusion:
- the value;
- `holdsBeforeSeconds` and `holdsAfterSeconds` (`null` = holds across the whole ±12 h);
- the neighboring values.

Phase 3 phrases it, for example "your HD type holds if your birth time is right within ±9 minutes", or as a clock range when the two sides differ a lot.

## 8. Unknown birth time

- The input carries a window (D4): by default the local calendar day as two UTC instants, or a narrower part of it.
- Charts are computed at the window's midpoint, which is about local noon for a whole day.
- **Always missing:** the ascendant and everything built on it (houses, house lords, lagna D9 and D10), and the hour pillar.
- **Every other time-dependent conclusion** is swept across the window with the same fingerprint-and-bisection method as §7: one shared bisection primitive, with two drivers (the window sweep here and the walk-out from birth in §7). `windowVariation` lists every value it takes, each with its share of the window and the clock range where it applies.
  - If it holds across the whole window, it is kept.
  - If one value holds for at least 90% of the window, that value is kept and marked with its share and the clock range where it would differ. Outputs built on it (ten gods, hidden stems, day master, balance, clashes, dashas) are recomputed from the kept values. They carry no mark of their own: the mark sits on their base fact in `windowVariation`.
  - Below 90%, the field is `null`.
  - A continuous value (a longitude or degree in sign) is kept at the midpoint only when every discrete value derived from it (sign, nakshatra, pada, D9, D10, dignity) is kept and equal to the midpoint's. Otherwise it is `null`, so it cannot reveal a value the 90% rule withheld.
  - This applies uniformly: HD conclusions, Moon nakshatra, day pillar and day master.
- Over a whole day the 23:00 rollover moves the day pillar for about an hour. The day master is therefore usually kept at about 96%, phrased by phase 3 as "unless you were born after about 11 pm".
- The Moon changes nakshatra on most days, often closer to the middle, so the Moon nakshatra and the dashas are often `null`. Narrowing the window brings them back.
- **Dashas** are computed when the birth nakshatra is kept. Each boundary then carries a `startRange` (earliest, latest) across the part of the window where that nakshatra holds.
- **Luck pillars** need sex and a kept month pillar, because both the sequence and the start age come from the month pillar: a jie inside the window can change the sequence while the year pillar holds. Each start then carries a `startRange` across the part of the window where that month pillar holds.
- Sensitivity is `null`.
- A `time-unknown` warning is added.

## 9. Chart envelope v1

```ts
type BirthInput = {
  time: { known: true; utc: string }                                   // ISO 8601, "Z"; read as UT1 before 1972
      | { known: false; windowStartUtc: string; windowEndUtc: string };
  lat: number;                                                         // −90..90, north positive
  lon: number;                                                         // −180..180, east positive
  sex: 'male' | 'female' | null;
};

type ChartEnvelope = {
  schema: 1;
  engine: {
    version: string;                                                   // @yuhd/engine semver
    commit: string;                                                    // git SHA of the build
    swiss: { version: string; wasmSha256: string;
             ephemeris: { file: string; header: string; sha256: string }[] };
  };
  computedAt: string;
  input: BirthInput;
  conventions: Conventions;
  warnings: { code: WarningCode; message: string }[];
  jyotish: JyotishChart;
  humanDesign: HumanDesignChart;
  bazi: BaziChart;
  sensitivity: Sensitivity | null;
  windowVariation: WindowVariation | null;
};

type Conventions = {
  jyotish: { ayanamsa: 'lahiri' | 'true-citra' | 'raman' | 'krishnamurti' | 'true-pushya';
             node: 'mean' | 'true'; dashaYearDays: 365.256364 | 365.25 | 365.2425 };
  humanDesign: { node: 'true' | 'mean' };
  bazi: { dayRollover: '23:00' | '00:00';
          luckStart: 'default' | 'china95' | 'lunar-sect1' | 'lunar-sect2' };
  fixed: { pre1972: 'ut1'; houses: 'whole-sign'; vargas: 'parashara'; designArcDeg: 88;
           baziClocks: 'utc8-terms+true-solar'; baziBalance: 'yuhd-simple-1';
           unknownTimeKeepShare: 0.9 };
};

type WarningCode = 'moshier-ephemeris' | 'high-latitude' | 'luck-pillars-omitted' | 'time-unknown';
```

- The system types follow §6 field by field. A field that cannot be known is `null`, never guessed.
- `high-latitude` is added above 66° latitude, where the ascendant moves erratically.
- **Determinism:** the same input, conventions and engine version give a byte-identical envelope apart from `computedAt`. A test checks this.
- **Versioning:**
  - Additive changes keep `schema: 1`, and readers ignore unknown fields.
  - A breaking change bumps `schema` and ships `migrate()` from every older version.
  - Stored envelopes are never recomputed silently. When the engine version differs, phase 3 can offer to recompute and show what changed.

## 10. Citation IDs

The engine defines the closed ID set that phase 3's renderer checks readings against. `enumerateIds(envelope)` and `enumerateIds(timing)` are pure functions in `src/ids`, which imports no WASM, so paste-back checking works without the engine loaded.

**Grammar.** A reading writes `⟦id⟧` (U+27E6, U+27E7).

```
id      = ns 1*( ":" segment )
ns      = "hd" / "jy" / "bz" / "sky"
segment = 1*( %x61-7A / DIGIT / "-" / "." )      ; lowercase ASCII
```

- The renderer trims and lowercases before matching. Nothing else is normalized.
- Fields that are `null` contribute no IDs.

**Vocabularies:**
- **Signs:** `aries` … `pisces`.
- **Nakshatras:** `ashwini` … `revati`, hyphenated (`purva-phalguni`).
- **Grahas:** `sun moon mars mercury jupiter venus saturn rahu ketu`.
- **HD bodies:** `sun earth moon north-node south-node mercury venus mars jupiter saturn uranus neptune pluto`.
- **Centers:** `head ajna throat g heart sacral spleen solar-plexus root`.
- **Stems:** `jia yi bing ding wu ji geng xin ren gui`.
- **Branches:** `zi chou yin mao chen si wu wei shen you xu hai`.
- **Ten gods:** `bi-jian jie-cai shi-shen shang-guan zheng-cai pian-cai zheng-guan qi-sha zheng-yin pian-yin`.
- **Elements:** `wood fire earth metal water`.
- **HD types:** `generator manifesting-generator projector manifestor reflector`.
- **HD authorities:** `emotional sacral splenic ego-manifested ego-projected self-projected mental lunar`.
- **HD definitions:** `none single split triple-split quadruple-split`.
- **Dignities:** `exalted debilitated moolatrikona own friend neutral enemy`.
- **Strength:** `strong balanced weak`.

| Family | Pattern | Example |
|---|---|---|
| HD type | `hd:type:<type>` | `hd:type:manifesting-generator` |
| HD authority | `hd:authority:<a>` | `hd:authority:ego-projected` |
| HD profile | `hd:profile:<p>-<d>` | `hd:profile:6-2` |
| HD definition | `hd:definition:<d>` | `hd:definition:split` |
| HD center | `hd:center:<c>:<defined\|open>` | `hd:center:heart:open` |
| HD channel | `hd:channel:<lo>-<hi>` | `hd:channel:20-34` |
| HD gate | `hd:gate:<g>` or `hd:gate:<g>.<l>` | `hd:gate:34.2` |
| HD activation | `hd:<personality\|design>:<body>:<g>.<l>` | `hd:design:moon:59.4` |
| HD cross | `hd:cross:<rax\|lax\|jx>:<g>-<g>-<g>-<g>` | `hd:cross:lax:51-57-61-62` |
| Jyotish placement | `jy:<graha\|lagna>:<sign\|d9\|d10>:<sign>` | `jy:venus:d9:taurus` |
| Jyotish nakshatra | `jy:<graha\|lagna>:nakshatra:<n>` or `…:<n>:<pada>` | `jy:moon:nakshatra:ashlesha:4` |
| Jyotish house | `jy:<graha>:house:<1-12>` | `jy:saturn:house:8` |
| Jyotish lord | `jy:house:<1-12>:lord:<graha>` | `jy:house:10:lord:mars` |
| Jyotish flags | `jy:<graha>:<vargottama\|retrograde>`, `jy:<graha>:dignity:<d>` | `jy:jupiter:dignity:exalted` |
| Dasha | `jy:dasha:<maha>` and `…:<antar>` and `…:<pratyantar>` | `jy:dasha:venus:saturn` |
| BaZi pillar | `bz:pillar:<year\|month\|day\|hour>:<stem>-<branch>` | `bz:pillar:day:jia-xu` |
| BaZi parts | `bz:day-master:<stem>`, `bz:hidden:<pillar>:<stem>` | `bz:day-master:jia` |
| BaZi ten god | `bz:ten-god:<pillar>:<god>`, `bz:ten-god:<pillar>:hidden:<god>` | `bz:ten-god:month:shang-guan` |
| BaZi balance | `bz:element:<strongest\|weakest\|missing>:<el>`, `bz:strength:<s>`, `bz:favorable:<el>` | `bz:favorable:water` |
| BaZi clash | `bz:clash:<pillar>-<pillar>` | `bz:clash:year-day` |
| Luck pillar | `bz:luck:<stem>-<branch>` | `bz:luck:jia-shen` |
| Annual pillar | `bz:annual:<year>:<stem>-<branch>` | `bz:annual:2027:ding-wei` |
| Life events | `sky:saturn-return:<n>`, `sky:uranus-opposition` | `sky:saturn-return:2` |
| Transits | `jy:transit:<jupiter\|saturn>:<sign>` | `jy:transit:saturn:pisces` |
| Own moments | `jy:contact:<jupiter\|saturn>:<graha\|lagna>` | `jy:contact:saturn:moon` |

- Dasha and luck IDs are unique within a lifetime: each lord runs once in 120 years, and the luck sequence is consecutive in the 60-cycle.
- Pratyantar, annual-pillar, `sky`, transit and contact IDs exist only in a `timing` result.

## 11. Timing

```ts
timing(runtime: Runtime, envelope: ChartEnvelope, asOfUtc: string, horizonYears = 1): TimingReport
```

The runtime comes first, as everywhere else in the engine: the worker owns it and passes it in. `asOfUtc` must not fall before birth (the window start for an unknown time); `horizonYears` is in (0, 120].

- **Current periods:** maha, antar and pratyantar dasha; luck pillar; annual pillar. Each comes with its dates.
- **Changes within the horizon:** dasha boundaries, the next annual pillar (at 立春), and luck-pillar changes.
- **Jupiter and Saturn sidereal sign ingresses** within the horizon, each with its whole-sign house from the lagna (if known) and from the Moon, and `retrograde` when the planet enters moving backward.
- **Retrograde now:** whether Jupiter and Saturn are moving backward at `asOfUtc`.
- **Contacts** (added for phase 3b, readings spec §4.1): the dates within the horizon when Jupiter or Saturn reaches the exact sidereal place of the natal Sun, Moon, lagna, the lagna's lord, or its own natal place (a return). For an unknown birth time, only the return. Retrograde passes give several hits. Saturn on its own place is the sidereal return, so it can fall weeks or months from the tropical `sky:saturn-return` of the same cycle.
- **Lifetime turning points:**
  - every maha and luck-pillar change;
  - Saturn returns and the Uranus opposition, as exact dates. These are tropical, matching where the concepts come from. Retrograde passes give several hits; all are reported. They are searched over 120 years from birth (the window midpoint for an unknown time) and dated from birth, so the same hit reads the same whatever `asOfUtc` is.
- **Age** in whole years at `asOfUtc` (the prompt needs it).
- The report is not part of the stored envelope. It is computed on demand for a given "today".

## 12. Worker API

```ts
type Request =
  | { id: number; type: 'init' }
  | { id: number; type: 'chart'; input: BirthInput; conventions?: ConventionsOverride }
  | { id: number; type: 'sensitivity'; input: BirthInput; conventions?: ConventionsOverride }
  | { id: number; type: 'timing'; envelope: ChartEnvelope; asOfUtc: string; horizonYears?: number }
  | { id: number; type: 'positions'; utc: string; bodies: Body[]; zodiac: Zodiac };  // living sky, transits
type Response = { id: number; ok: true; result: unknown } | { id: number; ok: false; error: EngineError };
type EngineError = { code: 'invalid-input' | 'wasm-load-failed' | 'ephemeris-load-failed'
                         | 'swiss-error' | 'internal'; message: string; detail?: unknown };
```

- `ConventionsOverride` is a deep partial of the three switchable groups (`jyotish`, `humanDesign`, `bazi`). `fixed` and unknown keys are refused as `invalid-input`, so a request cannot change a fixed convention or have to restate a whole group.
- A small typed client (`createEngine()`) wraps `postMessage`. There is no extra dependency.
- **One worker, one request at a time,** because Swiss keeps global state. The client drops stale results by request ID; there is no cancel in v1.
- **Validation fails fast:** a bad instant, latitude or longitude, a reversed window, or a window longer than 36 hours throws `invalid-input` with the offending field named.
- The site creates the worker lazily, for example when the visitor starts typing a birth date. `init` warms it up.

## 13. Verification

Golden expectations come only from independent references. The old engine's oracle (`research-local/oracle/golden.json`) supplies **inputs only**: its 245 instants and places, including 48 solar-term edges and 32 zi-hour edges. It never supplies expected values.

Reference generators live in `tools/references/` (Python, pinned with hashes) and are run by hand. Their outputs are committed as fixtures, with the generator version and settings recorded in each file.

| Area | Reference | Tolerance |
|---|---|---|
| Sun, planets | JPL DE440 via Skyfield, matched TT | ≤ 0.05″ (measured ≤ 0.005″) |
| Moon | same | ≤ 0.1″ (measured 0.062″) |
| ΔT, 1800–2026 | Skyfield's ΔT | ≤ 1 s |
| True node | DE440 osculating node (`eval/human-design/scripts/de440s_true_node.py`) | ≤ 15″ |
| Mean node | Meeus mean-node polynomial | ≤ 20″ (formula difference, measured 18.6″) |
| Design instant | DE440, Sun 88° earlier | ≤ 1 s |
| HD activations | Jovian Archive charts: Ra Uru Hu plus 20 generated for chosen birth moments (below), collected 2026-12-17 | exact gate.line, checked through a SHA-256 of each chart's 26 values |
| HD derivation | 15 published rule cases (`results/mechanics-check.txt`) plus 3 Ego cases (`results/repro-ego-authority.txt`) | exact |
| Jyotish | PyJHora 5.0.6, settings LAHIRI, mean node, apparent positions (not `FLG_TRUEPOS`), year 365.256364, D9 and D10 method 1; compared at the reference TT, which the fixture records per case | exact nakshatra, pada, D9, D10; dasha boundaries ≤ 1 s |
| Lagna | PyJHora end to end, same settings, at the reference UT1 | ≤ 1″ |
| ΔT against PyJHora | PyJHora's pyswisseph runs SE 2.10.03, whose ΔT model differs from 2.10.04's (identical 1962–2018; up to 0.66 s around 1955 and 0.77 s by 2030) | the difference pinned per era |
| Solar-term instants | DE440 Sun-longitude crossings | ≤ 5 s for 1900–2050; ≤ 7.5 s for 1800–1899 (D3) |
| BaZi pillars | three published charts, each with a cited source and a Web Archive snapshot (Bruce Lee, Elizabeth II, Mao Zedong, at each source's stated birth time; Deng Xiaoping is left out because no source gives the candidate hour pillar), plus lunar-javascript 1.7.9 (same author, separate code base) on 10,000 random instants with the same clocks | exact, except documented #46 windows |

- **Who appears in fixtures.** A fixture names a person only when a published chart of someone who has died is the reference (Ra Uru Hu, Gandhi, published BaZi charts). Every other fixture is a bare instant and place labeled by fixture ID. No living person is named in the repo. The four living-person Jovian PDFs used in the evaluation (`eval/human-design/results/jovian-check.txt`) stay in `research-local/` and are not committed.
- **New Jovian references.** Claude collects them in the maintainer's browser, at human pace and within the site's terms. The prototype engine picks the target moments: at least 20, mixed in era (1800s to 2020s) and hemisphere, and covering every type and authority, including Reflector, both Ego cases, and a chart whose true and mean nodes fall in different lines. The target moments are synthetic: drawn by a seeded picker, labeled `jovian-NN`, with no names. Each chart is entered under its fixture ID. Jovian's terms bar reposting their content or building a database from it, so the repo holds only each chart's UTC line and a SHA-256 of its 26 gate.line values; the values and PDFs never are. All 21 matched the engine 26/26 when collected.
- **PyJHora's shipped defaults differ** (True Pushya, true node, `FLG_TRUEPOS`), so every fixture records the settings it used.
- **PyJHora matched our reference math** on all 1,872 nakshatra and varga cells and on 234 dasha sequences, with boundaries within 0.00015 s (`eval/jyotish/results/math_compare_summary.json`).

**Boundary cases** are generated at ±1 s around:
- nakshatra, pada and navamsa edges;
- gate and line edges;
- solar terms;
- 23:00 true solar time;
- a sign change of the ascendant.

**Regression tests**, one per bug found in the old engine or upstream:

| Bug | Test |
|---|---|
| HD mean node | the new Jovian reference whose true and mean nodes fall in different lines matches with the true node |
| Ego authority | 1988-03-19 11:33:16 UT is Ego Projected; 1990-12-30 13:49:32 UT and 1969-04-29 19:28:35 UT are Ego Manifested |
| BaZi term clock | solar-term-edge cases resolve on the UTC+8 term clock |
| Fixed 起运 | Default-provider start age, not 3 |
| tyme4ts #46 | 1883-10-08 23:30 (UTC+8): month 壬戌, and a male's first luck pillar 辛酉 starting under one day |
| Lahiri mislabel | Lahiri and True Chitra give different sidereal Suns (about 56″) |
| Lagna obliquity | 234 lagnas match PyJHora within 1″ (the old engine was off by up to 4.4°) |
| Pre-1972 UTC | Gandhi's 1869 Moon matches DE440 read as UT1 |
| Silent Moshier (swisseph-wasm #9) | 1750 gives a warning; a missing file in range gives an error |
| First-mahadasha antardashas | Gandhi: Mercury maha virtually from 1855-05-07; Mercury–Saturn running at birth (1869-08-27 to 1872-05-06) |
| Luck direction | yin-year male runs backward; no sex means `null`, never forward |

**Where tests run:** every test file runs in both Vitest projects (Node, and headless Chromium and WebKit). The size and speed budgets (§5) and WASM reproducibility (§3) are separate CI jobs.

## 14. Licenses and attribution

| Component | License | How it is used |
|---|---|---|
| Swiss Ephemeris 2.10.04 C sources and DE441 `.se1` files | AGPL-3.0 (Astrodienst dual license) | Vendored and built. Astrodienst forbids using the authors' names in promotion. |
| natalengine 1.6.1 mechanics | MIT | Vendored, with the notice in each file |
| tyme4ts 1.5.7 | MIT | Dependency |
| @prisri/jyotish dasha model | ISC | Model followed, with attribution in the source header |
| JPL DE440, Skyfield | public domain, MIT | Offline fixture generation only |
| PyJHora 5.0.6 | not verified (the GitHub repo now returns 404) | Offline fixture generation only, never shipped |
| Jovian Archive charts | site terms (no reposting) | We commit only a SHA-256 of each chart's gate.line values and its UTC instant, never the values or PDFs |

`THIRD_PARTY_NOTICES.md` at the repo root lists all of these.

## 15. Build order (for the plan)

1. Scaffold (pnpm, TypeScript, Vitest with both projects, Biome, CI), plus the position core on swisseph-wasm with the DE441 files swapped in. Position, ΔT and node fixtures.
2. Human Design layer: vendor, seam, authority fix, then collect the new Jovian references and commit them as fixtures.
3. Jyotish layer: PyJHora fixtures, dashas.
4. BaZi layer: tyme4ts, clock adapter, balance method, published and lunar-javascript fixtures.
5. Envelope, IDs, sensitivity, unknown-time window, timing.
6. Own SE 2.10.04 WASM build, worker and client, size and speed budgets, reproducibility job.

## 16. Decided in review (2026-12-17)

1. **Unknown time** keeps a conclusion that holds for at least 90% of the window, labeled with its share (D4, §8).
2. **Fixtures** name only people who have died; everything else is an unnamed instant and place (§13).
3. **New Jovian references** are collected by Claude in the maintainer's browser during build step 2 (§13).
4. **The BaZi balance method** ships as `yuhd-simple-1`, stated on the chart, and never blocks launch. Practitioners can review it and propose changes in the open. Any change to its rules ships under a new name (`yuhd-simple-2`), so stored charts keep saying which method they used.

## 17. Later

- **Births before 1800.** v1 uses Moshier with a warning (D5). When the Gallery needs earlier births, `sepl_12`/`semo_12` (about 2 MB) can come as a lazy second download.
