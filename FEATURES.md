# Core module contracts
| Module | Required behavior | Acceptance |
|---|---|---|
| Home | Greeting, selected date, seven-day strip, progress, schedule, tasks, care, upcoming | Changing date updates all daily widgets; completing task updates progress immediately |
| Tasks | Create/edit/delete, priority, date, subtasks, recurrence, filters | Reload preserves state; recurring occurrences do not duplicate |
| Calendar | Month/week/day and agenda; timed/all-day events; task links | Navigate months, edit event, correct timezone and date boundaries |
| Work | Projects and status columns; task assignment | Move task between statuses; keyboard alternative; same task on Home |
| Care | Routine templates, daily checks, streaks | Check once per day, historical date navigation, streak resets correctly |
| Groceries & Meals | Weekly slots, recipes, ingredient list generation, manual items | Generate list without duplicate identical recipe-plan entries; compatible units combine only |
| Notebook | Folders, notes, rich text, search, autosave | Format text, reload, recover last saved note; sanitize pasted content |
| Finance | Income/expense, categories, monthly budget, charts | Exact minor-unit totals, month filter, no cross-currency sums |
| Vision Board | Upload local images, text cards, move/resize/reorder, delete | Persist geometry and assets; keyboard controls; reject unsafe files |
| Settings | Name, locale, currency, week start, backup, restore, reset | Export/import round trip; reset requires confirmation |

Later: goals/milestones, fitness logs, journal, Pomodoro, review analytics, optional local AI and JARVIS adapter. No medical claims. Each core screen includes usable empty state and error recovery. No placeholder navigation to unimplemented features; mark planned features in docs only.

## Expanded contracts

- Today counts each eligible scheduled task, self-care routine, tracker and habit once. Calendar blocks and deadline labels remain informational. Show category counters, overall stones, reminders, upcoming and direct add controls. Calendar pairs a compact marked month and monthly highlights with a grouped agenda and supports day/week/month, filters, wall times, drag and keyboard move.
- Work keeps canonical task IDs, project notes and ordered columns. Done affects the displayed occurrence. Archive retains history and deletion unlinks tasks.
- Self-care uses weekday-specific templates and day names, ordered steps, notes, configurable morning, evening, skincare, haircare and custom groups. Track weekly and monthly history, pauses, rest days and streaks. Add product links to inventory with optional photos, quantities, categories and purchase flags. A repeated send to one shopping list must be idempotent.
- Groceries supports multiple dated lists with quantities, checked counts and purchase status. Meals uses seven days, custom slots, multiple entries and explicit copy-last-week with conflict handling. Keep recipe quantity units compatible.
- Money groups weekly and monthly income sources, actual expenses, unpaid recurring bills, due dates and committed amounts by currency. Show category and weekly charts. Paying a bill must not count it twice. Support INR, USD, EUR and GBP with exact minor units.
- Vision board requires multiple persistent canvases, local photos, multi-select, drag, resize, rotation, stacking, text, sticky notes, original stickers, tape, pins, frames, backgrounds, undo/redo, zoom/pan, duplication and PNG export. Prototype Konva (MIT scene graph, built-in transforms and export) versus Fabric (MIT object model with text editing and serialization). Prefer Konva for controlled React state pending pinned-version license, touch, keyboard and export tests.
- Proposed later features include fitness logs, reusable Rules, a resumable focus timer, dedicated numeric trackers and persistent snoozable reminders. No unsupported medical or synchronization claims.

### M3 behavior

Use the Groceries list rail, detail panel and embedded week or open Meals separately. A repeated ingredient transfer skips existing ingredient IDs on the selected list. Only automatically generated, open, unpriced rows with matching normalized names and exact trimmed units combine. Adjust the shopping quantity directly if changing servings after transfer. Custom category text is allowed. The app makes no conversions or nutrition estimates. Confirm an integer stock increase separately from checking a product off the list. Shopping trips appear in Calendar, Upcoming and Today. Planned meals appear in Today. Global search includes shopping lists, grocery rows, meal names, recipes and non-trashed notes. The Notebook offers nested folders, search, pinning, favorites, trash, templates, locally embedded images and project or task references.
