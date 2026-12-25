# Where you belong: the sketch

An interactive sketch for the maintainer's review (spec: `docs/superpowers/specs/2026-12-25-yuhd-where-you-belong-design.md`). `sketch.html` is the page, `sketch.ts` its behavior and `earth.ts` the globe. It is bundled with the site's own sky model and renderer, so the sky, the lines and the distances are computed; only the reading's words are samples.

Its Earth data is packed at build time and not kept here: coastlines from Natural Earth (public domain, 1:110m) and the 4,000 largest cities from the site's place list (GeoNames, CC BY 4.0).

What it shows:

- **The Earth inside the Sun's path.** The seven bodies stand around it where they stood at birth, each over the spot it was straight above, and the Sun lights the side it lit. City lights are today's.
- **Seven lines**, one a body, where Jyotish counts it strongest. Choosing one turns the Earth to it.
- **Standing in a city.** The Earth turns to it, the view falls until the curve becomes the hills, and the home page's sky opens over it. Another city turns the sky while the birth moment stands still.
- **What isn't known.** Within 15 minutes the lines are bands; with no birth time they give way to the latitude each body passed over, and the Earth isn't lit.
- **The quiet way in.** On the menu, a typed question about a place offers the map; nothing else mentions it.
