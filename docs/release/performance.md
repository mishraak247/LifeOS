# Release performance approach

Baseline: the CI build at 6ad2af1 emitted a 1,312.93 kB JS entry
(398.30 kB gzip). The initial route was eagerly importing all UI.

This iteration defers Notebook, Vision Board and Focus UI using route-level
dynamic imports. Shared planner validation, including the existing rich text
schema, remains eager to prevent weakening import or database validation.
A route-local error boundary retains the navigation shell if a deferred file
cannot load. Unvisited routes may require a connection until Settings reports
offline ready; the service worker still verifies and caches every built JS
chunk. Prepared offline acceptance now exercises first-time editing of Notebook
and Vision Board and a cold reload of Focus.

The build reports static entry dependency closure sizes and total JS sizes
in raw bytes and summed per-file gzip sizes. These are build measurements,
not measured page-load latency. Compare to the prior baseline after CI
passes. Focus history sorting is memoized on immutable session data to
avoid re-sorting at every timer tick. No database format or backup changes
are introduced by this performance step.
