# M7 — Local planning assistant (source checkpoint)

Adds Notes > Assistant and a Today shortcut. Rule-based day priorities, seven-day recorded completion/focus review, active goal milestone suggestions, and explicit task draft review/confirmation. Uses the original write transaction, rechecks duplicate occurrence titles at commit, and allows undo through existing store. No new database tables, network requests, secrets, model integration, paid dependencies, or background operation. The assistant does not read notes, finances, health data or credentials. No natural-language AI, autonomous planning, JARVIS connection, or external model endpoint is implemented. A future optional local integration requires separate threat modeling and explicit permissions.


Verification: standalone helper assertions and syntax transpilation only; new Vitest definitions unexecuted. Full semantic typecheck, dependency install, production build and real-browser verification remain required. Previous known release gates are unchanged. No stale dist is shipped.

Actual check results: strict standalone compilation of dependency-free assistant/domain.ts; 9 Node assertion checks passed (rank/deduplicate, duplicate existing title, duplicate draft, title length, empty draft, trimmed titles, empty completion, rounded completion, focus interval). 106 source/test TypeScript and TSX files syntax-transpiled with no diagnostics. Four Vitest definitions are included but not executed.
