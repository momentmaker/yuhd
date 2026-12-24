import { readdirSync } from 'node:fs';

const base = (process.argv[2] ?? process.env['SITE_URL'] ?? '').replace(/\/$/, '');
const dist = process.argv[3];
const commit = process.env['GITHUB_SHA'];
if (!base) throw new Error('usage: node scripts/smoke.ts <base-url> [dist-dir]');

const failures: string[] = [];
const expect = (ok: boolean, what: string): void => {
  if (!ok) failures.push(what);
};
const get = (path: string, init: RequestInit = {}): Promise<Response> =>
  fetch(`${base}${path}`, { redirect: 'manual', ...init, headers: { 'Sec-Fetch-Mode': 'navigate', ...init.headers } });

/** A fresh deploy can take a minute to reach the edge, so wait until / answers with this commit before judging it. */
async function deployedHome(): Promise<{ response: Response; html: string }> {
  const ready = (response: Response, html: string): boolean =>
    response.status === 200 && (!commit || html.includes(commit.slice(0, 7)));
  let response = await get('/');
  let html = await response.text();
  for (let attempt = 1; attempt < 12 && !ready(response, html); attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    response = await get('/');
    html = await response.text();
  }
  return { response, html };
}

/** Each deploy names its engine files afresh, and the edge can serve them a few seconds after the pages. */
async function deployedFile(path: string, init: RequestInit): Promise<Response> {
  let response = await get(path, init);
  for (let attempt = 1; attempt < 12 && response.status === 404; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    response = await get(path, init);
  }
  return response;
}

const { response: home, html } = await deployedHome();
const csp = home.headers.get('content-security-policy') ?? '';
expect(home.status === 200, `/ answered ${home.status}`);
expect(csp.includes("'wasm-unsafe-eval'") && csp.includes("frame-ancestors 'none'"), '/ lacks the CSP');
expect((home.headers.get('strict-transport-security') ?? '').startsWith('max-age=31536000'), '/ lacks HSTS');
expect(!commit || html.includes(commit.slice(0, 7)), `the footer never showed commit ${commit?.slice(0, 7)}`);

const gone = await get('/prince');
expect(gone.status === 410, `/prince answered ${gone.status}, not 410`);
expect((gone.headers.get('content-security-policy') ?? '').includes("frame-ancestors 'none'"), '/prince lacks the CSP');
const missing = await get(`/no-such-page-${Date.now()}`);
expect(missing.status === 404, `an unknown path answered ${missing.status}, not 404`);
const moved = await get('/bazi');
expect(moved.status === 301 && (moved.headers.get('location') ?? '').endsWith('/#bazi'), '/bazi did not 301 to /#bazi');
expect((await get('/sitemap.xml')).status === 200, '/sitemap.xml missing');
const master = await get('/saints-and-sages/yogananda');
const masterHtml = await master.text();
expect(
  master.status === 200 && masterHtml.includes('The Water That Learned Its Shape'),
  `/saints-and-sages/yogananda answered ${master.status} without his reading's title`,
);
expect((await get('/robots.txt')).status === 200, '/robots.txt missing');

if (dist) {
  const worker = readdirSync(`${dist}/engine`).find((file) => /^worker-.*\.js$/.test(file));
  expect(Boolean(worker), 'no engine worker in dist/engine');
  if (worker) {
    const response = await deployedFile(`/engine/${worker}`, { headers: { 'Sec-Fetch-Mode': 'cors' } });
    expect(response.status === 200, `/engine/${worker} answered ${response.status}`);
    expect((response.headers.get('cache-control') ?? '').includes('immutable'), 'the engine worker is not immutable');
    expect(
      (response.headers.get('content-security-policy') ?? '').includes("'wasm-unsafe-eval'"),
      'the worker lacks the CSP',
    );
  }
}

if (failures.length > 0) {
  console.error(`smoke check of ${base} FAILED:\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
console.log(`smoke check of ${base}: all checks passed`);
