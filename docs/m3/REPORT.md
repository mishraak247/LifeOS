# LifeOS M3 verification · 14 December 2026

## Scope and reproducibility

Continued from the verified M2 commit bf6a1b429a2b6a6c104f5d867b538a360bd3069b. Preserved it locally as checkpoint-m2-verified. The [baseline check](baseline.log.txt) passed all 45 unit/component and 45 Chromium cases. The final commit identifier is in COMMIT.txt at the root of the distribution archive. No public deployment, remote push, registration, telemetry or M4 features were introduced.

Tests used synthetic records and disposable browser profiles on Linux, Node 24.22.3 and npm 11.19.1. See the [README](../../README.md) for setup, [database contract](../../DATABASE.md) for migration and removal rules, [performance report](PERFORMANCE.md) for measured workloads and [third-party notices](../../THIRD_PARTY_NOTICES.md) for dependency decisions. The [installed tree](tree.log.txt) resolved with npm ls --all. [npm audit](audit.log.txt) reported zero known vulnerabilities. This does not rule out undiscovered defects.

A clean install from the local npm cache with `npm ci --offline --no-audit --no-fund` in a separate directory resolved the dependency tree. A [second production build](clean.log.txt) matched the original dist directory byte for byte. No account or API key was used.

The [complete default check](full-suite.log.txt) passed lint, typecheck, build, 52 unit/component tests and all 57 Chromium runs. One mobile quick-add journey was slow. The task-opening effect depended on a newly parsed date object each render, allowing repeated calls while the router replaced the URL. It now depends on a stable calendar key. The journey also verifies the final URL, enters a title, saves and checks the visible task. The [release rerun](check.log.txt) uses the same checks with two browser workers and tracing disabled. See also the [clean dependency rebuild](rebuild.log.txt).

The release rerun passed all 109 tests with no skips. The expanded mobile quick-add and history journey finished in 2.2s. The full interaction test includes routine creation, a weekday edit, navigation and reload. Its observed duration is not a microbenchmark.

## Coverage

- Run `npm run check` to execute ESLint, strict TypeScript, Vitest, the production build and Playwright. Existing tests include migration rollback, invalid backups, stale revisions, atomic writes, recurring tasks, projects, dated routines, offline editing, accessible navigation, settings, reset, restart and sample isolation.
- Added seven unit cases covering v3 upgrades, v2 imports, duplicate products and invalid links, ingredient reconciliation and servings, selected-day copies, unsafe documents and URLs, folder cycles, missing assets and failed shopping transactions.
- Added four browser journeys at three viewport sizes. They cover shopping and inventory with explicit purchase confirmation, item deletion and undo, archival, receipt counts, recipe photography and scaling, shopping transfers, offline meal planning, occupied-slot cancellation, desktop dragging and date edits, folder creation, templates, formatting shortcuts, search, recovery, photo import/export, checklist state, table cells and plain-text paste.
- Run `node scripts/editor-smoke.mjs` against the local build to exercise all eight original templates, italic, underline, strike, link formatting, undo, redo, reload and duplication. [Editor results](editor.log.txt).
- The Chromium matrix uses desktop 1440 × 900, tablet 768 × 1024 and phone 390 × 844. Automated accessibility checks use axe WCAG 2.0 and 2.1 A/AA and 2.2 AA tags in the added journeys. Captures are full-page. Reviewed the hierarchy, overflow and tap layouts of desktop Work, Habits, Notebook and Groceries, tablet Groceries and dark Notebook, tablet Meals, and mobile Groceries, Notebook and Work. The local landscape fixture is original artwork. Screenshots use fictional content.
- With the production server on port 3000 and Playwright engines installed, run `node scripts/browser-smoke.mjs`. [Firefox and WebKit](engines.log.txt) opened the calendar, created and reloaded an event, visited Work, Care, Products, Tasks and all M3 routes, and persisted a note. These are targeted smoke tests. The Firefox tab initially crashed in the restricted runner. [Original output](first-engines.log.txt) is retained. Retried using isolated profiles outside that sandbox.
- Run `node scripts/upgrade-smoke.mjs /path/to/LifeOS-M2/dist` from the source root. The [real-build upgrade](upgrade.log.txt) creates a product and exports a v2 backup with the archived M2 app. It reopens the same profile and origin under M3, decodes the migrated JPEG, restores the actual M2 file, adds a note and checks both records after another Chromium restart.
- During development an immutable repository result broke a legacy test that edits the loaded copy. Restored the writable public load result and kept immutable snapshots on the application path. Corrected test selectors for the post-save purchase flag and recipe chooser. Adjusted the mobile list header to keep its actions together.
- The [first full M3 run](first-run.log.txt) reported a mobile image load error on rapid navigation. Trace inspection showed the browser was still reading a temporary Blob URL when the editor released it. The shared image helper now lets the pending read finish before cleanup and bounds the wait. Run `node scripts/navigation-smoke.mjs` to repeat the [mobile navigation check](navigation.log.txt).

## Limitations and decisions

- Browser storage and exports are unencrypted. Local data belongs to one profile and origin. Export before moving hosts or clearing data. A hosted cold start needs the static server. Once loaded, switching routes works without connectivity. The packaged build can be served on localhost without internet. No service worker or background notifications were added.
- Shopping quantities support decimals. Inventory uses whole units. A confirmed stock update is applied once per item. Unchecking, deleting or renaming a purchased row leaves the inventory as recorded. Make corrections in Products. Grocery and meal names are retained snapshots. Re-sending an ingredient skips it, including after a serving adjustment. Edit that list manually to change the quantity. Price is a user-entered decimal estimate. No unit conversion or dietary calculations are offered.
- Use separate names for multiple meals on one day. Copying selected days preserves the spacing between dates. A conflicting copy asks once for the affected slots. Meal drag works on desktop. The date and slot form is the mobile and keyboard alternative. Custom slots come from existing entries. Built-in templates create editable notes and have no template management screen.
- Note body saves are delayed by 280 ms and flushed on blur. Wait for Saved before closing the tab. Forced termination may lose uncommitted edits. Undo/redo is per editor session. Plain text is the only paste format. Use the toolbar for formatting and local images. Web links require an explicit visit. Permanent deletion and reset are irreversible. Global search returns up to 40 results and some links open the enclosing date or list.
- Oversized images can use memory before their decoded dimensions are checked. JPEG conversion removes transparency. Images remain local. Absence of a shared reference removes the asset on write. Storage usage shows image bytes, excluding database overhead. The 100 MiB backup ceiling includes encoded photos. Opening a large planner reads all stores.
- The eager JavaScript bundle exceeds Vite’s warning threshold. Node also emitted a terminal color setting warning. Automated scans cannot establish full accessibility conformance. No physical devices, manual screen-reader certification, remote CI, independent audit or pixel-parity tests were performed.

## Rendered screens

| View | Desktop | Tablet | Mobile |
| --- | --- | --- | --- |
| Groceries | [desktop](groceries-desktop.png) | [tablet](groceries-tablet.png) | [mobile](groceries-mobile.png) |
| Meals | [desktop](meals-desktop.png) | [tablet](meals-tablet.png) | [mobile](meals-mobile.png) |
| Recipes | [desktop](recipes-desktop.png) | [tablet](recipes-tablet.png) | [mobile](recipes-mobile.png) |
| Notebook | [desktop](notebook-desktop.png) | [tablet](notebook-tablet.png) | [mobile](notebook-mobile.png) |
| Notebook-Dark | [desktop](notebook-dark-desktop.png) | [tablet](notebook-dark-tablet.png) | [mobile](notebook-dark-mobile.png) |
| Today | [desktop](today-desktop.png) | [tablet](today-tablet.png) | [mobile](today-mobile.png) |
| Calendar | [desktop](calendar-desktop.png) | [tablet](calendar-tablet.png) | [mobile](calendar-mobile.png) |
| Work | [desktop](work-desktop.png) | [tablet](work-tablet.png) | [mobile](work-mobile.png) |
| Care | [desktop](care-desktop.png) | [tablet](care-tablet.png) | [mobile](care-mobile.png) |
| Habits | [desktop](habits-desktop.png) | [tablet](habits-tablet.png) | [mobile](habits-mobile.png) |
| Products | [desktop](products-desktop.png) | [tablet](products-tablet.png) | [mobile](products-mobile.png) |
| Trackers | [desktop](trackers-desktop.png) | [tablet](trackers-tablet.png) | [mobile](trackers-mobile.png) |
| Night | [desktop](night-desktop.png) | [tablet](night-tablet.png) | [mobile](night-mobile.png) |
| Tasks | [desktop](tasks-desktop.png) | [tablet](tasks-tablet.png) | [mobile](tasks-mobile.png) |
| Editor | [desktop](editor-desktop.png) | [tablet](editor-tablet.png) | [mobile](editor-mobile.png) |
| Settings | [desktop](settings-desktop.png) | [tablet](settings-tablet.png) | [mobile](settings-mobile.png) |
| Dark | [desktop](dark-desktop.png) | [tablet](dark-tablet.png) | [mobile](dark-mobile.png) |
| Upcoming | [desktop](upcoming-desktop.png) | [tablet](upcoming-tablet.png) | [mobile](upcoming-mobile.png) |
| Home-Full | [desktop](home-full-desktop.png) | [tablet](home-full-tablet.png) | [mobile](home-full-mobile.png) |
