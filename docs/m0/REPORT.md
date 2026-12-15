# M0 verification · 14 December 2026

## Scope

M0 passes its local gates. The input was a 16-file specification pack with no application history, source or reference video. The working copy was initialized as a new Git repository. No changes were committed, pushed or publicly deployed.

The dashboard uses the composition and approximate palette from DESIGN_SYSTEM.md and the observations in RESEARCH.md. The stone landscape, logo and empty-state drawings are original SVGs. No video comparison was possible. Visual and behavioral parity with another planner is unverified.

| Area | Implementation |
| --- | --- |
| Application | Vite, React and strict TypeScript. Hash routes for Home and Upcoming with recovery for invalid paths and dates. Static files use relative paths. |
| Dashboard | Local greeting, date strip, date jump, Today, previous and next week, independent disclosures for Schedule, Tasks and Care, and linked Upcoming summary. |
| Sample | Opt-in, fictional and read-only. Home and Upcoming project the same in-memory lookup. Only task and care entries count toward progress. An empty denominator displays “No items yet”. |
| Privacy | No account, API, analytics, cloud storage, remote font or remote image. Production CSP disallows script connections and restricts images to bundled data and same-origin assets. Vite development requires HMR and omits that production policy. |
| Verification | ESLint, TypeScript, Vitest, Testing Library, Playwright, axe and a read-only GitHub Actions workflow that pins Node via .nvmrc, uses npm ci and retains browser evidence. |

## Local checks

The final run used Linux, Node 24.22.3, npm 11.19.1 and installed Chromium 156.0.8078.79 via Playwright 1.66.0. A clean installation preceded the full check. The last spacing and title changes were followed by another full check. See [final terminal output](check.log.txt).

| Command | Result |
| --- | --- |
| `npm ci --no-fund` | Passed, 234 installed packages |
| `npm ls --all` | Passed |
| `npm audit` | 0 known vulnerabilities reported |
| `npm run lint` | Passed with zero warnings |
| `npm run typecheck` | Passed |
| `npm test` | 21 passed, 0 failed, 0 skipped across three files |
| `npm run build` | Passed, static assets and license notices in dist |
| `npm run test:e2e` | 15 passed, 0 failed, 0 skipped. Five journeys on each of three Chromium profiles |
| `TZ=America/New_York npm run check` | All five application gates passed in sequence |

The browser suite captured zero application console errors, uncaught exceptions or third-party requests. The runner emitted a terminal warning about conflicting color environment variables. No failures remain in these gates. GitHub Actions is configured but was not executed remotely.

- Tests cover empty, populated and invalid views, disabled motion, keyboard focus and dismissal, date and week changes, leap day, browser history, cross-route data, DST, reload and navigation after forcing the network offline.
- Axe found no violations in the selected WCAG A/AA rules on empty and sample Home, Upcoming, the privacy and date dialogs and the mobile navigation dialog. Automated checks do not establish WCAG conformance. Real assistive technology and other engines remain untested.
- On reload, the opt-in sample cleared, with no local/session storage entries, cookies, IndexedDB databases or Cache Storage entries. The host still receives ordinary requests for static files and the browser may retain route fragments locally.
- Additional layout checks used 23 widths between 320 and 1440 pixels in en-US, de-DE, fr-FR, hi-IN and es-ES with an afternoon greeting. No horizontal page or checked label overflow was detected. This check covered only layout.

## Captures

Screens use a synthetic clock set to 09:15 in New York on Monday, 14 December 2026. Home images use the exact viewport. Sample and Upcoming images include the scrollable area.

| Viewport | Home | Sample | Upcoming |
| --- | --- | --- | --- |
| 1440 × 900 | [Desktop](home-desktop.png) | [Desktop](sample-desktop.png) | [Desktop](upcoming-desktop.png) |
| 768 × 1024 | [Tablet](home-tablet.png) | [Tablet](sample-tablet.png) | [Tablet](upcoming-tablet.png) |
| 390 × 844 | [Mobile](home-mobile.png) and [full page](home-mobile-full.png) | [Mobile](sample-mobile.png) | [Mobile](upcoming-mobile.png) |

## Problems found and fixed

- The first browser run with an active preview encountered a Vite command lock. The tests now use an isolated server with an explicit port and refuse a listener already on that port. The test preview skips Vite’s project-wide duplicate-process check to tolerate stale process entries.
- The first complete browser run recorded 3 passes and 12 failures across the three profiles. The date tiles now expose their visible labels as names with full dates as descriptions. Dialog cleanup runs before unmount to restore focus. The favicon and SVGs are embedded so hash navigation no longer retries the icon while offline.
- Screenshot review caught a hard illustration edge, a misplaced mobile link and crowded intermediate widths. The responsive artwork uses edge masks and adjusted positioning. The mobile link has an explicit grid cell.

## Decisions and limits

- The week runs Monday through Sunday. Locale and timezone follow the browser. Dates use local calendar keys in the fragment. Text is in English. Week start and settings are deferred to M1.
- React state is sufficient for the two dialogs, sample switch and card disclosures. No global store, database or record validator is loaded at this stage. The date parser validates the URL boundary. Dexie, migration tests and validated record writes belong to M1.
- The selected date is supported in the shell for navigation and fixture rendering. No task creation, completion or persistence is claimed. Upcoming is a linked seven-day overview, separate from the future calendar module.
- The loaded production shell works offline. A service worker, installation and hosted cold-start offline testing belong to M5. The optional HTML copy in the handoff contains the assets and license notices. Chromium ran it from a local test fixture with networking disabled, including a reload. This environment blocks direct file URLs, so opening it by double-click was not verified.
- The next milestone is M1. Define migration and repository tests first, then implement settings and the create, schedule, complete and reload task journey with derived progress.
