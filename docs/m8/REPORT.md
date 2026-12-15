# M8 source checkpoint — final handoff candidate, not release-ready

Base: LifeOS-M7-Local-Assistant.zip. All existing modules retained. No dependency added, no production build produced. Database remains Dexie v9. JSON backup stays v9 with optional focusRun.taskId; backward readers retain their prior formats, but earlier builds may reject new records. The ID and title are historical snapshots; deleting a task does not erase focus history. No new credential, network service or paid API.

## Changes
- Focus: optional link to existing task, historical title, completed-only per-task aggregate, today's total, generated white noise and soft-rain-like filtered noise with user-started Web Audio and volume controls, optional automatic next phase (default phase durations; configurable count to long break). Auto advance only when open/visible and checked within five seconds of expiry. Browser fullscreen attempt with fallback in the distraction-free dialog. No background alarm, autoplay, actual rain recording or stopwatch mode. Audio is controlled from the ordinary timer page. Session-scoped auto advance and audio settings do not persist. No task completion on timer completion.
- Notebook: bounded best-effort localStorage recovery copies for supported text documents with already saved image IDs, owner matching, compare-before-restore, download/discard and save retry. Serialized editor saves attempt to reject a changed base. Full replacement/reset and permanent note deletion attempt to clear associated local drafts. Temporary drafts are unencrypted, not included in normal backups and cannot recover newly uploaded unsaved image blobs. Concurrent-tab writes/localStorage races, reset races, invalid/corrupt drafts, and force-close timing need real browser tests; no guaranteed durability. The journal has a 256 Ki-character per-entry limit and browser quota limitations. No silent restoration.
- Vision: multi-selection via layer checkboxes, shared bounded delta moves, batch duplication/deletion, transient selection outlines removed from export, existing undo stack used for batch operations. Persistent grouping and group drag/resize are not implemented.
- Included `FINAL_CODEX_HANDOFF.md` for one consolidated verification/finish pass. Universal recycle bin and 30-day expiry, advanced dashboard ordering, task/project timer reporting extensions, stopwatch, persistent canvas groups, further mobile polish and optional integrations remain open. No fake placeholders added for these features.

## Verification performed
- `node /tmp/life8-check.cjs` (temporary harness; results included in STANDALONE-CHECKS.txt): 113 TypeScript/TSX source/test files syntax-transpiled using installed global TypeScript; 8 independent assertion groups passed using actual pure helpers and a mocked localStorage. These are not semantic type checking or a browser test. Six Vitest definitions and two Playwright definitions added; not run.
- `npm ci --offline --ignore-scripts --engine-strict=false` attempted: ENOTCACHED for zod-validation-error; Node 22.16.0 does not meet project minimum >=24.15.0. No current full lint, typecheck, dependency audit, build, test suite, visual screenshot or PWA verification. Historical reports are not current evidence.
- Previous files and test files compared against M7; final archive integrity verified separately.

## Release recommendation
Use the consolidated archive with a real repository-aware Codex environment once ready for final engineering. Finish outstanding gates described in FINAL_CODEX_HANDOFF.md. Do not publish as production-ready before the full suite and data integrity tests run.

Archive comparison: 331/331 prior files retained; 33/33 prior test-related files byte-identical.
