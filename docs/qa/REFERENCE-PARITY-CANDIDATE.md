# LifeOS reference parity candidate

This is an additive development candidate, not a production release or claim of full reference parity. It builds on e070c49 and uses original code, existing LifeOS assets, and synthetic test records.

| Area | Candidate changes | Retained or still open |
| --- | --- | --- |
| Today, Settings & Search | Actual daily completion rings, grouped keyboard search, local notice controls, dashboard reset, original local feedback export with opaque screenshot cover | Existing navigation, themes and local assistant; no external feedback service, OS background notices or external AI |
| Calendar & Work | Selected-week context, event/task/reminder markers, double-click event creation, dated Work capture and one-time task moves by keyboard or drag | All previous Calendar views and Kanban; recurring edits unchanged, distinct “None” priority remains open |
| Timer & Fitness | Independent countdown, finite workout intervals and manual rest timer; quick workout logs and eight-week reporting | Existing focus history, flip clock, presets and workouts; no custom finite Pomodoro changes or background-alarm claim |
| Other Health | Tracker presets using existing editors, dated Care navigation and grouped supplement/stock actions | Existing tracker history, linked products and stock semantics |
| Groceries & Meals | Save-confirmed plan copying, compatible-unit weekly ingredients and confirmation preview before writing to an active grocery list | Existing multi-dish slots, inventory, price and grocery histories; a fresh list avoids skipping recipe ingredients already on a prior list |
| Notebook | Browse dated notes and explicitly create a note for the selected date | Editor, independent drafts, image recovery, Trash and exports; no new archive semantics |
| Vision Board | Editable quick text, preview cards, transparent personal stickers, original decorations, new tape surface | Existing boards, tools and export; full font controls and new persistent canvas textures remain open |
| Money & Goals | Categorized and attributed quick expenses, report by week/person with currency isolation, bill payment history, keyboard milestone reordering | Existing paid occurrences, task/goal links, budgets and recurring history; stable budget-member management remains open |

Device-local timer and notification preferences are not planner backups. No file or planner data is sent to a new service. Backward compatibility, offline operation, build/release scripts, full automated browser gates and a staging visual review are required before any approved deployment. Never replace a failed release check with an isolated pass.
