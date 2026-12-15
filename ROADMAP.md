# LifeOS 1.0.0 · Local release review

The current checkpoint is on release/v1.0.0 from 11bf1b6. See [release verification](docs/release/REPORT.md) and [installation and migration](docs/release/GUIDE.md). The historical milestones below describe earlier snapshots.

The production build, typecheck, lint, 182 unit/database tests and 226 distinct Chromium cases passed across the run and focused retest. Two desktop-specific cases skip on narrower projects. No database schema change is required.

Before public launch, verify the Windows launcher on x64, native mobile and desktop installation, screen readers and novice workflows. Confirm owner approval before deploying. Verify HTTPS, headers, preview metadata, offline updates and rollback on the intended host. Keep an independent backup before changing origins.

---

# Milestones (check only after verification)
- [x] M0: scaffold, lockfile, scripts, CI, routing, tokens, responsive shell, smoke test. [Verified locally on 2026-12-14](docs/m0/REPORT.md) with 21 unit/component and 15 browser tests passing. Remote CI unrun.
- [x] M1: DB/migrations, settings, task CRUD, date selection, dashboard progress, persistence tests. The expanded M1 directive also included task recurrence and JSON backups. [Verified locally on 2026-12-14](docs/m1/REPORT.md) with 37 unit/component tests and 30 browser runs.
- [x] M2: Calendar, Work, recurrence, Care, Products and cross-module consistency. [Verified locally on 2026-12-14](docs/m2/REPORT.md) with 45 unit/component tests and 45 Chromium runs.
- [x] M3: Groceries, Meals, Recipes, Notebook, local assets and responsive refinements. [Verified locally on 2026-12-14](docs/m3/REPORT.md) with 52 unit/component tests, 57 Chromium cases and targeted Firefox and WebKit checks. [Benchmarks and open performance issues](docs/m3/PERFORMANCE.md).
- [ ] M4: finance and vision board; validate money and asset handling.
- [ ] M5: export/import, offline PWA, global search, accessibility and mobile polish.
- [ ] M6: release audit, dependency notices, screenshots, install/self-host docs, production build and full tests.
- [ ] M7 optional: goals, fitness, journal, focus, AI/sync/JARVIS after explicit scope approval.
Each milestone: plan, implement vertical slice, run checks, record evidence and known gaps. Do not advance on failed critical tests. No fixed time promises. First deliverable is M0 with actual runnable shell, not all modules mocked.

## Revised sequencing after the six screenshots

M2 covers grouped Day and Health navigation, Today, shared scheduling, Work, self-care, habit history, local reminders and safe restoration. Verify M2 before beginning M3. Product photos shipped in M2. M3 adds shopping integration, dated groceries, weekly meals, recipes and Notebook. M4 delivers exact monthly and weekly finance and the interactive vision board specified in FEATURES.md. M5 adds offline installation, expanded search, notification scheduling, dedicated trackers and accessibility review. M6 remains a release gate. Timer, Fitness and proposed Rules follow as separate verified increments. Do not show a module before it functions.

### M4.1 source increment
- [ ] Money implementation integrated; domain-only checks passed, full acceptance pending. See docs/m4.1/REPORT.md. M3.1 open gates remain pending. M4.2 Vision Board next source increment; final verification required for both.

### M4.2 source increment and subsequent work
- [ ] Money and Vision Board source implementations present; final build, data migration, asset export and regression verification outstanding ([Vision Board report](docs/m4.2/REPORT.md)).
- [ ] M5.1 Goals and daily Work planner, including explicit task rollover and milestone progress.
- [ ] M5.2 Fitness, supplements inventory and numeric trackers.
- [ ] M5.3 Notebook drawing, focus timer and Rules.
- [ ] M6 PWA, remaining data ownership fixes, performance, accessibility and release checks.
- [ ] Optional AI, JARVIS and synchronization later. All implemented milestones require consolidated verification before public release.

### M5.3 source increment
- [ ] Focus Timer, personal Rules, one-off reminders, notebook drawing and day notes are implemented in source; acceptance remains pending. See [report](docs/m5.3/REPORT.md).
- [ ] Next M6: offline PWA, outstanding safe data management, UI/performance/accessibility, release readiness. Final consolidated Codex build and regression pass required.

### M6 source increment
- [ ] Offline/PWA, mobile header, search and image transparency implemented in source; browser validation, remaining data recovery and performance gates remain open. See [M6 report](docs/m6/REPORT.md). Optional AI/JARVIS and sync are distinct from the core release.

### Relationship-aware Trash, safety work in progress
- [ ] Verify the Notebook text/image draft lifecycle across same-ID soft deletion and restoration in Chromium and CI.
- [ ] Design and verify typed 30-day Trash entries for tasks with completion logs and grocery lists with items; retain shared files and surface restore conflicts.
