# M2 verification · 14 December 2026

The local checkpoint branch checkpoint-m1-verified points to 8aec95718ff3142bf94cdf90ab53875876095e98. Its [pre-edit check](baseline.log.txt) passed lint, TypeScript, 37 component and unit tests, build and 30 Chromium tests. The release archive records the final revision in COMMIT.txt. No public deployment or remote push was made.

## Results

The final [npm run check](check.log.txt) passed lint, strict type checking, 45 unit and component tests, production build and 45 Chromium runs. No tests were skipped. Vite flagged the JavaScript bundle size. Node reported a terminal color setting conflict. Both warnings were nonfatal. The dependency tree resolved and npm audit reported zero known vulnerabilities.

## Coverage and methodology

- Ran on Linux with Node 24.22.3 and npm 11.19.1. The lockfile retained all package versions. See [dependency decisions](../../THIRD_PARTY_NOTICES.md), [audit](audit.log.txt), [database contracts](../../DATABASE.md) and [performance results](PERFORMANCE.md).
- Retained all 67 previous test cases. Updated interaction steps for Today naming, expandable details and the new backup acknowledgement. Reset and restore tests assert that confirmation is disabled until acknowledged.
- Added unit tests for Dexie v2 upgrades and failed migration rollback, v1 backup import, invalid links, full v2 backup and reset, archived projects, independent dated completion, DST, a detached recurring event, streak boundaries, pauses and checklist history. The previous stale-tab and failed write tests run against v3.
- Added Chromium interactions for grouped links, quick creation, local search, editing, deleting, month navigation, desktop dragging and accessible date moves. Project tests cover a custom column, completion reflected on Today, reopening in Calendar, archival and deletion without removing the task. Health tests cover product selection, offline routine checks, tracker and habit totals, theme changes, pause, reload and historical steps after a weekday change. The process restart fixture checks a canonical saved task in a fresh Chromium process.
- The full browser runs use fictional records in isolated profiles. The viewport matrix is 1440 × 900, 768 × 1024 and 390 × 844. Full-page captures extend below the fold. Axe checks selected WCAG A/AA rules. The M2 journeys report console and page errors. Automated checks cannot establish full accessibility conformance.
- Inspected the new layouts at all three sizes. The grouped header becomes a menu, the rail moves above the agenda and board columns wrap on narrow screens. The date selection and counts remain visible. The first accessibility runs flagged the day-number labels, which now include the visible day number. The initial project test expected a return to Overview after filtering archived projects. It now follows the retained List view. The routine checkbox gained a stable accessible name independent of reminder time.
- Firefox initially failed to start a browser tab inside the restricted environment. WebKit needed additional local libraries. An approved retry with isolated profiles passed [both engine smoke runs](engines.log.txt). These check event creation, committed reload and navigation across Work, Care, Products and Tasks. Run `node scripts/browser-smoke.mjs` against the local build on port 3000 with Playwright browsers and their system dependencies available.

## Known limitations

- Hosted cold starts require the static server. Offline editing and navigation work once loaded. Data is unencrypted, local to one profile and origin, and subject to browser eviction. Export regularly. No cloud sync, notification delivery service or sign-in is included.
- Timed blocks use local clock fields. They do not convert between time zones or resolve ambiguous DST clock times to instants. Distinct simultaneous blocks stack in separate rows. A long series that overlaps itself shows its latest active start once per date. Editing a series with excluded dates preserves its repeat rule. Use the Move action for individual dates. The full month is dense on phones. Agenda is the default.
- Global search is a local lookup with up to 40 results. Some links open a section or date containing the record. Reminder times appear in the open app. Tracker entries use daily checks. Numeric tracking, snooze and background alarms are future enhancements. Profile settings include themes. There is no background operating system integration.
- Product associations are at routine level. Daily step history is retained, while template names and notes reflect the latest edit. Purchase flags remain in the library until the shopping module ships. The dashboard consolidates routines, trackers and habits in one Care card with separate progress categories.
- Photos are compressed to JPEG with a 600 pixel maximum side. No cloud copies exist. Performance for image-heavy inventories and near-limit imports has not been established. The benchmark is synthetic.
- Full automated browser coverage is Chromium only. Firefox and WebKit smoke coverage is narrower. Physical devices, screen readers, remote CI and pixel parity were not tested.
- Groceries, meals, finance, the vision board and other roadmap items are specifications only. The six reference screenshots informed [research](../../RESEARCH.md). Their assets are excluded from the build and archive.

## Rendered screens

| View | Desktop | Tablet | Mobile |
| --- | --- | --- | --- |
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
