# Changelog

## Unreleased: additive planner parity

- Added a keyboard-accessible floating panel for the existing offline planning assistant. The full page and its draft confirmation remain available. No external AI or account is required.
- Improved notebook and reminder discovery on Today, added deterministic date and time previews to Quick Add, and refined tablet/desktop visual hierarchy without removing routes.
- Added on-device navigation preferences. Planner records and backup formats are unchanged.
- Expanded original Vision Board tape, pin and text preset choices without changing existing objects; optional display frame colors stay in this browser.
- See docs/qa/ADDITIVE-PARITY.md for the four-stage scope and verification boundary.

## 1.0.0 release candidate

- Added emergency JSON recovery into a separate note, including image remapping and confirmed missing-image placeholders.
- Kept the audio session and volume when entering and leaving the ring workspace. Added elapsed tick markings and today’s completed focus total.
- Aligned Tasks with the main page grid, fixed repeating desktop backgrounds, improved keyboard focus and Money chart semantics, and shortened empty panels.
- Changed offline shell downloads to the directory URL so canonical index redirects can be avoided. Added Pages headers, Windows loopback server and start command.
- Clarified destructive data actions and disabled competing reset and replacement actions during import. See docs/release/REPORT.md for checks.

## Unreleased: Windows-first release integration

- Added an easier-to-find Rules route, original movable clips and botanical Vision Board decorations, and group scale/rotation with undo/redo.
- Refined laptop Settings colors and cards. Data export and restore are separate panels; there are no account or billing features.
- Added durable Pomodoro presets and stopwatch, optional choice-based trackers, recorded supplement refill history, and weekly fitness activity.
- Added occurrence-level Calendar recovery, and 30-day Trash for Money records, goals, workout sessions, meals, recipes, and products. Restore never overwrites a conflicting live record.
- Fixed creating a note before its new folder selection was committed. Full portable backups now use envelope v16 and retain supported unexpired Trash.


## Unreleased: laptop interface and safe editing

- Added laptop-focused panel and header styling, keyboard-reorderable Today widgets, and inline quick expenses.
- Prioritized the Vision Board canvas with a light-gray frame, fit-to-viewport zoom, and a collapsible layer and style inspector. Groups survive reload and restore.
- Added Notebook recovery **Save as New**. Focus workspace motion respects both system and in-app reduced-motion preferences.
- Added a static deployment runbook. Full backups with these dashboard preferences use JSON v14.

## Unreleased: scheduling and boards in Trash; Focus workspace

- Added reversible deletion for reminders, complete events and complete Vision Boards. Single Calendar occurrence exclusions still cannot be restored from Trash.
- Added a ring Focus workspace, linked daily tasks, and a session timeline sharing the existing timer and separate flip clock.

## Unreleased: linked Trash and multi-dish meals

- Added 30-day project, Notebook note, and Notebook folder Trash with conflict checks and reference-aware image retention.
- A meal slot can hold multiple dishes, each editable, movable and removable. Copying a slot keeps all its dishes.

## Unreleased: task and grocery Trash

- Tasks (including saved completion history), grocery lists and grocery items stay recoverable for 30 days. Restore honors linked records and cannot overwrite newer records. Full JSON v10/ZIP carries unexpired typed Trash; older backups remain readable.

## Unreleased: Notebook Trash draft safety

- New text and image recovery copies both honor the note's Trash lifecycle. Moving a note to Trash and restoring it does not let an already-open editor stage a new recovery copy. Previously staged and legacy drafts remain available for explicit review.

## Unreleased

### M6-Focus — source checkpoint

- Added flip-clock face and distraction-free viewport mode, optional screen wake lock and time-filtered focus reports. Existing persistent timer engine unchanged. See docs/m6-focus/REPORT.md for verification limits.

### M4.2 · 2026-12-15 (source checkpoint)

- Added Vision board editor, persistent board/layer records, local photo assets, editable text/stickers/notes/tape/pins, transforms, layer ordering, undo/redo, zoom/pan, backgrounds and PNG export.
- Added Dexie v6 and JSON backup v5, preserving earlier backup readers and Money records. Included boards in selective import, CSV/ZIP backup and search.
- Nine standalone checks passed; full application verification pending. See [M4.2 report](docs/m4.2/REPORT.md).

### M3 · 2026-12-14

- Added dated shopping lists with undo, purchase counts and inventory confirmation. Connected individual routine steps and grocery items to products.
- Added weekly meal planning, conflict-aware copying, recipe scaling, compatible ingredient aggregation and cross-module search.
- Added a local Tiptap notebook with nested folders, eight templates, formatting, links, images, autosave, trash and recovery.
- Migrated to Dexie 4 and backup 3. Preserved v1 and v2 imports and verified a real M2 upgrade with photos across browser restarts.
- Refined Kanban, habit calendars, dashboard density and grouped navigation. Fixed early image URL release and repeated quick-add effects.
- Passed lint, typecheck, build, 52 unit/component and 57 Chromium cases, plus engine smoke tests. [Verification and limitations](docs/m3/REPORT.md) and [performance](docs/m3/PERFORMANCE.md) include the larger bundle and slower agenda transition. M4 remains pending.

### M2 · 2026-12-14

- Added grouped navigation, local search, quick creation, Today category totals, Calendar and shared task projections across project views.
- Added weekday routines, habit history, daily trackers, local reminders and product inventory with photos.
- Migrated IndexedDB to v3 and backups to v2. Kept support for M1 imports and added explicit backup acknowledgement before replacement or reset.
- Documented six reference screens and revised the roadmap. M3 work remains pending.
- Passed 45 unit/component tests and 45 Chromium runs. See [verification and limitations](docs/m2/REPORT.md) and [benchmarks](docs/m2/PERFORMANCE.md).

### M1 · 2026-12-14

- Added versioned local storage with tested migration, transaction rollback, revision checks, daily completion history and retry on startup failure.
- Implemented tasks, recurring definitions, checklists, scheduling, priority and category views, tags, search, ordering, shortcuts and deletion undo.
- Connected Home and Upcoming to real records. Added progress animation, personalized dates and times, themes, accents, widget controls and persistent disclosures.
- Added JSON export, validated replacement with a safety download request, and confirmed reset. Kept the sample separate from personal records.
- Verified a clean install, lint, strict TypeScript, 37 unit/component tests, production build and 30 browser runs. npm audit reported zero known vulnerabilities. See [M1 evidence and limitations](docs/m1/REPORT.md).

### M0 · 2026-12-14

- Implemented the first runnable LifeOS shell with responsive Home and Upcoming views, a local date strip, working navigation, collapsible daily cards, optional fictional examples and original illustrations.
- Added strict TypeScript, locked dependencies, production content policy, local font assets, license notices, CI and reproducible quality checks.
- Corrected date labels for voice input, dialog focus restoration, mobile layout and offline favicon requests after browser inspection.
- Verified a clean install, lint, typecheck, production build, 21 unit/component and 15 Chromium browser tests. No failures or skips. npm audit reported zero known vulnerabilities.
- Recorded [commands, screenshots and limitations](docs/m0/REPORT.md). M1 persistence and M5 service worker support remain outstanding.

### Starter pack

- Created engineering specifications and milestone plan.

## M3.1-R integration checkpoint (unverified)
- Integrated settings and export improvements into original M3; preserved prior modules and database identity. See DEVELOPMENT_STATE.md for exact scope, unfinished features and verification limitations. Historical M3 test reports do not establish this checkpoint's readiness.

## M3.1-R2 (development checkpoint; not a verified release)
- Add in-app portable ZIP integrity checks and restoration, selective conservative merge preview, and notebook save retry.
- Preserve original M3 modules, database identity, backup format and regression tests.
- Full build and browser verification pending; see DEVELOPMENT_STATE.md.

## M4.1 — Money (unverified source checkpoint)
- Added local-first money module with exact minor units, income, expenses, bills, budgets and household labels.
- Added Dexie v5 financial tables, JSON backup v4 and compatible legacy restore, selective imports and CSV exports.
- Added focused tests; standalone domain assertions passed; full checks blocked. See docs/m4.1/REPORT.md.

### M5.1 source checkpoint (unverified)
- Added Goals with milestones and optional task/habit links; goal deadlines on Home and Calendar.
- Added daily/weekly Work plan and safe one-time unfinished task rollover, preserving existing canonical tasks.
- Added database v7, backup v6 and goal exports/import/search. No new dependencies; full build and tests pending.

## M5.2 (source checkpoint, not released)
- Fitness workout plans and session history, personal supplement schedule and stock, numeric trackers and weekly habit matrix.
- Extended database to v8 and backup to v7, preserving legacy import readers. Health dashboard, search, reminder and shopping-list integration.
- Standalone domain checks and syntax transpilation passed; full regression and production verification pending.

## M5.3 source checkpoint (unverified release)
- Added Focus Timer, Rules, one-off reminders with snooze, and notebook drawing/day notes. Extended Dexie schema to 9 and backup envelope to 8. Added regression test definitions and standalone domain checks. Full build and browser verification pending. See docs/m5.3/REPORT.md.

### M6 · 2026-12-15 (source checkpoint)
- Opt-in offline application cache, install manifest/icons, versioned verified release assets and safe cache lifecycle.
- Improved mobile/tablet header, search ranking and pagination, bounded day projection memoization.
- Preserve transparent images as PNG; JSON backup v9 and ZIP/Markdown extensions, with legacy readers. No DB table version change.
- Standalone checks passed; full build and browser verification pending. See docs/m6/REPORT.md.

## M7 source checkpoint
- Local planning assistant, goal and focus reviews, and explicit task draft approval. No external API or dependency. Full build verification pending.

## M8 source checkpoint (unreleased)
- Focus: task-linked sessions and reporting, local ambient audio, optional visible-page automatic cycles and browser fullscreen fallback.
- Notebook: bounded best-effort recovery drafts, explicit conflict-safe recovery UI and cleanup on reset/permanent note deletion.
- Vision: transient multi-selection and batch movement, duplication and deletion.
- Added consolidated final verification/finish instructions. Full production verification remains pending.

## Release candidate: Notebook recovery checkpoint

- Correct the partial-export browser fixture by placing the caret beyond the first image rather than replacing the selected node.
- Stage Notebook documents and pending images in a local IndexedDB transaction, with per-editor recovery copies, explicit failure warnings, and revision-safe recovery.
- Share deletion/reset transactions with staging cleanup; keep temporary recovery records out of canonical exports.
