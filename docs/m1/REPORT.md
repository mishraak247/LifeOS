# LifeOS M1 verification · 14 December 2026

## Audit and design

The baseline was the complete M0 application. Its pre-edit check passed all 21 component/unit tests and 15 browser runs. The local checkpoint is `4354ae5b6227215c3a78e035c21067c60cbdf022`. The release ZIP contains the final revision in COMMIT.txt. No remote push or public deployment was performed.

The initial audit covered the repository instructions, product, research, implementation, architecture, testing, privacy and milestone specifications and actual source. Home and Upcoming already shared a date lookup and used a consistent local calendar. The sample-only model lacked durable IDs, checklist ownership and independent daily records. Disclosure state was transient, Monday and light colors were hard-coded, and card button styling leaked into nested controls. M1 retains the existing components, calendar helpers and user journeys, narrows the button rules and adds a validated repository, shared task projections and user preferences.

I reviewed frames at approximately 1 and 5 seconds from each of four supplied recordings and the accessible public Pebble landing page. The filmed desktops show a slim horizontal navigation row, compact pills, warm neutral backgrounds, a prominent greeting and progress stack, seven tightly spaced day tiles, fine card outlines, concise list rows and smaller supporting labels. The task view uses a strong selected filter and restrained colors. A separate clip shows a dense calendar grid. Mobile behavior, exact spacing, empty-state copy, animation timing and pointer feedback could not be established reliably from these recordings. The landing page did not expose a private dashboard.

LifeOS retains its original local drawings and font, animates four stone groups as progress changes, and combines exact progress text with a selected date, daily focus, schedule timeline and checklist controls. The small-screen design uses a menu, compact add action and stacked panels. Subtle hover feedback and motion preferences are original decisions. No reference assets, recordings or third-party planner code are included. Calendar and other future modules remain outside this release.

## Implementation

- A shared task definition supplies the dashboard, Tasks and Upcoming. Daily status and completed subtask IDs are independent. Computed dates, unique log keys and nonoverlapping split segments prevent duplicates. See [database contracts](../../DATABASE.md).
- Writes publish an optimistic state, validate, check the stored revision and commit changed keys atomically. A failed write rolls back the visible state. Startup offers retry without clearing records. A sample has no access to real task operations.
- JSON export stays on the device. Import validates before showing counts, requests a safety copy and replaces the planner in a single transaction after confirmation. Reset has a separate confirmation.
- The production policy disables application connections and restricts scripts, styles, images and fonts to bundled resources. A static host receives normal resource requests. Planner records are never included in those requests.

## Verification

Local environment used Node 24.22.3, npm 11.19.1, Debian Linux, system Chromium 156.0.8078.79 and Playwright 1.66.0. The existing M0 test files were retained. [Full check output](check.log.txt) and [license report](../../THIRD_PARTY_NOTICES.md) accompany this report.

| Command | Result |
| --- | --- |
| npm ci --no-fund | 237 packages installed |
| npm ls --all | Valid dependency tree |
| npm audit | Zero reported vulnerabilities on the installed lock |
| npm run lint | Zero warnings or errors |
| npm run typecheck | Strict TypeScript passed |
| npm test | 37 passed across 5 files |
| npm run build | Static build and distribution notices generated |
| npm run test:e2e | 30 passed across 3 projects, 0 failures and no skips |
| TZ=America/New_York npm run check | All five gates passed together |

The selected WCAG A and AA axe checks reported no violations in scanned states. The checked journeys reported no external application requests, console errors or uncaught exceptions.

Tests cover migration and reopen, duplicate and orphan rejection, same-day toggling, earlier history across edits and deletion, a failed restore transaction, stale tabs, leap days, month ends, weekly boundaries across DST, checklist independence, care progress and empty dates. Dates were tested under America/New_York in the combined run.

The browser journeys exercise creation, editing, offline changes, sample isolation, next-day recurrence, reload, keyboard shortcuts, filtering, manual keyboard ordering, desktop drag and drop, deletion, undo, preferences, malformed JSON, cancellation, reset, backup restoration and blocked startup recovery. A separate fixture closes an entire Chromium process and reopens the same temporary profile. That fixture uses a standard Chromium profile in each project. The viewport-specific journeys use simulated mobile, tablet and desktop sizes.

During development the original collapse test exposed a delayed disclosure. Optimistic updates fixed it. Two Playwright selectors were ambiguous and were scoped to the correct controls. Axe flagged task button names that omitted visible metadata. The controls now derive their names from visible content with an edit cue. Visual inspection prompted a higher-contrast logo in dark mode and separate timeline and priority treatments to reduce repeated checklist controls.

## Visual evidence

| Viewport | Populated Home | Tasks | Settings | Dark Home | Editor |
| --- | --- | --- | --- | --- | --- |
| Desktop 1440 × 900 | [Home](dashboard-desktop.png) | [Tasks](tasks-desktop.png) | [Settings](settings-desktop.png) | [Dark](dark-desktop.png) | [Editor](editor-desktop.png) |
| Tablet 768 × 1024 | [Home](dashboard-tablet.png) | [Tasks](tasks-tablet.png) | [Settings](settings-tablet.png) | [Dark](dark-tablet.png) | [Editor](editor-tablet.png) |
| Mobile 390 × 844 | [Home](dashboard-mobile.png) | [Tasks](tasks-mobile.png) | [Settings](settings-mobile.png) | [Dark](dark-mobile.png) | [Editor](editor-mobile.png) |

Screenshots use fictional tasks and a fixed morning clock. Full-page captures include content below the viewport. I inspected the populated layouts for hierarchy, spacing, overlaps and clipping. No blocking layout issues remained in the reviewed views. A further empty-dashboard sweep across 23 widths from 320 to 1440 pixels in en-US, de-DE, fr-FR, hi-IN and es-ES found no page or checked label overflow. The month can wrap onto a second line at narrow widths. These are layout tests, not translated user interfaces.

## Known limitations

- Local storage is browser-profile and origin specific, unencrypted and subject to quota and eviction. There is no sync. Concurrent edits require reload. A safety download can be blocked by the browser. Export and verify a copy before replacing valuable data.
- A loaded planner works offline. A hosted cold start needs a reachable static host. The packaged local server can run disconnected. Service worker installation is deferred to M5.
- M1 supports task schedules and Care categories. Dedicated calendar events, full routine management and advanced recurrence exceptions are outside this milestone. Scheduled times are local wall times. Undo is limited to the last deletion before a subsequent change, dismissal or reload.
- Each mutation validates and compares a full in-memory snapshot. Large planners near the file limits may be slow. No large-volume performance claims are made. Vite reports a 505 kB minified JavaScript bundle, about 159 kB compressed. All views load together to keep navigation available after disconnection. The test runner also reports a color-environment warning.
- Chromium automation and selected axe rules do not establish accessibility conformance. Physical mobile devices, assistive technology, other engines and remote CI were not verified.
