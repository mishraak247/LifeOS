# LifeOS 1.0.0 · Final engineering report

## Scope

Local release/v1.0.0 branched at 11bf1b68d113d7e359e6e8ba0e959f2beec34025 on dot/release-candidate. The release commit is in COMMIT.txt at source archive root. The separate consolidated report adds the exact commit and package digests after packaging. main and the remote repository were untouched. No deployment was made.

The submitted Windows screenshots showed gradient seams, clipped keyboard focus outlines, an inset task list and low contrast between Money cards and their surroundings. The changes align the task grid, pin both background layers to the viewport, move navigation outlines inside scrolling containers, compact empty states and use opaque card surfaces. The Money chart now exposes image semantics. Reviewed the eleven private planner and timer references and sampled all five videos. Their visible patterns informed the day cards, schedule, compact agenda, grouped routines, grocery and meal layouts, financial breakdown, board and timer checks. Proprietary behavior, paid features and server sync are outside scope.

## Data and controls

The current implementation supersedes the M8 source-only audit. The release retains the existing revision guard, transactional persistence, linked Trash and recovery fences. Emergency JSON files can now be brought back to Notebook as independent copies, with confirmed text placeholders for absent photos. Invalid files are rejected. Reset is disabled during file inspection. The full replacement confirmation now mentions Trash and recovery loss.

The ring workspace shows today's completed focus time and tick marks. Shared audio controls preserve volume across entry and exit. The flip display and existing timekeeping engine remain in use. Stage transitions require a visible page. History records elapsed totals, not a complete reconstruction of pause intervals.

The new guide is available from Today and the footer. It covers all navigation groups, setup, weekly backup guidance, recovery, terms, privacy, credits and GitHub reporting. English UI uses browser time zones and regional formatting with Gregorian date keys. Money supports INR, USD, EUR and GBP separately. A browser profile is the privacy boundary. Separate people using one profile share its planner.

## Verification

Node 24.22.3 on Debian Linux with system Chromium 156. The unchanged base passed npm ci, npm run check (182 unit/database, 208 browser, 2 intentional compact-laptop skips), and npm audit. The additional desktop, tablet and phone cases cover recovery copies with complete and partial images, malformed imports, reset exclusion, focus visibility and background height, audio volume, guide accessibility and two independent browser contexts.

The static build includes a manifest, 192/512 icons, locally bundled font, licenses, Pages headers and ten SHA-256 precache entries. The service worker caches the directory response under the shell key. Eight standalone worker contracts passed including corrupted install, repair and cache isolation. A loopback HTTPS simulation used a test-only certificate trusted for that check and an index redirect. The old page retained its cache until closed. The new worker activated, removed the previous cache and reopened the notebook offline with saved text intact.

## Boundaries and rollout

- No real Cloudflare hostname, CDN headers, social scraper or production TLS certificate has been tested. The preview image is site-relative. Check the approved hostname and crawler behavior before publication. Keep static files byte-identical. See docs/deployment/laptop-release.md for direct upload and rollback steps.
- Browser profiles isolate data. Sharing a profile shares its data. Local data, exports and recovery downloads are unencrypted. Cache, quota and retention depend on the browser. A failed write can lose pending changes. A full restore replaces current data and clears temporary drafts. Preserve a current ZIP and emergency downloads separately.
- Dexie 11 and JSON v16 require no new migration from the reviewed candidate. Older backups are accepted through the existing version readers. Archive support is limited to LifeOS formats. Trash covers supported top-level deletions for 30 days. Some modules use archive and embedded edits use undo. No background guarantees for alarms or retention.
- Checks exercise specific workflows and automated accessibility rules. Actual first-time user comprehension, screen reader usability, hardware wake locks, audible quality, native installation and every possible regional combination require human verification. Physical Windows, macOS, Android and iOS, branded Chrome, Edge and Safari were not tested in this pass. Windows x64 runtime and launcher have no publisher signing added by this project.
- Public deployment requires owner approval. Review the privacy and terms text with the final host's actual logging configuration and applicable jurisdiction before publication.

## Reproduction and build

Run npm ci with Node 24.22.3. Use npm run typecheck, npm run lint, npm test, npm run build, node scripts/offline-worker-check.mjs and npm run test:e2e -- --trace off --workers 3. Install the Playwright browsers and Linux libraries for cross-engine testing. Run scripts/browser-smoke.mjs and scripts/benchmark.mjs with Node and the local server root URL ending in a slash. See verification.txt in the source archive for supporting results.

The production build processed 2,562 modules. The precache contains 1,489,386 bytes. The main minified JS increased from 1,298.91 to 1,309.20 kB (394.05 to 397.34 kB gzip). Vite warns about the single chunk over 500 kB. Avoiding asynchronous module fetches simplifies offline startup. Further work should measure splitting the editor and export tools on low-end phones and repeat integrity and update tests.

Two separate Chromium user-data directories each started empty, saved a different note, closed and reopened in new processes. Each saw only its own note. This check supplements in-memory context tests. Local browser data is neither synced nor transferred when a different origin is opened. Export a complete ZIP before changing host, port, profile or device. Restore to a fresh profile and check attachments before retiring the old one.

## Delivery and deployment

Use LifeOS-v1.0.0-Windows.zip for an x64 laptop. Extract before running Start-LifeOS.cmd. Keep the original browser profile on http://127.0.0.1:4173/. The Source ZIP contains the MIT license, tests, lockfile, user guide and screenshots. Only the Production ZIP belongs on the host.

## Public launch checklist for 1.0.0

1. After owner approval, choose Cloudflare Workers & Pages → Create application → Pages → Direct Upload. Select the approved production ZIP. Use a dedicated hostname. Confirm index.html, _headers, sw.js, icons and assets appear at the root. Do not upload the Windows or Source package.
2. Assign the intended domain and wait for active TLS. Require HTTPS. Disable transformations that rewrite HTML, CSS or JavaScript, including automatic script insertion. The installer checks exact bytes. Leave analytics and tracking disabled.
3. Confirm the root returns HTML, /sw.js returns JavaScript with no-cache and /manifest.webmanifest returns the manifest. Inspect response headers for frame denial, nosniff and no-referrer. Check /#/guide, installation, profiles, offline reload and recovery using fictional records. Confirm the social card image resolves through the chosen domain. For crawlers requiring absolute URLs, set the final origin for og:image before rebuilding and re-verifying the digests.
4. For rollback open Pages → project → Deployments. Choose the last known good compatible production deployment and Rollback to this deployment. Alternatively re-upload that exact retained static ZIP. Confirm its sw.js matches that build. In Settings check for updates, close all tabs, then reopen online. Never clear IndexedDB to roll back. If data has moved beyond the older schema, use a compatible forward fix and preserve the current profile and a complete export.

## Final results and verdict

- TypeScript, ESLint, Vitest (182 of 182 across 40 files), the production build and eight worker contracts passed. npm audit reported zero known dependency vulnerabilities. This result has limited scope and gives no guarantee against unknown defects.
- Chromium ran 228 cases. The initial run passed 223 with two expected skips for desktop-only layout coverage. Three new regional tests expected the Kolkata spelling while Chromium used the historical Calcutta alias. The test accepts both equivalent identifiers. All six public cases passed in a focused rerun. The combined unique total is 226 browser passes plus 182 unit/database passes, preserving 390 previous cases and adding 18. The rerun did not repeat the other test files.
- Regression coverage includes tasks, recurrence, linked records, money, sample mode, ZIP restore and corrupt inputs, device-local draft recovery, offline editing, reminders, timers, Vision board groups, transforms, undo and PNG export. Check verification.txt for individual browser cases.
- The Windows package uses an x64 Node runtime. The same server script and static bytes were exercised with Linux Node. Occupied port messaging, ten file digests, an offline photo note, reload, complete ZIP export, reset and image restoration passed. Native .cmd startup, SmartScreen and the Windows default browser remain unverified.
- Linux WebKit 27.2 and Firefox 162.0 passed event and note persistence and navigation smoke tests. Firefox needed a run outside the sandbox to access its temporary profile. Neither engine received the full Chromium suite.
- Chromium opened 24 routes at 1440, 1093, 768 and 390 CSS pixels with zero document-width overflow, uncaught page errors or external HTTP requests observed in that sweep. Automated axe checks of Today, Tasks, Calendar, Money, Notebook, Rules, Settings and Guide found no violations of the selected rules in 16 desktop light and tablet dark scans. This does not certify accessibility. The public cases also exercised guide accessibility at phone width.
- Synthetic production run with 100 projects, 1,000 tasks, 1,000 events and 50 habits with 365 daily entries each. Restore through commit took 2,263 ms, Home reload 1,552 ms, task rendering 143 ms, search 48 ms, saving one edit 203 ms and advancing the agenda 1,050 ms. These single Linux measurements depend on load. Test agenda latency and startup on lower-end devices before promising performance targets.

**Verdict** — Suitable for owner acceptance and private installation trials. Keep public launch on hold for native device validation, first-time user and assistive technology review, and final hosting checks. No deployment or remote branch update occurred.

## Changed files

~~~
M	ARCHITECTURE.md
M	CHANGELOG.md
M	DATABASE.md
M	DEVELOPMENT_STATE.md
M	README.md
M	ROADMAP.md
M	SECURITY.md
M	docs/deployment/laptop-release.md
A	docs/release/1093-money.png
A	docs/release/1093-tasks.png
A	docs/release/1440-focus.png
A	docs/release/1440-guide.png
A	docs/release/1440-today.png
A	docs/release/390-focus.png
A	docs/release/390-guide.png
A	docs/release/390-notebook.png
A	docs/release/390-today.png
A	docs/release/768-focus.png
A	docs/release/768-settings.png
A	docs/release/GUIDE.md
A	docs/release/REPORT.md
A	docs/release/verification.txt
M	index.html
M	package-lock.json
M	package.json
A	public/_headers
A	scripts/Start-LifeOS.cmd
M	scripts/build-offline.mjs
M	scripts/offline-worker-check.mjs
A	scripts/server.mjs
M	scripts/sw-template.txt
M	src/app/App.tsx
A	src/features/Guide.tsx
A	src/features/living/EmergencyImport.tsx
M	src/features/living/Notebook.tsx
M	src/features/money/Money.tsx
M	src/features/productivity/Focus.tsx
M	src/features/productivity/FocusWorkspace.tsx
R098	src/features/productivity/AmbientSound.tsx	src/features/productivity/useAmbientSound.tsx
M	src/features/settings/DataTools.tsx
M	src/styles/base.css
M	src/styles/planner.css
M	src/styles/productivity.css
M	src/styles/release.css
A	tests/e2e/public.spec.ts
A	tests/e2e/release.spec.ts
~~~
