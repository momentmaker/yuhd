# yuhd.com cutover runbook

From the 3a spec (§7.4, §7.5) and Task 8 of the 3a part 1 plan, revised after the whole-branch review (ruling R24) so the domain is never dark for more than a few seconds and every step can be undone until the teardown. Every step marked GATE waits for the maintainer's explicit OK in that moment; approval of an earlier step does not carry over. Steps marked MAINTAINER are done by the maintainer (credentials or irreversible deletions).

The branch holds Stages 1, 2, 4, 5 and 6, so the first push to main in step 3 merges all of them.

## Step 2 (MAINTAINER): Credentials

Done 2026-12-18:

1. A Cloudflare API token with Account · Workers Scripts · Edit; Zone (yuhd.com) · Workers Routes · Edit; Zone (yuhd.com) · DNS · Edit.
2. `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are repository secrets of momentmaker/yuhd. The deploy job names the `production` environment, which GitHub creates on its first run; repository secrets are visible there.
3. Repository variable `SITE_URL` = `https://yuhd.pilgrim.workers.dev` (the account's workers.dev subdomain is `pilgrim`).

Optional tightening: create the `production` environment with "Deployment branches: main only" and move the two secrets into it, so a workflow on another branch cannot read them.

## Step 3 (GATE): First deploy to workers.dev

With the maintainer's OK, merge the branch into `main` and push. Watch the `site` workflow: lint, tests, build, e2e, Lighthouse, then the deploy and smoke steps pass against `SITE_URL`. Then, on the workers.dev address:

1. `/engine-check` says "Engine ready" in desktop Chrome, desktop Safari, iOS Safari and Android Chrome.
2. The browser console shows no Content Security Policy violation on `/`, `/profiles`, `/engine-check` and a 404 page.
3. Offline works: after one visit, turn the network off and reload `/` and `/profiles`; both open.
4. Umami (realtime) counts the visit to `/`.

Record results in the Log.

## Step 4 (GATE): Move traffic to the new Worker, keeping the old DNS

Record first, in the Log, as the rollback:

- every DNS record for `yuhd.com` and `www.yuhd.com` (type, name, content, proxied);
- the 7 routes of Worker `yuhd-intake-paused` (`/intake`, `/confirm`, `/chat`, `/api/intake/*`, `/api/checkout`, `/api/chat`, `/api/return-optin`, with their exact patterns);
- zone-level settings left from the old site that could change the new one: Cache Rules and Page Rules (HTML must not be cached at the edge), Transform Rules that add response headers (a second CSP would go unnoticed by the smoke check), Rocket Loader, Web Analytics automatic injection, Always Use HTTPS and HSTS. Turn off anything that conflicts, with the maintainer's OK, and note it in the Log.

Confirm that the `yuhd.com` and `www.yuhd.com` records are proxied (orange cloud): a Worker route runs only on proxied records. Then, with the maintainer's OK, in one dashboard session:

1. Remove the 7 routes from `yuhd-intake-paused`. Keep the Worker itself until step 7.
2. Add the Worker routes `yuhd.com/*` and `www.yuhd.com/*` to Worker `yuhd`.

The old DNS records stay, so the hostnames keep resolving, and every request now reaches the new Worker. No push to `main` between this step and step 5.

Check: `curl -sI https://yuhd.com/` serves the new site; `curl -sI https://yuhd.com/prince` → 410; `curl -sI https://yuhd.com/intake` → 410.

**Rollback for this step:** remove the two routes from `yuhd`; restore the 7 routes on `yuhd-intake-paused`.

## Step 5 (GATE): Make yuhd.com the Worker's own domain

1. Commit in `apps/web/wrangler.jsonc`:

   ```jsonc
     "routes": [{ "pattern": "yuhd.com", "custom_domain": true }],
   ```

   (`ci(web): serve yuhd.com from the new Worker`). Do not push yet.
2. With the maintainer's OK, in the dashboard, back to back: delete the `yuhd.com` DNS record(s) that point at the old server, then add the Custom Domain `yuhd.com` to Worker `yuhd` (Settings → Domains & Routes → Add → Custom Domain). The hostname may fail to resolve for the seconds between the two.
3. Remove the route `yuhd.com/*` from `yuhd`.
4. `www`: replace its old record with `AAAA www 100::` proxied, remove the route `www.yuhd.com/*`, and add Rules → Redirect Rules → Single Redirect: when hostname equals `www.yuhd.com`, dynamic redirect to `concat("https://yuhd.com", http.request.uri.path)`, status 301, preserve query string.
5. Rules → Compression Rules: when URI path starts with `/engine/` and ends with `.se1`, enable Brotli and Gzip.
6. Set the repository variable `SITE_URL` to `https://yuhd.com`.
7. With the maintainer's OK, push the commit from 5.1. The deploy keeps the custom domain it now finds attached, and smoke runs against `https://yuhd.com`.

## Step 6 (GATE): Verify the live site

1. The `site` workflow from step 5.7 is green, smoke included.
2. `curl -sI https://yuhd.com/prince` → 410; `curl -sI https://www.yuhd.com/bazi` → 301 to `https://yuhd.com/bazi`, which then 301s to `/#bazi`.
3. `curl -s -H 'Accept-Encoding: br, gzip' -o /dev/null -w '%{size_download} %{content_type}\n' -D - https://yuhd.com/engine/<sepl file from dist/engine>` shows `content-encoding: br` or `gzip`.
4. Exactly one `content-security-policy` header on `/` (`curl -sI https://yuhd.com/ | grep -ci content-security-policy` → 1), and no CSP violation in the console on `/`, `/profiles` and `/engine-check`.
5. Umami (realtime) shows the visit to `/` from the maintainer's browser.
6. `https://yuhd.com/engine-check` says "Engine ready" in the four browsers of step 3, and `/profiles` opens offline after one visit.

**Rollback** (only if step 6 fails and cannot be fixed forward within the hour): remove the custom domain from `yuhd`, restore the DNS records and the 7 routes recorded in step 4, delete the `www` redirect rule from step 5 (the compression rule is harmless and can stay), and revert the `routes` commit on `main`. The old stack and `yuhd-intake-paused` are still there until step 7.

## Step 7 (MAINTAINER, irreversible): Teardown

Only after step 6 passes. Remove only yuhd's own resources; the Umami instance at `analytics.walktalkmeditate.org` and any other site on the same server stay untouched. Tick each in the Log with the date:

1. The Worker `yuhd-intake-paused`.
2. The prod database and its backups.
3. The fulfill-workdir named volume on the server, and the local `.fulfill-workdir` in the yuhd-archive checkout.
4. SES: the yuhd.com identity and its configuration sets.
5. The Telegram bot (BotFather → /deletebot).
6. Stripe: archive the old products and delete the webhook endpoint; keep the account.
7. Coolify: delete yuhd's applications and services (this also retires the clone-by-name trap noted in memory).

## Step 8: Close out

Append the final Log entries, commit the runbook (`docs: cutover log`), and update the controller's memory notes (`yuhd-rebuild-handoff-2026-12-17.md`: old site retired, routes gone, teardown done).

## Step 9: Search engines (optional, MAINTAINER)

If the maintainer uses Google Search Console for yuhd.com: submit `https://yuhd.com/sitemap.xml`.

## Log

- 2026-12-18: step 2 done (secrets as repository secrets; `SITE_URL` set to the workers.dev address).
- 2026-12-18: step 3, first push of main (ed624f5): e2e passed; Lighthouse performance on / scored 0.67 and 0.72 on GitHub's runner, so the deploy was skipped. Ruling R18 applied: scripts/lighthouse.ts now sets CPU throttling from Lighthouse's benchmark index to the reference phone (cc5b3fc). Second run: runner benchmark 1581, throttling 1.51x, Lighthouse passed, deployed to https://yuhd.pilgrim.workers.dev (version 5630d526-4a0f-4a08-807a-40c93abca9ac). The smoke check's first request reached the new address before it propagated and got a 404; a rerun passed. smoke.ts now waits for the new commit (536a770, not yet pushed).
- 2026-12-18: step 3 checks, desktop Chrome: /engine-check says "Engine ready: version 0.1.1 (cc5b3fc), Swiss Ephemeris 2.10.04, 2 ephemeris files verified. First chart in 532 ms." No CSP violation in the console on /, /profiles, /engine-check or a 404 page. After one visit, /profiles opens offline from the service worker. Umami does not count on workers.dev: the script's data-domains allows only yuhd.com, so that check moves to step 6. Desktop Safari, iOS Safari and Android Chrome are left for the maintainer.
- 2026-12-21: step 3 checks finished: the maintainer reports "Engine ready" on /engine-check in desktop Safari, iOS Safari and Android Chrome. With desktop Chrome's results above, step 3 is done; the Umami check moves to step 6.
- 2026-12-21: Part 2 (the /chart page) merged as 4a5dd9a. The first site run stopped at the web unit tests: a window now-strip setup that ran the engine live passed the 10s hook limit on the runner, and two-year luck labels standing 0.65 units apart overlapped in Linux's fonts. Both were fixed in 0d9c6d4 and d5d81bc. The second run passed e2e and Lighthouse and deployed d5d81bc to workers.dev; smoke passed. In desktop Chrome on the live site, a birth entered on / opens /chart with the engine's chart, and the console shows no error and no CSP violation on / or /chart.
- 2026-12-21: step 4's rollback, recorded before any change. DNS: the yuhd.com A record points at the old server (its address is kept out of this public repo, in the maintainer's git-excluded .superpowers/cutover-rollback-2026-12-21.md) and www is a CNAME to yuhd.com, both proxied; the mail records (MX, SPF, DKIM, DMARC) stay untouched. The 7 routes of yuhd-intake-paused: `*yuhd.com/api/intake/*`, `*yuhd.com/chat*`, `*yuhd.com/api/chat*`, `*yuhd.com/api/checkout*`, `*yuhd.com/intake*`, `*yuhd.com/api/return-optin*`, `*yuhd.com/confirm*`. Zone: no Cache, Page, Transform, Redirect, Compression or Configuration Rules and no Web Analytics site; Rocket Loader off; HSTS off; Always Use HTTPS off (the old origin redirects http with a 307, and the new Worker does not); Browser Cache TTL 4 hours; Email Obfuscation on (the site's HTML holds no addresses); one rate-limiting rule for the old site's /api/chart and keepsake paths.
- 2026-12-21: step 4 done through the Cloudflare API, with the maintainer's OK. Zone: Always Use HTTPS on, Browser Cache TTL set to respect existing headers. The routes `yuhd.com/*` and `www.yuhd.com/*` were added to Worker `yuhd` first, then the 7 routes of `yuhd-intake-paused` were removed, so the intake paths never reached the old origin. Checks: https://yuhd.com/, /chart, /profiles, /engine-check and https://www.yuhd.com/ answer 200 from the new site (footer commit d5d81bc); /prince, /intake, /confirm, /api/checkout and /chat answer 410; http://yuhd.com/chart answers 301 to https; / carries `cache-control: public, max-age=0, must-revalidate`, one CSP header and the site's HSTS. The old site never registered a service worker, so no returning visitor is held on cached old pages. The old DNS records and the `yuhd-intake-paused` Worker stay until steps 5 and 7.
- 2026-12-21: step 5 through the Cloudflare API, with the maintainer's OK. 5.1 committed as 85b607d. 5.2: the apex A record to the old server was deleted and yuhd.com attached to Worker `yuhd` as a Custom Domain in one call (no failed request seen). 5.3: route `yuhd.com/*` removed. 5.4: www's CNAME replaced by `AAAA www 100::` proxied, route `www.yuhd.com/*` removed, and a Single Redirect sends www.yuhd.com to `https://yuhd.com` + path with 301, keeping the query. 5.5: a Compression Rule gives `/engine/*.se1` Brotli and Gzip (the Moon file arrives as br, 1.30 MB to 1.22 MB). 5.6: `SITE_URL` is `https://yuhd.com`. 5.7: main pushed (85b607d). Checks: https://yuhd.com/, /chart, /profiles and /engine-check answer 200 from d5d81bc's deploy; /prince, /intake and /api/checkout answer 410; https://www.yuhd.com/chart?a=b and http://www.yuhd.com/x go to https://yuhd.com with one 301; http://yuhd.com/ answers 301 to https; MX records unchanged. The 85b607d deploy did not run: Lighthouse scored / at 0.84 against 0.9 on two runner attempts (benchmarks 3288 and 3057, slowdowns 3.14x and 2.92x), where d5d81bc passed an hour earlier at 2.78x with the same build. Locally / scores 1.0 at 4x with and without the routes entry, and in UTC, so the cause is on the runner; the failure artifact held no Lighthouse reports because upload-artifact skips hidden folders, which the next commit fixes.
- 2026-12-21: step 5 done. Uploading the hidden Lighthouse folders (0ec430d) showed why / kept failing on CI: GitHub's runners have no GPU, so the home sky, redrawn every frame, runs on the CPU, and its blocking time swung from 358 to 583 ms across runners on one build (scores 0.82 to 0.89) while paint timings held within 2%. On the reference desktop / scores 0.94, or 0.91 to 0.92 with its GPU off. The maintainer amended the 3a spec (a CI floor of 85 in bd2150c failed at 0.84 too): CI holds / to budgets for first contentful paint 2.4 s, largest contentful paint 2.5 s, speed index 3.4 s and layout shift 0.1, warning on its score and blocking time; 90 stays the target on the reference phone (f0b4bb5). That run passed (/chart and /profiles at their floors of 90, / blocking time 287 ms as a warning), deployed f0b4bb5 (version c55c1808-e8c0-4084-854a-89c1f4bbdbd9), and smoke passed against https://yuhd.com. After the deploy, yuhd.com is still Worker yuhd's Custom Domain, no routes remain, https://yuhd.com/ shows commit f0b4bb5, and www still redirects.
- 2026-12-21: correction to step 4's record: yuhd.com did have a Cloudflare Web Analytics site with automatic injection on (the account's site list is paged, and only its first page was read). Step 6 caught it: the edge injected `static.cloudflareinsights.com/beacon.min.js` into browser navigations and the CSP blocked it, one console error per page. With the maintainer's OK its injection is now off (auto_install on, enabled off; the old data stays). Plain curl never saw the beacon, since Cloudflare injects it only into requests that look like a browser navigation; checks for it need browser headers or a browser.
- 2026-12-21: step 6, checks 1 to 4 pass: the site run for f0b4bb5 is green with smoke against https://yuhd.com; /prince answers 410 and https://www.yuhd.com/bazi goes 301 to https://yuhd.com/bazi, then 301 to /#bazi; the sepl ephemeris file arrives with `content-encoding: br` (it carries no content type, which the engine does not need); / carries one CSP header, and desktop Chrome's console is clean on /, /profiles and /engine-check. Check 6 in desktop Chrome: /engine-check on yuhd.com says "Engine ready: version 0.1.1 (f0b4bb5)", and /profiles and / open offline from the service worker after one visit. Checks 5 (Umami) and 6 in desktop Safari, iOS Safari and Android Chrome are left for the maintainer.
- 2026-12-21: step 6 check 5 passes: Umami counts the maintainer's visit to /, and a test visit from desktop Chrome got a session from analytics.walktalkmeditate.org and shows in the site's stats within the minute. Umami's "active now" figure read 0 throughout, so judge this check by the stats for the last hour rather than the realtime count. Check 6 in desktop Safari, iOS Safari and Android Chrome is left.
- 2026-12-21: step 6 passes. Check 6: the maintainer confirmed "Engine ready" on https://yuhd.com/engine-check in desktop Safari, iOS Safari and Android Chrome (desktop Chrome checked earlier), and /profiles and / open offline from the service worker after one visit (checked in desktop Chrome). The site now runs 7888338 with the ゆ mark (88660e0); CI's speed tests run alone after the rest of the suite (7888338).
- 2026-12-21: step 7, item 1 done through the Cloudflare API, with the maintainer's OK: Worker `yuhd-intake-paused` deleted (it had no routes, domains or bindings left). Two leftovers went with it, also with the OK: the rate-limiting rule for the old site's /api/chart and keepsake paths (the new Worker answers 410 on every /api/ path), and the disabled Web Analytics site for yuhd.com. Their definitions and the Worker's source are kept in the maintainer's git-excluded .superpowers folder. Checks: Worker `yuhd` still serves https://yuhd.com/, /chart and /engine-check with 200; /api/chart answers 410; www still goes 301 to https://yuhd.com. Items 2 to 7 are left for the maintainer; once the SES identity is gone, its DNS records (three amazonses.com DKIM CNAMEs, and mail.yuhd.com's MX and SPF) can go too.
- 2026-12-21: step 7, item 4's DNS side, with the maintainer's OK: the five SES records on yuhd.com deleted through the Cloudflare API (three amazonses.com DKIM CNAMEs, and mail.yuhd.com's MX and SPF); the maintainer removes the SES identity itself. Cloudflare Email Routing's MX, SPF and DKIM records and _dmarc stay, so mail to @yuhd.com still arrives. The maintainer keeps no export of the old data: the database, its backups and every yuhd container on Coolify go.
- 2026-12-21: step 7 done. The maintainer removed the rest and kept nothing: item 2, the prod database and its backups; item 3, the fulfill-workdir volume on the server; item 4, the SES identity and its configuration sets; item 5, the Telegram bot; item 6, the old Stripe products and webhook endpoint (the account stays); item 7, yuhd's applications and services on Coolify, which also retires the clone-by-name trap. The local .fulfill-workdir in the yuhd-archive checkout (34 old reading folders) went to the maintainer's Trash. Check after the teardown: the Umami instance at analytics.walktalkmeditate.org still answers and still holds yuhd.com's stats.
- 2026-12-21: step 8, the cutover is closed. yuhd.com is Worker `yuhd`'s Custom Domain with no routes, www redirects to it, every old path answers 410 or moves to its new home, and nothing of the old site runs. Step 9 (submitting the sitemap to Google Search Console) is the maintainer's to do if they use it.
