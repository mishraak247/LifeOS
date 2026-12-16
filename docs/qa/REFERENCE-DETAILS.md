# Additive reference-detail update (December 16, 2026)

Baseline: f9a1b4e on dot/qa-improvements, CI 49794218106: 205 unit, 289 Chromium and 30 cross-engine tests passed, two intentional skips. This branch does not replace that checkpoint. Existing routes, stored records, LifeOS branding, original artwork, themes, privacy settings and offline behavior must remain intact. The screenshots show reference-product behavior, not evidence that LifeOS implements every feature.

## Implemented in this branch
- Quick Add: original icon rows, real menu-only keyboard shortcuts, Expense/Note/Grocery entry paths, existing Task/Reminder/Event/Habit/Routine/Tracker paths retained. No records created just by navigation.
- Global Focus chip: running/paused/expired state and actual persisted deadline, one click to timer, no duplicate timers or automatic writes. Fits beside existing local assistant on narrow screens.
- Original searchable sticker gallery: existing symbol set, additional Unicode emoji categories and original decorations, current board storage and undo history retained. Emoji rendering is platform-dependent; no proprietary sticker assets used.
- Quick work/rest presets (25/5, 50/10, 10/5, 90/20) use existing phase settings; running timers unchanged.
- Week/month, task/day completed focus-time reporting; unlinked work included; no fabricated efficiency metrics.

## Remaining screenshot-derived acceptance
- Timer: standalone countdown, finite repeat cycles, independent break/next work auto-start options, segment progress, task-level timing entry, workout rest/interval timer, optional local completion chime and break reminders. Define persistence and notification constraints before implementation. Never claim OS-wide DND control from a web app.
- Vision Board: visual typography samples and quick words, additional original paper textures, own-sticker workflow, photo upload/export and per-object undo. Do not reuse proprietary assets.
- Money: explicit saved budget-member management, filtered person/category summaries, quick category chips and bill due badges; preserve currency separation and payment history.
- Fitness: quick activity logging and workout-type management, weekly goal, rolling eight-week activity and mix, in addition to existing exercise plans and set logging.
- Supplements: review refill, frequency, time-of-day and low-stock options against current data model; avoid duplicate stock operations.
- Care: day rename and routine grouping if not already present; preserve dated recurrence and product links.
- Meals: compare weekly layout, ingredient aggregation, copy previous week and multi-dish slots; add only missing behavior.
- Widgets, header, settings: theme/accent control, navigation and widget customization, accessible original icon/empty-state polish, responsive spacing and light/dark contrast. Preserve prior user settings.
- Feedback: bug/idea/question, local preview, optional screenshot with user consent and redaction. No automatic collection or external submission without explicit destination and user approval.
- Assistant: conversation sidebar, action confirmations and chat layout are reference behaviors, not authorization to connect a remote or open-source model. Keep existing local assistant unchanged until a separate model decision. No fake microphone or AI branding.

## Release acceptance
Use screenshot-by-screenshot synthetic test scenarios, actual source review, desktop/tablet/mobile and Firefox/WebKit tests, real backup/restore and offline checks. Verify new additions and baseline regression before merging or promoting. No deployment or alternative production address without authorization. Exact proprietary pixel/asset parity is not a release claim; the target is faithful functional coverage with original LifeOS identity.
