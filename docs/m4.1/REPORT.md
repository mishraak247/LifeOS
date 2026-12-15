# M4.1 Money — source checkpoint, not release-verified

Base: LifeOS-M3.1-R2.zip. Original M3.1 verification gates remain open. This increment moves forward with source implementation at the user's request; no production build or deployment is claimed. No dependency or lockfile changes.

## Implemented
- Money route in Home & Money, responsive summary, month/week period navigation, INR/USD/EUR/GBP filters, manual income and expense CRUD, household member labels and breakdowns, one-off/monthly bills, actual settlement recording and undo, category spending and monthly category budgets. Charts are CSS bars with textual amounts. Monthly spending chart uses fixed date bands (1–7 etc.), not ISO weeks.
- Integer minor units, bounded record sizes, no bank connection, conversion, payment execution or external network dependency. Income minus spending is period net cash flow, not an account balance. Remaining after bills subtracts outstanding due commitments only. Settlement uses actual payment date, and a linked bill is regarded as settled in its due period even if paid outside it; not a point-in-time historical report. One full settlement per occurrence; partial payments not implemented. Editing a schedule affects unpaid projections; historic actual transactions retain their recorded values. Start/repeat/currency cannot change once a bill has settlements. Deleting a bill with payments is blocked. End date cannot invalidate paid occurrences.
- Existing LifeOS Dexie schema v5 adds moneyEntries, moneyBills, moneyBudgets. v4 migration's validation skips not-yet-created v5 tables and starts with empty money arrays. Existing transactions and revision guard retained. JSON backup v4 includes all financial records; previous v1–v3 inputs accepted. Existing ZIP export/restore uses canonical JSON; CSV and selective merge include all three finance tables. No downgrade to old binaries for v4 exports. Sample mode remains isolated/read-only.
- Added 5 pure-domain Vitest cases, 4 database/backup cases, 1 browser scenario (not executed). Original tests unchanged.

## Actual checks
- Global TypeScript compiler strict-check and emit of standalone money domain with no dependencies: passed.
- Node assertions on emitted domain: 8 groups passed (exact decimal conversion, rejected amounts, leap year clamp, recurrence bounds, no double count, currency isolation, cross-period payment, week crossing month).
- Transpile-only syntax check of changed/new TypeScript files: passed. Not application type checking.
- npm ci --offline --ignore-scripts --engine-strict=false failed ENOTCACHED (zod-validation-error). Node 22.16.0 vs project requires >=24.15.0. No full app lint, TypeScript, test suites, build, UI or migration execution.

## Follow-up / acceptance
- Verify migration from v4 with real Dexie; check legacy JSON/ZIP, selective imports, data reset, stale revision rollback, persistence, all finance workflows and original modules with full suite. Check mobile/dark layouts, dialog errors and accessibility. No screenshots or production assets generated from unbuilt code.
- Improve true weekly charts and optional financial search/Calendar bill reminders; currency preference persistence, historical projection versioning, partial payments and account balances are not implemented. Household labels do not sync or share records. Deletion is confirmed but not integrated with universal trash.
- M3.1 universal trash, durable draft recovery, transparency and all regression verification remain open. M4.2 vision board not started. Do not publish as production until final verification.
