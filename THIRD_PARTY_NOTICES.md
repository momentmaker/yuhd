# Third-party notices

yuhd is AGPL-3.0. It includes or uses the components below.

| Component | License | How yuhd uses it |
|---|---|---|
| Swiss Ephemeris 2.10.04 C sources and DE441 `.se1` files (Astrodienst AG) | AGPL-3.0 (Astrodienst dual license) | C sources vendored in `packages/engine/wasm/swisseph/` and built to WASM; `.se1` files shipped in `packages/engine/ephe/`. Astrodienst forbids using the authors' names in promotion. |
| natalengine 1.6.1 mechanics (© 2024 unforced) | MIT | Vendored in `packages/engine/src/hd/vendor/`, notice kept in each file |
| tyme4ts 1.5.6 (6tail) | MIT | Dependency, with `patches/tyme4ts@1.5.6.patch` (getTerm fix, upstream issue 46); drop the patch when upstream ships a fix |
| @prisri/jyotish dasha model | ISC | Model followed in `packages/engine/src/jyotish/vimshottari.ts`, attribution in the source header |
| JPL DE440, Skyfield | public domain, MIT | Offline fixture generation only (`tools/references/`) |
| PyJHora 5.0.6 | not verified (the GitHub repo now returns 404) | Offline fixture generation only (`tools/references/`), never shipped |
| Jovian Archive charts | site terms (no reposting) | Only a SHA-256 of each chart's `gate.line` values and its UTC instant are committed, in `packages/engine/test/fixtures/hd-jovian.json`; the values and PDFs are never committed |
| Published BaZi charts (three web pages) | cited as references | Each chart's four pillars and stated birth time are recorded in `packages/engine/test/fixtures/bazi-published.json` with the page's title, site, date, URL and a Web Archive snapshot; no article text is copied |
