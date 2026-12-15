# LifeOS 1.0.0 · Local release review

The current checkpoint is on release/v1.0.0 from 11bf1b6. See [release verification](docs/release/REPORT.md) and [installation and migration](docs/release/GUIDE.md). The historical milestones below describe earlier snapshots.

The production build, typecheck, lint, 182 unit/database tests and 226 distinct Chromium cases passed across the run and focused retest. Two desktop-specific cases skip on narrower projects. No database schema change is required.

Before public launch, verify the Windows launcher on x64, native mobile and desktop installation, screen readers and novice workflows. Confirm owner approval before deploying. Verify HTTPS, headers, preview metadata, offline updates and rollback on the intended host. Keep an independent backup before changing origins.

---

# LifeOS M3.1-R — integration checkpoint (unverified)

## Source of truth
Original `LifeOS-M3.zip`, not the AI Studio standalone project. `BASE_M3_COMMIT.txt` identifies the original M3 checkpoint only. No new Git commit was created. No private reference media, standalone sample database, new dependencies or old production build are included.

## Implemented in source
- Dedicated responsive Settings workspace with sidebar section navigation, original design tokens, existing save flow and local profile avatar using the original compressed Blob store.
- Visual theme choices, local scheduled day/night theme, eight accent choices (four existing plus four new), large text mode and restore defaults. Existing preferences remain available. Optional settings fields require no new IndexedDB table or version change. Legacy JSON import reader still accepts v1/v2/v3. A new backup containing new preference values may not load in older M3 builds.
- CSV table export with formula mitigation, readable Markdown notebook export (lossy formatting; images referenced relative to ZIP), portable stored ZIP export with canonical backup.json, copies of actual images, Markdown and SHA-256 manifest. ZIP restore is manual: extract backup.json, use existing Import JSON. ZIP checksums are not yet validated by the in-app importer.
- Settings-level notebook trash restore and confirmed permanent removal only; no universal trash or automatic expiry.
- Browser storage estimates and persistent storage request. Existing automatic orphan removal remains in place.
- Notebook retains original rich-text editor, autosave and internal navigation flush; added beforeunload warning while a save is pending or failed. Forced termination recovery is not guaranteed or implemented.
- Existing M3 modules, source files, regression test files, package lock, database repository and license preserved. Added focused test definitions in exports.test.ts.

## Verification performed in this environment
- Original archive file comparison: 68 source/test files retained; seven original source files modified (settings, data tools, preference schema, asset references, theme application, notebook warning, CSS import). Original test files unchanged.
- TypeScript 5.8.3 transpile-only syntax checks and standalone CSV/Markdown/ZIP helper assertions. Python zipfile verified the generated sample ZIP CRC and SHA-256 manifest entries. These are not full type checking or application tests.
- Project requires Node >=24.15.0; this environment has v22.16.0. `npm ci --offline --ignore-scripts --engine-strict=false` failed with ENOTCACHED. Registry DNS is unavailable. No full lint, typecheck, Vitest, browser tests, build or dependency audit could be run. Historical M3 reports are not current evidence. Old dist removed to avoid presenting a stale build.

## Remaining gates before M3.1 is accepted
1. Run npm ci using the project's supported Node version, then npm run check. Fix actual failures. Test settings on mobile and desktop, old backups, avatar persistence, all original modules and a complete asset-inclusive ZIP/JSON restoration.
2. Implement safe selective four-step import, merge/duplicate/conflict resolution and dependency validation. Retain existing full replacement safeguards. Add in-app ZIP reader and integrity checks if desired; use a vetted library or robust bounded reader.
3. Implement universal trash with dependency semantics and 30-day retention. Preserve assets and restore conflicts safely. Implement notebook draft recovery and transparency preservation. Validate scheduled theme edge cases and large-text layout. Add targeted tests and document limitations.
4. Do not proceed to Money or Vision Board until these gates are met. No public deployment from this checkpoint.

## M3.1-R2 — import and recovery increment
- Direct restore of LifeOS-generated ZIP32 STORE archives: bounded file size/count, strict local/central metadata matching, allowlisted names, duplicate rejection, CRC32 checks, and SHA-256 manifest validation of every payload. The canonical backup.json is still validated by the original backup parser and image decoder. Arbitrary compressed ZIP files are intentionally unsupported; integrity checks do not authenticate the creator of a backup.
- Selective merge with section counts, validation preview, added/skipped/image counts and commit through the original transactional write path. Identical IDs are skipped; differing IDs with conflicting content, invalid dependencies and stale preview snapshots abort the operation. Settings remain local in merge mode. Full replacement/reset retains acknowledgement and existing JSON test entry points. No automatic conflict resolution or third-party planner import.
- Failed notebook saves retain the pending document while the editor remains mounted and offer retry; forced termination and cross-session draft recovery remain unsolved.
- Added six Vitest test definitions for merge and ZIP. Syntax-only transpilation passed for six changed/new files. Five standalone Node ZIP assertions passed: round trip, corrupted payload, truncation, invalid manifest, duplicate entry. Actual merge/schema tests, full TypeScript checking, lint, UI, build and browser regression tests remain unexecuted due to the Node/dependency limitations previously documented. Original test files remain unchanged.
- Next: universal trash with reference-safe restoration and expiry, draft recovery, transparent image support; then Money and Vision Board. User has chosen to continue development here and reserve Codex for final integrated engineering checks. No release acceptance until the complete regression suite and browser checks run. No stale build included.

## M4.1 — Money source checkpoint
- Added integrated Money UI, manual income/expense, monthly and one-off bills with settlement/undo, monthly budgets, category/member breakdowns, month/week summaries and INR/USD/EUR/GBP currency isolation. No external services or dependencies.
- Database v5 adds three tables, JSON backup v4; v1–v3 compatibility retained. CSV, portable ZIP canonical JSON and selective merge include financial records. No original test definitions removed.
- Standalone domain strict TypeScript compilation and 8 Node assertion groups passed. Added 9 unit/database and 1 browser test definitions; not run. Full build remains blocked by unsupported Node and uncached dependencies. See docs/m4.1/REPORT.md for semantics and limitations.
- User elected to proceed with source checkpoints and reserve Codex for final verification. M3.1 unresolved gates remain open (universal trash, forced-termination drafts, image transparency and full regression checks). Next planned increment is Vision Board; this is not a verified release.

## M4.2 — Vision Board source checkpoint
- Added multiple persistent boards, photo/text/note/sticker/tape/pin layers, drag and corner resize, numerical transform editing, layer ordering, duplication, session undo/redo, backgrounds, zoom/pan and PNG export. Original M4.1 and M0–M3.1 source preserved. Database v6; JSON backup v5 retains v1–v4 reader. CSV, ZIP, selective import, image reference pruning and global search integrated.
- Nine independent geometry/domain checks passed, 71 TS/TSX files transpiled without syntax errors. Seven Vitest and one browser test definitions added (unrun). Full build/regression remains blocked by unsupported Node and ENOTCACHED. See docs/m4.2/REPORT.md. No current production build. Multi-select/grouping and browser-level verification pending. Next source increment: goals and daily Work planner; final consolidated Codex verification required before release.

## M5.1 — Goals and Daily Work source checkpoint
- Added Goals page, milestone progress, supporting task/habit links, lifecycle filters, deadline projections on Home and Calendar, search and backups. Work Daily plan adds day/week, canonical quick-add, carried-over and safe one-off rollover. No external dependencies. Dexie v7, JSON v6, older backups supported. See docs/m5.1/REPORT.md.
- Eight standalone assertions passed; 78 TS/TSX files transpiled without syntax errors; seven Vitest and two Playwright definitions added, not run. No full build or regression verification. Prior acceptance gates remain open; proceed as source checkpoints per user's plan and reserve Codex for final checks. Next: fitness, supplements and advanced trackers.

## M5.2 — Health and fitness source checkpoint
- Added workout plan/session editor, set logs, supplement check-ins/inventory/refill/shopping list/in-app reminders, numeric tracker cards, weekly habit matrix and dashboard health summaries. Preserved original records and UI. Dexie v8 and JSON v7 with prior-format readers, CSV/ZIP/selective import integration. See docs/m5.2/REPORT.md.
- Eight standalone domain assertion groups passed, 87 TS/TSX files syntax-transpiled. Eight unit/database and two browser definitions added (unrun). No full verification or build. Remaining advanced health features and previous acceptance gates documented in report. Next source milestone M5.3; final consolidated Codex verification remains mandatory.

## M5.3 — Creative and productivity source checkpoint
- Added persistent Focus Timer with explicit completed-session recording, one-off reminders with snooze and header bell, personal Rules with reflection dates, and notebook freehand drawing plus day notes. All original modules preserved. Dexie v9, JSON v8, legacy readers and CSV/ZIP/selective merge integration. No new dependencies. See docs/m5.3/REPORT.md.
- Eight standalone domain assertion groups passed; 95 TS/TSX files syntax-transpiled; 106 prior source/test files retained; 26 prior test-related files byte-identical. Nine Vitest and three Playwright definitions added, not executed. No full build or semantic typecheck. All previous acceptance gates still open. Next M6; consolidated final Codex verification required.

## M6 — release hardening source checkpoint
- Opt-in offline shell, deterministic verified precaching, manifest/icons, safe version lifecycle, responsive header, ranked paginated search, date projection memoization, and alpha-preserving image storage/export. Dexie v9 unchanged; JSON v9 accepts v1–v8. No dependencies added.
- 100 TS/TSX files syntax-transpiled, eight worker-mock and four helper assertion groups passed; five Vitest and two browser tests added (unrun). npm dependencies unavailable and real browser local navigation blocked. See docs/m6/REPORT.md for exact evidence, release gates and deferred work. Next optional M7 or consolidated release verification after core backlog is resolved.

## M6-Focus — flip clock enhancement
- Added animated split-flap clock, viewport-filling dark focus modal, optional screen wake lock, and today/week/month/all-time reports. Uses existing FocusRun session engine; no schema or dependency changes. Two new Playwright definitions, unrun. 103 source/test TS/TSX files syntax-transpiled, nine standalone date/timer assertions passed. See docs/m6-focus/REPORT.md. Actual browser layout, wake-lock and full regression verification pending. No production build. Next planned M7 remains unchanged.

## M7 — local assistant source checkpoint
- Added a deterministic local assistant under Notes and Today, with day priority suggestions, 7-day completion/focus summary, active goals review and user-entered task draft approval. No external API, model, secret, network dependency, or schema change. JARVIS/local LLM integration remains optional and unimplemented. See docs/m7/REPORT.md.
- Full build and prior regression checks remain pending. Next: complete outstanding core gaps and consolidate release verification.

## M8 — consolidated feature-completion checkpoint (not verified release)
- Added task-linked Focus history, locally generated ambient audio, opt-in visible-page automatic Pomodoro phase transitions, browser fullscreen attempt/fallback, bounded notebook draft recovery and transient multi-object Vision Board batch operations. Dexie v9 and JSON v9 unchanged; new focus taskId optional, older builds may reject it. No new dependencies. All prior verification gates remain open.
- 113 source/test TS/TSX files syntax-transpiled; 8 independent assertion groups passed; 6 Vitest and 2 Playwright definitions added and not run. Offline install attempt failed ENOTCACHED; no production build. See docs/m8/REPORT.md. Remaining core work includes safe universal trash, persistent grouping, recovery edge cases, dashboard refinements, browser-level verification and final fixes. `FINAL_CODEX_HANDOFF.md` is the consolidated next action, not a claim of release readiness.
