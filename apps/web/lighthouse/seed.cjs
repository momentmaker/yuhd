/**
 * Lighthouse CI runs this before auditing each URL: it keeps one synthetic profile in the site's IndexedDB, so
 * /profiles, /chart and /reading are measured as a returning visitor sees them; /reading also gets a kept reading. `/chart#<UNCHARTED_SEED_ID>` gets the same birth
 * with no chart yet, as a first open from the home page finds it; every other URL gets the chart this engine computes.
 * Lighthouse CI calls this once per listed URL, not once per run, and /chart keeps the chart it computes, so
 * lighthouserc.seeded.json lists each URL once per run: every run starts from a fresh seed.
 * The seeding is the e2e tests' own (seed-device.ts); Node strips its types on import.
 */
module.exports = async (browser, context) => {
  const { putReading, putSeed, seedReading, seedRecord, UNCHARTED_SEED_ID } = await import('./seed-device.ts');
  const page = await browser.newPage();
  await page.goto(new URL('/gone', context.url).href);
  await page.evaluate(putSeed, seedRecord({ chart: new URL(context.url).hash !== `#${UNCHARTED_SEED_ID}` }));
  if (new URL(context.url).pathname === '/reading') await page.evaluate(putReading, seedReading());
  await page.close();
};
