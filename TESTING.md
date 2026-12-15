# Quality gates
Scripts: npm run lint, npm run typecheck, npm run test, npm run build, npm run test:e2e. Configure CI with pinned Node version and npm ci. Unit: progress zero/all/partial; recurrence idempotency; leap year and DST; streak gaps; exact money arithmetic; grocery aggregation; import validation. Integration: Dexie migrations and CRUD, task/project/calendar consistency, atomic restore, quota failure. E2E: create task → complete → reload; schedule event → navigate month; routine completion; generate groceries; note formatting and reload; finance totals; upload and move vision item; export/reset/import; offline reload after service worker ready. Test mobile and desktop, keyboard focus, reduced motion, contrast, screen-reader names; automated axe plus manual checks. Use isolated synthetic fixtures, no real personal data. Capture screenshots and console errors. Report actual pass/fail counts and skipped tests. Release gate: no critical broken flows, no uncaught console errors in tested journeys, no high-risk unresolved security issues; document residual limitations.

## M3 verification

Run the inherited suite with `npm run check`. The three Chromium projects exercise 19 journeys each. Keep console error assertions enabled. Serve the production build on localhost port 3000 and run the scripts below from the repository root. Use isolated profiles with fictional records. The final script requires the extracted prior build. No earlier executable is embedded in the M3 archive.

```sh
node scripts/editor-smoke.mjs
node scripts/navigation-smoke.mjs
node scripts/browser-smoke.mjs
node scripts/benchmark.mjs
node scripts/living-benchmark.mjs
node scripts/upgrade-smoke.mjs /path/to/LifeOS-M2/dist
```

Install the corresponding Playwright browsers and system libraries before the multi-engine smoke test. The two performance fixtures measure browser workflows and wait for visible state. Avoid running them alongside the test suite. See [M3 evidence](docs/m3/REPORT.md).
