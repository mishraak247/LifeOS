# Performance · M3

## Legacy workload

Run `node scripts/benchmark.mjs http://127.0.0.1:3000/` against a production build. Three consecutive rounds each ran the same script against the archived M2 build and the M3 build before the final quick-add dependency change, followed by the new M3 library workload. Static files were served locally with Python. Timings include browser actions, visibility checks and two animation frames in system Chromium on shared Linux. No full test suite was running during these comparison rounds. Results are elapsed milliseconds and are sensitive to machine load.

The quick-add flow is outside both scripts. The unchanged fixture has 1,000 tasks, 100 projects, 1,000 timed blocks and 50 daily habits with a year of records (18,250 checks). The browser clock uses December 14, 2026 in New York. Tasks render in batches of 100. Filtering searches all records. Both versions import the same v2 JSON shape. The initial M2 profile before changing the repository recorded a save at 1,811 ms while other tests ran. It is excluded from the comparison because of concurrent load. The previous [M2 report](../m2/PERFORMANCE.md) recorded a 409 ms median.

| Action | M2 trials | M2 median | M3 trials | M3 median |
| --- | --- | ---: | --- | ---: |
| Restore through commit | 1392, 1474, 1535 | 1474 | 1769, 1430, 1297 | 1430 |
| Home reload | 993, 591, 560 | 591 | 797, 655, 879 | 797 |
| Render Tasks | 96, 96, 96 | 96 | 80, 113, 97 | 97 |
| Search | 48, 48, 48 | 48 | 64, 302, 80 | 80 |
| Save one edit | 357, 371, 361 | 361 | 166, 161, 150 | 161 |
| Next agenda week | 264, 261, 349 | 264 | 856, 694, 727 | 727 |

## M3 library workload

Run `node scripts/living-benchmark.mjs` with the local production app on port 3000. The fixture uses 1,000 structured notes with about 950 characters each, a single list of 3,000 items, and 64 distinct product JPEG Blobs of the same synthetic 1,024 × 768 image, about 5 MiB in total. This is a storage and rendering exercise. Unique photographs, larger documents and near-limit restores can cost more. Validation includes Playwright file transfer, JSON parsing, schema checks and serial image decoding. Note persistence includes the 280 ms debounce and waiting for Saved. Photo rendering waits for every image to decode.

| Action | Run 1 | Run 2 | Run 3 | Median |
| --- | ---: | ---: | ---: | ---: |
| Read and validate file | 3007 | 2786 | 3451 | 3007 |
| Replace through commit | 349 | 449 | 513 | 449 |
| Reload notebook | 382 | 367 | 418 | 382 |
| Search 1000 notes | 50 | 84 | 99 | 84 |
| Note edit including debounce | 866 | 932 | 932 | 932 |
| Open shopping list | 82 | 83 | 117 | 83 |
| Filter 3000 items | 51 | 50 | 66 | 51 |
| Show and decode 64 photos | 698 | 399 | 1535 | 698 |

## Architecture and tradeoffs

The M2 write path made a structured clone, parsed the whole snapshot twice, encoded the entire planner for the size check and reconciled all stores. M3 uses Immer to share unchanged collections. The app checks changed collection shapes once and keeps whole-graph relationship checks. The repository skips reconciliation of identical collections. Immutable collection sizes and document text projections are weakly cached. Blob bytes remain out of the serialized state during edits. Imports and untrusted callers still receive full validation. First render limits shopping rows to 100 and notes to 50. A changed collection can still require a full scan. Startup, backup, relationship checks and image decoding remain targets for future profiling.

The minified production JavaScript grew from 550.22 to 1,063.39 kB and gzip from 170.06 to 329.65 kB. Tiptap, ProseMirror, Immer and four new views are included. Vite reports a chunk above 500 kB. Route splitting would cut the initial transfer but a disconnected user could lose access to unopened routes. The validator also needs the editor schema for safe startup and import. Deferred lazy loading and a service worker until version-aware offline caching is implemented and tested. The editor instance is created only when a note is open.

## Findings

The median single-task save fell from 361 to 161 ms (55% lower). Opening the task list was almost unchanged. Today reload rose from 591 to 797 ms. Search rose from 48 to 80 ms and moving the agenda forward rose from 264 to 727 ms. The latter is a regression. The benchmark includes the transition from Tasks to Calendar just before clicking Next period, so it does not isolate the render cost of one week. Profile the 42-day marker projection and initial route transition separately before choosing a change. Avoid extrapolating from three runs on a shared machine. The note edit result also includes the polling delay for the Saved indicator. It measures when automation observed a commit, not raw IndexedDB latency.
