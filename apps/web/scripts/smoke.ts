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

async function homeShowsCommit(): Promise<boolean> {
  if (!commit) return true;
  for (let attempt = 0; attempt < 12; attempt++) {
    const html = await (await get('/')).text();
    if (html.includes(commit.slice(0, 7))) return true;
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  return false;
}

const home = await get('/');
const csp = home.headers.get('content-security-policy') ?? '';
expect(home.status === 200, `/ answered ${home.status}`);
expect(csp.includes("'wasm-unsafe-eval'") && csp.includes("frame-ancestors 'none'"), '/ lacks the CSP');
expect((home.headers.get('strict-transport-security') ?? '').startsWith('max-age=31536000'), '/ lacks HSTS');
expect(await homeShowsCommit(), `the footer never showed commit ${commit?.slice(0, 7)}`);

const gone = await get('/prince');
expect(gone.status === 410, `/prince answered ${gone.status}, not 410`);
expect((gone.headers.get('content-security-policy') ?? '').includes("frame-ancestors 'none'"), '/prince lacks the CSP');
const missing = await get(`/no-such-page-${Date.now()}`);
expect(missing.status === 404, `an unknown path answered ${missing.status}, not 404`);
const moved = await get('/bazi');
expect(moved.status === 301 && (moved.headers.get('location') ?? '').endsWith('/#bazi'), '/bazi did not 301 to /#bazi');
expect((await get('/sitemap.xml')).status === 200, '/sitemap.xml missing');
expect((await get('/robots.txt')).status === 200, '/robots.txt missing');

if (dist) {
  const worker = readdirSync(`${dist}/engine`).find((file) => /^worker-.*\.js$/.test(file));
  expect(Boolean(worker), 'no engine worker in dist/engine');
  if (worker) {
    const response = await get(`/engine/${worker}`, { headers: { 'Sec-Fetch-Mode': 'cors' } });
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
