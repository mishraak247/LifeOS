# Architecture

## Release integration

The ring and flip UI consume the same Focus state. Audio ownership stays with Focus across workspace changes. Emergency imports validate the editor document, decode embedded images sequentially and issue a single local planner write. Shell hashes in sw.js identify the release. The worker fetches the site directory for the document and retains an index.html cache key across hosts. Windows uses a bundled loopback server and the same static files as Pages.

Vite + React + strict TypeScript; React Router hash routing for static hosting; Tailwind or CSS tokens; Dexie/IndexedDB for domain records; Zustand only for ephemeral UI; Zod for boundary validation. Tiptap core for notes, FullCalendar standard for calendar, Recharts for finance, dnd-kit for lists and Konva or DOM transforms for vision board after license/compatibility review. Vitest, Testing Library, Playwright. Use a service worker via vetted PWA tooling after core. No backend required. Optional sync/AI are separate adapters and later decisions.

Structure: src/app (routes/providers), src/components (shared UI), src/features/<module> (views, domain, repository, tests), src/db (schema/migrations), src/lib (date/money/validation), src/styles, public, tests/e2e. UI → domain service → repository → IndexedDB. Cross-module queries use shared IDs; no duplicate task state. Persist transactions atomically; derive totals and progress. Local date keys YYYY-MM-DD for all-day items; UTC timestamps for timed events, timezone stored explicitly. Use integer minor units for money. Use UUIDs. Handle quota errors visibly. Static hosting base path configurable. No secrets in client bundles. Optional self-host sync requires conflict design, auth and encryption review before implementation.

## Implemented M3 choices

Use the native M2 calendar and hash routes with eager modules. Tiptap core runs in a React-owned container. The document validator uses the same ProseMirror schema as the editor. Images use local UUIDs and short-lived Blob URLs. Plain-text paste, local file selection, hashing routes and no application network client keep the runtime self-contained. Image conversion uses browser decoding and canvas encoding. No cloud editor, hosted extensions or paid packs are included.

Immer creates structurally shared immutable snapshots. The internal checked path validates changed collections, retains full cross-record consistency checks and skips unchanged collection reconciliation. The untrusted path validates every field. Search caches parsed immutable document projections. Settings and changed keys commit together behind the existing revision check. Import and startup still read the whole database. See [performance](docs/m3/PERFORMANCE.md) for measurements and remaining costs.
