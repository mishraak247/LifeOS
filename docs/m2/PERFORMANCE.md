# M2 performance measurements

Run `node scripts/benchmark.mjs` against the production build served on port 3000. The script launches an isolated browser profile and imports synthetic records. Each trial uses 1,000 tasks, 100 projects, 1,000 timed events and 50 daily habits with 365 days of history each (18,250 checks). The browser uses New York time on December 14, 2026. Tests ran on shared Linux with Node 24.22.3 and system Chromium 156.0.8078.79.

| Interaction in milliseconds | Early M2 | Run 1 | Run 2 | Run 3 | Median of final runs |
| --- | ---: | ---: | ---: | ---: | ---: |
| Restore after validation through commit | 1500 | 1608 | 1428 | 1338 | 1428 |
| Today reload | 672 | 686 | 592 | 590 | 592 |
| Open Tasks | 655 | 128 | 111 | 95 | 111 |
| Search for Task 998 | 464 | 64 | 48 | 64 | 64 |
| Save one task edit | 366 | 433 | 352 | 409 | 409 |
| Next agenda week | 295 | 263 | 265 | 298 | 265 |

Times include Playwright actions, waiting for the expected UI state and two animation frames. They vary with machine load. The single early observation rendered 1,000 rows. The final version renders the first 100 with more available on demand and searches all 1,000. This change reduced the observed latency of opening and filtering Tasks. Save performance remains a concern. Snapshot validation, cloning and comparison scale with total data even when only a few rows change. Profile those costs before optimizing the transaction path. This fixture excludes photos and heavy recurrence.

## Production bundle

Minified JavaScript grew from 505.07 to 550.22 kB (+45.15 kB, 8.94%). Gzip grew from 158.86 to 170.06 kB. The lockfile has no new dependencies. Calendar, projects, health, forms, shared projections and validation ship together. Vite still warns above 500 kB. Eager loading keeps every implemented route available if connectivity drops after page load. Before splitting routes, cache all required chunks and repeat offline tests including cold starts.
